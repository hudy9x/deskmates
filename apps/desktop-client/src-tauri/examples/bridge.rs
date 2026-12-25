//! Chỉ dùng khi phát triển: chạy phần lõi thật không cần cửa sổ Tauri, để mở giao diện trong trình duyệt và kiểm thử.
//! Không nằm trong bản đóng gói. Mã kết nối được lưu ở file trong thư mục thử, không đụng tới kho khoá của máy.
use axum::{extract::State, http::{HeaderMap, HeaderValue, StatusCode}, response::sse::{Event, Sse}, routing::{get, post}, Json, Router};
use desktop_client::{core::Core, secrets::Secrets};
use futures_util::{Stream, StreamExt};
use serde_json::{json, Value};
use std::{convert::Infallible, path::PathBuf, sync::Arc};
use tokio::sync::broadcast;

struct FileSecret(PathBuf);
impl Secrets for FileSecret {
    fn get(&self) -> Option<String> { std::fs::read_to_string(&self.0).ok() }
    fn set(&self, t: &str) -> Result<(), String> { std::fs::write(&self.0, t).map_err(|e| e.to_string()) }
    fn clear(&self) { let _ = std::fs::remove_file(&self.0); }
}
#[derive(Clone)]
struct App { core: Arc<Core>, tx: broadcast::Sender<(String, Value)>, origin: String }

async fn call(State(a): State<App>, h: HeaderMap, Json(b): Json<Value>) -> Result<Json<Value>, StatusCode> {
    if h.get("origin").is_some_and(|o| o != a.origin.as_str()) { return Err(StatusCode::FORBIDDEN); }
    if b["cmd"] == "pick_folder" { return Ok(Json(json!({ "ok": std::env::var("BRIDGE_PICK").ok() }))); }
    Ok(Json(match a.core.call(b["cmd"].as_str().unwrap_or(""), b["args"].clone()).await { Ok(v) => json!({ "ok": v }), Err(e) => json!({ "error": e }) }))
}
async fn events(State(a): State<App>) -> Sse<impl Stream<Item = Result<Event, Infallible>>> {
    let rx = a.tx.subscribe();
    Sse::new(futures_util::stream::unfold(rx, |mut rx| async move { loop { match rx.recv().await { Ok(v) => return Some((v, rx)), Err(broadcast::error::RecvError::Lagged(_)) => continue, Err(_) => return None } } }).map(|(n, v)| Ok(Event::default().event(n).data(v.to_string()))))
}

#[tokio::main]
async fn main() {
    let dir = PathBuf::from(std::env::args().nth(1).expect("bridge <thư mục dữ liệu> <cổng>")); let port: u16 = std::env::args().nth(2).unwrap().parse().unwrap();
    let origin = std::env::var("BRIDGE_ORIGIN").unwrap_or("http://localhost:5176".into());
    let (tx, _) = broadcast::channel(1000); let t = tx.clone();
    let core = Core::start(dir.clone(), Box::new(FileSecret(dir.join("token"))), Box::new(move |n, v| { let _ = t.send((n.into(), v)); })).await;
    let cors = tower_http::cors::CorsLayer::new().allow_origin(origin.parse::<HeaderValue>().unwrap()).allow_headers([axum::http::header::CONTENT_TYPE]);
    let r = Router::new().route("/call", post(call)).route("/events", get(events)).layer(cors).with_state(App { core: core.clone(), tx, origin });
    println!("bridge {port}");
    axum::serve(tokio::net::TcpListener::bind(("127.0.0.1", port)).await.unwrap(), r).with_graceful_shutdown(async { let _ = tokio::signal::ctrl_c().await; }).await.unwrap();
    core.stop_all();
}
