pub mod ask;
pub mod auto;
pub mod claude;
pub mod core;
pub mod guide;
pub mod lead;
pub mod link;
pub mod secrets;
pub mod shell;
pub mod skill;
pub mod state;
pub mod team;
pub mod worktree;

use crate::core::Core;
use serde_json::Value;
use std::sync::Arc;
use tauri::{menu::{Menu, MenuItem}, tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent}, AppHandle, Emitter, Manager, State, WindowEvent};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_notification::NotificationExt;

#[tauri::command]
async fn call(core: State<'_, Arc<Core>>, cmd: String, args: Value) -> Result<Value, String> { core.inner().call(&cmd, args).await }

/// Hộp chọn thư mục của máy. Trả về null khi người dùng bấm huỷ.
#[tauri::command]
async fn pick_folder(app: AppHandle, title: String) -> Option<String> {
    let (tx, rx) = tokio::sync::oneshot::channel();
    app.dialog().file().set_title(title).pick_folder(move |p| { let _ = tx.send(p); });
    rx.await.ok().flatten()?.into_path().ok().map(|p| p.to_string_lossy().into_owned())
}

/* Đóng cửa sổ, Alt+F4 hay Cmd+Q đều chỉ đưa app về khay, để bot làm tiếp. Tắt hẳn bằng Quit trong menu chuột phải ở khay. */
fn hide(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") { let _ = w.hide(); }
    #[cfg(target_os = "macos")]
    let _ = app.set_activation_policy(tauri::ActivationPolicy::Accessory); // cất cả biểu tượng ở Dock
}
fn show(app: &AppHandle) {
    #[cfg(target_os = "macos")]
    let _ = app.set_activation_policy(tauri::ActivationPolicy::Regular);
    if let Some(w) = app.get_webview_window("main") { let _ = w.show(); let _ = w.unminimize(); let _ = w.set_focus(); }
}

/// Menu trên cùng của macOS. Giống menu mặc định, nhưng Cmd+Q cất cửa sổ thay vì tắt app. Mục Edit phải có thì Cmd+C, Cmd+V mới chạy.
#[cfg(target_os = "macos")]
fn top_menu(app: &AppHandle) -> tauri::Result<Menu<tauri::Wry>> {
    use tauri::menu::{PredefinedMenuItem as P, Submenu};
    let main = Submenu::with_items(app, "deskmate-client", true, &[&P::hide(app, None)?, &P::hide_others(app, None)?, &P::separator(app)?, &MenuItem::with_id(app, "hide", "Đóng cửa sổ, bot vẫn làm tiếp", true, Some("Cmd+Q"))?])?;
    let edit = Submenu::with_items(app, "Edit", true, &[&P::undo(app, None)?, &P::redo(app, None)?, &P::separator(app)?, &P::cut(app, None)?, &P::copy(app, None)?, &P::paste(app, None)?, &P::select_all(app, None)?])?;
    let window = Submenu::with_items(app, "Window", true, &[&P::minimize(app, None)?, &P::close_window(app, None)?])?;
    Menu::with_items(app, &[&main, &edit, &window])
}

pub fn run() {
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| show(app)))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_notification::init())
        .setup(|app| {
            let (h, dir) = (app.handle().clone(), app.path().app_data_dir()?);
            let emit = Box::new(move |name: &str, v: Value| {
                if name == "notify" { let _ = h.notification().builder().title(v["title"].as_str().unwrap_or("")).body(v["body"].as_str().unwrap_or("")).show(); }
                else { let _ = h.emit(name, v); }
            });
            app.manage(tauri::async_runtime::block_on(Core::start(dir, Box::new(secrets::Keychain), emit)));
            let menu = Menu::with_items(app, &[&MenuItem::with_id(app, "open", "Mở deskmate-client", true, None::<&str>)?, &MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?])?;
            TrayIconBuilder::new().icon(app.default_window_icon().unwrap().clone()).tooltip("deskmate-client").menu(&menu).show_menu_on_left_click(false)
                .on_tray_icon_event(|t, e| if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = e { show(t.app_handle()) }).build(app)?;
            #[cfg(target_os = "macos")]
            app.set_menu(top_menu(app.handle())?)?;
            Ok(())
        })
        .on_menu_event(|app, e| match e.id().as_ref() { "open" => show(app), "hide" => hide(app), "quit" => app.exit(0), _ => {} })
        .on_window_event(|w, e| if let WindowEvent::CloseRequested { api, .. } = e { api.prevent_close(); hide(w.app_handle()); })
        .invoke_handler(tauri::generate_handler![call, pick_folder])
        .build(tauri::generate_context!()).expect("không mở được app");
    app.run(|app, e| match e {
        /* không có mã nghĩa là không phải từ nút Quit của khay */
        tauri::RunEvent::ExitRequested { code: None, api, .. } => { api.prevent_exit(); hide(app); }
        tauri::RunEvent::Exit => if let Some(c) = app.try_state::<Arc<Core>>() { c.stop_all() },
        #[cfg(target_os = "macos")]
        tauri::RunEvent::Reopen { .. } => show(app),
        _ => {}
    });
}
