<script lang="ts">
  import { ExternalLink } from "@lucide/svelte";
  import { useI18n } from "@/lib/i18n";
  import { imdbTitleUrl, tmdbTitleUrl } from "@/lib/subtitle-manager/media-metadata";
  import type { MediaType } from "@/lib/types";
  import { buttonVariants } from "@/components/ui/button";
  import { cn } from "@/lib/utils";

  let { imdbId, tmdbId, mediaType }: { imdbId?: string; tmdbId?: string; mediaType: MediaType } = $props();
  const i18n = useI18n();
  const imdbUrl = $derived(imdbTitleUrl(imdbId));
  const tmdbUrl = $derived(tmdbTitleUrl(tmdbId, mediaType));
</script>

{#if imdbUrl || tmdbUrl}
  <div class="flex shrink-0 flex-wrap items-center gap-1 sm:gap-2">
    {#if imdbUrl}
      <a
        href={imdbUrl}
        target="_blank"
        rel="noreferrer"
        aria-label={i18n.t("common.openImdb")}
        class={cn(buttonVariants({ variant: "outline", size: "sm" }), "h-8 gap-1 px-1.5 text-xs sm:gap-1.5 sm:px-2")}
      >
        <span>{i18n.t("common.imdb")}</span>
        <ExternalLink class="h-3.5 w-3.5 text-muted-foreground" />
      </a>
    {/if}
    {#if tmdbUrl}
      <a
        href={tmdbUrl}
        target="_blank"
        rel="noreferrer"
        aria-label={i18n.t("common.openTmdb")}
        class={cn(buttonVariants({ variant: "outline", size: "sm" }), "h-8 gap-1 px-1.5 text-xs sm:gap-1.5 sm:px-2")}
      >
        <span>{i18n.t("common.tmdb")}</span>
        <ExternalLink class="h-3.5 w-3.5 text-muted-foreground" />
      </a>
    {/if}
  </div>
{/if}
