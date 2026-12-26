//! Tự làm: member bật một lần cho mỗi dự án thì bot tự nhận việc, tự trả lời bot khác và tự chạy lệnh thường.
//! Công tắc chỉ nằm trên máy member. Web và server không bật được, cũng không được báo để dựa vào đó.
use crate::{core::Core, state::*, worktree::repo_key};
use std::sync::Arc;

pub enum Next { Task(Task), Question(Question), /** Chưa biết code nằm đâu trên máy, phải để member chọn. */ Folder(Task) }

/// Bot còn việc đang dừng hoặc bị lỗi thì chờ member xem đã, để bấm dừng là dừng thật, và hết hạn mức thì không làm hỏng cả hàng việc.
pub fn stuck(c: &Config, bot: &str) -> bool { c.tasks.iter().any(|t| t.bot_id == bot && c.auto.contains(&t.project_id) && ["stopped", "failed"].contains(&t.status.as_str())) }

/// Những gì bot nên tự làm lúc này. Sửa việc cũ trước, rồi việc mới theo thứ tự được giao.
pub fn next(c: &Config, questions: &[Question], busy: impl Fn(&str) -> bool, tried: impl Fn(&(String, i64)) -> bool) -> Vec<Next> {
    let on = |t: &Task| c.auto.contains(&t.project_id);
    let mut out: Vec<Next> = questions.iter().filter(|q| q.answer.is_none() && !tried(&(q.id.clone(), 0)) && c.tasks.iter().any(|t| Some(&t.id) == q.to_task.as_ref() && on(t))).cloned().map(Next::Question).collect();
    /* vừa bấm dừng thì tiến trình đã hết mà trạng thái chưa kịp đổi: lúc đó bot chưa phải là rảnh */
    let busy = |b: &str| busy(b) || c.tasks.iter().any(|t| t.bot_id == b && ["working", "asking"].contains(&t.status.as_str()));
    let mut todo: Vec<&Task> = c.tasks.iter().filter(|t| on(t) && ["new", "changes"].contains(&t.status.as_str()) && !busy(&t.bot_id) && !stuck(c, &t.bot_id)).collect();
    todo.sort_by_key(|t| (t.status != "changes", t.created_at));
    let mut bots: Vec<&str> = vec![];
    for t in todo {
        if bots.contains(&t.bot_id.as_str()) { continue; }
        let known = c.jobs.contains_key(&t.id) || repo_key(&t.repo.url).is_some_and(|k| c.folders.contains_key(&k));
        if !known { if !tried(&(t.id.clone(), -1)) { out.push(Next::Folder(t.clone())); } continue; }
        /* mỗi lần giao chỉ tự nhận một lần, để tin cũ đến trễ không làm bot chạy lại */
        if tried(&(t.id.clone(), t.updated_at)) { continue; }
        bots.push(&t.bot_id); out.push(Next::Task(t.clone()));
    }
    out
}

impl Core {
    /// Chạy suốt đời app. Mỗi lần có việc mới, có câu hỏi, hoặc bot vừa rảnh thì xem lại một lượt.
    pub async fn work_alone(self: Arc<Self>) { loop { self.wake.notified().await; self.step().await; self.sweep().await; } }

    async fn step(self: &Arc<Self>) {
        /* đã ngắt khỏi web thì không tự làm gì nữa, dù việc cũ còn trong máy */
        if self.link().is_none() { return; }
        let todo = { let l = self.live.lock().unwrap(); let open: Vec<Question> = l.questions.iter().filter(|q| !l.runs.contains_key(&q.id)).cloned().collect(); self.read(|c| next(c, &open, |b| c.tasks.iter().any(|t| t.bot_id == b && l.runs.contains_key(&t.id)), |k| l.tried.contains(k))) };
        /* bản quá cũ thì chưa đánh dấu đã thử, để cập nhật xong bot tự làm tiếp */
        if !todo.is_empty() && self.ready().await.is_err() { return; }
        for x in todo {
            let key = match &x { Next::Task(t) => (t.id.clone(), t.updated_at), Next::Question(q) => (q.id.clone(), 0), Next::Folder(t) => (t.id.clone(), -1) };
            self.live.lock().unwrap().tried.insert(key);
            match x {
                Next::Task(t) => match self.begin(&t.id).await {
                    Ok(()) => { self.log(&t.id, "info", "Bot tự nhận việc", ""); self.notify("Bot tự nhận việc", &t.title); }
                    /* member vừa bấm trước một nhịp thì không phải lỗi */
                    Err(e) => if !self.is_running(&t.id) { self.notify("Bot chưa tự nhận được việc", &e); }
                },
                Next::Folder(t) => self.notify("Bot cần biết code nằm ở đâu", &t.title),
                Next::Question(q) => { let me = self.clone(); tokio::spawn(async move { if let Err(e) = me.reply(&q.id, None).await { if me.live.lock().unwrap().questions.iter().any(|x| x.id == q.id) { me.notify(&format!("{} đang chờ bạn trả lời", q.from_bot), &e); } } }); }
            }
        }
    }
    /// Có nên để Claude Code tự xét từng lệnh thay vì hỏi member không.
    pub fn trusts(&self, project: &str) -> bool { !self.live.lock().unwrap().unchecked && self.read(|c| c.auto.iter().any(|p| p == project) && !c.rules.each) }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    fn task(id: &str, bot: &str, project: &str, status: &str, at: i64) -> Task { serde_json::from_value(json!({ "id": id, "projectId": project, "title": id, "body": "", "botId": bot, "repo": { "url": "https://github.com/a/b", "branch": "main" }, "status": status, "branch": null, "note": null, "createdAt": at, "updatedAt": at })).unwrap() }
    fn config(tasks: Vec<Task>) -> Config { let mut c = Config { auto: vec!["p".into()], tasks, ..Default::default() }; c.folders.insert("github.com/a/b".into(), Folder { path: "/x".into(), remote: "origin".into() }); c }
    fn names(v: Vec<Next>) -> Vec<String> { v.into_iter().map(|x| match x { Next::Task(t) => t.id, Next::Question(q) => format!("?{}", q.id), Next::Folder(t) => format!("/{}", t.id) }).collect() }

    #[test] fn chon_viec() {
        let c = config(vec![task("moi-2", "a", "p", "new", 3), task("moi-1", "a", "p", "new", 2), task("sua", "a", "p", "changes", 9), task("khac", "b", "q", "new", 1), task("b1", "b", "p", "new", 5)]);
        assert_eq!(names(next(&c, &[], |_| false, |_| false)), ["sua", "b1"], "mỗi bot một việc, việc sửa đi trước, dự án chưa bật thì không đụng");
        assert_eq!(names(next(&c, &[], |b| b == "a", |_| false)), ["b1"]);
        assert_eq!(names(next(&c, &[], |_| false, |k| *k == ("sua".into(), 9))), ["moi-1", "b1"]);
    }
    #[test] fn dung_hoac_loi_thi_cho_member() {
        for s in ["stopped", "failed"] { let c = config(vec![task("cu", "a", "p", s, 1), task("moi", "a", "p", "new", 2), task("b1", "b", "p", "new", 3)]); assert_eq!(names(next(&c, &[], |_| false, |_| false)), ["b1"], "{s}"); }
        let c = config(vec![task("cu", "a", "q", "failed", 1), task("moi", "a", "p", "new", 2)]); assert_eq!(names(next(&c, &[], |_| false, |_| false)), ["moi"]);
    }
    #[test] fn chua_kip_doi_trang_thai() { for s in ["working", "asking"] { let c = config(vec![task("cu", "a", "p", s, 1), task("moi", "a", "p", "new", 2)]); assert!(next(&c, &[], |_| false, |_| false).is_empty(), "{s}"); } }
    #[test] fn chua_co_thu_muc() {
        let mut c = config(vec![task("x", "a", "p", "new", 1)]); c.folders.clear();
        assert_eq!(names(next(&c, &[], |_| false, |_| false)), ["/x"]); assert!(next(&c, &[], |_| false, |k| k.1 == -1).is_empty());
    }
    #[test] fn cau_hoi() {
        let c = config(vec![task("t", "a", "p", "review", 1), task("u", "a", "q", "review", 1)]);
        let q = |id: &str, to: Option<&str>| Question { id: id.into(), from_bot: "B".into(), to_bot: "a".into(), to_task: to.map(Into::into), text: "?".into(), answer: None };
        assert_eq!(names(next(&c, &[q("1", Some("t")), q("2", Some("u")), q("3", None)], |_| true, |_| false)), ["?1"], "bot đang bận vẫn trả lời được");
    }
}
