import React from "react";
import { createRoot } from "react-dom/client";
import "@dev-mainsequence/command-center-sdk/theme/styles.css";
import "@dev-mainsequence/command-center-sdk/styles.css";
import { applyBaseTestTheme } from "../../base/support/theme";
import { FinanceApi } from "../../../../src/erp/finance/api";
import { FinanceWorkspace } from "../../../../src/erp/finance/Workspace";
import { IntakeReviews } from "../../../../src/erp/finance/IntakeReviews";
import { reviewPath } from "../../../../src/erp/finance/intake";

applyBaseTestTheme(matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
const params = new URLSearchParams(location.search);
const api = new FinanceApi((path, init) => fetch(path, init), params.has("legacy") ? [] : [
  ...(!params.has("onlyV2") ? ["finance.document-admission@v1"] : []),
  ...(params.has("v2") ? ["finance.document-admission@v2"] : []),
  ...(!params.has("onlyExport") ? ["finance.statement-intake@v1"] : []),
  ...(params.has("exports") ? ["finance.export-intake@v1"] : []),
]);
const writer = !params.has("reader");
createRoot(document.getElementById("root")!).render(
  params.has("queue")
    ? <FinanceWorkspace api={api} path={reviewPath} navigate={() => {}} salesEnabled={false}
        capabilities={writer ? ["finance.read", "finance.write"] : ["finance.read"]} />
    : <div className="erp-control-surface">
        <IntakeReviews api={api} canWrite={writer} scope={params.has("bank")
          ? { bank_account_uid: "card" }
          : { target_kind: params.has("expense") ? "expense" : "invoice",
              target_uid: params.get("target") ?? "bill", company: params.get("company") ?? "company" }} />
      </div>
);
