"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Clapperboard, Clock, Film, RefreshCw, ScanLine, Trash2, Tv } from "lucide-react";

import { useI18n } from "@/lib/i18n";
import type {
  DirectoryScanResult,
  OperationLog,
  Pager,
  ScanStatus,
  UiPendingState
} from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogBody,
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

import { EmptyPanel } from "../shared/empty-panel";
import { PagerView } from "../shared/pager-view";
import { PanelLoadingOverlay, SpinnerIcon } from "../shared/pending-state";

const ALL_LOG_ACTIONS = "__all__";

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
    <div
      className={cn(
        "surface-panel surface-transition relative overflow-hidden rounded-xl p-4 sm:p-5",
        tone === "primary" && "bg-gradient-to-br from-primary/10 via-card to-card"
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1.5">
          <p className="truncate text-xs font-medium text-muted-foreground">{label}</p>
          <p
            className={cn(
              "font-mono text-2xl font-semibold tabular-nums tracking-tight sm:text-3xl",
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
                ? "bg-primary/15 text-primary ring-1 ring-primary/20"
                : "bg-surface-subtle text-muted-foreground"
          )}
        >
          {icon}
        </div>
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
  logsAction,
  logActions,
  onSetLogsPage,
  onSetLogsAction,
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
  logsAction: string;
  logActions: string[];
  onSetLogsPage: (page: number) => void;
  onSetLogsAction: (action: string) => void;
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
  const selectedLogAction = logsAction || ALL_LOG_ACTIONS;
  const actionOptions = logsAction && !logActions.includes(logsAction) ? [logsAction, ...logActions] : logActions;
  const clearTitle = logsAction
    ? t("dashboard.clearLogsTitleAction", { action: logsAction })
    : t("dashboard.clearLogsTitle");
  const clearDescription = logsAction
    ? t("dashboard.clearLogsDescriptionAction", { action: logsAction })
    : t("dashboard.clearLogsDescription");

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
      <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-gutter:stable]">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6">
          {/* Page Header & Scan CTA */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <h1 className="min-w-0 truncate text-2xl font-semibold tracking-tight text-foreground">
              {t("overview.title")}
            </h1>

            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center gap-2 rounded-full bg-surface-subtle/80 px-3 py-1.5 text-xs">
                <span
                  className={cn(
                    "h-2 w-2 shrink-0 rounded-full",
                    scanning ? "animate-pulse bg-info" : "bg-success"
                  )}
                />
                <span className="font-medium text-foreground">
                  {scanning ? t("dashboard.scanInProgress") : t("dashboard.scannerIdle")}
                </span>
                {scanStatus?.lastFinishedAt ? (
                  <>
                    <span className="text-foreground-subtle" aria-hidden>·</span>
                    <span className="inline-flex items-center gap-1 text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      {formatTime(scanStatus.lastFinishedAt)}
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

          {/* KPI Stat Grid */}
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

          {/* Directory Scan Warnings (only when present) */}
          {warningCount > 0 ? (
            <div className="surface-status-warning rounded-xl border px-4 py-3.5">
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <p className="text-xs font-semibold">
                    {t("overview.warnings")} ({warningCount})
                  </p>
                  <ul className="space-y-1 font-mono text-xs opacity-90">
                    {directoryScan.errors.slice(0, 5).map((err) => (
                      <li key={err} className="break-all">
                        {err}
                      </li>
                    ))}
                    {warningCount > 5 ? (
                      <li className="font-sans text-xs opacity-80">
                        {t("batch.summary.more", { count: warningCount - 5 })}
                      </li>
                    ) : null}
                  </ul>
                </div>
              </div>
            </div>
          ) : null}

          {/* Recent Activity Feed */}
          <section className="surface-panel flex flex-col overflow-hidden rounded-xl">
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-4 pb-3 sm:px-5">
              <div className="flex items-center gap-2.5">
                <h2 className="text-base font-semibold tracking-tight text-foreground">{t("overview.recentLogs")}</h2>
                <span className="rounded-full bg-surface-subtle px-2.5 py-0.5 font-mono text-xs font-medium text-muted-foreground">
                  {t("dashboard.logCount", { count: logsPager.total })}
                </span>
              </div>
              <div className="flex w-full min-w-0 flex-wrap items-center justify-end gap-1.5 sm:w-auto">
                <Select
                  value={selectedLogAction}
                  onValueChange={(value) => onSetLogsAction(value === ALL_LOG_ACTIONS ? "" : value)}
                  disabled={pending.logs}
                >
                  <SelectTrigger size="sm" className="h-8 min-w-0 px-2.5 text-xs sm:w-44" aria-label={t("logs.filterAction")}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL_LOG_ACTIONS}>{t("logs.filterAll")}</SelectItem>
                    {actionOptions.map((action) => (
                      <SelectItem key={action} value={action}>
                        {action}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-8 gap-1.5 px-2.5 text-xs text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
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
                <ul className="divide-y divide-border">
                  {logs.map((log) => (
                    <li
                      key={log.id}
                      className="surface-transition flex flex-col gap-1.5 px-4 py-3.5 hover:bg-surface-subtle/50 sm:px-5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="text-sm font-medium text-foreground">{log.action}</span>
                          <Badge
                            variant={log.status === "ok" ? "success" : log.status === "error" ? "destructive" : "secondary"}
                            className="px-2 py-0 text-[11px]"
                          >
                            {log.status}
                          </Badge>
                        </div>
                        <span className="shrink-0 font-mono text-xs text-foreground-subtle">
                          {formatTime(log.timestamp)}
                        </span>
                      </div>
                      <p className="break-all font-mono text-xs text-muted-foreground">
                        {log.targetPath || log.videoId || "-"}
                      </p>
                      {log.message ? (
                        <p className="break-all text-xs text-foreground-subtle">
                          {t("logs.details", { details: log.message })}
                        </p>
                      ) : null}
                    </li>
                  ))}
                  {logs.length === 0 ? (
                    <li>
                      <EmptyPanel className="min-h-[14rem] border-0 bg-transparent" padded>
                        {logsAction ? t("logs.emptyFiltered", { action: logsAction }) : t("logs.empty")}
                      </EmptyPanel>
                    </li>
                  ) : null}
                </ul>
              </ScrollArea>
              {pending.logs ? <PanelLoadingOverlay label={t("logs.refreshing")} /> : null}
            </div>

            <div className="px-2 pb-1">
              <PagerView pager={logsPager} onSetPage={onSetLogsPage} disabled={pending.logs} />
            </div>
          </section>
        </div>
      </div>

      <AlertDialog open={clearDialogOpen} onOpenChange={setClearDialogOpen}>
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-destructive-soft text-destructive-muted ring-1 ring-destructive-border">
                <Trash2 className="h-4 w-4" aria-hidden />
              </span>
              <AlertDialogTitle>{clearTitle}</AlertDialogTitle>
            </div>
          </AlertDialogHeader>
          <AlertDialogBody>
            <AlertDialogDescription>{clearDescription}</AlertDialogDescription>
          </AlertDialogBody>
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
