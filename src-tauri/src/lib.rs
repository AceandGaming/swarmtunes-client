mod discord;
mod settings;

use discord::{clear_activity, start_discord, update_activity};
use settings::SettingsState;
#[cfg(desktop)]
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{mpsc, Mutex};
use std::time::{Duration, Instant};
use tauri::Manager;
#[cfg(desktop)]
use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle,
};

const RECONNECT_COOLDOWN: Duration = Duration::from_secs(10);
const CONNECT_TIMEOUT: Duration = Duration::from_secs(3);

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

enum DiscordCommand {
    SetEnabled(bool),
    UpdateMetadata {
        id: String,
        title: String,
        subtitle: String,
    },
}

pub(crate) struct DiscordState {
    sender: Mutex<mpsc::Sender<DiscordCommand>>,
}

impl DiscordState {
    pub(crate) fn new() -> Self {
        let (sender, receiver) = mpsc::channel();

        if let Err(error) = std::thread::Builder::new()
            .name("discord-ipc".into())
            .spawn(move || discord_worker(receiver))
        {
            log::error!("Discord: failed to start worker thread: {error}");
        }

        Self {
            sender: Mutex::new(sender),
        }
    }

    pub(crate) fn set_enabled(&self, enabled: bool) {
        self.send(DiscordCommand::SetEnabled(enabled));
    }

    fn update_metadata(&self, id: String, title: String, subtitle: String) {
        self.send(DiscordCommand::UpdateMetadata {
            id,
            title,
            subtitle,
        });
    }

    fn send(&self, command: DiscordCommand) {
        let sender = self
            .sender
            .lock()
            .unwrap_or_else(|error| error.into_inner());
        if let Err(error) = sender.send(command) {
            log::error!("Discord: failed to send command to worker: {error}");
        }
    }
}

struct DiscordWorker {
    client: Option<discord_rich_presence::DiscordIpcClient>,
    metadata: Option<TrackMetadata>,
    enabled: bool,
    retry_after: Option<Instant>,
    connection_failure_logged: bool,
}

impl Default for DiscordWorker {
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

fn discord_worker(receiver: mpsc::Receiver<DiscordCommand>) {
    let mut worker = DiscordWorker::default();

    while let Ok(command) = receiver.recv() {
        match command {
            DiscordCommand::SetEnabled(enabled) => worker.set_enabled(enabled),
            DiscordCommand::UpdateMetadata {
                id,
                title,
                subtitle,
            } => worker.update_metadata(TrackMetadata {
                id,
                title,
                subtitle,
            }),
        }
    }
}

enum ConnectOutcome {
    Connected(discord_rich_presence::DiscordIpcClient),
    Failed(String),
    TimedOut,
}

fn connect_with_timeout(metadata: &TrackMetadata) -> ConnectOutcome {
    let (sender, receiver) = mpsc::channel();
    let metadata = metadata.clone();

    let spawn_result = std::thread::Builder::new()
        .name("discord-ipc-connect".into())
        .spawn(move || {
            let result = start_discord()
                .and_then(|mut client| {
                    update_activity(
                        &mut client,
                        &metadata.id,
                        &metadata.title,
                        &metadata.subtitle,
                    )?;
                    Ok(client)
                })
                .map_err(|error| error.to_string());
            let _ = sender.send(result);
        });

    if let Err(error) = spawn_result {
        return ConnectOutcome::Failed(error.to_string());
    }

    match receiver.recv_timeout(CONNECT_TIMEOUT) {
        Ok(Ok(client)) => ConnectOutcome::Connected(client),
        Ok(Err(error)) => ConnectOutcome::Failed(error),
        Err(mpsc::RecvTimeoutError::Timeout) => ConnectOutcome::TimedOut,
        Err(mpsc::RecvTimeoutError::Disconnected) => {
            ConnectOutcome::Failed("connection worker exited unexpectedly".into())
        }
    }
}

impl DiscordWorker {
    fn set_enabled(&mut self, enabled: bool) {
        if self.enabled == enabled {
            return;
        }

        self.enabled = enabled;

        if !enabled {
            self.clear_client();
            return;
        }

        self.retry_after = None;
        self.connection_failure_logged = false;

        if let Some(metadata) = self.metadata.clone() {
            self.apply_metadata(&metadata);
        }
    }

    fn update_metadata(&mut self, metadata: TrackMetadata) {
        self.metadata = Some(metadata.clone());

        if !self.enabled {
            return;
        }

        self.apply_metadata(&metadata);
    }

    fn clear_client(&mut self) {
        if let Some(mut client) = self.client.take() {
            if let Err(error) = clear_activity(&mut client) {
                log::debug!("Discord: failed to clear activity: {error}");
            }
        }
    }

    fn apply_metadata(&mut self, metadata: &TrackMetadata) {
        if !self.enabled {
            return;
        }

        if let Some(client) = self.client.as_mut() {
            match update_activity(client, &metadata.id, &metadata.title, &metadata.subtitle) {
                Ok(()) => return,
                Err(error) => {
                    log::debug!("Discord: activity update failed: {error}");
                    self.client = None;
                }
            }
        }

        let now = Instant::now();
        if self
            .retry_after
            .is_some_and(|retry_after| now < retry_after)
        {
            return;
        }

        match connect_with_timeout(metadata) {
            ConnectOutcome::Connected(client) => {
                log::info!("Discord: connected and activity updated");
                self.client = Some(client);
                self.retry_after = None;
                self.connection_failure_logged = false;
            }
            ConnectOutcome::Failed(error) => {
                self.retry_after = Some(now + RECONNECT_COOLDOWN);
                if self.connection_failure_logged {
                    log::debug!("Discord: connection failed: {error}");
                } else {
                    log::warn!("Discord: connection failed: {error}");
                    self.connection_failure_logged = true;
                }
            }
            ConnectOutcome::TimedOut => {
                self.retry_after = Some(now + RECONNECT_COOLDOWN);
                if self.connection_failure_logged {
                    log::debug!("Discord: connection timed out");
                } else {
                    log::warn!("Discord: connection timed out");
                    self.connection_failure_logged = true;
                }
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
