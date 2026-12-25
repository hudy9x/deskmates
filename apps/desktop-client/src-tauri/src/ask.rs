//! Claude Code hỏi quyền qua đây. App mở một cổng chỉ trong máy này; mỗi lần mở app có mã riêng.
use crate::core::Core;
use axum::{extract::{Path, State}, http::{HeaderMap, StatusCode}, response::{sse::{Event, KeepAlive, Sse}, IntoResponse, Response}, routing::post, Json, Router};
use regex::Regex;
use serde_json::{json, Value};
use std::{convert::Infallible, path::{Component, Path as FsPath, PathBuf}, sync::Arc, time::Duration};

pub async fn serve(core: Arc<Core>) -> std::io::Result<()> {
    let l = tokio::net::TcpListener::bind(("127.0.0.1", 0)).await?;
    core.set_port(l.local_addr()?.port());
    tokio::spawn(async move { let _ = axum::serve(l, Router::new().route("/mcp/{task}", post(handle)).with_state(core)).await; });
    Ok(())
}

async fn handle(State(core): State<Arc<Core>>, Path(task): Path<String>, h: HeaderMap, Json(m): Json<Value>) -> Response {
    if h.get("authorization").and_then(|v| v.to_str().ok()) != Some(&format!("Bearer {}", core.mcp_token)) { return StatusCode::UNAUTHORIZED.into_response(); }
    let Some(id) = m.get("id").cloned() else { return StatusCode::ACCEPTED.into_response() };
    let ok = |r: Value| Json(json!({ "jsonrpc": "2.0", "id": id.clone(), "result": r })).into_response();
    match m["method"].as_str().unwrap_or("") {
        "initialize" => ok(json!({ "protocolVersion": m["params"]["protocolVersion"], "capabilities": { "tools": {} }, "serverInfo": { "name": "desktop-client", "version": env!("CARGO_PKG_VERSION") } })),
        "ping" => ok(json!({})),
        "tools/list" => { let mut tools = vec![json!({ "name": "approve", "description": "Ask the person at this computer to approve a tool call", "inputSchema": { "type": "object", "properties": { "tool_name": { "type": "string" }, "input": { "type": "object" }, "tool_use_id": { "type": "string" } }, "required": ["tool_name", "input"] } })]; tools.extend(core.tools(&task)); tools.extend(core.skill_tool(&task)); ok(json!({ "tools": tools })) }
        "tools/call" => {
            /* member có thể đi vắng cả buổi, mà nhiều thư viện HTTP tự ngắt sau 5 phút im lặng; nên trả lời kiểu luồng và gửi tín hiệu đều đặn trong lúc chờ */
            let wait = async move {
                let a = &m["params"]["arguments"];
                let r = match m["params"]["name"].as_str().unwrap_or("") {
                    "approve" => Ok(match core.ask(&task, a["tool_name"].as_str().unwrap_or(""), &a["input"]).await { Ok(()) => json!({ "behavior": "allow" }), Err(why) => json!({ "behavior": "deny", "message": why }) }.to_string()),
                    "propose_plan" => core.propose(&task, a),
                    "review_work" => core.decide(&task, a),
                    "send_back" => core.send_back(&task, a),
                    "open_skill" => core.open_skill(&task, a),
                    "ask_teammate" => core.ask_mate(&task, a["teammate"].as_str().unwrap_or(""), a["question"].as_str().unwrap_or("")).await,
                    _ => Err("Unknown tool".into()),
                };
                let (text, bad) = match r { Ok(t) => (t, false), Err(t) => (t, true) };
                Ok::<_, Infallible>(Event::default().event("message").data(json!({ "jsonrpc": "2.0", "id": id, "result": { "content": [{ "type": "text", "text": text }], "isError": bad } }).to_string()))
            };
            Sse::new(futures_util::stream::once(wait)).keep_alive(KeepAlive::new().interval(Duration::from_secs(15))).into_response()
        }
        _ => Json(json!({ "jsonrpc": "2.0", "id": id, "error": { "code": -32601, "message": "Method not found" } })).into_response(),
    }
}

#[derive(Debug, PartialEq)]
pub enum Kind { Outside(String), Install, Command, Other }
/// Xếp loại một yêu cầu để biết phải hỏi hay từ chối luôn.
pub fn classify(tool: &str, input: &Value, root: &FsPath) -> Kind {
    match tool {
        "Edit" | "Write" | "MultiEdit" | "NotebookEdit" => {
            let p = input["file_path"].as_str().or(input["notebook_path"].as_str()).unwrap_or("");
            if inside(root, p) { Kind::Other } else { Kind::Outside(p.into()) }
        }
        "Bash" | "PowerShell" => {
            let c = input["command"].as_str().unwrap_or("");
            /* chỉ để chọn đúng câu hỏi; lệnh không nhận ra vẫn được hỏi theo mục "Chạy lệnh" */
            if Regex::new(r"(?i)\b(npm|pnpm|yarn|bun|pip3?|uv|poetry|cargo|gem|bundle|composer|brew|apt(-get)?|go|npx|bunx|pipx)\b[^;&|]*\b(i|install|add|get|ci|sync|dlx|exec|require|update|upgrade)\b|\b(npx|bunx|uvx)\b").unwrap().is_match(c) { Kind::Install } else { Kind::Command }
        }
        _ => Kind::Other,
    }
}
pub fn inside(root: &FsPath, p: &str) -> bool {
    let full = if FsPath::new(p).is_absolute() { PathBuf::from(p) } else { root.join(p) };
    if p.is_empty() || full.components().any(|c| c == Component::ParentDir) { return false; }
    /* đi theo liên kết thật của thư mục gần nhất đang tồn tại, để symlink không dẫn ra ngoài */
    let real_root = root.canonicalize().unwrap_or_else(|_| root.into());
    let mut at = full.as_path();
    loop { if let Ok(r) = at.canonicalize() { return r.starts_with(&real_root); } match at.parent() { Some(d) => at = d, None => return false } }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn xep_loai() {
        let d = tempfile::tempdir().unwrap(); let r = d.path(); std::fs::create_dir(r.join("api")).unwrap();
        let bash = |c: &str| classify("Bash", &json!({ "command": c }), r);
        for c in ["pnpm add argon2", "npm i", "cd x && pip install y", "npx create-app"] { assert_eq!(bash(c), Kind::Install, "{c}"); }
        for c in ["pnpm test", "ls", "git status", "curl http://x"] { assert_eq!(bash(c), Kind::Command, "{c}"); }
        assert_eq!(classify("Edit", &json!({ "file_path": r.join("api/new.ts") }), r), Kind::Other);
        for p in ["/etc/hosts", "../x", ""] { assert!(matches!(classify("Write", &json!({ "file_path": p }), r), Kind::Outside(_)), "{p}"); }
        #[cfg(unix)] { std::os::unix::fs::symlink("/etc", r.join("ra-ngoai")).unwrap(); assert!(matches!(classify("Write", &json!({ "file_path": r.join("ra-ngoai/hosts") }), r), Kind::Outside(_))); }
    }
}
