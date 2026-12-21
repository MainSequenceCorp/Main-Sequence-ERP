import React from "react";
import { createRoot } from "react-dom/client";
import "@dev-mainsequence/command-center-sdk/theme/styles.css";
import "@dev-mainsequence/command-center-sdk/styles.css";
import { applyBaseTestTheme } from "../../base/support/theme";
import { FinanceApi } from "../../../../src/erp/finance/api";
import { BankReconciliation, type Submitted } from "../../../../src/erp/finance/BankReconciliation";

applyBaseTestTheme(matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
const api = new FinanceApi((path, init) => fetch(path, init));
const readSubmitted = (signal?: AbortSignal) =>
  api.request<{ items: Submitted[] }>({ path: "/api/erp/v1/intake/finance/", signal });
createRoot(document.getElementById("root")!).render(
  <BankReconciliation api={api} capabilities={["finance.read", "finance.write", "finance.post"]}
    readSubmitted={readSubmitted} />
);
