<script lang="ts">
  import InlinePending from "./inline-pending.svelte";
  let { label }: { label: string } = $props();
</script>

<div class="pointer-events-none absolute inset-0 z-10 flex items-start justify-end p-3">
  <div class="animate-scale-in min-w-0">
    <InlinePending {label} />
  </div>
</div>
