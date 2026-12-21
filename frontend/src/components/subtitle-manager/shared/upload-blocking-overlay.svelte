<script lang="ts">
  import { useI18n } from "@/lib/i18n";
  import SpinnerIcon from "./spinner-icon.svelte";
  let { message }: { message: string } = $props();
  const i18n = useI18n();
</script>

<div class="overlay-scrim-strong fixed inset-0 z-[120] flex items-center justify-center backdrop-blur-sm">
  <div class="animate-scale-in mx-4 flex min-w-[280px] max-w-[420px] flex-col items-center gap-3.5 rounded-2xl border border-border/90 bg-card px-6 py-7 text-center shadow-[var(--shadow-dialog)]">
    <span class="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/20">
      <SpinnerIcon class="h-5 w-5" />
    </span>
    <div class="space-y-1">
      <p class="text-sm font-semibold text-foreground">{i18n.t("details.uploadingSubtitlesTitle")}</p>
      <p role="status" aria-live="polite" class="text-sm text-muted-foreground">
        {message || i18n.t("details.uploadingSubtitleFiles")}
      </p>
    </div>
  </div>
</div>
