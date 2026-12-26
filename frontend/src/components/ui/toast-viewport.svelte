<script lang="ts">
  import { onMount } from "svelte";
  import { CircleExclamationPoint, CircleCheckBig, Info, X } from "@lucide/svelte";
  import { APP_TOAST_EVENT, type AppToastEventDetail, type ToastLevel } from "@/lib/toast";
  import { useI18n } from "@/lib/i18n";
  import { cn } from "@/lib/utils";

  type ToastItem = AppToastEventDetail;

  const i18n = useI18n();
  let toasts = $state<ToastItem[]>([]);

  function toneBackground(level: ToastLevel) {
    switch (level) {
      case "success":
        return "bg-success";
      case "info":
        return "bg-info";
      default:
        return "bg-destructive";
    }
  }

  function toastLines(toast: ToastItem) {
    const primary = toast.title?.trim() || toast.message;
    const secondary = toast.title?.trim()
      ? toast.message !== primary
        ? toast.message
        : toast.detail
      : toast.detail;
    return { primary, secondary: secondary?.trim() || undefined };
  }

  function dismiss(id: string) {
    toasts = toasts.filter((item) => item.id !== id);
  }

  onMount(() => {
    const onToast = (event: Event) => {
      const custom = event as CustomEvent<AppToastEventDetail>;
      const detail = custom.detail;
      if (!detail?.message?.trim() && !detail?.title?.trim()) return;
      toasts = [...toasts, detail];
      const duration = Math.max(1500, detail.durationMs ?? 3600);
      window.setTimeout(() => dismiss(detail.id), duration);
    };
    window.addEventListener(APP_TOAST_EVENT, onToast as EventListener);
    return () => window.removeEventListener(APP_TOAST_EVENT, onToast as EventListener);
  });
</script>

{#if toasts.length > 0}
  <div class="pointer-events-none fixed top-[max(1rem,env(safe-area-inset-top))] right-[max(1rem,env(safe-area-inset-right))] left-[max(1rem,env(safe-area-inset-left))] z-[100] flex flex-col gap-2 sm:left-auto sm:w-[360px] md:top-16">
    {#each toasts as toast (toast.id)}
      {const lines = $derived(toastLines(toast))}
      {const duration = $derived(Math.max(1500, toast.durationMs ?? 3600))}
      <div
        role="status"
        aria-live="polite"
        class="animate-scale-in pointer-events-auto overflow-hidden rounded-card border border-border bg-popover text-popover-foreground shadow-[var(--shadow-menu)]"
      >
        <div class="flex">
          <div class={cn("w-1 shrink-0", toneBackground(toast.level))}></div>
          <div class="min-w-0 flex-1 px-3 py-2.5">
            <div class="flex items-center gap-2.5">
              <div class="shrink-0">
                {#if toast.level === "success"}
                  <CircleCheckBig class="h-4 w-4 text-success" aria-hidden="true" />
                {:else if toast.level === "info"}
                  <Info class="h-4 w-4 text-info" aria-hidden="true" />
                {:else}
                  <CircleExclamationPoint class="h-4 w-4 text-destructive" aria-hidden="true" />
                {/if}
              </div>
              <div class="min-w-0 flex-1 space-y-0.5">
                <p class="break-words text-sm font-medium leading-snug text-foreground">{lines.primary}</p>
                {#if lines.secondary}
                  <p class="break-words text-xs leading-snug text-muted-foreground line-clamp-2">{lines.secondary}</p>
                {/if}
              </div>
              <button
                type="button"
                onclick={() => dismiss(toast.id)}
                class="ui-control surface-transition focus-ring-inset -my-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
                aria-label={i18n.t("common.close")}
              >
                <X class="h-3.5 w-3.5" />
              </button>
            </div>
            <div class="mt-2 h-0.5 overflow-hidden motion-reduce:hidden rounded-full bg-border/80">
              <div
                class={cn("toast-progress h-full origin-left opacity-70", toneBackground(toast.level))}
                style={`animation-duration: ${duration}ms`}
              ></div>
            </div>
          </div>
        </div>
      </div>
    {/each}
  </div>
{/if}
