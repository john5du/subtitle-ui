"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Clapperboard, Film, RefreshCw, ScanLine, Trash2, Tv } from "lucide-react";

import { useI18n } from "@/lib/i18n";
import type {
  DirectoryScanResult,
  OperationLog,
  Pager,
  ScanStatus,
  UiPendingState,
  VersionInfo
} from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";

import { EmptyPanel } from "../shared/empty-panel";
import { PagerView } from "../shared/pager-view";
import { PanelLoadingOverlay, SpinnerIcon } from "../shared/pending-state";

function StatCard({
  label,
  value,
  icon,
  tone = "default"
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
  tone?: "default" | "warning" | "primary";
}) {
  return (
    <div className="surface-panel flex items-center justify-between gap-4 p-4">
      <div className="min-w-0 space-y-1">
        <p className="truncate text-xs font-medium text-muted-foreground">{label}</p>
        <p
          className={cn(
            "font-mono text-2xl font-semibold tabular-nums tracking-tight",
            tone === "warning" ? "text-warning-muted" : tone === "primary" ? "text-primary" : "text-foreground"
          )}
        >
          {value}
        </p>
      </div>
      <div
        className={cn(
          "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
          tone === "warning"
            ? "bg-warning-soft text-warning-muted"
            : tone === "primary"
              ? "bg-primary/12 text-primary"
              : "bg-surface-subtle text-muted-foreground"
        )}
      >
        {icon}
      </div>
    </div>
  );
}

export function DashboardPanel({
  scanStatus,
  directoryScan,
  pending,
  operationLocked,
  scanPending,
  triggerScan,
  logs,
  logsPager,
  onSetLogsPage,
  onRefreshLogs,
  onClearLogs,
  onLogsDialogOpenChange,
  formatTime
}: {
  scanStatus: ScanStatus | null;
  directoryScan: DirectoryScanResult;
  pending: UiPendingState;
  operationLocked: boolean;
  scanPending: boolean;
  triggerScan: () => Promise<void>;
  logs: OperationLog[];
  logsPager: Pager;
  versionInfo: VersionInfo | null;
  onSetLogsPage: (page: number) => void;
  onRefreshLogs: (page?: number) => Promise<void>;
  onClearLogs: () => Promise<boolean>;
  onLogsDialogOpenChange?: (open: boolean) => void;
  formatTime: (value: string | undefined | null) => string;
}) {
  const { t } = useI18n();
  const [clearDialogOpen, setClearDialogOpen] = useState(false);
  const logsViewportRef = useRef<HTMLDivElement | null>(null);

  const movieCount = directoryScan.movieCount || 0;
  const tvSeriesCount = directoryScan.tvSeriesCount || 0;
  const warningCount = directoryScan.errors.length;
  const scanning = Boolean(scanStatus?.running || scanPending);
  const clearDisabled = pending.logs || logsPager.total <= 0;

  useEffect(() => {
    onLogsDialogOpenChange?.(true);
    return () => onLogsDialogOpenChange?.(false);
  }, [onLogsDialogOpenChange]);

  useEffect(() => {
    logsViewportRef.current?.scrollTo({ top: 0, left: 0 });
  }, [logsPager.page]);

  function confirmClearLogs() {
    void (async () => {
      const cleared = await onClearLogs();
      if (cleared) {
        setClearDialogOpen(false);
      }
    })();
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-background">
      {/* Sticky Header */}
      <header className="shrink-0 bg-background/85 px-4 py-3 backdrop-blur-md sm:px-6 lg:flex lg:h-16 lg:items-center lg:py-0">
        <div className="flex w-full flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="truncate text-lg font-semibold tracking-tight text-foreground sm:text-xl">
              {t("overview.title")}
            </h1>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="hidden items-center gap-2 rounded-full border border-border/80 bg-surface-subtle/80 px-3 py-1 text-xs sm:inline-flex">
              <span
                className={cn(
                  "h-2 w-2 rounded-full",
                  scanning ? "animate-pulse bg-info" : "bg-success"
                )}
              />
              <span className="font-medium text-foreground">
                {scanning ? t("dashboard.scanInProgress") : t("dashboard.scannerIdle")}
              </span>
              {scanStatus?.lastFinishedAt ? (
                <>
                  <span className="text-border" aria-hidden>·</span>
                  <span className="text-muted-foreground">
                    {t("overview.lastScan")}: {formatTime(scanStatus.lastFinishedAt)}
                  </span>
                </>
              ) : null}
            </div>

            <Button
              type="button"
              size="sm"
              className="h-9 gap-2 px-4 shadow-sm"
              onClick={() => void triggerScan()}
              disabled={operationLocked}
            >
              {scanning ? <SpinnerIcon className="h-4 w-4" /> : <ScanLine className="h-4 w-4" />}
              <span>{scanning ? t("overview.scanning") : t("overview.scanNow")}</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="min-h-0 flex-1 overflow-auto">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-5 sm:px-6 sm:py-6">
          {/* Stat Cards */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <StatCard
              label={t("overview.totalVideos")}
              value={scanStatus?.videoCount ?? 0}
              icon={<Clapperboard className="h-5 w-5" />}
              tone="primary"
            />
            <StatCard
              label={t("overview.movieDirs")}
              value={movieCount}
              icon={<Film className="h-5 w-5" />}
            />
            <StatCard
              label={t("overview.tvSeries")}
              value={tvSeriesCount}
              icon={<Tv className="h-5 w-5" />}
            />
            <StatCard
              label={t("overview.warnings")}
              value={warningCount}
              icon={<AlertTriangle className="h-5 w-5" />}
              tone={warningCount > 0 ? "warning" : "default"}
            />
          </div>

          {/* Embedded Operation Logs */}
          <section className="surface-panel flex flex-col overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 px-4 py-3.5 sm:px-5">
              <div className="flex items-center gap-2.5">
                <h2 className="text-sm font-semibold text-foreground">{t("overview.recentLogs")}</h2>
                <Badge variant="secondary" className="font-mono text-xs">
                  {t("dashboard.logCount", { count: logsPager.total })}
                </Badge>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 gap-1.5 px-2.5 text-xs"
                  disabled={pending.logs}
                  onClick={() => void onRefreshLogs(logsPager.page || 1)}
                >
                  {pending.logs ? <SpinnerIcon className="h-3.5 w-3.5" /> : <RefreshCw className="h-3.5 w-3.5" />}
                  <span>{t("sidebar.refreshTab", { tab: t("logs.title") })}</span>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-8 gap-1.5 px-2.5 text-xs text-destructive-muted hover:bg-destructive-soft hover:text-destructive-muted"
                  disabled={clearDisabled}
                  onClick={() => setClearDialogOpen(true)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{t("dashboard.clearLogs")}</span>
                </Button>
              </div>
            </div>

            <div className="relative min-h-[16rem]">
              <ScrollArea viewportRef={logsViewportRef} className={cn("max-h-[34rem]", pending.logs && "is-pending")}>
                <ul className="divide-y divide-border/70">
                  {logs.map((log) => (
                    <li key={log.id} className="surface-transition flex flex-col gap-1.5 px-4 py-3.5 hover:bg-surface-subtle/60 sm:px-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="text-sm font-semibold text-foreground">{log.action}</span>
                          <Badge
                            variant={log.status === "ok" ? "success" : log.status === "error" ? "destructive" : "secondary"}
                            className="text-[11px]"
                          >
                            {log.status}
                          </Badge>
                        </div>
                        <span className="shrink-0 font-mono text-xs text-muted-foreground">
                          {formatTime(log.timestamp)}
                        </span>
                      </div>
                      <p className="break-all font-mono text-xs text-foreground/85">
                        {log.targetPath || log.videoId || "-"}
                      </p>
                      {log.message ? (
                        <p className="break-all text-xs text-muted-foreground">
                          {t("logs.details", { details: log.message })}
                        </p>
                      ) : null}
                    </li>
                  ))}
                  {logs.length === 0 ? (
                    <li>
                      <EmptyPanel className="min-h-[14rem] border-0 bg-transparent" padded>
                        {t("logs.empty")}
                      </EmptyPanel>
                    </li>
                  ) : null}
                </ul>
              </ScrollArea>
              {pending.logs ? <PanelLoadingOverlay label={t("logs.refreshing")} /> : null}
            </div>

            <div className="px-2">
              <PagerView pager={logsPager} onSetPage={onSetLogsPage} disabled={pending.logs} />
            </div>
          </section>
        </div>
      </div>

      <AlertDialog open={clearDialogOpen} onOpenChange={setClearDialogOpen}>
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogTitle>{t("dashboard.clearLogsTitle")}</AlertDialogTitle>
            <AlertDialogDescription>{t("dashboard.clearLogsDescription")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending.logs}>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              disabled={pending.logs}
              onClick={(event) => {
                event.preventDefault();
                confirmClearLogs();
              }}
            >
              {t("dashboard.clearLogsConfirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
