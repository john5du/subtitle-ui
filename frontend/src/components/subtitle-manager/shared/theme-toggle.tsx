"use client";

import { useI18n } from "@/lib/i18n";
import { useTheme, type ThemePreference } from "@/lib/theme";
import { settingsSelectClassName } from "@/components/ui/control-sizes";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export function ThemeToggle({ className = settingsSelectClassName }: { className?: string } = {}) {
  const { theme, setTheme } = useTheme();
  const { t } = useI18n();

  return (
    <Select value={theme} onValueChange={(value) => setTheme(value as ThemePreference)}>
      <SelectTrigger size="sm" className={className} aria-label={t("sidebar.changeTheme")}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="system">{t("theme.system")}</SelectItem>
        <SelectItem value="light">{t("theme.light")}</SelectItem>
        <SelectItem value="dark">{t("theme.dark")}</SelectItem>
      </SelectContent>
    </Select>
  );
}
