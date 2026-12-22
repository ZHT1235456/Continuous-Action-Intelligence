#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

#[tauri::command]
fn set_presentation(window: tauri::Window, enabled: bool) -> Result<bool, String> {
    window.set_fullscreen(enabled).map_err(|e| e.to_string())?;
    window.is_fullscreen().map_err(|e| e.to_string())
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![set_presentation])
        .run(tauri::generate_context!())
        .expect("Cannot start Continuous Action Intelligence");
}
