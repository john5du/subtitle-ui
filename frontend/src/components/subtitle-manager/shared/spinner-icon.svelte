<script lang="ts">
  import { RefreshCw } from "@lucide/svelte";
  import { cn } from "@/lib/utils";
  let { class: className }: { class?: string } = $props();
</script>

<RefreshCw class={cn("animate-spin", className)} />
