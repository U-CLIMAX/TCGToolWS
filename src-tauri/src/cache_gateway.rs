use futures_util::stream::{self, StreamExt};
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use std::path::{Component, Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex, RwLock};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use tauri::http::{header, Method, Request, Response, StatusCode};
use tauri::{AppHandle, Emitter, State, UriSchemeResponder};
use tokio::sync::Notify;

const DATA_ORIGIN: &str = match option_env!("VITE_WEBSITE_URL") {
    Some(v) => v,
    None => "https://www.uclimax.top",
};
const IMG_CN_ORIGIN: &str = match option_env!("VITE_IMAGE_BASE_URL") {
    Some(v) => v,
    None => "https://img.uclimax.top",
};
const IMG_GLOBAL_ORIGIN: &str = match option_env!("VITE_IMAGE_GLOBAL_URL") {
    Some(v) => v,
    None => "https://img.uclimax.cn",
};
const DEFAULT_REFERER: &str = "http://tauri.localhost/";

const ETAGS_FILE: &str = ".etags.json";
const IMAGE_REVS_FILE: &str = ".image_revs.json";
const PINNED_SERIES_FILE: &str = ".pinned_series.json";
const OFFLINE_SEARCH_FILE: &str = ".offline_search.json";
const SERIES_DOWNLOAD_CONCURRENCY: usize = 6;
const SEARCH_DOWNLOAD_CONCURRENCY: usize = 4;

static TEMP_FILE_SEQ: AtomicU64 = AtomicU64::new(0);

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PinnedSeriesRecord {
    pub series_id: String,
    pub series_name: String,
    pub prefixes: Vec<String>,
    pub card_count: usize,
    pub data_hash: String,
    pub revisions_hash: String,
    pub updated_at: u64,
    #[serde(default)]
    pub size_bytes: u64,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OfflineSearchRecord {
    pub game: String,
    pub version: String,
    pub card_count: usize,
    pub updated_at: u64,
    #[serde(default)]
    pub size_bytes: u64,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LocalImageState {
    pub folders: Vec<String>,
    pub series_icons: Vec<String>,
    pub data_origin: String,
    pub img_cn_origin: String,
    pub img_global_origin: String,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CacheStats {
    pub pinned_series: Vec<PinnedSeriesRecord>,
    pub offline_search: Vec<OfflineSearchRecord>,
    pub series_bytes: u64,
    pub search_bytes: u64,
    pub meta_bytes: u64,
    pub legacy_bytes: u64,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OfflineImageItem {
    pub prefix: String,
    pub filename: String,
    pub rev: Option<String>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OfflineDownloadProgress {
    pub kind: &'static str,
    pub target_id: String,
    pub completed: usize,
    pub total: usize,
    pub downloaded_bytes: u64,
}

pub struct CacheGateway {
    client: reqwest::Client,
    data_origin: String,
    img_cn_origin: String,
    img_global_origin: String,
    data_dir: PathBuf,
    images_root: PathBuf,
    images_data_dir: PathBuf,
    etags: RwLock<HashMap<String, String>>,
    image_revs: RwLock<HashMap<String, String>>,
    pinned: RwLock<HashMap<String, PinnedSeriesRecord>>,
    offline_search: RwLock<HashMap<String, OfflineSearchRecord>>,
    inflight: Mutex<HashMap<String, Arc<Notify>>>,
    #[cfg(windows)]
    case_sensitive_dirs: RwLock<HashSet<PathBuf>>,
    cancel_batch: AtomicBool,
}

struct InflightGuard<'a> {
    gateway: &'a CacheGateway,
    key: String,
    notify: Arc<Notify>,
}

impl Drop for InflightGuard<'_> {
    fn drop(&mut self) {
        if let Ok(mut map) = self.gateway.inflight.lock() {
            map.remove(&self.key);
        }
        self.notify.notify_waiters();
    }
}

impl CacheGateway {
    pub fn new(app_data_dir: PathBuf) -> Result<Self, String> {
        let data_dir = app_data_dir.join("data-cache");
        let images_root = app_data_dir.join("card-images");
        let images_data_dir = images_root.join("ws-image-data");

        std::fs::create_dir_all(&data_dir).map_err(|e| e.to_string())?;
        std::fs::create_dir_all(&images_data_dir).map_err(|e| e.to_string())?;

        let mut default_headers = reqwest::header::HeaderMap::new();
        default_headers.insert(
            reqwest::header::REFERER,
            reqwest::header::HeaderValue::from_static(DEFAULT_REFERER),
        );

        let client = reqwest::Client::builder()
            .user_agent("TCGToolWS-Client")
            .default_headers(default_headers)
            .connect_timeout(Duration::from_secs(15))
            .timeout(Duration::from_secs(45))
            .tcp_keepalive(Some(Duration::from_secs(15)))
            .pool_idle_timeout(Some(Duration::from_secs(60)))
            .pool_max_idle_per_host(16)
            .http2_adaptive_window(true)
            .build()
            .map_err(|e| e.to_string())?;

        let etags = read_json_map(&data_dir.join(ETAGS_FILE));
        let image_revs = read_json_map(&images_root.join(IMAGE_REVS_FILE));
        let pinned = read_json_map(&images_root.join(PINNED_SERIES_FILE));
        let offline_search = read_json_map(&data_dir.join(OFFLINE_SEARCH_FILE));

        let data_origin = resolve_origin(
            "UCX_DATA_ORIGIN",
            option_env!("UCX_DATA_ORIGIN"),
            DATA_ORIGIN,
        );
        let img_cn_origin = resolve_origin(
            "UCX_IMG_CN_ORIGIN",
            option_env!("UCX_IMG_CN_ORIGIN"),
            IMG_CN_ORIGIN,
        );
        let img_global_origin = resolve_origin(
            "UCX_IMG_GLOBAL_ORIGIN",
            option_env!("UCX_IMG_GLOBAL_ORIGIN"),
            IMG_GLOBAL_ORIGIN,
        );

        Ok(Self {
            client,
            data_origin,
            img_cn_origin,
            img_global_origin,
            data_dir,
            images_root,
            images_data_dir,
            etags: RwLock::new(etags),
            image_revs: RwLock::new(image_revs),
            pinned: RwLock::new(pinned),
            offline_search: RwLock::new(offline_search),
            inflight: Mutex::new(HashMap::new()),
            #[cfg(windows)]
            case_sensitive_dirs: RwLock::new(HashSet::new()),
            cancel_batch: AtomicBool::new(false),
        })
    }

    async fn acquire_singleflight(&self, key: &str) -> Option<Arc<Notify>> {
        let existing = {
            let mut map = self
                .inflight
                .lock()
                .unwrap_or_else(std::sync::PoisonError::into_inner);
            if let Some(notify) = map.get(key) {
                notify.clone()
            } else {
                let notify = Arc::new(Notify::new());
                map.insert(key.to_string(), notify.clone());
                return Some(notify);
            }
        };
        existing.notified().await;
        None
    }

    fn ensure_image_prefix_dir(&self, prefix_dir: &Path) -> Result<(), String> {
        #[cfg(windows)]
        {
            if let Ok(cache) = self.case_sensitive_dirs.read() {
                if cache.contains(prefix_dir) {
                    return Ok(());
                }
            }
            if !prefix_dir.exists() {
                std::fs::create_dir_all(prefix_dir).map_err(|e| e.to_string())?;
                enable_case_sensitive_dir(prefix_dir);
            }
            if let Ok(mut cache) = self.case_sensitive_dirs.write() {
                cache.insert(prefix_dir.to_path_buf());
            }
            Ok(())
        }
        #[cfg(not(windows))]
        {
            if !prefix_dir.exists() {
                std::fs::create_dir_all(prefix_dir).map_err(|e| e.to_string())?;
            }
            Ok(())
        }
    }

    fn save_etags(&self) {
        if let Ok(map) = self.etags.read() {
            let _ = write_json_atomic(&self.data_dir.join(ETAGS_FILE), &*map);
        }
    }

    fn save_image_revs(&self) {
        if let Ok(map) = self.image_revs.read() {
            let _ = write_json_atomic(&self.images_root.join(IMAGE_REVS_FILE), &*map);
        }
    }

    fn save_pinned(&self) -> Result<(), String> {
        let map = self.pinned.read().map_err(|e| e.to_string())?;
        write_json_atomic(&self.images_root.join(PINNED_SERIES_FILE), &*map)
            .map_err(|e| e.to_string())
    }

    fn save_offline_search(&self) -> Result<(), String> {
        let map = self.offline_search.read().map_err(|e| e.to_string())?;
        write_json_atomic(&self.data_dir.join(OFFLINE_SEARCH_FILE), &*map)
            .map_err(|e| e.to_string())
    }

    pub async fn handle_protocol_request(
        self: Arc<Self>,
        request: Request<Vec<u8>>,
        responder: UriSchemeResponder,
    ) {
        if request.method() == Method::OPTIONS {
            responder.respond(cors_preflight_response());
            return;
        }

        let uri = request.uri();
        let raw_path = uri.path();
        let query = uri.query().unwrap_or("");

        let response = if let Some(rel) = raw_path.strip_prefix("/data/") {
            self.serve_data(rel, query).await
        } else if let Some(rest) = raw_path.strip_prefix("/img/") {
            self.serve_image(rest, query).await
        } else {
            empty_response(StatusCode::NOT_FOUND)
        };

        responder.respond(response);
    }

    async fn serve_data(&self, raw_rel: &str, query: &str) -> Response<Vec<u8>> {
        let decoded = percent_decode(raw_rel);
        let Some(rel_path) = sanitize_rel_path(&decoded) else {
            return empty_response(StatusCode::BAD_REQUEST);
        };

        let local_path = self.data_dir.join(&rel_path);
        let local_only = extract_query_param(query, "mode") == Some("local");
        let immutable = is_immutable_data_path(&decoded);
        let content_type = guess_content_type(&decoded);

        // 1. Always prefer local disk copy for immutable offline assets or ?mode=local
        if local_only || immutable {
            if let Ok(bytes) = std::fs::read(&local_path) {
                return data_response(bytes, content_type, immutable);
            }
            if local_only {
                return empty_response(StatusCode::NOT_FOUND);
            }
        }

        // 2. Boot metadata persists to disk (with ETag 304); other data streams without persisting
        if is_boot_metadata_path(&decoded) {
            match self
                .fetch_and_cache_data(&decoded, &rel_path, immutable)
                .await
            {
                Ok(bytes) => data_response(bytes, content_type, immutable),
                Err(_) => {
                    if let Ok(bytes) = std::fs::read(&local_path) {
                        data_response(bytes, content_type, false)
                    } else {
                        empty_response(StatusCode::BAD_GATEWAY)
                    }
                }
            }
        } else if let Ok(bytes) = self.fetch_data_passthrough(&decoded).await {
            data_response(bytes, content_type, immutable)
        } else {
            // Offline fallback: if user postponed manual update, serve cached older hash
            if immutable {
                if let Some(bytes) = read_fallback_hashed_sibling(&local_path) {
                    return data_response(bytes, content_type, false);
                }
            }
            empty_response(StatusCode::BAD_GATEWAY)
        }
    }

    async fn fetch_data_passthrough(&self, decoded_rel: &str) -> Result<Vec<u8>, String> {
        let url = format!("{}/{}", self.data_origin, encode_url_path(decoded_rel));
        let res = self
            .client
            .get(&url)
            .send()
            .await
            .map_err(|e| e.to_string())?;
        if !res.status().is_success() {
            return Err(format!("HTTP {} for {url}", res.status()));
        }
        Ok(res.bytes().await.map_err(|e| e.to_string())?.to_vec())
    }

    async fn fetch_and_cache_data(
        &self,
        decoded_rel: &str,
        rel_path: &Path,
        immutable: bool,
    ) -> Result<Vec<u8>, String> {
        let local_path = self.data_dir.join(rel_path);
        let flight_key = format!("data:{decoded_rel}");

        let Some(notify) = self.acquire_singleflight(&flight_key).await else {
            return std::fs::read(&local_path).map_err(|e| e.to_string());
        };
        let _guard = InflightGuard {
            gateway: self,
            key: flight_key,
            notify,
        };

        if immutable {
            if let Ok(bytes) = std::fs::read(&local_path) {
                return Ok(bytes);
            }
        }

        let url = format!("{}/{}", self.data_origin, encode_url_path(decoded_rel));
        let mut req = self.client.get(&url);

        if !immutable && local_path.exists() {
            if let Ok(etags) = self.etags.read() {
                if let Some(etag) = etags.get(decoded_rel) {
                    req = req.header(reqwest::header::IF_NONE_MATCH, etag);
                }
            }
        }

        let res = req.send().await.map_err(|e| e.to_string())?;
        let status = res.status();

        if status == reqwest::StatusCode::NOT_MODIFIED {
            return std::fs::read(&local_path).map_err(|e| e.to_string());
        }

        if !status.is_success() {
            return Err(format!("HTTP {status} for {url}"));
        }

        let new_etag = if immutable {
            None
        } else {
            res.headers()
                .get(reqwest::header::ETAG)
                .and_then(|v| v.to_str().ok())
                .map(str::to_string)
        };

        let bytes = res.bytes().await.map_err(|e| e.to_string())?.to_vec();
        write_bytes_atomic(&local_path, &bytes).map_err(|e| e.to_string())?;

        if let Some(etag) = new_etag {
            if let Ok(mut etags) = self.etags.write() {
                etags.insert(decoded_rel.to_string(), etag);
            }
            self.save_etags();
        } else if immutable {
            cleanup_stale_hashed_siblings(&local_path);
        }

        Ok(bytes)
    }

    async fn serve_image(&self, raw_rest: &str, query: &str) -> Response<Vec<u8>> {
        let Some((region, tail)) = raw_rest.split_once('/') else {
            return empty_response(StatusCode::BAD_REQUEST);
        };
        let Some((raw_prefix, raw_filename)) = tail.split_once('/') else {
            return empty_response(StatusCode::BAD_REQUEST);
        };
        if raw_filename.contains('/') {
            return empty_response(StatusCode::BAD_REQUEST);
        }

        let prefix = percent_decode(raw_prefix);
        let filename = percent_decode(raw_filename);
        if !is_safe_segment(&prefix) || !is_safe_segment(&filename) {
            return empty_response(StatusCode::BAD_REQUEST);
        }

        let rev = extract_query_param(query, "v");
        let local_path = self.images_data_dir.join(&prefix).join(&filename);

        // 1. Offline hit (manually downloaded series or legacy disk images)
        if self.is_image_fresh(&local_path, &prefix, &filename, rev) {
            if let Ok(bytes) = std::fs::read(&local_path) {
                return data_response(bytes, "image/webp", true);
            }
        }

        // 2. Online passthrough (does NOT write to local disk; only manual downloads persist)
        let url = self.build_image_url(region, &prefix, &filename, rev);

        match self.client.get(&url).send().await {
            Ok(res) if res.status().is_success() => match res.bytes().await {
                Ok(bytes) => data_response(bytes.to_vec(), "image/webp", true),
                Err(_) => empty_response(StatusCode::BAD_GATEWAY),
            },
            _ => empty_response(StatusCode::BAD_GATEWAY),
        }
    }

    fn build_image_url(
        &self,
        region: &str,
        prefix: &str,
        filename: &str,
        rev: Option<&str>,
    ) -> String {
        let origin = if region == "cn" {
            self.img_cn_origin.as_str()
        } else {
            self.img_global_origin.as_str()
        };
        let encoded_prefix = encode_url_segment(prefix);
        let encoded_file = encode_url_segment(filename);
        match rev {
            Some(r) => format!("{origin}/{encoded_prefix}/{encoded_file}?v={r}"),
            None => format!("{origin}/{encoded_prefix}/{encoded_file}"),
        }
    }

    fn is_image_fresh(
        &self,
        local_path: &Path,
        prefix: &str,
        filename: &str,
        rev: Option<&str>,
    ) -> bool {
        if !local_path.exists() {
            return false;
        }
        let Some(expected) = rev else {
            return true;
        };
        let key = image_rev_key(prefix, filename);
        self.image_revs
            .read()
            .ok()
            .and_then(|map| map.get(&key).map(|v| v == expected))
            .unwrap_or(false)
    }

    async fn download_and_save_image(
        &self,
        region: &str,
        prefix: &str,
        filename: &str,
        rev: Option<&str>,
    ) -> Result<u64, String> {
        let prefix_dir = self.images_data_dir.join(prefix);
        let local_path = prefix_dir.join(filename);
        let url = self.build_image_url(region, prefix, filename, rev);

        let res = self
            .client
            .get(&url)
            .send()
            .await
            .map_err(|e| e.to_string())?;
        if !res.status().is_success() {
            return Err(format!("HTTP {} for {url}", res.status()));
        }

        let bytes = res.bytes().await.map_err(|e| e.to_string())?;
        let len = bytes.len() as u64;
        self.ensure_image_prefix_dir(&prefix_dir)?;
        write_bytes_atomic(&local_path, &bytes).map_err(|e| e.to_string())?;

        if let Some(r) = rev {
            if let Ok(mut map) = self.image_revs.write() {
                map.insert(image_rev_key(prefix, filename), r.to_string());
            }
        }

        Ok(len)
    }

    pub fn local_image_state(&self) -> LocalImageState {
        let mut folders = Vec::new();
        if let Ok(entries) = std::fs::read_dir(&self.images_data_dir) {
            for entry in entries.flatten() {
                if entry.file_type().is_ok_and(|ft| ft.is_dir()) {
                    folders.push(entry.file_name().to_string_lossy().to_lowercase());
                }
            }
        }
        let mut series_icons = Vec::new();
        let icons_dir = self.data_dir.join("series-icons").join("original");
        if let Ok(entries) = std::fs::read_dir(&icons_dir) {
            for entry in entries.flatten() {
                if entry.file_type().is_ok_and(|ft| ft.is_file()) {
                    let name = entry.file_name().to_string_lossy().to_lowercase();
                    if let Some(stem) = name.strip_suffix(".webp") {
                        series_icons.push(stem.to_string());
                    }
                }
            }
        }
        LocalImageState {
            folders,
            series_icons,
            data_origin: self.data_origin.clone(),
            img_cn_origin: self.img_cn_origin.clone(),
            img_global_origin: self.img_global_origin.clone(),
        }
    }

    pub fn compute_cache_stats(&self) -> CacheStats {
        let mut pinned_list: Vec<PinnedSeriesRecord> = self
            .pinned
            .read()
            .map(|m| {
                let mut list: Vec<_> = m.values().cloned().collect();
                list.sort_by_key(|a| std::cmp::Reverse(a.updated_at));
                list
            })
            .unwrap_or_default();

        // Single-pass scan of image folders: O(F)
        let mut folder_sizes_by_prefix: HashMap<String, u64> = HashMap::new();
        if let Ok(entries) = std::fs::read_dir(&self.images_data_dir) {
            for entry in entries.flatten() {
                let path = entry.path();
                if !path.is_dir() {
                    continue;
                }
                let name_lower = entry.file_name().to_string_lossy().to_lowercase();
                let base_prefix = extract_folder_prefix(&name_lower).to_string();
                *folder_sizes_by_prefix.entry(base_prefix).or_insert(0) += dir_size(&path);
            }
        }

        // Single-pass scan of cached card-data prefix bundles: O(C)
        let mut data_sizes_by_prefix: HashMap<String, u64> = HashMap::new();
        let card_data_dir = self.data_dir.join("card-data");
        if let Ok(entries) = std::fs::read_dir(&card_data_dir) {
            for entry in entries.flatten() {
                if let Ok(meta) = entry.metadata() {
                    if !meta.is_file() {
                        continue;
                    }
                    let name = entry.file_name().to_string_lossy().to_lowercase();
                    if let Some((stem, _)) = parse_hashed_asset(&name) {
                        *data_sizes_by_prefix
                            .entry(normalize_card_data_stem(stem))
                            .or_insert(0) += meta.len();
                    }
                }
            }
        }

        let mut pinned_prefixes: HashSet<String> = HashSet::new();
        for rec in &mut pinned_list {
            let mut size = 0u64;
            for p in &rec.prefixes {
                let key = p.to_lowercase();
                pinned_prefixes.insert(key.clone());
                size += folder_sizes_by_prefix.get(&key).copied().unwrap_or(0);
                size += data_sizes_by_prefix.get(&key).copied().unwrap_or(0);
            }
            rec.size_bytes = size;
        }

        let mut series_bytes = 0u64;
        let mut legacy_bytes = 0u64;
        for (prefix, size) in &folder_sizes_by_prefix {
            if pinned_prefixes.contains(prefix) {
                series_bytes += *size;
            } else {
                legacy_bytes += *size;
            }
        }
        for (prefix, size) in &data_sizes_by_prefix {
            if pinned_prefixes.contains(prefix) {
                series_bytes += *size;
            }
        }

        let legacy_blur_dir = self.images_root.join("ws-blur-image-data");
        if legacy_blur_dir.exists() {
            legacy_bytes += dir_size(&legacy_blur_dir);
        }

        // Single-pass scan of data_dir root for search DB/index .bin vs boot metadata
        let mut search_size_by_game: HashMap<String, u64> = HashMap::new();
        let mut meta_bytes = dir_size(&self.data_dir.join("series-icons"));
        if let Ok(entries) = std::fs::read_dir(&self.data_dir) {
            for entry in entries.flatten() {
                if let Ok(meta) = entry.metadata() {
                    if !meta.is_file() {
                        continue;
                    }
                    let name = entry.file_name().to_string_lossy().to_string();
                    if let Some(game) = extract_search_bin_game(&name) {
                        *search_size_by_game.entry(game.to_string()).or_insert(0) += meta.len();
                    } else if !name.starts_with('.') {
                        meta_bytes += meta.len();
                    }
                }
            }
        }

        let mut offline_search_list: Vec<OfflineSearchRecord> = self
            .offline_search
            .read()
            .map(|m| {
                let mut list: Vec<_> = m.values().cloned().collect();
                list.sort_by(|a, b| a.game.cmp(&b.game));
                list
            })
            .unwrap_or_default();

        for rec in &mut offline_search_list {
            rec.size_bytes = search_size_by_game.get(&rec.game).copied().unwrap_or(0);
        }
        let search_bytes: u64 = search_size_by_game.values().sum();

        CacheStats {
            pinned_series: pinned_list,
            offline_search: offline_search_list,
            series_bytes,
            search_bytes,
            meta_bytes,
            legacy_bytes,
        }
    }

    pub fn invalidate_revised_images(&self, revisions: HashMap<String, String>) -> usize {
        if revisions.is_empty() {
            return 0;
        }
        let mut invalidated = 0usize;
        let Ok(mut revs_guard) = self.image_revs.write() else {
            return 0;
        };
        let mut dirty = false;

        for (key, remote_rev) in revisions {
            if revs_guard.get(&key).is_some_and(|v| v == &remote_rev) {
                continue;
            }
            let Some((prefix, stem)) = key.split_once('/') else {
                continue;
            };
            if !is_safe_segment(prefix) || !is_safe_segment(stem) {
                continue;
            }
            let local_path = self
                .images_data_dir
                .join(prefix)
                .join(format!("{stem}.webp"));
            if std::fs::remove_file(&local_path).is_ok() {
                invalidated += 1;
                if revs_guard.remove(&key).is_some() {
                    dirty = true;
                }
            }
        }

        drop(revs_guard);
        if dirty {
            self.save_image_revs();
        }
        invalidated
    }

    pub fn remove_pinned_series(&self, series_id: &str) -> Result<(), String> {
        let removed = {
            let mut map = self.pinned.write().map_err(|e| e.to_string())?;
            map.remove(series_id)
        };
        self.save_pinned()?;

        if let Some(rec) = removed {
            let remaining_prefixes: HashSet<String> = self
                .pinned
                .read()
                .map(|m| {
                    m.values()
                        .flat_map(|r| r.prefixes.iter().map(|p| p.to_lowercase()))
                        .collect()
                })
                .unwrap_or_default();

            let target_prefixes: HashSet<String> = rec
                .prefixes
                .iter()
                .map(|p| p.to_lowercase())
                .filter(|p| !remaining_prefixes.contains(p))
                .collect();

            if is_safe_segment(series_id) {
                let icon_path = self
                    .data_dir
                    .join("series-icons")
                    .join("original")
                    .join(format!("{series_id}.webp"));
                let _ = std::fs::remove_file(&icon_path);
            }

            if !target_prefixes.is_empty() {
                // Remove exclusive image folders
                if let Ok(entries) = std::fs::read_dir(&self.images_data_dir) {
                    for entry in entries.flatten() {
                        let path = entry.path();
                        if !path.is_dir() {
                            continue;
                        }
                        let name_lower = entry.file_name().to_string_lossy().to_lowercase();
                        if target_prefixes.contains(extract_folder_prefix(&name_lower)) {
                            let _ = remove_dir_all_robust(&path);
                        }
                    }
                }

                // Remove exclusive card-data prefix bundles
                let card_data_dir = self.data_dir.join("card-data");
                if let Ok(entries) = std::fs::read_dir(&card_data_dir) {
                    for entry in entries.flatten() {
                        let path = entry.path();
                        if !path.is_file() {
                            continue;
                        }
                        let name = entry.file_name().to_string_lossy().to_lowercase();
                        if let Some((stem, _)) = parse_hashed_asset(&name) {
                            if target_prefixes.contains(&normalize_card_data_stem(stem)) {
                                let _ = std::fs::remove_file(&path);
                            }
                        }
                    }
                }
            }
        }
        Ok(())
    }

    pub fn remove_offline_search(&self, game: &str) -> Result<(), String> {
        let game_lower = game.to_lowercase();
        if let Ok(mut map) = self.offline_search.write() {
            map.remove(&game_lower);
        }
        self.save_offline_search()?;

        if let Ok(entries) = std::fs::read_dir(&self.data_dir) {
            for entry in entries.flatten() {
                let path = entry.path();
                if !path.is_file() {
                    continue;
                }
                let name = entry.file_name().to_string_lossy().to_string();
                if extract_search_bin_game(&name) == Some(game_lower.as_str()) {
                    let _ = std::fs::remove_file(&path);
                }
            }
        }
        Ok(())
    }

    pub fn clear_all_offline_cache(&self) -> Result<(), String> {
        if self.images_root.exists() {
            remove_dir_all_robust(&self.images_root).map_err(|e| e.to_string())?;
        }
        std::fs::create_dir_all(&self.images_data_dir).map_err(|e| e.to_string())?;

        // Clean downloaded card-data, series-icons, and search .bin files while keeping boot metadata
        for sub in ["card-data", "series-icons"] {
            let dir = self.data_dir.join(sub);
            if dir.exists() {
                let _ = remove_dir_all_robust(&dir);
            }
        }
        if let Ok(entries) = std::fs::read_dir(&self.data_dir) {
            for entry in entries.flatten() {
                let path = entry.path();
                if !path.is_file() {
                    continue;
                }
                let name = entry.file_name().to_string_lossy().to_string();
                if extract_search_bin_game(&name).is_some() {
                    let _ = std::fs::remove_file(&path);
                }
            }
        }

        if let Ok(mut map) = self.pinned.write() {
            map.clear();
        }
        if let Ok(mut map) = self.image_revs.write() {
            map.clear();
        }
        if let Ok(mut map) = self.offline_search.write() {
            map.clear();
        }
        let _ = self.save_offline_search();
        #[cfg(windows)]
        if let Ok(mut dirs) = self.case_sensitive_dirs.write() {
            dirs.clear();
        }
        Ok(())
    }
}

// --- Tauri Commands ---

#[tauri::command]
pub fn get_local_image_state(gateway: State<'_, Arc<CacheGateway>>) -> LocalImageState {
    gateway.local_image_state()
}

#[tauri::command]
pub async fn get_cache_stats(gateway: State<'_, Arc<CacheGateway>>) -> Result<CacheStats, String> {
    let gw = gateway.inner().clone();
    tauri::async_runtime::spawn_blocking(move || gw.compute_cache_stats())
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn cancel_offline_download(gateway: State<'_, Arc<CacheGateway>>) {
    gateway.cancel_batch.store(true, Ordering::Relaxed);
}

#[tauri::command]
#[allow(clippy::too_many_arguments)]
pub async fn cache_series_offline(
    app_handle: AppHandle,
    gateway: State<'_, Arc<CacheGateway>>,
    series_id: String,
    series_name: String,
    prefixes: Vec<String>,
    region: String,
    data_paths: Vec<String>,
    images: Vec<OfflineImageItem>,
    data_hash: String,
    revisions_hash: String,
) -> Result<PinnedSeriesRecord, String> {
    let gw = gateway.inner().clone();
    gw.cancel_batch.store(false, Ordering::Relaxed);

    let total_cards = images.len();

    // 1. Save series card-data JSONs and series icon to local disk
    for rel in &data_paths {
        if gw.cancel_batch.load(Ordering::Relaxed) {
            return Err("Cancelled".to_string());
        }
        if let Some(rel_path) = sanitize_rel_path(rel) {
            let immutable = is_immutable_data_path(rel);
            gw.fetch_and_cache_data(rel, &rel_path, immutable).await?;
        }
    }

    // 2. Skip images already fresh on disk
    let pending: Vec<OfflineImageItem> = images
        .into_iter()
        .filter(|item| {
            if !is_safe_segment(&item.prefix) || !is_safe_segment(&item.filename) {
                return false;
            }
            let local_path = gw.images_data_dir.join(&item.prefix).join(&item.filename);
            !gw.is_image_fresh(
                &local_path,
                &item.prefix,
                &item.filename,
                item.rev.as_deref(),
            )
        })
        .collect();

    let total_pending = pending.len();
    let _ = app_handle.emit(
        "offline-download-progress",
        OfflineDownloadProgress {
            kind: "series",
            target_id: series_id.clone(),
            completed: 0,
            total: total_pending,
            downloaded_bytes: 0,
        },
    );

    if total_pending > 0 {
        let completed = Arc::new(AtomicU64::new(0));
        let downloaded_bytes = Arc::new(AtomicU64::new(0));
        let failed = Arc::new(AtomicU64::new(0));
        let last_emit = Arc::new(Mutex::new(Instant::now()));

        stream::iter(pending)
            .map(|item| {
                let gw = gw.clone();
                let region = region.clone();
                let series_id = series_id.clone();
                let app_handle = app_handle.clone();
                let completed = completed.clone();
                let downloaded_bytes = downloaded_bytes.clone();
                let failed = failed.clone();
                let last_emit = last_emit.clone();

                async move {
                    if gw.cancel_batch.load(Ordering::Relaxed) {
                        return;
                    }
                    if let Ok(len) = gw
                        .download_and_save_image(
                            &region,
                            &item.prefix,
                            &item.filename,
                            item.rev.as_deref(),
                        )
                        .await
                    {
                        let bytes_so_far = downloaded_bytes.fetch_add(len, Ordering::Relaxed) + len;
                        let done = completed.fetch_add(1, Ordering::Relaxed) as usize + 1;
                        let should_emit = done == total_pending
                            || last_emit.lock().is_ok_and(|mut t| {
                                if t.elapsed().as_millis() >= 100 {
                                    *t = Instant::now();
                                    true
                                } else {
                                    false
                                }
                            });
                        if should_emit {
                            let _ = app_handle.emit(
                                "offline-download-progress",
                                OfflineDownloadProgress {
                                    kind: "series",
                                    target_id: series_id,
                                    completed: done,
                                    total: total_pending,
                                    downloaded_bytes: bytes_so_far,
                                },
                            );
                        }
                    } else {
                        failed.fetch_add(1, Ordering::Relaxed);
                        completed.fetch_add(1, Ordering::Relaxed);
                    }
                }
            })
            .buffer_unordered(SERIES_DOWNLOAD_CONCURRENCY)
            .collect::<Vec<()>>()
            .await;

        gw.save_image_revs();

        if gw.cancel_batch.load(Ordering::Relaxed) {
            return Err("Cancelled".to_string());
        }

        let fail_count = failed.load(Ordering::Relaxed);
        if fail_count > 0 {
            return Err(format!("{fail_count} 张卡图下载失败，请稍后重试"));
        }
    }

    let now_sec = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs();

    let record = PinnedSeriesRecord {
        series_id: series_id.clone(),
        series_name,
        prefixes,
        card_count: total_cards,
        data_hash,
        revisions_hash,
        updated_at: now_sec,
        size_bytes: 0,
    };

    if let Ok(mut map) = gw.pinned.write() {
        map.insert(series_id.clone(), record.clone());
    }
    gw.save_pinned()?;

    let _ = app_handle.emit(
        "offline-download-progress",
        OfflineDownloadProgress {
            kind: "series",
            target_id: series_id,
            completed: total_pending,
            total: total_pending,
            downloaded_bytes: 0,
        },
    );

    Ok(record)
}

#[tauri::command]
pub async fn cache_global_search_offline(
    app_handle: AppHandle,
    gateway: State<'_, Arc<CacheGateway>>,
    game: String,
    version: String,
    card_count: usize,
    manifest_path: String,
    files: Vec<String>,
) -> Result<OfflineSearchRecord, String> {
    let gw = gateway.inner().clone();
    gw.cancel_batch.store(false, Ordering::Relaxed);

    let game_lower = game.to_lowercase();

    // Ensure manifest is persisted on disk
    if let Some(rel_path) = sanitize_rel_path(&manifest_path) {
        gw.fetch_and_cache_data(&manifest_path, &rel_path, false)
            .await?;
    }

    // Filter out chunks already cached on disk (sanitizing each path once)
    let pending: Vec<(String, PathBuf)> = files
        .into_iter()
        .filter_map(|rel| {
            let rel_path = sanitize_rel_path(&rel)?;
            if gw.data_dir.join(&rel_path).exists() {
                None
            } else {
                Some((rel, rel_path))
            }
        })
        .collect();

    let total_pending = pending.len();
    let _ = app_handle.emit(
        "offline-download-progress",
        OfflineDownloadProgress {
            kind: "search",
            target_id: game_lower.clone(),
            completed: 0,
            total: total_pending,
            downloaded_bytes: 0,
        },
    );

    if total_pending > 0 {
        let completed = Arc::new(AtomicU64::new(0));
        let downloaded_bytes = Arc::new(AtomicU64::new(0));
        let failed = Arc::new(AtomicU64::new(0));

        stream::iter(pending)
            .map(|(rel, rel_path)| {
                let gw = gw.clone();
                let game_id = game_lower.clone();
                let app_handle = app_handle.clone();
                let completed = completed.clone();
                let downloaded_bytes = downloaded_bytes.clone();
                let failed = failed.clone();

                async move {
                    if gw.cancel_batch.load(Ordering::Relaxed) {
                        return;
                    }
                    if let Ok(bytes) = gw.fetch_and_cache_data(&rel, &rel_path, true).await {
                        let bytes_so_far = downloaded_bytes
                            .fetch_add(bytes.len() as u64, Ordering::Relaxed)
                            + bytes.len() as u64;
                        let done = completed.fetch_add(1, Ordering::Relaxed) as usize + 1;
                        let _ = app_handle.emit(
                            "offline-download-progress",
                            OfflineDownloadProgress {
                                kind: "search",
                                target_id: game_id,
                                completed: done,
                                total: total_pending,
                                downloaded_bytes: bytes_so_far,
                            },
                        );
                    } else {
                        failed.fetch_add(1, Ordering::Relaxed);
                        completed.fetch_add(1, Ordering::Relaxed);
                    }
                }
            })
            .buffer_unordered(SEARCH_DOWNLOAD_CONCURRENCY)
            .collect::<Vec<()>>()
            .await;

        if gw.cancel_batch.load(Ordering::Relaxed) {
            return Err("Cancelled".to_string());
        }
        let fail_count = failed.load(Ordering::Relaxed);
        if fail_count > 0 {
            return Err(format!("{fail_count} 个索引分片下载失败，请稍后重试"));
        }
    }

    let now_sec = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs();

    let record = OfflineSearchRecord {
        game: game_lower.clone(),
        version,
        card_count,
        updated_at: now_sec,
        size_bytes: 0,
    };

    if let Ok(mut map) = gw.offline_search.write() {
        map.insert(game_lower.clone(), record.clone());
    }
    gw.save_offline_search()?;

    let _ = app_handle.emit(
        "offline-download-progress",
        OfflineDownloadProgress {
            kind: "search",
            target_id: game_lower,
            completed: total_pending,
            total: total_pending,
            downloaded_bytes: 0,
        },
    );

    Ok(record)
}

#[tauri::command]
pub async fn remove_pinned_series(
    gateway: State<'_, Arc<CacheGateway>>,
    series_id: String,
) -> Result<(), String> {
    let gw = gateway.inner().clone();
    tauri::async_runtime::spawn_blocking(move || gw.remove_pinned_series(&series_id))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn remove_offline_search(
    gateway: State<'_, Arc<CacheGateway>>,
    game: String,
) -> Result<(), String> {
    let gw = gateway.inner().clone();
    tauri::async_runtime::spawn_blocking(move || gw.remove_offline_search(&game))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn clear_all_offline_cache(gateway: State<'_, Arc<CacheGateway>>) -> Result<(), String> {
    let gw = gateway.inner().clone();
    tauri::async_runtime::spawn_blocking(move || gw.clear_all_offline_cache())
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn invalidate_revised_images(
    gateway: State<'_, Arc<CacheGateway>>,
    revisions: HashMap<String, String>,
) -> Result<usize, String> {
    let gw = gateway.inner().clone();
    tauri::async_runtime::spawn_blocking(move || gw.invalidate_revised_images(revisions))
        .await
        .map_err(|e| e.to_string())
}

#[cfg(windows)]
#[tauri::command]
pub fn show_desktop_notification(
    app_handle: AppHandle,
    title: String,
    body: String,
) -> Result<(), String> {
    use tauri_plugin_notification::NotificationExt;
    let mut builder = app_handle.notification().builder();
    if !title.trim().is_empty() {
        builder = builder.title(title);
    }
    if !body.trim().is_empty() {
        builder = builder.body(body);
    }
    builder.show().map_err(|e| e.to_string())
}

// --- Helper Functions ---

fn resolve_origin(env_key: &str, compile_env: Option<&str>, default_origin: &str) -> String {
    #[cfg(debug_assertions)]
    if let Some(val) = std::env::var(env_key)
        .ok()
        .or_else(|| compile_env.map(str::to_string))
    {
        let trimmed = val.trim().trim_end_matches('/');
        if !trimmed.is_empty() {
            return trimmed.to_string();
        }
    }
    #[cfg(not(debug_assertions))]
    let _ = (env_key, compile_env);
    default_origin.trim_end_matches('/').to_string()
}

fn is_boot_metadata_path(rel: &str) -> bool {
    rel == "data-manifest.json"
        || rel == "card-data-manifest.json"
        || rel.starts_with("maps-bundle.")
        || rel.starts_with("image-revisions.")
        || rel.starts_with("card-db-manifest-")
}

fn normalize_card_data_stem(stem: &str) -> String {
    stem.strip_prefix("cn_")
        .map_or_else(|| stem.to_string(), |rest| format!("[cn]{rest}"))
}

fn extract_search_bin_game(filename: &str) -> Option<&'static str> {
    if !Path::new(filename)
        .extension()
        .is_some_and(|ext| ext.eq_ignore_ascii_case("bin"))
    {
        return None;
    }
    for (game, db_prefix, idx_prefix) in [
        ("wsr", "wsr_cards_db.", "wsr_index_"),
        ("wsc", "wsc_cards_db.", "wsc_index_"),
        ("ws", "ws_cards_db.", "ws_index_"),
    ] {
        if filename.starts_with(db_prefix) || filename.starts_with(idx_prefix) {
            return Some(game);
        }
    }
    None
}

fn cors_preflight_response() -> Response<Vec<u8>> {
    Response::builder()
        .status(StatusCode::NO_CONTENT)
        .header(header::ACCESS_CONTROL_ALLOW_ORIGIN, "*")
        .header(header::ACCESS_CONTROL_ALLOW_METHODS, "GET, OPTIONS")
        .header(header::ACCESS_CONTROL_ALLOW_HEADERS, "*")
        .body(Vec::new())
        .unwrap_or_default()
}

fn empty_response(status: StatusCode) -> Response<Vec<u8>> {
    Response::builder()
        .status(status)
        .header(header::ACCESS_CONTROL_ALLOW_ORIGIN, "*")
        .body(Vec::new())
        .unwrap_or_default()
}

fn data_response(bytes: Vec<u8>, content_type: &str, immutable: bool) -> Response<Vec<u8>> {
    let cache_control = if immutable {
        "public, max-age=31536000, immutable"
    } else {
        "no-store"
    };
    Response::builder()
        .status(StatusCode::OK)
        .header(header::CONTENT_TYPE, content_type)
        .header(header::CACHE_CONTROL, cache_control)
        .header(header::ACCESS_CONTROL_ALLOW_ORIGIN, "*")
        .body(bytes)
        .unwrap_or_default()
}

fn guess_content_type(path: &str) -> &'static str {
    let ext = Path::new(path).extension().and_then(|e| e.to_str());
    if ext.is_some_and(|e| e.eq_ignore_ascii_case("json")) {
        "application/json; charset=utf-8"
    } else if ext.is_some_and(|e| e.eq_ignore_ascii_case("webp")) {
        "image/webp"
    } else if ext.is_some_and(|e| e.eq_ignore_ascii_case("png")) {
        "image/png"
    } else if ext.is_some_and(|e| e.eq_ignore_ascii_case("svg")) {
        "image/svg+xml"
    } else {
        "application/octet-stream"
    }
}

fn is_safe_segment(seg: &str) -> bool {
    !seg.is_empty()
        && seg != "."
        && seg != ".."
        && !seg.contains('/')
        && !seg.contains('\\')
        && !seg.contains('\0')
}

fn sanitize_rel_path(rel: &str) -> Option<PathBuf> {
    if rel.is_empty() || rel.contains('\\') || rel.contains('\0') {
        return None;
    }
    let mut out = PathBuf::new();
    for comp in Path::new(rel).components() {
        match comp {
            Component::Normal(s) => out.push(s),
            _ => return None,
        }
    }
    if out.as_os_str().is_empty() {
        None
    } else {
        Some(out)
    }
}

fn percent_decode(input: &str) -> String {
    let bytes = input.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            if let (Some(hi), Some(lo)) = (hex_val(bytes[i + 1]), hex_val(bytes[i + 2])) {
                out.push((hi << 4) | lo);
                i += 3;
                continue;
            }
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8(out).unwrap_or_else(|_| input.to_string())
}

fn hex_val(b: u8) -> Option<u8> {
    match b {
        b'0'..=b'9' => Some(b - b'0'),
        b'a'..=b'f' => Some(b - b'a' + 10),
        b'A'..=b'F' => Some(b - b'A' + 10),
        _ => None,
    }
}

fn encode_url_segment(seg: &str) -> String {
    let mut out = String::with_capacity(seg.len());
    for b in seg.bytes() {
        let is_unreserved = b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_' | b'.' | b'~');
        if is_unreserved {
            out.push(b as char);
        } else {
            out.push('%');
            out.push(HEX_UPPER[(b >> 4) as usize] as char);
            out.push(HEX_UPPER[(b & 0x0f) as usize] as char);
        }
    }
    out
}

const HEX_UPPER: &[u8; 16] = b"0123456789ABCDEF";

fn encode_url_path(rel: &str) -> String {
    rel.split('/')
        .map(encode_url_segment)
        .collect::<Vec<_>>()
        .join("/")
}

fn extract_query_param<'a>(query: &'a str, name: &str) -> Option<&'a str> {
    for pair in query.split('&') {
        if let Some((k, v)) = pair.split_once('=') {
            if k == name && !v.is_empty() {
                return Some(v);
            }
        }
    }
    None
}

fn image_rev_key(prefix: &str, filename: &str) -> String {
    let stem = filename.strip_suffix(".webp").unwrap_or(filename);
    format!("{prefix}/{stem}")
}

fn extract_folder_prefix(folder_lower: &str) -> &str {
    folder_lower.split('-').next().unwrap_or(folder_lower)
}

fn is_hex_8(s: &str) -> bool {
    s.len() == 8 && s.bytes().all(|b| b.is_ascii_hexdigit())
}

fn parse_hashed_asset(filename: &str) -> Option<(&str, &str)> {
    let mut prev_dot = None;
    for (idx, b) in filename.bytes().enumerate() {
        if b == b'.' {
            if let Some(start) = prev_dot {
                let candidate = &filename[start + 1..idx];
                if is_hex_8(candidate) {
                    return Some((&filename[..start], candidate));
                }
            }
            prev_dot = Some(idx);
        }
    }
    None
}

fn is_immutable_data_path(rel: &str) -> bool {
    if rel.starts_with("series-icons/") {
        return true;
    }
    let filename = rel.rsplit('/').next().unwrap_or(rel);
    parse_hashed_asset(filename).is_some()
}

fn read_fallback_hashed_sibling(missing_file: &Path) -> Option<Vec<u8>> {
    let parent = missing_file.parent()?;
    let target_name = missing_file.file_name()?.to_str()?;
    let (target_stem, _) = parse_hashed_asset(target_name)?;
    for entry in std::fs::read_dir(parent).ok()?.flatten() {
        let path = entry.path();
        if !path.is_file() {
            continue;
        }
        if let Some(name) = path.file_name().and_then(|n| n.to_str()) {
            if let Some((stem, _)) = parse_hashed_asset(name) {
                if stem == target_stem {
                    if let Ok(bytes) = std::fs::read(&path) {
                        return Some(bytes);
                    }
                }
            }
        }
    }
    None
}

fn cleanup_stale_hashed_siblings(new_file: &Path) {
    let Some(parent) = new_file.parent() else {
        return;
    };
    let Some(new_name) = new_file.file_name().and_then(|n| n.to_str()) else {
        return;
    };
    let Some((stem, new_hash)) = parse_hashed_asset(new_name) else {
        return;
    };
    if let Ok(entries) = std::fs::read_dir(parent) {
        for entry in entries.flatten() {
            let path = entry.path();
            if path == new_file || !path.is_file() {
                continue;
            }
            if let Some(name) = path.file_name().and_then(|n| n.to_str()) {
                if let Some((other_stem, other_hash)) = parse_hashed_asset(name) {
                    if other_stem == stem && other_hash != new_hash {
                        let _ = std::fs::remove_file(&path);
                    }
                }
            }
        }
    }
}

fn write_bytes_atomic(dest: &Path, bytes: &[u8]) -> std::io::Result<()> {
    if let Some(parent) = dest.parent() {
        if !parent.exists() {
            std::fs::create_dir_all(parent)?;
        }
    }
    let seq = TEMP_FILE_SEQ.fetch_add(1, Ordering::Relaxed);
    let tmp_name = format!(
        ".{}.tmp.{seq}",
        dest.file_name().and_then(|n| n.to_str()).unwrap_or("cache")
    );
    let tmp_path = dest.with_file_name(tmp_name);
    std::fs::write(&tmp_path, bytes)?;
    if std::fs::rename(&tmp_path, dest).is_err() {
        let _ = std::fs::remove_file(dest);
        if let Err(err) = std::fs::rename(&tmp_path, dest) {
            let _ = std::fs::remove_file(&tmp_path);
            return Err(err);
        }
    }
    Ok(())
}

fn read_json_map<T: for<'de> Deserialize<'de>>(path: &Path) -> HashMap<String, T> {
    std::fs::read_to_string(path)
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default()
}

fn write_json_atomic<T: Serialize>(path: &Path, value: &T) -> std::io::Result<()> {
    let bytes = serde_json::to_vec(value).map_err(std::io::Error::other)?;
    write_bytes_atomic(path, &bytes)
}

fn dir_size(path: &Path) -> u64 {
    let mut total = 0u64;
    if let Ok(entries) = std::fs::read_dir(path) {
        for entry in entries.flatten() {
            let p = entry.path();
            if let Ok(meta) = entry.metadata() {
                if meta.is_dir() {
                    total += dir_size(&p);
                } else {
                    total += meta.len();
                }
            }
        }
    }
    total
}

fn remove_dir_all_robust(path: &Path) -> std::io::Result<()> {
    if std::fs::remove_dir_all(path).is_err() {
        remove_dir_contents_recursive(path)?;
        let _ = std::fs::remove_dir(path);
    }
    Ok(())
}

fn remove_dir_contents_recursive(path: &Path) -> std::io::Result<()> {
    if path.is_dir() {
        for entry in std::fs::read_dir(path)? {
            let entry = entry?;
            let entry_path = entry.path();
            if entry_path.is_dir() {
                let _ = remove_dir_contents_recursive(&entry_path);
                let _ = std::fs::remove_dir(&entry_path);
            } else {
                #[cfg(windows)]
                if let Ok(metadata) = std::fs::metadata(&entry_path) {
                    let mut perms = metadata.permissions();
                    if perms.readonly() {
                        #[expect(clippy::permissions_set_readonly_false)]
                        perms.set_readonly(false);
                        let _ = std::fs::set_permissions(&entry_path, perms);
                    }
                }
                let _ = std::fs::remove_file(&entry_path);
            }
        }
    }
    Ok(())
}

#[cfg(windows)]
fn enable_case_sensitive_dir(dir: &Path) {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;

    let _ = std::process::Command::new("fsutil.exe")
        .args([
            "file",
            "setCaseSensitiveInfo",
            &dir.to_string_lossy(),
            "enable",
        ])
        .creation_flags(CREATE_NO_WINDOW)
        .output();
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_parse_hashed_asset_and_game_bin() {
        assert_eq!(
            parse_hashed_asset("cpk.a1b2c3d4.json"),
            Some(("cpk", "a1b2c3d4"))
        );
        assert_eq!(
            parse_hashed_asset("ws_cards_db.e3d9a2d4.part1.bin"),
            Some(("ws_cards_db", "e3d9a2d4"))
        );
        assert_eq!(parse_hashed_asset("data-manifest.json"), None);
        assert_eq!(
            extract_search_bin_game("ws_cards_db.55070d0c.part1.bin"),
            Some("ws")
        );
        assert_eq!(
            extract_search_bin_game("wsr_index_name.1.map.dee574d3.bin"),
            Some("wsr")
        );
        assert_eq!(
            extract_search_bin_game("wsc_cards_db.93d42762.bin"),
            Some("wsc")
        );
        assert_eq!(extract_search_bin_game("data-manifest.json"), None);
    }

    #[test]
    fn test_manual_only_and_search_lifecycle() {
        let root = std::env::temp_dir().join(format!(
            "tcgtoolws_manual_test_{}",
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap_or_default()
                .as_nanos()
        ));
        let gw = CacheGateway::new(root.clone()).unwrap();

        // Simulate manually downloaded series + search + legacy folder
        let pinned_img = gw
            .images_data_dir
            .join("cpk-w130")
            .join("CPK-W130-001.webp");
        let pinned_data = gw.data_dir.join("card-data").join("cpk.22222222.json");
        let search_bin = gw.data_dir.join("ws_cards_db.55070d0c.part1.bin");
        let legacy_img = gw
            .images_data_dir
            .join("gbf-w100")
            .join("GBF-W100-001.webp");
        write_bytes_atomic(&pinned_img, b"1234567890").unwrap();
        write_bytes_atomic(&pinned_data, b"1234").unwrap();
        write_bytes_atomic(&search_bin, b"12345678").unwrap();
        write_bytes_atomic(&legacy_img, b"12345").unwrap();

        gw.pinned.write().unwrap().insert(
            "cpk".to_string(),
            PinnedSeriesRecord {
                series_id: "cpk".to_string(),
                series_name: "CPK".to_string(),
                prefixes: vec!["CPK".to_string()],
                card_count: 1,
                data_hash: "cpk.22222222.json".to_string(),
                revisions_hash: String::new(),
                updated_at: 1,
                size_bytes: 0,
            },
        );
        gw.offline_search.write().unwrap().insert(
            "ws".to_string(),
            OfflineSearchRecord {
                game: "ws".to_string(),
                version: "v55070d0c".to_string(),
                card_count: 67265,
                updated_at: 1,
                size_bytes: 0,
            },
        );

        let stats = gw.compute_cache_stats();
        assert_eq!(stats.series_bytes, 14);
        assert_eq!(stats.search_bytes, 8);
        assert_eq!(stats.legacy_bytes, 5);
        assert_eq!(stats.pinned_series[0].size_bytes, 14);
        assert_eq!(stats.offline_search[0].size_bytes, 8);

        // Removing series cleans BOTH image folder AND card-data JSON
        gw.remove_pinned_series("cpk").unwrap();
        assert!(!pinned_img.exists());
        assert!(!pinned_data.exists());
        assert!(search_bin.exists());

        // Removing offline search cleans ONLY that game's .bin files
        gw.remove_offline_search("ws").unwrap();
        assert!(!search_bin.exists());

        // Clear all cleans legacy leftovers too
        gw.clear_all_offline_cache().unwrap();
        assert!(!legacy_img.exists());

        let _ = remove_dir_all_robust(&root);
    }

    #[test]
    fn test_http_passthrough_does_not_persist_and_manual_persists() {
        use std::fmt::Write as _;
        use std::io::{Read, Write};
        use std::net::TcpListener;

        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let addr = listener.local_addr().unwrap();
        let stop_flag = Arc::new(AtomicBool::new(false));
        let server_stop = stop_flag.clone();

        listener.set_nonblocking(true).unwrap();
        let server_handle = std::thread::spawn(move || {
            while !server_stop.load(Ordering::Relaxed) {
                match listener.accept() {
                    Ok((mut stream, _)) => {
                        std::thread::spawn(move || {
                            let _ = stream.set_nonblocking(false);
                            let mut buf = [0u8; 4096];
                            let n = stream.read(&mut buf).unwrap_or(0);
                            if n == 0 {
                                return;
                            }
                            let req = String::from_utf8_lossy(&buf[..n]);
                            let target = req
                                .lines()
                                .next()
                                .and_then(|l| l.split_whitespace().nth(1))
                                .unwrap_or("/");
                            let referer = req
                                .lines()
                                .find(|l| l.to_ascii_lowercase().starts_with("referer:"))
                                .map(|l| l.split_once(':').map_or("", |(_, v)| v.trim()));
                            let if_none_match = req
                                .lines()
                                .find(|l| l.to_ascii_lowercase().starts_with("if-none-match:"))
                                .map(|l| l.split_once(':').map_or("", |(_, v)| v.trim()));

                            let (status, body, etag) = if referer != Some(DEFAULT_REFERER) {
                                ("403 Forbidden", Vec::new(), None)
                            } else {
                                match target {
                                    "/data-manifest.json" => {
                                        if if_none_match == Some("\"etag-v1\"") {
                                            ("304 Not Modified", Vec::new(), Some("\"etag-v1\""))
                                        } else {
                                            (
                                                "200 OK",
                                                br#"{"ok":true}"#.to_vec(),
                                                Some("\"etag-v1\""),
                                            )
                                        }
                                    }
                                    "/card-data/cpk.11111111.json" => {
                                        ("200 OK", br"[]".to_vec(), None)
                                    }
                                    "/%5Bcn%5Dbd-wz01/BD-WZ01-001.webp" => {
                                        ("200 OK", b"CN_WEBP_V1".to_vec(), None)
                                    }
                                    _ => ("404 Not Found", Vec::new(), None),
                                }
                            };

                            let mut resp = format!(
                                "HTTP/1.1 {status}\r\nContent-Length: {}\r\nConnection: close\r\n",
                                body.len()
                            );
                            if let Some(tag) = etag {
                                let _ = write!(resp, "ETag: {tag}\r\n");
                            }
                            resp.push_str("\r\n");
                            let _ = stream.write_all(resp.as_bytes());
                            if !body.is_empty() {
                                let _ = stream.write_all(&body);
                            }
                        });
                    }
                    Err(e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                        std::thread::sleep(Duration::from_millis(5));
                    }
                    Err(_) => break,
                }
            }
        });

        let root = std::env::temp_dir().join(format!(
            "tcgtoolws_passthrough_test_{}",
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap_or_default()
                .as_nanos()
        ));
        let origin = format!("http://{addr}");
        let mut gw = CacheGateway::new(root.clone()).unwrap();
        gw.data_origin = origin.clone();
        gw.img_cn_origin = origin.clone();
        gw.img_global_origin = origin;
        let gw = Arc::new(gw);

        tauri::async_runtime::block_on(async {
            // Boot metadata persists & supports 304
            let m1 = gw.serve_data("data-manifest.json", "").await;
            assert_eq!(m1.status(), StatusCode::OK);
            assert!(gw.data_dir.join("data-manifest.json").exists());
            let m2 = gw.serve_data("data-manifest.json", "").await;
            assert_eq!(m2.status(), StatusCode::OK);

            // Browsing card-data & image streams online WITHOUT writing to local disk
            let d = gw.serve_data("card-data/cpk.11111111.json", "").await;
            assert_eq!(d.status(), StatusCode::OK);
            assert!(!gw.data_dir.join("card-data/cpk.11111111.json").exists());

            let img = gw
                .serve_image("cn/%5Bcn%5Dbd-wz01/BD-WZ01-001.webp", "")
                .await;
            assert_eq!(img.status(), StatusCode::OK);
            assert_eq!(img.body().as_slice(), b"CN_WEBP_V1");
            assert!(!gw
                .images_data_dir
                .join("[cn]bd-wz01/BD-WZ01-001.webp")
                .exists());

            // Manual download persists to disk, then works offline after server stops
            let saved = gw
                .download_and_save_image("cn", "[cn]bd-wz01", "BD-WZ01-001.webp", None)
                .await
                .unwrap();
            assert_eq!(saved, 10);
            assert!(gw
                .images_data_dir
                .join("[cn]bd-wz01/BD-WZ01-001.webp")
                .exists());

            stop_flag.store(true, Ordering::Relaxed);
            let _ = std::net::TcpStream::connect(addr);
        });

        let _ = server_handle.join();

        tauri::async_runtime::block_on(async {
            let offline_img = gw
                .serve_image("cn/%5Bcn%5Dbd-wz01/BD-WZ01-001.webp", "")
                .await;
            assert_eq!(offline_img.status(), StatusCode::OK);
            assert_eq!(offline_img.body().as_slice(), b"CN_WEBP_V1");
        });

        let _ = remove_dir_all_robust(&root);
    }
}
