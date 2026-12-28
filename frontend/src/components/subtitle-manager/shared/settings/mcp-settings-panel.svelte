<script lang="ts">
  import { Check, Copy } from "@lucide/svelte";

  import { getAdminToken } from "@/lib/admin-token";
  import { copyToClipboard } from "@/lib/clipboard";
  import { useI18n } from "@/lib/i18n";
  import { buildMcpClientConfigJson, resolveMcpAbsoluteUrl } from "@/lib/mcp-client-config";
  import { emitToast } from "@/lib/toast";
  import type { MCPConfig } from "@/lib/types";
  import { requestPayload } from "@/lib/subtitle-manager/api-client";
  import { Button } from "@/components/ui/button";
  import { Switch } from "@/components/ui/switch";

  import SpinnerIcon from "../spinner-icon.svelte";
  import { SaveSettingsButton, SettingsLabel } from "./settings-shared.ts";

  const i18n = useI18n();
  let loading = $state(true);
  let saving = $state(false);
  let config = $state<MCPConfig | null>(null);
  let draftEnabled = $state(false);
  let error = $state("");
  let copied = $state(false);
  let copiedResetTimer: ReturnType<typeof setTimeout> | null = null;

  const endpoint = $derived(config?.endpoint || "/mcp");
  const token = $derived(getAdminToken());
  const fullUrl = $derived(resolveMcpAbsoluteUrl(endpoint));
  const clientConfigPreview = $derived(buildMcpClientConfigJson(fullUrl, "<ADMIN_TOKEN>"));
  const enabledEffective = $derived(config?.enabled ?? false);

  $effect(() => {
    return () => {
      if (copiedResetTimer !== null) {
        clearTimeout(copiedResetTimer);
      }
    };
  });

  $effect(() => {
    let cancelled = false;

    async function loadConfig() {
      loading = true;
      error = "";
      try {
        const next = await requestPayload<MCPConfig>("/api/config/mcp");
        if (cancelled) {
          return;
        }
        config = next;
        draftEnabled = Boolean(next.enabled);
      } catch (loadError) {
        if (cancelled) {
          return;
        }
        const message = loadError instanceof Error ? loadError.message : String(loadError);
        error = message;
        emitToast({
          level: "error",
          message: i18n.t("mcp.settingsLoadFailed"),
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
      const next = await requestPayload<MCPConfig>("/api/config/mcp", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: draftEnabled })
      });
      config = next;
      draftEnabled = Boolean(next.enabled);
      emitToast({
        level: "success",
        message: i18n.t("mcp.settingsSavedTitle")
      });
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : String(saveError);
      error = message;
      emitToast({
        level: "error",
        message: i18n.t("mcp.settingsSaveFailed"),
        detail: message
      });
    } finally {
      saving = false;
    }
  }

  async function handleCopyConfig() {
    const ok = await copyToClipboard(token ? buildMcpClientConfigJson(fullUrl, token) : clientConfigPreview);
    if (!ok) {
      emitToast({ level: "error", message: i18n.t("mcp.copyFailed") });
      return;
    }
    copied = true;
    emitToast({ level: "success", message: i18n.t("mcp.copied") });
    if (copiedResetTimer !== null) {
      clearTimeout(copiedResetTimer);
    }
    copiedResetTimer = setTimeout(() => {
      copiedResetTimer = null;
      copied = false;
    }, 1500);
  }
</script>

<div class="surface-panel space-y-4 p-3 sm:p-4">
  <div class="flex items-center justify-between gap-3">
    <SettingsLabel>{i18n.t("mcp.enabled")}</SettingsLabel>
    <Switch
      checked={draftEnabled}
      onCheckedChange={(checked) => (draftEnabled = checked)}
      disabled={loading || saving}
      aria-label={i18n.t("mcp.enabled")}
      title={draftEnabled ? i18n.t("mcp.enabledOn") : i18n.t("mcp.enabledOff")}
    />
  </div>

  <div class="space-y-1">
    <div class="flex items-center justify-between gap-2">
      <SettingsLabel help={i18n.t("mcp.clientConfigHint")}>{i18n.t("mcp.clientConfig")}</SettingsLabel>
      <Button
        type="button"
        variant="outline"
        size="icon-sm"
        disabled={loading}
        onclick={() => void handleCopyConfig()}
        aria-label={i18n.t("mcp.copyConfig")}
        title={i18n.t("mcp.copyConfig")}
      >
        {#if copied}
          <Check class="h-4 w-4" />
        {:else}
          <Copy class="h-4 w-4" />
        {/if}
      </Button>
    </div>
    <pre class="max-h-64 overflow-auto rounded-lg border border-border bg-surface-subtle p-3 font-mono text-xs leading-5 whitespace-pre-wrap wrap-anywhere text-foreground">{clientConfigPreview}</pre>
    <p class="text-xs leading-relaxed text-muted-foreground">
      {token ? i18n.t("mcp.tokenHidden") : i18n.t("mcp.tokenMissing")}
    </p>
    {#if !loading && !enabledEffective}
      <p class="text-xs text-muted-foreground">{i18n.t("mcp.enableFirst")}</p>
    {/if}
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
      label={i18n.t("mcp.saveSettings")}
      savingLabel={i18n.t("common.saving")}
      onClick={() => void saveConfig()}
    />
  </div>
</div>
