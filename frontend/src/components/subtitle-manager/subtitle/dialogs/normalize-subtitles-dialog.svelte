<script lang="ts">
  import { ArrowRight, ArrowRightLeft, CaseSensitive, Check, CornerDownRight, Languages, TriangleExclamationPoint } from "@lucide/svelte";

  import { useI18n } from "@/lib/i18n";
  import { requestPayload } from "@/lib/subtitle-manager/api-client";
  import { emitToast } from "@/lib/toast";
  import type {
    SubtitleNormalizeApplyItem,
    SubtitleNormalizeApplyResult,
    SubtitleNormalizeItem,
    SubtitleNormalizePlan
  } from "@/lib/types";
  import { Button } from "@/components/ui/button";
  import {
    Dialog,
    DialogBody,
    DialogContent,
    DialogFooter,
    DialogHeader
  } from "@/components/ui/dialog";
  import { DialogHelpTip } from "@/components/ui/dialog-help-tip";
  import { DialogTitleWithHelp } from "@/components/ui/dialog-title-with-help";
  import { ScrollArea } from "@/components/ui/scroll-area";
  import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

  import { InlinePending, SpinnerIcon } from "../../shared/pending-state";
  import type { NormalizeDialogScope, NormalizeSubtitlesDialogProps } from "./normalize-subtitles-types";

  let { open, onOpenChange, scope, onApplied }: NormalizeSubtitlesDialogProps = $props();

  const i18n = useI18n();
  let loading = $state(false);
  let applying = $state(false);
  let error = $state("");
  let items = $state<SubtitleNormalizeItem[]>([]);
  let selected = $state<Record<string, boolean>>({});
  let statusPopoverKey = $state<string | null>(null);

  function itemKey(item: SubtitleNormalizeItem) {
    return `${item.videoId}::${item.subtitleId}`;
  }

  $effect.pre(() => {
    if (!open && statusPopoverKey !== null) {
      statusPopoverKey = null;
    }
  });

  function handleOpenChange(next: boolean) {
    if (!next && applying) return;
    onOpenChange(next);
  }

  $effect(() => {
    const isOpen = open;
    const currentScope = scope;
    if (!isOpen || !currentScope) {
      return;
    }
    let cancelled = false;
    const targetScope: NormalizeDialogScope = currentScope;

    async function loadPlan(activeScope: NormalizeDialogScope) {
      loading = true;
      error = "";
      items = [];
      selected = {};
      statusPopoverKey = null;
      try {
        let plan: SubtitleNormalizePlan;
        if (activeScope.kind === "video") {
          plan = await requestPayload<SubtitleNormalizePlan>(
            `/api/videos/${encodeURIComponent(activeScope.videoId)}/subtitles/normalize/plan`,
            { method: "POST" }
          );
        } else {
          plan = await requestPayload<SubtitleNormalizePlan>(`/api/tv/series/subtitles/normalize/plan`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              path: activeScope.path || "",
              key: activeScope.key || "",
              season: activeScope.season
            })
          });
        }
        if (cancelled) return;
        const nextItems = Array.isArray(plan?.items) ? plan.items : [];
        items = nextItems;
        const nextSelected: Record<string, boolean> = {};
        for (const item of nextItems) {
          nextSelected[itemKey(item)] = item.status === "rename";
        }
        selected = nextSelected;
      } catch (err) {
        if (cancelled) return;
        error = err instanceof Error ? err.message : String(err);
      } finally {
        if (!cancelled) loading = false;
      }
    }

    void loadPlan(targetScope);
    return () => {
      cancelled = true;
    };
  });

  const renameable = $derived(items.filter((item) => item.status === "rename"));
  const selectedCount = $derived(renameable.filter((item) => selected[itemKey(item)]).length);

  function toggleAll(checked: boolean) {
    const next = { ...selected };
    for (const item of renameable) {
      next[itemKey(item)] = checked;
    }
    selected = next;
  }

  async function handleApply() {
    const currentScope = scope;
    if (!currentScope || selectedCount === 0) return;
    const payloadItems: SubtitleNormalizeApplyItem[] = renameable
      .filter((item) => selected[itemKey(item)])
      .map((item) => ({
        videoId: item.videoId,
        subtitleId: item.subtitleId,
        toPath: item.toPath
      }));
    if (payloadItems.length === 0) return;

    applying = true;
    error = "";
    try {
      let result: SubtitleNormalizeApplyResult;
      if (currentScope.kind === "video") {
        result = await requestPayload<SubtitleNormalizeApplyResult>(
          `/api/videos/${encodeURIComponent(currentScope.videoId)}/subtitles/normalize/apply`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ items: payloadItems })
          }
        );
      } else {
        result = await requestPayload<SubtitleNormalizeApplyResult>(`/api/tv/series/subtitles/normalize/apply`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            path: currentScope.path || "",
            key: currentScope.key || "",
            season: currentScope.season,
            items: payloadItems
          })
        });
      }
      emitToast({
        level: result.failed > 0 ? "error" : "success",
        message: i18n.t("normalize.applySummary", {
          renamed: String(result.renamed ?? 0),
          skipped: String(result.skipped ?? 0),
          failed: String(result.failed ?? 0)
        })
      });
      await onApplied?.();
      onOpenChange(false);
    } catch (err) {
      error = err instanceof Error ? err.message : String(err);
    } finally {
      applying = false;
    }
  }

  type StatusIconKind = "languages" | "arrow" | "check" | "warning";

  function statusMeta(item: SubtitleNormalizeItem): { label: string; iconKind: StatusIconKind; className: string } {
    const bilingual = item.reason === "bilingual detected";
    switch (item.status) {
      case "rename":
        return {
          label: bilingual ? `${i18n.t("normalize.status.rename")} (${i18n.t("normalize.reason.bilingual")})` : i18n.t("normalize.status.rename"),
          iconKind: bilingual ? "languages" : "arrow",
          className: bilingual ? "text-primary" : "text-foreground"
        };
      case "noop":
        return {
          label: i18n.t("normalize.status.noop"),
          iconKind: "check",
          className: "text-success"
        };
      case "skip_conflict":
        return {
          label: item.reason ? `${i18n.t("normalize.status.conflict")}: ${item.reason}` : i18n.t("normalize.status.conflict"),
          iconKind: "warning",
          className: "text-warning"
        };
      default:
        return {
          label: item.status,
          iconKind: "warning",
          className: "text-muted-foreground"
        };
    }
  }
</script>

{#snippet targetName(item: SubtitleNormalizeItem)}
  <span
    class="block min-w-0 wrap-anywhere"
    title={item.toLabel ? `${item.toFileName} (${item.toLabel})` : item.toFileName}
  >
    {item.toFileName}
    {#if item.toLabel}
      <span class="ml-1 text-muted-foreground">({item.toLabel})</span>
    {/if}
  </span>
{/snippet}

<Dialog {open} onOpenChange={handleOpenChange}>
  <DialogContent size="lg">
    <DialogHeader>
      <div class="flex items-center gap-2.5 pr-10">
        <CaseSensitive class="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <div class="min-w-0 flex-1">
          <DialogTitleWithHelp title={i18n.t("normalize.title")} help={i18n.t("normalize.description")} class="pr-0" />
        </div>
      </div>
    </DialogHeader>

    <DialogBody class="gap-2 overflow-hidden pb-0 sm:pb-0">
      {#if loading}
        <div class="flex flex-1 items-center justify-center">
          <InlinePending label={i18n.t("normalize.loading")} />
        </div>
      {/if}

      {#if error}
        <div role="alert" class="surface-status-destructive max-h-32 shrink-0 overflow-y-auto wrap-anywhere rounded-lg border px-3 py-2 text-sm">{error}</div>
      {/if}

      {#if !loading && !error && items.length === 0}
        <p class="m-auto text-center text-sm text-muted-foreground">
          {i18n.t("normalize.empty")}
        </p>
      {/if}

      {#if !loading && items.length > 0}
        <div class="flex shrink-0 flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            class="h-8 px-3 text-xs"
            disabled={renameable.length === 0 || applying}
            onclick={() => toggleAll(!(renameable.length > 0 && selectedCount === renameable.length))}
          >
            {renameable.length > 0 && selectedCount === renameable.length
              ? i18n.t("tv.batchDeleteClearSelection")
              : i18n.t("tv.batchDeleteSelectAll")}
          </Button>
          <span role="status" class="ml-auto min-w-0 flex-1 text-right text-xs text-muted-foreground tabular-nums">
            <span class="block font-medium text-foreground sm:mr-3 sm:inline">
              {i18n.t("normalize.selectRenames", { count: String(selectedCount) })}
            </span>
            {i18n.t("normalize.counts", {
              total: String(items.length),
              rename: String(renameable.length)
            })}
          </span>
        </div>

        <ScrollArea class="-mx-3 flex-1">
          <Table class="w-full table-fixed" containerClass="overflow-visible rounded-none border-0">
            <TableHeader>
              <TableRow>
                <TableHead class="w-11" />
                <TableHead class="px-1.5 sm:px-3">
                  <span class="flex items-center gap-1.5">
                    {i18n.t("normalize.from")}
                    <ArrowRight class="size-3.5 shrink-0 sm:hidden" aria-hidden="true" />
                    <span class="sm:hidden">{i18n.t("normalize.to")}</span>
                  </span>
                </TableHead>
                <TableHead class="hidden sm:table-cell">{i18n.t("normalize.to")}</TableHead>
                <TableHead class="w-12 text-center" title={i18n.t("normalize.statusLabel")}>
                  <span class="sr-only">{i18n.t("normalize.statusLabel")}</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {#each items as item (itemKey(item))}
                {const key = $derived(itemKey(item))}
                {const canSelect = $derived(item.status === "rename")}
                {const checked = $derived(Boolean(selected[key]))}
                {const status = $derived(statusMeta(item))}
                <TableRow data-state={checked ? "selected" : undefined}>
                  <TableCell class="w-11 p-0">
                    <label class="flex min-h-11 items-center justify-center">
                      <input
                        aria-label={item.fromFileName}
                        type="checkbox"
                        class="h-4 w-4 accent-primary"
                        checked={checked}
                        disabled={!canSelect || applying}
                        onchange={(event) => {
                          selected = {
                            ...selected,
                            [key]: event.currentTarget.checked
                          };
                        }}
                      />
                    </label>
                  </TableCell>
                  <TableCell class="min-w-0 overflow-hidden px-1.5 font-mono text-xs sm:px-3">
                    <span class="block wrap-anywhere max-sm:text-muted-foreground" title={item.fromFileName}>
                      {item.fromFileName}
                    </span>
                    <div class="mt-1.5 flex items-start gap-1.5 sm:hidden">
                      <CornerDownRight class="mt-px size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                      {@render targetName(item)}
                    </div>
                  </TableCell>
                  <TableCell class="hidden min-w-0 overflow-hidden font-mono text-xs sm:table-cell">
                    {@render targetName(item)}
                  </TableCell>
                  <TableCell class="w-12 px-0 text-center">
                    <DialogHelpTip
                      variant="status"
                      text={status.label}
                      class={status.className}
                      open={statusPopoverKey === key}
                      onOpenChange={(next) => {
                        if (next) {
                          statusPopoverKey = key;
                        } else if (statusPopoverKey === key) {
                          statusPopoverKey = null;
                        }
                      }}
                    >
                      {#snippet icon()}
                        {#if status.iconKind === "languages"}
                          <Languages class="h-4 w-4 shrink-0" aria-hidden="true" />
                        {:else if status.iconKind === "arrow"}
                          <ArrowRightLeft class="h-4 w-4 shrink-0" aria-hidden="true" />
                        {:else if status.iconKind === "check"}
                          <Check class="h-4 w-4 shrink-0" aria-hidden="true" />
                        {:else}
                          <TriangleExclamationPoint class="h-4 w-4 shrink-0" aria-hidden="true" />
                        {/if}
                      {/snippet}
                    </DialogHelpTip>
                  </TableCell>
                </TableRow>
              {/each}
            </TableBody>
          </Table>
        </ScrollArea>
      {/if}

      {#if applying}
        <p class="shrink-0 pb-3 text-xs text-muted-foreground">{i18n.t("normalize.applying")}</p>
      {/if}
    </DialogBody>

    <DialogFooter>
      <Button type="button" variant="outline" disabled={applying} onclick={() => onOpenChange(false)}>
        {i18n.t("common.cancel")}
      </Button>
      <Button
        type="button"
        variant="default"
        disabled={loading || applying || selectedCount === 0}
        onclick={() => void handleApply()}
      >
        {#if applying}
          <SpinnerIcon class="h-4 w-4" />
        {/if}
        {applying ? i18n.t("normalize.applying") : i18n.t("normalize.apply", { count: String(selectedCount) })}
      </Button>
    </DialogFooter>
  </DialogContent>
</Dialog>
