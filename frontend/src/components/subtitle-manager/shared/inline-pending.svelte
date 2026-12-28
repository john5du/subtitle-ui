<script lang="ts">
  import { Badge } from "@/components/ui/badge";
  import SpinnerIcon from "./spinner-icon.svelte";
  let { label }: { label: string } = $props();
</script>

<Badge variant="info" role="status" class="max-w-full gap-2 wrap-anywhere py-1">
  <SpinnerIcon class="size-3.5 shrink-0" />
  {label}
</Badge>
