use std::fs;
use std::path::Path;

const ENV_KEYS: [&str; 3] = [
    "VITE_WEBSITE_URL",
    "VITE_IMAGE_BASE_URL",
    "VITE_IMAGE_GLOBAL_URL",
];

const DEBUG_OVERRIDE_KEYS: [&str; 3] = [
    "UCX_DATA_ORIGIN",
    "UCX_IMG_CN_ORIGIN",
    "UCX_IMG_GLOBAL_ORIGIN",
];

fn load_env_tauri() {
    let env_path = Path::new("../.env.tauri");
    println!("cargo:rerun-if-changed={}", env_path.display());
    for key in ENV_KEYS.iter().chain(DEBUG_OVERRIDE_KEYS.iter()) {
        println!("cargo:rerun-if-env-changed={key}");
    }

    let Ok(content) = fs::read_to_string(env_path) else {
        return;
    };

    for raw_line in content.lines() {
        let line = raw_line.trim();
        if line.is_empty() || line.starts_with('#') {
            continue;
        }
        let Some((k, v)) = line.split_once('=') else {
            continue;
        };
        let key = k.trim();
        if !ENV_KEYS.contains(&key) {
            continue;
        }
        // Prefer process environment variable (e.g. CI override) over .env.tauri
        if std::env::var(key)
            .ok()
            .is_some_and(|val| !val.trim().is_empty())
        {
            continue;
        }
        let val = v
            .trim()
            .trim_matches('"')
            .trim_matches('\'')
            .trim_end_matches('/');
        if !val.is_empty() {
            println!("cargo:rustc-env={key}={val}");
        }
    }
}

fn main() {
    load_env_tauri();
    tauri_build::build();
}
