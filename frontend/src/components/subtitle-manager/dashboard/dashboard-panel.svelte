<script lang="ts">
  import {
    Check,
    Clock,
    RefreshCw,
    ScanLine,
    Trash,
    TriangleExclamationPoint
  } from "@lucide/svelte";

  import { useI18n } from "@/lib/i18n";
  import type {
    DirectoryScanResult,
    OperationLog,
    Pager,
    ScanStatus,
    UiPendingState
  } from "@/lib/types";
  import { cn } from "@/lib/utils";
  import { formatLogAction } from "@/lib/subtitle-manager/log-actions";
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
  import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

  import EmptyPanel from "../shared/empty-panel.svelte";
  import PagerView from "../shared/pager-view.svelte";
  import { PanelLoadingOverlay, SpinnerIcon } from "../shared/pending-state";

  const ALL_LOG_ACTIONS = "__all__";

  let {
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
  } = $props();

  const i18n = useI18n();
  let clearDialogOpen = $state(false);
  let clearingLogs = $state(false);
  const clearPending = $derived(clearingLogs || pending.logs);

  const movieCount = $derived(directoryScan.movieCount || 0);
  const tvSeriesCount = $derived(directoryScan.tvSeriesCount || 0);
  const warningCount = $derived(directoryScan.errors.length);
  const scanning = $derived(Boolean(scanStatus?.running || scanPending));
  const scanError = $derived(!scanning && scanStatus?.error?.trim());
  const clearDisabled = $derived(pending.logs || logsPager.total <= 0);
  const selectedLogAction = $derived(logsAction || ALL_LOG_ACTIONS);
  const actionOptions = $derived(
    logsAction && !logActions.includes(logsAction) ? [logsAction, ...logActions] : logActions
  );
  const logActionItems = $derived([
    { value: ALL_LOG_ACTIONS, label: i18n.t("logs.filterAll") },
    ...actionOptions.map((action) => ({ value: action, label: formatLogAction(action, i18n.t) }))
  ]);
  const clearTitle = $derived(
    logsAction
      ? i18n.t("dashboard.clearLogsTitleAction", { action: formatLogAction(logsAction, i18n.t) })
      : i18n.t("dashboard.clearLogsTitle")
  );
  const clearDescription = $derived(
    logsAction
      ? i18n.t("dashboard.clearLogsDescriptionAction", { action: formatLogAction(logsAction, i18n.t) })
      : i18n.t("dashboard.clearLogsDescription")
  );
  const statColumns = $derived([
    {
      label: i18n.t("overview.totalVideos"),
      value: scanStatus?.videoCount ?? 0,
      tone: "accent" as const
    },
    {
      label: i18n.t("overview.movieDirs"),
      value: movieCount,
      tone: "default" as const
    },
    {
      label: i18n.t("overview.tvSeries"),
      value: tvSeriesCount,
      tone: "default" as const
    },
    {
      label: i18n.t("overview.warnings"),
      value: warningCount,
      tone: warningCount > 0 ? ("warning" as const) : ("default" as const)
    }
  ]);

  $effect(() => {
    const handler = onLogsDialogOpenChange;
    handler?.(true);
    return () => handler?.(false);
  });

  async function confirmClearLogs() {
    if (clearPending) return;
    clearingLogs = true;
    try {
      const cleared = await onClearLogs();
      if (cleared) {
        clearDialogOpen = false;
      }
    } finally {
      clearingLogs = false;
    }
  }
</script>

<div class="flex h-full min-h-0 flex-col bg-background">
  <div class="min-h-0 flex-1 overflow-y-auto [scrollbar-gutter:stable]">
    <div class="mx-auto flex w-full max-w-6xl flex-col gap-4 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-4 sm:gap-5 sm:px-4 md:py-5 lg:gap-8 lg:px-6 lg:py-8">
      <!-- Screening-room Index Band: Header + Ruled Figures -->
      <section class="surface-panel spore-grained overflow-hidden">
        <div class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1.5 border-b border-border p-3 sm:flex sm:justify-between sm:gap-4 sm:p-4 lg:px-6 lg:py-5">
          <div class="min-w-0 max-sm:contents sm:space-y-1.5">
            <h1 class="min-w-0 break-words font-display text-xl font-semibold text-foreground sm:text-2xl lg:text-3xl">
              {i18n.t("overview.title")}
            </h1>
            <div role="status" class="col-span-full flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <span class="inline-flex items-center gap-1.5 font-medium text-foreground">
                {#if scanning}
                  <SpinnerIcon class="h-3.5 w-3.5 text-info" />
                {:else if scanError}
                  <TriangleExclamationPoint class="h-3.5 w-3.5 text-destructive-muted" aria-hidden="true" />
                {:else}
                  <Check class="h-3.5 w-3.5 text-success" aria-hidden="true" />
                {/if}
                <span>{i18n.t(scanning ? "dashboard.scanInProgress" : scanError ? "error.scanFailed" : "dashboard.scannerIdle")}</span>
              </span>
              {#if scanStatus?.lastFinishedAt}
                <span class="inline-flex items-center gap-1 font-mono tabular-nums text-muted-foreground">
                  <Clock class="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>{formatTime(scanStatus.lastFinishedAt)}</span>
                </span>
              {/if}
            </div>
            {#if scanError}
              <p role="alert" class="surface-status-destructive col-span-full wrap-anywhere rounded-lg border px-3 py-2 text-xs leading-relaxed">{scanError}</p>
            {/if}
          </div>

          <Button
            type="button"
            size="sm"
            class="col-start-2 row-start-1 shrink-0 gap-1.5 px-3 text-xs sm:gap-2 sm:text-sm lg:px-5"
            onclick={() => void triggerScan()}
            disabled={operationLocked}
          >
            {#if scanning}
              <SpinnerIcon class="h-4 w-4" />
            {:else}
              <ScanLine class="h-4 w-4" aria-hidden="true" />
            {/if}
            <span>{scanning ? i18n.t("overview.scanning") : i18n.t("overview.scanNow")}</span>
          </Button>
        </div>

        <!-- Horizontal ruled figure strip (no icon tiles, no nested cards) -->
        <dl class="grid grid-cols-2 sm:grid-cols-4 [&>div:nth-child(even)]:border-l max-sm:[&>div:nth-child(n+3)]:border-t sm:[&>div:not(:first-child)]:border-l">
          {#each statColumns as stat (stat.label)}
            <div class="@container flex min-w-0 flex-wrap items-center justify-between gap-1.5 border-border px-3 py-2.5 sm:flex-col sm:items-start sm:p-4 lg:gap-2 lg:px-6 lg:py-5">
              <dt class="text-xs font-medium text-muted-foreground">{stat.label}</dt>
              <dd
                class={cn(
                  "font-display text-xl sm:text-[clamp(1.25rem,19cqw,2.25rem)] font-semibold leading-none tabular-nums",
                  stat.tone === "warning"
                    ? "text-warning-muted"
                    : stat.tone === "accent"
                      ? "text-primary"
                      : "text-foreground"
                )}
              >
                {stat.value}
              </dd>
            </div>
          {/each}
        </dl>
      </section>

      <!-- Directory Scan Warnings (only when present) -->
      {#if warningCount > 0}
        <div class="surface-status-warning rounded-card border border-l-2 border-l-warning px-5 py-4">
          <div class="flex items-start gap-3">
            <TriangleExclamationPoint class="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div class="min-w-0 flex-1 space-y-1.5">
              <p class="text-xs font-semibold">
                {i18n.t("overview.warnings")} ({warningCount})
              </p>
              <ul class="space-y-1 font-mono text-xs opacity-90">
                {#each directoryScan.errors.slice(0, 5) as err, index (`${index}:${err}`)}
                  <li class="break-all">
                    {err}
                  </li>
                {/each}
                {#if warningCount > 5}
                  <li class="font-sans text-xs opacity-80">
                    {i18n.t("batch.summary.more", { count: warningCount - 5 })}
                  </li>
                {/if}
              </ul>
            </div>
          </div>
        </div>
      {/if}

      <!-- Operation Ledger -->
      <section class="flex flex-col gap-2 lg:gap-3">
        <div class="flex flex-wrap items-center justify-between gap-2 lg:gap-3">
          <div class="flex min-w-0 items-baseline gap-2.5">
            <h2 class="min-w-0 break-words text-lg font-medium tracking-tight text-foreground">
              {i18n.t("overview.recentLogs")}
            </h2>
            <span class="font-mono text-xs text-muted-foreground tabular-nums">
              {i18n.t("dashboard.logCount", { count: logsPager.total })}
            </span>
          </div>

          <div class="flex w-full min-w-0 flex-wrap items-center justify-end gap-2 sm:w-auto">
            <Select
              value={selectedLogAction}
              onValueChange={(value) => onSetLogsAction(value === ALL_LOG_ACTIONS ? "" : value)}
              disabled={pending.logs}
              items={logActionItems}
            >
              <SelectTrigger
                size="sm"
                class="h-8 min-w-0 flex-1 px-3 text-xs sm:w-44 sm:flex-none"
                aria-label={i18n.t("logs.filterAction")}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {#each logActionItems as item (item.value)}
                  <SelectItem value={item.value} label={item.label}>{item.label}</SelectItem>
                {/each}
              </SelectContent>
            </Select>
            <Button
              type="button"
              variant="outline"
              size="sm"
              class="h-8 gap-1.5 px-3 text-xs max-sm:w-9 max-sm:px-0"
              title={i18n.t("sidebar.refreshTab", { tab: i18n.t("logs.title") })}
              disabled={pending.logs}
              onclick={() => void onRefreshLogs(logsPager.page || 1)}
            >
              {#if pending.logs}
                <SpinnerIcon class="h-3.5 w-3.5" />
              {:else}
                <RefreshCw class="h-3.5 w-3.5" aria-hidden="true" />
              {/if}
              <span class="max-sm:sr-only">{i18n.t("sidebar.refreshTab", { tab: i18n.t("logs.title") })}</span>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              class="h-8 gap-1.5 px-3 text-xs text-destructive-muted hover:bg-destructive-soft hover:text-destructive-muted max-sm:w-9 max-sm:px-0"
              title={i18n.t("dashboard.clearLogs")}
              disabled={clearDisabled}
              onclick={() => (clearDialogOpen = true)}
            >
              <Trash class="h-3.5 w-3.5" aria-hidden="true" />
              <span class="max-sm:sr-only">{i18n.t("dashboard.clearLogs")}</span>
            </Button>
          </div>
        </div>

        <div class="surface-panel overflow-hidden">
          <div class="relative">
            <ul class={cn("divide-y divide-border", pending.logs && "is-pending")}>
              {#each logs as log (log.id)}
                <li
                  class="surface-transition flex flex-col gap-1 px-3 py-2.5 hover:bg-surface-subtle/50 sm:px-4 lg:grid lg:gap-y-1.5 lg:px-6 lg:py-3.5 lg:grid-cols-[13rem_minmax(0,1fr)_auto] lg:items-center lg:gap-x-5"
                >
                  <div class="flex flex-wrap items-center justify-between gap-2 lg:contents">
                    <div class="flex min-w-0 items-center gap-2">
                      <span class="min-w-0 wrap-anywhere text-sm font-medium text-foreground">{formatLogAction(log.action, i18n.t)}</span>
                      <Badge
                        variant={log.status === "ok" ? "success" : log.status === "error" ? "destructive" : "secondary"}
                        class="shrink-0 px-2 py-0 text-[11px] lg:order-first"
                      >
                        {log.status === "ok" ? i18n.t("logs.success") : log.status === "error" ? i18n.t("logs.failed") : log.status}
                      </Badge>
                    </div>
                    <span class="shrink-0 font-mono text-xs tabular-nums text-muted-foreground lg:order-last">
                      {formatTime(log.timestamp)}
                    </span>
                  </div>
                  <div class="min-w-0 space-y-1 wrap-anywhere text-xs lg:space-y-1.5 text-muted-foreground">
                    <p class="font-mono">{log.targetPath || log.videoId || "-"}</p>
                    {#if log.message}
                      <p>{i18n.t("logs.details", { details: log.message })}</p>
                    {/if}
                  </div>
                </li>
              {/each}
              {#if logs.length === 0}
                <li>
                  <EmptyPanel class="min-h-[14rem] rounded-none border-0 bg-transparent" padded>
                    {logsAction
                      ? i18n.t("logs.emptyFiltered", { action: formatLogAction(logsAction, i18n.t) })
                      : i18n.t("logs.empty")}
                  </EmptyPanel>
                </li>
              {/if}
            </ul>
            {#if pending.logs}
              <PanelLoadingOverlay label={i18n.t("logs.refreshing")} />
            {/if}
          </div>

          {#if logsPager.totalPages > 1}
            <div class="border-t border-border px-2 pb-1">
              <PagerView pager={logsPager} onSetPage={onSetLogsPage} disabled={pending.logs} />
            </div>
          {/if}
        </div>
      </section>
    </div>
  </div>

  <AlertDialog
    open={clearDialogOpen}
    onOpenChange={(next) => {
      if (!next && clearPending) return;
      clearDialogOpen = next;
    }}
  >
    <AlertDialogContent size="sm">
      <AlertDialogHeader>
        <div class="flex items-center gap-2.5">
          <Trash class="h-4 w-4 shrink-0 text-destructive-muted" aria-hidden="true" />
          <AlertDialogTitle>{clearTitle}</AlertDialogTitle>
        </div>
      </AlertDialogHeader>
      <AlertDialogBody>
        <AlertDialogDescription>{clearDescription}</AlertDialogDescription>
      </AlertDialogBody>
      <AlertDialogFooter>
        <AlertDialogCancel disabled={clearPending}>{i18n.t("common.cancel")}</AlertDialogCancel>
        <AlertDialogAction
          disabled={clearPending}
          onclick={(event) => {
            event.preventDefault();
            void confirmClearLogs();
          }}
        >
          {i18n.t("dashboard.clearLogsConfirm")}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</div>

<style>
  h1,
  h2 {
    overflow-wrap: break-word;
    min-width: 0;
    text-wrap: balance;
  }
</style>
