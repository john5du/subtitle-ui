<script lang="ts">
  import type { Snippet } from "svelte";
  import type { AlertDialogDescriptionProps } from "bits-ui";
  import { AlertDialog as AlertDialogPrimitive } from "bits-ui";
  import { cn } from "@/lib/utils";
  let { class: className, children, ...rest }: AlertDialogDescriptionProps & { class?: string; children?: Snippet } = $props();
</script>

<AlertDialogPrimitive.Description {...rest} class={cn("wrap-anywhere text-sm leading-relaxed text-muted-foreground", className)}>
  {@render children?.()}
</AlertDialogPrimitive.Description>
