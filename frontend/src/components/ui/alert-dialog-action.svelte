<script lang="ts">
  import type { Snippet } from "svelte";
  import type { AlertDialogActionProps } from "bits-ui";
  import { AlertDialog as AlertDialogPrimitive } from "bits-ui";
  import { cn } from "@/lib/utils";
  import { buttonVariants } from "./button-variants.ts";
  let { class: className, children, ...rest }: AlertDialogActionProps & { class?: string; children?: Snippet } = $props();
</script>

<AlertDialogPrimitive.Action {...rest} class={cn(buttonVariants({ variant: "destructive" }), className)}>
  {@render children?.()}
</AlertDialogPrimitive.Action>
