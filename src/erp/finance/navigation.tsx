import {defineNavigationApplication} from "@dev-mainsequence/command-center-sdk/navigation";
import { employeeExpensesPath } from "./api";
import { destinations, link, type Destination } from "./accounting/model";
function FinanceIcon({className}:{className?:string}) {return <svg aria-hidden="true" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M4 3h16v18H4zM7 7h10M7 11h4M7 15h4M14 11h3v6h-3z"/></svg>;}
export const bankReconciliationPath = "/finance/bank-reconciliation";
export const automaticPostingPath = "/finance/settings/automatic-posting";
export function financeDestinationId(path: string, accounting = false) {
  const [, , module, area] = path.split("/");
  if (accounting && module === "accounting") return "finance.accounting." +
    (Object.hasOwn(destinations, area) ? area : area === "review" ? "journals" : "accounts");
  if (path === automaticPostingPath) return "finance.automatic-posting";
  const section = path.split("/")[2];
  return section === "employee-expenses" || section === "payments" ? `finance.${section}` : "finance.invoices";
}
export function buildFinanceApplication(accounting = false) {
  return defineNavigationApplication({
    id: "finance", label: "Finance", description: "Invoices, bills, employee expenses and recorded payments",
    href: "/finance/invoices", icon: FinanceIcon, defaultDestinationId: "finance.invoices",
    subApplications: [{ id: "finance.documents", label: "Financial records", destinations: [
      { id: "finance.invoices", label: "Invoices and bills", href: "/finance/invoices", icon: FinanceIcon },
      { id: "finance.employee-expenses", label: "Employee expenses", href: employeeExpensesPath, icon: FinanceIcon },
      { id: "finance.payments", label: "Payments", href: "/finance/payments", icon: FinanceIcon },
      {
        id: "finance.bank-reconciliation", label: "Bank reconciliation", href: bankReconciliationPath, icon: FinanceIcon,
      },
    ] }, ...(accounting ? [{
      id: "finance.accounting", label: "Accounting",
      destinations: Object.entries(destinations).map(([key, label]) => ({
        id: "finance.accounting." + key, label, href: link(key as Destination), icon: FinanceIcon,
      })),
    }] : []), { id: "finance.settings", label: "Settings", destinations: [
      { id: "finance.automatic-posting", label: "Automatic posting", href: automaticPostingPath, icon: FinanceIcon },
    ] }],
  });
}
