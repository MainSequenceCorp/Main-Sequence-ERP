export const intakeContract = "base.document-intake@v1";
export const intakeRoot = "/api/base/v1/documents/";
export const pageSize = 10;
export const formats = new Map([["application/pdf", "PDF"], ["image/png", "PNG"], ["image/jpeg", "JPEG"]]);

export type Company = { uid: string; display_name: string };
export type Capabilities = {
  contract: typeof intakeContract;
  enabled: boolean;
  can_upload: boolean;
  companies: Company[];
  media_types: string[];
  max_bytes: number;
};
export const statusLabels = {
  queued: "Queued", processing: "Processing", retry: "Retry available", succeeded: "Extracted",
  review: "Needs review", duplicate: "Duplicate", failed: "Failed",
};
export type Revision = {
  contract: typeof intakeContract;
  operating_company_uid: string;
  document_uid: string;
  display_name: string;
  revision: number;
  version: number;
  is_head: boolean;
  source: "upload" | "artifact";
  media_type: string;
  byte_length: number;
  created_at: string;
  status: keyof typeof statusLabels;
  can_sync: boolean;
  can_replace: boolean;
  retry_after: number | null;
};
export type RevisionPage = {
  contract: typeof intakeContract;
  items: Revision[];
  total: number;
  page_index: number;
  page_size: number;
};

const uuid = (value: string) => typeof value === "string" &&
  /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value) && !/^0[-0]+$/.test(value);
const label = (value: string) => typeof value === "string" && value.trim().length > 0 &&
  !uuid(value.trim()) && !/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/.test(value);
const positive = (value: number) => Number.isSafeInteger(value) && value > 0;
const unique = (values: string[]) => new Set(values).size === values.length;

export function enabledIntake(value: Capabilities) {
  if (value?.contract !== intakeContract || value.enabled !== true) return;
  if (typeof value.can_upload !== "boolean" || !positive(value.max_bytes) ||
      !Array.isArray(value.media_types) || !Array.isArray(value.companies) ||
      !value.companies.every(c => c && uuid(c.uid) && label(c.display_name)) ||
      !unique(value.companies.map(c => c.uid)) ||
      !unique(value.companies.map(c => c.display_name.trim().toLowerCase()))) {
    throw new Error("Cannot verify company access.");
  }
  const media_types = [...formats.keys()].filter(type => value.media_types.includes(type));
  return { ...value, media_types, max_bytes: Math.min(2_000_000, value.max_bytes),
    can_upload: value.can_upload && media_types.length > 0 };
}

export function validRevision(row: Revision, company: string) {
  return row?.contract === intakeContract && uuid(company) && row.operating_company_uid === company &&
    uuid(row.document_uid) && label(row.display_name) && positive(row.revision) && positive(row.version) &&
    typeof row.is_head === "boolean" && (row.source === "upload" || row.source === "artifact") &&
    formats.has(row.media_type) && positive(row.byte_length) && typeof row.created_at === "string" &&
    Number.isFinite(Date.parse(row.created_at)) && typeof row.status === "string" && Object.hasOwn(statusLabels, row.status) &&
    typeof row.can_sync === "boolean" && typeof row.can_replace === "boolean" &&
    (row.retry_after === null || row.retry_after === 0 || positive(row.retry_after)) &&
    (row.is_head || (!row.can_sync && !row.can_replace)) &&
    (!row.can_sync || ["queued", "processing", "retry"].includes(row.status));
}

export function verifyPage(page: RevisionPage, company: string, index: number, history?: Revision) {
  const offset = index * pageSize;
  if (page?.contract !== intakeContract || page.page_index !== index || page.page_size !== pageSize ||
      !Number.isSafeInteger(page.total) || page.total < 0 || !Array.isArray(page.items) ||
      page.items.length !== Math.max(0, Math.min(pageSize, page.total - offset)) ||
      !page.items.every((item, position) => validRevision(item, company) && (history
        ? item.document_uid === history.document_uid && item.display_name === history.display_name &&
          item.is_head === (offset + position === 0) && item.revision === page.total - offset - position
        : item.is_head)) ||
      (!history && (!unique(page.items.map(row => row.document_uid)) ||
        !unique(page.items.map(row => row.display_name))))) {
    throw new Error("Cannot verify the document list.");
  }
  return page;
}

export function uploadCommand(company: string, file: File, content: string, head?: Revision) {
  if (!uuid(company) || (head && (!validRevision(head, company) || !head.is_head || !head.can_replace))) {
    throw new Error("Cannot replace this revision.");
  }
  return { request_uid: crypto.randomUUID(), operating_company_uid: company, media_type: file.type,
    content_base64: content, expected_head_revision: head?.revision ?? 0,
    ...(head && { document_uid: head.document_uid }) };
}

// A lost response can be replayed after another user has already replaced this version.
export function matchesUpload(row: Revision, company: string, file: File, head?: Revision) {
  return validRevision(row, company) && row.source === "upload" && row.byte_length === file.size &&
    row.media_type === file.type && row.revision === (head?.revision ?? 0) + 1 &&
    (!head || (row.document_uid === head.document_uid && row.display_name === head.display_name));
}

export function matchesSync(row: Revision, head: Revision) {
  return validRevision(row, head.operating_company_uid) && row.document_uid === head.document_uid &&
    row.display_name === head.display_name && row.revision === head.revision && row.version >= head.version &&
    row.source === head.source && row.media_type === head.media_type && row.byte_length === head.byte_length;
}
