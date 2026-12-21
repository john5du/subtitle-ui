<script lang="ts">
  import { Info } from "@lucide/svelte";

  import { useI18n } from "@/lib/i18n";
  import type { Subtitle } from "@/lib/types";
  import { cn } from "@/lib/utils";
  import { Button } from "@/components/ui/button";
  import {
    Dialog,
    DialogBody,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle
  } from "@/components/ui/dialog";

  import { getSubtitleSourceDetail, parseSourceDetailLines } from "./source-utils";

  type SubtitleSourceDetailButtonProps = {
    subtitle: Subtitle;
    sourceLabel: string;
    class?: string;
  };

  let { subtitle, sourceLabel, class: className }: SubtitleSourceDetailButtonProps = $props();

  const i18n = useI18n();
  let open = $state(false);
  const detail = $derived(getSubtitleSourceDetail(subtitle));
  const lines = $derived(parseSourceDetailLines(detail));
</script>

{#if detail && lines.length > 0}
  <Button
    type="button"
    variant="ghost"
    size="icon"
    class={cn("h-6 w-6 shrink-0 p-0 text-muted-foreground hover:text-foreground", className)}
    title={i18n.t("details.sourceDetail")}
    aria-label={i18n.t("details.sourceDetail")}
    onclick={() => {
      open = true;
    }}
  >
    <Info class="h-3.5 w-3.5" />
  </Button>
  <Dialog bind:open>
    <DialogContent size="sm">
      <DialogHeader>
        <div class="flex items-center gap-3 pr-10">
          <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-primary/20">
            <Info class="h-4 w-4" aria-hidden="true" />
          </span>
          <div class="min-w-0 flex-1">
            <DialogTitle class="pr-0">{i18n.t("details.sourceDetailTitle")}</DialogTitle>
            <DialogDescription class="truncate">{sourceLabel}</DialogDescription>
          </div>
        </div>
      </DialogHeader>
      <DialogBody>
        <div class="space-y-2">
          <p class="text-xs font-medium text-muted-foreground">
            {i18n.t("details.sourceDetail")}
          </p>
          <div class="surface-panel space-y-2 break-all rounded-xl p-3.5 font-mono text-xs leading-relaxed text-foreground">
            {#each lines as line, index (`${index}-${line.text}`)}
              {#if line.href}
                <a
                  href={line.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  class="block text-primary underline-offset-2 hover:underline"
                >
                  {line.text}
                </a>
              {:else}
                <p>{line.text}</p>
              {/if}
            {/each}
          </div>
        </div>
      </DialogBody>
    </DialogContent>
  </Dialog>
{/if}
