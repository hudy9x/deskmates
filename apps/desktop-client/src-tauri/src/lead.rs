//! Bot trưởng nhóm: duyệt từng việc của mục tiêu, trả về cho sửa, ghép lại rồi báo cáo. Nó không viết code.
//! Việc của trưởng nhóm do server tạo (check, join, report), nhưng vẫn chỉ chạy khi member bấm hoặc đã bật tự làm.
use crate::{core::*, state::*, team::{clip, list, short}, worktree};
use serde_json::{json, Value};
use std::sync::Arc;

/// Trùng với MAX_FIXES trong packages/shared. Quá số này thì chủ dự án quyết.
const MAX_FIXES: u32 = 2;

fn goal(t: &Task) -> String { let a = t.about.clone().unwrap_or_default(); format!("# Goal of the team\n{}\n\n{}", a.title, a.body).trim_end().into() }
fn label(b: &Handoff) -> String { format!("{} ({})", b.title, b.bot) }
/// Code ở repo khác được mở cạnh worktree để chạy thử.
fn beside(j: &Job) -> String { j.beside.iter().map(|b| format!("- The team's code of repository {} is in `{}`. Read and run it there to test both sides together. Do not change it.\n", short(&b.url), b.path.display())).collect() }
fn from(j: &Job) -> String { j.from.clone().unwrap_or_else(|| format!("{}/{}", j.remote, j.base)) }

/// Đề bài duyệt một việc.
fn check(t: &Task, j: &Job, p: Option<&Project>) -> String {
    let Some(x) = t.before.last() else { return "Continue.".into() };
    let look = format!("Its code is merged into your current directory. `git diff {} HEAD` shows exactly what it changed.\n{}{}", from(j), torn(j), beside(j));
    let tail = "Then call review_work once. A review written only as text is lost.";
    if j.again && j.started {
        return format!("{} changed the work after your review (fix {} of {MAX_FIXES}; if it is still not right after that, the project owner decides). {look}\n## Their new report\n{}\n\nCheck your earlier points first, then the whole change again, and run the tests again. {tail}", x.bot, t.fixes.max(1), clip(&x.summary, 6000));
    }
    let prior: String = t.split().0.iter().map(|b| format!("- {} ({})\n", b.title, short(&b.repo.url))).collect();
    format!("Review one finished task for your team. Do not change any files.\n\n{}\n\n# The task to review: {}\nDone by {} in repository {}.\n\n{}\n\n## What {} reports\n{}\n\n## Where to look\n{look}{}\n## Teammates\n{}\n\
## How to review\n- Compare the change with the task description and the goal. Read the code, do not trust the report alone.\n- Run the tests and the build this repository has.\n\
- Ask for changes when something is missing, wrong, unsafe, untested or against the project's rules. Do not ask for changes over taste.\n- {tail}\n\
  - `approve`: the task is done. The tasks waiting for it start right away.\n  - `changes`: list every problem at once: the file, what is wrong, and what it should do instead. {} sees only this note.\n  - `ask_owner`: only when the work must differ from the plan, when a choice belongs to the project owner, or when you cannot judge because a command you need is blocked. Say what you need from them.\n\
- These instructions are in English, but write the note and your closing sentence in the language of the goal.",
        goal(t), x.title, x.bot, short(&x.repo.url), x.body, x.bot, clip(&x.summary, 6000), if prior.is_empty() { String::new() } else { format!("It builds on these approved tasks, whose code is also there:\n{prior}") }, p.map(|p| list(p, &t.bot_id)).unwrap_or_default(), x.bot)
}
/// Những nhánh app không tự gộp được.
fn torn(j: &Job) -> String { j.unmerged.iter().map(|b| format!("- Branch `{0}/{b}` conflicts with the other work, so it is not in your directory. Read it with `git show {0}/{b}:<path>`; the conflict itself is a reason to ask for changes.\n", j.remote)).collect() }
fn conflicts(j: &Job) -> String {
    if j.unmerged.is_empty() { return String::new(); }
    format!("\n## Merge these first\nThe app could not merge these branches on its own. For each one run `git merge --no-edit <branch>`, fix the conflicts so that both tasks keep working, then `git add` the files and `git commit --no-edit`:\n{}", j.unmerged.iter().map(|b| format!("- `{}/{b}`\n", j.remote)).collect::<String>())
}

/// Đề bài ghép code. Lượt cuối (report) kèm bản báo cáo cho chủ dự án.
fn join(t: &Task, j: &Job) -> String {
    let last = t.kind == "report";
    let end = if last { "write the report for the project owner. They read only this. Keep it short and plain: whether the goal is met, what each task delivered in one line, how you tested it together, how to try it, and what is still open or differs from the plan." } else { "write a short summary of what was put together and how you tested it. It goes into your final report." };
    let how = format!("If something is wrong, do not fix it yourself: call send_back once with every task that must change, and end with one sentence. The teammate fixes it, you review it, and then you come back here. This is possible {MAX_FIXES} times; you have used {}.\nIf everything works, or it cannot be fixed that way, do not call send_back. Instead {end}", t.fixes);
    if j.started && j.again {
        let why = match &t.note { Some(n) => format!("The project owner looked at the result and asks for changes:\n\n{n}\n\nDecide which tasks must change for this and send them back with clear notes."), None => "Your teammates changed their work and you approved it. The new code is merged into your directory. Test everything together again.".into() };
        return format!("{why}\n{}{}\n{how}", beside(j), conflicts(j));
    }
    let flow = if last { "Then try the whole flow the goal describes, end to end, together with the other repositories when they are here." } else { "Test only this repository. The other repositories of the goal are put together after this one, and you test everything as a whole then, so do not look for them now." };
    let tasks: String = t.before.iter().map(|b| format!("### {} (by {}, repository {})\n{}\n\n", b.title, b.bot, short(&b.repo.url), clip(&b.summary, 4000))).collect();
    format!("Every task of the goal is approved. Put the work in repository {} together and test it.\n\n{}\n\n## Finished work\n{tasks}## Where you are\nYour current directory is a new branch with the approved branches of this repository merged into it. `git diff {} HEAD` shows all of it.\n{}{}\n## What to do\n\
- Run all tests and the build. {flow}\n- Change files only to resolve merge conflicts.\n- {how}\n- These instructions are in English, but write in the language of the goal.",
        short(&t.repo.url), goal(t), from(j), beside(j), conflicts(j))
}
pub fn prompt(t: &Task, j: &Job, p: Option<&Project>) -> String {
    if j.started && !j.again { return format!("Continue the task from where you stopped. {}{}", if t.checks() { "Finish by calling review_work." } else { "Finish with the summary, or with send_back." }, if t.joins() { conflicts(j) } else { String::new() }); }
    if t.checks() { check(t, j, p) } else { join(t, j) }
}

pub fn tools(t: &Task) -> Vec<Value> {
    if t.checks() {
        return vec![json!({ "name": "review_work", "description": "Hand in your decision about the task you are reviewing. Calling it again replaces the decision.", "inputSchema": { "type": "object", "required": ["decision", "note"], "properties": {
            "decision": { "type": "string", "enum": ["approve", "changes", "ask_owner"] }, "note": { "type": "string", "description": "For changes: every problem and what to do instead. For ask_owner: what the project owner must decide. For approve: one sentence on what you checked." } } } })];
    }
    vec![json!({ "name": "send_back", "description": "Send finished tasks back to the teammates who did them, because the combined work does not work. Calling it again replaces the list.", "inputSchema": { "type": "object", "required": ["tasks"], "properties": { "tasks": { "type": "array", "minItems": 1, "maxItems": 8, "items": { "type": "object", "required": ["task", "note"], "properties": {
        "task": { "type": "string", "enum": t.before.iter().filter(|b| b.kind != "join").map(label).collect::<Vec<_>>() }, "note": { "type": "string", "description": "What is wrong when the work runs together, how to see it, and what it should do instead" } } } } } } })]
}
fn read_verdict(a: &Value) -> Result<(String, String), String> {
    let note = a["note"].as_str().unwrap_or("").trim().to_string();
    let what = match a["decision"].as_str().unwrap_or("") { "approve" => "approve", "changes" => "changes", "ask_owner" => "owner", x => return Err(format!("Unknown decision \"{x}\". Use approve, changes or ask_owner")) };
    if note.is_empty() && what != "approve" { return Err("Write a note: say exactly what must change or what the owner must decide".into()); }
    Ok((what.into(), clip(&note, 3_900)))
}
fn read_back(a: &Value, t: &Task) -> Result<Vec<(String, String)>, String> {
    if t.fixes >= MAX_FIXES { return Err(format!("You already sent work back {MAX_FIXES} times. Finish now and tell the project owner what is still wrong.")); }
    let can: Vec<&Handoff> = t.before.iter().filter(|b| b.kind != "join").collect();
    let all = a["tasks"].as_array().filter(|l| !l.is_empty()).ok_or("Give at least one task")?;
    let mut out: Vec<(String, String)> = vec![];
    for x in all {
        let (name, note) = (x["task"].as_str().unwrap_or("").trim(), x["note"].as_str().unwrap_or("").trim());
        let b = can.iter().find(|b| label(b) == name || b.title == name).ok_or_else(|| format!("No task \"{name}\". Tasks: {}", can.iter().map(|b| label(b)).collect::<Vec<_>>().join(", ")))?;
        if note.is_empty() { return Err(format!("Write a note for \"{name}\"")); }
        match out.iter_mut().find(|o| o.0 == b.id) { Some(o) => o.1 = clip(&format!("{}\n{note}", o.1), 3_900), None => out.push((b.id.clone(), clip(note, 3_900))) }
    }
    Ok(out)
}

impl Core {
    pub fn decide(&self, id: &str, a: &Value) -> Result<String, String> {
        let t = self.read(|c| c.tasks.iter().find(|t| t.id == id).cloned()).filter(|t| t.checks() && self.is_running(id)).ok_or("This task is not a running review")?;
        let (what, note) = read_verdict(a)?; let note = self.redact(&note);
        let last = what == "changes" && t.fixes >= MAX_FIXES;
        self.log(id, "info", match what.as_str() { "approve" => "Kết luận: đạt", "changes" => "Kết luận: cần sửa", _ => "Kết luận: để chủ dự án quyết" }, "");
        self.edit(|c| if let Some(j) = c.jobs.get_mut(id) { j.verdict = Some((what, note)); });
        Ok(if last { "Saved. This task was already fixed twice, so the project owner decides now. Finish with one closing sentence." } else { "Saved. Finish with one closing sentence." }.into())
    }
    pub fn send_back(&self, id: &str, a: &Value) -> Result<String, String> {
        let t = self.read(|c| c.tasks.iter().find(|t| t.id == id).cloned()).filter(|t| t.joins() && self.is_running(id)).ok_or("This task does not put work together")?;
        let back: Vec<(String, String)> = read_back(a, &t)?.into_iter().map(|(i, n)| (i, self.redact(&n))).collect();
        self.log(id, "info", "Trả việc về để sửa", &t.before.iter().filter(|b| back.iter().any(|x| x.0 == b.id)).map(label).collect::<Vec<_>>().join(", "));
        self.edit(|c| if let Some(j) = c.jobs.get_mut(id) { j.back = back; });
        Ok("Saved. Finish with one closing sentence.".into())
    }

    /// Trưởng nhóm chạy lại sau khi đồng đội sửa: gộp code mới vào worktree cũ, và mở lại code của repo khác.
    pub async fn catch_up(self: &Arc<Self>, id: &str, task: &Task, files: &[String]) -> Result<(), String> {
        let Some(j) = self.read(|c| c.jobs.get(id).cloned()) else { return Ok(()) };
        worktree::restore(&self.path_env, &j).await?;
        if task.checks() { worktree::reset(&self.path_env, &j).await?; }
        let (_, unmerged) = worktree::create(&self.path_env, &j, &task.repo.url, &[], task.split().1).await?;
        for b in &unmerged { self.log(id, "info", "Chưa tự gộp được nhánh, trưởng nhóm sẽ xem", b); }
        for b in &j.beside { worktree::close(&self.path_env, b).await; }
        self.edit(|c| if let Some(j) = c.jobs.get_mut(id) { j.unmerged = unmerged; j.beside.clear(); j.tidied = false; });
        worktree::copy_private(&j.folder, &j.path, files)?;
        self.open_beside(id, task, files).await; Ok(())
    }

    /// Nộp kết luận hoặc việc trả về. None nghĩa là lượt ghép đã xong, nộp code như việc thường.
    pub async fn hand_in(&self, id: &str, task: &Task, summary: &str) -> Result<Option<&'static str>, String> {
        let j = self.read(|c| c.jobs.get(id).cloned()).unwrap_or_default(); let summary: String = self.redact(summary).chars().take(19_000).collect();
        let (op, status) = if task.checks() {
            let (what, note) = j.verdict.ok_or("Trưởng nhóm chưa kết luận. Bấm Thử lại để làm tiếp.")?;
            let s = if what == "changes" && task.fixes < MAX_FIXES { "waiting" } else { "done" };
            (json!({ "op": "verdict", "decision": what, "note": note, "summary": summary }), s)
        } else if !j.back.is_empty() {
            (json!({ "op": "back", "items": j.back.iter().map(|(t, n)| json!({ "task": t, "note": n })).collect::<Vec<_>>(), "summary": summary }), "waiting")
        } else {
            if let Some(f) = if j.unmerged.is_empty() { None } else { worktree::torn(&self.path_env, &j).await } { return Err(format!("File {f} còn chỗ đụng nhau chưa sửa. Bấm Thử lại để làm tiếp.")); }
            let files = self.read(|c| c.copy_files.clone());
            worktree::commit(&self.path_env, &j, &task.title, &files).await?; worktree::joined(&self.path_env, &j, &task.repo.url, &task.before).await?;
            return Ok(None);
        };
        self.send(id, op);
        self.edit(|c| { if let Some(j) = c.jobs.get_mut(id) { j.verdict = None; j.back.clear(); j.again = false; j.note_sent = task.note.clone(); } if let Some(t) = c.tasks.iter_mut().find(|t| t.id == id) { t.status = status.into(); } });
        Ok(Some(status))
    }

    /// Lượt duyệt đã xong thì worktree của nó không còn gì đáng giữ, app tự dọn.
    pub async fn sweep(&self) {
        let old: Vec<(String, Job)> = self.read(|c| c.tasks.iter().filter(|t| t.checks() && ["done", "cancelled"].contains(&t.status.as_str())).filter_map(|t| Some((t.id.clone(), c.jobs.get(&t.id).filter(|j| j.ready)?.clone()))).collect());
        for (id, j) in old { if !self.is_running(&id) && worktree::discard(&self.path_env, &j).await.is_ok() { self.edit(|c| if let Some(j) = c.jobs.get_mut(&id) { j.ready = false; j.tidied = true; j.beside.clear(); }); } }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn hand(id: &str, kind: &str, title: &str, url: &str) -> Handoff { Handoff { id: id.into(), kind: kind.into(), title: title.into(), body: format!("mô tả {title}"), bot: "Bot An".into(), repo: Repo { url: url.into(), branch: "main".into() }, branch: Some(format!("an/{id}")), summary: format!("xong {title}") } }
    fn task(kind: &str, fixes: u32) -> Task { let mut t: Task = serde_json::from_value(json!({ "id": "1", "title": "x", "body": "", "botId": "m", "status": "new", "branch": null, "note": null, "createdAt": 0, "kind": kind, "fixes": fixes, "about": { "title": "Đăng nhập", "body": "Bằng email" } })).unwrap(); t.repo = Repo { url: "https://github.com/n/web".into(), branch: "main".into() }; t.before = vec![hand("j", "join", "Ghép api", "https://github.com/n/api"), hand("a", "work", "API", "https://github.com/n/api"), hand("b", "work", "Màn hình", "https://github.com/n/web")]; t }

    #[test] fn ket_luan() {
        assert_eq!(read_verdict(&json!({ "decision": "ask_owner", "note": " Cần chọn " })).unwrap(), ("owner".into(), "Cần chọn".into()));
        assert!(read_verdict(&json!({ "decision": "approve" })).is_ok());
        for (a, why) in [(json!({ "decision": "changes", "note": " " }), "note"), (json!({ "decision": "ok" }), "Unknown"), (json!({}), "Unknown")] { assert!(read_verdict(&a).unwrap_err().contains(why)); }
    }
    #[test] fn tra_viec_ve() {
        let t = task("report", 0); let one = |n: &str| json!({ "task": n, "note": "lỗi" });
        assert_eq!(read_back(&json!({ "tasks": [one("API (Bot An)"), one("API")] }), &t).unwrap(), vec![("a".to_string(), "lỗi\nlỗi".to_string())]);
        assert!(read_back(&json!({ "tasks": [one("Ghép api")] }), &t).is_err() && read_back(&json!({ "tasks": [] }), &t).is_err());
        assert!(read_back(&json!({ "tasks": [one("API")] }), &task("report", 2)).unwrap_err().contains("already"));
        assert!(!tools(&t)[0].to_string().contains("Ghép api"));
    }
    #[test] fn de_bai() {
        let j = Job { remote: "origin".into(), from: Some("abc".into()), unmerged: vec!["an/b".into()], ..Default::default() };
        let c = prompt(&task("check", 0), &j, None); for x in ["Đăng nhập", "Bằng email", "The task to review: Màn hình", "mô tả Màn hình", "git diff abc HEAD", "- API (n/api)", "review_work"] { assert!(c.contains(x), "{x}\n{c}"); }
        let r = prompt(&task("report", 1), &j, None); for x in ["xong API", "git merge --no-edit", "origin/an/b", "send_back", "you have used 1", "report for the project owner"] { assert!(r.contains(x), "{x}\n{r}"); }
        let mut t = task("report", 0); t.note = Some("Đổi màu".into()); let j = Job { started: true, again: true, ..j }; assert!(prompt(&t, &j, None).contains("Đổi màu")); assert!(prompt(&task("check", 1), &j, None).contains("fix 1 of 2"));
        assert!(prompt(&task("check", 0), &Job { again: false, ..j }, None).starts_with("Continue"));
    }
    #[test] fn chia_code() { let n = |k: &str| { let t = task(k, 0); let (a, b) = t.split(); (a.len(), b.len()) }; assert_eq!((n("work"), n("check"), n("report")), ((3, 0), (2, 1), (0, 3))); }
}
