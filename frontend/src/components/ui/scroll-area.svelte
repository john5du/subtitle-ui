<script lang="ts">
  import type { Snippet } from "svelte";
  import type { HTMLAttributes } from "svelte/elements";
  import { cn } from "@/lib/utils";

  type Props = HTMLAttributes<HTMLDivElement> & {
    viewportClass?: string;
    viewport?: HTMLDivElement | null;
    children?: Snippet;
  };

  let {
    class: className,
    children,
    viewportClass,
    viewport = $bindable(null),
    ...rest
  }: Props = $props();
</script>

<div {...rest} class={cn("relative isolate min-h-0 overflow-hidden contain-paint", className)}>
  <div bind:this={viewport} class={cn("h-full min-h-0 w-full overflow-y-auto overscroll-contain", viewportClass)}>
    {@render children?.()}
  </div>
</div>
