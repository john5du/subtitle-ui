<script lang="ts">
  import { CircleAlert } from "@lucide/svelte";
  import { useI18n } from "@/lib/i18n";
  import { Button } from "@/components/ui/button";

  let { error, reset, title }: { error: unknown; reset: () => void; title?: string } = $props();
  const i18n = useI18n();
  const message = $derived(error instanceof Error ? error.message : String(error ?? ""));
</script>

<div class="flex h-full overflow-y-auto p-4 sm:p-6">
  <div class="surface-panel m-auto flex w-full max-w-md flex-col items-start gap-4 p-5 sm:p-6">
    <div role="alert" class="w-full space-y-2">
      <h1 class="flex items-center gap-2 text-balance font-display text-xl font-semibold text-foreground">
        <CircleAlert class="size-5 shrink-0 text-destructive-muted" aria-hidden="true" />
        {title ?? i18n.t("error.appTitle")}
      </h1>
      {#if message}
        <p class="wrap-anywhere text-sm leading-relaxed text-muted-foreground">{message}</p>
      {/if}
    </div>
    <Button type="button" onclick={reset}>{i18n.t("error.appRetry")}</Button>
  </div>
</div>
