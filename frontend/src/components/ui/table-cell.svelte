<script lang="ts">
  import type { Snippet } from "svelte";
  import type { HTMLTdAttributes } from "svelte/elements";
  import { cn } from "@/lib/utils";
  let { class: className, children, ...rest }: HTMLTdAttributes & { children?: Snippet } = $props();
</script>

<td {...rest} class={cn("px-3 py-3 align-middle", className)}>
  {@render children?.()}
</td>
