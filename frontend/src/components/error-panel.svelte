<script lang="ts">
  import { useI18n } from "@/lib/i18n";
  import { Button } from "@/components/ui/button";

  let { error, reset }: { error: unknown; reset: () => void } = $props();
  const i18n = useI18n();
  const message = $derived(error instanceof Error ? error.message : String(error ?? ""));
</script>

<div class="flex h-full min-h-[50dvh] flex-col items-center justify-center p-6">
  <div class="surface-panel flex w-full max-w-md flex-col items-start gap-4 p-6 text-left">
    <h1 class="min-w-0 break-words font-display text-xl font-semibold text-foreground">{i18n.t("error.appTitle")}</h1>
    {#if message}
      <p class="min-w-0 break-words text-sm text-muted-foreground">{message}</p>
    {/if}
    <Button type="button" onclick={reset}>{i18n.t("error.appRetry")}</Button>
  </div>
</div>

<style>
  h1 {
    overflow-wrap: break-word;
    min-width: 0;
    text-wrap: balance;
  }
</style>
