<script lang="ts">
  import { useI18n } from "@/lib/i18n";
  import { emitToast } from "@/lib/toast";
  import type { ScanConfig } from "@/lib/types";
  import { requestPayload } from "@/lib/subtitle-manager/api-client";
  import { settingsSelectClassName } from "@/components/ui/control-sizes";
  import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
  import { Switch } from "@/components/ui/switch";

  import SpinnerIcon from "../spinner-icon.svelte";
  import { SaveSettingsButton, SettingsLabel } from "./settings-shared.ts";

  const SCAN_INTERVAL_PRESETS = ["15m", "30m", "1h", "3h", "6h", "12h", "24h"];

  function intervalOptions(current: string): string[] {
    const value = current.trim();
    if (value && !SCAN_INTERVAL_PRESETS.includes(value)) {
      return [value, ...SCAN_INTERVAL_PRESETS];
    }
    return [...SCAN_INTERVAL_PRESETS];
  }

  const i18n = useI18n();
  let loading = $state(true);
  let saving = $state(false);
  let draftEnabled = $state(true);
  let draftInterval = $state("1h");
  let error = $state("");

  $effect(() => {
    let cancelled = false;

    async function loadConfig() {
      loading = true;
      error = "";
      try {
        const next = await requestPayload<ScanConfig>("/api/config/scan");
        if (cancelled) {
          return;
        }
        draftEnabled = Boolean(next.enabled);
        draftInterval = next.interval || "1h";
      } catch (loadError) {
        if (cancelled) {
          return;
        }
        const message = loadError instanceof Error ? loadError.message : String(loadError);
        error = message;
        emitToast({
          level: "error",
          message: i18n.t("scan.settingsLoadFailed"),
          detail: message
        });
      } finally {
        if (!cancelled) {
          loading = false;
        }
      }
    }

    void loadConfig();
    return () => {
      cancelled = true;
    };
  });

  async function saveConfig() {
    saving = true;
    error = "";
    try {
      const next = await requestPayload<ScanConfig>("/api/config/scan", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: draftEnabled, interval: draftInterval })
      });
      draftEnabled = Boolean(next.enabled);
      draftInterval = next.interval || "1h";
      emitToast({
        level: "success",
        message: i18n.t("scan.settingsSavedTitle")
      });
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : String(saveError);
      error = message;
      emitToast({
        level: "error",
        message: i18n.t("scan.settingsSaveFailed"),
        detail: message
      });
    } finally {
      saving = false;
    }
  }

  const options = $derived(intervalOptions(draftInterval));
  const items = $derived(options.map((interval) => ({ value: interval, label: interval })));
</script>

<div class="surface-panel space-y-4 p-3 sm:p-4">
  <div class="flex items-center justify-between gap-3">
    <SettingsLabel>{i18n.t("scan.enabled")}</SettingsLabel>
    <Switch
      checked={draftEnabled}
      onCheckedChange={(checked) => (draftEnabled = checked)}
      disabled={loading || saving}
      aria-label={i18n.t("scan.enabled")}
      title={draftEnabled ? i18n.t("scan.enabledOn") : i18n.t("scan.enabledOff")}
    />
  </div>

  <div class="flex min-h-9 items-center justify-between gap-3">
    <SettingsLabel class="min-w-0 shrink" help={i18n.t("scan.intervalHelp")}>
      {i18n.t("scan.interval")}
    </SettingsLabel>
    <div class="shrink-0">
      <Select
        value={draftInterval}
        onValueChange={(value) => (draftInterval = value)}
        disabled={loading || saving}
        {items}
      >
        <SelectTrigger size="sm" class={settingsSelectClassName} aria-label={i18n.t("scan.interval")}>
          <span>{draftInterval}</span>
        </SelectTrigger>
        <SelectContent>
          {#each options as interval (interval)}
            <SelectItem value={interval} label={interval}>{interval}</SelectItem>
          {/each}
        </SelectContent>
      </Select>
    </div>
  </div>

  {#if loading}
    <div class="flex items-center gap-2 text-sm text-muted-foreground">
      <SpinnerIcon class="h-4 w-4" />
    </div>
  {/if}
  {#if error}
    <p role="alert" class="break-words text-sm text-destructive-muted">{error}</p>
  {/if}

  <div class="flex justify-end">
    <SaveSettingsButton
      saving={saving}
      disabled={loading || saving}
      label={i18n.t("scan.saveSettings")}
      savingLabel={i18n.t("common.saving")}
      onClick={() => void saveConfig()}
    />
  </div>
</div>
