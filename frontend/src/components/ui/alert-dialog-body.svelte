<script lang="ts">
  import type { Snippet } from "svelte";
  import type { HTMLAttributes } from "svelte/elements";
  import { cn } from "@/lib/utils";
  let { class: className, children, ...rest }: HTMLAttributes<HTMLDivElement> & { children?: Snippet } = $props();
</script>

<div {...rest} class={cn("flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-5 py-4 sm:px-6 sm:py-5", className)}>
  {@render children?.()}
</div>
