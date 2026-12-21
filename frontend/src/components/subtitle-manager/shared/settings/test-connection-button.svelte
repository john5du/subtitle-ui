<script lang="ts">
  import { PlugZap } from "@lucide/svelte";
  import { Button } from "@/components/ui/button";
  import SpinnerIcon from "../spinner-icon.svelte";

  let {
    testing,
    disabled,
    label,
    testingLabel,
    onClick
  }: {
    testing: boolean;
    disabled: boolean;
    label: string;
    testingLabel: string;
    onClick: () => void;
  } = $props();
</script>

<Button
  type="button"
  variant="outline"
  size="sm"
  class="min-w-0"
  {disabled}
  onclick={onClick}
  aria-label={testing ? testingLabel : label}
  title={testing ? testingLabel : label}
>
  {#if testing}
    <SpinnerIcon class="h-4 w-4" />
  {:else}
    <PlugZap class="h-4 w-4" />
  {/if}
  {testing ? testingLabel : label}
</Button>
