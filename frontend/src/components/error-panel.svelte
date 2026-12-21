<script lang="ts">
  import { useI18n } from "@/lib/i18n";
  import { Button } from "@/components/ui/button";

  let { error, reset }: { error: unknown; reset: () => void } = $props();
  const i18n = useI18n();
  const message = $derived(error instanceof Error ? error.message : String(error ?? ""));
</script>

<div class="flex h-full min-h-[50vh] flex-col items-center justify-center gap-3 p-6 text-center">
  <h1 class="text-lg font-semibold">{i18n.t("error.appTitle")}</h1>
  {#if message}
    <p class="max-w-md text-sm text-muted-foreground">{message}</p>
  {/if}
  <Button type="button" onclick={reset}>{i18n.t("error.appRetry")}</Button>
</div>
