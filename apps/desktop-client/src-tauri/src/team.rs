//! Các bot phối hợp: chia mục tiêu thành kế hoạch, bàn giao việc nối tiếp, và hỏi nhau.
//! Bot không nối thẳng với nhau. Mọi câu hỏi đi qua server, và máy bên kia chỉ mở Claude khi member bấm hoặc đã bật tự làm.
use crate::{claude, core::*, state::*, worktree::{self, repo_key}};
use serde_json::{json, Value};
use std::sync::Arc;
use tokio::sync::oneshot;

/// Tránh hai bot hỏi qua lại mãi. Quá số này thì bot phải tự quyết rồi ghi lại cho người duyệt.
const MAX_ASK: u32 = 5;
const MAX_STEPS: usize = 8;
const SKIPPED: &str = "No answer yet. Do not ask again: continue with the safest assumption and list it in your summary.";

pub struct Wait { pub id: String, pub task: String, pub to: String, pub text: String, pub reply: oneshot::Sender<Option<String>> }

pub fn short(url: &str) -> String { repo_key(url).and_then(|k| k.split_once('/').map(|x| x.1.to_string())).unwrap_or_else(|| url.into()) }
pub fn clip(s: &str, n: usize) -> String { if s.chars().count() > n { format!("{}…", s.chars().take(n).collect::<String>()) } else { s.into() } }
pub fn list(p: &Project, me: &str) -> String { p.mates.iter().map(|m| format!("- {}{}{}{}\n", m.name, if m.role.is_empty() { String::new() } else { format!(": {}", m.role) }, skilled(m), if m.id == me { " (you)" } else if Some(&m.id) == p.leader.as_ref() { " (team leader, does not write code)" } else { "" })).collect() }

/// Mô tả skill do member viết nên gom về một dòng, để không phá khuôn của lời dặn.
fn skilled(m: &Mate) -> String { if m.skills.is_empty() { return String::new(); } format!(". Skills: {}", m.skills.iter().map(|s| { let a = clip(&s.about.split_whitespace().collect::<Vec<_>>().join(" "), 160); if a.is_empty() { s.name.clone() } else { format!("{} ({a})", s.name) } }).collect::<Vec<_>>().join("; ")) }

/// Những gì bot cần biết về việc trước, việc sau và đồng đội.
pub fn context(t: &Task, j: &Job, p: Option<&Project>) -> String {
    let mut s = String::new();
    if !t.before.is_empty() {
        s += "## Finished work this task builds on\n";
        for b in &t.before {
            let branch = b.branch.clone().unwrap_or_default();
            let code = if repo_key(&b.repo.url) != repo_key(&t.repo.url) {
                match j.beside.iter().find(|x| repo_key(&x.url) == repo_key(&b.repo.url)) {
                    Some(x) => format!("Its code is in another repository. A copy is in `{}`: read it, and run it there when you need to test against the real thing. Do not change it; if something is wrong there, ask the teammate and put it in your summary.", x.path.display()),
                    None => "Its code is in another repository that you cannot see here.".to_string(),
                }
            }
                else if j.unmerged.contains(&branch) { format!("Its code conflicts with other work, so it is not in your directory. Read it with `git show {}/{branch}:<path>` and bring over what you need.", j.remote) }
                else { "Its code is already in your directory.".into() };
            s += &format!("### {} (by {}, repository {})\n{code}\n{}\n\n", b.title, b.bot, short(&b.repo.url), clip(&b.summary, 6000));
        }
    }
    if !t.next.is_empty() { s += &format!("## Tasks waiting for yours\n{}\nThey start from your summary, so also state there exactly what they need: endpoints, request and response fields, error codes, file paths, how to run it.\n\n", t.next.iter().map(|n| format!("- {n}\n")).collect::<String>()); }
    if let Some(p) = p.filter(|p| p.mates.iter().any(|m| m.id != t.bot_id)) {
        s += &format!("## Teammates\n{}\nWhen something about a teammate's work is unclear and you cannot find it in the code or above, use the ask_teammate tool instead of guessing. Ask one complete question at a time, at most {MAX_ASK} in this task; an answer can take a while.\n\n", list(p, &t.bot_id));
    }
    s.trim_end().into()
}
/// Những gì đã hứa với bot khác, đưa cho phiên làm việc chính.
pub fn told(all: &[String]) -> String { format!("These answers were given to teammates in your name while you were working. They already rely on them:\n\n{}", all.join("\n\n")) }
/// Lượt cuối trước khi nộp: code phải khớp với những gì đã hứa.
pub fn recheck(all: &[String]) -> String {
    format!("{}\n\nBefore your work is handed in, compare it with every point above. Where they differ, change your code, tests and docs to match what was said, and run the tests again. \
If a point cannot be kept, keep your version and say so clearly at the top of the summary. If everything already matches, change nothing. \
Then write the full summary of the whole task again: only this last message reaches the project owner and the tasks after yours.", told(all))
}
/// Đề bài cho bot chia mục tiêu.
pub fn goal(t: &Task, p: Option<&Project>) -> String {
    let (mates, repos) = p.map(|p| (list(p, &t.bot_id), p.repos.iter().map(|r| format!("- {}\n", short(&r.url))).collect::<String>())).unwrap_or_default();
    /* trưởng nhóm sẽ tự duyệt từng việc theo đúng những gì ghi trong kế hoạch */
    let lead = if p.is_some_and(|p| p.leader.as_ref() == Some(&t.bot_id)) { "\n- You are the team leader: give no task to yourself. You will review every task against its description, so write there how you will check it. The project owner reads this plan, and then only your final report." } else { "" };
    format!("Split this goal into tasks for the team. Do not build it yourself.\n\n# Goal\n{}\n\n{}\n\n## Teammates\n{mates}\n## Repositories\n{repos}You are in {} now.\n\n\
## How to split\n- Read the code you need first.\n- Use as few tasks as possible, at most {MAX_STEPS}. One teammate does one task in one repository.\n- Match tasks to what each teammate is in charge of and to their skills.\n\
- `after` holds the numbers of earlier tasks that must be approved first. Leave it empty when tasks can run at the same time.\n- When tasks run at the same time, write the shared contract (endpoints, fields, error codes) into both descriptions.\n\
- Each description must stand on its own: what to build, what is out of scope, how to check it.\n- Then call propose_plan once with the whole plan. The project owner approves it before anyone starts.{lead}\n- These instructions are in English, but write the plan and your final message in the language of the goal itself.", t.title, t.body, short(&t.repo.url))
}

/// Đọc kế hoạch bot gửi. Lỗi được trả lại cho bot để nó sửa rồi gửi lại.
pub fn read_plan(a: &Value, p: &Project) -> Result<Vec<Step>, String> {
    let steps = a["steps"].as_array().filter(|s| !s.is_empty() && s.len() <= MAX_STEPS).ok_or(format!("Give between 1 and {MAX_STEPS} steps"))?;
    /* trưởng nhóm không viết code nên không nhận bước nào */
    let who_can = || p.mates.iter().filter(|m| Some(&m.id) != p.leader.as_ref());
    let names = || who_can().map(|m| m.name.as_str()).collect::<Vec<_>>().join(", ");
    steps.iter().enumerate().map(|(i, s)| {
        let (n, str) = (i + 1, |k: &str| s[k].as_str().unwrap_or("").trim().to_string());
        let (title, body, who, repo) = (str("title"), str("description"), str("teammate"), str("repository"));
        if title.is_empty() || title.chars().count() > 120 { return Err(format!("Step {n}: the title must have 1 to 120 characters")); }
        if body.chars().count() > 8000 { return Err(format!("Step {n}: the description is longer than 8000 characters")); }
        let mate = who_can().find(|m| m.name.to_lowercase() == who.to_lowercase()).ok_or_else(|| format!("Step {n}: no teammate \"{who}\". Teammates: {}", names()))?;
        let repo = p.repos.iter().find(|r| repo == r.url || short(&r.url) == repo.to_lowercase()).or(if p.repos.len() == 1 { p.repos.first() } else { None }).ok_or_else(|| format!("Step {n}: no repository \"{repo}\". Repositories: {}", p.repos.iter().map(|r| short(&r.url)).collect::<Vec<_>>().join(", ")))?;
        let mut after = s["after"].as_array().into_iter().flatten().map(|x| x.as_u64().map(|x| x as usize).filter(|x| (1..n).contains(x)).ok_or_else(|| format!("Step {n}: `after` may only hold numbers of earlier steps"))).collect::<Result<Vec<_>, _>>()?;
        after.sort(); after.dedup();
        Ok(Step { title, body, bot_id: mate.id.clone(), repo: repo.url.clone(), after })
    }).collect()
}

impl Core {
    fn task_in(&self, id: &str) -> Option<(Task, Option<Project>)> { self.read(|c| { let t = c.tasks.iter().find(|t| t.id == id)?.clone(); let p = c.projects.iter().find(|p| p.id == t.project_id).cloned(); Some((t, p)) }) }

    /// Công cụ riêng của app mà bot dùng được trong việc này.
    pub fn tools(&self, task: &str) -> Vec<Value> {
        let Some((t, Some(p))) = self.task_in(task) else { return vec![] };
        if t.plans() {
            return vec![json!({ "name": "propose_plan", "description": "Hand in the whole plan for the goal. The project owner reviews it before any task starts. Calling it again replaces the plan.", "inputSchema": { "type": "object", "required": ["steps"], "properties": { "steps": { "type": "array", "minItems": 1, "maxItems": MAX_STEPS, "items": { "type": "object", "required": ["title", "description", "teammate", "repository", "after"], "properties": {
                "title": { "type": "string", "description": "Short name, at most 120 characters" }, "description": { "type": "string", "description": "What to build, what is out of scope, how to check it" },
                "teammate": { "type": "string", "enum": p.mates.iter().filter(|m| Some(&m.id) != p.leader.as_ref()).map(|m| &m.name).collect::<Vec<_>>() }, "repository": { "type": "string", "enum": p.repos.iter().map(|r| short(&r.url)).collect::<Vec<_>>() },
                "after": { "type": "array", "items": { "type": "integer" }, "description": "Numbers of earlier steps, starting from 1, that must be approved first" } } } } } } })];
        }
        let names: Vec<_> = p.mates.iter().filter(|m| m.id != t.bot_id).map(|m| &m.name).collect();
        let mut out = if t.leads() { crate::lead::tools(&t) } else { vec![] };
        if names.is_empty() { return out; }
        out.push(json!({ "name": "ask_teammate", "description": "Ask another bot in this project about its work and wait for the answer.", "inputSchema": { "type": "object", "required": ["teammate", "question"], "properties": { "teammate": { "type": "string", "enum": names }, "question": { "type": "string", "description": "One complete question with the context needed to answer it" } } } }));
        out
    }

    pub fn propose(&self, task: &str, a: &Value) -> Result<String, String> {
        let (t, p) = self.task_in(task).ok_or("Unknown task")?;
        if !t.plans() || !self.is_running(task) { return Err("This task is not a running planning task".into()); }
        let steps: Vec<Step> = read_plan(a, &p.ok_or("Unknown project")?)?.into_iter().map(|s| Step { title: self.redact(&s.title), body: self.redact(&s.body), ..s }).collect();
        self.log(task, "info", "Đề xuất kế hoạch", &format!("{} việc", steps.len()));
        self.edit(|c| if let Some(j) = c.jobs.get_mut(task) { j.plan = Some(steps); });
        Ok("The plan is saved. Finish with your short closing message.".into())
    }

    pub async fn ask_mate(self: &Arc<Self>, task: &str, name: &str, question: &str) -> Result<String, String> {
        let (t, p) = self.task_in(task).ok_or("Unknown task")?; let p = p.ok_or("Unknown project")?;
        if !self.is_running(task) { return Err("This task is not running".into()); }
        let text = clip(self.redact(question.trim()).as_str(), 3_900);
        if text.is_empty() { return Err("The question is empty".into()); }
        let to = p.mates.iter().find(|m| m.id != t.bot_id && m.name.to_lowercase() == name.trim().to_lowercase()).ok_or_else(|| format!("No teammate \"{name}\""))?;
        if self.read(|c| c.jobs.get(task).is_some_and(|j| j.asked >= MAX_ASK)) { return Err(format!("You already asked {MAX_ASK} questions in this task. Decide yourself and list what is still unclear in your summary.")); }
        let me = self.read(|c| c.bots.iter().find(|b| b.id == t.bot_id).map(|b| b.name.clone())).unwrap_or_default();
        let (reply, answer) = oneshot::channel(); let id = uid();
        self.live.lock().unwrap().waits.push(Wait { id: id.clone(), task: task.into(), to: to.name.clone(), text: text.clone(), reply });
        self.log(task, "mate", &text, &format!("{me} hỏi {}", to.name));
        self.send(task, json!({ "op": "ask", "question": id, "toBot": to.id, "text": text }));
        self.edit(|c| if let Some(j) = c.jobs.get_mut(task) { j.asked += 1; });
        let got = answer.await; // rơi vào Err khi việc bị dừng
        self.changed();
        let Ok(got) = got else { return Err("The task was stopped".into()) };
        self.send(task, json!({ "op": "drop", "question": id }));
        match got {
            Some(a) => { self.log(task, "mate", &a, &format!("{} trả lời", to.name)); Ok(a) }
            None => { self.log(task, "info", "Không chờ câu trả lời nữa", &to.name); Ok(SKIPPED.into()) }
        }
    }
    /// Member không muốn chờ bot kia trả lời nữa.
    pub fn skip(&self, task: &str) { let w: Vec<Wait> = { let mut l = self.live.lock().unwrap(); let (a, b) = std::mem::take(&mut l.waits).into_iter().partition(|w| w.task == task); l.waits = b; a }; for w in w { let _ = w.reply.send(None); } }

    /// Câu hỏi và câu trả lời vừa tới từ server.
    pub fn hear(&self, all: Vec<Question>) {
        let mine = self.read(|c| c.bots.clone());
        let (fresh, ready) = {
            let mut l = self.live.lock().unwrap();
            let (done, open): (Vec<Question>, Vec<Question>) = all.into_iter().partition(|q| q.answer.is_some());
            let open: Vec<Question> = open.into_iter().filter(|q| mine.iter().any(|b| b.id == q.to_bot)).collect();
            let fresh: Vec<Question> = open.iter().filter(|q| !l.questions.iter().any(|o| o.id == q.id)).cloned().collect();
            l.questions = open;
            let (ready, rest): (Vec<Wait>, Vec<Wait>) = std::mem::take(&mut l.waits).into_iter().partition(|w| done.iter().any(|q| q.id == w.id));
            l.waits = rest;
            (fresh, ready.into_iter().filter_map(|w| { let a = done.iter().find(|q| q.id == w.id)?.answer.clone(); Some((w, a)) }).collect::<Vec<_>>())
        };
        for (w, a) in ready { let _ = w.reply.send(a); }
        let auto = self.read(|c| c.tasks.iter().filter(|t| c.auto.contains(&t.project_id)).map(|t| t.id.clone()).collect::<Vec<_>>());
        for q in fresh.into_iter().filter(|q| !q.to_task.as_ref().is_some_and(|t| auto.contains(t))) { let to = mine.iter().find(|b| b.id == q.to_bot).map(|b| b.name.clone()).unwrap_or_default(); self.notify(&format!("{} hỏi {to}", q.from_bot), &clip(&q.text, 120)); }
    }

    /// Trả lời câu hỏi của bot khác: member tự viết, hoặc cho bot của mình trả lời.
    pub async fn reply(self: &Arc<Self>, id: &str, text: Option<String>) -> Result<(), String> {
        let q = self.live.lock().unwrap().questions.iter().find(|q| q.id == id).cloned().ok_or("Câu hỏi này không còn chờ nữa")?;
        let task = q.to_task.clone().ok_or("Câu hỏi này không còn chờ nữa")?;
        let bot = self.read(|c| c.bots.iter().find(|b| b.id == q.to_bot).cloned()).ok_or("Bot này đã bị xoá")?;
        let text = match text.map(|t| t.trim().to_string()) {
            Some(t) if t.is_empty() => return Err("Hãy viết câu trả lời".into()),
            Some(t) => t,
            None => {
                self.ready().await?;
                let j = self.read(|c| c.jobs.get(&task).cloned()).filter(|j| j.started).ok_or("Bot không còn nhớ việc này trên máy. Bạn hãy tự trả lời.")?;
                { let mut l = self.live.lock().unwrap(); if l.runs.contains_key(id) { return Err("Bot đang trả lời câu này".into()); } l.runs.insert(id.into(), Run::default()); }
                self.changed();
                let r = async {
                    worktree::restore(&self.path_env, &j).await?;
                    if j.tidied { self.edit(|c| if let Some(j) = c.jobs.get_mut(&task) { j.tidied = false; }); }
                    self.learn_hidden();
                    claude::reply(self, id, &task, &j, &bot, &format!("{} asks you:\n\n{}", q.from_bot, q.text)).await
                }.await;
                let stopped = self.stopping(id);
                self.live.lock().unwrap().runs.remove(id); self.changed();
                if stopped { return Err("Đã dừng trả lời".into()); }
                r?
            }
        };
        let text = clip(&self.redact(&text), 19_000);
        { let mut l = self.live.lock().unwrap(); if !l.questions.iter().any(|x| x.id == id) { return Err("Câu hỏi này không còn chờ nữa".into()); } l.questions.retain(|x| x.id != id); }
        self.edit(|c| if let Some(j) = c.jobs.get_mut(&task) { j.told.push(format!("### {} asked\n{}\n### The answer\n{text}", q.from_bot, q.text)); });
        self.log(&task, "mate", &q.text, &format!("{} hỏi {}", q.from_bot, bot.name));
        self.log(&task, "mate", &text, &format!("{} trả lời", bot.name));
        self.send(&task, json!({ "op": "reply", "question": id, "text": text }));
        self.changed();
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn project() -> Project { let m = |i: &str, n: &str| Mate { id: i.into(), name: n.into(), role: String::new(), skills: vec![] }; let r = |u: &str| Repo { url: u.into(), branch: "main".into() }; Project { id: "p".into(), repos: vec![r("https://github.com/Nhom/api"), r("https://github.com/Nhom/web")], mates: vec![m("t", "Bot Tuấn"), m("h", "Bot Hưng")], ..Default::default() } }
    fn step(who: &str, repo: &str, after: Value) -> Value { json!({ "title": "Việc", "description": "x", "teammate": who, "repository": repo, "after": after }) }
    #[test] fn doc_ke_hoach() {
        let p = project(); let ok = read_plan(&json!({ "steps": [step("bot tuấn", "nhom/api", json!([])), step("Bot Hưng", "Nhom/web", json!([1, 1]))] }), &p).unwrap();
        assert_eq!((ok[0].bot_id.as_str(), ok[1].repo.as_str(), ok[1].after.clone()), ("t", "https://github.com/Nhom/web", vec![1]));
        for (s, why) in [(step("Ai đó", "nhom/api", json!([])), "no teammate"), (step("Bot Tuấn", "la/la", json!([])), "no repository"), (step("Bot Tuấn", "nhom/api", json!([1])), "earlier steps")] { assert!(read_plan(&json!({ "steps": [s] }), &p).unwrap_err().contains(why), "{why}"); }
        let lead = Project { leader: Some("t".into()), ..p.clone() }; assert!(read_plan(&json!({ "steps": [step("Bot Tuấn", "nhom/api", json!([]))] }), &lead).unwrap_err().ends_with("Teammates: Bot Hưng"));
        assert!(read_plan(&json!({ "steps": [] }), &p).is_err() && read_plan(&json!({}), &p).is_err());
    }
    #[test] fn ban_giao() {
        let p = project(); let before = |url: &str, b: &str| Handoff { id: "a".into(), kind: "work".into(), body: String::new(), title: "API".into(), bot: "Bot Tuấn".into(), repo: Repo { url: url.into(), branch: "main".into() }, branch: Some(b.into()), summary: "POST /login".into() };
        let mut t: Task = serde_json::from_value(json!({ "id": "1", "title": "x", "body": "", "botId": "h", "status": "new", "branch": null, "note": null, "createdAt": 0 })).unwrap();
        t.repo = p.repos[1].clone(); t.before = vec![before("https://github.com/nhom/api", "tuan/api"), before("https://github.com/nhom/web", "tuan/a"), before("https://github.com/nhom/web", "tuan/b")]; t.next = vec!["Ghép (Bot Hưng)".into()];
        let s = context(&t, &Job { remote: "origin".into(), unmerged: vec!["tuan/b".into()], ..Default::default() }, Some(&p));
        for x in ["another repository", "already in your directory", "git show origin/tuan/b", "POST /login", "Ghép (Bot Hưng)", "Bot Tuấn", "Bot Hưng (you)"] { assert!(s.contains(x), "{x}\n{s}"); }
    }
}
