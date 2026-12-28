<script lang="ts">
  import { CloudUpload, Play, Search } from "@lucide/svelte";

  import { Button } from "@/components/ui/button";
  import { useI18n } from "@/lib/i18n";

  import { SpinnerIcon } from "../shared/pending-state";
  import type { SubtitleWorkspaceProps } from "../types";
  import type { SubtitleFileWorkflow } from "./use-subtitle-file-workflow.svelte.ts";

  let { workflow, workspace, buttonClass }: {
    workflow: SubtitleFileWorkflow;
    workspace: SubtitleWorkspaceProps;
    buttonClass: string;
  } = $props();

  const i18n = useI18n();
  const isMovie = $derived(workspace.selectedVideo?.mediaType === "movie");
  const iconClass = $derived(isMovie ? "h-4 w-4" : "h-3.5 w-3.5");
</script>

<Button
  type="button"
  size="sm"
  class={buttonClass}
  disabled={workspace.busy || (!isMovie && workflow.zipLoading)}
  onclick={() => workflow.setActionDialog("download")}
>
  {#if workflow.downloadPending}
    <SpinnerIcon class={iconClass} />
  {:else}
    <Search class={iconClass} aria-hidden="true" />
  {/if}
  <span>{workflow.downloadPending ? i18n.t("download.downloading") : i18n.t("details.searchSubhd")}</span>
</Button>

<Button
  type="button"
  size="sm"
  variant="outline"
  class={buttonClass}
  disabled={workspace.busy || workflow.zipLoading}
  onclick={workflow.openUploadPicker}
>
  {#if workflow.uploadPending || workflow.zipLoading}
    <SpinnerIcon class={iconClass} />
  {:else}
    <CloudUpload class={iconClass} aria-hidden="true" />
  {/if}
  <span>{workflow.uploadPending ? workspace.uploadingMessage || i18n.t("details.uploading") : i18n.t("details.uploadSubtitle")}</span>
</Button>

{#if workflow.canPlayPreview}
  <Button
    type="button"
    size="sm"
    variant="outline"
    class={buttonClass}
    disabled={workspace.busy}
    onclick={() => workflow.setActionDialog("preview")}
  >
    <Play class={iconClass} aria-hidden="true" />
    <span>{i18n.t("common.playPreview")}</span>
  </Button>
{/if}
