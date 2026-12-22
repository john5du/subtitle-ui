<script lang="ts">
  import {
    TriangleExclamationPoint,
    Clapperboard,
    Clock,
    Film,
    RefreshCw,
    ScanLine,
    Trash,
    Tv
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
  import ScrollArea from "@/components/ui/scroll-area.svelte";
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
  let logsViewport = $state<HTMLDivElement | null>(null);

  const movieCount = $derived(directoryScan.movieCount || 0);
  const tvSeriesCount = $derived(directoryScan.tvSeriesCount || 0);
  const warningCount = $derived(directoryScan.errors.length);
  const scanning = $derived(Boolean(scanStatus?.running || scanPending));
  const clearDisabled = $derived(pending.logs || logsPager.total <= 0);
  const selectedLogAction = $derived(logsAction || ALL_LOG_ACTIONS);
  const actionOptions = $derived(
    logsAction && !logActions.includes(logsAction) ? [logsAction, ...logActions] : logActions
  );
  const logActionItems = $derived([
    { value: ALL_LOG_ACTIONS, label: i18n.t("logs.filterAll") },
    ...actionOptions.map((action) => ({ value: action, label: action }))
  ]);
  const clearTitle = $derived(
    logsAction ? i18n.t("dashboard.clearLogsTitleAction", { action: logsAction }) : i18n.t("dashboard.clearLogsTitle")
  );
  const clearDescription = $derived(
    logsAction
      ? i18n.t("dashboard.clearLogsDescriptionAction", { action: logsAction })
      : i18n.t("dashboard.clearLogsDescription")
  );
  const statCards = $derived([
    {
      label: i18n.t("overview.totalVideos"),
      value: scanStatus?.videoCount ?? 0,
      icon: Clapperboard,
      tone: "primary" as const
    },
    {
      label: i18n.t("overview.movieDirs"),
      value: movieCount,
      icon: Film,
      tone: "default" as const
    },
    {
      label: i18n.t("overview.tvSeries"),
      value: tvSeriesCount,
      icon: Tv,
      tone: "default" as const
    },
    {
      label: i18n.t("overview.warnings"),
      value: warningCount,
      icon: TriangleExclamationPoint,
      tone: warningCount > 0 ? ("warning" as const) : ("default" as const)
    }
  ]);

  $effect(() => {
    const handler = onLogsDialogOpenChange;
    handler?.(true);
    return () => handler?.(false);
  });

  let previousLogsPage: number | null = null;
  $effect(() => {
    const page = logsPager.page;
    const previous = previousLogsPage;
    previousLogsPage = page;
    if (previous === null || previous === page) return;
    logsViewport?.scrollTo({ top: 0, left: 0 });
  });

  async function confirmClearLogs() {
    const cleared = await onClearLogs();
    if (cleared) {
      clearDialogOpen = false;
    }
  }
</script>

<div class="flex h-full min-h-0 flex-col bg-background">
  <div class="min-h-0 flex-1 overflow-y-auto [scrollbar-gutter:stable]">
    <div class="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6">
      <!-- Page Header & Scan CTA -->
      <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 class="min-w-0 truncate text-2xl font-semibold tracking-tight text-foreground">
          {i18n.t("overview.title")}
        </h1>

        <div class="flex flex-wrap items-center gap-3">
          <div class="inline-flex items-center gap-2 rounded-full bg-surface-subtle/80 px-3 py-1.5 text-xs">
            <span
              class={cn(
                "h-2 w-2 shrink-0 rounded-full",
                scanning ? "animate-pulse bg-info" : "bg-success"
              )}
            ></span>
            <span class="font-medium text-foreground">
              {scanning ? i18n.t("dashboard.scanInProgress") : i18n.t("dashboard.scannerIdle")}
            </span>
            {#if scanStatus?.lastFinishedAt}
              <span class="text-foreground-subtle" aria-hidden="true">·</span>
              <span class="inline-flex items-center gap-1 text-muted-foreground">
                <Clock class="h-3 w-3" />
                {formatTime(scanStatus.lastFinishedAt)}
              </span>
            {/if}
          </div>

          <Button
            type="button"
            size="sm"
            class="h-9 gap-2 px-4 shadow-sm"
            onclick={() => void triggerScan()}
            disabled={operationLocked}
          >
            {#if scanning}
              <SpinnerIcon class="h-4 w-4" />
            {:else}
              <ScanLine class="h-4 w-4" />
            {/if}
            <span>{scanning ? i18n.t("overview.scanning") : i18n.t("overview.scanNow")}</span>
          </Button>
        </div>
      </div>

      <!-- KPI Stat Grid -->
      <div class="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {#each statCards as card (card.label)}
          {const Icon = $derived(card.icon)}
          <div
            class={cn(
              "surface-panel surface-transition relative overflow-hidden rounded-xl p-4 sm:p-5",
              card.tone === "primary" && "bg-gradient-to-br from-primary/10 via-card to-card"
            )}
          >
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 space-y-1.5">
                <p class="truncate text-xs font-medium text-muted-foreground">{card.label}</p>
                <p
                  class={cn(
                    "font-mono text-2xl font-semibold tabular-nums tracking-tight sm:text-3xl",
                    card.tone === "warning"
                      ? "text-warning-muted"
                      : card.tone === "primary"
                        ? "text-primary"
                        : "text-foreground"
                  )}
                >
                  {card.value}
                </p>
              </div>
              <div
                class={cn(
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                  card.tone === "warning"
                    ? "bg-warning-soft text-warning-muted"
                    : card.tone === "primary"
                      ? "bg-primary/15 text-primary ring-1 ring-primary/20"
                      : "bg-surface-subtle text-muted-foreground"
                )}
              >
                <Icon class="h-5 w-5" />
              </div>
            </div>
          </div>
        {/each}
      </div>

      <!-- Directory Scan Warnings (only when present) -->
      {#if warningCount > 0}
        <div class="surface-status-warning rounded-xl border px-4 py-3.5">
          <div class="flex items-start gap-3">
            <TriangleExclamationPoint class="mt-0.5 h-4 w-4 shrink-0" />
            <div class="min-w-0 flex-1 space-y-1.5">
              <p class="text-xs font-semibold">
                {i18n.t("overview.warnings")} ({warningCount})
              </p>
              <ul class="space-y-1 font-mono text-xs opacity-90">
                {#each directoryScan.errors.slice(0, 5) as err (err)}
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

      <!-- Recent Activity Feed -->
      <section class="surface-panel flex flex-col overflow-hidden rounded-xl">
        <div class="flex flex-wrap items-center justify-between gap-3 px-4 pt-4 pb-3 sm:px-5">
          <div class="flex items-center gap-2.5">
            <h2 class="text-base font-semibold tracking-tight text-foreground">
              {i18n.t("overview.recentLogs")}
            </h2>
            <span
              class="rounded-full bg-surface-subtle px-2.5 py-0.5 font-mono text-xs font-medium text-muted-foreground"
            >
              {i18n.t("dashboard.logCount", { count: logsPager.total })}
            </span>
          </div>
          <div class="flex w-full min-w-0 flex-wrap items-center justify-end gap-1.5 sm:w-auto">
            <Select
              value={selectedLogAction}
              onValueChange={(value) => onSetLogsAction(value === ALL_LOG_ACTIONS ? "" : value)}
              disabled={pending.logs}
              items={logActionItems}
            >
              <SelectTrigger
                size="sm"
                class="h-8 min-w-0 px-2.5 text-xs sm:w-44"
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
              variant="ghost"
              size="sm"
              class="h-8 gap-1.5 px-2.5 text-xs text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
              disabled={pending.logs}
              onclick={() => void onRefreshLogs(logsPager.page || 1)}
            >
              {#if pending.logs}
                <SpinnerIcon class="h-3.5 w-3.5" />
              {:else}
                <RefreshCw class="h-3.5 w-3.5" />
              {/if}
              <span>{i18n.t("sidebar.refreshTab", { tab: i18n.t("logs.title") })}</span>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              class="h-8 gap-1.5 px-2.5 text-xs text-destructive-muted hover:bg-destructive-soft hover:text-destructive-muted"
              disabled={clearDisabled}
              onclick={() => (clearDialogOpen = true)}
            >
              <Trash class="h-3.5 w-3.5" />
              <span>{i18n.t("dashboard.clearLogs")}</span>
            </Button>
          </div>
        </div>

        <div class="relative min-h-[16rem]">
          <ScrollArea bind:viewport={logsViewport} class={cn("max-h-[34rem]", pending.logs && "is-pending")}>
            <ul class="divide-y divide-border">
              {#each logs as log (log.id)}
                <li
                  class="surface-transition flex flex-col gap-1.5 px-4 py-3.5 hover:bg-surface-subtle/50 sm:px-5"
                >
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex min-w-0 items-center gap-2">
                      <span class="text-sm font-medium text-foreground">{log.action}</span>
                      <Badge
                        variant={log.status === "ok" ? "success" : log.status === "error" ? "destructive" : "secondary"}
                        class="px-2 py-0 text-[11px]"
                      >
                        {log.status}
                      </Badge>
                    </div>
                    <span class="shrink-0 font-mono text-xs text-foreground-subtle">
                      {formatTime(log.timestamp)}
                    </span>
                  </div>
                  <p class="break-all font-mono text-xs text-muted-foreground">
                    {log.targetPath || log.videoId || "-"}
                  </p>
                  {#if log.message}
                    <p class="break-all text-xs text-foreground-subtle">
                      {i18n.t("logs.details", { details: log.message })}
                    </p>
                  {/if}
                </li>
              {/each}
              {#if logs.length === 0}
                <li>
                  <EmptyPanel class="min-h-[14rem] border-0 bg-transparent" padded>
                    {logsAction
                      ? i18n.t("logs.emptyFiltered", { action: logsAction })
                      : i18n.t("logs.empty")}
                  </EmptyPanel>
                </li>
              {/if}
            </ul>
          </ScrollArea>
          {#if pending.logs}
            <PanelLoadingOverlay label={i18n.t("logs.refreshing")} />
          {/if}
        </div>

        <div class="px-2 pb-1">
          <PagerView pager={logsPager} onSetPage={onSetLogsPage} disabled={pending.logs} />
        </div>
      </section>
    </div>
  </div>

  <AlertDialog open={clearDialogOpen} onOpenChange={(open) => (clearDialogOpen = open)}>
    <AlertDialogContent size="sm">
      <AlertDialogHeader>
        <div class="flex items-center gap-3">
          <span
            class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-destructive-soft text-destructive-muted ring-1 ring-destructive-border"
          >
            <Trash class="h-4 w-4" aria-hidden="true" />
          </span>
          <AlertDialogTitle>{clearTitle}</AlertDialogTitle>
        </div>
      </AlertDialogHeader>
      <AlertDialogBody>
        <AlertDialogDescription>{clearDescription}</AlertDialogDescription>
      </AlertDialogBody>
      <AlertDialogFooter>
        <AlertDialogCancel disabled={pending.logs}>{i18n.t("common.cancel")}</AlertDialogCancel>
        <AlertDialogAction
          disabled={pending.logs}
          onclick={(event) => {
            event.preventDefault();
            confirmClearLogs();
          }}
        >
          {i18n.t("dashboard.clearLogsConfirm")}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</div>
