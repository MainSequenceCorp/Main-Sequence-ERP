import React from "react";
import { createRoot } from "react-dom/client";
import "@dev-mainsequence/command-center-sdk/theme/styles.css";
import "@dev-mainsequence/command-center-sdk/styles.css";
import { applyBaseTestTheme } from "../../base/support/theme";
import { FinanceApi } from "../../../../src/erp/finance/api";
import { BankReconciliation } from "../../../../src/erp/finance/BankReconciliation";
import { repaymentContract } from "../../../../src/erp/finance/card-repayment";

applyBaseTestTheme(matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
const params = new URLSearchParams(location.search);
const api = new FinanceApi((path, init) => fetch(path, init), params.has("legacy") ? [] : [repaymentContract]);
const capabilities = params.has("reader") ? ["finance.read"] : ["finance.read", "finance.write", "finance.post"];
createRoot(document.getElementById("root")!).render(
  <BankReconciliation api={api} capabilities={capabilities} movementUid={params.get("movement_uid")}
    readSubmitted={async () => ({ items: [] })} />
);
