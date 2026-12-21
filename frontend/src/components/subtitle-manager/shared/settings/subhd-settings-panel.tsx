"use client";

import { useEffect, useState } from "react";
import { QrCode, RotateCcw } from "lucide-react";

import { useI18n } from "@/lib/i18n";
import type { SubHDConfig } from "@/lib/types";
import { requestPayload } from "@/lib/subtitle-manager/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";

import { SpinnerIcon } from "../pending-state";
import { SaveSettingsButton, SettingsLabel } from "./settings-shared";
import { useSettingsForm } from "./use-settings-form";

interface SubHDWechatCode {
  code: string;
  expiresInSeconds: number;
  account: string;
  qrUrl?: string;
}

export function SubHDSettingsPanel() {
  const { t } = useI18n();
  const { load, save, loading, saving, error, setError } = useSettingsForm();
  const [config, setConfig] = useState<SubHDConfig | null>(null);
  const [draftEnabled, setDraftEnabled] = useState(true);
  const [draftBaseUrl, setDraftBaseUrl] = useState("");
  const [draftProxy, setDraftProxy] = useState("");
  const [wechatCode, setWechatCode] = useState<SubHDWechatCode | null>(null);
  const [wechatVerified, setWechatVerified] = useState(false);
  const [wechatBusy, setWechatBusy] = useState(false);
  const [wechatExpired, setWechatExpired] = useState(false);
  const [wechatError, setWechatError] = useState("");
  const [wechatQrError, setWechatQrError] = useState(false);

  function applyConfig(next: SubHDConfig) {
    setConfig(next);
    setDraftEnabled(Boolean(next.enabled));
    setDraftBaseUrl(next.baseUrl || next.defaultBaseUrl || "");
    setDraftProxy(next.proxy || "");
  }

  useEffect(() => {
    let cancelled = false;
    void load(async () => {
      const next = await requestPayload<SubHDConfig>("/api/config/subhd");
      if (cancelled) {
        return;
      }
      applyConfig(next);
    }, "subhd.settingsLoadFailed", () => cancelled);
    return () => {
      cancelled = true;
    };
  }, [load]);

  useEffect(() => {
    let cancelled = false;
    void requestPayload<{ verified: boolean }>("/api/subtitles/providers/subhd/wechat/status")
      .then((status) => {
        if (!cancelled) {
          setWechatVerified(Boolean(status.verified));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!wechatCode) {
      return;
    }
    let cancelled = false;
    const maxPolls = Math.max(1, Math.ceil((wechatCode.expiresInSeconds || 300) / 3));
    let polls = 0;
    const timer = window.setInterval(() => {
      polls += 1;
      if (polls > maxPolls) {
        window.clearInterval(timer);
        if (!cancelled) {
          setWechatCode(null);
          setWechatExpired(true);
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
            setWechatVerified(true);
            setWechatCode(null);
            setWechatExpired(false);
            setWechatError("");
          }
        })
        .catch(() => {});
    }, 3000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [wechatCode]);

  async function startWechatVerification() {
    setWechatBusy(true);
    setWechatError("");
    setWechatExpired(false);
    setWechatQrError(false);
    try {
      const result = await requestPayload<SubHDWechatCode>("/api/subtitles/providers/subhd/wechat/code", {
        method: "POST"
      });
      setWechatCode(result);
      setWechatVerified(false);
    } catch (err) {
      setWechatError(err instanceof Error ? err.message : String(err));
    } finally {
      setWechatBusy(false);
    }
  }

  const parse = config?.parse;
  const parseWarningCount = (parse?.layoutWarnings || 0) + (parse?.cardWarnings || 0);

  return (
    <div className="surface-panel space-y-4 p-3 sm:p-4">
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <SettingsLabel>{t("subhd.enabled")}</SettingsLabel>
          <Switch
            checked={draftEnabled}
            onCheckedChange={setDraftEnabled}
            disabled={loading || saving}
            aria-label={t("subhd.enabled")}
            title={draftEnabled ? t("subhd.enabledOn") : t("subhd.enabledOff")}
          />
        </div>

        <div className="space-y-2">
          <SettingsLabel>{t("subhd.baseUrl")}</SettingsLabel>
          <div className="flex items-center gap-2">
            <Input
              size="sm"
              aria-label={t("subhd.baseUrl")}
              value={draftBaseUrl}
              placeholder={t("subhd.baseUrlPlaceholder")}
              disabled={loading || saving || !draftEnabled}
              className="min-w-0 flex-1"
              onChange={(event) => {
                setDraftBaseUrl(event.target.value);
                setError("");
              }}
            />
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              disabled={loading || saving || !draftEnabled || !config?.defaultBaseUrl}
              onClick={() => {
                setDraftBaseUrl(config?.defaultBaseUrl || "");
                setError("");
              }}
              aria-label={t("subhd.restoreDefaultBaseUrl")}
              title={t("subhd.restoreDefaultBaseUrl")}
            >
              <RotateCcw className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <SettingsLabel help={t("subhd.proxyHint")}>{t("subhd.proxy")}</SettingsLabel>
        <Input
          size="sm"
          aria-label={t("subhd.proxy")}
          value={draftProxy}
          placeholder={t("subhd.proxyPlaceholder")}
          disabled={loading || saving || !draftEnabled}
          onChange={(event) => {
            setDraftProxy(event.target.value);
            setError("");
          }}
        />
      </div>

      <div className="space-y-2 rounded-lg border border-border/70 p-3">
        <SettingsLabel help={t("subhd.wechatHint")}>{t("subhd.wechatTitle")}</SettingsLabel>
        {wechatVerified ? (
          <p role="status" className="text-xs text-muted-foreground">
            {t("subhd.wechatVerified")}
          </p>
        ) : (
          <>
            {wechatCode ? (
              <div className="space-y-2 text-xs">
                <p>{t("subhd.wechatAccount", { account: wechatCode.account })}</p>
                <div className="flex flex-wrap items-center gap-3">
                  {wechatCode.qrUrl && !wechatQrError ? (
                    // eslint-disable-next-line @next/next/no-img-element -- external SubHD QR image, static export
                    <img
                      src={wechatCode.qrUrl}
                      alt={t("subhd.wechatQrAlt", { account: wechatCode.account })}
                      className="h-32 w-32 rounded-md border border-border/70 bg-white object-contain p-1"
                      referrerPolicy="no-referrer"
                      onError={() => setWechatQrError(true)}
                    />
                  ) : null}
                  <div className="space-y-1">
                    <p className="font-mono text-2xl font-semibold tracking-[0.25em] text-foreground">
                      {wechatCode.code}
                    </p>
                    <p className="text-muted-foreground">{t("subhd.wechatSendHint")}</p>
                    <p className="text-muted-foreground">{t("subhd.wechatWaiting")}</p>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">{t("subhd.wechatHint")}</p>
            )}
            {wechatExpired ? (
              <p role="status" className="text-xs text-destructive-muted">
                {t("subhd.wechatExpired")}
              </p>
            ) : null}
            {wechatError ? (
              <p role="alert" className="break-words text-xs text-destructive-muted">
                {t("subhd.wechatFailed")}: {wechatError}
              </p>
            ) : null}
            {!draftEnabled ? (
              <p className="text-xs text-muted-foreground">{t("subhd.wechatDisabled")}</p>
            ) : null}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-w-0"
              disabled={loading || saving || wechatBusy || !draftEnabled}
              onClick={() => void startWechatVerification()}
            >
              {wechatBusy ? <SpinnerIcon className="h-4 w-4" /> : <QrCode className="h-4 w-4" />}
              {wechatCode ? t("subhd.wechatRestart") : t("subhd.wechatStart")}
            </Button>
          </>
        )}
      </div>

      {parse && (
        <div className="space-y-1 text-xs text-muted-foreground">
          <SettingsLabel help={t("subhd.parseHint")}>{t("subhd.parseStats")}</SettingsLabel>
          <p>
            {t("subhd.parseCounts", {
              searches: parse.searches,
              ok: parse.parseOk,
              empty: parse.emptyResults
            })}
          </p>
          {parseWarningCount > 0 ? (
            <p role="status" className="text-destructive-muted">
              {t("subhd.parseWarnings", {
                layout: parse.layoutWarnings,
                cards: parse.cardWarnings,
                last: parse.lastWarning || "—"
              })}
            </p>
          ) : (
            <p>{t("subhd.parseHealthy")}</p>
          )}
        </div>
      )}

      {loading && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <SpinnerIcon className="h-4 w-4" />
        </div>
      )}
      {error && <p role="alert" className="break-words text-sm text-destructive-muted">{error}</p>}

      <div className="flex justify-end">
        <SaveSettingsButton
          saving={saving}
          disabled={loading || saving}
          label={t("subhd.saveSettings")}
          savingLabel={t("common.saving")}
          onClick={() => void save(async () => {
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
  );
}
