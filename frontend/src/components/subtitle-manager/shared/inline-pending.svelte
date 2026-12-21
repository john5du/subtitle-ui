<script lang="ts">
  import SpinnerIcon from "./spinner-icon.svelte";
  let { label }: { label: string } = $props();
</script>

<span class="inline-flex items-center gap-2 rounded-md bg-info-soft px-2.5 py-1 text-xs text-info-muted">
  <SpinnerIcon class="h-3.5 w-3.5" />
  {label}
</span>
