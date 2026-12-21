<script lang="ts">
  import { X } from "@lucide/svelte";
  import Input from "@/components/ui/input.svelte";
  import { useI18n } from "@/lib/i18n";
  import { cn } from "@/lib/utils";

  let {
    value,
    onChange,
    placeholder,
    ariaLabel,
    class: className
  }: {
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    ariaLabel?: string;
    class?: string;
  } = $props();
  const i18n = useI18n();
</script>

<div class={cn("relative min-w-0 basis-full sm:basis-auto sm:flex-1 xl:w-[260px] xl:flex-none", className)}>
  <Input
    size="sm"
    class="w-full pr-12"
    {value}
    aria-label={ariaLabel}
    {placeholder}
    oninput={(event) => onChange(event.currentTarget.value)}
  />
  {#if value}
    <button
      type="button"
      aria-label={i18n.t("common.clear")}
      title={i18n.t("common.clear")}
      class="focus-ring-inset rounded-md absolute right-0 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center text-muted-foreground hover:text-foreground"
      onclick={() => onChange("")}
    >
      <X class="h-3.5 w-3.5" />
    </button>
  {/if}
</div>
