import type { GuideElement, TutorialDefinition } from "@dev-mainsequence/command-center-sdk/guide";

// The tour follows the same English labels as the ERP pages and their written guides.
// Only the SDK controls change with the host's locale.
const messages: Record<string, string> = {};
export const translate = (key: string) => messages[key];

function words(key: string, instruction: string, title: string, body: string) {
  messages[key] = instruction;
  messages[key + ".title"] = title;
  messages[key + ".body"] = body;
  return { noteKey: key, explanationKey: key };
}

function stop(route: string, anchor: string, instruction: string, title: string, body: string): GuideElement {
  return { route, anchors: [anchor], next: true, ...words(route + "." + instruction, instruction, title, body) };
}

function connector(anchor: string, name: string, explanation: string): GuideElement {
  return {
    ...stop("/connectors", anchor, "Check access to " + name, "Before you choose Configure", explanation),
    fallback: {
      anchors: ["connector-catalog"],
      ...words(anchor + ".missing", "Look for " + name, "If the service is missing",
        "Clear Search connectors. If the service is still missing, ask your administrator to check availability and your access."),
    },
  };
}

function tour(key: string, name: string, guide: string, title: string, value: string, ...elements: GuideElement[]) {
  messages[key] = name;
  messages[key + ".title"] = title;
  messages[key + ".value"] = value;
  return {
    key, titleKey: key, guide: "/docs/" + guide + "/",
    steps: [{
      key, scope: "user", path: { elements, marksDoneAtEnd: true },
      copy: { titleKey: key + ".title", valueKey: key + ".value", unlockKeys: elements.slice(0, 3).map(item => item.noteKey) },
    }],
  } satisfies TutorialDefinition & { guide: string };
}

export const tours = [
  tour("crm", "CRM", "crm", "Plan a customer follow-up",
    "Find a customer, check the deal and see who should follow up.",
    stop("/contacts", "crm-records", "Find a contact", "Start with a person",
      "Try a name or email in Search contacts. Check the company before assuming two people with the same name are the same contact."),
    stop("/deals", "deal-views", "Compare deal stages", "Board or list",
      "The board groups deals by stage. Use List view to search for a particular deal, then compare its value and expected close date."),
    stop("/tasks", "crm-records", "Check the next task", "Who follows up?",
      "Look for an open task and check its owner and due date. A completed call can still leave a separate follow-up open.")),
  tour("directory", "Business Directory", "directory", "Check who works where",
    "Match a person to the right organization before adding a new record.",
    stop("/directory/people", "directory-records", "Find a person", "Shared contact details",
      "Search for the person first. Use People here for contact details and the separate People module for employment records."),
    stop("/directory/business-entities", "directory-records", "Identify the organization", "Check the legal name",
      "A trading name can cover several companies. Compare the legal name with the original document before using an existing business entity."),
    stop("/directory/affiliations", "directory-records", "Check their affiliation", "A role can change",
      "An affiliation connects the two records. Check the role and dates to tell a current relationship from an earlier one.")),
  tour("catalog", "Catalog", "catalog", "Check an item before quoting",
    "Find what you sell and see how quantities are measured.",
    stop("/catalog/items", "catalog-records", "Look up a product or service", "What goes on the order?",
      "Search by item name. Check whether it is a physical product or a service and which unit is used for sales."),
    stop("/catalog/units", "catalog-records", "Compare units of measure", "Check the quantity",
      "Units can be converted within a group. For example, an hour and a minute can describe the same service time.")),
  tour("sales", "Sales", "sales/orders", "Follow a quotation to an order",
    "Distinguish a draft from an accepted order before arranging delivery.",
    stop("/sales/orders", "sales-orders", "Find the customer’s quotation", "Start with the reference",
      "Search by customer or quotation reference. If you have editing access, New quotation starts a draft with the customer, company and currency."),
    stop("/sales/orders", "sales-orders", "Read the order status", "What has the customer agreed to?",
      "Quoted means the terms were shared. Confirmed means the agreed terms are fixed and the order can move on to delivery or billing.")),
  tour("finance", "Finance", "finance", "Check what is still owed",
    "Distinguish a bill, an employee expense and a payment.",
    stop("/finance/invoices", "finance-records", "Check the bill and balance", "Posting and payment",
      "Find a reference or supplier. Accounting status tells you whether a bill is posted. Check payment confirmation and the balance separately."),
    stop("/finance/employee-expenses", "employee-expenses", "Look for personal purchases", "Who was billed?",
      "A document addressed to a person can appear here as a draft expense. Check the printed buyer and operating company before treating it as a missing bill."),
    stop("/finance/payments", "finance-records", "Trace the recorded payment", "Check how much was applied",
      "A payment can cover several bills or have money left to allocate. Recording a payment in Finance does not transfer money.")),
  tour("projects", "Projects and services", "projects", "Plan delivery work",
    "Follow a project from its customer commitment to individual tasks.",
    stop("/projects/projects", "project-records", "Find the project", "What was promised?",
      "Identify the customer and current project status. A project can also start from a confirmed service order."),
    stop("/projects/tasks", "project-records", "Check delivery tasks", "Who is doing the work?",
      "Check the assignee and deadline for each task. Recorded minutes help compare effort with the estimate.")),
  tour("people", "People", "people", "Check an employee’s absence",
    "Identify the employer and distinguish a request from an approved absence.",
    stop("/people/employees", "people-records", "Find the employee", "Check the employer",
      "Match the person and operating company. An employee record holds job details and employment dates."),
    stop("/people/absences", "people-records", "Review the requested dates", "Check the decision",
      "Compare the dates with the employee and request status. A submitted request still needs a decision from another authorized person.")),
  tour("collaboration", "Collaboration", "collaboration", "Choose who can read a discussion",
    "Compare a shared conversation with one linked to a project.",
    stop("/collaboration/shared", "discussion-records", "Check the shared audience", "Shared discussions",
      "Everyone with permission to read Collaboration can see these messages. Keep private details out of shared topics."),
    stop("/collaboration/projects", "discussion-records", "Check the project audience", "Project discussions",
      "When Projects is available, choose the relevant project to see its discussions. Readers also need access to that project.")),
  tour("marketing", "Marketing", "marketing", "Preview a mailing",
    "Check subscriptions and understand which results are simulated.",
    stop("/marketing/subscribers", "marketing-records", "Review the audience", "Check subscription status",
      "Find the person and check their subscription before including them. A withdrawn subscription can explain a missing recipient."),
    stop("/marketing/mailings", "mailing-preview", "Check the preview mode", "Local capture",
      "Messages stay in ERP. Opens and replies are simulations, so you can review a mailing without contacting anyone.")),
  tour("inventory", "Inventory", "inventory", "Explain a stock balance",
    "Compare available stock with the movements behind it.",
    stop("/inventory/balances", "inventory-records", "Check available quantities", "On hand and reserved",
      "Check the item and location together. If ten units are on hand and three are reserved, seven are available."),
    stop("/inventory/movements", "inventory-records", "Trace the movement", "Reservation or delivery?",
      "Check the source, destination and status. Ready can reserve stock, while Done records the physical change.")),
  tour("purchasing", "Purchasing", "purchasing/orders", "Track a supplier order",
    "Check whether the terms are agreed and the goods or services have arrived.",
    stop("/purchasing/orders", "purchase-orders", "Find a supplier order", "Check the reference",
      "Search by supplier or reference. RFQ ready means a request for quotation is prepared. Confirmed means the terms are agreed."),
    stop("/purchasing/orders", "purchase-orders", "Check receipt status", "Before creating a bill",
      "A confirmed order can still be waiting for goods. Check each line for a completed receipt or service acceptance before preparing the supplier bill.")),
  tour("manufacturing", "Manufacturing", "manufacturing", "Follow a production batch",
    "Check the recipe, then see where the team tracks production.",
    stop("/manufacturing/boms", "manufacturing-records", "Find the bill of materials", "The recipe",
      "Check the output product and the components needed for one batch. Use the active recipe for new production orders."),
    stop("/manufacturing/orders", "manufacturing-records", "Check the production order", "From components to finished goods",
      "Check whether components are reserved and which operations remain. Finishing a batch records the full output.")),
  tour("commerce", "Website and commerce", "commerce", "Follow an online service order",
    "Trace a service from the website preview to checkout and payment status.",
    stop("/commerce/sites", "commerce-records", "Find the website", "Customer preview",
      "Check the website and its publication status. The customer preview lets you see what visitors can browse."),
    stop("/commerce/offers", "commerce-records", "Check a service offer", "What customers see",
      "Compare the published service and unit price with the intended offer. A saved draft is still private."),
    stop("/commerce/checkouts", "commerce-records", "Trace the checkout", "Order and payment",
      "A checkout creates an order. Look for its linked invoice and recorded payment status before assuming money was collected.")),
  tour("reporting", "Reporting and automation", "reporting", "Check how current a report is",
    "Find a saved report, review its last run and check the refresh schedule.",
    stop("/reporting/definitions", "report-records", "Identify the report", "Check its scope",
      "Review the report type and source search. They determine which records a run will include."),
    stop("/reporting/runs", "report-records", "Find a completed run", "Check when it ran",
      "A run captures results over a period of time. Compare its capture time with any recent changes to the source records."),
    stop("/reporting/schedules", "report-records", "Review the schedule", "When will it run again?",
      "A schedule requests a refresh. Return to Report runs to verify that the latest refresh actually finished.")),
  tour("settings", "Settings", "settings/user-preferences", "Make ERP fit your work",
    "Find personal preferences and services available to your team.",
    stop("/user-preferences", "locale-preferences", "Check language and time zone", "Your preferences",
      "Check which language and time zone apply to your account. You can use the shared default for the language."),
    stop("/user-preferences", "menu-preferences", "Find a missing module", "Menu preferences",
      "Show a hidden module and save menu preferences when you want it back. Ask an administrator about inactive or restricted modules."),
    stop("/connectors", "connector-catalog", "Find connected services", "Access in ERP",
      "Search for a service by name. An administrator controls availability here, while each account has its own permissions.")),
  tour("banking", "Banking", "settings/connectors/banking", "Trace a bank charge",
    "Find bank settings and see where to check a debit against a bill.",
    stop("/connectors", "connector-catalog", "Find Banking", "Settings → Connectors",
      "Look for Banking in the list. An administrator can enable it once Finance is active."),
    connector("banking-controls", "Banking",
      "If access is off, ask an administrator. Configure lets you link an account to the right company and preview transactions. Choose Next to explore without connecting."),
    stop("/finance/bank-reconciliation", "bank-review", "Check transactions to review", "Compare the booking",
      "Check the date, currency and amount against your statement. An empty queue can mean the movement was already saved."),
    stop("/finance/bank-reconciliation", "bank-saved", "Find a saved movement", "Has the bill been paid?",
      "Choose the Finance bank account and look for the debit. Check Why unmatched? or the linked payment and allocation before treating a bill as paid.")),
  tour("google_workspace", "Google Workspace", "google-workspace", "Find records from Google",
    "Check account access and find out where contacts, emails and bills appear.",
    stop("/connectors", "connector-catalog", "Find Google Workspace", "Settings → Connectors",
      "Use Search connectors if the list is long. Check that you are in the right environment before choosing an account."),
    connector("google-controls", "Google Workspace",
      "If access is off, ask an administrator. Configure lets you check the Google account and its permissions. Choose Next to explore without granting access."),
    stop("/directory/people", "directory-records", "Find a saved Google contact", "Add to People",
      "After choosing Add to People in Google Contacts, search here by email. Open the person to check whether they also have a CRM profile."),
    stop("/contacts", "crm-records", "Find a Gmail correspondent", "Contacts and meetings",
      "Search by email after creating or linking a contact from Gmail. For a meeting from Calendar, look in CRM → Interactions."),
    stop("/emails", "crm-emails", "Check shared messages", "Who can see the message?",
      "Only messages saved to CRM appear here. Review the intended audience before publishing email from Gmail."),
    stop("/finance/invoices", "finance-records", "Look for an Inbox bill", "Company or personal purchase?",
      "Search for the supplier or reference. For a document addressed to a person, check Finance → Employee expenses as well.")),
];

export type Tour = typeof tours[number];

export function availableTours(routes: ReadonlySet<string>): Tour[] {
  return tours.flatMap(tour => {
    const [step] = tour.steps;
    const elements = step.path.elements.filter(element => routes.has(element.route!));
    return elements.length ? [{ ...tour, steps: [{ ...step, path: { ...step.path, elements } }] }] : [];
  });
}
