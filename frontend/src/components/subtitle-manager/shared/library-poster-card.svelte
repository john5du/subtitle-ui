<script lang="ts">
  import type { Snippet } from "svelte";
  import { cn } from "@/lib/utils";
  import PosterThumbnail from "./poster-thumbnail.svelte";

  export type PosterBadgeTone = "default" | "warning" | "success";

  let {
    title,
    subtitle,
    posterUrl,
    badge,
    badgeTone = "default",
    status,
    ariaLabel,
    operationLocked,
    onOpen
  }: {
    title: string;
    subtitle?: string | number | null;
    posterUrl?: string;
    badge: string;
    badgeTone?: PosterBadgeTone;
    status?: Snippet;
    ariaLabel: string;
    operationLocked: boolean;
    onOpen: () => void;
  } = $props();

  const badgeClass = $derived(
    badgeTone === "warning" ? "poster-badge-warning" : badgeTone === "success" ? "poster-badge-success" : "poster-badge"
  );
</script>

<div class="flex w-full min-w-0 self-start flex-col">
  <button
    type="button"
    class="group focus-ring flex w-full min-w-0 flex-col rounded-xl text-left focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-55"
    aria-label={ariaLabel}
    disabled={operationLocked}
    onclick={onOpen}
  >
    <div class="cinema-poster-frame relative w-full overflow-hidden rounded-card bg-card">
      <PosterThumbnail
        src={posterUrl}
        class="aspect-[2/3] w-full rounded-none border-0"
        imageClass="h-full w-full"
        sizes="(max-width: 347px) 50vw, (max-width: 523px) 33vw, (max-width: 739px) 25vw, (max-width: 959px) 20vw, 220px"
      />
      <div
        class="poster-scrim pointer-events-none absolute inset-x-0 bottom-0 h-20"
        aria-hidden="true"
      ></div>
      {@render status?.()}
      <span
        class={cn(
          badgeClass,
          "absolute right-1.5 bottom-1.5 inline-flex max-w-[calc(100%-0.75rem)] items-center whitespace-nowrap rounded-full px-1.5 py-px sm:right-2 sm:bottom-2 sm:px-2.5 sm:py-0.5 font-mono text-[11px] font-medium leading-4 tabular-nums"
        )}
        aria-hidden="true"
      >
        {badge}
      </span>
    </div>

    <div class="flex w-full min-w-0 flex-col px-0.5 pt-1.5 lg:gap-0.5 lg:pt-2">
      <p
        class="line-clamp-2 min-w-0 wrap-anywhere text-[13px] font-medium leading-[1.3] sm:text-sm sm:leading-5 text-foreground"
        title={title}
      >
        {title || "-"}
      </p>
      {#if subtitle}
        <span class="font-mono text-xs text-muted-foreground tabular-nums">{subtitle}</span>
      {/if}
    </div>
  </button>
</div>
