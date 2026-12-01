"use client";

import { useState } from "react";
import { Cpu, Database, FileCode2, Globe, Palette, ScanLine, Server, Tag } from "lucide-react";

import { APP_VERSION } from "@/lib/app-version";
import { useI18n, type TranslateFn } from "@/lib/i18n";
import type { VersionInfo } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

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

type SettingsTabKey = "general" | "scan" | "providers" | "integrations" | "conversion" | "mcp";

function SettingsSection({
  title,
  description,
  children
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div className="space-y-1">
        <h2 className="text-base font-semibold tracking-tight text-foreground">{title}</h2>
        {description ? <p className="text-xs leading-relaxed text-muted-foreground">{description}</p> : null}
      </div>
      <div>{children}</div>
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
    { key: "conversion", label: t("settings.subtitleConversion"), icon: <FileCode2 className="h-4 w-4" /> },
    { key: "mcp", label: t("settings.mcp"), icon: <Cpu className="h-4 w-4" /> }
  ];

  return (
    <div className="flex h-full min-h-0 flex-col bg-background">
      <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-gutter:stable]">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6">
          {/* Page Header */}
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">{t("nav.settings")}</h1>

          {/* Mobile Horizontal Category Strip */}
          <div
            role="tablist"
            aria-label={t("nav.settings")}
            className="flex flex-wrap items-center gap-1.5 lg:hidden"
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
                    "surface-transition focus-ring-inset inline-flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-medium",
                    selected
                      ? "bg-selection text-selection-foreground shadow-sm"
                      : "bg-surface-subtle/60 text-muted-foreground hover:bg-surface-subtle hover:text-foreground"
                  )}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Desktop Left-Nav + Right-Content Split */}
          <div className="flex min-w-0 flex-col gap-8 lg:flex-row lg:items-start">
            <nav
              role="tablist"
              aria-label={t("nav.settings")}
              className="hidden w-[220px] shrink-0 flex-col gap-1 lg:sticky lg:top-6 lg:flex"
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
                      "surface-transition focus-ring-inset relative flex h-10 w-full items-center gap-3 rounded-lg px-3 text-left text-sm font-medium",
                      selected
                        ? "bg-selection text-selection-foreground shadow-sm"
                        : "text-muted-foreground hover:bg-surface-subtle/80 hover:text-foreground"
                    )}
                  >
                    {selected ? (
                      <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-primary" aria-hidden />
                    ) : null}
                    <span className="flex h-4 w-4 shrink-0 items-center justify-center">{tab.icon}</span>
                    <span className="truncate">{tab.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="min-w-0 flex-1 max-w-3xl animate-fade-in-fast space-y-8 pb-10">
              {activeTab === "general" && (
                <>
                  <SettingsSection title={t("settings.appearance")}>
                    <div className="surface-panel divide-y divide-border overflow-hidden rounded-xl">
                      <SettingsActionRow label={t("locale.label")} bare>
                        <LocaleSelect />
                      </SettingsActionRow>
                      <SettingsActionRow label={t("sidebar.changeTheme")} bare>
                        <ThemeToggle />
                      </SettingsActionRow>
                    </div>
                  </SettingsSection>

                  <SettingsSection title={t("settings.system")}>
                    <div className="surface-panel divide-y divide-border overflow-hidden rounded-xl">
                      <SettingsActionRow label={t("settings.databaseType")} bare>
                        <Badge
                          variant="secondary"
                          title={t("settings.databaseType")}
                          aria-label={t("settings.databaseType")}
                          className="gap-1.5 px-2.5 py-1"
                        >
                          <Database className="h-3.5 w-3.5" />
                          {formatDatabaseType(versionInfo?.databaseType, t)}
                        </Badge>
                      </SettingsActionRow>
                      <SettingsActionRow label="Subtitle UI" bare>
                        <Badge variant="secondary" className="gap-1.5 px-2.5 py-1 font-mono text-xs">
                          <Tag className="h-3.5 w-3.5" />
                          {`v${String(versionInfo?.version || APP_VERSION).replace(/^v/i, "")}`}
                        </Badge>
                      </SettingsActionRow>
                    </div>
                  </SettingsSection>
                </>
              )}

              {activeTab === "scan" && (
                <SettingsSection title={t("settings.scan")} description={t("scan.settingsDescription")}>
                  <ScanSettingsPanel />
                </SettingsSection>
              )}

              {activeTab === "providers" && (
                <SettingsSection title={t("settings.subhd")} description={t("subhd.settingsDescription")}>
                  <SubHDSettingsPanel />
                </SettingsSection>
              )}

              {activeTab === "integrations" && (
                <>
                  <SettingsSection title={t("settings.jellyfin")} description={t("jellyfin.settingsDescription")}>
                    <JellyfinSettingsPanel />
                  </SettingsSection>
                  <SettingsSection title={t("settings.sonarr")} description={t("sonarr.settingsDescription")}>
                    <SonarrSettingsPanel />
                  </SettingsSection>
                </>
              )}

              {activeTab === "conversion" && (
                <SettingsSection title={t("settings.subtitleConversion")} description={t("conversion.settingsDescription")}>
                  <SubtitleConversionSettingsPanel />
                </SettingsSection>
              )}

              {activeTab === "mcp" && (
                <SettingsSection title={t("settings.mcp")} description={t("mcp.settingsDescription")}>
                  <MCPSettingsPanel />
                </SettingsSection>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
