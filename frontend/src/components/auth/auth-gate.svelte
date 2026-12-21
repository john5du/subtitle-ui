<script lang="ts">
  import type { Snippet } from "svelte";

  import LoginPage from "@/components/auth/login-page.svelte";
  import { clearAdminToken, getAdminToken, setAdminToken } from "@/lib/admin-token";
  import { useI18n } from "@/lib/i18n";
  import { probeAPIAuth, validateAdminToken } from "@/lib/subtitle-manager/api-client";
  import { SpinnerIcon } from "@/components/subtitle-manager/shared/pending-state";

  type GateState =
    | { status: "loading" }
    | { status: "error"; message: string }
    | { status: "login"; error?: string }
    | { status: "ready"; authRequired: boolean };

  let {
    children
  }: {
    children?: Snippet<[{ authRequired: boolean; onSignOut: () => void }]>;
  } = $props();

  const i18n = useI18n();
  let state = $state<GateState>({ status: "loading" });
  let bootstrapSeq = 0;

  async function bootstrap() {
    const seq = ++bootstrapSeq;
    state = { status: "loading" };
    const mode = await probeAPIAuth();
    if (seq !== bootstrapSeq) return;
    if (mode === "error") {
      state = { status: "error", message: i18n.t("auth.probeFailed") };
      return;
    }
    if (mode === "open") {
      state = { status: "ready", authRequired: false };
      return;
    }

    const stored = getAdminToken();
    if (!stored) {
      state = { status: "login" };
      return;
    }

    const valid = await validateAdminToken(stored);
    if (seq !== bootstrapSeq) return;
    if (!valid) {
      clearAdminToken();
      state = { status: "login", error: i18n.t("auth.invalidToken") };
      return;
    }
    state = { status: "ready", authRequired: true };
  }

  $effect(() => {
    void bootstrap();
  });

  async function handleSubmitToken(token: string) {
    const valid = await validateAdminToken(token);
    if (!valid) {
      clearAdminToken();
      throw new Error(i18n.t("auth.invalidToken"));
    }
    setAdminToken(token);
    state = { status: "ready", authRequired: true };
  }

  function handleSignOut() {
    clearAdminToken();
    state = { status: "login" };
  }
</script>

{#if state.status === "loading"}
  <div class="flex min-h-full items-center justify-center gap-2 p-6 text-sm text-muted-foreground">
    <SpinnerIcon class="h-4 w-4" />
    {i18n.t("auth.checking")}
  </div>
{:else if state.status === "error"}
  <div class="flex min-h-full flex-col items-center justify-center gap-3 p-6 text-center">
    <p class="text-sm text-destructive">{state.message}</p>
    <button
      type="button"
      class="text-sm font-semibold text-foreground underline"
      onclick={() => void bootstrap()}
    >
      {i18n.t("auth.retry")}
    </button>
  </div>
{:else if state.status === "login"}
  <LoginPage onSubmitToken={handleSubmitToken} initialError={state.error ?? ""} />
{:else}
  {@render children?.({ authRequired: state.authRequired, onSignOut: handleSignOut })}
{/if}
