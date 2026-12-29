import { defineResourceApplication,type ResourceListResult } from "@dev-mainsequence/command-center-sdk/resource";
import { invoiceStatusCell } from "./InvoiceStatusCell";
import { documentPathV2 } from "./intake";
import type { Accounting } from "./accounting/model";
import { accountingClient } from "./accounting/client";
import { createStaticCollectionAdapter } from "../collections";
import type { ResourceHttpRequest } from "@dev-mainsequence/command-center-sdk/resource";
export const ROOT="/api/finance/v1";
export interface FinanceLine {
  description: string;
  quantity: string | null;
  unit_price: string | null;
  line_amount?: string | null;
  amount_basis?: "net" | "gross" | null;
  discount: string;
  tax_rate: string;
  net_total?: string;
  tax_total?: string;
  total?: string;
  source?: Record<string, unknown>;
}
export interface AllocationPage {items:Allocation[];pageInfo:{pageIndex:number;pageSize:number;totalItems:number;hasNextPage:boolean;hasPreviousPage:boolean};}
export interface Allocation {uid:string;invoice_uid:string;payment_uid:string;amount:string;state:string;invoice_reference:string;payment_reference:string;}
export interface InvoiceFile {
  artifact_uid: string;
  filename: string;
  media_type: string;
  sha256: string;
}
export interface InvoiceDocument {
  uid: string;
  filename: string;
  media_type: string;
  sha256: string;
  original: boolean;
}
export interface ImportPostingDecision {
  invoice_uid: string;
  operating_company_uid: string;
  supplier_uid: string;
  currency_uid: string;
  version: number;
  state: string;
  reason: string;
  eligible: boolean;
  can_recheck: boolean;
  policy_version: number;
  source: string;
  evidence_status?: string;
  evidence_complete?: boolean;
  automatic_at_receipt?: boolean;
  receipt_policy_version?: number | null;
  continuation_reason?: string;
  supplier?: {
    operating_company_uid: string;
    source: string;
    observed_party_uid: string;
    decision: string;
    issuer_reason?: string | null;
    canonical_party_uid?: string | null;
    canonical_party_display_name?: string;
  } | null;
}

export interface ImportPostingPolicy {
  operating_company_uid: string;
  operating_company_display_name?: string;
  source: string;
  source_active?: boolean;
  actor_display_name?: string;
  actor_uid?: string;
  current_actor_uid?: string;
  current_actor_display_name?: string;
  version: number;
  enabled: boolean;
  can_configure: boolean;
  supplier_uid?: string;
  supplier_display_name?: string;
  currency_uid?: string;
  currency_code?: string;
  period_start?: string;
  period_end?: string;
  maximum?: string;
  tax_rates?: string[];
}
export const inboxSource = "google-workspace.finance.mail-import";
export const importPolicyPath = ROOT + "/import-posting-policy/";
export interface EmployeeExpense {
  uid: string;
  name: string;
  display_name: string;
  state: "draft" | "reimbursable" | "partial" | "settled";
  outstanding?: string | null;
  operating_company_uid: string;
  company_name: string;
  supplier_uid: string | null;
  supplier_name: string | null;
  supplier_reference: string | null;
  printed_buyer: string | null;
  person_uid: string | null;
  employee_uid: string | null;
  person_name: string | null;
  person_link_status: "linked" | "pending";
  document_date: string | null;
  currency_code: string | null;
  total: string | null;
  version: number;
  original_document: InvoiceDocument;
}

export const employeeExpensesPath = "/finance/employee-expenses";
const expenseRoot = `${ROOT}/employee-expenses/`;

export function employeeExpenseState({state}: EmployeeExpense) {
  return ({draft: "Draft", reimbursable: "Reimbursable", partial: "Partially reimbursed", settled: "Settled"})[state] ?? "Unknown";
}

export function employeeExpenseAmount(expense: EmployeeExpense) {
  return expense.total === null
    ? "Not available"
    : [expense.total, expense.currency_code].filter(Boolean).join(" ");
}

export function employeeExpensePersonStatus(expense: EmployeeExpense) {
  return expense.employee_uid ? "Employee linked"
    : expense.person_link_status === "linked" ? "Person linked, employee pending"
    : "Person link pending";
}
export type InvoiceDocumentChange =
  | { kind: "add"; file: File }
  | { kind: "replace"; documentUid: string; file: File }
  | { kind: "remove"; documentUid: string };
export interface InvoiceCollection {
  collection_method?: string | null;
  collection_method_source?: "original" | "manual" | "mail" | null;
  collection_method_version?: number;
}
export interface FinanceRecord extends InvoiceCollection {invoice_file?:InvoiceFile|null;uid:string;name:string;version:number;state:string;kind:string;party_uid:string;party_name:string;operating_company_uid:string;company_name:string;currency_uid:string;currency_code:string;document_date:string;due_date?:string|null;notes:string;total:string;remaining:string;allocated:string;net_total?:string;tax_total?:string;external_reference?:string;source_purchase_order_uid:string|null;source_order_uid:string|null;source_order_name:string|null;payment_status:string;lines:FinanceLine[];allocations:Allocation[];allocations_page_info:AllocationPage["pageInfo"];postings:{account_role:string;amount:string;phase:string}[];[key:string]:unknown;}
export interface ResourceInfo {key:string;label:string;}
export interface SourceOrder {uid:string;name:string;version:number;customer_name:string;currency_code:string;net_total:string;}
export class ApiError extends Error { constructor(message: string,public status: number) { super(message); } }
async function responseError(response: Response): Promise<ApiError> {
  const payload = await response.json().catch(() => null);
  const validation = Array.isArray(payload?.detail)
    ? payload.detail.map((item: { loc?: string[]; msg?: string }) => `${item.loc?.slice(1).join(".")}: ${item.msg}`).join("; ")
    : undefined;
  return new ApiError(
    payload?.error?.message ?? validation ?? (typeof payload?.detail === "string" ? payload.detail : "Request failed"),
    response.status,
  );
}

function fileBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",", 2)[1]);
    reader.onerror = () => reject(new Error("The selected file could not be read."));
    reader.readAsDataURL(file);
  });
}

export class FinanceApi {
  readonly accounting?: Accounting;
  constructor(private transport: (path: string,init: RequestInit) => Promise<Response>,
    readonly contracts: readonly string[] = [], accounting?: Accounting | string) {
    this.accounting = typeof accounting === "string" ? accountingClient(this, accounting) : accounting;
  }
  async importPolicy(company: string, signal: AbortSignal) {
    const policy = await this.request<ImportPostingPolicy>({
      path: importPolicyPath, query: { operating_company_uid: company, source: inboxSource }, signal,
    });
    if (policy.operating_company_uid !== company || policy.source !== inboxSource ||
        typeof policy.enabled !== "boolean" || !Number.isInteger(policy.version)) {
      throw new Error("Cannot verify the company’s automatic posting rule.");
    }
    return policy;
  }
  async request<T>({ path,query,body,method="GET",signal }: Omit<ResourceHttpRequest,"method">&{ method?: ResourceHttpRequest["method"]; }): Promise<T> {
    const parameters=new URLSearchParams();
    for(const [key,value] of Object.entries(query??{})) if(value!==undefined&&value!==null&&value!=="") parameters.set(key,String(value));
    const url=parameters.size? `${path}?${parameters}`:path;
    const response=await this.transport(url,{ method,signal: AbortSignal.any([...(signal? [signal]:[]),AbortSignal.timeout(30000)]),headers: body===undefined? undefined:{ "Content-Type": "application/json" },body: body===undefined? undefined:JSON.stringify(body) });
    if (!response.ok) throw await responseError(response);
    return response.json() as Promise<T>;
  }
  invoiceDocuments(uid: string, signal: AbortSignal) {
    return this.request<{ items: InvoiceDocument[]; invoice_version: number }>({
      path: `${ROOT}/invoices/${uid}/documents/`, signal,
    });
  }
  async changeInvoiceDocument(
    uid: string, version: number, requestUid: string, change: InvoiceDocumentChange,
  ): Promise<FinanceRecord> {
    const path = `${ROOT}/invoices/${uid}/documents/`;
    const file = change.kind === "remove" ? undefined : change.file;
    return this.request<FinanceRecord>({
      path: change.kind === "add" ? path : `${path}${change.documentUid}/`,
      query: { expected_version: version, request_uid: requestUid },
      method: change.kind === "add" ? "POST" : change.kind === "replace" ? "PUT" : "DELETE",
      body: file && { filename: file.name, media_type: file.type, content_base64: await fileBase64(file) },
    });
  }
  async downloadInvoiceDocument(uid: string, documentUid: string, signal: AbortSignal) {
    return this.downloadDocument(`${ROOT}/invoices/${uid}/documents/${documentUid}/`, signal);
  }
  async downloadDeliveryOriginal(receiptUid: string, version: number, signal: AbortSignal) {
    const path = `${documentPathV2}${encodeURIComponent(receiptUid)}/original/?expected_version=${version}`;
    const { blob } = await this.downloadDocument(path, signal);
    const suffix = new Map([["application/pdf", "pdf"], ["image/png", "png"], ["image/jpeg", "jpg"]])
      .get(blob.type.split(";")[0]);
    if (!suffix || !blob.size) throw new Error("Cannot verify the submitted file.");
    return { blob, filename: "submitted-original." + suffix };
  }
  employeeExpense(uid: string, signal: AbortSignal) {
    return this.request<EmployeeExpense>({ path: `${expenseRoot}${encodeURIComponent(uid)}/`, signal });
  }
  linkExpensePerson(uid: string, personUid: string, version: number, signal: AbortSignal) {
    return this.request<EmployeeExpense>({
      path: `${expenseRoot}${encodeURIComponent(uid)}/person/`,
      method: "PUT", signal,
      body: { person_uid: personUid, expected_version: version },
    });
  }
  downloadExpenseOriginal(uid: string, documentUid: string, signal: AbortSignal) {
    return this.downloadDocument(`${expenseRoot}${encodeURIComponent(uid)}/documents/${encodeURIComponent(documentUid)}/`, signal);
  }
  employeeExpensesDefinition() {
    const adapter = createStaticCollectionAdapter<EmployeeExpense, string, ResourceListResult<EmployeeExpense>>({
      client: this,
      endpoints: { list: expenseRoot, discovery: `${expenseRoot}discovery/` },
      normalizeList: response => response,
      serializeListQuery: request => ({ page_index: request.pageIndex, page_size: request.pageSize, search: request.search }),
    });
    return defineResourceApplication({
      id: "employee-expenses", label: "Employee expenses", itemLabel: "expense", adapter,
      getId: (expense: EmployeeExpense) => expense.uid,
      activation: { resolve: (expense: EmployeeExpense) => ({ resource: "employee-expenses", uid: expense.uid }) },
      columns: [
        { id: "name", header: "Reference", importance: "primary", getValue: expense => expense.name },
        { id: "person-link-status", header: "Person link", importance: "secondary", getValue: employeeExpensePersonStatus },
        { id: "state", header: "Status", importance: "secondary", getValue: employeeExpenseState },
      ],
    });
  }
  private async downloadDocument(path: string, signal: AbortSignal) {
    const response = await this.transport(path, {
      method: "GET",
      signal: AbortSignal.any([signal, AbortSignal.timeout(30000)]),
    });
    if (!response.ok) throw await responseError(response);
    const match = response.headers.get("content-disposition")?.match(/filename\*=UTF-8''([^;]+)/i);
    const filename = match ? decodeURIComponent(match[1]) : undefined;
    return { blob: await response.blob(), filename };
  }
  definition(info: ResourceInfo) {
    const path=`${ROOT}/${info.key}/`;
    const adapter=createStaticCollectionAdapter<FinanceRecord,string,ResourceListResult<FinanceRecord>>({ client: this,endpoints: { list: path,discovery: `${path}discovery/`,detail: uid => `${path}${uid}/` },normalizeList: response => response,serializeListQuery: request => ({ page_index: request.pageIndex,page_size: request.pageSize,search: request.search,...request.filters }) });
    return defineResourceApplication({ id: info.key,label: info.label,itemLabel: "record",getId: (item: FinanceRecord) => item.uid,adapter,columns: [
      { id: "name", header: "Name", importance: "primary", getValue: (item: FinanceRecord) => item.name },
      ...(info.key === "invoices" ? [{ id: "state", header: "Status", renderCell: invoiceStatusCell }] : []),
    ],activation: { resolve: (item: FinanceRecord) => ({ resource: info.key,uid: item.uid }) } });
  }
}
