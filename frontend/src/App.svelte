<script lang="ts">
  import ToastViewport from "@/components/ui/toast-viewport.svelte";
  import AuthGate from "@/components/auth/auth-gate.svelte";
  import ErrorPanel from "@/components/error-panel.svelte";
  import SubtitleManagerApp from "@/components/subtitle-manager/index.svelte";
  import { useTheme } from "@/lib/theme";

  // Initialise theme store (hydrates persisted preference and OS listener).
  useTheme();
</script>

<div class="flex h-dvh flex-col">
  <ToastViewport />
  <main class="min-h-0 flex-1 overflow-auto lg:overflow-hidden">
    <svelte:boundary>
      <AuthGate>
        {#snippet children({ authRequired, onSignOut })}
          <SubtitleManagerApp {authRequired} {onSignOut} />
        {/snippet}
      </AuthGate>
      {#snippet failed(error, reset)}
        <ErrorPanel {error} {reset} />
      {/snippet}
    </svelte:boundary>
  </main>
</div>
