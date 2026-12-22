<script lang="ts">
  import type { Snippet } from "svelte";
  import type { AlertDialogActionProps } from "bits-ui";
  import { AlertDialog as AlertDialogPrimitive } from "bits-ui";
  import { cn } from "@/lib/utils";
  import { getAlertDialogContext } from "./alert-dialog-context";
  import { buttonVariants } from "./button-variants.ts";

  let {
    class: className,
    children,
    disabled = false,
    onclick,
    ...rest
  }: AlertDialogActionProps & { class?: string; children?: Snippet } = $props();

  const alertDialog = getAlertDialogContext();
</script>

<AlertDialogPrimitive.Action
  {...rest}
  {disabled}
  class={cn(buttonVariants({ variant: "destructive" }), className)}
  onclick={(event) => {
    onclick?.(event);
    if (disabled || event.defaultPrevented || event.button > 0) return;
    alertDialog.close();
  }}
>
  {@render children?.()}
</AlertDialogPrimitive.Action>
