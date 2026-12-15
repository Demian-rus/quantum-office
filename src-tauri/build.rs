fn main() {
    println!("cargo:rerun-if-changed=tauri.storage-trial.json");
    if std::env::var_os("CARGO_FEATURE_STORAGE_TRIAL").is_some() {
        let config = include_str!("tauri.storage-trial.json").lines().map(str::trim).collect::<String>();
        std::env::set_var("TAURI_CONFIG", &config);
        println!("cargo:rustc-env=TAURI_CONFIG={config}");
    }
    println!("cargo:rerun-if-changed=tauri.storage-integration.json");
    if std::env::var_os("CARGO_FEATURE_STORAGE_INTEGRATION").is_some() {
        let config = include_str!("tauri.storage-integration.json").lines().map(str::trim).collect::<String>();
        std::env::set_var("TAURI_CONFIG", &config);
        println!("cargo:rustc-env=TAURI_CONFIG={config}");
    }
    tauri_build::build()
}
