<script lang="ts">
  import type { Snippet } from "svelte";
  import type { AlertDialogCancelProps } from "bits-ui";
  import { AlertDialog as AlertDialogPrimitive } from "bits-ui";
  import { cn } from "@/lib/utils";
  import { buttonVariants } from "./button-variants.ts";
  let { class: className, children, ...rest }: AlertDialogCancelProps & { class?: string; children?: Snippet } = $props();
</script>

<AlertDialogPrimitive.Cancel {...rest} class={cn(buttonVariants({ variant: "outline" }), className)}>
  {@render children?.()}
</AlertDialogPrimitive.Cancel>
