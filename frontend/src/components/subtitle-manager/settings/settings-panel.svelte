<script lang="ts">
  import { Cpu, Database, FileCode, Globe, LogOut, Palette, ScanLine, Server, Tag } from "@lucide/svelte";

  import { APP_VERSION } from "@/lib/app-version";
  import { useI18n, type TranslateFn } from "@/lib/i18n";
  import type { VersionInfo } from "@/lib/types";
  import { cn } from "@/lib/utils";
  import { Badge } from "@/components/ui/badge";
  import { Button } from "@/components/ui/button";

  import {
    AssrtSettingsPanel,
    JellyfinSettingsPanel,
    LocaleSelect,
    MCPSettingsPanel,
    ScanSettingsPanel,
    SonarrSettingsPanel,
    SubHDSettingsPanel,
    SubtitleConversionSettingsPanel
  } from "../shared/settings-controls.ts";
  import SettingsActionRow from "../shared/settings-action-row.svelte";
  import ThemeToggle from "../shared/theme-toggle.svelte";

  type SettingsTabKey = "general" | "scan" | "providers" | "integrations" | "conversion" | "mcp";

  function formatDatabaseType(databaseType: VersionInfo["databaseType"] | undefined, t: TranslateFn) {
    switch (String(databaseType || "").toLowerCase()) {
      case "postgres":
        return t("settings.databaseType.postgres");
      default:
        return databaseType ? String(databaseType) : "-";
    }
  }

  let {
    versionInfo = null,
    showSignOut = false,
    onRequestSignOut
  }: {
    versionInfo?: VersionInfo | null;
    showSignOut?: boolean;
    onRequestSignOut?: () => void;
  } = $props();
  const i18n = useI18n();
  let activeTab = $state<SettingsTabKey>("general");
  let scroller: HTMLDivElement;

  function selectTab(tab: SettingsTabKey) {
    if (tab === activeTab) return;
    activeTab = tab;
    scroller.scrollTop = 0;
  }

  const tabs = $derived([
    { key: "general" as const, label: i18n.t("settings.tab.general") },
    { key: "scan" as const, label: i18n.t("settings.tab.scan") },
    { key: "providers" as const, label: i18n.t("settings.tab.providers") },
    { key: "integrations" as const, label: i18n.t("settings.tab.integrations") },
    { key: "conversion" as const, label: i18n.t("settings.subtitleConversion") },
    { key: "mcp" as const, label: i18n.t("settings.mcp") }
  ]);
</script>

{#snippet tabIcon(key: SettingsTabKey)}
  {#if key === "general"}
    <Palette class="h-4 w-4" aria-hidden="true" />
  {:else if key === "scan"}
    <ScanLine class="h-4 w-4" aria-hidden="true" />
  {:else if key === "providers"}
    <Globe class="h-4 w-4" aria-hidden="true" />
  {:else if key === "integrations"}
    <Server class="h-4 w-4" aria-hidden="true" />
  {:else if key === "conversion"}
    <FileCode class="h-4 w-4" aria-hidden="true" />
  {:else if key === "mcp"}
    <Cpu class="h-4 w-4" aria-hidden="true" />
  {/if}
{/snippet}

<div class="flex h-full min-h-0 flex-col bg-background">
  <div bind:this={scroller} class="min-h-0 flex-1 overflow-y-auto [scrollbar-gutter:stable]">
    <div class="mx-auto flex w-full max-w-6xl flex-col gap-3 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-4 sm:gap-4 sm:px-4 md:py-5 lg:gap-6 lg:px-6 lg:py-8">
      <!-- Page Header -->
      <div class="lg:border-b lg:border-border/80 lg:pb-4">
        <h1 class="min-w-0 break-words font-display text-xl font-semibold text-foreground sm:text-2xl lg:text-3xl">
          {i18n.t("nav.settings")}
        </h1>
      </div>

      <!-- Mobile Horizontal Category Strip -->
      <div
        role="tablist"
        aria-label={i18n.t("nav.settings")}
        class="grid grid-cols-3 gap-1.5 md:grid-cols-6 lg:hidden"
      >
        {#each tabs as tab (tab.key)}
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === tab.key}
            aria-label={tab.label}
            onclick={() => selectTab(tab.key)}
            class={cn(
              "surface-transition focus-ring-inset inline-flex min-h-9 min-w-0 items-center justify-center gap-1.5 rounded-full px-1 text-xs font-medium sm:gap-2 sm:px-2 sm:text-sm md:px-1 md:text-xs",
              activeTab === tab.key
                ? "bg-primary text-primary-foreground"
                : "border border-border bg-card text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
            )}
          >
            <span class="hidden min-[500px]:flex md:max-[900px]:hidden">{@render tabIcon(tab.key)}</span>
            <span>{tab.key === "conversion" ? i18n.t("settings.tab.conversion") : tab.label}</span>
          </button>
        {/each}
      </div>

      <!-- Desktop Left-Nav + Right-Content Split -->
      <div class="flex min-w-0 flex-col gap-8 lg:flex-row lg:items-start">
        <div
          role="tablist"
          aria-label={i18n.t("nav.settings")}
          class="hidden w-[224px] shrink-0 flex-col gap-1 lg:sticky lg:top-6 lg:flex"
        >
          {#each tabs as tab (tab.key)}
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === tab.key}
              onclick={() => selectTab(tab.key)}
              class={cn(
                "surface-transition focus-ring-inset relative flex h-10 w-full items-center gap-3 whitespace-nowrap rounded-xl px-3.5 text-left text-sm font-medium",
                activeTab === tab.key
                  ? "bg-selection text-selection-foreground"
                  : "text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
              )}
            >
              {#if activeTab === tab.key}
                <span class="absolute top-2 bottom-2 left-0 w-1 rounded-r-full bg-primary" aria-hidden="true"></span>
              {/if}
              <span class="flex h-4 w-4 shrink-0 items-center justify-center">{@render tabIcon(tab.key)}</span>
              <span class="truncate">{tab.label}</span>
            </button>
          {/each}
        </div>

        <div class="min-w-0 max-w-3xl flex-1 animate-fade-in-fast space-y-4 sm:space-y-5 lg:space-y-8 lg:pb-10">
          {#if activeTab === "general"}
            <section class="space-y-3">
              <div class="space-y-1">
                <h2 class="min-w-0 break-words text-base font-medium tracking-tight text-foreground">
                  {i18n.t("settings.appearance")}
                </h2>
              </div>
              <div>
                <div class="surface-panel divide-y divide-border overflow-hidden">
                  <SettingsActionRow label={i18n.t("locale.label")} bare={true}>
                    <LocaleSelect />
                  </SettingsActionRow>
                  <SettingsActionRow label={i18n.t("sidebar.changeTheme")} bare={true}>
                    <ThemeToggle />
                  </SettingsActionRow>
                </div>
              </div>
            </section>

            <section class="space-y-3">
              <div class="space-y-1">
                <h2 class="min-w-0 break-words text-base font-medium tracking-tight text-foreground">
                  {i18n.t("settings.system")}
                </h2>
              </div>
              <div>
                <div class="surface-panel divide-y divide-border overflow-hidden">
                  <SettingsActionRow label={i18n.t("settings.databaseType")} bare={true}>
                    <Badge
                      variant="secondary"
                      title={i18n.t("settings.databaseType")}
                      aria-label={i18n.t("settings.databaseType")}
                      class="gap-1.5 px-2.5 py-1"
                    >
                      <Database class="h-3.5 w-3.5" aria-hidden="true" />
                      {formatDatabaseType(versionInfo?.databaseType, i18n.t)}
                    </Badge>
                  </SettingsActionRow>
                  <SettingsActionRow label="Subtitle UI" bare={true}>
                    <Badge variant="secondary" class="gap-1.5 px-2.5 py-1 font-mono text-xs tabular-nums">
                      <Tag class="h-3.5 w-3.5" aria-hidden="true" />
                      {`v${String(versionInfo?.version || APP_VERSION).replace(/^v/i, "")}`}
                    </Badge>
                  </SettingsActionRow>
                  {#if showSignOut && onRequestSignOut}
                    <SettingsActionRow label={i18n.t("settings.session")} bare={true}>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        class="h-8 gap-1.5 px-3 text-xs text-destructive-muted hover:bg-destructive-soft hover:text-destructive-muted"
                        onclick={onRequestSignOut}
                      >
                        <LogOut class="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{i18n.t("auth.signOut")}</span>
                      </Button>
                    </SettingsActionRow>
                  {/if}
                </div>
              </div>
            </section>
          {/if}

          {#if activeTab === "scan"}
            <section class="space-y-3">
              <div class="space-y-1">
                <h2 class="min-w-0 break-words text-base font-medium tracking-tight text-foreground">
                  {i18n.t("settings.scan")}
                </h2>
                <p class="text-sm leading-relaxed text-muted-foreground">{i18n.t("scan.settingsDescription")}</p>
              </div>
              <div>
                <ScanSettingsPanel />
              </div>
            </section>
          {/if}

          {#if activeTab === "providers"}
            <section class="space-y-3">
              <div class="space-y-1">
                <h2 class="min-w-0 break-words text-base font-medium tracking-tight text-foreground">
                  {i18n.t("settings.subhd")}
                </h2>
                <p class="text-sm leading-relaxed text-muted-foreground">{i18n.t("subhd.settingsDescription")}</p>
              </div>
              <div>
                <SubHDSettingsPanel />
              </div>
            </section>

            <section class="space-y-3">
              <div class="space-y-1">
                <h2 class="min-w-0 break-words text-base font-medium tracking-tight text-foreground">
                  {i18n.t("settings.assrt")}
                </h2>
                <p class="text-sm leading-relaxed text-muted-foreground">{i18n.t("assrt.settingsDescription")}</p>
              </div>
              <div>
                <AssrtSettingsPanel />
              </div>
            </section>
          {/if}

          {#if activeTab === "integrations"}
            <section class="space-y-3">
              <div class="space-y-1">
                <h2 class="min-w-0 break-words text-base font-medium tracking-tight text-foreground">
                  {i18n.t("settings.jellyfin")}
                </h2>
                <p class="text-sm leading-relaxed text-muted-foreground">{i18n.t("jellyfin.settingsDescription")}</p>
              </div>
              <div>
                <JellyfinSettingsPanel />
              </div>
            </section>

            <section class="space-y-3">
              <div class="space-y-1">
                <h2 class="min-w-0 break-words text-base font-medium tracking-tight text-foreground">
                  {i18n.t("settings.sonarr")}
                </h2>
                <p class="text-sm leading-relaxed text-muted-foreground">{i18n.t("sonarr.settingsDescription")}</p>
              </div>
              <div>
                <SonarrSettingsPanel />
              </div>
            </section>
          {/if}

          {#if activeTab === "conversion"}
            <section class="space-y-3">
              <div class="space-y-1">
                <h2 class="min-w-0 break-words text-base font-medium tracking-tight text-foreground">
                  {i18n.t("settings.subtitleConversion")}
                </h2>
                <p class="text-sm leading-relaxed text-muted-foreground">{i18n.t("conversion.settingsDescription")}</p>
              </div>
              <div>
                <SubtitleConversionSettingsPanel />
              </div>
            </section>
          {/if}

          {#if activeTab === "mcp"}
            <section class="space-y-3">
              <div class="space-y-1">
                <h2 class="min-w-0 break-words text-base font-medium tracking-tight text-foreground">
                  {i18n.t("settings.mcp")}
                </h2>
                <p class="text-sm leading-relaxed text-muted-foreground">{i18n.t("mcp.settingsDescription")}</p>
              </div>
              <div>
                <MCPSettingsPanel />
              </div>
            </section>
          {/if}
        </div>
      </div>
    </div>
  </div>
</div>

<style>
  h1,
  h2 {
    overflow-wrap: break-word;
    min-width: 0;
    text-wrap: balance;
  }

  button {
    white-space: nowrap;
  }
</style>
