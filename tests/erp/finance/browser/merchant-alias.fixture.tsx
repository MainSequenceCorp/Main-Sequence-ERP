import React from "react";
import { createRoot } from "react-dom/client";
import "@dev-mainsequence/command-center-sdk/theme/styles.css";
import "@dev-mainsequence/command-center-sdk/styles.css";
import "../../../../src/erp/base/styles.css";
import "../../../../src/erp/finance/bank-reconciliation.css";
import { applyBaseTestTheme } from "../../base/support/theme";
import { DirectoryAliases } from "../../../../src/erp/base/MerchantAlias";
import { BaseApi } from "../../../../src/erp/base/api";
import { FinanceApi } from "../../../../src/erp/finance/api";
import { VendorSettlement } from "../../../../src/erp/finance/VendorSettlement";
import { SettlementDecision } from "../../../../src/erp/finance/SettlementDecision";

applyBaseTestTheme(matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
const movement = { uid: "booking", bank_account_uid: "account", version: 1, party_uid: null,
  payment_uid: null, signed_amount: "-24.00", currency_code: "EUR", booking_date: "2026-11-02", evidence: { remittance_text: "EXAMPLE" } };
createRoot(document.getElementById("root")!).render(location.search === "?directory"
  ? <DirectoryAliases api={new BaseApi((path, init) => fetch(path, init))} party="issuer" disabled={false}/>
  : location.search === "?vendor" ? <VendorSettlement api={new FinanceApi((path, init) => fetch(path, init))}
      movement={movement} size="medium" onReload={() => location.reload()} onClose={() => {}} onSaved={() => {}}/>
  : <SettlementDecision api={new FinanceApi((path, init) => fetch(path, init))} movement={movement} size="medium"
      canManage disabled={false} onReload={() => location.reload()} />);
