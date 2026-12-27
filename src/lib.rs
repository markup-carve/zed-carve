use std::{env, fs};

use zed_extension_api::{self as zed, Result};

const SERVER_PATH: &str = "node_modules/@markup-carve/carve-lsp/dist/server.js";
const PACKAGE_NAME: &str = "@markup-carve/carve-lsp";

struct CarveExtension {
    did_find_server: bool,
}

impl CarveExtension {
    fn server_exists(&self) -> bool {
        fs::metadata(SERVER_PATH).is_ok_and(|stat| stat.is_file())
    }

    fn server_script_path(&mut self, language_server_id: &zed::LanguageServerId) -> Result<String> {
        let server_exists = self.server_exists();
        if self.did_find_server && server_exists {
            return Ok(SERVER_PATH.to_string());
        }

        zed::set_language_server_installation_status(
            language_server_id,
            &zed::LanguageServerInstallationStatus::CheckingForUpdate,
        );
        let update = self.update_server(language_server_id, server_exists);
        check_update_result(update, self.server_exists())?;

        self.did_find_server = true;
        Ok(SERVER_PATH.to_string())
    }

    fn update_server(
        &self,
        language_server_id: &zed::LanguageServerId,
        server_exists: bool,
    ) -> Result<()> {
        let version = zed::npm_package_latest_version(PACKAGE_NAME)?;

        if !server_exists
            || zed::npm_package_installed_version(PACKAGE_NAME)?.as_ref() != Some(&version)
        {
            zed::set_language_server_installation_status(
                language_server_id,
                &zed::LanguageServerInstallationStatus::Downloading,
            );
            zed::npm_install_package(PACKAGE_NAME, &version)?;
        }

        Ok(())
    }
}

/// A failed update check or installation is an error only without a server to run.
fn check_update_result(update: Result<()>, server_exists: bool) -> Result<()> {
    if server_exists {
        return Ok(());
    }
    update?;
    Err(format!(
        "installed package '{PACKAGE_NAME}' did not contain expected path '{SERVER_PATH}'",
    ))
}

impl zed::Extension for CarveExtension {
    fn new() -> Self {
        Self {
            did_find_server: false,
        }
    }

    fn language_server_command(
        &mut self,
        language_server_id: &zed::LanguageServerId,
        _worktree: &zed::Worktree,
    ) -> Result<zed::Command> {
        let server_path = self.server_script_path(language_server_id)?;
        Ok(zed::Command {
            command: zed::node_binary_path()?,
            args: vec![
                env::current_dir()
                    .unwrap()
                    .join(&server_path)
                    .to_string_lossy()
                    .to_string(),
                "--stdio".to_string(),
            ],
            env: Default::default(),
        })
    }
}

zed::register_extension!(CarveExtension);

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn failed_update_keeps_the_installed_server() {
        assert_eq!(
            check_update_result(Err("offline".to_string()), true),
            Ok(())
        );
    }

    #[test]
    fn failed_update_without_a_server_reports_the_cause() {
        assert_eq!(
            check_update_result(Err("offline".to_string()), false),
            Err("offline".to_string())
        );
    }

    #[test]
    fn package_without_the_server_file_is_an_error() {
        let error = check_update_result(Ok(()), false).unwrap_err();
        assert!(error.contains(SERVER_PATH));
    }
}
