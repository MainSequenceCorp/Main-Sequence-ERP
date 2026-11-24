import {defineNavigationApplication} from "@dev-mainsequence/command-center-sdk/navigation";
function FinanceIcon({className}:{className?:string}) {return <svg aria-hidden="true" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M4 3h16v18H4zM7 7h10M7 11h4M7 15h4M14 11h3v6h-3z"/></svg>;}
export const bankReconciliationPath = "/finance/bank-reconciliation";
export function buildFinanceApplication(showBankReconciliation = false) {
  return defineNavigationApplication({
    id: "finance", label: "Finance", description: "Invoices, bills and recorded payments",
    href: "/finance/invoices", icon: FinanceIcon, defaultDestinationId: "finance.invoices",
    subApplications: [{ id: "finance.documents", label: "Financial records", destinations: [
      { id: "finance.invoices", label: "Invoices and bills", href: "/finance/invoices", icon: FinanceIcon },
      { id: "finance.payments", label: "Payments", href: "/finance/payments", icon: FinanceIcon },
      ...(showBankReconciliation ? [{
        id: "finance.bank-reconciliation", label: "Bank reconciliation", href: bankReconciliationPath, icon: FinanceIcon,
      }] : []),
    ] }],
  });
}
