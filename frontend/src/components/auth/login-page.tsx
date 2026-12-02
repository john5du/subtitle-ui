"use client";

import Image from "next/image";
import { FormEvent, useState } from "react";
import { AlertCircle, ArrowRight, Contrast, Eye, EyeOff, KeyRound, Languages, Monitor, Moon, Sun } from "lucide-react";

import { APP_REPOSITORY_URL, APP_VERSION } from "@/lib/app-version";
import { useI18n } from "@/lib/i18n";
import { useTheme, type ThemePreference } from "@/lib/theme";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SpinnerIcon } from "@/components/subtitle-manager/shared/pending-state";

const THEME_CYCLE: ThemePreference[] = ["system", "light", "dark", "oled"];

function LoginUtilityBar() {
  const { locale, setLocale, t } = useI18n();
  const { theme, setTheme } = useTheme();

  const currentThemeLabel =
    theme === "light"
      ? t("theme.light")
      : theme === "dark"
        ? t("theme.dark")
        : theme === "oled"
          ? t("theme.oled")
          : t("theme.system");

  const nextTheme = THEME_CYCLE[(THEME_CYCLE.indexOf(theme) + 1) % THEME_CYCLE.length];
  const themeAriaLabel = `${t("sidebar.changeTheme")}: ${currentThemeLabel}`;
  const nextLocale = locale === "zh-CN" ? "en" : "zh-CN";
  const nextLocaleLabel = nextLocale === "zh-CN" ? t("locale.zh-CN") : t("locale.english");

  const themeIcon =
    theme === "light" ? (
      <Sun className="h-3.5 w-3.5" aria-hidden />
    ) : theme === "dark" ? (
      <Moon className="h-3.5 w-3.5" aria-hidden />
    ) : theme === "oled" ? (
      <Contrast className="h-3.5 w-3.5" aria-hidden />
    ) : (
      <Monitor className="h-3.5 w-3.5" aria-hidden />
    );

  return (
    <header className="relative z-20 flex w-full items-center justify-end gap-1.5 px-4 pt-[max(1rem,env(safe-area-inset-top))] sm:px-6 sm:pt-5">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-8 gap-1.5 rounded-full px-2.5 text-xs text-muted-foreground hover:bg-surface-subtle/80 hover:text-foreground"
        onClick={() => setLocale(nextLocale)}
        aria-label={`${t("locale.label")}: ${nextLocaleLabel}`}
        title={nextLocaleLabel}
      >
        <Languages className="h-3.5 w-3.5" aria-hidden />
        <span>{locale === "zh-CN" ? "EN" : "中文"}</span>
      </Button>

      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-8 gap-1.5 rounded-full px-2.5 text-xs text-muted-foreground hover:bg-surface-subtle/80 hover:text-foreground"
        onClick={() => setTheme(nextTheme)}
        aria-label={themeAriaLabel}
        title={themeAriaLabel}
      >
        {themeIcon}
        <span className="hidden sm:inline">{currentThemeLabel}</span>
      </Button>
    </header>
  );
}

export function LoginPage({
  onSubmitToken,
  initialError = ""
}: {
  onSubmitToken: (token: string) => Promise<void>;
  initialError?: string;
}) {
  const { t } = useI18n();
  const [token, setToken] = useState("");
  const [showToken, setShowToken] = useState(false);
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
    <div className="relative flex min-h-full flex-col overflow-hidden bg-background">
      {/* Subtle cinema ambient canvas */}
      <div className="login-ambient-grid pointer-events-none absolute inset-0" aria-hidden />
      <div
        className="pointer-events-none absolute -top-28 left-1/2 h-[380px] w-[680px] -translate-x-1/2 rounded-full bg-primary/[0.09] blur-[110px] dark:bg-primary/[0.15]"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute bottom-[-160px] left-1/2 h-[280px] w-[520px] -translate-x-1/2 rounded-full bg-primary/[0.05] blur-[100px] dark:bg-primary/[0.08]"
        aria-hidden
      />

      <LoginUtilityBar />

      <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-4 py-8 sm:px-6">
        <div className="animate-scale-in flex w-full max-w-[388px] flex-col items-center">
          {/* Floating Brand Lockup */}
          <div className="mb-7 flex flex-col items-center text-center">
            <div className="relative mb-4">
              <div
                className="pointer-events-none absolute -inset-3 rounded-3xl bg-primary/20 opacity-60 blur-xl dark:bg-primary/25 dark:opacity-75"
                aria-hidden
              />
              <div className="relative rounded-[18px] p-0.5 ring-1 ring-border/80">
                <Image
                  src="/icon.svg"
                  alt="Subtitle UI"
                  width={52}
                  height={52}
                  priority
                  className="h-[52px] w-[52px] rounded-2xl shadow-[0_10px_28px_rgb(15_23_42/0.16)] dark:shadow-[0_12px_32px_rgb(0_0_0/0.55)]"
                />
              </div>
            </div>

            <h1 className="text-xl font-semibold tracking-tight text-foreground">Subtitle UI</h1>

            {/* Subtle subtitle-bar motif echoing the brand icon */}
            <div className="mt-2.5 flex items-center gap-1.5" aria-hidden>
              <span className="h-[3px] w-5 rounded-full bg-primary/55" />
              <span className="h-[3px] w-7 rounded-full bg-primary/30" />
            </div>
          </div>

          {/* Minimal Frosted Sign-in Panel */}
          <form
            className="relative w-full overflow-hidden rounded-2xl border border-border bg-card/85 p-5 shadow-[var(--shadow-dialog)] backdrop-blur-xl sm:p-6"
            onSubmit={handleSubmit}
          >
            {/* Top specular hairline accent */}
            <div
              className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-primary/50 to-transparent"
              aria-hidden
            />

            <div className="space-y-2.5">
              <label htmlFor="admin-token" className="sr-only">
                {t("auth.tokenLabel")}
              </label>

              <div className="relative">
                <KeyRound
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-foreground-subtle"
                  aria-hidden
                />
                <Input
                  id="admin-token"
                  type={showToken ? "text" : "password"}
                  autoComplete="current-password"
                  autoFocus
                  value={token}
                  disabled={submitting}
                  aria-label={t("auth.tokenLabel")}
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? "login-error" : undefined}
                  placeholder={t("auth.tokenPlaceholder")}
                  className="h-11 rounded-xl bg-background/70 pl-10 pr-12 font-mono text-sm placeholder:font-sans sm:pr-10"
                  onChange={(event) => {
                    setToken(event.target.value);
                    if (error) {
                      setError("");
                    }
                  }}
                />
                <button
                  type="button"
                  disabled={submitting}
                  aria-label={showToken ? t("auth.hideToken") : t("auth.showToken")}
                  title={showToken ? t("auth.hideToken") : t("auth.showToken")}
                  onClick={() => setShowToken((prev) => !prev)}
                  className="surface-transition focus-ring-inset absolute top-1/2 right-0 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-foreground-subtle hover:bg-surface-subtle hover:text-foreground disabled:pointer-events-none disabled:opacity-50 sm:right-1.5"
                >
                  {showToken ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
                </button>
              </div>

              {error ? (
                <div
                  id="login-error"
                  role="alert"
                  className="surface-status-destructive animate-fade-in-fast flex items-start gap-2 rounded-xl border px-3 py-2 text-xs leading-relaxed"
                >
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                  <span>{error}</span>
                </div>
              ) : null}
            </div>

            <Button
              type="submit"
              disabled={submitting}
              className="group mt-4 h-11 w-full rounded-xl shadow-[0_6px_20px_rgb(86_83_204/0.24)] dark:shadow-[0_6px_22px_rgb(139_133_255/0.22)]"
            >
              {submitting ? (
                <span className="inline-flex items-center gap-2">
                  <SpinnerIcon className="h-4 w-4" />
                  {t("auth.submitting")}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5">
                  <span>{t("auth.submit")}</span>
                  <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden />
                </span>
              )}
            </Button>
          </form>

          {/* Quiet Version Footer */}
          <footer className="mt-7 flex items-center justify-center">
            <a
              href={APP_REPOSITORY_URL}
              target="_blank"
              rel="noreferrer"
              aria-label={t("sidebar.githubAria", { version: APP_VERSION })}
              className="surface-transition focus-ring rounded-md px-2 py-1 font-mono text-xs text-foreground-subtle hover:text-muted-foreground"
            >
              {`v${APP_VERSION}`}
            </a>
          </footer>
        </div>
      </div>
    </div>
  );
}
