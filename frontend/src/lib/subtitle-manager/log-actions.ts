import type { MessageKey, TranslateFn } from "@/lib/i18n";

const LOG_ACTION_MESSAGE_KEYS: Record<string, MessageKey> = {
  upload: "logs.action.upload",
  download: "logs.action.download",
  replace: "logs.action.replace",
  download_replace: "logs.action.downloadReplace",
  convert: "logs.action.convert",
  offset: "logs.action.offset",
  delete: "logs.action.delete",
  normalize: "logs.action.normalize",
  scan: "logs.action.scan",
  rollback: "logs.action.rollback",
  clear_logs: "logs.action.clearLogs",
  cleanup_backups: "logs.action.cleanupBackups",
  permission_check: "logs.action.permissionCheck",
  jellyfin_notify: "logs.action.jellyfinNotify",
  sonarr_search: "logs.action.sonarrSearch",
  config_mcp: "logs.action.configMcp",
  config_scan: "logs.action.configScan",
  config_subhd: "logs.action.configSubhd",
  config_assrt: "logs.action.configAssrt",
  config_assrt_test: "logs.action.configAssrtTest",
  config_sonarr: "logs.action.configSonarr",
  config_sonarr_test: "logs.action.configSonarrTest",
  config_jellyfin: "logs.action.configJellyfin",
  config_jellyfin_test: "logs.action.configJellyfinTest",
  config_subtitle_conversion: "logs.action.configSubtitleConversion"
};

export function logActionMessageKey(action: string): MessageKey | undefined {
  return LOG_ACTION_MESSAGE_KEYS[action.trim()];
}

/** Returns a localized label for a log action key, falling back to the raw key when unknown. */
export function formatLogAction(action: string, t: TranslateFn): string {
  const normalized = action.trim();
  const key = LOG_ACTION_MESSAGE_KEYS[normalized];
  return key ? t(key) : normalized || action;
}
