<script lang="ts">
  import { QrCode, RotateCcw } from "@lucide/svelte";

  import { useI18n } from "@/lib/i18n";
  import type { SubHDConfig } from "@/lib/types";
  import { requestPayload } from "@/lib/subtitle-manager/api-client";
  import { Button } from "@/components/ui/button";
  import { Input } from "@/components/ui/input";
  import { Switch } from "@/components/ui/switch";

  import SpinnerIcon from "../spinner-icon.svelte";
  import { SaveSettingsButton, SettingsLabel } from "./settings-shared.ts";
  import { useSettingsForm } from "./use-settings-form.svelte.ts";

  interface SubHDWechatCode {
    code: string;
    expiresInSeconds: number;
    account: string;
    qrUrl?: string;
  }

  const i18n = useI18n();
  const form = useSettingsForm();
  let config = $state<SubHDConfig | null>(null);
  let draftEnabled = $state(true);
  let draftBaseUrl = $state("");
  let draftProxy = $state("");
  let wechatCode = $state<SubHDWechatCode | null>(null);
  let wechatVerified = $state(false);
  let wechatBusy = $state(false);
  let wechatExpired = $state(false);
  let wechatError = $state("");
  let wechatQrError = $state(false);

  function applyConfig(next: SubHDConfig) {
    config = next;
    draftEnabled = Boolean(next.enabled);
    draftBaseUrl = next.baseUrl || next.defaultBaseUrl || "";
    draftProxy = next.proxy || "";
  }

  $effect(() => {
    let cancelled = false;
    void form.load(async () => {
      const next = await requestPayload<SubHDConfig>("/api/config/subhd");
      if (cancelled) {
        return;
      }
      applyConfig(next);
    }, "subhd.settingsLoadFailed", () => cancelled);
    return () => {
      cancelled = true;
    };
  });

  $effect(() => {
    let cancelled = false;
    void requestPayload<{ verified: boolean }>("/api/subtitles/providers/subhd/wechat/status")
      .then((status) => {
        if (!cancelled) {
          wechatVerified = Boolean(status.verified);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  });

  $effect(() => {
    const currentCode = wechatCode;
    if (!currentCode) {
      return;
    }
    let cancelled = false;
    const maxPolls = Math.max(1, Math.ceil((currentCode.expiresInSeconds || 300) / 3));
    let polls = 0;
    const timer = window.setInterval(() => {
      polls += 1;
      if (polls > maxPolls) {
        window.clearInterval(timer);
        if (!cancelled) {
          wechatCode = null;
          wechatExpired = true;
        }
        return;
      }
      void requestPayload<{ verified: boolean }>("/api/subtitles/providers/subhd/wechat/status")
        .then((status) => {
          if (cancelled) {
            return;
          }
          if (status.verified) {
            window.clearInterval(timer);
            wechatVerified = true;
            wechatCode = null;
            wechatExpired = false;
            wechatError = "";
          }
        })
        .catch(() => {});
    }, 3000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  });

  async function startWechatVerification() {
    wechatBusy = true;
    wechatError = "";
    wechatExpired = false;
    wechatQrError = false;
    try {
      const result = await requestPayload<SubHDWechatCode>("/api/subtitles/providers/subhd/wechat/code", {
        method: "POST"
      });
      wechatCode = result;
      wechatVerified = false;
    } catch (err) {
      wechatError = err instanceof Error ? err.message : String(err);
    } finally {
      wechatBusy = false;
    }
  }

  const parse = $derived(config?.parse);
  const parseWarningCount = $derived((parse?.layoutWarnings || 0) + (parse?.cardWarnings || 0));
</script>

<div class="surface-panel space-y-4 p-3 sm:p-4">
  <div class="space-y-4">
    <div class="flex items-center justify-between gap-3">
      <SettingsLabel>{i18n.t("subhd.enabled")}</SettingsLabel>
      <Switch
        checked={draftEnabled}
        onCheckedChange={(checked) => (draftEnabled = checked)}
        disabled={form.loading || form.saving}
        aria-label={i18n.t("subhd.enabled")}
        title={draftEnabled ? i18n.t("subhd.enabledOn") : i18n.t("subhd.enabledOff")}
      />
    </div>

    <div class="space-y-2">
      <SettingsLabel>{i18n.t("subhd.baseUrl")}</SettingsLabel>
      <div class="flex items-center gap-2">
        <Input
          size="sm"
          aria-label={i18n.t("subhd.baseUrl")}
          value={draftBaseUrl}
          placeholder={i18n.t("subhd.baseUrlPlaceholder")}
          disabled={form.loading || form.saving || !draftEnabled}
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
          disabled={form.loading || form.saving || !draftEnabled || !config?.defaultBaseUrl}
          onclick={() => {
            draftBaseUrl = config?.defaultBaseUrl || "";
            form.setError("");
          }}
          aria-label={i18n.t("subhd.restoreDefaultBaseUrl")}
          title={i18n.t("subhd.restoreDefaultBaseUrl")}
        >
          <RotateCcw class="h-4 w-4" />
        </Button>
      </div>
    </div>
  </div>

  <div class="space-y-2">
    <SettingsLabel help={i18n.t("subhd.proxyHint")}>{i18n.t("subhd.proxy")}</SettingsLabel>
    <Input
      size="sm"
      aria-label={i18n.t("subhd.proxy")}
      value={draftProxy}
      placeholder={i18n.t("subhd.proxyPlaceholder")}
      disabled={form.loading || form.saving || !draftEnabled}
      oninput={(event) => {
        draftProxy = event.currentTarget.value;
        form.setError("");
      }}
    />
  </div>

  <div class="space-y-2 rounded-lg border border-border/70 p-3">
    <SettingsLabel help={i18n.t("subhd.wechatHint")}>{i18n.t("subhd.wechatTitle")}</SettingsLabel>
    {#if wechatVerified}
      <p role="status" class="text-xs text-muted-foreground">
        {i18n.t("subhd.wechatVerified")}
      </p>
    {:else}
      {#if wechatCode}
        <div class="space-y-2 text-xs">
          <p>{i18n.t("subhd.wechatAccount", { account: wechatCode.account })}</p>
          <div class="flex flex-wrap items-center gap-3">
            {#if wechatCode.qrUrl && !wechatQrError}
              <img
                src={wechatCode.qrUrl}
                alt={i18n.t("subhd.wechatQrAlt", { account: wechatCode.account })}
                class="h-32 w-32 rounded-md border border-border/70 bg-white object-contain p-1"
                referrerpolicy="no-referrer"
                onerror={() => (wechatQrError = true)}
              />
            {/if}
            <div class="space-y-1">
              <p class="font-mono text-2xl font-semibold tracking-[0.25em] text-foreground">
                {wechatCode.code}
              </p>
              <p class="text-muted-foreground">{i18n.t("subhd.wechatSendHint")}</p>
              <p class="text-muted-foreground">{i18n.t("subhd.wechatWaiting")}</p>
            </div>
          </div>
        </div>
      {:else}
        <p class="text-xs text-muted-foreground">{i18n.t("subhd.wechatHint")}</p>
      {/if}
      {#if wechatExpired}
        <p role="status" class="text-xs text-destructive-muted">
          {i18n.t("subhd.wechatExpired")}
        </p>
      {/if}
      {#if wechatError}
        <p role="alert" class="break-words text-xs text-destructive-muted">
          {i18n.t("subhd.wechatFailed")}: {wechatError}
        </p>
      {/if}
      {#if !draftEnabled}
        <p class="text-xs text-muted-foreground">{i18n.t("subhd.wechatDisabled")}</p>
      {/if}
      <Button
        type="button"
        variant="outline"
        size="sm"
        class="min-w-0"
        disabled={form.loading || form.saving || wechatBusy || !draftEnabled}
        onclick={() => void startWechatVerification()}
      >
        {#if wechatBusy}
          <SpinnerIcon class="h-4 w-4" />
        {:else}
          <QrCode class="h-4 w-4" />
        {/if}
        {wechatCode ? i18n.t("subhd.wechatRestart") : i18n.t("subhd.wechatStart")}
      </Button>
    {/if}
  </div>

  {#if parse}
    <div class="space-y-1 text-xs text-muted-foreground">
      <SettingsLabel help={i18n.t("subhd.parseHint")}>{i18n.t("subhd.parseStats")}</SettingsLabel>
      <p>
        {i18n.t("subhd.parseCounts", {
          searches: parse.searches,
          ok: parse.parseOk,
          empty: parse.emptyResults
        })}
      </p>
      {#if parseWarningCount > 0}
        <p role="status" class="text-destructive-muted">
          {i18n.t("subhd.parseWarnings", {
            layout: parse.layoutWarnings,
            cards: parse.cardWarnings,
            last: parse.lastWarning || "—"
          })}
        </p>
      {:else}
        <p>{i18n.t("subhd.parseHealthy")}</p>
      {/if}
    </div>
  {/if}

  {#if form.loading}
    <div class="flex items-center gap-2 text-sm text-muted-foreground">
      <SpinnerIcon class="h-4 w-4" />
    </div>
  {/if}
  {#if form.error}
    <p role="alert" class="break-words text-sm text-destructive-muted">{form.error}</p>
  {/if}

  <div class="flex justify-end">
    <SaveSettingsButton
      saving={form.saving}
      disabled={form.loading || form.saving}
      label={i18n.t("subhd.saveSettings")}
      savingLabel={i18n.t("common.saving")}
      onClick={() => void form.save(async () => {
        const next = await requestPayload<SubHDConfig>("/api/config/subhd", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            enabled: draftEnabled,
            baseUrl: draftBaseUrl.trim(),
            proxy: draftProxy.trim()
          })
        });
        applyConfig(next);
      }, "subhd.settingsSaveFailed", "subhd.settingsSavedTitle")}
    />
  </div>
</div>
