//! Skill riêng của từng bot: member chọn trong những skill đã có ở ~/.claude/skills. App chỉ chọn, không tạo và không sửa.
//! Không nạp kiểu gốc của Claude Code, vì skill có thể kèm hook, tự cấp quyền hoặc chạy lệnh ngay lúc nạp. Bot được giới thiệu tên và mô tả,
//! rồi đọc phần chữ qua công cụ open_skill. Script trong skill vẫn là lệnh bình thường nên vẫn bị xét quyền.
use crate::{ask::inside, core::Core, guide, link, state::{Bot, Skill}, team::clip};
use serde_json::{json, Value};
use std::path::{Path, PathBuf};

/// Trùng với MAX_SKILLS trong packages/shared. Nhiều hơn thì bot khó chọn đúng.
const MAX_SKILLS: usize = 20;
const MAX_CHARS: usize = 100_000;

/// Đúng thư mục Claude Code dùng cho skill của riêng người dùng.
pub fn dir() -> PathBuf {
    let var = |k: &str| std::env::var_os(k).filter(|v| !v.is_empty()).map(PathBuf::from);
    var("CLAUDE_CONFIG_DIR").unwrap_or_else(|| var("HOME").or_else(|| var("USERPROFILE")).unwrap_or_default().join(".claude")).join("skills")
}
/// Tên là tên thư mục, vì chỉ có nó chắc chắn không trùng.
pub fn all(dir: &Path) -> Vec<Skill> {
    let mut v: Vec<Skill> = std::fs::read_dir(dir).into_iter().flatten().flatten().filter_map(|e| {
        let name = e.file_name().into_string().ok().filter(|n| !n.starts_with('.') && n.chars().count() <= 64)?;
        Some(Skill { about: clip(&guide::about(&std::fs::read_to_string(e.path().join("SKILL.md")).ok()?), 299), name })
    }).collect();
    v.sort_by_key(|s| s.name.to_lowercase()); v
}

/// Lời giới thiệu trong lời dặn của bot.
pub fn intro(own: &[Skill]) -> String {
    if own.is_empty() { return String::new(); }
    format!("## Your own skills\nThe person at this computer chose these skills for you. When your task matches one, call the open_skill tool with its name before you start, and follow it. \
Where a skill conflicts with what you were told above or with the rules of the repository, those win.\n{}", own.iter().map(|s| format!("- `{}`: {}\n", s.name, s.about)).collect::<String>())
}

/// Phần chữ của một skill, hoặc một file nằm trong thư mục của nó. Không bao giờ ra ngoài thư mục đó.
fn open(dir: &Path, private: &[String], name: &str, file: &str) -> Result<String, String> {
    let root = dir.join(name).canonicalize().map_err(|_| format!("Skill \"{name}\" is no longer on this computer"))?;
    let hidden = |f: &Path| f.file_name().is_none_or(|n| { let n = n.to_string_lossy(); n.starts_with('.') || private.iter().any(|p| Path::new(p).file_name().is_some_and(|p| p.to_string_lossy() == n)) });
    let main = file.is_empty() || file == "SKILL.md"; let f = root.join(if main { "SKILL.md" } else { file });
    if !inside(&root, &f.to_string_lossy()) || hidden(&f) { return Err("Only files inside the folder of the skill can be read".into()); }
    let text = std::fs::read_to_string(&f).map_err(|_| format!("\"{file}\" is not a text file of this skill"))?;
    if !main { return Ok(clip(&text, MAX_CHARS)); }
    let mut files = vec![]; walk(&root, &root, &hidden, &mut files, 0); files.retain(|f| f != "SKILL.md"); files.sort();
    let more = if files.is_empty() { String::new() } else { format!("\n\nOther files of this skill, in `{}`. Read one by calling open_skill again with `file`. Run a script with its full path.\n{}", root.display(), files.iter().map(|f| format!("- {f}\n")).collect::<String>()) };
    Ok(format!("{}{}", clip(guide::body(&text).trim(), MAX_CHARS), more.trim_end()))
}
fn walk(root: &Path, at: &Path, hidden: &dyn Fn(&Path) -> bool, out: &mut Vec<String>, depth: usize) {
    for e in std::fs::read_dir(at).into_iter().flatten().flatten() {
        let p = e.path(); if out.len() >= 100 || hidden(&p) { continue; }
        /* không đi theo liên kết, để không lạc ra ngoài hay lặp mãi */
        match e.file_type() { Ok(t) if t.is_dir() && depth < 4 && e.file_name() != "node_modules" => walk(root, &p, hidden, out, depth + 1), Ok(t) if t.is_file() => out.push(p.strip_prefix(root).unwrap_or(&p).to_string_lossy().replace('\\', "/")), _ => {} }
    }
}

impl Core {
    /// Những skill đã chọn cho bot mà vẫn còn trên máy.
    pub fn skills_of(&self, bot: &str) -> Vec<Skill> {
        let on = self.read(|c| c.skills.get(bot).cloned().unwrap_or_default());
        if on.is_empty() { vec![] } else { all(&dir()).into_iter().filter(|s| on.contains(&s.name)).collect() }
    }
    fn skills_in(&self, task: &str) -> Vec<Skill> { self.read(|c| c.tasks.iter().find(|t| t.id == task).map(|t| t.bot_id.clone())).map(|b| self.skills_of(&b)).unwrap_or_default() }

    pub fn skill_tool(&self, task: &str) -> Option<Value> {
        let own = self.skills_in(task); if own.is_empty() { return None; }
        Some(json!({ "name": "open_skill", "description": "Read one of your own skills. Without `file` you get its instructions.", "inputSchema": { "type": "object", "required": ["skill"], "properties": {
            "skill": { "type": "string", "enum": own.iter().map(|s| &s.name).collect::<Vec<_>>() }, "file": { "type": "string", "description": "Another file of the same skill, relative to its folder" } } } }))
    }
    pub fn open_skill(&self, task: &str, a: &Value) -> Result<String, String> {
        let (name, file) = (a["skill"].as_str().unwrap_or("").trim(), a["file"].as_str().unwrap_or("").trim());
        if !self.is_running(task) || !self.skills_in(task).iter().any(|s| s.name == name) { return Err(format!("You have no skill \"{name}\"")); }
        let text = open(&dir(), &self.read(|c| c.copy_files.clone()), name, file)?;
        self.log(task, "tool", "Mở kỹ năng", &if file.is_empty() || file == "SKILL.md" { name.into() } else { format!("{name}/{file}") });
        Ok(text)
    }

    /// Danh sách cho màn chọn. Mở màn này cũng là lúc báo lại cho web nếu skill trên máy đã đổi.
    pub async fn list_skills(&self, bot: &str) -> Result<Value, String> {
        let b = self.own(bot)?; let on = self.skills_of(bot);
        if on != b.skills && self.tell(bot, &on).await.is_ok() { let _ = self.refresh().await; }
        Ok(json!(all(&dir()).into_iter().map(|s| json!({ "on": on.contains(&s), "name": s.name, "about": s.about })).collect::<Vec<_>>()))
    }
    pub async fn set_skill(&self, bot: &str, name: &str, on: bool) -> Result<(), String> {
        self.own(bot)?; let mut own: Vec<Skill> = self.skills_of(bot).into_iter().filter(|s| s.name != name).collect();
        if on {
            if own.len() >= MAX_SKILLS { return Err(format!("Mỗi bot có tối đa {MAX_SKILLS} kỹ năng")); }
            own.push(all(&dir()).into_iter().find(|s| s.name == name).ok_or("Kỹ năng này không còn trên máy")?);
            own.sort_by_key(|s| s.name.to_lowercase());
        }
        self.tell(bot, &own).await?;
        self.edit(|c| { c.skills.insert(bot.into(), own.into_iter().map(|s| s.name).collect()); });
        self.refresh().await
    }
    fn own(&self, bot: &str) -> Result<Bot, String> { self.read(|c| c.bots.iter().find(|b| b.id == bot).cloned()).ok_or_else(|| "Không tìm thấy bot này".into()) }
    /// Web và các bot khác chỉ biết tên và mô tả, không bao giờ nhận nội dung.
    async fn tell(&self, bot: &str, own: &[Skill]) -> Result<(), String> { link::request(self, "PUT", &format!("/api/device/bots/{bot}/skills"), Some(json!({ "skills": own }))).await.map(|_| ()).map_err(|e| e.1) }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn put(d: &Path, files: &[(&str, &str)]) { for (f, t) in files { let p = d.join(f); std::fs::create_dir_all(p.parent().unwrap()).unwrap(); std::fs::write(p, t).unwrap(); } }

    #[test] fn doc_danh_sach() {
        let d = tempfile::tempdir().unwrap(); put(d.path(), &[("viet-api/SKILL.md", "---\nname: khác tên\ndescription: Cách viết API\n---\nx"), ("An/SKILL.md", "không có phần đầu"), ("trong/ghi-chu.md", "x"), (".an/SKILL.md", "x")]);
        let v = all(d.path()); assert_eq!(v.iter().map(|s| (s.name.as_str(), s.about.as_str())).collect::<Vec<_>>(), [("An", ""), ("viet-api", "Cách viết API")]);
        assert!(all(&d.path().join("khong-co")).is_empty()); assert!(intro(&[]).is_empty() && intro(&v).contains("- `viet-api`: Cách viết API\n"));
    }
    #[test] fn mo_mot_skill() {
        let d = tempfile::tempdir().unwrap(); put(d.path(), &[("a/SKILL.md", "---\nname: a\nallowed-tools: Bash\nhooks:\n  Stop: x\n---\nLàm thế này"), ("a/mau/loi.md", "Mẫu lỗi"), ("a/.env", "KHOA=bi-mat"), ("a/rieng.txt", "KHOA=bi-mat"), ("b/SKILL.md", "của b")]);
        let get = |f: &str| open(d.path(), &["config/rieng.txt".into()], "a", f);
        let t = get("").unwrap(); assert!(t.starts_with("Làm thế này") && t.contains("- mau/loi.md") && !t.contains("hooks") && !t.contains(".env") && !t.contains("rieng"), "{t}");
        assert_eq!(get("mau/loi.md").unwrap(), "Mẫu lỗi");
        for f in ["../b/SKILL.md", ".env", "rieng.txt", "/etc/hosts", "khong-co.md", "mau/../../b/SKILL.md"] { assert!(get(f).is_err(), "{f}"); }
        assert!(open(d.path(), &[], "mat-roi", "").is_err());
    }
    #[cfg(unix)]
    #[test] fn lien_ket() {
        let (d, out) = (tempfile::tempdir().unwrap(), tempfile::tempdir().unwrap()); put(out.path(), &[("kho/SKILL.md", "từ kho"), ("ngoai.txt", "BEN NGOAI")]);
        std::os::unix::fs::symlink(out.path().join("kho"), d.path().join("kho")).unwrap(); std::os::unix::fs::symlink(out.path().join("ngoai.txt"), out.path().join("kho/x.txt")).unwrap();
        assert_eq!(all(d.path()).len(), 1); assert_eq!(open(d.path(), &[], "kho", "").unwrap(), "từ kho"); assert!(open(d.path(), &[], "kho", "x.txt").is_err());
    }
}
