import { createInstance } from "i18next";
import { initReactI18next } from "react-i18next";
import { resolveCommandCenterLocale, sdkEnglishMessages, type SdkMessageKey, type TranslateSdkMessage } from "@dev-mainsequence/command-center-sdk/localization";
import de from "./locales/de.json" with { type: "json" };
import es from "./locales/es.json" with { type: "json" };
import fr from "./locales/fr.json" with { type: "json" };
import it from "./locales/it.json" with { type: "json" };

export const supportedCrmLocales = ["en", "es", "de", "fr", "it"] as const;
// Complete SDK catalogs; CRM feature text and server-authored labels are separate.
export const sdkCatalogs = { en: sdkEnglishMessages, es, de, fr, it } satisfies Record<typeof supportedCrmLocales[number], Record<SdkMessageKey, string>>;
export const crmI18n = createInstance();

// Every catalog is bundled. Initialization and language changes need no network
// or asynchronous catalog loading, so rapid host updates cannot finish out of order.
void crmI18n.use(initReactI18next).init({
  resources: Object.fromEntries(Object.entries(sdkCatalogs).map(([locale, sdk]) => [locale, { sdk }])),
  lng: "en",
  fallbackLng: "en",
  supportedLngs: [...supportedCrmLocales],
  defaultNS: "sdk",
  initImmediate: false,
  showSupportNotice: false,
  interpolation: { escapeValue: false },
  react: { useSuspense: false },
});

export function applyCrmLocale(value: unknown, root = typeof document === "undefined" ? undefined : document.documentElement): string {
  const locale = resolveCommandCenterLocale(value, supportedCrmLocales);
  if (crmI18n.resolvedLanguage !== locale) void crmI18n.changeLanguage(locale);
  if (root) {
    root.lang = locale;
    root.dir = crmI18n.dir(locale);
  }
  return locale;
}

export function createSdkTranslator(locale: string): TranslateSdkMessage {
  return (key, values) => crmI18n.exists(key, { ns: "sdk", lng: locale })
    ? String(crmI18n.t(key, { ...values, ns: "sdk", lng: locale }))
    : undefined;
}
