export type ThemePreference = "system" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";

const STORAGE_KEY = "subtitle-ui:theme";

function isThemePreference(value: string | null | undefined): value is ThemePreference {
  return value === "system" || value === "light" || value === "dark";
}

function getSystemTheme(): ResolvedTheme {
  if (typeof window === "undefined" || !window.matchMedia) {
    return "dark";
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function resolveTheme(theme: ThemePreference): ResolvedTheme {
  return theme === "system" ? getSystemTheme() : theme;
}

function applyResolvedTheme(resolved: ResolvedTheme) {
  if (typeof document === "undefined") return;
  document.documentElement.classList.toggle("dark", resolved === "dark");
  document.documentElement.dataset.mode = resolved;
}

function persistTheme(theme: ThemePreference) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Quota or private mode: still keep the in-memory preference.
  }
  window.__subtitleUiTheme = theme;
}

function readStoredTheme(): ThemePreference {
  if (typeof window === "undefined") {
    return "system";
  }
  const bootstrap = window.__subtitleUiTheme;
  if (isThemePreference(bootstrap)) {
    return bootstrap;
  }
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "oled") {
      persistTheme("dark");
      return "dark";
    }
    if (isThemePreference(stored)) {
      return stored;
    }
  } catch {
    return "system";
  }
  return "system";
}

class ThemeStore {
  theme = $state<ThemePreference>("system");
  resolvedTheme = $state<ResolvedTheme>("dark");

  constructor() {
    const stored = readStoredTheme();
    this.theme = stored;
    this.resolvedTheme = resolveTheme(stored);
    applyResolvedTheme(this.resolvedTheme);

    if (typeof window !== "undefined" && window.matchMedia) {
      window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
        if (this.theme !== "system") return;
        const resolved = getSystemTheme();
        this.resolvedTheme = resolved;
        applyResolvedTheme(resolved);
      });
    }
  }

  setTheme = (next: ThemePreference) => {
    persistTheme(next);
    const resolved = resolveTheme(next);
    this.theme = next;
    this.resolvedTheme = resolved;
    applyResolvedTheme(resolved);
  };
}

export const themeStore = new ThemeStore();

export function useTheme() {
  return themeStore;
}
