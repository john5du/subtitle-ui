<script lang="ts">
  import type { Snippet } from "svelte";
  import type { AlertDialogContentProps as BitsAlertDialogContentProps } from "bits-ui";
  import { AlertDialog as AlertDialogPrimitive } from "bits-ui";
  import { cn } from "@/lib/utils";
  import { type DialogSize } from "./dialog-content.svelte";

  const dialogSizeClassName: Record<DialogSize, string> = {
    sm: "sm:h-auto sm:w-[min(32rem,94vw)] sm:max-w-[32rem] sm:max-h-[min(90vh,100%)]",
    md: "sm:h-[min(40rem,90vh)] sm:w-[min(42rem,94vw)] sm:max-h-[min(40rem,90vh)] sm:max-w-[42rem]",
    lg: "sm:h-[min(52rem,90vh)] sm:w-[min(56rem,94vw)] sm:max-h-[min(52rem,90vh)] sm:max-w-[56rem]",
    xl: "sm:h-[min(90vh,56rem)] sm:w-[min(72rem,96vw)] sm:max-h-[min(90vh,56rem)] sm:max-w-[72rem]"
  };

  const alertDialogContentBaseClassName =
    "fixed z-50 flex w-full flex-col gap-0 overflow-hidden border border-border/90 bg-background text-foreground shadow-[var(--shadow-dialog)] " +
    "inset-x-0 bottom-0 max-h-[min(92dvh,100%)] rounded-t-2xl border-b-0 p-0 " +
    "data-[state=open]:animate-slide-in-up data-[state=closed]:animate-slide-out-down " +
    "sm:inset-x-auto sm:bottom-auto sm:left-[50%] sm:top-[50%] sm:translate-x-[-50%] sm:translate-y-[-50%] sm:rounded-2xl sm:border-b sm:p-0 " +
    "sm:data-[state=open]:animate-dialog-in sm:data-[state=closed]:animate-dialog-out";

  type Props = BitsAlertDialogContentProps & {
    size?: DialogSize;
    class?: string;
    children?: Snippet;
  };

  let { class: className, size = "sm", children, ...rest }: Props = $props();
</script>

<AlertDialogPrimitive.Portal>
  <AlertDialogPrimitive.Overlay
    class="overlay-scrim-strong fixed inset-0 z-50 backdrop-blur-sm data-[state=open]:animate-fade-in-fast data-[state=closed]:animate-fade-out-fast"
  />
  <AlertDialogPrimitive.Content
    data-alert-dialog-content="true"
    data-dialog-size={size}
    class={cn(alertDialogContentBaseClassName, dialogSizeClassName[size], className)}
    {...rest}
  >
    <div
      class="pointer-events-none absolute inset-x-0 top-0 z-10 h-px bg-gradient-to-r from-transparent via-destructive/35 to-transparent"
      aria-hidden="true"
    ></div>
    {@render children?.()}
  </AlertDialogPrimitive.Content>
</AlertDialogPrimitive.Portal>
