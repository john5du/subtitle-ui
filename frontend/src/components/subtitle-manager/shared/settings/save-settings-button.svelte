<script lang="ts">
  import { Save } from "@lucide/svelte";
  import { Button } from "@/components/ui/button";
  import SpinnerIcon from "../spinner-icon.svelte";

  let {
    saving,
    disabled,
    label,
    savingLabel,
    onClick
  }: {
    saving: boolean;
    disabled: boolean;
    label: string;
    savingLabel: string;
    onClick: () => void;
  } = $props();
</script>

<Button
  type="button"
  size="sm"
  class="min-w-0"
  {disabled}
  onclick={onClick}
  aria-label={saving ? savingLabel : label}
  title={saving ? savingLabel : label}
>
  {#if saving}
    <SpinnerIcon class="h-4 w-4" />
  {:else}
    <Save class="h-4 w-4" />
  {/if}
  {saving ? savingLabel : label}
</Button>
