<script lang="ts">
  import type { Snippet } from "svelte";
  import type { HTMLButtonAttributes } from "svelte/elements";
  import { cn } from "@/lib/utils";
  import { buttonVariants, type ButtonVariantProps } from "./button-variants.ts";

  let {
    variant = "default",
    size = "default",
    class: className,
    children,
    ref = $bindable<HTMLButtonElement | null>(null),
    ...rest
  }: HTMLButtonAttributes & ButtonVariantProps & { children?: Snippet; ref?: HTMLButtonElement | null } = $props();
</script>

<button bind:this={ref} {...rest} class={cn(buttonVariants({ variant, size }), className)}>
  {@render children?.()}
</button>
