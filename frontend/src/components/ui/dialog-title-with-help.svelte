<script lang="ts">
  import type { Snippet } from "svelte";
  import DialogTitle from "./dialog-title.svelte";
  import DialogDescription from "./dialog-description.svelte";
  import DialogHelpTip from "./dialog-help-tip.svelte";
  import { cn } from "@/lib/utils";

  type Props = {
    title: string | Snippet;
    help: string;
    helpLabel?: string;
    description?: string;
    class?: string;
    srDescription?: boolean;
  };

  let {
    title,
    help,
    helpLabel,
    description,
    class: className,
    srDescription = true
  }: Props = $props();

  const a11yText = $derived(description ?? help);
</script>

<DialogTitle class={cn("flex items-center gap-1.5", className)}>
  <span class="min-w-0 [overflow-wrap:anywhere]">
    {#if typeof title === "string"}{title}{:else}{@render title()}{/if}
  </span>
  <DialogHelpTip text={help} label={helpLabel ?? help} />
</DialogTitle>
{#if srDescription}
  <DialogDescription class="sr-only">{a11yText}</DialogDescription>
{/if}
