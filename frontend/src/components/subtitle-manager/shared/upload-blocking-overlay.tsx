import { useI18n } from "@/lib/i18n";

import { SpinnerIcon } from "./pending-state";

export function UploadBlockingOverlay({ message }: { message: string }) {
  const { t } = useI18n();
  return (
    <div className="overlay-scrim-strong fixed inset-0 z-[120] flex items-center justify-center backdrop-blur-sm">
      <div className="animate-scale-in mx-4 flex min-w-[280px] max-w-[420px] flex-col items-center gap-3.5 rounded-2xl border border-border/90 bg-card px-6 py-7 text-center shadow-[var(--shadow-dialog)]">
        <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/20">
          <SpinnerIcon className="h-5 w-5" />
        </span>
        <div className="space-y-1">
          <p className="text-sm font-semibold text-foreground">{t("details.uploadingSubtitlesTitle")}</p>
          <p role="status" aria-live="polite" className="text-sm text-muted-foreground">
            {message || t("details.uploadingSubtitleFiles")}
          </p>
        </div>
      </div>
    </div>
  );
}
