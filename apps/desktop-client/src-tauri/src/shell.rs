//! Chạy lệnh ngoài (git, claude) với đúng PATH của người dùng.
use std::{path::Path, process::Stdio, time::Duration};
use tokio::process::{Child, Command};

/// App mở bằng biểu tượng trên macOS chỉ có PATH rất ngắn, nên hỏi shell đăng nhập của người dùng.
pub async fn user_path() -> String {
    let now = std::env::var("PATH").unwrap_or_default();
    #[cfg(unix)]
    {
        let shell = std::env::var("SHELL").unwrap_or_else(|_| "/bin/zsh".into());
        let mut c = Command::new(shell);
        c.args(["-ilc", "printf '\\n__PATH__%s__END__\\n' \"$PATH\""]).stdin(Stdio::null()).stderr(Stdio::null()).kill_on_drop(true);
        let found = tokio::time::timeout(Duration::from_secs(6), c.output()).await.ok().and_then(Result::ok)
            .and_then(|o| { let s = String::from_utf8_lossy(&o.stdout).into_owned(); Some(s.split_once("__PATH__")?.1.split_once("__END__")?.0.to_string()) });
        let home = std::env::var("HOME").unwrap_or_default();
        let mut all: Vec<String> = Vec::new();
        for p in found.unwrap_or_default().split(':').chain(now.split(':')).map(String::from).chain([format!("{home}/.local/bin"), "/opt/homebrew/bin".into(), "/usr/local/bin".into()]) {
            if !p.is_empty() && !all.contains(&p) { all.push(p); }
        }
        all.join(":")
    }
    #[cfg(windows)]
    {
        /* chỗ cài mặc định, phòng khi Claude hoặc Git vừa cài mà PATH chưa kịp đổi */
        let at = |k: &str, rest: &str| std::env::var_os(k).map(|d| Path::new(&d).join(rest));
        let more = [at("USERPROFILE", r".local\bin"), at("ProgramFiles", r"Git\cmd"), at("LOCALAPPDATA", r"Programs\Git\cmd"), at("LOCALAPPDATA", r"Microsoft\WinGet\Links"), at("APPDATA", "npm")];
        let mut all: Vec<_> = std::env::split_paths(&now).collect();
        for d in more.into_iter().flatten() { if !all.contains(&d) { all.push(d); } }
        std::env::join_paths(all).ok().and_then(|p| p.into_string().ok()).unwrap_or(now)
    }
}

pub fn command(path_env: &str, program: &str, cwd: Option<&Path>) -> Command {
    let mut c = Command::new(find(path_env, program));
    c.env("PATH", path_env).env("GIT_TERMINAL_PROMPT", "0").stdin(Stdio::null()).stdout(Stdio::piped()).stderr(Stdio::piped()).kill_on_drop(true);
    if let Some(d) = cwd { c.current_dir(d); }
    #[cfg(unix)]
    c.process_group(0);
    #[cfg(windows)]
    {
        c.creation_flags(NO_WINDOW);
        /* thư mục node_modules hay dài quá 260 ký tự, là mức Windows cho phép mặc định */
        c.envs([("GIT_CONFIG_COUNT", "1"), ("GIT_CONFIG_KEY_0", "core.longpaths"), ("GIT_CONFIG_VALUE_0", "true")]);
    }
    c
}

fn find(path_env: &str, program: &str) -> std::path::PathBuf {
    /* .exe ở bất cứ đâu cũng được ưu tiên hơn .cmd, vì .cmd phải đi vòng qua cmd.exe */
    let names: Vec<String> = if cfg!(windows) { ["exe", "cmd", "bat"].iter().map(|x| format!("{program}.{x}")).collect() } else { vec![program.into()] };
    let dirs: Vec<_> = std::env::split_paths(path_env).collect();
    names.iter().flat_map(|n| dirs.iter().map(move |d| d.join(n))).find(|p| p.is_file()).unwrap_or_else(|| program.into())
}

/// Chạy một lệnh cho tới khi xong. Lỗi trả về là phần cuối của những gì lệnh in ra.
pub async fn run(mut c: Command, limit: Duration) -> Result<String, String> {
    let child = c.spawn().map_err(|e| format!("Không chạy được lệnh: {e}"))?;
    let pid = child.id();
    adopt(&child);
    let r = match tokio::time::timeout(limit, child.wait_with_output()).await {
        Err(_) => { if let Some(p) = pid { kill(p); } Err("Lệnh chạy quá lâu nên đã dừng".into()) }
        Ok(Err(e)) => Err(e.to_string()),
        Ok(Ok(o)) if o.status.success() => Ok(String::from_utf8_lossy(&o.stdout).into_owned()),
        Ok(Ok(o)) => { let mut s = String::from_utf8_lossy(&o.stderr).trim().to_string(); if s.is_empty() { s = String::from_utf8_lossy(&o.stdout).trim().to_string(); } Err(tail(&hide_login(&s), 600)) }
    };
    if let Some(p) = pid { release(p); }
    r
}
pub fn tail(s: &str, n: usize) -> String { let k = s.chars().count(); s.chars().skip(k.saturating_sub(n)).collect() }
/// Link git có thể kèm tài khoản, dạng https://ten:mat-khau@host. Bỏ phần đó trước khi hiện hoặc gửi đi.
pub fn hide_login(s: &str) -> String { regex::Regex::new(r"://[^/@\s]+@").unwrap().replace_all(s, "://").into_owned() }

/* ---------- dừng cả nhóm tiến trình, để lệnh con như dev server không còn chạy ngầm ----------
   macOS: mỗi lệnh là một nhóm riêng. Windows: mỗi lệnh nằm trong một Job, đóng Job là dừng hết, kể cả khi app bị tắt đột ngột. */
#[cfg(windows)]
const NO_WINDOW: u32 = 0x0800_0000; // không bật cửa sổ console
#[cfg(windows)]
static JOBS: std::sync::LazyLock<std::sync::Mutex<std::collections::HashMap<u32, win32job::Job>>> = std::sync::LazyLock::new(Default::default);

/// Gọi ngay sau khi mở một lệnh.
pub fn adopt(child: &Child) {
    #[cfg(windows)]
    if let (Some(pid), Some(h)) = (child.id(), child.raw_handle()) {
        let mut limit = win32job::ExtendedLimitInfo::new(); limit.limit_kill_on_job_close();
        if let Ok(j) = win32job::Job::create_with_limit_info(&limit) { if j.assign_process(h as isize).is_ok() { JOBS.lock().unwrap().insert(pid, j); } }
    }
    #[cfg(not(windows))]
    let _ = child;
}
/// Lệnh đã xong bình thường: thôi theo dõi mà không đụng tới những gì nó để lại chạy nền, ví dụ git dọn kho.
fn release(pid: u32) {
    #[cfg(windows)]
    if let Some(j) = JOBS.lock().unwrap().remove(&pid) { let mut limit = win32job::ExtendedLimitInfo::new(); limit.clear_limits(); let _ = j.set_extended_limit_info(&limit); }
    #[cfg(not(windows))]
    let _ = pid;
}
pub fn kill(pid: u32) {
    #[cfg(unix)]
    unsafe { libc::kill(-(pid as i32), libc::SIGTERM); }
    #[cfg(windows)]
    drop(JOBS.lock().unwrap().remove(&pid));
}
