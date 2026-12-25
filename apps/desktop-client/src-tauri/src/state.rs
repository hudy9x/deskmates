//! Những gì app nhớ giữa các lần mở. Mã kết nối không nằm ở đây, xem secrets.rs.
use serde::{Deserialize, Serialize};
use std::{collections::BTreeMap, path::{Path, PathBuf}};

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
pub struct Repo { pub url: String, pub branch: String }

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Project { pub id: String, pub name: String, pub description: String, pub workflow: String, pub repos: Vec<Repo>, /** Mọi bot trong dự án, kể cả bot ở máy khác. */ pub mates: Vec<Mate>, /** Id bot trưởng nhóm. */ pub leader: Option<String> }
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Mate { pub id: String, pub name: String, pub role: String, pub skills: Vec<Skill> }
/// Tên và mô tả của một skill. Nội dung thì chỉ nằm trên máy có nó.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Skill { pub name: String, pub about: String }
impl Project {
    /// Những gì bot cần biết về dự án trước khi làm. Trống nếu chủ dự án chưa viết gì.
    pub fn brief(&self) -> String {
        let mut s = String::new();
        if !self.description.is_empty() { s += &format!("## About the project \"{}\"\n{}\n\n", self.name, self.description); }
        if !self.workflow.is_empty() { s += &format!("## Workflow the project owner wants for every task\nFollow these steps in order, within the rules you already have. If a step cannot be done here, say so in your summary.\n{}\n", self.workflow); }
        s.trim_end().into()
    }
}

/// Code gốc của một repo trên máy này.
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Folder { pub path: PathBuf, pub remote: String }

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
pub struct Member { pub id: String, pub name: String }

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Bot { pub id: String, pub name: String, pub role: String, pub shape: String, pub color: String, /** Id các dự án bot đang ở. Trống là đang chờ chủ dự án thêm. */ #[serde(default)] pub projects: Vec<String>, #[serde(default)] pub skills: Vec<Skill> }

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Task { pub id: String, #[serde(default)] pub project_id: String, pub title: String, pub body: String, pub bot_id: String, #[serde(default)] pub repo: Repo, pub status: String, pub branch: Option<String>, pub note: Option<String>, pub created_at: i64, #[serde(default)] pub updated_at: i64,
    /** "plan" là chia mục tiêu. "check", "join", "report" là việc của trưởng nhóm: duyệt một việc, ghép code một repo, ghép lần cuối rồi báo cáo. */ #[serde(default)] pub kind: String,
    /** Kết quả của những việc phải xong trước. */ #[serde(default)] pub before: Vec<Handoff>,
    /** Những việc đang chờ việc này. */ #[serde(default)] pub next: Vec<String>,
    #[serde(default)] pub goal: Option<String>, /** Số lần trưởng nhóm đã nhờ sửa hoặc trả việc về. */ #[serde(default)] pub fixes: u32, /** Mục tiêu của cả đội, chỉ có ở việc của trưởng nhóm. */ #[serde(default)] pub about: Option<About> }
#[derive(Clone, Debug, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct About { pub title: String, pub body: String }
impl Task {
    pub fn plans(&self) -> bool { self.kind == "plan" }
    pub fn checks(&self) -> bool { self.kind == "check" }
    pub fn joins(&self) -> bool { self.kind == "join" || self.kind == "report" }
    pub fn leads(&self) -> bool { self.checks() || self.joins() }
    /// Code phải có sẵn trước khi tính thay đổi, và code của chính việc này: việc cần duyệt, hoặc mọi nhánh cần ghép.
    pub fn split(&self) -> (&[Handoff], &[Handoff]) { let n = self.before.len(); self.before.split_at(if self.joins() { 0 } else if self.checks() { n.saturating_sub(1) } else { n }) }
}

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
#[serde(default)]
pub struct Handoff { pub id: String, pub kind: String, pub title: String, pub body: String, pub bot: String, pub repo: Repo, pub branch: Option<String>, pub summary: String }

/// Một bước trong kế hoạch bot đề xuất. after là số thứ tự, từ 1.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Step { pub title: String, pub body: String, pub bot_id: String, pub repo: String, pub after: Vec<usize> }

/// Bot hỏi bot. Có thể là câu hỏi bot trên máy này, hoặc câu trả lời cho bot trên máy này.
#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Question { pub id: String, pub from_bot: String, pub to_bot: String, pub to_task: Option<String>, pub text: String, pub answer: Option<String> }

/// Trạng thái server gửi xuống.
#[derive(Clone, Debug, Deserialize)]
pub struct Remote { pub me: Member, pub projects: Vec<Project>, pub bots: Vec<Bot>, pub tasks: Vec<Task>, #[serde(default)] pub questions: Vec<Question> }

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Rules { pub install: bool, pub command: bool, /** Hai mục trên áp dụng cả ở những dự án đã bật tự làm. */ #[serde(default)] pub each: bool }
impl Default for Rules { fn default() -> Self { Self { install: true, command: true, each: false } } }

/// Một việc đã nhận: worktree nào, nhánh nào, phiên Claude nào.
#[derive(Clone, Debug, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Job {
    pub branch: String,
    pub path: PathBuf,
    pub folder: PathBuf,
    pub remote: String,
    pub base: String,
    pub session: String,
    /// Phiên Claude đã mở được lần nào chưa. Rồi thì lần sau nối tiếp phiên cũ.
    pub started: bool,
    /// Tổng tiền của phiên Claude tính tới lượt chạy gần nhất. Lượt sau báo số cộng dồn, nên phải trừ phần này đi.
    pub spent: f64,
    /// Worktree đã tạo và chép xong file riêng.
    pub ready: bool,
    /// Bot đã làm xong nhưng chưa đẩy được nhánh lên repo.
    pub unsent: Option<String>,
    /// Ghi chú sửa gần nhất đã gửi cho bot.
    pub note_sent: Option<String>,
    /// Mô tả và quy trình dự án đã đưa cho bot. Đổi trên web thì đưa lại ở lần chạy sau.
    pub brief_sent: Option<String>,
    pub tidied: bool,
    /// Commit lúc bot bắt đầu, đã gồm code của việc trước. Phần thay đổi của việc được tính từ đây.
    pub from: Option<String>,
    /// Nhánh của việc trước mà app không tự gộp được.
    pub unmerged: Vec<String>,
    /// Kế hoạch bot vừa đề xuất, chưa gửi lên web.
    pub plan: Option<Vec<Step>>,
    /// Trưởng nhóm vừa kết luận về việc đang duyệt: quyết định và lời nhắn.
    pub verdict: Option<(String, String)>,
    /// Những việc trưởng nhóm vừa trả về: id việc và điều cần sửa.
    pub back: Vec<(String, String)>,
    /// Đồng đội vừa sửa xong, trưởng nhóm phải xem lại.
    pub again: bool,
    /// Số câu đã hỏi bot khác.
    pub asked: u32,
    /// Những câu đã trả lời bot khác mà phiên làm việc chính chưa biết, vì câu trả lời do bản tách hoặc member đưa ra.
    pub told: Vec<String>,
    /// Code của việc trước nằm ở repo khác, mở sẵn để bot đọc và chạy thử.
    pub beside: Vec<Beside>,
}
#[derive(Clone, Debug, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Beside { pub url: String, pub path: PathBuf, pub folder: PathBuf }

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Config {
    pub server: Option<String>,
    pub member: Option<Member>,
    pub projects: Vec<Project>,
    pub bots: Vec<Bot>,
    pub tasks: Vec<Task>,
    /// Thư mục của từng repo, theo khoá trong worktree::repo_key.
    pub folders: BTreeMap<String, Folder>,
    pub copy_files: Vec<String>,
    pub rules: Rules,
    /// Id những dự án member cho bot tự làm. Chỉ đổi được trên máy này.
    pub auto: Vec<String>,
    /// Id những dự án đã hỏi member có cho bot tự làm không, để chỉ hỏi một lần.
    pub asked: Vec<String>,
    /// Tên những skill trong ~/.claude/skills đã chọn cho từng bot, theo id bot.
    pub skills: BTreeMap<String, Vec<String>>,
    /// Model member chọn cho từng bot, theo id bot. Không có thì theo mặc định của Claude Code.
    pub models: BTreeMap<String, String>,
    pub jobs: BTreeMap<String, Job>,
}
impl Default for Config {
    fn default() -> Self {
        Self { server: None, member: None, projects: vec![], bots: vec![], tasks: vec![], folders: BTreeMap::new(), copy_files: vec![".env".into()], rules: Rules::default(), auto: vec![], asked: vec![], skills: BTreeMap::new(), models: BTreeMap::new(), jobs: BTreeMap::new() }
    }
}
impl Config {
    pub fn load(dir: &Path) -> Self { std::fs::read(dir.join("config.json")).ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or_default() }
    /// Ghi ra file tạm rồi đổi tên, để mất điện giữa chừng cũng không hỏng file cũ.
    pub fn save(&self, dir: &Path) {
        let tmp = dir.join("config.json.tmp");
        if std::fs::write(&tmp, serde_json::to_vec_pretty(self).unwrap()).is_ok() { let _ = std::fs::rename(tmp, dir.join("config.json")); }
    }
}
