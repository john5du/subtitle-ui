import { enMessages, type MessageDictionary, type MessageKey } from "./messages/en";
import { zhCNMessages } from "./messages/zh-CN";

export type Locale = "en" | "zh-CN";
export type TranslationValues = Record<string, string | number | boolean | null | undefined>;
export type TranslateFn = (key: MessageKey, values?: TranslationValues) => string;

const DEFAULT_LOCALE: Locale = "zh-CN";
const STORAGE_KEY = "subtitle-ui:locale";

const dictionaries: Record<Locale, MessageDictionary> = {
  en: enMessages,
  "zh-CN": zhCNMessages
};

function interpolate(template: string, values?: TranslationValues) {
  if (!values) {
    return template;
  }

  return template.replace(/\{(\w+)\}/g, (_, token: string) => {
    const value = values[token];
    return value === undefined || value === null ? "" : String(value);
  });
}

function translate(locale: Locale, key: MessageKey, values?: TranslationValues) {
  const template = dictionaries[locale][key] ?? dictionaries.en[key] ?? key;
  return interpolate(template, values);
}

function isLocale(value: string | null | undefined): value is Locale {
  return value === "en" || value === "zh-CN";
}

function readClientLocale(): Locale {
  if (typeof window === "undefined") {
    return DEFAULT_LOCALE;
  }
  try {
    if (isLocale(window.__subtitleUiLocale)) {
      return window.__subtitleUiLocale;
    }
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (isLocale(stored)) {
      return stored;
    }
  } catch {
    return DEFAULT_LOCALE;
  }
  return DEFAULT_LOCALE;
}

class I18nStore {
  locale = $state<Locale>(readClientLocale());

  t: TranslateFn = (key, values) => translate(this.locale, key, values);

  setLocale = (locale: Locale) => {
    this.locale = locale;
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(STORAGE_KEY, locale);
      } catch {
        // ignore storage failures (private mode, etc.)
      }
      window.__subtitleUiLocale = locale;
    }
    if (typeof document !== "undefined") {
      document.documentElement.lang = locale;
    }
  };
}

export const i18n = new I18nStore();

/** Returns the reactive i18n store; `t`, `locale` and `setLocale` stay reactive in templates. */
export function useI18n() {
  return i18n;
}

export function initLocaleDocument() {
  if (typeof document !== "undefined") {
    document.documentElement.lang = i18n.locale;
  }
}

export { enMessages, translate };
export type { MessageKey };
