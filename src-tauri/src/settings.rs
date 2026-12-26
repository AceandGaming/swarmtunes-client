use serde::{Deserialize, Serialize};
use std::sync::RwLock;
use tauri::State;

/// Settings that Rust code cares about.
///
/// The frontend syncs its full settings object through [`update_settings`].
/// Fields not present in the incoming JSON are filled from [`Settings::default`],
/// and unknown fields are ignored.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct Settings {
    pub close_to_tray: bool,
    pub discord_ipc: bool,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            close_to_tray: true,
            discord_ipc: true,
        }
    }
}

pub struct SettingsState(RwLock<Settings>);

impl Default for SettingsState {
    fn default() -> Self {
        Self(RwLock::new(Settings::default()))
    }
}

#[allow(dead_code)] // Getters are used once Rust-side features consume these settings.
impl SettingsState {
    pub fn get(&self) -> Settings {
        self.0
            .read()
            .unwrap_or_else(|error| error.into_inner())
            .clone()
    }

    pub fn set(&self, settings: Settings) {
        *self.0.write().unwrap_or_else(|error| error.into_inner()) = settings;
    }

    pub fn close_to_tray(&self) -> bool {
        self.get().close_to_tray
    }

    pub fn discord_ipc(&self) -> bool {
        self.get().discord_ipc
    }
}

#[tauri::command]
pub fn update_settings(
    settings: Settings,
    state: State<'_, SettingsState>,
    discord: State<'_, crate::DiscordState>,
) {
    let discord_ipc = settings.discord_ipc;
    state.set(settings);
    discord.set_enabled(discord_ipc);
}
