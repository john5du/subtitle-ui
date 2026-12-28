<script lang="ts">
  import { RotateCcw } from "@lucide/svelte";

  import { useI18n, type MessageKey } from "@/lib/i18n";
  import { emitToast } from "@/lib/toast";
  import type { SubtitleConversionConfig, SubtitleSourceEncoding } from "@/lib/types";
  import { requestPayload } from "@/lib/subtitle-manager/api-client";
  import { Button } from "@/components/ui/button";
  import { settingsSelectClassName } from "@/components/ui/control-sizes";
  import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";

  import SpinnerIcon from "../spinner-icon.svelte";
  import { SaveSettingsButton, SettingsLabel } from "./settings-shared.ts";

  const SOURCE_ENCODING_OPTIONS: SubtitleSourceEncoding[] = ["auto", "utf-8", "utf-16le", "utf-16be", "gb18030", "big5"];
  const DIALOGUES_PLACEHOLDER = "{{DIALOGUES}}";

  function validateASSTemplateDraft(template: string): MessageKey | "" {
    const normalized = template.trim();
    if (!normalized.includes(DIALOGUES_PLACEHOLDER)) {
      return "conversion.templateMissingPlaceholder";
    }
    if (!/\[Events\]/i.test(normalized)) {
      return "conversion.templateMissingEvents";
    }
    if (!/Format:\s*Layer\s*,\s*Start\s*,\s*End\s*,\s*Style\s*,\s*Name\s*,\s*MarginL\s*,\s*MarginR\s*,\s*MarginV\s*,\s*Effect\s*,\s*Text/i.test(normalized)) {
      return "conversion.templateInvalidFormat";
    }
    return "";
  }

  const i18n = useI18n();
  let loading = $state(true);
  let saving = $state(false);
  let config = $state<SubtitleConversionConfig | null>(null);
  let draftTemplate = $state("");
  let draftEncoding = $state<SubtitleSourceEncoding>("auto");
  let error = $state("");

  $effect(() => {
    let cancelled = false;

    async function loadConfig() {
      loading = true;
      error = "";
      try {
        const next = await requestPayload<SubtitleConversionConfig>("/api/config/subtitle-conversion");
        if (cancelled) {
          return;
        }
        config = next;
        draftTemplate = next.assTemplate || next.defaultAssTemplate || "";
        draftEncoding = next.sourceEncodingDefault || "auto";
      } catch (loadError) {
        if (cancelled) {
          return;
        }
        const message = loadError instanceof Error ? loadError.message : String(loadError);
        error = message;
        emitToast({
          level: "error",
          message: i18n.t("conversion.settingsLoadFailed"),
          detail: message
        });
      } finally {
        if (!cancelled) {
          loading = false;
        }
      }
    }

    void loadConfig();
    return () => {
      cancelled = true;
    };
  });

  async function saveConfig() {
    const validationKey = validateASSTemplateDraft(draftTemplate);
    if (validationKey) {
      error = i18n.t(validationKey);
      return;
    }

    saving = true;
    error = "";
    try {
      const next = await requestPayload<SubtitleConversionConfig>("/api/config/subtitle-conversion", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assTemplate: draftTemplate,
          sourceEncodingDefault: draftEncoding
        })
      });
      config = next;
      draftTemplate = next.assTemplate;
      draftEncoding = next.sourceEncodingDefault;
      emitToast({
        level: "success",
        message: i18n.t("conversion.settingsSavedTitle")
      });
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : String(saveError);
      error = message;
      emitToast({
        level: "error",
        message: i18n.t("conversion.settingsSaveFailed"),
        detail: message
      });
    } finally {
      saving = false;
    }
  }

  const encodingItems = $derived(
    SOURCE_ENCODING_OPTIONS.map((encoding) => ({ value: encoding, label: encoding.toUpperCase() }))
  );
</script>

<div class="surface-panel space-y-4 p-3 sm:p-4">
  <div class="flex min-h-9 items-center justify-between gap-3">
    <SettingsLabel class="min-w-0 shrink">{i18n.t("conversion.defaultSourceEncoding")}</SettingsLabel>
    <div class="shrink-0">
      <Select
        value={draftEncoding}
        onValueChange={(value) => (draftEncoding = value as SubtitleSourceEncoding)}
        disabled={loading || saving}
        items={encodingItems}
      >
        <SelectTrigger size="sm" class={settingsSelectClassName} aria-label={i18n.t("conversion.defaultSourceEncoding")}>
          <span>{draftEncoding.toUpperCase()}</span>
        </SelectTrigger>
        <SelectContent>
          {#each SOURCE_ENCODING_OPTIONS as encoding (encoding)}
            <SelectItem value={encoding} label={encoding.toUpperCase()}>{encoding.toUpperCase()}</SelectItem>
          {/each}
        </SelectContent>
      </Select>
    </div>
  </div>

  <div class="space-y-2">
    <div class="flex items-center justify-between gap-2">
      <SettingsLabel>{i18n.t("conversion.assTemplate")}</SettingsLabel>
      <Button
        type="button"
        variant="outline"
        size="icon-sm"
        disabled={loading || saving || !config?.defaultAssTemplate}
        onclick={() => {
          draftTemplate = config?.defaultAssTemplate || "";
          error = "";
        }}
        aria-label={i18n.t("conversion.restoreDefaultTemplate")}
        title={i18n.t("conversion.restoreDefaultTemplate")}
      >
        <RotateCcw class="h-4 w-4" />
      </Button>
    </div>
    <textarea
      aria-label={i18n.t("conversion.assTemplate")}
      value={draftTemplate}
      spellcheck={false}
      disabled={loading || saving}
      class="ui-field surface-transition focus-ring-inset block min-h-60 w-full resize-y rounded-lg border border-input bg-card p-3 font-mono text-xs leading-5 text-foreground hover:bg-surface-subtle/40 disabled:cursor-not-allowed disabled:opacity-55"
      oninput={(event) => {
        draftTemplate = event.currentTarget.value;
        error = "";
      }}
    ></textarea>
  </div>

  {#if loading}
    <div class="flex items-center gap-2 text-sm text-muted-foreground">
      <SpinnerIcon class="h-4 w-4" />
    </div>
  {/if}
  {#if error}
    <p role="alert" class="break-words text-sm text-destructive-muted">{error}</p>
  {/if}

  <div class="flex justify-end">
    <SaveSettingsButton
      saving={saving}
      disabled={loading || saving}
      label={i18n.t("conversion.saveSettings")}
      savingLabel={i18n.t("common.saving")}
      onClick={() => void saveConfig()}
    />
  </div>
</div>
