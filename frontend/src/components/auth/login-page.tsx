"use client";

import Image from "next/image";
import { FormEvent, useState } from "react";

import { APP_VERSION } from "@/lib/app-version";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SpinnerIcon } from "@/components/subtitle-manager/shared/pending-state";

export function LoginPage({
  onSubmitToken,
  initialError = ""
}: {
  onSubmitToken: (token: string) => Promise<void>;
  initialError?: string;
}) {
  const { t } = useI18n();
  const [token, setToken] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(initialError);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const value = token.trim();
    if (!value) {
      setError(t("auth.tokenRequired"));
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      await onSubmitToken(value);
    } catch (submitError) {
      const message = submitError instanceof Error ? submitError.message : t("auth.invalidToken");
      setError(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative flex min-h-full flex-col items-center overflow-hidden bg-background px-4 py-10">
      <div
        className="pointer-events-none absolute top-0 left-1/2 -z-0 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-primary/12 blur-3xl dark:bg-primary/15"
        aria-hidden
      />

      <form
        className="surface-panel relative z-10 my-auto flex w-full max-w-[420px] flex-col items-stretch gap-5 p-6 shadow-xl sm:p-8"
        onSubmit={handleSubmit}
      >
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/15 p-2 ring-1 ring-primary/25">
            <Image src="/icon.svg" alt="Subtitle UI" width={40} height={40} priority className="h-full w-full" />
          </div>
          <div className="min-w-0">
            <p className="text-base font-semibold tracking-tight text-foreground">Subtitle UI</p>
            <p className="font-mono text-xs text-muted-foreground">{`v${APP_VERSION}`}</p>
          </div>
        </div>

        <div className="space-y-1.5">
          <h1 className="text-xl font-semibold tracking-tight text-foreground">{t("auth.loginTitle")}</h1>
          <p className="text-sm text-muted-foreground">{t("auth.loginDescription")}</p>
        </div>

        <div className="space-y-2">
          <label htmlFor="admin-token" className="block text-sm font-medium text-foreground">
            {t("auth.tokenLabel")}
          </label>
          <Input
            id="admin-token"
            type="password"
            autoComplete="current-password"
            autoFocus
            value={token}
            disabled={submitting}
            aria-label={t("auth.tokenLabel")}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "login-error" : undefined}
            placeholder={t("auth.tokenPlaceholder")}
            className="w-full"
            onChange={(event) => setToken(event.target.value)}
          />
          {error ? (
            <p id="login-error" role="alert" className="text-sm text-destructive-muted">
              {error}
            </p>
          ) : null}
        </div>

        <Button type="submit" disabled={submitting} className="w-full shadow-sm">
          {submitting ? (
            <span className="inline-flex items-center gap-2">
              <SpinnerIcon className="h-4 w-4" />
              {t("auth.submitting")}
            </span>
          ) : (
            t("auth.submit")
          )}
        </Button>
      </form>
    </div>
  );
}
