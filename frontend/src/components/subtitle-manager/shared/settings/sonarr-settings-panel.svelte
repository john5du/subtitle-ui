<script lang="ts">
  import { useI18n } from "@/lib/i18n";
  import type { ConnectionTestResult, SonarrConfig } from "@/lib/types";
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

  $effect(() => {
    let cancelled = false;
    void form.load(async () => {
      const next = await requestPayload<SonarrConfig>("/api/config/sonarr");
      if (cancelled) {
        return;
      }
      draftEnabled = Boolean(next.enabled);
      draftUrl = next.url || "";
      draftApiKey = "";
      apiKeySet = Boolean(next.apiKeySet);
    }, "sonarr.settingsLoadFailed", () => cancelled);
    return () => {
      cancelled = true;
    };
  });

  const canTest = $derived(Boolean(draftUrl.trim() && (draftApiKey.trim() || apiKeySet)));
</script>

<div class="surface-panel space-y-4 p-3 sm:p-4">
  <div class="space-y-4">
    <div class="flex items-center justify-between gap-3">
      <SettingsLabel>{i18n.t("sonarr.enabled")}</SettingsLabel>
      <Switch
        checked={draftEnabled}
        onCheckedChange={(checked) => (draftEnabled = checked)}
        disabled={form.busy}
        aria-label={i18n.t("sonarr.enabled")}
        title={draftEnabled ? i18n.t("sonarr.enabledOn") : i18n.t("sonarr.enabledOff")}
      />
    </div>

    <div class="space-y-2">
      <SettingsLabel>{i18n.t("sonarr.url")}</SettingsLabel>
      <Input
        size="sm"
        aria-label={i18n.t("sonarr.url")}
        value={draftUrl}
        placeholder={i18n.t("sonarr.urlPlaceholder")}
        disabled={form.busy || !draftEnabled}
        oninput={(event) => {
          draftUrl = event.currentTarget.value;
          form.setError("");
        }}
      />
    </div>
  </div>

  <div class="space-y-2">
    <SettingsLabel help={i18n.t("sonarr.apiKeyHint")}>{i18n.t("sonarr.apiKey")}</SettingsLabel>
    <Input
      size="sm"
      type="password"
      autocomplete="off"
      aria-label={i18n.t("sonarr.apiKey")}
      value={draftApiKey}
      placeholder={apiKeySet ? i18n.t("sonarr.apiKeyConfiguredPlaceholder") : i18n.t("sonarr.apiKeyPlaceholder")}
      disabled={form.busy || !draftEnabled}
      oninput={(event) => {
        draftApiKey = event.currentTarget.value;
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
      label={i18n.t("sonarr.testConnection")}
      testingLabel={i18n.t("sonarr.testingConnection")}
      onClick={() => void form.test(async () => requestPayload<ConnectionTestResult>("/api/config/sonarr/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enabled: true,
          url: draftUrl.trim(),
          apiKey: draftApiKey.trim()
        })
      }), "sonarr.testConnectionFailed", "sonarr.testConnectionOk")}
    />
    <SaveSettingsButton
      saving={form.saving}
      disabled={form.busy}
      label={i18n.t("sonarr.saveSettings")}
      savingLabel={i18n.t("common.saving")}
      onClick={() => void form.save(async () => {
        const next = await requestPayload<SonarrConfig>("/api/config/sonarr", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            enabled: draftEnabled,
            url: draftUrl.trim(),
            apiKey: draftApiKey.trim()
          })
        });
        draftEnabled = Boolean(next.enabled);
        draftUrl = next.url || "";
        draftApiKey = "";
        apiKeySet = Boolean(next.apiKeySet);
      }, "sonarr.settingsSaveFailed", "sonarr.settingsSavedTitle")}
    />
  </div>
</div>
