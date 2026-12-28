<script lang="ts">
  import { useI18n } from "@/lib/i18n";
  import SpinnerIcon from "./spinner-icon.svelte";

  const i18n = useI18n();
</script>

<div class="flex h-full flex-1 items-center justify-center text-muted-foreground" role="status">
  <SpinnerIcon class="size-5" />
  <span class="sr-only">{i18n.t("common.loading")}</span>
</div>
