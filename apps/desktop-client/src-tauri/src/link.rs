//! Nối với server: nhận trạng thái qua WebSocket, gửi nhật ký qua HTTP.
//! Rớt mạng thì tự nối lại; những gì chưa gửi được nằm trong outbox.jsonl.
use crate::core::Core;
use futures_util::StreamExt;
use serde_json::{json, Value};
use std::{sync::Arc, time::Duration};
use tokio_tungstenite::tungstenite::{self, client::IntoClientRequest, Message};
use url::{Host, Url};

/// Địa chỉ web. Gõ thiếu https:// cũng được; máy trong cùng mạng thì dùng http.
pub fn parse_server(s: &str) -> Result<String, String> {
    let bad = || "Địa chỉ chưa đúng. Ví dụ: https://office.cong-ty.com".to_string();
    let near = |u: &Url| match u.host() { Some(Host::Domain(d)) => d == "localhost" || d.ends_with(".local"), Some(Host::Ipv4(i)) => i.is_loopback() || i.is_private(), Some(Host::Ipv6(i)) => i.is_loopback(), None => false };
    let s = s.trim();
    let u = if s.contains("://") { Url::parse(s).map_err(|_| bad())? } else { let u = Url::parse(&format!("http://{s}")).map_err(|_| bad())?; if near(&u) { u } else { Url::parse(&format!("https://{s}")).map_err(|_| bad())? } };
    if !["http", "https"].contains(&u.scheme()) || u.host().is_none() { return Err(bad()); }
    if matches!(u.host(), Some(Host::Domain(d)) if d != "localhost" && !d.contains('.')) { return Err(bad()); }
    if u.scheme() == "http" && !near(&u) { return Err("Địa chỉ cần dùng https để giữ an toàn mã kết nối.".into()); }
    Ok(u.origin().ascii_serialization())
}

pub async fn request(core: &Core, method: &str, path: &str, body: Option<Value>) -> Result<Value, (u16, String)> {
    let (server, token) = core.link().ok_or((401, "Máy này chưa kết nối".to_string()))?;
    send(core, method, &format!("{server}{path}"), Some(token), body).await
}
pub async fn send(core: &Core, method: &str, url: &str, token: Option<String>, body: Option<Value>) -> Result<Value, (u16, String)> {
    let mut r = core.http.request(method.parse().unwrap(), url);
    if let Some(t) = token { r = r.bearer_auth(t); }
    if let Some(b) = body { r = r.json(&b); }
    let r = r.send().await.map_err(|_| (0, "Chưa nối được tới web. Kiểm tra mạng rồi thử lại.".to_string()))?;
    let (code, v) = (r.status().as_u16(), r.json::<Value>().await.unwrap_or(Value::Null));
    if code < 400 { Ok(v) } else { Err((code, v["error"].as_str().unwrap_or("Web đang gặp lỗi").to_string())) }
}

pub async fn listen(core: Arc<Core>) {
    let mut wait = 1;
    loop {
        let Some((server, token)) = core.link() else { core.relink.notified().await; wait = 1; continue };
        let mut req = format!("{}/live/device", server.replacen("http", "ws", 1)).into_client_request().unwrap();
        req.headers_mut().insert("authorization", format!("Bearer {token}").parse().unwrap());
        match tokio::time::timeout(Duration::from_secs(15), tokio_tungstenite::connect_async(req)).await {
            Ok(Ok((mut ws, _))) => {
                wait = 1; core.live.lock().unwrap().rev = 0; // có thể là server khác, hoặc server bị chỉnh lùi giờ
                loop {
                    tokio::select! {
                        _ = core.relink.notified() => break,
                        /* server ping mỗi 25 giây; im lặng quá 70 giây nghĩa là đã mất kết nối */
                        m = tokio::time::timeout(Duration::from_secs(70), ws.next()) => match m {
                            Ok(Some(Ok(Message::Text(t)))) => if let Ok(v) = serde_json::from_str(&t) { let ok = core.receive(v); core.set_online(ok); },
                            Ok(Some(Ok(Message::Close(f)))) => { if f.is_some_and(|f| u16::from(f.code) == 4001) { check_token(&core).await; } break }
                            Ok(Some(Ok(_))) => {}
                            _ => break,
                        }
                    }
                }
                core.set_online(false);
            }
            Ok(Err(tungstenite::Error::Http(r))) if r.status() == 401 => { core.forget("Máy này đã bị gỡ khỏi dự án. Muốn vào lại thì nhập mã đội."); continue }
            _ => {}
        }
        tokio::select! { _ = tokio::time::sleep(Duration::from_secs(wait)) => {}, _ = core.relink.notified() => {} }
        wait = (wait * 2).min(30);
    }
}
async fn check_token(core: &Core) { if let Err((401, _)) = request(core, "GET", "/api/device/state", None).await { core.forget("Máy này đã bị gỡ khỏi dự án. Muốn vào lại thì nhập mã đội."); } }

/// Gửi lần lượt những gì đang chờ. Mỗi mục có id nên gửi lại không bị tính hai lần.
pub async fn flush(core: Arc<Core>) {
    loop {
        let batch = core.outbox_peek(20);
        if batch.is_empty() || core.link().is_none() { core.outbox_ready.notified().await; continue; }
        match request(&core, "POST", "/api/device/ops", Some(json!({ "ops": batch }))).await {
            Ok(v) => { core.newer_than(&v); core.outbox_drop(batch.len()); if core.outbox_peek(1).is_empty() { let _ = core.refresh().await; } }
            /* có mục server không chấp nhận: gửi từng mục, bỏ đúng mục hỏng để hàng không bị kẹt */
            Err((400 | 413, _)) => if let Err((400 | 413, _)) | Ok(_) = request(&core, "POST", "/api/device/ops", Some(json!({ "ops": [batch[0]] }))).await { core.outbox_drop(1) },
            Err(_) => tokio::time::sleep(Duration::from_secs(3)).await,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn dia_chi() {
        for (a, b) in [(" https://office.test/team ", "https://office.test"), ("office.test", "https://office.test"), ("localhost:8787", "http://localhost:8787"), ("192.168.1.5:8787", "http://192.168.1.5:8787"), ("http://may-chu.local:8787/", "http://may-chu.local:8787")] { assert_eq!(parse_server(a).unwrap(), b, "{a}"); }
        for u in ["", "office", "7K4M-9QXP", "http://office.test", "javascript:alert(1)", "ftp://office.test", "file:///etc"] { assert!(parse_server(u).is_err(), "{u}"); }
    }
}
