<script lang="ts">
  import type { Snippet } from "svelte";
  import { Dialog as DialogPrimitive } from "bits-ui";
  import { cn } from "@/lib/utils";
  let { class: className, children, ...rest }: { class?: string; children?: Snippet; [key: string]: unknown } = $props();
</script>

<DialogPrimitive.Title {...rest} class={cn("min-w-0 [overflow-wrap:anywhere] pr-10 text-base font-semibold leading-6 tracking-tight text-foreground", className)}>
  {@render children?.()}
</DialogPrimitive.Title>
