<script lang="ts">
  import { setJellyfinEnabledCache } from "@/hooks/use-jellyfin-enabled";
  import { useI18n } from "@/lib/i18n";
  import type { ConnectionTestResult, JellyfinConfig } from "@/lib/types";
  import { requestPayload } from "@/lib/subtitle-manager/api-client";
  import { Input } from "@/components/ui/input";
  import { Switch } from "@/components/ui/switch";

  import SpinnerIcon from "../spinner-icon.svelte";
  import { SaveSettingsButton, SettingsLabel, TestConnectionButton } from "./settings-shared.ts";
  import { useSettingsForm } from "./use-settings-form.svelte.ts";

  const i18n = useI18n();
  const form = useSettingsForm();
  let draftEnabled = $state(false);
  let draftUrl = $state("");
  let draftApiKey = $state("");
  let apiKeySet = $state(false);
  let draftPathMap = $state("");

  $effect(() => {
    let cancelled = false;
    void form.load(async () => {
      const next = await requestPayload<JellyfinConfig>("/api/config/jellyfin");
      if (cancelled) {
        return;
      }
      draftEnabled = Boolean(next.enabled);
      draftUrl = next.url || "";
      draftApiKey = "";
      apiKeySet = Boolean(next.apiKeySet);
      draftPathMap = next.pathMap || "";
    }, "jellyfin.settingsLoadFailed", () => cancelled);
    return () => {
      cancelled = true;
    };
  });

  const canTest = $derived(Boolean(draftUrl.trim() && (draftApiKey.trim() || apiKeySet)));
</script>

<div class="surface-panel space-y-4 p-3 sm:p-4">
  <div class="space-y-4">
    <div class="flex items-center justify-between gap-3">
      <SettingsLabel>{i18n.t("jellyfin.enabled")}</SettingsLabel>
      <Switch
        checked={draftEnabled}
        onCheckedChange={(checked) => (draftEnabled = checked)}
        disabled={form.busy}
        aria-label={i18n.t("jellyfin.enabled")}
        title={draftEnabled ? i18n.t("jellyfin.enabledOn") : i18n.t("jellyfin.enabledOff")}
      />
    </div>

    <div class="space-y-2">
      <SettingsLabel>{i18n.t("jellyfin.url")}</SettingsLabel>
      <Input
        size="sm"
        aria-label={i18n.t("jellyfin.url")}
        value={draftUrl}
        placeholder={i18n.t("jellyfin.urlPlaceholder")}
        disabled={form.busy || !draftEnabled}
        oninput={(event) => {
          draftUrl = event.currentTarget.value;
          form.setError("");
        }}
      />
    </div>
  </div>

  <div class="space-y-2">
    <SettingsLabel help={i18n.t("jellyfin.apiKeyHint")}>{i18n.t("jellyfin.apiKey")}</SettingsLabel>
    <Input
      size="sm"
      type="password"
      autocomplete="off"
      aria-label={i18n.t("jellyfin.apiKey")}
      value={draftApiKey}
      placeholder={apiKeySet ? i18n.t("jellyfin.apiKeyConfiguredPlaceholder") : i18n.t("jellyfin.apiKeyPlaceholder")}
      disabled={form.busy || !draftEnabled}
      oninput={(event) => {
        draftApiKey = event.currentTarget.value;
        form.setError("");
      }}
    />
  </div>

  <div class="space-y-2">
    <SettingsLabel help={i18n.t("jellyfin.pathMapHint")}>{i18n.t("jellyfin.pathMap")}</SettingsLabel>
    <Input
      size="sm"
      aria-label={i18n.t("jellyfin.pathMap")}
      value={draftPathMap}
      placeholder={i18n.t("jellyfin.pathMapPlaceholder")}
      disabled={form.busy || !draftEnabled}
      oninput={(event) => {
        draftPathMap = event.currentTarget.value;
        form.setError("");
      }}
    />
  </div>

  {#if form.loading}
    <div class="flex items-center gap-2 text-sm text-muted-foreground">
      <SpinnerIcon class="h-4 w-4" />
    </div>
  {/if}
  {#if form.error}
    <p role="alert" class="break-words text-sm text-destructive-muted">{form.error}</p>
  {/if}

  <div class="flex flex-wrap justify-end gap-2">
    <TestConnectionButton
      testing={form.testing}
      disabled={form.busy || !canTest}
      label={i18n.t("jellyfin.testConnection")}
      testingLabel={i18n.t("jellyfin.testingConnection")}
      onClick={() => void form.test(async () => requestPayload<ConnectionTestResult>("/api/config/jellyfin/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enabled: true,
          url: draftUrl.trim(),
          apiKey: draftApiKey.trim(),
          pathMap: draftPathMap.trim()
        })
      }), "jellyfin.testConnectionFailed", "jellyfin.testConnectionOk")}
    />
    <SaveSettingsButton
      saving={form.saving}
      disabled={form.busy}
      label={i18n.t("jellyfin.saveSettings")}
      savingLabel={i18n.t("common.saving")}
      onClick={() => void form.save(async () => {
        const next = await requestPayload<JellyfinConfig>("/api/config/jellyfin", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            enabled: draftEnabled,
            url: draftUrl.trim(),
            apiKey: draftApiKey.trim(),
            pathMap: draftPathMap.trim()
          })
        });
        draftEnabled = Boolean(next.enabled);
        draftUrl = next.url || "";
        draftApiKey = "";
        apiKeySet = Boolean(next.apiKeySet);
        draftPathMap = next.pathMap || "";
        setJellyfinEnabledCache(Boolean(next.enabled));
      }, "jellyfin.settingsSaveFailed", "jellyfin.settingsSavedTitle")}
    />
  </div>
</div>
