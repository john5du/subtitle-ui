<script lang="ts">
  import { CircleExclamationPoint, ArrowRight, Eye, EyeOff, KeyRound, Languages, Monitor, Moon, Sun } from "@lucide/svelte";
  import { untrack } from "svelte";

  import { APP_REPOSITORY_URL, APP_VERSION } from "@/lib/app-version";
  import { useI18n, type Locale } from "@/lib/i18n";
  import { useTheme, type ThemePreference } from "@/lib/theme";
  import { Button } from "@/components/ui/button";
  import { Input } from "@/components/ui/input";
  import { SpinnerIcon } from "@/components/subtitle-manager/shared/pending-state";

  const THEME_CYCLE: ThemePreference[] = ["system", "light", "dark"];

  let {
    onSubmitToken,
    initialError = ""
  }: {
    onSubmitToken: (token: string) => Promise<void>;
    initialError?: string;
  } = $props();

  const i18n = useI18n();
  const theme = useTheme();

  let token = $state("");
  let showToken = $state(false);
  let submitting = $state(false);
  let error = $state(untrack(() => initialError));

  const currentThemeLabel = $derived(
    theme.theme === "light"
      ? i18n.t("theme.light")
      : theme.theme === "dark"
        ? i18n.t("theme.dark")
        : i18n.t("theme.system")
  );
  const nextTheme = $derived(
    THEME_CYCLE[(THEME_CYCLE.indexOf(theme.theme) + 1) % THEME_CYCLE.length]
  );
  const themeAriaLabel = $derived(`${i18n.t("sidebar.changeTheme")}: ${currentThemeLabel}`);
  const nextLocale = $derived<Locale>(i18n.locale === "zh-CN" ? "en" : "zh-CN");
  const nextLocaleLabel = $derived(
    nextLocale === "zh-CN" ? i18n.t("locale.zh-CN") : i18n.t("locale.english")
  );

  async function handleSubmit(event: SubmitEvent) {
    event.preventDefault();
    const value = token.trim();
    if (!value) {
      error = i18n.t("auth.tokenRequired");
      return;
    }
    submitting = true;
    error = "";
    try {
      await onSubmitToken(value);
    } catch (submitError) {
      error = submitError instanceof Error ? submitError.message : i18n.t("auth.invalidToken");
    } finally {
      submitting = false;
    }
  }
</script>

<div class="relative flex min-h-full flex-col overflow-hidden bg-background">
  <!-- Subtle cinema ambient canvas -->
  <div class="login-ambient-grid pointer-events-none absolute inset-0" aria-hidden="true"></div>
  <div
    class="pointer-events-none absolute -top-28 left-1/2 h-[380px] w-[680px] -translate-x-1/2 rounded-full bg-primary/[0.09] blur-[110px] dark:bg-primary/[0.15]"
    aria-hidden="true"
  ></div>
  <div
    class="pointer-events-none absolute bottom-[-160px] left-1/2 h-[280px] w-[520px] -translate-x-1/2 rounded-full bg-primary/[0.05] blur-[100px] dark:bg-primary/[0.08]"
    aria-hidden="true"
  ></div>

  <header
    class="relative z-20 flex w-full items-center justify-end gap-1.5 px-4 pt-[max(1rem,env(safe-area-inset-top))] sm:px-6 sm:pt-5"
  >
    <Button
      type="button"
      variant="ghost"
      size="sm"
      class="h-8 gap-1.5 rounded-full px-2.5 text-xs text-muted-foreground hover:bg-surface-subtle/80 hover:text-foreground"
      onclick={() => i18n.setLocale(nextLocale)}
      aria-label={`${i18n.t("locale.label")}: ${nextLocaleLabel}`}
      title={nextLocaleLabel}
    >
      <Languages class="h-3.5 w-3.5" aria-hidden="true" />
      <span>{i18n.locale === "zh-CN" ? "EN" : "中文"}</span>
    </Button>

    <Button
      type="button"
      variant="ghost"
      size="sm"
      class="h-8 gap-1.5 rounded-full px-2.5 text-xs text-muted-foreground hover:bg-surface-subtle/80 hover:text-foreground"
      onclick={() => theme.setTheme(nextTheme)}
      aria-label={themeAriaLabel}
      title={themeAriaLabel}
    >
      {#if theme.theme === "light"}
        <Sun class="h-3.5 w-3.5" aria-hidden="true" />
      {:else if theme.theme === "dark"}
        <Moon class="h-3.5 w-3.5" aria-hidden="true" />
      {:else}
        <Monitor class="h-3.5 w-3.5" aria-hidden="true" />
      {/if}
      <span class="hidden sm:inline">{currentThemeLabel}</span>
    </Button>
  </header>

  <div class="relative z-10 flex flex-1 flex-col items-center justify-center px-4 py-8 sm:px-6">
    <div class="animate-scale-in flex w-full max-w-[388px] flex-col items-center">
      <!-- Floating Brand Lockup -->
      <div class="mb-7 flex flex-col items-center text-center">
        <div class="relative mb-4">
          <div
            class="pointer-events-none absolute -inset-3 rounded-3xl bg-primary/20 opacity-60 blur-xl dark:bg-primary/25 dark:opacity-75"
            aria-hidden="true"
          ></div>
          <div class="relative rounded-[18px] p-0.5 ring-1 ring-border/80">
            <img
              src="/icon.svg"
              alt="Subtitle UI"
              width={52}
              height={52}
              class="h-[52px] w-[52px] rounded-2xl shadow-[0_10px_28px_rgb(15_23_42/0.16)] dark:shadow-[0_12px_32px_rgb(0_0_0/0.55)]"
            />
          </div>
        </div>

        <h1 class="text-xl font-semibold tracking-tight text-foreground">Subtitle UI</h1>

        <!-- Subtle subtitle-bar motif echoing the brand icon -->
        <div class="mt-2.5 flex items-center gap-1.5" aria-hidden="true">
          <span class="h-[3px] w-5 rounded-full bg-primary/55"></span>
          <span class="h-[3px] w-7 rounded-full bg-primary/30"></span>
        </div>
      </div>

      <!-- Minimal Frosted Sign-in Panel -->
      <form
        class="relative w-full overflow-hidden rounded-2xl border border-border bg-card/85 p-5 shadow-[var(--shadow-dialog)] backdrop-blur-xl sm:p-6"
        onsubmit={handleSubmit}
      >
        <!-- Top specular hairline accent -->
        <div
          class="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-primary/50 to-transparent"
          aria-hidden="true"
        ></div>

        <div class="space-y-2.5">
          <label for="admin-token" class="sr-only">
            {i18n.t("auth.tokenLabel")}
          </label>

          <div class="relative">
            <KeyRound
              class="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-foreground-subtle"
              aria-hidden="true"
            />
            <Input
              id="admin-token"
              type={showToken ? "text" : "password"}
              autocomplete="current-password"
              autofocus
              value={token}
              disabled={submitting}
              aria-label={i18n.t("auth.tokenLabel")}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "login-error" : undefined}
              placeholder={i18n.t("auth.tokenPlaceholder")}
              class="h-11 rounded-xl bg-background/70 pl-10 pr-12 font-mono text-sm placeholder:font-sans sm:pr-10"
              oninput={(event) => {
                token = event.currentTarget.value;
                if (error) {
                  error = "";
                }
              }}
            />
            <button
              type="button"
              disabled={submitting}
              aria-label={showToken ? i18n.t("auth.hideToken") : i18n.t("auth.showToken")}
              title={showToken ? i18n.t("auth.hideToken") : i18n.t("auth.showToken")}
              onclick={() => (showToken = !showToken)}
              class="surface-transition focus-ring-inset absolute top-1/2 right-0 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-foreground-subtle hover:bg-surface-subtle hover:text-foreground disabled:pointer-events-none disabled:opacity-50 sm:right-1.5"
            >
              {#if showToken}
                <EyeOff class="h-4 w-4" aria-hidden="true" />
              {:else}
                <Eye class="h-4 w-4" aria-hidden="true" />
              {/if}
            </button>
          </div>

          {#if error}
            <div
              id="login-error"
              role="alert"
              class="surface-status-destructive animate-fade-in-fast flex items-start gap-2 rounded-xl border px-3 py-2 text-xs leading-relaxed"
            >
              <CircleExclamationPoint class="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          {/if}
        </div>

        <Button
          type="submit"
          disabled={submitting}
          class="group mt-4 h-11 w-full rounded-xl shadow-[0_6px_20px_rgb(0_0_0/0.16)] dark:shadow-[0_6px_22px_rgb(255_255_255/0.12)]"
        >
          {#if submitting}
            <span class="inline-flex items-center gap-2">
              <SpinnerIcon class="h-4 w-4" />
              {i18n.t("auth.submitting")}
            </span>
          {:else}
            <span class="inline-flex items-center gap-1.5">
              <span>{i18n.t("auth.submit")}</span>
              <ArrowRight
                class="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </span>
          {/if}
        </Button>
      </form>

      <!-- Quiet Version Footer -->
      <footer class="mt-7 flex items-center justify-center">
        <a
          href={APP_REPOSITORY_URL}
          target="_blank"
          rel="noreferrer"
          aria-label={i18n.t("sidebar.githubAria", { version: APP_VERSION })}
          class="surface-transition focus-ring rounded-md px-2 py-1 font-mono text-xs text-foreground-subtle hover:text-muted-foreground"
        >
          {`v${APP_VERSION}`}
        </a>
      </footer>
    </div>
  </div>
</div>
