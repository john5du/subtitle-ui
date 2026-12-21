<script lang="ts">
  import type { Snippet } from "svelte";
  import { DialogHelpTip } from "@/components/ui/dialog-help-tip";
  import { cn } from "@/lib/utils";

  let {
    children,
    help,
    class: className
  }: {
    children?: Snippet;
    help?: string;
    class?: string;
  } = $props();
</script>

<div class={cn("flex min-w-0 items-center gap-1.5", className)}>
  <p class="min-w-0 text-xs font-semibold text-foreground-muted">{@render children?.()}</p>
  {#if help}
    <DialogHelpTip text={help} />
  {/if}
</div>
