<script lang="ts">
  import { useI18n } from "@/lib/i18n";
  import SpinnerIcon from "./spinner-icon.svelte";
  let { message }: { message: string } = $props();
  const i18n = useI18n();
</script>

<div class="overlay-scrim-strong fixed inset-0 z-[120] flex items-center justify-center">
  <div class="animate-scale-in mx-4 flex min-w-[280px] max-w-[420px] flex-col items-center gap-3.5 rounded-card border border-border bg-card px-6 py-7 text-center shadow-[var(--shadow-dialog)]">
    <SpinnerIcon class="h-6 w-6 text-primary" />
    <div class="space-y-1">
      <p class="text-sm font-medium text-foreground">{i18n.t("details.uploadingSubtitlesTitle")}</p>
      <p role="status" aria-live="polite" class="text-sm text-muted-foreground">
        {message || i18n.t("details.uploadingSubtitleFiles")}
      </p>
    </div>
  </div>
</div>
