<script lang="ts">
  import type { Snippet } from "svelte";
  import type { DialogContentProps as BitsDialogContentProps } from "bits-ui";
  import { Dialog as DialogPrimitive } from "bits-ui";
  import { X } from "@lucide/svelte";
  import { cn } from "@/lib/utils";
  import { useI18n } from "@/lib/i18n";

  export type DialogSize = "sm" | "md" | "lg" | "xl";

  const dialogSizeClassName: Record<DialogSize, string> = {
    sm: "sm:h-auto sm:w-[min(32rem,94vw)] sm:max-w-[32rem] sm:max-h-[min(90vh,100%)]",
    md: "sm:h-[min(40rem,90vh)] sm:w-[min(42rem,94vw)] sm:max-h-[min(40rem,90vh)] sm:max-w-[42rem]",
    lg: "sm:h-[min(52rem,90vh)] sm:w-[min(56rem,94vw)] sm:max-h-[min(52rem,90vh)] sm:max-w-[56rem]",
    xl: "sm:h-[min(90vh,56rem)] sm:w-[min(72rem,96vw)] sm:max-h-[min(90vh,56rem)] sm:max-w-[72rem]"
  };

  const dialogContentBaseClassName =
    "fixed z-50 flex w-full flex-col gap-0 overflow-hidden border border-border/90 bg-background text-foreground shadow-[var(--shadow-dialog)] " +
    "inset-x-0 bottom-0 max-h-[min(92dvh,100%)] rounded-t-2xl border-b-0 p-0 " +
    "data-[state=open]:animate-slide-in-up data-[state=closed]:animate-slide-out-down " +
    "sm:inset-x-auto sm:bottom-auto sm:left-[50%] sm:top-[50%] sm:translate-x-[-50%] sm:translate-y-[-50%] sm:rounded-2xl sm:border-b sm:p-0 " +
    "sm:data-[state=open]:animate-dialog-in sm:data-[state=closed]:animate-dialog-out";

  const dialogCloseClassName =
    "ui-control surface-transition focus-ring-inset absolute right-[max(0.75rem,env(safe-area-inset-right))] top-[max(0.75rem,env(safe-area-inset-top))] z-20 flex h-8 w-8 items-center justify-center rounded-lg bg-transparent p-0 text-muted-foreground hover:bg-surface-subtle hover:text-foreground sm:right-5 sm:top-3.5";

  type Props = BitsDialogContentProps & {
    size?: DialogSize;
    class?: string;
    children?: Snippet;
  };

  let { class: className, children, size = "sm", ...rest }: Props = $props();
  const i18n = useI18n();
</script>

<DialogPrimitive.Portal>
  <DialogPrimitive.Overlay
    class="overlay-scrim-strong fixed inset-0 z-50 backdrop-blur-sm data-[state=open]:animate-fade-in-fast data-[state=closed]:animate-fade-out-fast"
  />
  <DialogPrimitive.Content
    data-dialog-content="true"
    data-dialog-size={size}
    class={cn(
      dialogContentBaseClassName,
      size !== "sm" && "h-[min(92dvh,100%)] isolate contain-paint",
      dialogSizeClassName[size],
      className
    )}
    {...rest}
  >
    <div
      class="pointer-events-none absolute inset-x-0 top-0 z-10 h-px bg-gradient-to-r from-transparent via-primary/35 to-transparent"
      aria-hidden="true"
    ></div>
    {@render children?.()}
    <DialogPrimitive.Close data-slot="close" class={dialogCloseClassName}>
      <X class="h-4 w-4" />
      <span class="sr-only">{i18n.t("common.close")}</span>
    </DialogPrimitive.Close>
  </DialogPrimitive.Content>
</DialogPrimitive.Portal>
