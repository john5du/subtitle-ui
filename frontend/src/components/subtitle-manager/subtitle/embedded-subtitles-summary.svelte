<script lang="ts">
  import EmbeddedSubtitlesSummaryInner from "./embedded-subtitles-summary-inner.svelte";

  type EmbeddedSubtitlesSummaryProps = {
    videoId: string | undefined;
    jellyfinEnabled: boolean;
  };

  let { videoId, jellyfinEnabled }: EmbeddedSubtitlesSummaryProps = $props();
</script>

{#if videoId && jellyfinEnabled}
  {#key `${videoId}:${jellyfinEnabled}`}
    <EmbeddedSubtitlesSummaryInner {videoId} {jellyfinEnabled} />
  {/key}
{/if}
