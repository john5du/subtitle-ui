<script lang="ts">
  import { RotateCcw } from "@lucide/svelte";

  import { useI18n } from "@/lib/i18n";
  import type { AssrtConfig, ConnectionTestResult } from "@/lib/types";
  import { requestPayload } from "@/lib/subtitle-manager/api-client";
  import { Button } from "@/components/ui/button";
  import { Input } from "@/components/ui/input";
  import { Switch } from "@/components/ui/switch";

  import SpinnerIcon from "../spinner-icon.svelte";
  import { SaveSettingsButton, SettingsLabel, TestConnectionButton } from "./settings-shared.ts";
  import { useSettingsForm } from "./use-settings-form.svelte.ts";

  const i18n = useI18n();
  const form = useSettingsForm();
  let config = $state<AssrtConfig | null>(null);
  let draftEnabled = $state(false);
  let draftToken = $state("");
  let draftBaseUrl = $state("");
  let draftProxy = $state("");
  let tokenSet = $state(false);

  function applyConfig(next: AssrtConfig) {
    config = next;
    draftEnabled = Boolean(next.enabled);
    draftToken = "";
    draftBaseUrl = next.baseUrl || next.defaultBaseUrl || "";
    draftProxy = next.proxy || "";
    tokenSet = Boolean(next.tokenSet);
  }

  $effect(() => {
    let cancelled = false;
    void form.load(async () => {
      const next = await requestPayload<AssrtConfig>("/api/config/assrt");
      if (cancelled) {
        return;
      }
      applyConfig(next);
    }, "assrt.settingsLoadFailed", () => cancelled);
    return () => {
      cancelled = true;
    };
  });

  const canTest = $derived(Boolean(draftBaseUrl.trim() && (draftToken.trim() || tokenSet)));
</script>

<div class="surface-panel space-y-4 p-3 sm:p-4">
  <div class="space-y-4">
    <div class="flex items-center justify-between gap-3">
      <SettingsLabel>{i18n.t("assrt.enabled")}</SettingsLabel>
      <Switch
        checked={draftEnabled}
        onCheckedChange={(checked) => (draftEnabled = checked)}
        disabled={form.busy}
        aria-label={i18n.t("assrt.enabled")}
        title={draftEnabled ? i18n.t("assrt.enabledOn") : i18n.t("assrt.enabledOff")}
      />
    </div>

    <div class="space-y-2">
      <SettingsLabel help={i18n.t("assrt.tokenHint")}>{i18n.t("assrt.token")}</SettingsLabel>
      <Input
        size="sm"
        type="password"
        autocomplete="off"
        aria-label={i18n.t("assrt.token")}
        value={draftToken}
        placeholder={tokenSet ? i18n.t("assrt.tokenConfiguredPlaceholder") : i18n.t("assrt.tokenPlaceholder")}
        disabled={form.busy || !draftEnabled}
        oninput={(event) => {
          draftToken = event.currentTarget.value;
          form.setError("");
        }}
      />
    </div>

    <div class="space-y-2">
      <SettingsLabel help={i18n.t("assrt.baseUrlHint")}>{i18n.t("assrt.baseUrl")}</SettingsLabel>
      <div class="flex items-center gap-2">
        <Input
          size="sm"
          aria-label={i18n.t("assrt.baseUrl")}
          value={draftBaseUrl}
          placeholder={i18n.t("assrt.baseUrlPlaceholder")}
          disabled={form.busy || !draftEnabled}
          class="min-w-0 flex-1"
          oninput={(event) => {
            draftBaseUrl = event.currentTarget.value;
            form.setError("");
          }}
        />
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          disabled={form.busy || !draftEnabled || !config?.defaultBaseUrl}
          onclick={() => {
            draftBaseUrl = config?.defaultBaseUrl || "";
            form.setError("");
          }}
          aria-label={i18n.t("assrt.restoreDefaultBaseUrl")}
          title={i18n.t("assrt.restoreDefaultBaseUrl")}
        >
          <RotateCcw class="h-4 w-4" />
        </Button>
      </div>
    </div>
  </div>

  <div class="space-y-2">
    <SettingsLabel help={i18n.t("assrt.proxyHint")}>{i18n.t("assrt.proxy")}</SettingsLabel>
    <Input
      size="sm"
      aria-label={i18n.t("assrt.proxy")}
      value={draftProxy}
      placeholder={i18n.t("assrt.proxyPlaceholder")}
      disabled={form.busy || !draftEnabled}
      oninput={(event) => {
        draftProxy = event.currentTarget.value;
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
      label={i18n.t("assrt.testConnection")}
      testingLabel={i18n.t("assrt.testingConnection")}
      onClick={() => void form.test(async () => requestPayload<ConnectionTestResult>("/api/config/assrt/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enabled: draftEnabled,
          token: draftToken.trim(),
          baseUrl: draftBaseUrl.trim(),
          proxy: draftProxy.trim()
        })
      }), "assrt.testConnectionFailed", "assrt.testConnectionOk")}
    />
    <SaveSettingsButton
      saving={form.saving}
      disabled={form.busy}
      label={i18n.t("assrt.saveSettings")}
      savingLabel={i18n.t("common.saving")}
      onClick={() => void form.save(async () => {
        const next = await requestPayload<AssrtConfig>("/api/config/assrt", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            enabled: draftEnabled,
            token: draftToken.trim(),
            baseUrl: draftBaseUrl.trim(),
            proxy: draftProxy.trim()
          })
        });
        applyConfig(next);
      }, "assrt.settingsSaveFailed", "assrt.settingsSavedTitle")}
    />
  </div>
</div>
