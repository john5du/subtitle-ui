<script lang="ts">
  import type { Snippet } from "svelte";
  import type { AlertDialogTitleProps } from "bits-ui";
  import { AlertDialog as AlertDialogPrimitive } from "bits-ui";
  import { cn } from "@/lib/utils";
  let { class: className, children, ...rest }: AlertDialogTitleProps & { class?: string; children?: Snippet } = $props();
</script>

<AlertDialogPrimitive.Title
  {...rest}
  class={cn("min-w-0 [overflow-wrap:anywhere] text-base font-semibold leading-6 tracking-tight text-foreground", className)}
>
  {@render children?.()}
</AlertDialogPrimitive.Title>
