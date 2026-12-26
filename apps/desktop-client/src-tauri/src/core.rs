//! Bộ não của app: giữ trạng thái, điều khiển từng việc, trả lời giao diện. Không phụ thuộc Tauri nên chạy thử được riêng.
use crate::{ask::{self, Kind}, claude::{self, End}, lead, link, secrets::Secrets, shell, state::*, team::{self, Wait}, worktree};
use serde_json::{json, Value};
use std::{collections::{HashMap, HashSet, VecDeque}, path::PathBuf, sync::{Arc, Mutex, OnceLock}, time::Duration};
use tokio::sync::{oneshot, Notify};

pub type Emit = Box<dyn Fn(&str, Value) + Send + Sync>;

struct Ask { id: String, task: String, install: bool, tool: String, text: String, reply: oneshot::Sender<bool> }
#[derive(Default)]
pub struct Run { pid: u32, stop: bool, /** Claude Code đang tự xét lệnh ở lần chạy này. */ auto: bool }
#[derive(Default)]
pub struct Live { /** Số của bản trạng thái mới nhất đã nhận. */ pub rev: i64, online: bool, notice: Option<String>, asks: Vec<Ask>, /** Việc đang chạy, và câu hỏi bot đang trả lời. */ pub runs: HashMap<String, Run>, allowed: HashSet<(String, String)>, hidden: Vec<String>, login: bool, outdated: bool, /** Bot khác hỏi bot trên máy này. */ pub questions: Vec<Question>, /** Bot trên máy này đang chờ bot khác trả lời. */ pub waits: Vec<Wait>, /** Việc và câu hỏi đã tự làm rồi, xem auto.rs. */ pub tried: HashSet<(String, i64)>, /** Claude Code trên máy này không tự xét lệnh được, nên quay về hỏi member. */ pub unchecked: bool, /** Claude Code thiếu gì, xem claude::lacking. */ cli: Option<Value> }

pub struct Core {
    pub dir: PathBuf, pub path_env: String, pub http: reqwest::Client, pub mcp_token: String, pub relink: Notify, pub outbox_ready: Notify, pub wake: Notify,
    cfg: Mutex<Config>, order: Mutex<()>, pub live: Mutex<Live>, token: Mutex<Option<String>>, outbox: Mutex<VecDeque<Value>>, secrets: Box<dyn Secrets>, emit: Emit, port: OnceLock<u16>,
}

fn now() -> i64 { std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_millis() as i64 }
pub fn uid() -> String { uuid::Uuid::new_v4().to_string() }

impl Core {
    pub async fn start(dir: PathBuf, secrets: Box<dyn Secrets>, emit: Emit) -> Arc<Self> {
        let _ = std::fs::create_dir_all(dir.join("logs"));
        let outbox = std::fs::read_to_string(dir.join("outbox.jsonl")).unwrap_or_default().lines().filter_map(|l| serde_json::from_str(l).ok()).collect();
        let mut cfg = Config::load(&dir);
        let token = cfg.server.as_ref().and_then(|_| secrets.get());
        if token.is_none() { cfg.server = None; }
        let http = reqwest::Client::builder().timeout(Duration::from_secs(30)).redirect(reqwest::redirect::Policy::none()).build().unwrap();
        let core = Arc::new(Self {
            path_env: shell::user_path().await, http, mcp_token: format!("{}{}", uid(), uid()), relink: Notify::new(), outbox_ready: Notify::new(), wake: Notify::new(),
            cfg: Mutex::new(cfg), order: Mutex::default(), live: Mutex::default(), token: Mutex::new(token), outbox: Mutex::new(outbox), secrets, emit, port: OnceLock::new(), dir,
        });
        /* app bị tắt khi bot đang chạy: báo là đang tạm dừng để member bấm làm tiếp */
        let cut: Vec<String> = { let c = core.cfg.lock().unwrap(); c.tasks.iter().filter(|t| ["working", "asking"].contains(&t.status.as_str()) && c.jobs.contains_key(&t.id)).map(|t| t.id.clone()).collect() };
        for id in cut { core.status(&id, "stopped"); }
        core.learn_hidden();
        if let Err(e) = ask::serve(core.clone()).await { core.live.lock().unwrap().notice = Some(format!("Không mở được cổng hỏi quyền: {e}")); }
        tokio::spawn(link::listen(core.clone()));
        tokio::spawn(link::flush(core.clone()));
        tokio::spawn(core.clone().work_alone());
        /* xem lại mỗi phút, để member cập nhật xong là thông báo tự tắt */
        let me = core.clone(); tokio::spawn(async move { loop { let _ = me.ready().await; tokio::time::sleep(Duration::from_secs(60)).await; } });
        core
    }
    /// Xem lại Claude Code trước khi cho bot chạy. Chỉ bản quá cũ mới bị chặn, thiếu hẳn thì lúc chạy tự báo lỗi.
    pub async fn ready(&self) -> Result<(), String> {
        let now = claude::lacking(&self.path_env).await;
        let old = now.as_ref().is_some_and(|c| c["state"] == "old");
        let fix = if cfg!(windows) { "Mở PowerShell, gõ: claude update" } else { "Mở Terminal, gõ: claude update" };
        /* vừa đổi phiên bản thì thử lại chế độ tự xét lệnh, và cho bot tự làm xem lại việc đang chờ */
        let changed = { let mut l = self.live.lock().unwrap(); let changed = l.cli != now; if changed { l.cli = now; l.unchecked = false; } changed };
        if changed { self.changed(); self.wake.notify_one(); if old { self.notify("Claude Code cần cập nhật", fix); } }
        if old { Err(format!("Claude Code cần cập nhật. {fix}")) } else { Ok(()) }
    }
    pub fn set_port(&self, p: u16) { let _ = self.port.set(p); }
    pub fn port(&self) -> u16 { self.port.get().copied().unwrap_or(0) }
    pub fn link(&self) -> Option<(String, String)> { Some((self.cfg.lock().unwrap().server.clone()?, self.token.lock().unwrap().clone()?)) }
    pub fn edit<T>(&self, f: impl FnOnce(&mut Config) -> T) -> T { let r = { let mut c = self.cfg.lock().unwrap(); let r = f(&mut c); c.save(&self.dir); r }; self.changed(); r }
    pub fn read<T>(&self, f: impl FnOnce(&Config) -> T) -> T { f(&self.cfg.lock().unwrap()) }
    pub fn notify(&self, title: &str, body: &str) { (self.emit)("notify", json!({ "title": title, "body": body })); }
    pub fn is_running(&self, id: &str) -> bool { self.live.lock().unwrap().runs.contains_key(id) }
    pub fn changed(&self) { (self.emit)("view", self.view()); }

    /* ---------- server ---------- */
    pub fn set_online(&self, on: bool) { { let mut l = self.live.lock().unwrap(); if l.online == on { return; } l.online = on; } self.changed(); }
    /// Nhận trạng thái từ web. Không đọc được nghĩa là app và web khác phiên bản: phải nói ra, không được im lặng đứng chờ.
    /// Trạng thái tới từ hai đường: WebSocket, và `refresh` sau khi gửi hết hàng đợi. Bản cũ về trễ thì bỏ, nếu không nó đè mất việc hoặc câu hỏi vừa tới.
    pub fn receive(&self, v: Value) -> bool {
        let _order = self.order.lock().unwrap();
        if let Some(rev) = v["rev"].as_i64() { let mut l = self.live.lock().unwrap(); if rev < l.rev { return true; } l.rev = rev; }
        let r = serde_json::from_value::<Remote>(v); let ok = r.is_ok();
        self.live.lock().unwrap().outdated = !ok;
        match r { Ok(r) => self.apply(r), Err(_) => self.changed() }
        ok
    }
    /// Server vừa nhận tin của máy này: bản trạng thái đọc trước lúc đó mà tới sau thì đã cũ, nhận vào là việc vừa xong lại thành đang làm.
    pub fn newer_than(&self, reply: &Value) { let _order = self.order.lock().unwrap(); if let Some(rev) = reply["rev"].as_i64() { let mut l = self.live.lock().unwrap(); l.rev = l.rev.max(rev); } }
    fn apply(&self, r: Remote) {
        /* việc còn tin chưa gửi đi thì trạng thái trên máy mới hơn trạng thái server */
        let waiting: HashSet<String> = self.outbox.lock().unwrap().iter().filter_map(|o| o["taskId"].as_str().map(String::from)).collect();
        let mut r = r; let questions = std::mem::take(&mut r.questions);
        self.read(|c| for t in r.tasks.iter_mut().filter(|t| waiting.contains(&t.id) && t.status != "cancelled") { if let Some(o) = c.tasks.iter().find(|o| o.id == t.id) { t.status = o.status.clone(); } });
        let (fresh, dead, hired) = self.edit(|c| {
            let fresh: Vec<Task> = r.tasks.iter().filter(|t| ["new", "changes"].contains(&t.status.as_str()) && !c.tasks.iter().any(|o| o.id == t.id && o.status == t.status)).cloned().collect();
            let dead: Vec<String> = r.tasks.iter().filter(|t| t.status == "cancelled").map(|t| t.id.clone()).collect();
            let hired: Vec<(String, String, bool)> = r.bots.iter().filter_map(|b| Some((b, c.bots.iter().find(|o| o.id == b.id)?))).flat_map(|(b, o)| b.projects.iter().filter(|p| !o.projects.contains(p)).filter_map(|p| { let new = !c.asked.contains(p) && !c.auto.contains(p); Some((b.name.clone(), r.projects.iter().find(|x| x.id == *p)?.name.clone(), new)) }).collect::<Vec<_>>()).collect();
            (c.member, c.projects, c.bots, c.tasks) = (Some(r.me), r.projects, r.bots, r.tasks);
            (fresh, dead, hired)
        });
        for (bot, p, new) in hired { (self.emit)("notify", json!({ "title": format!("{bot} đã vào {p}"), "body": if new { "Mở app để chọn bot có tự làm hay không" } else { "Có việc mới app sẽ báo bạn" } })); }
        /* dự án đã bật tự làm thì bot tự nhận, không cần gọi member */
        let auto = self.read(|c| c.auto.clone());
        for t in fresh.into_iter().filter(|t| !auto.contains(&t.project_id)) { (self.emit)("notify", json!({ "title": if t.status == "new" { "Có việc mới" } else { "Cần sửa thêm" }, "body": t.title })); }
        for id in dead { self.stop(&id); }
        self.hear(questions); self.changed(); self.wake.notify_one();
    }
    pub fn forget(&self, why: &str) {
        self.stop_all(); self.secrets.clear(); *self.token.lock().unwrap() = None;
        { let mut l = self.live.lock().unwrap(); l.online = false; l.notice = Some(why.into()); }
        self.edit(|c| { c.server = None; });
    }
    pub fn outbox_peek(&self, n: usize) -> Vec<Value> { self.outbox.lock().unwrap().iter().take(n).cloned().collect() }
    pub fn outbox_drop(&self, n: usize) { let mut o = self.outbox.lock().unwrap(); o.drain(..n); self.outbox_save(&o); }
    fn outbox_save(&self, o: &VecDeque<Value>) { let _ = std::fs::write(self.dir.join("outbox.jsonl"), o.iter().map(|v| format!("{v}\n")).collect::<String>()); }
    pub fn send(&self, task: &str, mut op: Value) -> Value {
        op["id"] = json!(uid()); op["taskId"] = json!(task); op["at"] = json!(now());
        { let mut o = self.outbox.lock().unwrap(); o.push_back(op.clone()); self.outbox_save(&o); }
        self.outbox_ready.notify_one(); op
    }
    fn status(&self, id: &str, s: &str) { self.send(id, json!({ "op": "status", "status": s })); self.edit(|c| if let Some(t) = c.tasks.iter_mut().find(|t| t.id == id) { t.status = s.into(); }); }
    pub fn log(&self, id: &str, kind: &str, text: &str, detail: &str) {
        let op = self.send(id, json!({ "op": "event", "kind": kind, "text": self.redact(text).chars().take(19_000).collect::<String>(), "detail": self.redact(detail).chars().take(3_900).collect::<String>() }));
        if let Ok(mut f) = std::fs::OpenOptions::new().create(true).append(true).open(self.log_file(id)) { use std::io::Write; let _ = writeln!(f, "{op}"); }
        (self.emit)("log", op);
    }
    fn log_file(&self, id: &str) -> PathBuf { self.dir.join("logs").join(format!("{}.jsonl", id.chars().filter(|c| c.is_ascii_alphanumeric() || *c == '-').collect::<String>())) }

    /* giá trị trong những file riêng của máy (.env) được che trước khi rời máy */
    pub fn learn_hidden(&self) {
        let (dirs, files) = self.read(|c| (c.folders.values().map(|f| f.path.clone()).collect::<Vec<_>>(), c.copy_files.clone()));
        let mut v: Vec<String> = dirs.iter().flat_map(|d| files.iter().filter(|f| worktree::safe_file(f)).map(move |f| d.join(f))).filter_map(|f| std::fs::read_to_string(f).ok()).flat_map(|s| s.lines().filter(|l| !l.trim_start().starts_with('#')).filter_map(|l| Some(l.split_once('=')?.1.trim().trim_matches(['"', '\'']).to_string())).collect::<Vec<_>>()).filter(|x| x.len() >= 8).collect();
        v.sort_by_key(|x| std::cmp::Reverse(x.len())); self.live.lock().unwrap().hidden = v;
    }
    pub fn redact(&self, s: &str) -> String { let l = self.live.lock().unwrap(); l.hidden.iter().fold(shell::hide_login(s), |s, h| if s.contains(h.as_str()) { s.replace(h.as_str(), "••••") } else { s }) }

    /* ---------- chạy một việc ---------- */
    pub fn running(&self, id: &str, pid: u32) { let stop = { let mut l = self.live.lock().unwrap(); let r = l.runs.entry(id.into()).or_default(); r.pid = pid; r.stop }; if stop { shell::kill(pid); } }
    pub fn set_auto(&self, id: &str, on: bool) { if let Some(r) = self.live.lock().unwrap().runs.get_mut(id) { r.auto = on; } }
    pub fn stopping(&self, id: &str) -> bool { self.live.lock().unwrap().runs.get(id).is_some_and(|r| r.stop) }
    pub fn started(&self, id: &str) { self.edit(|c| if let Some(j) = c.jobs.get_mut(id) { j.started = true; }); }
    fn stop(&self, id: &str) { let pid = { let mut l = self.live.lock().unwrap(); l.asks.retain(|a| a.task != id); l.waits.retain(|w| w.task != id); l.runs.get_mut(id).map(|r| { r.stop = true; r.pid }) }; if let Some(p) = pid.filter(|p| *p > 0) { shell::kill(p); } }
    pub fn stop_all(&self) { let ids: Vec<String> = self.live.lock().unwrap().runs.keys().cloned().collect(); for id in ids { self.stop(&id); } }

    /// Bot chỉ chạy khi member bấm, hoặc khi member đã bật tự làm cho dự án đó (auto.rs).
    pub async fn begin(self: &Arc<Self>, id: &str) -> Result<(), String> {
        self.ready().await?;
        let (task, bot, member, folder) = self.read(|c| -> Result<_, String> {
            let t = c.tasks.iter().find(|t| t.id == id).cloned().ok_or("Việc này không còn nữa")?;
            if !["new", "stopped", "failed", "changes"].contains(&t.status.as_str()) { return Err("Việc này đang chạy hoặc đã xong".into()); }
            let b = c.bots.iter().find(|b| b.id == t.bot_id).cloned().ok_or("Bot của việc này đã bị xoá")?;
            /* việc đã nhận thì có sẵn worktree, không cần tìm thư mục nữa */
            let f = worktree::repo_key(&t.repo.url).and_then(|k| c.folders.get(&k).cloned());
            if f.is_none() && !c.jobs.contains_key(id) { return Err("Hãy chọn thư mục cho repo của việc này trước".into()); }
            Ok((t, b, c.member.clone().unwrap_or_default(), f))
        })?;
        {
            let mut l = self.live.lock().unwrap();
            let busy = self.read(|c| c.tasks.iter().any(|t| t.id != id && t.bot_id == bot.id && l.runs.contains_key(&t.id)));
            if l.runs.contains_key(id) || busy { return Err(format!("{} đang làm việc khác", bot.name)); }
            l.runs.insert(id.into(), Run::default());
        }
        if let Some(Folder { path: folder, remote }) = folder.filter(|_| !self.read(|c| c.jobs.contains_key(id))) {
            let (branch, path) = worktree::plan(&self.path_env, &folder, &remote, &member.name, &task.title).await;
            self.edit(|c| c.jobs.insert(id.into(), Job { branch: branch.clone(), path, folder, remote, base: task.repo.branch.clone(), session: uid(), ..Default::default() }));
            self.send(id, json!({ "op": "accept", "branch": branch }));
        }
        /* trưởng nhóm được gọi lại vì đồng đội vừa sửa, hoặc chủ dự án vừa nhắn */
        if task.leads() && task.status == "changes" { self.edit(|c| if let Some(j) = c.jobs.get_mut(id) { j.again = true; }); }
        self.status(id, "working");
        let (me, id) = (self.clone(), id.to_string());
        tokio::spawn(async move {
            let end = me.drive(&id, &task, &bot).await;
            { let mut l = me.live.lock().unwrap(); l.runs.remove(&id); l.asks.retain(|a| a.task != id); l.waits.retain(|w| w.task != id); l.allowed.retain(|a| a.0 != id); }
            match end {
                End::Done(_) => {}
                End::Stopped => { if me.read(|c| c.tasks.iter().any(|t| t.id == id && t.status != "cancelled")) { me.log(&id, "info", "Đã tạm dừng", ""); me.status(&id, "stopped"); } }
                End::Failed(e) => { me.log(&id, "error", &e, ""); me.status(&id, "failed"); (me.emit)("notify", json!({ "title": "Bot gặp lỗi", "body": task.title })); }
            }
            me.changed(); me.wake.notify_one();
        });
        Ok(())
    }

    async fn drive(self: &Arc<Self>, id: &str, task: &Task, bot: &Bot) -> End {
        let job = |me: &Self| me.read(|c| c.jobs.get(id).cloned()).unwrap_or_default();
        macro_rules! ok { ($e:expr) => { match $e { Ok(v) => v, Err(e) => return if self.stopping(id) { End::Stopped } else { End::Failed(self.redact(&e)) } } } }
        let files = self.read(|c| c.copy_files.clone());
        self.learn_hidden();
        if !job(self).ready {
            self.log(id, "info", "Tạo worktree", &job(self).branch);
            let (from, unmerged) = ok!(worktree::create(&self.path_env, &job(self), &task.repo.url, task.split().0, task.split().1).await);
            for b in &unmerged { self.log(id, "info", "Chưa tự gộp được nhánh của việc trước, bot sẽ xem riêng", b); }
            self.edit(|c| if let Some(j) = c.jobs.get_mut(id) { j.from = Some(from); j.unmerged = unmerged; });
            let copied = ok!(worktree::copy_private(&job(self).folder, &job(self).path, &files));
            self.open_beside(id, task, &files).await;
            if !copied.is_empty() { self.log(id, "info", "Chép file riêng", &copied.join(", ")); }
            self.edit(|c| if let Some(j) = c.jobs.get_mut(id) { j.ready = true; j.tidied = false; });
        } else if task.leads() && job(self).unsent.is_none() { ok!(self.catch_up(id, task, &files).await); }
        else if !job(self).path.exists() {
            /* việc đã xong và đã dọn, giờ trưởng nhóm trả về để sửa thêm */
            ok!(worktree::restore(&self.path_env, &job(self)).await); ok!(worktree::copy_private(&job(self).folder, &job(self).path, &files));
            self.edit(|c| if let Some(j) = c.jobs.get_mut(id) { j.tidied = false; });
        }
        if self.stopping(id) { return End::Stopped; }
        let j = job(self);
        let summary = match j.unsent.clone() {
            Some(s) => s,
            None => {
                let project = self.read(|c| c.projects.iter().find(|p| p.id == task.project_id).cloned());
                let first = if task.plans() { team::goal(task, project.as_ref()) } else if task.leads() { lead::prompt(task, &j, project.as_ref()) } else {
                    let (text, more) = (if task.body.is_empty() { task.title.clone() } else { format!("{}\n\n{}", task.title, task.body) }, team::context(task, &j, project.as_ref()));
                    if !task.before.is_empty() && !j.started { self.log(id, "info", "Đọc kết quả của việc trước", &task.before.iter().map(|b| format!("{} ({})", b.title, b.bot)).collect::<Vec<_>>().join(", ")); }
                    if more.is_empty() { text } else { format!("{text}\n\n{more}") }
                };
                let prompt = match (&task.note, j.started) {
                    _ if task.leads() => first,
                    (Some(n), true) if j.note_sent.as_ref() != Some(n) => format!("Your {} was reviewed and needs changes:\n\n{n}", if task.plans() { "plan (call propose_plan again with the whole new plan)" } else { "work" }),
                    (_, true) => "Continue the task from where you stopped.".into(),
                    (Some(n), false) => format!("{first}\n\nThe project owner also asks:\n{n}"),
                    (None, false) => first,
                };
                /* câu trả lời đưa ra sau khi bot đã nộp thì phiên chính chưa biết */
                let known = j.told.len();
                let prompt = if known == 0 { prompt } else { format!("{prompt}\n\n{}", team::told(&j.told)) };
                /* phiên mới, hoặc chủ dự án vừa đổi quy trình, thì đưa mô tả và quy trình kèm theo việc */
                let (name, brief) = project.as_ref().map(|p| (p.name.clone(), p.brief())).unwrap_or_default();
                let prompt = if brief.is_empty() || (j.started && j.brief_sent.as_ref() == Some(&brief)) { prompt } else {
                    self.log(id, "info", "Đọc mô tả và quy trình dự án", &name);
                    self.edit(|c| if let Some(j) = c.jobs.get_mut(id) { j.brief_sent = Some(brief.clone()); });
                    format!("{prompt}\n\n{brief}")
                };
                let mut s = match claude::work(self, task, &j, bot, &prompt).await { End::Done(s) => s, other => return other };
                self.edit(|c| if let Some(j) = c.jobs.get_mut(id) { j.told.drain(..known); });
                /* bản tách đã trả lời bot khác trong lúc bot đang làm: phiên chính phải làm đúng như đã nói */
                while !task.plans() && !task.leads() {
                    let j = job(self); let n = j.told.len();
                    if n == 0 { break; }
                    self.log(id, "info", "Đối chiếu với những gì đã trả lời bot khác", &format!("{n} câu"));
                    s = match claude::work(self, task, &j, bot, &team::recheck(&j.told)).await { End::Done(s) => s, other => return other };
                    self.edit(|c| if let Some(j) = c.jobs.get_mut(id) { j.told.drain(..n); });
                }
                if task.leads() {
                    match ok!(self.hand_in(id, task, &s).await) { Some(_) => return End::Done(s), None => self.edit(|c| if let Some(j) = c.jobs.get_mut(id) { j.again = false; }) }
                }
                if task.plans() {
                    /* việc chia mục tiêu không có code để đẩy, chỉ nộp kế hoạch */
                    let Some(steps) = job(self).plan else { return End::Failed("Bot chưa đưa ra kế hoạch. Bấm Thử lại để bot làm tiếp.".into()) };
                    self.send(id, json!({ "op": "plan", "summary": self.redact(&s).chars().take(19_000).collect::<String>(), "steps": steps }));
                    self.edit(|c| { if let Some(j) = c.jobs.get_mut(id) { j.plan = None; j.note_sent = task.note.clone(); } if let Some(t) = c.tasks.iter_mut().find(|t| t.id == id) { t.status = "review".into(); } });
                    self.notify("Kế hoạch đã xong, chờ duyệt", &task.title);
                    return End::Done(s);
                }
                self.edit(|c| if let Some(j) = c.jobs.get_mut(id) { j.unsent = Some(s.clone()); j.note_sent = task.note.clone(); });
                s
            }
        };
        let w = ok!(worktree::commit(&self.path_env, &j, &task.title, &files).await);
        /* nhánh ghép luôn phải có trên repo, vì lượt ghép cuối và chủ dự án lấy code từ đó */
        if w.commits || task.joins() { ok!(worktree::push(&self.path_env, &j).await); self.log(id, "info", "Đã đẩy nhánh lên repo", &j.branch); }
        if self.stopping(id) { return End::Stopped; }
        let docs: Vec<_> = w.docs.iter().map(|(p, s)| json!({ "path": p, "text": self.redact(s) })).collect();
        let cut: String = self.redact(&w.diff).chars().take(500_000).collect();
        self.send(id, json!({ "op": "submit", "summary": self.redact(&summary).chars().take(19_000).collect::<String>(), "diff": cut, "docs": docs }));
        self.edit(|c| { if let Some(j) = c.jobs.get_mut(id) { j.unsent = None; } if let Some(t) = c.tasks.iter_mut().find(|t| t.id == id) { t.status = if task.kind == "join" { "done" } else { "review" }.into(); } });
        /* có trưởng nhóm thì member không cần để ý từng việc, chỉ cần biết khi có báo cáo */
        let led = self.read(|c| task.goal.is_some() && c.projects.iter().any(|p| p.id == task.project_id && p.leader.is_some()));
        if task.kind == "report" { self.notify("Trưởng nhóm đã báo cáo", &task.title); } else if !led { self.notify("Bot làm xong, chờ duyệt", &task.title); }
        End::Done(summary)
    }

    /// Máy này có sẵn repo kia thì bot được xem và chạy code của việc trước. Không có thì vẫn làm, bot dựa vào bản tóm tắt.
    pub async fn open_beside(&self, id: &str, task: &Task, files: &[String]) {
        let own = worktree::repo_key(&task.repo.url); let mut seen = vec![own];
        let name = self.read(|c| c.jobs.get(id).and_then(|j| j.path.file_name().map(|n| n.to_string_lossy().into_owned()))).unwrap_or_default();
        for b in task.before.iter().filter(|b| b.branch.is_some()) {
            let key = worktree::repo_key(&b.repo.url); if seen.contains(&key) { continue; } seen.push(key.clone());
            let Some(Folder { path: folder, remote }) = key.and_then(|k| self.read(|c| c.folders.get(&k).cloned())) else { continue };
            let at = worktree::root_of(&folder).join(format!("{name}-view"));
            if !at.exists() { if let Err(e) = worktree::beside(&self.path_env, &folder, &remote, &b.repo.url, &task.before, &at).await { self.log(id, "info", "Chưa mở được code của việc trước ở repo khác", &e); continue; } }
            let _ = worktree::copy_private(&folder, &at, files);
            self.log(id, "info", "Mở code của việc trước để chạy thử", &team::short(&b.repo.url));
            self.edit(|c| if let Some(j) = c.jobs.get_mut(id) { j.beside.push(Beside { url: b.repo.url.clone(), path: at, folder }); });
        }
    }

    /// Claude Code hỏi quyền. Ok là cho phép, Err là lý do từ chối gửi lại cho bot.
    pub async fn ask(self: &Arc<Self>, task: &str, tool: &str, input: &Value) -> Result<(), String> {
        let Some(root) = self.read(|c| c.jobs.get(task).map(|j| j.path.clone())) else { return Err("Unknown task".into()) };
        if !self.live.lock().unwrap().runs.contains_key(task) { return Err("This task is not running".into()); }
        /* công cụ của chính app thì không cần hỏi */
        if ["mcp__desktop__propose_plan", "mcp__desktop__ask_teammate", "mcp__desktop__review_work", "mcp__desktop__send_back", "mcp__desktop__open_skill"].contains(&tool) { return Ok(()); }
        let kind = ask::classify(tool, input, &root);
        /* bản code của việc trước được mở ra chính là để đọc */
        if ["Read", "Glob", "Grep"].contains(&tool) { let p = input["file_path"].as_str().or(input["path"].as_str()).unwrap_or(""); if self.read(|c| c.jobs.get(task).is_some_and(|j| j.beside.iter().any(|b| ask::inside(&b.path, p)))) { return Ok(()); } }
        if let Kind::Outside(p) = &kind { self.log(task, "answer", "App đã chặn sửa file ngoài worktree", p); return Err("Files outside the worktree must not be changed. Stay inside the current directory.".into()); }
        let text = input["command"].as_str().or(input["file_path"].as_str()).map(String::from).unwrap_or_else(|| serde_json::to_string_pretty(input).unwrap_or_default());
        let rules = self.read(|c| c.rules.clone());
        /* Claude Code tự xét lệnh mà vẫn hỏi, nghĩa là nó đã chặn lệnh nhiều lần: member phải xem, dù đã tắt mục hỏi */
        let flagged = self.live.lock().unwrap().runs.get(task).is_some_and(|r| r.auto);
        if (!flagged && ((kind == Kind::Install && !rules.install) || (kind == Kind::Command && !rules.command))) || self.live.lock().unwrap().allowed.contains(&(task.into(), text.clone())) { return Ok(()); }
        let (reply, answer) = oneshot::channel();
        self.live.lock().unwrap().asks.push(Ask { id: uid(), task: task.into(), install: kind == Kind::Install, tool: tool.into(), text: text.clone(), reply });
        self.log(task, "ask", if kind == Kind::Install { "Xin cài thư viện" } else if kind == Kind::Command { "Xin chạy lệnh" } else { "Xin phép" }, &text);
        self.status(task, "asking");
        (self.emit)("notify", json!({ "title": "Bot đang chờ bạn trả lời", "body": text.chars().take(120).collect::<String>() }));
        let yes = answer.await; // rơi vào Err khi việc bị dừng
        if yes.is_err() { return Err("The task was stopped".into()); }
        let yes = yes == Ok(true);
        self.log(task, "answer", if yes { "Đã cho phép" } else { "Đã từ chối" }, "");
        if !self.live.lock().unwrap().asks.iter().any(|a| a.task == task) { self.status(task, "working"); }
        if yes { if matches!(kind, Kind::Install | Kind::Command) { self.live.lock().unwrap().allowed.insert((task.into(), text)); } Ok(()) } else { Err("The person at this computer declined. Do not retry the same command; find another way or explain what you need.".into()) }
    }

    /* ---------- giao diện ---------- */
    pub fn view(&self) -> Value {
        let c = self.cfg.lock().unwrap().clone(); let l = self.live.lock().unwrap();
        let home = std::env::var("HOME").or_else(|_| std::env::var("USERPROFILE")).unwrap_or_default();
        let show = |p: &PathBuf| { let s = p.to_string_lossy().into_owned(); if !home.is_empty() && s.starts_with(&home) { s.replacen(&home, "~", 1) } else { s } };
        /* giao diện tra thư mục bằng đúng link trên web, khỏi phải hiểu các cách viết link khác nhau */
        let folders: serde_json::Map<_, _> = c.projects.iter().flat_map(|p| p.repos.iter()).chain(c.tasks.iter().map(|t| &t.repo)).filter_map(|r| Some((r.url.clone(), json!(show(&c.folders.get(&worktree::repo_key(&r.url)?)?.path))))).collect();
        json!({
            "linked": c.server.is_some(), "online": l.online, "notice": l.notice, "login": l.login, "outdated": l.outdated, "member": c.member, "projects": c.projects, "bots": c.bots, "tasks": c.tasks,
            "folders": folders, "copyFiles": c.copy_files, "rules": c.rules, "auto": c.auto, "asked": c.asked, "unchecked": l.unchecked, "cli": l.cli, "models": c.models,
            "jobs": c.jobs.iter().map(|(k, j)| (k.clone(), json!({ "branch": j.branch, "path": show(&j.path), "tidied": j.tidied, "running": l.runs.contains_key(k) }))).collect::<serde_json::Map<_, _>>(),
            "asks": l.asks.iter().map(|a| json!({ "id": a.id, "taskId": a.task, "install": a.install, "tool": a.tool, "text": a.text })).collect::<Vec<_>>(),
            "questions": l.questions.iter().map(|q| json!({ "id": q.id, "from": q.from_bot, "botId": q.to_bot, "taskId": q.to_task, "text": q.text, "running": l.runs.contains_key(&q.id) })).collect::<Vec<_>>(),
            "waits": l.waits.iter().map(|w| json!({ "taskId": w.task, "to": w.to, "text": w.text })).collect::<Vec<_>>(),
        })
    }

    pub async fn call(self: &Arc<Self>, cmd: &str, a: Value) -> Result<Value, String> {
        let s = |k: &str| a[k].as_str().map(String::from).ok_or_else(|| format!("Thiếu {k}"));
        let api = |m: &'static str, p: String, b: Option<Value>| async move { link::request(self, m, &p, b).await.map_err(|e| e.1) };
        match cmd {
            "view" => return Ok(self.view()),
            "check" => return Ok(claude::check(&self.path_env).await),
            "login" => {
                if std::mem::replace(&mut self.live.lock().unwrap().login, true) { return Ok(Value::Null); }
                self.changed(); let r = claude::login(&self.path_env).await; self.live.lock().unwrap().login = false; self.changed(); r?;
            }
            "join" => {
                let server = link::parse_server(&s("server")?)?;
                let r = link::send(self, "POST", &format!("{server}/api/join"), None, Some(json!({ "code": s("code")?, "name": s("name")?, "device": device() }))).await.map_err(|e| e.1)?;
                let token = r["token"].as_str().ok_or("Web trả lời chưa đúng")?;
                self.secrets.set(token)?;
                *self.token.lock().unwrap() = Some(token.into());
                /* đăng ký mới thì bỏ việc và bot cũ. Thư mục code và quyền là của máy này nên giữ lại, khỏi phải chọn lần nữa */
                let other = self.read(|c| c.member.as_ref().is_some_and(|m| Some(m.id.as_str()) != r["memberId"].as_str()));
                if other { self.outbox.lock().unwrap().clear(); let _ = std::fs::remove_file(self.dir.join("outbox.jsonl")); }
                self.live.lock().unwrap().notice = None;
                self.edit(|c| { if other { *c = Config { folders: std::mem::take(&mut c.folders), copy_files: std::mem::take(&mut c.copy_files), rules: c.rules.clone(), ..Default::default() }; } c.server = Some(server); });
                self.relink.notify_waiters(); self.relink.notify_one(); self.outbox_ready.notify_one();
                self.receive(api("GET", "/api/device/state".into(), None).await?);
            }
            "set_folder" | "clone" => {
                /* chỉ nhận repo có trên web, không nhận link lạ từ giao diện */
                let (url, at) = (s("url")?, PathBuf::from(s("path")?));
                let key = worktree::repo_key(&url).filter(|_| self.read(|c| c.projects.iter().flat_map(|p| p.repos.iter()).chain(c.tasks.iter().map(|t| &t.repo)).any(|r| r.url == url))).ok_or("Repo này không còn trong dự án")?;
                let (path, remote) = if cmd == "clone" { (worktree::clone(&self.path_env, &at, &url).await?, "origin".into()) } else { worktree::inspect(&self.path_env, &at, &url).await? };
                self.edit(|c| c.folders.insert(key, Folder { path, remote })); self.learn_hidden(); self.wake.notify_one();
            }
            "save_bot" => {
                let (id, b, model) = (a["id"].as_str().map(String::from), Some(a["bot"].clone()), a["model"].as_str().map(String::from));
                /* tên này đi vào dòng lệnh, nên chỉ nhận những tên app biết. Trống là theo mặc định */
                if model.as_deref().is_some_and(|m| !m.is_empty() && !claude::MODELS.contains(&m)) { return Err("App không biết model này".into()); }
                let id = match id { Some(i) => { api("PUT", format!("/api/device/bots/{i}"), b).await?; Some(i) } None => api("POST", "/api/device/bots".into(), b).await?["id"].as_str().map(String::from) };
                /* model là chuyện của gói Claude trên máy này nên không gửi lên server */
                if let (Some(i), Some(m)) = (id, model) { self.edit(|c| { if m.is_empty() { c.models.remove(&i); } else { c.models.insert(i, m); } }); }
                self.refresh().await?;
            }
            "skills" => return self.list_skills(&s("bot")?).await,
            "set_skill" => self.set_skill(&s("bot")?, &s("name")?, a["on"].as_bool().unwrap_or(false)).await?,
            "delete_bot" => { let id = s("id")?; api("DELETE", format!("/api/device/bots/{id}"), None).await?; self.edit(|c| { c.skills.remove(&id); c.models.remove(&id); }); self.refresh().await?; }
            /* bot có thể vừa tự nhận đúng việc member đang bấm: khi đó coi như đã bấm được */
            "start" => { let id = s("id")?; if let Err(e) = self.begin(&id).await { if !self.is_running(&id) { return Err(e); } } }
            "stop" => self.stop(&s("id")?),
            "answer" => {
                let id = s("id")?;
                let ask = { let mut l = self.live.lock().unwrap(); l.asks.iter().position(|x| x.id == id).map(|i| l.asks.remove(i)) }.ok_or("Câu hỏi này không còn nữa")?;
                let _ = ask.reply.send(a["yes"].as_bool().unwrap_or(false)); self.changed();
            }
            "reply" => self.reply(&s("id")?, a["text"].as_str().map(String::from)).await?,
            "skip" => self.skip(&s("id")?),
            "log" => { let t = std::fs::read_to_string(self.log_file(&s("id")?)).unwrap_or_default(); return Ok(Value::Array(t.lines().filter_map(|l| serde_json::from_str(l).ok()).collect())); }
            "diff" => {
                let j = self.read(|c| c.jobs.get(a["id"].as_str().unwrap_or("")).cloned()).ok_or("Việc này chưa có worktree")?;
                if !j.path.exists() { return Ok(json!("")); }
                let files = self.read(|c| c.copy_files.clone());
                return worktree::peek(&self.path_env, &j, &files).await.map(|d| json!(self.redact(&d)));
            }
            "tidy" => {
                let id = s("id")?;
                if self.read(|c| c.tasks.iter().any(|t| t.id == id && !["done", "cancelled"].contains(&t.status.as_str()))) { return Err("Việc này chưa xong".into()); }
                let j = self.read(|c| c.jobs.get(&id).cloned()).ok_or("Việc này chưa có worktree")?;
                worktree::tidy(&self.path_env, &j).await?; self.edit(|c| if let Some(j) = c.jobs.get_mut(&id) { j.tidied = true; });
            }
            "set_rules" => { let r: Rules = serde_json::from_value(a["rules"].clone()).map_err(|e| e.to_string())?; self.edit(|c| c.rules = r); }
            "set_auto" => {
                let (id, on) = (s("project")?, a["on"].as_bool().unwrap_or(false));
                if on && !self.read(|c| c.projects.iter().any(|p| p.id == id)) { return Err("Bot của bạn không còn ở dự án này".into()); }
                /* bật lại là thử lại từ đầu, ví dụ sau khi cập nhật Claude Code */
                if on { let mut l = self.live.lock().unwrap(); l.unchecked = false; l.tried.clear(); }
                self.edit(|c| { c.auto.retain(|p| *p != id); if !c.asked.contains(&id) && c.projects.iter().any(|p| p.id == id) { c.asked.push(id.clone()); } if on { c.auto.push(id); } }); self.wake.notify_one();
            }
            "set_copy_files" => {
                let f: Vec<String> = serde_json::from_value(a["files"].clone()).map_err(|e| e.to_string())?;
                /* git chỉ hiểu dấu / trong tên file, nên đổi dấu \ của Windows; sai chỗ này là file riêng bị đẩy lên repo */
                let f: Vec<String> = f.into_iter().map(|x| if cfg!(windows) { x.replace('\\', "/") } else { x }).collect();
                if let Some(x) = f.iter().find(|x| !worktree::safe_file(x)) { return Err(format!("\"{x}\" phải là file nằm trong thư mục dự án")); }
                self.edit(|c| c.copy_files = f); self.learn_hidden();
            }
            "disconnect" => { self.forget("Đã ngắt khỏi web. File trên máy giữ nguyên."); self.relink.notify_one(); }
            _ => return Err("Không có lệnh này".into()),
        }
        Ok(Value::Null)
    }
    pub async fn refresh(&self) -> Result<(), String> { let v = link::request(self, "GET", "/api/device/state", None).await.map_err(|e| e.1)?; self.receive(v); Ok(()) }
}

fn device() -> String {
    if let Ok(n) = std::env::var("COMPUTERNAME") { return n; } // Windows
    let name = std::process::Command::new("hostname").output().ok().map(|o| String::from_utf8_lossy(&o.stdout).trim().trim_end_matches(".local").to_string()).filter(|s| !s.is_empty());
    name.unwrap_or_else(|| "Máy tính".into()).chars().take(80).collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    struct Empty;
    impl Secrets for Empty { fn get(&self) -> Option<String> { None } fn set(&self, _: &str) -> Result<(), String> { Ok(()) } fn clear(&self) {} }

    #[tokio::test] async fn ban_cu_ve_tre() {
        let dir = std::env::temp_dir().join(uid()); let core = Core::start(dir.clone(), Box::new(Empty), Box::new(|_, _| {})).await;
        let state = |rev: Option<i64>, names: &[&str]| { let mut v = json!({ "me": { "id": "m", "name": "An" }, "projects": [], "bots": names.iter().map(|n| json!({ "id": n, "name": n, "role": "", "shape": "drop", "color": "#000000", "memberId": "m", "projects": [] })).collect::<Vec<_>>(), "tasks": [] }); if let Some(r) = rev { v["rev"] = json!(r); } v };
        let count = || core.read(|c| c.bots.len());
        assert!(core.receive(state(Some(5), &["a", "b"]))); assert_eq!(count(), 2);
        assert!(core.receive(state(Some(4), &["a"]))); assert_eq!(count(), 2, "bản cũ không được đè bản mới");
        assert!(core.receive(state(Some(6), &["a"]))); assert_eq!(count(), 1);
        assert!(core.receive(state(None, &["a", "b"]))); assert_eq!(count(), 2, "server cũ không có số thì vẫn nhận");
        core.newer_than(&json!({ "ok": true, "rev": 9 })); assert!(core.receive(state(Some(8), &["a"]))); assert_eq!(count(), 2, "bản đọc trước khi server nhận tin thì bỏ");
        core.newer_than(&json!({ "ok": true })); assert!(core.receive(state(Some(10), &["a"]))); assert_eq!(count(), 1);
        let _ = std::fs::remove_dir_all(dir);
    }
}
