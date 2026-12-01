"use client";

import { useState } from "react";
import { Cpu, Database, Globe, Palette, ScanLine, Server } from "lucide-react";

import { useI18n, type TranslateFn } from "@/lib/i18n";
import type { VersionInfo } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { DialogHelpTip } from "@/components/ui/dialog-help-tip";

import {
  JellyfinSettingsPanel,
  LocaleSelect,
  MCPSettingsPanel,
  ScanSettingsPanel,
  SonarrSettingsPanel,
  SubHDSettingsPanel,
  SubtitleConversionSettingsPanel
} from "../shared/settings-controls";
import { SettingsActionRow } from "../shared/settings-action-row";
import { ThemeToggle } from "../shared/theme-toggle";

type SettingsTabKey = "general" | "scan" | "providers" | "integrations" | "advanced";

function SettingsSection({
  title,
  help,
  children
}: {
  title: string;
  help?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div className="flex items-center gap-1.5">
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
        {help ? <DialogHelpTip text={help} /> : null}
      </div>
      <div className="space-y-2">{children}</div>
    </section>
  );
}

function formatDatabaseType(databaseType: VersionInfo["databaseType"] | undefined, t: TranslateFn) {
  switch (String(databaseType || "").toLowerCase()) {
    case "postgres":
      return t("settings.databaseType.postgres");
    default:
      return databaseType ? String(databaseType) : "-";
  }
}

export function SettingsPanel({ versionInfo }: { versionInfo: VersionInfo | null }) {
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState<SettingsTabKey>("general");

  const tabs: Array<{ key: SettingsTabKey; label: string; icon: React.ReactNode }> = [
    { key: "general", label: t("settings.tab.general"), icon: <Palette className="h-4 w-4" /> },
    { key: "scan", label: t("settings.tab.scan"), icon: <ScanLine className="h-4 w-4" /> },
    { key: "providers", label: t("settings.tab.providers"), icon: <Globe className="h-4 w-4" /> },
    { key: "integrations", label: t("settings.tab.integrations"), icon: <Server className="h-4 w-4" /> },
    { key: "advanced", label: t("settings.tab.advanced"), icon: <Cpu className="h-4 w-4" /> }
  ];

  return (
    <div className="flex h-full min-h-0 flex-col bg-background">
      {/* Sticky Header */}
      <header className="shrink-0 bg-background/85 px-4 py-3 backdrop-blur-md sm:px-6 lg:flex lg:h-16 lg:items-center lg:py-0">
        <div className="flex min-w-0 flex-col justify-center">
          <h1 className="truncate text-lg font-semibold tracking-tight text-foreground sm:text-xl">
            {t("nav.settings")}
          </h1>
        </div>
      </header>

      {/* Main Layout: Tab Bar + Content */}
      <div className="min-h-0 flex-1 overflow-auto">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-5 sm:px-6 sm:py-6">
          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">{t("settings.subtitle")}</p>
          </div>

          <div
            role="tablist"
            aria-label={t("nav.settings")}
            className="flex flex-wrap items-center gap-1.5"
          >
            {tabs.map((tab) => {
              const selected = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveTab(tab.key)}
                  className={cn(
                    "surface-transition focus-ring-inset inline-flex h-9 items-center gap-2 rounded-lg px-3.5 text-sm font-medium",
                    selected
                      ? "bg-selection text-selection-foreground shadow-sm"
                      : "text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
                  )}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="animate-fade-in-fast space-y-6 pb-8">
            {activeTab === "general" && (
              <>
                <SettingsSection title={t("settings.appearance")}>
                  <div className="surface-panel divide-y divide-border/70">
                    <SettingsActionRow label={t("locale.label")} bare>
                      <LocaleSelect />
                    </SettingsActionRow>
                    <SettingsActionRow label={t("sidebar.changeTheme")} bare>
                      <ThemeToggle />
                    </SettingsActionRow>
                  </div>
                </SettingsSection>

                <SettingsSection title={t("settings.system")}>
                  <div className="surface-panel divide-y divide-border/70">
                    <SettingsActionRow label={t("settings.databaseType")} bare>
                      <Badge
                        variant="secondary"
                        title={t("settings.databaseType")}
                        aria-label={t("settings.databaseType")}
                        className="gap-2 py-1.5"
                      >
                        <Database className="h-3.5 w-3.5" />
                        {formatDatabaseType(versionInfo?.databaseType, t)}
                      </Badge>
                    </SettingsActionRow>
                  </div>
                </SettingsSection>
              </>
            )}

            {activeTab === "scan" && (
              <SettingsSection title={t("settings.scan")} help={t("scan.settingsDescription")}>
                <ScanSettingsPanel />
              </SettingsSection>
            )}

            {activeTab === "providers" && (
              <SettingsSection title={t("settings.subhd")} help={t("subhd.settingsDescription")}>
                <SubHDSettingsPanel />
              </SettingsSection>
            )}

            {activeTab === "integrations" && (
              <>
                <SettingsSection title={t("settings.jellyfin")} help={t("jellyfin.settingsDescription")}>
                  <JellyfinSettingsPanel />
                </SettingsSection>
                <SettingsSection title={t("settings.sonarr")} help={t("sonarr.settingsDescription")}>
                  <SonarrSettingsPanel />
                </SettingsSection>
              </>
            )}

            {activeTab === "advanced" && (
              <>
                <SettingsSection title={t("settings.subtitleConversion")} help={t("conversion.settingsDescription")}>
                  <SubtitleConversionSettingsPanel />
                </SettingsSection>
                <SettingsSection title={t("settings.mcp")} help={t("mcp.settingsDescription")}>
                  <MCPSettingsPanel />
                </SettingsSection>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
