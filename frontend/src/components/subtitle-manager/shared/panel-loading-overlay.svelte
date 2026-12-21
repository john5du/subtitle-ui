<script lang="ts">
  import SpinnerIcon from "./spinner-icon.svelte";
  let { label }: { label: string } = $props();
</script>

<div class="pointer-events-none absolute inset-0 z-10 flex items-start justify-end p-3">
  <div class="animate-scale-in inline-flex items-center gap-2 rounded-md bg-info-soft px-3 py-1.5 text-xs font-medium text-info-muted">
    <SpinnerIcon class="h-3.5 w-3.5" />
    {label}
  </div>
</div>
