//! Git: nhận ra thư mục dự án, tạo và dọn worktree, lưu code, đẩy nhánh.
use crate::{shell::{command, run}, state::{Beside, Handoff, Job}};
use regex::Regex;
use std::{path::{Component, Path, PathBuf}, time::Duration};
use unicode_normalization::{char::is_combining_mark, UnicodeNormalization};

const SHORT: Duration = Duration::from_secs(20);
const NET: Duration = Duration::from_secs(300);

pub struct Git<'a> { pub path_env: &'a str, pub dir: &'a Path }
impl Git<'_> {
    pub async fn go(&self, args: &[&str], limit: Duration) -> Result<String, String> { let mut c = command(self.path_env, "git", Some(self.dir)); c.args(args); run(c, limit).await }
    async fn short(&self, args: &[&str]) -> Result<String, String> { self.go(args, SHORT).await.map(|s| s.trim().to_string()) }
}

/// "https://github.com/Nhom/Du-An.git" và "git@github.com:nhom/du-an" là cùng một repo.
pub fn repo_key(url: &str) -> Option<String> {
    let u = url.trim().trim_end_matches('/').trim_end_matches(".git");
    let m = Regex::new(r"^(?:https?://(?:[^/@]*@)?|ssh://(?:[^/@]*@)?|[\w.-]+@)([\w.-]+\.\w+)(?::\d+)?[:/](\w[\w.-]*(?:/\w[\w.-]*)+)$").unwrap().captures(u)?;
    Some(format!("{}/{}", &m[1], &m[2]).to_lowercase())
}
/// Link repo tới từ web, nên kiểm tra lại trên máy trước khi đưa cho git.
fn safe_url(url: &str) -> bool { (url.starts_with("https://") || url.starts_with("ssh://git@") || url.starts_with("git@")) && repo_key(url).is_some() }
/// Cùng repo đó nhưng đi bằng SSH. Link https có cổng riêng thì không đoán được.
fn ssh_twin(url: &str) -> Option<String> { let (host, path) = url.strip_prefix("https://")?.trim_end_matches('/').trim_end_matches(".git").split_once('/')?; (!host.contains([':', '@'])).then(|| format!("git@{host}:{path}.git")) }
pub fn safe_ref(name: &str) -> bool { Regex::new(r"^[A-Za-z0-9][\w./-]{0,119}$").unwrap().is_match(name) && !name.contains("..") && !name.ends_with('/') && !name.ends_with(".lock") }

pub fn slug(s: &str) -> String {
    let plain: String = s.replace(['đ', 'Đ'], "d").nfd().filter(|c| !is_combining_mark(*c)).collect::<String>().to_lowercase();
    let mut out = String::new();
    for c in plain.chars() { if c.is_ascii_alphanumeric() { out.push(c) } else if !out.is_empty() && !out.ends_with('-') { out.push('-') } }
    let cut: String = out.chars().take(40).collect();
    let cut = cut.trim_matches('-').to_string();
    if cut.is_empty() { return "viec".into(); }
    /* Windows không cho đặt tên thư mục là con, nul, com1... */
    if Regex::new(r"^(con|prn|aux|nul|com\d|lpt\d)$").unwrap().is_match(&cut) { format!("viec-{cut}") } else { cut }
}

/// Trả về thư mục gốc của repo và tên remote khớp với link.
pub async fn inspect(path_env: &str, dir: &Path, url: &str) -> Result<(PathBuf, String), String> {
    let want = repo_key(url).ok_or("Link repo trên web chưa đúng")?;
    let wrong = || format!("Thư mục này không phải repo {}", want.split_once('/').map_or("", |x| x.1));
    let top = Git { path_env, dir }.short(&["rev-parse", "--show-toplevel"]).await.map_err(|_| wrong())?;
    let top = PathBuf::from(if cfg!(windows) { top.replace('/', "\\") } else { top });
    let list = Git { path_env, dir: &top }.short(&["config", "--get-regexp", r"^remote\..*\.url$"]).await.map_err(|_| wrong())?;
    let name = list.lines().filter_map(|l| l.split_once(' ')).find(|(_, u)| repo_key(u).as_deref() == Some(&want)).and_then(|(k, _)| k.strip_prefix("remote.")?.strip_suffix(".url")).ok_or_else(wrong)?;
    Ok((top.clone(), name.to_string()))
}

pub async fn clone(path_env: &str, parent: &Path, url: &str) -> Result<PathBuf, String> {
    if !safe_url(url) { return Err("Link repo trên web chưa đúng".into()); }
    let name = repo_key(url).and_then(|k| k.rsplit('/').next().map(String::from)).unwrap();
    let to = parent.join(&name);
    if to.exists() { return Err(format!("Đã có thư mục {name} ở đây. Hãy chọn chỗ khác.")); }
    let get = |url: String| { let mut c = command(path_env, "git", Some(parent)); c.args(["clone", "--", &url]).arg(&to); run(c, Duration::from_secs(1800)) };
    let Err(why) = get(url.into()).await else { return Ok(to) };
    /* nhiều người chỉ đăng nhập GitHub bằng khoá SSH, khi đó link https của repo riêng tư bị từ chối */
    if let Some(ssh) = ssh_twin(url).filter(|_| !to.exists()) { if get(ssh).await.is_ok() { return Ok(to); } }
    Err(format!("LOCK:{why}"))
}

pub fn root_of(folder: &Path) -> PathBuf { let mut n = folder.file_name().unwrap_or_default().to_os_string(); n.push("-worktrees"); folder.with_file_name(n) }

/// Chọn tên nhánh và thư mục chưa ai dùng.
pub async fn plan(path_env: &str, folder: &Path, remote: &str, member: &str, title: &str) -> (String, PathBuf) {
    let (who, what, git) = (slug(member), slug(title), Git { path_env, dir: folder });
    for n in 1.. {
        let name = if n == 1 { what.clone() } else { format!("{what}-{n}") };
        let (branch, path) = (format!("{who}/{name}"), root_of(folder).join(&name));
        let taken = path.exists() || git.short(&["show-ref", "--verify", &format!("refs/heads/{branch}")]).await.is_ok() || git.short(&["show-ref", "--verify", &format!("refs/remotes/{remote}/{branch}")]).await.is_ok();
        if !taken { return (branch, path); }
    }
    unreachable!()
}

/// Việc trước nằm cùng repo thì code của nó phải có trong worktree của việc sau.
fn same_repo<'a>(url: &str, before: &'a [Handoff]) -> Vec<&'a str> { before.iter().filter(|b| repo_key(&b.repo.url) == repo_key(url)).filter_map(|b| b.branch.as_deref()).filter(|b| safe_ref(b)).collect() }

/// Trả về commit bắt đầu, và những nhánh không tự gộp được. fresh được gộp sau commit bắt đầu, nên tính là thay đổi của việc này.
pub async fn create(path_env: &str, job: &Job, url: &str, before: &[Handoff], fresh: &[Handoff]) -> Result<(String, Vec<String>), String> {
    if !safe_ref(&job.base) || !safe_ref(&job.branch) { return Err("Tên nhánh chưa đúng".into()); }
    let git = Git { path_env, dir: &job.folder };
    git.go(&["fetch", "--no-tags", &job.remote, &format!("+refs/heads/{0}:refs/remotes/{1}/{0}", job.base, job.remote)], NET).await.map_err(|e| format!("Không lấy được nhánh {} từ repo. {e}", job.base))?;
    let (mut prior, first) = (vec![], same_repo(url, before));
    for (n, b) in first.iter().copied().chain(same_repo(url, fresh)).enumerate() {
        let own = n >= first.len();
        match git.go(&["fetch", "--no-tags", &job.remote, &format!("+refs/heads/{b}:refs/remotes/{}/{b}", job.remote)], NET).await {
            Ok(_) => prior.push((b, own)),
            /* nhánh đã bị xoá trên repo, thường là vì đã gộp vào nhánh gốc */
            Err(e) if e.contains("find remote ref") => {}
            Err(e) => return Err(format!("Không lấy được nhánh {b} của việc trước. {e}")),
        }
    }
    if !job.path.exists() { add(&git, job).await?; }
    let (here, mut failed, mut from) = (Git { path_env, dir: &job.path }, vec![], None);
    for (b, own) in prior {
        if own && from.is_none() { from = Some(here.short(&["rev-parse", "HEAD"]).await?); }
        if here.go(&["merge", "--no-edit", &format!("refs/remotes/{}/{b}", job.remote)], NET).await.is_err() { let _ = here.short(&["merge", "--abort"]).await; failed.push(b.to_string()); }
    }
    Ok((match from { Some(f) => f, None => here.short(&["rev-parse", "HEAD"]).await? }, failed))
}
/// Trưởng nhóm chỉ xem chứ không giữ thay đổi nào, nên bỏ những gì lệnh chạy thử đã sửa.
pub async fn reset(path_env: &str, job: &Job) -> Result<(), String> { Git { path_env, dir: &job.path }.go(&["reset", "--hard"], NET).await.map(|_| ()) }
/// Bỏ hẳn worktree và nhánh tạm của một lượt duyệt. Lần sau cần thì dựng lại từ đầu.
pub async fn discard(path_env: &str, job: &Job) -> Result<(), String> {
    tidy(path_env, job).await?;
    if safe_ref(&job.branch) { let _ = Git { path_env, dir: &job.folder }.short(&["branch", "-D", &job.branch]).await; }
    Ok(())
}
/// Lượt ghép đã đủ mọi nhánh và không còn chỗ đụng nhau chưa sửa.
pub async fn joined(path_env: &str, job: &Job, url: &str, all: &[Handoff]) -> Result<(), String> {
    let git = Git { path_env, dir: &job.path };
    for b in same_repo(url, all) {
        let r = format!("refs/remotes/{}/{b}", job.remote);
        if git.short(&["show-ref", "--verify", &r]).await.is_ok() && git.short(&["merge-base", "--is-ancestor", &r, "HEAD"]).await.is_err() { return Err(format!("Trưởng nhóm chưa ghép được nhánh {b}. Bấm Thử lại để làm tiếp.")); }
    }
    Ok(())
}
/// Dấu <<<<<<< còn sót nghĩa là chỗ đụng nhau chưa được sửa. Phải xem trước khi lưu, vì lưu xong thì Git coi là đã sửa.
pub async fn torn(path_env: &str, job: &Job) -> Option<String> { let l = Git { path_env, dir: &job.path }.short(&["grep", "-lE", "^(<{7}|>{7}) "]).await.ok()?; l.lines().next().map(String::from) }
/// Việc trước nằm ở repo khác: mở một bản code của nó cạnh worktree, để bot đọc và chạy thử chứ không sửa.
pub async fn beside(path_env: &str, folder: &Path, remote: &str, url: &str, before: &[Handoff], at: &Path) -> Result<(), String> {
    let git = Git { path_env, dir: folder };
    for (n, b) in same_repo(url, before).into_iter().enumerate() {
        let from = format!("refs/remotes/{remote}/{b}");
        git.go(&["fetch", "--no-tags", remote, &format!("+refs/heads/{b}:{from}")], NET).await?;
        if n == 0 { git.go(&["worktree", "add", "--detach", &at.to_string_lossy(), &from], NET).await?; continue; }
        let here = Git { path_env, dir: at };
        if let Err(e) = here.go(&["merge", "--no-edit", &from], NET).await { let _ = here.short(&["merge", "--abort"]).await; return Err(e); }
    }
    Ok(())
}
/// Dựng lại worktree đã dọn, để bot nối lại được phiên cũ.
pub async fn restore(path_env: &str, job: &Job) -> Result<(), String> {
    if job.path.exists() { return Ok(()); }
    let git = Git { path_env, dir: &job.folder };
    let _ = git.short(&["worktree", "prune"]).await;
    add(&git, job).await
}
async fn add(git: &Git<'_>, job: &Job) -> Result<(), String> {
    let (path, from) = (job.path.to_string_lossy().into_owned(), format!("refs/remotes/{}/{}", job.remote, job.base));
    let old = git.short(&["show-ref", "--verify", &format!("refs/heads/{}", job.branch)]).await.is_ok();
    let args: Vec<&str> = if old { vec!["worktree", "add", &path, &job.branch] } else { vec!["worktree", "add", "--no-track", "-b", &job.branch, &path, &from] };
    git.go(&args, NET).await.map(|_| ()).map_err(|e| format!("Không tạo được worktree. {e}"))
}

/// Chỉ nhận đường dẫn tương đối nằm trong thư mục dự án.
pub fn safe_file(f: &str) -> bool { !f.is_empty() && !f.contains(['*', '[', '?', ':']) && Path::new(f).components().all(|c| matches!(c, Component::Normal(_))) }
/// Chép file riêng của máy sang worktree. Trả về tên những file đã chép.
pub fn copy_private(folder: &Path, path: &Path, files: &[String]) -> Result<Vec<String>, String> {
    let mut done = vec![];
    for f in files.iter().filter(|f| safe_file(f)) {
        let (from, to) = (folder.join(f), path.join(f));
        if !from.is_file() || to.exists() { continue; }
        if let Some(d) = to.parent() { std::fs::create_dir_all(d).map_err(|e| e.to_string())?; }
        std::fs::copy(&from, &to).map_err(|e| format!("Không chép được {f}: {e}"))?;
        done.push(f.clone());
    }
    Ok(done)
}

/// File riêng của máy: có trong danh sách chép, và không nằm sẵn trong repo gốc. Trả về tên file và phần loại trừ cho lệnh git add.
async fn hidden(git: &Git<'_>, from: &str, private: &[String]) -> (Vec<String>, Vec<String>) {
    let mut names = vec![];
    for f in private.iter().filter(|f| safe_file(f)) { if git.short(&["cat-file", "-e", &format!("{from}:{f}")]).await.is_err() { names.push(f.clone()); } }
    let skip = names.iter().map(|f| format!(":(exclude,top){f}")).collect();
    (names, skip)
}

/// Mọi thay đổi lúc này, kể cả file mới chưa lưu vào nhánh. Dùng một chỉ mục tạm nên không đụng tới việc bot đang làm.
pub async fn peek(path_env: &str, job: &Job, private: &[String]) -> Result<String, String> {
    let git = Git { path_env, dir: &job.path };
    let from = start(job);
    let index = job.path.join(git.short(&["rev-parse", "--git-path", "index"]).await?);
    let tmp = std::env::temp_dir().join(format!("vo-index-{}", uuid::Uuid::new_v4()));
    if index.exists() { std::fs::copy(&index, &tmp).map_err(|e| e.to_string())?; }
    let (_, skip) = hidden(&git, &from, private).await;
    let go = |args: Vec<String>| { let mut c = command(path_env, "git", Some(&job.path)); c.args(args).env("GIT_INDEX_FILE", &tmp); run(c, SHORT) };
    let add = go(["add", "-A", "--", ":/"].map(String::from).into_iter().chain(skip).collect()).await;
    let out = match add { Ok(_) => go(["diff", "--cached", "--merge-base", "--no-color", "--no-ext-diff", &from].map(String::from).to_vec()).await, Err(e) => Err(e) };
    let _ = std::fs::remove_file(&tmp);
    out
}

pub struct Work { pub commits: bool, pub diff: String, /** Tài liệu đã viết hoặc sửa: đường dẫn và nội dung. */ pub docs: Vec<(String, String)> }

/// Chỗ bắt đầu tính thay đổi. Việc nhận từ bản cũ chưa ghi commit thì tính từ nhánh gốc.
fn start(job: &Job) -> String { job.from.clone().unwrap_or_else(|| format!("refs/remotes/{}/{}", job.remote, job.base)) }

/// Lưu mọi thay đổi vào nhánh, trừ những file riêng của máy.
pub async fn commit(path_env: &str, job: &Job, title: &str, private: &[String]) -> Result<Work, String> {
    let git = Git { path_env, dir: &job.path };
    let from = start(job);
    let (hidden, skip) = hidden(&git, &from, private).await;
    let mut add = vec!["add", "-A", "--", ":/"]; add.extend(skip.iter().map(String::as_str));
    git.go(&add, NET).await?;
    if git.short(&["diff", "--cached", "--quiet"]).await.is_err() { git.go(&["commit", "-m", title], NET).await.map_err(|e| format!("Không lưu được code vào nhánh. {e}"))?; }
    let changed = git.short(&["-c", "core.quotepath=false", "log", "--format=", "--name-only", &format!("{from}..HEAD")]).await?;
    if let Some(f) = changed.lines().find(|l| hidden.iter().any(|h| h == l)) { return Err(format!("Bot đã lưu file riêng {f} vào nhánh, nên app không đẩy lên. Hãy gỡ file này khỏi lịch sử nhánh rồi thử lại.")); }
    let commits = git.short(&["rev-list", "--count", &format!("{from}..HEAD")]).await? != "0";
    let diff = git.go(&["diff", "--no-color", "--no-ext-diff", &format!("{from}...HEAD")], NET).await?;
    Ok(Work { commits, diff, docs: docs(&git, &from).await })
}
/// Những file người ta đọc bằng mắt, không phải đọc code. Giới hạn trùng với Doc và MAX_DOCS trong packages/shared.
fn is_doc(f: &str) -> bool { f.len() <= 300 && f.rsplit_once('.').is_some_and(|(_, e)| ["md", "mmd", "html", "svg"].contains(&e.to_lowercase().as_str())) }
/// Lấy nội dung từ nhánh chứ không mở file, để link trỏ ra ngoài repo không bị đọc theo.
async fn docs(git: &Git<'_>, from: &str) -> Vec<(String, String)> {
    let names = git.short(&["-c", "core.quotepath=false", "diff", "--name-only", "--diff-filter=AMR", &format!("{from}...HEAD")]).await.unwrap_or_default();
    let (mut out, mut left) = (vec![], 1_500_000usize);
    for f in names.lines().filter(|f| is_doc(f)) {
        if out.len() == 30 { break; }
        let Ok(s) = git.short(&["show", &format!("HEAD:{f}")]).await else { continue };
        if s.len() > 250_000 || s.len() > left { continue; }
        left -= s.len(); out.push((f.to_string(), s));
    }
    out
}
pub async fn push(path_env: &str, job: &Job) -> Result<(), String> {
    Git { path_env, dir: &job.path }.go(&["push", &job.remote, &format!("HEAD:refs/heads/{}", job.branch)], NET).await.map(|_| ()).map_err(|e| format!("Chưa đẩy được nhánh lên repo. {e}"))
}
pub async fn close(path_env: &str, b: &Beside) { let _ = Git { path_env, dir: &b.folder }.go(&["worktree", "remove", "--force", &b.path.to_string_lossy()], NET).await; }
pub async fn tidy(path_env: &str, job: &Job) -> Result<(), String> {
    for b in &job.beside { close(path_env, b).await; }
    if !job.path.exists() { return Git { path_env, dir: &job.folder }.go(&["worktree", "prune"], SHORT).await.map(|_| ()); }
    Git { path_env, dir: &job.folder }.go(&["worktree", "remove", "--force", &job.path.to_string_lossy()], NET).await.map(|_| ()).map_err(|e| format!("Chưa dọn được. {e}"))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn cung_mot_repo() {
        for u in ["https://github.com/Nhom/Du-An.git", "git@github.com:nhom/du-an", "https://ten:mk@github.com/nhom/du-an/", "ssh://git@github.com:22/nhom/du-an.git"] { assert_eq!(repo_key(u).as_deref(), Some("github.com/nhom/du-an"), "{u}"); }
        assert_ne!(repo_key("https://gitlab.com/nhom/du-an"), repo_key("https://github.com/nhom/du-an"));
    }
    #[test] fn link_nguy_hiem() { for u in ["ext::sh -c id", "--upload-pack=x", "file:///etc", "/etc", "https://github.com/a"] { assert!(!safe_url(u), "{u}"); } }
    #[test] fn doi_sang_ssh() { assert_eq!(ssh_twin("https://github.com/Nhom/Du-An.git/").as_deref(), Some("git@github.com:Nhom/Du-An.git")); for u in ["git@github.com:a/b", "https://git.cty.vn:8443/a/b"] { assert_eq!(ssh_twin(u), None, "{u}"); } }
    #[test] fn ten_nhanh() { assert_eq!(slug("Đăng nhập & đăng ký!"), "dang-nhap-dang-ky"); assert_eq!(slug("???"), "viec"); assert_eq!(slug("CON"), "viec-con"); assert!(!safe_ref("-f") && !safe_ref("a..b") && safe_ref("tuan/auth-api")); }
    #[test] fn tai_lieu() { assert!(is_doc("docs/a.md") && is_doc("ui/Login.HTML") && is_doc("x.svg") && !is_doc("a.ts") && !is_doc("md") && !is_doc(".env")); }
    #[test] fn file_rieng() { assert!(safe_file(".env.test") && safe_file("api/.env") && !safe_file("../x") && !safe_file("/etc/passwd") && !safe_file("")); }
}
