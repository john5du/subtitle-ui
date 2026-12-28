<script lang="ts">
  import { untrack } from "svelte";
  import { Film } from "@lucide/svelte";
  import { cn } from "@/lib/utils";

  let {
    src = "",
    class: className,
    imageClass,
    sizes = "48px"
  }: { src?: string; class?: string; imageClass?: string; sizes?: string } = $props();

  let failed = $state(false);
  let previousSrc = untrack(() => src);
  $effect.pre(() => {
    if (previousSrc !== src) {
      previousSrc = src;
      failed = false;
    }
  });

  const widthURL = $derived(src + (src.includes("?") ? "&" : "?") + "w=");
  const frameClassName = $derived(className ?? "h-[72px] w-[48px]");
  const resolvedImageClass = $derived(imageClass ?? "h-full w-full");
</script>

{#if !src || failed}
  <div
    class={cn("flex items-center justify-center rounded-lg border border-border bg-surface-subtle text-muted-foreground", frameClassName)}
    aria-hidden="true"
  >
    <Film class="h-6 w-6" />
  </div>
{:else}
  <div class={cn("overflow-hidden border border-border bg-surface-subtle", frameClassName)}>
    <img
      src={widthURL + "320"}
      srcset={widthURL + "320 320w, " + widthURL + "640 640w"}
      loading="lazy"
      decoding="async"
      alt=""
      {sizes}
      class={cn("object-cover align-middle", resolvedImageClass)}
      onerror={() => (failed = true)}
    />
  </div>
{/if}
