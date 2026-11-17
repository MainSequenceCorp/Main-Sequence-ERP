import { useMemo, type ReactNode } from "react";
import { I18nextProvider, useTranslation } from "react-i18next";
import { CommandCenterLocalizationProvider } from "@dev-mainsequence/command-center-sdk/localization/react";
import { createSdkTranslator, crmI18n } from "./localization";

function LocalizedSdk({ children }: { children: ReactNode }) {
  const { i18n } = useTranslation("sdk");
  const locale = i18n.resolvedLanguage ?? "en";
  const translate = useMemo(() => createSdkTranslator(locale), [locale]);
  return <CommandCenterLocalizationProvider locale={locale} translate={translate}>{children}</CommandCenterLocalizationProvider>;
}

export function CrmLocalizationProvider({ children }: { children: ReactNode }) {
  return <I18nextProvider i18n={crmI18n}><LocalizedSdk>{children}</LocalizedSdk></I18nextProvider>;
}
