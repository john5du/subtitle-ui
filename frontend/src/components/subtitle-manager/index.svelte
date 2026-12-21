<script lang="ts">
  import SubtitleManagerShell from "./app-shell/subtitle-manager-shell.svelte";
  import { createSubtitleManagerScreenModel } from "./hooks/use-subtitle-manager-screen-model.svelte.ts";

  let { authRequired, onSignOut }: { authRequired: boolean; onSignOut: () => void } = $props();
  const model = createSubtitleManagerScreenModel();
</script>

<SubtitleManagerShell {model} showSignOut={authRequired} {onSignOut} />
