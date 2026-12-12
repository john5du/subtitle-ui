import { ExternalLink, Globe, Search, UploadCloud } from "lucide-react";

import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { SpinnerIcon } from "../../shared/pending-state";
import type { SeasonBatchWorkspaceModel } from "./use-season-batch-workspace";

type SourcePanelProps = Pick<
  SeasonBatchWorkspaceModel,
  | "t"
  | "busy"
  | "uploading"
  | "batchPreparing"
  | "subhdEnabled"
  | "sourceMode"
  | "switchSourceMode"
  | "subhdQuery"
  | "setSubhdQuery"
  | "subhdSearching"
  | "searchSubHDSeason"
  | "skipExisting"
  | "setSkipExisting"
  | "subhdTitlePage"
  | "batchNotices"
  | "subhdResults"
  | "selectedSubhdSid"
  | "setSelectedSubhdSid"
  | "externalSearchLinks"
  | "batchInputRef"
>;

export function SeasonBatchSourcePanel({
  t,
  busy,
  uploading,
  batchPreparing,
  subhdEnabled,
  sourceMode,
  switchSourceMode,
  subhdQuery,
  setSubhdQuery,
  subhdSearching,
  searchSubHDSeason,
  skipExisting,
  setSkipExisting,
  subhdTitlePage,
  batchNotices,
  subhdResults,
  selectedSubhdSid,
  setSelectedSubhdSid,
  externalSearchLinks,
  batchInputRef
}: SourcePanelProps) {
  return (
    <div className="space-y-5">
      {subhdEnabled ? (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy || batchPreparing || uploading}
            onClick={() => switchSourceMode("subhd")}
            className={cn(
              "surface-transition inline-flex h-9 items-center gap-2 rounded-lg px-3.5 text-sm font-medium disabled:opacity-60",
              sourceMode === "subhd"
                ? "bg-selection text-selection-foreground shadow-sm"
                : "text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
            )}
          >
            <Globe className="h-4 w-4" />
            <span>{t("batch.source.subhd")}</span>
          </button>
          <button
            type="button"
            disabled={busy || batchPreparing || uploading}
            onClick={() => switchSourceMode("local")}
            className={cn(
              "surface-transition inline-flex h-9 items-center gap-2 rounded-lg px-3.5 text-sm font-medium disabled:opacity-60",
              sourceMode === "local"
                ? "bg-selection text-selection-foreground shadow-sm"
                : "text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
            )}
          >
            <UploadCloud className="h-4 w-4" />
            <span>{t("batch.source.localFallback")}</span>
          </button>
        </div>
      ) : null}

      {sourceMode === "subhd" ? (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 gap-2">
              <Input
                size="sm"
                value={subhdQuery}
                onChange={(event) => setSubhdQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !busy && !batchPreparing && !uploading && !subhdSearching) {
                    event.preventDefault();
                    void searchSubHDSeason();
                  }
                }}
                placeholder={t("batch.subhd.queryPlaceholder")}
                disabled={busy || batchPreparing || uploading || subhdSearching}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 shrink-0 gap-1.5 px-3.5"
                disabled={busy || batchPreparing || uploading || subhdSearching}
                onClick={() => void searchSubHDSeason()}
              >
                {subhdSearching ? <SpinnerIcon className="h-4 w-4" /> : <Search className="h-4 w-4" />}
                <span>{subhdSearching ? t("batch.subhd.searching") : t("common.search")}</span>
              </Button>
            </div>

            <label className="inline-flex shrink-0 cursor-pointer items-center gap-2 text-sm text-muted-foreground">
              <input
                type="checkbox"
                checked={skipExisting}
                disabled={busy || batchPreparing || uploading}
                onChange={(event) => setSkipExisting(event.target.checked)}
                className="h-4 w-4 accent-primary"
              />
              <span>{t("batch.subhd.skipExisting")}</span>
            </label>
          </div>

          {subhdTitlePage.doubanId ? (
            <p className="text-xs text-muted-foreground">
              {t("batch.subhd.titlePage", {
                title: subhdTitlePage.title || "-",
                id: subhdTitlePage.doubanId
              })}
              {subhdTitlePage.url ? (
                <>
                  {" · "}
                  <a
                    className="underline underline-offset-2 hover:text-foreground"
                    href={`https://subhd.tv${subhdTitlePage.url.startsWith("/") ? subhdTitlePage.url : `/${subhdTitlePage.url}`}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {subhdTitlePage.url}
                  </a>
                </>
              ) : null}
            </p>
          ) : null}

          {batchNotices.length > 0 ? (
            <div className="space-y-1 text-sm text-muted-foreground">
              {batchNotices.map((notice) => (
                <p key={notice}>{notice}</p>
              ))}
            </div>
          ) : null}

          {subhdResults.length > 0 ? (
            <div className="space-y-2.5">
              {subhdResults.slice(0, 20).map((item) => {
                const selected = selectedSubhdSid === item.sid;
                return (
                  <button
                    key={item.sid}
                    type="button"
                    disabled={!item.installable || busy || batchPreparing || uploading}
                    aria-pressed={selected}
                    onClick={() => setSelectedSubhdSid(item.sid)}
                    className={cn(
                      "surface-transition flex w-full flex-col gap-1.5 rounded-xl border px-4 py-3 text-left text-sm",
                      selected
                        ? "border-primary bg-selection text-selection-foreground shadow-sm"
                        : "border-border/80 bg-card hover:border-border hover:bg-surface-subtle/70",
                      !item.installable && "opacity-50"
                    )}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="secondary">{t("batch.subhd.packBadge")}</Badge>
                      <span className="font-semibold text-foreground">{item.version || item.title || item.sid}</span>
                      {item.format ? <Badge variant="outline" className="font-mono text-[11px] uppercase">{item.format}</Badge> : null}
                      {!item.installable ? <Badge variant="secondary">{t("download.notInstallable")}</Badge> : null}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      {item.langs && item.langs.length > 0 ? <span>{item.langs.join(" / ")}</span> : null}
                      {item.downloads ? (
                        <span>
                          {t("download.downloads")}: {item.downloads}
                        </span>
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>
          ) : null}

          {!subhdSearching && subhdResults.length === 0 && (batchNotices.length > 0 || subhdTitlePage.message) ? (
            <div className="flex flex-wrap gap-2 pt-1">
              <Button type="button" variant="outline" size="sm" className="h-8 gap-1.5 px-3 text-xs" asChild>
                <a href={externalSearchLinks.subhd} target="_blank" rel="noreferrer">
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>{t("download.openSubHDSearch")}</span>
                </a>
              </Button>
              <Button type="button" variant="outline" size="sm" className="h-8 gap-1.5 px-3 text-xs" asChild>
                <a href={externalSearchLinks.zimuku} target="_blank" rel="noreferrer">
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>{t("download.openZimuku")}</span>
                </a>
              </Button>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="surface-panel flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/12 text-primary">
            <UploadCloud className="h-6 w-6" />
          </div>
          <Button
            type="button"
            size="sm"
            className="h-9 gap-2 px-4"
            disabled={busy || batchPreparing}
            onClick={() => batchInputRef.current?.click()}
          >
            <UploadCloud className="h-4 w-4" />
            <span>{t("batch.selectFiles")}</span>
          </Button>
          {batchNotices.length > 0 ? (
            <div className="space-y-1 text-xs text-muted-foreground">
              {batchNotices.map((notice) => (
                <p key={notice}>{notice}</p>
              ))}
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
