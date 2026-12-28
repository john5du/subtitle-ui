<script lang="ts">
  import type { Snippet } from "svelte";
  import { Badge } from "@/components/ui/badge";
  import { sameDisplayText } from "@/lib/subtitle-manager/media-metadata";

  let {
    title,
    fullTitle = title,
    secondaryTitle,
    year,
    path,
    children
  }: {
    title: string;
    fullTitle?: string;
    secondaryTitle?: string;
    year?: string;
    path?: string;
    children: Snippet;
  } = $props();
</script>

<div class="min-w-0 space-y-1 xl:space-y-1.5">
  <h1
    class="line-clamp-2 wrap-anywhere font-display text-xl font-semibold leading-tight text-foreground sm:text-2xl xl:text-3xl"
    title={fullTitle}
  >
    {title}
  </h1>
  {#if secondaryTitle && !sameDisplayText(secondaryTitle, title)}
    <p class="truncate text-sm text-muted-foreground" title={secondaryTitle}>{secondaryTitle}</p>
  {/if}
  <div class="flex flex-wrap items-center gap-x-1.5 gap-y-1 tabular-nums max-sm:[&>div]:px-2">
    {#if year}
      <Badge variant="secondary" class="font-mono">{year}</Badge>
    {/if}
    {@render children()}
  </div>
  {#if path && !sameDisplayText(path, title)}
    <p class="truncate font-mono text-xs text-foreground-subtle" title={path}>{path}</p>
  {/if}
</div>
