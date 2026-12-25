//! Cất mã kết nối vào kho khoá của máy (Keychain, Credential Manager, Secret Service).

pub trait Secrets: Send + Sync {
    fn get(&self) -> Option<String>;
    fn set(&self, token: &str) -> Result<(), String>;
    fn clear(&self);
}

pub struct Keychain;
fn entry() -> Result<keyring::Entry, String> {
    keyring::Entry::new("app.virtual-office.desktop-client", "device-token").map_err(|e| format!("Không mở được kho khoá của máy: {e}"))
}
impl Secrets for Keychain {
    fn get(&self) -> Option<String> { entry().ok()?.get_password().ok() }
    fn set(&self, token: &str) -> Result<(), String> { entry()?.set_password(token).map_err(|e| format!("Không lưu được vào kho khoá của máy: {e}")) }
    fn clear(&self) { if let Ok(e) = entry() { let _ = e.delete_credential(); } }
}
