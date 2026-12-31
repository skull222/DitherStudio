use dither_engine::tauri_bridge::{process_tauri_dither, TauriDitherRequest, TauriDitherResponse};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::BTreeMap;
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{SystemTime, UNIX_EPOCH};

const DITHER_EFFECT_BRIDGE: &str = include_str!("../scripts/dither-effect-bridge.mjs");
static TEMP_DIRECTORY_COUNTER: AtomicU64 = AtomicU64::new(0);

#[tauri::command]
fn dither_image(request: TauriDitherRequest) -> Result<TauriDitherResponse, String> {
    process_tauri_dither(request)
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct DitherEffectRenderRequest {
    package_path: String,
    browser_path: Option<String>,
    input: Option<DitherEffectMedia>,
    #[serde(default)]
    assets: BTreeMap<String, DitherEffectMedia>,
    #[serde(default)]
    audio: BTreeMap<String, DitherEffectMedia>,
    recipe: Option<Value>,
    look: Option<String>,
    settings: Option<Value>,
    output_format: Option<String>,
    time_sec: Option<f64>,
    clip: Option<Value>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct DitherEffectMedia {
    file_name: String,
    data: Vec<u8>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct DitherEffectRecipeRequest {
    package_path: String,
    browser_path: Option<String>,
    authoring: Value,
}

#[derive(Serialize)]
struct DitherEffectRenderResponse {
    output_data: Vec<u8>,
    mime_type: String,
    metadata: Value,
}

#[tauri::command]
async fn dithereffect_discover(
    package_path: String,
    browser_path: Option<String>,
) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || {
        with_temp_directory(|directory| {
            let package_path = validate_package_path(&package_path)?;
            let browser_path = validate_browser_path(browser_path.as_deref())?;
            run_dither_effect_bridge(
                directory,
                &package_path,
                browser_path.as_deref(),
                json!({ "action": "discover" }),
            )
        })
    })
    .await
    .map_err(|error| format!("DitherEffect discovery task failed: {error}"))?
}

#[tauri::command]
async fn dithereffect_recipe_schema(
    package_path: String,
    browser_path: Option<String>,
) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || {
        with_temp_directory(|directory| {
            let package_path = validate_package_path(&package_path)?;
            let browser_path = validate_browser_path(browser_path.as_deref())?;
            run_dither_effect_bridge(
                directory,
                &package_path,
                browser_path.as_deref(),
                json!({ "action": "recipeSchema" }),
            )
        })
    })
    .await
    .map_err(|error| format!("DitherEffect recipe schema task failed: {error}"))?
}

#[tauri::command]
async fn dithereffect_validate_recipe(request: DitherEffectRecipeRequest) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || {
        with_temp_directory(|directory| {
            let package_path = validate_package_path(&request.package_path)?;
            let browser_path = validate_browser_path(request.browser_path.as_deref())?;
            if !request.authoring.is_object() {
                return Err(
                    "DitherEffect recipe authoring options must be a JSON object.".to_string(),
                );
            }
            run_dither_effect_bridge(
                directory,
                &package_path,
                browser_path.as_deref(),
                json!({
                    "action": "validateRecipe",
                    "authoring": request.authoring,
                }),
            )
        })
    })
    .await
    .map_err(|error| format!("DitherEffect recipe validation task failed: {error}"))?
}

#[tauri::command]
async fn dithereffect_render(
    request: DitherEffectRenderRequest,
) -> Result<DitherEffectRenderResponse, String> {
    tauri::async_runtime::spawn_blocking(move || {
        with_temp_directory(|directory| {
            let package_path = validate_package_path(&request.package_path)?;
            let browser_path = validate_browser_path(request.browser_path.as_deref())?;
            if let Some(recipe) = &request.recipe {
                if !recipe.is_object() {
                    return Err("DitherEffect recipe authoring options must be a JSON object.".to_string());
                }
                if request.look.is_some()
                    || request.settings.is_some()
                    || request.output_format.is_some()
                    || request.time_sec.is_some()
                {
                    return Err(
                        "A DitherEffect recipe cannot be combined with look, settings, format, or duration overrides."
                            .to_string(),
                    );
                }
            } else {
                if request.look.as_deref().unwrap_or_default().trim().is_empty() {
                    return Err("A DitherEffect look must be selected.".to_string());
                }
                if !request.settings.as_ref().is_some_and(Value::is_object) {
                    return Err("DitherEffect settings must be a JSON object.".to_string());
                }
                if request.input.is_none() {
                    return Err("A source media file or a recipe is required.".to_string());
                }
            }

            let output_format = request
                .output_format
                .clone()
                .or_else(|| {
                    request
                        .recipe
                        .as_ref()
                        .and_then(|recipe| recipe.get("output"))
                        .and_then(|output| output.get("format"))
                        .and_then(Value::as_str)
                        .map(str::to_string)
                })
                .ok_or_else(|| "A DitherEffect output format is required.".to_string())?;
            if !matches!(
                output_format.as_str(),
                "png" | "jpeg" | "webp" | "gif" | "mp4" | "zip"
            ) {
                return Err("Unsupported DitherEffect output format.".to_string());
            }

            let input_path = request
                .input
                .map(|media| stage_dither_effect_media(directory, "input", media))
                .transpose()?;
            let asset_paths = stage_dither_effect_media_map(directory, "asset", request.assets)?;
            let audio_paths = stage_dither_effect_media_map(directory, "audio", request.audio)?;
            let output_path = directory.join(format!("output.{output_format}"));

            let result = run_dither_effect_bridge(
                directory,
                &package_path,
                browser_path.as_deref(),
                json!({
                    "action": "render",
                    "inputPath": input_path.map(|path| path.to_string_lossy().into_owned()),
                    "assetPaths": asset_paths,
                    "audioPaths": audio_paths,
                    "outputPath": output_path.to_string_lossy(),
                    "recipe": request.recipe,
                    "look": request.look,
                    "settings": request.settings,
                    "format": request.output_format,
                    "timeSec": request.time_sec,
                    "clip": request.clip,
                }),
            )?;
            let output_data = fs::read(&output_path).map_err(|error| {
                format!("DitherEffect did not produce a readable output: {error}")
            })?;
            let mime_type = result
                .get("mimeType")
                .and_then(Value::as_str)
                .ok_or_else(|| "DitherEffect returned no output MIME type.".to_string())?
                .to_string();
            let metadata = result
                .get("metadata")
                .cloned()
                .ok_or_else(|| "DitherEffect returned no render metadata.".to_string())?;
            Ok(DitherEffectRenderResponse {
                output_data,
                mime_type,
                metadata,
            })
        })
    })
    .await
    .map_err(|error| format!("DitherEffect render task failed: {error}"))?
}

#[tauri::command]
fn ping_engine() -> String {
    "dither-engine-rust-2.0".to_string()
}

fn validate_package_path(path: &str) -> Result<PathBuf, String> {
    let path = PathBuf::from(path);
    if !path.is_absolute() {
        return Err("The DitherEffect package path must be absolute.".to_string());
    }
    let canonical_path = fs::canonicalize(&path)
        .map_err(|error| format!("Could not open the DitherEffect package folder: {error}"))?;
    let manifest_path = canonical_path.join("package.json");
    let manifest: Value = serde_json::from_slice(
        &fs::read(&manifest_path)
            .map_err(|error| format!("Could not read package.json: {error}"))?,
    )
    .map_err(|error| format!("DitherEffect package.json is invalid: {error}"))?;
    if manifest.get("name").and_then(Value::as_str) != Some("dithereffect")
        || !canonical_path.join("src").join("host.mjs").is_file()
    {
        return Err("The selected folder is not a DitherEffect package installation.".to_string());
    }
    Ok(canonical_path)
}

fn validate_browser_path(path: Option<&str>) -> Result<Option<PathBuf>, String> {
    let Some(path) = path.filter(|path| !path.trim().is_empty()) else {
        return Ok(None);
    };
    let path = PathBuf::from(path);
    if !path.is_absolute() || !path.is_file() {
        return Err(
            "The Chromium executable path must be an existing absolute file path.".to_string(),
        );
    }
    Ok(Some(path))
}

#[tauri::command]
fn detect_dithereffect_browser() -> Option<String> {
    let mut candidates = Vec::new();
    #[cfg(target_os = "windows")]
    {
        for variable in ["PROGRAMFILES", "PROGRAMFILES(X86)", "LOCALAPPDATA"] {
            if let Some(root) = std::env::var_os(variable).map(PathBuf::from) {
                candidates.extend([
                    root.join("Programs/Opera GX/opera.exe"),
                    root.join("Programs/Opera GX/launcher.exe"),
                    root.join("Programs/Vivaldi/Application/vivaldi.exe"),
                    root.join("BraveSoftware/Brave-Browser/Application/brave.exe"),
                    root.join("Microsoft/Edge/Application/msedge.exe"),
                    root.join("Google/Chrome/Application/chrome.exe"),
                ]);
            }
        }
    }
    #[cfg(target_os = "macos")]
    candidates.extend([
        PathBuf::from("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"),
        PathBuf::from("/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"),
        PathBuf::from("/Applications/Brave Browser.app/Contents/MacOS/Brave Browser"),
        PathBuf::from("/Applications/Opera GX.app/Contents/MacOS/Opera GX"),
        PathBuf::from("/Applications/Vivaldi.app/Contents/MacOS/Vivaldi"),
    ]);
    #[cfg(target_os = "linux")]
    {
        if let Some(path) = std::env::var_os("PATH") {
            for directory in std::env::split_paths(&path) {
                candidates.extend(["google-chrome", "google-chrome-stable", "microsoft-edge", "brave-browser", "opera", "vivaldi"].map(|name| directory.join(name)));
            }
        }
    }
    candidates.into_iter().find(|candidate| candidate.is_file()).map(|path| path.to_string_lossy().into_owned())
}

fn stage_dither_effect_media(
    directory: &Path,
    stem: &str,
    media: DitherEffectMedia,
) -> Result<PathBuf, String> {
    let extension = Path::new(&media.file_name)
        .extension()
        .and_then(|extension| extension.to_str())
        .map(str::to_ascii_lowercase)
        .filter(|extension| {
            matches!(
                extension.as_str(),
                "png"
                    | "jpg"
                    | "jpeg"
                    | "webp"
                    | "gif"
                    | "mp4"
                    | "webm"
                    | "mov"
                    | "m4v"
                    | "mkv"
                    | "wav"
                    | "mp3"
                    | "m4a"
                    | "aac"
                    | "ogg"
                    | "flac"
            )
        })
        .ok_or_else(|| {
            format!(
                "Unsupported DitherEffect media extension: {}",
                media.file_name
            )
        })?;
    if media.data.is_empty() {
        return Err(format!(
            "DitherEffect media file is empty: {}",
            media.file_name
        ));
    }

    let path = directory.join(format!("{stem}.{extension}"));
    fs::write(&path, media.data)
        .map_err(|error| format!("Could not stage DitherEffect media: {error}"))?;
    Ok(path)
}

fn stage_dither_effect_media_map(
    directory: &Path,
    stem: &str,
    files: BTreeMap<String, DitherEffectMedia>,
) -> Result<Value, String> {
    let mut paths = serde_json::Map::new();
    for (index, (reference, media)) in files.into_iter().enumerate() {
        if reference.trim().is_empty()
            || reference.chars().count() > 128
            || reference.chars().any(char::is_control)
        {
            return Err(
                "DitherEffect media references must be non-empty and at most 128 characters."
                    .to_string(),
            );
        }
        let path = stage_dither_effect_media(directory, &format!("{stem}-{index}"), media)?;
        paths.insert(
            reference,
            Value::String(path.to_string_lossy().into_owned()),
        );
    }
    Ok(Value::Object(paths))
}

fn with_temp_directory<T>(operation: impl FnOnce(&Path) -> Result<T, String>) -> Result<T, String> {
    let timestamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|error| format!("System clock is invalid: {error}"))?
        .as_nanos();
    let mut directory;
    loop {
        let sequence = TEMP_DIRECTORY_COUNTER.fetch_add(1, Ordering::Relaxed);
        directory = std::env::temp_dir().join(format!(
            "ditherstudio-effect-{}-{timestamp}-{sequence}",
            std::process::id()
        ));
        match fs::create_dir(&directory) {
            Ok(()) => break,
            Err(error) if error.kind() == std::io::ErrorKind::AlreadyExists => continue,
            Err(error) => {
                return Err(format!(
                    "Could not create DitherEffect temporary directory: {error}"
                ));
            }
        }
    }

    let result = operation(&directory);
    let cleanup = fs::remove_dir_all(&directory)
        .map_err(|error| format!("Could not remove DitherEffect temporary files: {error}"));
    match (result, cleanup) {
        (Ok(value), Ok(())) => Ok(value),
        (Err(error), Ok(())) => Err(error),
        (Err(error), Err(cleanup_error)) => Err(format!("{error}; {cleanup_error}")),
        (Ok(_), Err(error)) => Err(error),
    }
}

fn run_dither_effect_bridge(
    directory: &Path,
    package_path: &Path,
    browser_path: Option<&Path>,
    request: Value,
) -> Result<Value, String> {
    let bridge_path = directory.join("dither-effect-bridge.mjs");
    fs::write(&bridge_path, DITHER_EFFECT_BRIDGE)
        .map_err(|error| format!("Could not stage the DitherEffect bridge: {error}"))?;
    let mut command = Command::new("node");
    command
        .arg(&bridge_path)
        .env("DITHER_EFFECT_PACKAGE", package_path)
        .env("DITHER_BACKEND", "cpu")
        .env_remove("DITHER_APP_DIR")
        .env_remove("DITHER_ASSET_DIR")
        .env_remove("DITHER_TIMEOUT_MS")
        .env_remove("DITHER_CHROME_PATH")
        .env_remove("DITHER_CHROMIUM_SANDBOX")
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    if let Some(browser_path) = browser_path {
        command.env("DITHER_CHROME_PATH", browser_path);
    }
    let mut child = command
        .spawn()
        .map_err(|error| format!("Could not start Node.js 24 for DitherEffect: {error}"))?;
    let request_bytes = serde_json::to_vec(&request)
        .map_err(|error| format!("Could not encode the DitherEffect request: {error}"))?;
    child
        .stdin
        .take()
        .ok_or_else(|| "DitherEffect bridge stdin is unavailable.".to_string())?
        .write_all(&request_bytes)
        .map_err(|error| format!("Could not send the DitherEffect request: {error}"))?;
    let output = child
        .wait_with_output()
        .map_err(|error| format!("Could not wait for the DitherEffect bridge: {error}"))?;
    let response: Value = serde_json::from_slice(&output.stdout).map_err(|error| {
        format!(
            "DitherEffect returned invalid JSON ({error}): {}",
            String::from_utf8_lossy(&output.stderr)
        )
    })?;
    if !output.status.success() || response.get("ok").and_then(Value::as_bool) != Some(true) {
        let error = response.get("error");
        let code = error
            .and_then(|value| value.get("code"))
            .and_then(Value::as_str)
            .unwrap_or("DITHER_EFFECT_FAILED");
        let message = error
            .and_then(|value| value.get("message"))
            .and_then(Value::as_str)
            .unwrap_or_else(|| {
                if output.stderr.is_empty() {
                    "DitherEffect failed without an error message."
                } else {
                    "DitherEffect failed; see stderr."
                }
            });
        return Err(format!("{code}: {message}"));
    }
    response
        .get("result")
        .cloned()
        .ok_or_else(|| "DitherEffect returned no result.".to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            detect_dithereffect_browser,
            dither_image,
            dithereffect_discover,
            dithereffect_recipe_schema,
            dithereffect_validate_recipe,
            dithereffect_render,
            ping_engine
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
