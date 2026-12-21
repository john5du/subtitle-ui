/// <reference types="vite/client" />

interface Window {
  __subtitleUiLocale?: string;
  __subtitleUiTheme?: string;
}

interface ImportMetaEnv {
  readonly VITE_API_BASE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
