"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Download, ExternalLink, Search, UploadCloud } from "lucide-react";

import type { SubHDConfig, SubHDDownloadOptions, SubHDSearchPage, SubHDSearchResult, Video } from "@/lib/types";
import { useI18n } from "@/lib/i18n";
import { ApiRequestError, requestPayload } from "@/lib/subtitle-manager/api-client";
import { buildSubtitleSearchLinks, buildSubtitleSearchLinksByKeyword } from "@/lib/subtitle-search";
import { archiveMetaToEntries, type ZipSubtitleEntry } from "@/lib/subtitle-zip";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader
} from "@/components/ui/dialog";
import { DialogTitleWithHelp } from "@/components/ui/dialog-title-with-help";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";

import { EmptyPanel } from "../../shared/empty-panel";
import { InlinePending, SpinnerIcon } from "../../shared/pending-state";
import { ArchiveEntryPickerDialog } from "./archive-entry-picker-dialog";

const DEFAULT_SUBHD_BASE = "https://subhd.tv";

interface SubHDDownloadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  video: Video | null;
  busy: boolean;
  downloading: boolean;
  onSearch: (video: Video, opts?: { query?: string; page?: number }) => Promise<SubHDSearchPage>;
  onDownload: (video: Video, sid: string, options?: SubHDDownloadOptions) => Promise<boolean>;
  /** Optional keyword for external search links (defaults to video title/year). */
  searchKeyword?: string;
  /** Open local file picker as fallback (parent owns upload workflow). */
  onUploadLocal?: () => void;
  uploadLocalPending?: boolean;
  showExternalSearchLinks?: boolean;
}

export function SubHDDownloadDialog({
  open,
  onOpenChange,
  video,
  busy,
  downloading,
  onSearch,
  onDownload,
  searchKeyword,
  onUploadLocal,
  uploadLocalPending = false,
  showExternalSearchLinks = true
}: SubHDDownloadDialogProps) {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [page, setPage] = useState<SubHDSearchPage | null>(null);
  const [activeSid, setActiveSid] = useState<string | null>(null);
  const [subhdBase, setSubhdBase] = useState(DEFAULT_SUBHD_BASE);
  const [entryPickerOpen, setEntryPickerOpen] = useState(false);
  const [entryPickSid, setEntryPickSid] = useState("");
  const [entryPickEntries, setEntryPickEntries] = useState<ZipSubtitleEntry[]>([]);
  const [selectedEntryId, setSelectedEntryId] = useState("");
  const [entryPickBusy, setEntryPickBusy] = useState(false);

  const externalLinks = useMemo(() => {
    if (!showExternalSearchLinks) {
      return null;
    }
    const keyword = (searchKeyword || query || "").trim();
    if (keyword) {
      return buildSubtitleSearchLinksByKeyword(keyword);
    }
    if (video) {
      return buildSubtitleSearchLinks(video);
    }
    return null;
  }, [query, searchKeyword, showExternalSearchLinks, video]);

  const showFallback = Boolean(onUploadLocal || externalLinks);

  const runSearch = useCallback(
    async (videoTarget: Video, nextQuery: string) => {
      setLoading(true);
      setError("");
      try {
        const result = await onSearch(videoTarget, { query: nextQuery.trim() || undefined });
        setPage({
          ...result,
          items: Array.isArray(result.items) ? result.items : []
        });
        if (result.query) {
          setQuery(result.query);
        }
      } catch (err) {
        setPage(null);
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        setLoading(false);
      }
    },
    [onSearch]
  );

  useEffect(() => {
    if (!open || !video) {
      return;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Opening a search session resets its draft and starts the provider request.
    setQuery("");
    setPage(null);
    setError("");
    setActiveSid(null);
    setEntryPickerOpen(false);
    setEntryPickSid("");
    setEntryPickEntries([]);
    setSelectedEntryId("");
    void (async () => {
      try {
        const cfg = await requestPayload<SubHDConfig>("/api/config/subhd");
        const base = (cfg.baseUrl || cfg.defaultBaseUrl || DEFAULT_SUBHD_BASE).replace(/\/+$/, "");
        setSubhdBase(base || DEFAULT_SUBHD_BASE);
      } catch {
        setSubhdBase(DEFAULT_SUBHD_BASE);
      }
      await runSearch(video, "");
    })();
  }, [open, video?.id, runSearch, video]);

  async function handleSearchSubmit(event: FormEvent) {
    event.preventDefault();
    if (!video || loading || busy || downloading) {
      return;
    }
    await runSearch(video, query);
  }

  async function handleDownload(item: SubHDSearchResult, archiveEntry?: string) {
    if (!video || !item.installable || busy || downloading) {
      return;
    }
    setActiveSid(item.sid);
    try {
      const ok = await onDownload(video, item.sid, archiveEntry ? { archiveEntry } : undefined);
      if (ok) {
        setEntryPickerOpen(false);
        onOpenChange(false);
      }
    } catch (err) {
      if (err instanceof ApiRequestError && err.code === "archive_multiple_entries" && err.entries?.length) {
        setEntryPickSid(item.sid);
        setEntryPickEntries(archiveMetaToEntries(err.entries, { idPrefix: "subhd-" }));
        setSelectedEntryId("");
        setEntryPickerOpen(true);
        return;
      }
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setActiveSid(null);
    }
  }

  async function confirmEntryPick() {
    if (!video || !entryPickSid) {
      return;
    }
    const entry = entryPickEntries.find((item) => item.id === selectedEntryId);
    if (!entry) {
      return;
    }
    setEntryPickBusy(true);
    try {
      const ok = await onDownload(video, entryPickSid, { archiveEntry: entry.archiveEntry || entry.path });
      if (ok) {
        setEntryPickerOpen(false);
        onOpenChange(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setEntryPickBusy(false);
    }
  }

  const videoName = video?.title || video?.fileName || "";
  const locked = busy || downloading || loading;

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent size="md">
          <DialogHeader>
            <div className="flex items-center gap-3 pr-10">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/20">
                <Search className="h-4 w-4" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <DialogTitleWithHelp
                  title={t("download.title")}
                  help={t("download.description", { name: videoName })}
                  className="pr-0"
                />
              </div>
            </div>
          </DialogHeader>

          <DialogBody className="gap-3 overflow-hidden">
            <div className="shrink-0 space-y-2">
              <form className="flex gap-2" onSubmit={handleSearchSubmit}>
                <Input
                  size="sm"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={t("download.searchPlaceholder")}
                  disabled={locked}
                />
                <Button
                  type="submit"
                  variant="outline"
                  size="sm"
                  className="shrink-0 gap-1.5 px-3"
                  disabled={locked}
                >
                  {loading ? <SpinnerIcon className="h-3.5 w-3.5" /> : <Search className="h-3.5 w-3.5" />}
                  <span>{t("common.search")}</span>
                </Button>
              </form>

              {page?.query ? (
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span className="truncate">{t("download.queryUsed", { query: page.query })}</span>
                  {page.total ? (
                    <span className="rounded-full bg-surface-subtle px-2 py-0.5 font-mono text-[11px] font-medium text-muted-foreground">
                      {t("download.resultsTotal", { total: page.total })}
                    </span>
                  ) : null}
                </div>
              ) : null}

              {page?.warning ? (
                <div className="surface-status-warning rounded-xl border px-3.5 py-2.5 text-xs">
                  {page.warning === "html_layout_changed"
                    ? t("download.warningHtmlLayout")
                    : page.warning === "cards_unparsed"
                      ? t("download.warningCardsUnparsed")
                      : t("download.warningGeneric")}
                </div>
              ) : null}
            </div>

            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
              {loading && !page ? (
                <div className="surface-panel flex min-h-0 flex-1 items-center justify-center rounded-xl p-6">
                  <InlinePending label={t("download.searching")} />
                </div>
              ) : error ? (
                <div className="surface-status-destructive rounded-xl border px-4 py-3 text-sm">{error}</div>
              ) : !page || page.items.length === 0 ? (
                <EmptyPanel className="min-h-0 flex-1 rounded-xl px-4 py-10" padded={false}>
                  {t("common.noSubtitles")}
                </EmptyPanel>
              ) : (
                <ScrollArea className="min-h-0 flex-1">
                  <ul className="space-y-2.5 pr-3">
                    {page.items.map((item) => {
                      const rowDownloading = downloading && activeSid === item.sid;
                      const disabled = !item.installable || locked;
                      return (
                        <li
                          key={item.sid}
                          className={cn(
                            "surface-panel surface-transition flex flex-col gap-3 rounded-xl p-3.5 hover:border-border/90 hover:bg-card/95 sm:flex-row sm:items-start sm:justify-between",
                            rowDownloading && "is-pending"
                          )}
                        >
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="min-w-0 truncate text-sm font-semibold text-foreground" title={item.title || item.version}>
                                {item.title || item.version || item.sid}
                              </p>
                              {item.format ? (
                                <Badge variant="secondary" className="font-mono text-[11px] uppercase">
                                  {item.format}
                                </Badge>
                              ) : null}
                              {item.sourceTag ? <Badge variant="secondary">{item.sourceTag}</Badge> : null}
                              {!item.installable ? (
                                <Badge variant="warning">{t("download.notInstallable")}</Badge>
                              ) : null}
                            </div>
                            {item.version && item.version !== item.title ? (
                              <p className="line-clamp-2 text-xs text-muted-foreground" title={item.version}>
                                {t("download.version")}: {item.version}
                              </p>
                            ) : null}
                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
                              {item.langs && item.langs.length > 0 ? (
                                <span>
                                  {t("download.langs")}: {item.langs.join(" / ")}
                                </span>
                              ) : null}
                              {item.size ? <span className="font-mono">{item.size}</span> : null}
                              {item.downloads ? (
                                <span className="font-mono">
                                  {t("download.downloads")}: {item.downloads}
                                </span>
                              ) : null}
                              {item.publisher ? <span>{item.publisher}</span> : null}
                            </div>
                          </div>

                          <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              className="h-8 w-8"
                              title={t("download.openOnSubHD")}
                              aria-label={t("download.openOnSubHD")}
                              asChild
                            >
                              <a href={`${subhdBase}/a/${encodeURIComponent(item.sid)}`} target="_blank" rel="noreferrer">
                                <ExternalLink className="h-3.5 w-3.5" />
                              </a>
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              className="h-8 gap-1.5 px-3 text-xs"
                              disabled={disabled}
                              onClick={() => {
                                void handleDownload(item);
                              }}
                            >
                              {rowDownloading ? <SpinnerIcon className="h-3.5 w-3.5" /> : <Download className="h-3.5 w-3.5" />}
                              <span>{rowDownloading ? t("download.downloading") : t("download.action")}</span>
                            </Button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </ScrollArea>
              )}
            </div>
          </DialogBody>

          {showFallback ? (
            <DialogFooter className="sm:justify-between">
              <span className="text-xs font-medium text-muted-foreground">
                {t("download.fallbackSection")}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {onUploadLocal ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 gap-1.5 px-2.5 text-xs"
                    disabled={locked}
                    onClick={() => {
                      onOpenChange(false);
                      onUploadLocal();
                    }}
                  >
                    {uploadLocalPending ? <SpinnerIcon className="h-3.5 w-3.5" /> : <UploadCloud className="h-3.5 w-3.5" />}
                    <span>{t("download.uploadLocal")}</span>
                  </Button>
                ) : null}
                {externalLinks ? (
                  <>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-8 gap-1.5 px-2.5 text-xs text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
                      asChild
                    >
                      <a href={externalLinks.subhd} target="_blank" rel="noreferrer">
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>{t("download.openSubHDSearch")}</span>
                      </a>
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-8 gap-1.5 px-2.5 text-xs text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
                      asChild
                    >
                      <a href={externalLinks.zimuku} target="_blank" rel="noreferrer">
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>{t("download.openZimuku")}</span>
                      </a>
                    </Button>
                  </>
                ) : null}
              </div>
            </DialogFooter>
          ) : null}
        </DialogContent>
      </Dialog>

      <ArchiveEntryPickerDialog
        open={entryPickerOpen}
        onOpenChange={setEntryPickerOpen}
        mode="pick"
        zipPickFileName={entryPickSid ? `SubHD ${entryPickSid}` : "SubHD"}
        zipPickEntries={entryPickEntries}
        zipUploadLabel=""
        onZipUploadLabelChange={() => undefined}
        selectedZipEntryId={selectedEntryId}
        onSelectZipEntryId={setSelectedEntryId}
        onPreviewEntry={() => undefined}
        onConfirm={() => {
          void confirmEntryPick();
        }}
        busy={busy || entryPickBusy}
        uploading={entryPickBusy || downloading}
        zipLoading={false}
        hidePreview
      />
    </>
  );
}
