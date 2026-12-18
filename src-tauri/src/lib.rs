mod cache_gateway;
#[cfg(windows)]
mod platform_mem;
#[cfg(windows)]
mod updater;

use cache_gateway::CacheGateway;
use std::sync::Arc;
use tauri::Manager;

#[cfg_attr(target_os = "android", tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .register_asynchronous_uri_scheme_protocol("ucx", |ctx, request, responder| {
            let gateway = ctx
                .app_handle()
                .state::<Arc<CacheGateway>>()
                .inner()
                .clone();
            tauri::async_runtime::spawn(async move {
                gateway.handle_protocol_request(request, responder).await;
            });
        });

    #[cfg(windows)]
    let builder = builder
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .invoke_handler(tauri::generate_handler![
            updater::download_and_install_update,
            updater::cancel_client_update,
            updater::reset_client_update_cancel,
            cache_gateway::get_local_image_state,
            cache_gateway::get_cache_stats,
            cache_gateway::cache_series_offline,
            cache_gateway::cache_global_search_offline,
            cache_gateway::cancel_offline_download,
            cache_gateway::remove_pinned_series,
            cache_gateway::remove_offline_search,
            cache_gateway::clear_all_offline_cache,
            cache_gateway::invalidate_revised_images,
            cache_gateway::show_desktop_notification
        ])
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::Resized(..) = event {
                if window.is_minimized().unwrap_or(false) {
                    platform_mem::trim_memory();
                }
            }
        });

    #[cfg(target_os = "android")]
    let builder = builder
        .plugin(tauri_plugin_webview_upgrade::init())
        .invoke_handler(tauri::generate_handler![
            cache_gateway::get_local_image_state,
            cache_gateway::get_cache_stats,
            cache_gateway::cache_series_offline,
            cache_gateway::cache_global_search_offline,
            cache_gateway::cancel_offline_download,
            cache_gateway::remove_pinned_series,
            cache_gateway::remove_offline_search,
            cache_gateway::clear_all_offline_cache,
            cache_gateway::invalidate_revised_images
        ]);

    builder
        .setup(|app| {
            let app_data = app.path().app_data_dir()?;
            let gateway = Arc::new(CacheGateway::new(app_data)?);
            app.manage(gateway);

            #[cfg(windows)]
            updater::cleanup_old_updates();

            #[cfg(debug_assertions)]
            app.handle().plugin(
                tauri_plugin_log::Builder::default()
                    .level(log::LevelFilter::Info)
                    .build(),
            )?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
