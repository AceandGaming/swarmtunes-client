mod discord;
mod settings;

use discord::{clear_activity, start_discord, update_activity};
use settings::SettingsState;
#[cfg(desktop)]
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
#[cfg(desktop)]
use std::time::Duration;
use std::time::Instant;
use tauri::Manager;
#[cfg(desktop)]
use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle,
};

const RECONNECT_COOLDOWN: Duration = Duration::from_secs(10);

#[cfg(desktop)]
struct QuitState(AtomicBool);

#[cfg(desktop)]
fn show_main_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    }
}

#[cfg(desktop)]
fn toggle_main_window(app: &AppHandle) {
    let Some(window) = app.get_webview_window("main") else {
        return;
    };

    let visible = window.is_visible().unwrap_or(false);
    let minimized = window.is_minimized().unwrap_or(false);

    if visible && !minimized {
        let _ = window.hide();
    } else {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    }
}

#[derive(Clone)]
struct TrackMetadata {
    id: String,
    title: String,
    subtitle: String,
}

struct DiscordStateInner {
    client: Option<discord_rich_presence::DiscordIpcClient>,
    metadata: Option<TrackMetadata>,
    enabled: bool,
    retry_after: Option<Instant>,
    connection_failure_logged: bool,
}

impl Default for DiscordStateInner {
    fn default() -> Self {
        Self {
            client: None,
            metadata: None,
            enabled: true,
            retry_after: None,
            connection_failure_logged: false,
        }
    }
}

pub(crate) struct DiscordState(Mutex<DiscordStateInner>);

impl DiscordState {
    pub(crate) fn new() -> Self {
        Self(Mutex::new(DiscordStateInner::default()))
    }

    pub(crate) fn set_enabled(&self, enabled: bool) {
        let mut guard = self.0.lock().unwrap_or_else(|error| error.into_inner());

        if guard.enabled == enabled {
            return;
        }

        guard.enabled = enabled;

        if !enabled {
            clear_client(&mut guard);
            return;
        }

        guard.retry_after = None;
        guard.connection_failure_logged = false;

        if let Some(metadata) = guard.metadata.clone() {
            apply_metadata(&mut guard, &metadata);
        }
    }

    fn update_metadata(&self, id: String, title: String, subtitle: String) {
        let mut guard = self.0.lock().unwrap_or_else(|error| error.into_inner());

        let metadata = TrackMetadata {
            id,
            title,
            subtitle,
        };
        guard.metadata = Some(metadata.clone());

        if !guard.enabled {
            return;
        }

        apply_metadata(&mut guard, &metadata);
    }
}

fn clear_client(guard: &mut DiscordStateInner) {
    if let Some(mut client) = guard.client.take() {
        if let Err(error) = clear_activity(&mut client) {
            log::debug!("Discord: failed to clear activity: {error}");
        }
    }
}

fn apply_metadata(guard: &mut DiscordStateInner, metadata: &TrackMetadata) {
    if !guard.enabled {
        return;
    }

    if let Some(client) = guard.client.as_mut() {
        match update_activity(client, &metadata.id, &metadata.title, &metadata.subtitle) {
            Ok(()) => return,
            Err(error) => {
                log::debug!("Discord: activity update failed: {error}");
                guard.client = None;
            }
        }
    }

    let now = Instant::now();
    if guard
        .retry_after
        .is_some_and(|retry_after| now < retry_after)
    {
        return;
    }

    let mut client = match start_discord() {
        Ok(client) => client,
        Err(error) => {
            guard.retry_after = Some(now + RECONNECT_COOLDOWN);
            if guard.connection_failure_logged {
                log::debug!("Discord: connection failed: {error}");
            } else {
                log::warn!("Discord: connection failed: {error}");
                guard.connection_failure_logged = true;
            }
            return;
        }
    };

    match update_activity(
        &mut client,
        &metadata.id,
        &metadata.title,
        &metadata.subtitle,
    ) {
        Ok(()) => {
            log::info!("Discord: connected and activity updated");
            guard.client = Some(client);
            guard.retry_after = None;
            guard.connection_failure_logged = false;
        }
        Err(error) => {
            guard.retry_after = Some(now + RECONNECT_COOLDOWN);
            if guard.connection_failure_logged {
                log::debug!("Discord: activity update failed after reconnect: {error}");
            } else {
                log::warn!("Discord: activity update failed after connect: {error}");
                guard.connection_failure_logged = true;
            }
        }
    }
}

#[tauri::command]
fn update_metadata(
    id: String,
    title: String,
    subtitle: String,
    discord: tauri::State<'_, DiscordState>,
) {
    discord.update_metadata(id, title, subtitle);
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();

    #[cfg(desktop)]
    let builder = builder.plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
        show_main_window(app);
    }));

    let builder = builder
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_upload::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_os::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_updater::Builder::new().build());

    let app = builder
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }

            app.manage(DiscordState::new());
            app.manage(SettingsState::default());

            #[cfg(desktop)]
            {
                app.manage(QuitState(AtomicBool::new(false)));

                let toggle_item =
                    MenuItem::with_id(app, "toggle-window", "Show/Hide", true, None::<&str>)?;
                let separator = PredefinedMenuItem::separator(app)?;
                let quit_item = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
                let menu = Menu::with_items(app, &[&toggle_item, &separator, &quit_item])?;

                let mut tray = TrayIconBuilder::with_id("main-tray")
                    .tooltip("Swarmtunes")
                    .menu(&menu)
                    .show_menu_on_left_click(false)
                    .on_menu_event(|app, event| match event.id.as_ref() {
                        "toggle-window" => toggle_main_window(app),
                        "quit" => {
                            app.state::<QuitState>().0.store(true, Ordering::SeqCst);
                            app.exit(0);
                        }
                        _ => {}
                    })
                    .on_tray_icon_event(|tray, event| {
                        if let TrayIconEvent::Click {
                            button: MouseButton::Left,
                            button_state: MouseButtonState::Up,
                            ..
                        } = event
                        {
                            toggle_main_window(tray.app_handle());
                        }
                    });

                if let Some(icon) = app.handle().default_window_icon() {
                    tray = tray.icon(icon.clone());
                }

                tray.build(app)?;
            }

            Ok(())
        })
        .on_window_event(|window, event| {
            #[cfg(desktop)]
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                if window.label() != "main" {
                    return;
                }

                let app = window.app_handle();
                let quitting = app.state::<QuitState>().0.load(Ordering::SeqCst);
                let close_to_tray = app.state::<SettingsState>().close_to_tray();

                if !quitting && close_to_tray {
                    api.prevent_close();

                    if let Err(error) = window.hide() {
                        log::warn!("Tray: failed to hide window: {error}");
                    }
                }
            }

            #[cfg(not(desktop))]
            let _ = (window, event);
        })
        .invoke_handler(tauri::generate_handler![
            update_metadata,
            settings::update_settings
        ])
        .build(tauri::generate_context!())
        .expect("error while building tauri application");

    app.run(|app_handle, event| {
        #[cfg(target_os = "macos")]
        if let tauri::RunEvent::Reopen {
            has_visible_windows,
            ..
        } = event
        {
            if !has_visible_windows {
                show_main_window(app_handle);
            }
        }

        #[cfg(not(target_os = "macos"))]
        let _ = (app_handle, event);
    });
}
