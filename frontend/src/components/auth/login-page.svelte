<script lang="ts">
  import { CircleExclamationPoint, Eye, EyeOff, KeyRound, Languages, Monitor, Moon, Sun } from "@lucide/svelte";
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

<div class="flex h-full flex-col overflow-y-auto bg-background text-foreground">
  <header
    class="flex w-full items-center justify-end gap-1.5 px-4 pt-[max(1rem,env(safe-area-inset-top))] sm:px-6 sm:pt-5"
  >
    <Button
      type="button"
      variant="ghost"
      size="sm"
      class="h-8 gap-1.5 px-3 text-xs text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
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
      class="h-8 gap-1.5 px-3 text-xs text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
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

  <div class="flex flex-1 items-center justify-center px-4 py-6 sm:px-6 sm:py-10">
    <div class="grid w-full max-w-sm grid-cols-1 items-center gap-6 md:max-w-3xl md:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] md:gap-12">
      <!-- Editorial screening-room identity -->
      <div class="flex items-center gap-3 md:flex-col md:items-start md:gap-4">
        <img
          src="/icon.svg"
          alt=""
          width={48}
          height={48}
          class="size-10 shrink-0 rounded-xl md:size-12 border border-border bg-card"
        />

        <div class="min-w-0 space-y-2">
          <h1 class="min-w-0 break-words font-display text-2xl font-semibold text-foreground md:text-4xl">
            Subtitle UI
          </h1>
          <div class="hidden h-px w-14 bg-border md:block" aria-hidden="true"></div>
        </div>

        <footer class="ml-auto md:ml-0 md:pt-1">
          <a
            href={APP_REPOSITORY_URL}
            target="_blank"
            rel="noreferrer"
            aria-label={i18n.t("sidebar.githubAria", { version: APP_VERSION })}
            class="surface-transition focus-ring inline-block rounded-sm font-mono text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            {`v${APP_VERSION}`}
          </a>
        </footer>
      </div>

      <!-- Spore grained sign-in well -->
      <form
        class="surface-panel spore-grained w-full p-6 sm:p-7"
        onsubmit={handleSubmit}
      >
        <div class="space-y-2">
          <label for="admin-token" class="block text-sm font-medium text-foreground">
            {i18n.t("auth.tokenLabel")}
          </label>

          <div class="relative">
            <KeyRound
              class="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground"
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
              class="h-10 lg:h-11 bg-background pl-10 pr-12 font-mono text-sm placeholder:font-sans"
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
              class="surface-transition focus-ring-inset absolute top-1/2 right-1.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center whitespace-nowrap rounded-full text-muted-foreground hover:bg-surface-subtle hover:text-foreground disabled:cursor-not-allowed disabled:opacity-55"
            >
              {#if showToken}
                <EyeOff class="h-4 w-4" aria-hidden="true" />
              {:else}
                <Eye class="h-4 w-4" aria-hidden="true" />
              {/if}
            </button>
          </div>

          <div class="empty:hidden">
            {#if error}
              <div
                id="login-error"
                role="alert"
                class="surface-status-destructive animate-fade-in-fast mt-1 flex items-start gap-2 rounded-lg border px-3 py-2 text-xs leading-relaxed"
              >
                <CircleExclamationPoint class="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            {/if}
          </div>
        </div>

        <Button
          type="submit"
          disabled={submitting}
          class="mt-5 h-10 w-full lg:h-11"
        >
          {#if submitting}
            <SpinnerIcon class="h-4 w-4" />
            <span>{i18n.t("auth.submitting")}</span>
          {:else}
            <span>{i18n.t("auth.submit")}</span>
          {/if}
        </Button>
      </form>
    </div>
  </div>
</div>

<style>
  h1 {
    overflow-wrap: break-word;
    min-width: 0;
    text-wrap: balance;
  }

  button {
    white-space: nowrap;
  }
</style>
