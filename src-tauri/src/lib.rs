mod discord;
mod settings;

use discord::{clear_activity, start_discord, update_activity};
use settings::SettingsState;
use std::sync::Mutex;
use std::time::{Duration, Instant};
use tauri::Manager;

const RECONNECT_COOLDOWN: Duration = Duration::from_secs(10);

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
    tauri::Builder::default()
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_upload::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_os::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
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

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            update_metadata,
            settings::update_settings
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
