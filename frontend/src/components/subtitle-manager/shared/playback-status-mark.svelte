<script lang="ts">
  import { Check, Clock } from "@lucide/svelte";
  import Badge from "@/components/ui/badge.svelte";
  import { useI18n } from "@/lib/i18n";
  import type { VideoPlayback } from "@/lib/types";
  import { cn } from "@/lib/utils";
  import { playbackStatus } from "./playback-status-mark.ts";

  let {
    playback,
    variant,
    class: className
  }: { playback?: VideoPlayback | null; variant: "overlay" | "pill"; class?: string } = $props();

  const i18n = useI18n();
  const status = $derived(playbackStatus(playback));
  const label = $derived(status === "played" ? i18n.t("playback.played") : i18n.t("playback.inProgress"));
</script>

{#if variant === "pill"}
  {#if status}
    <Badge variant={status === "played" ? "success" : "warning"} class={cn("rounded-full", className)}>
      {label}
    </Badge>
  {/if}
{:else if status}
  <span
    class={cn(
      "absolute top-1.5 left-1.5 flex h-5 w-5 items-center justify-center rounded-full shadow-sm",
      status === "played" ? "bg-success text-success-foreground" : "bg-warning text-warning-foreground",
      className
    )}
    aria-label={label}
    title={label}
  >
    {#if status === "played"}
      <Check class="h-3 w-3" aria-hidden="true" />
    {:else}
      <Clock class="h-3 w-3" aria-hidden="true" />
    {/if}
  </span>
{/if}
