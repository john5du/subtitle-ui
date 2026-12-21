<script lang="ts">
  import type { Snippet } from "svelte";
  import { Dialog as DialogPrimitive } from "bits-ui";
  import { cn } from "@/lib/utils";
  let { class: className, children, ...rest }: { class?: string; children?: Snippet; [key: string]: unknown } = $props();
</script>

<DialogPrimitive.Description {...rest} class={cn("text-xs text-muted-foreground", className)}>
  {@render children?.()}
</DialogPrimitive.Description>
