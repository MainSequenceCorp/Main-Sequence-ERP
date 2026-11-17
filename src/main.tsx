import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@dev-mainsequence/command-center-sdk/theme/fonts.css";
import "@dev-mainsequence/command-center-sdk/theme/styles.css";
import "@dev-mainsequence/command-center-sdk/styles.css";
import "@dev-mainsequence/command-center-sdk/theme/markdown.css";
import "@dev-mainsequence/command-center-ai/styles.css";
import "./erp/crm/styles.css";
import "./erp/base/styles.css";
import App from "./app/App";
import Storefront from "./erp/commerce/Storefront";
import { CrmLocalizationProvider } from "./platform/localization/LocalizationProvider";
import { applyCrmLocale } from "./platform/localization/localization";

applyCrmLocale("en");

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <CrmLocalizationProvider>{window.location.pathname.startsWith("/shop/") ? <Storefront /> : <App />}</CrmLocalizationProvider>
  </StrictMode>,
);
