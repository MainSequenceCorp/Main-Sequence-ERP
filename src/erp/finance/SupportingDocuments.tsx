import { useEffect, useRef, useState, type ReactNode } from "react";
import type { FinanceApi, FinanceRecord, InvoiceDocument } from "./api";
import "./supporting-documents.css";

type DocumentList = Awaited<ReturnType<FinanceApi["invoiceDocuments"]>>;

// Document actions must refer to the version of the invoice being viewed.
export function useInvoiceDocuments(api: FinanceApi, invoice: FinanceRecord) {
  const [revision, retry] = useState(0);
  const [result, setResult] = useState<{
    invoice: FinanceRecord; revision: number; documents?: DocumentList; error?: string;
  }>();
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    void api.invoiceDocuments(invoice.uid, signal).then(documents => {
      if (!signal.aborted) setResult({ invoice, revision, documents });
    }).catch(() => {
      if (!signal.aborted) setResult({ invoice, revision, error: "Could not load supporting documents." });
    });
    return () => controller.abort();
  }, [api, invoice, revision]);

  const current = result?.invoice === invoice && result.revision === revision ? result : undefined;
  const stale = !!current?.documents && current.documents.invoice_version !== invoice.version;
  return {
    items: stale ? undefined : current?.documents?.items,
    loading: !current, error: current?.error, stale, reload: () => retry(value => value + 1),
  };
}

const fileTypes: Record<string, string> = {
  "application/pdf": "PDF", "image/png": "PNG", "image/jpeg": "JPEG",
};

export function SupportingDocuments({ files, children }: {
  files: InvoiceDocument[];
  children: (file: InvoiceDocument) => ReactNode;
}) {
  if (!files.length) return <p>No supporting documents.</p>;
  return <div className="finance-documents">
    <table aria-label="Supporting documents">
      <thead><tr><th scope="col">Document</th><th scope="col">Format</th><th scope="col">Actions</th></tr></thead>
      <tbody>{files.map(file => <DocumentRow key={file.uid} file={file}>{children(file)}</DocumentRow>)}</tbody>
    </table>
  </div>;
}

function DocumentRow({ file, children }: { file: InvoiceDocument; children: ReactNode }) {
  // Preserve direct links that were copied from earlier versions of the bill.
  const ref = useRef<HTMLTableRowElement>(null);
  const id = "attachment-" + file.uid;
  useEffect(() => {
    if (window.location.hash === "#" + id) ref.current?.focus();
  }, [id]);
  return <tr ref={ref} id={id} tabIndex={-1}>
    <th scope="row"><h3>{file.filename}</h3></th>
    <td>{fileTypes[file.media_type] ?? "File"}</td>
    <td><div className="finance-documents__actions">{children}</div></td>
  </tr>;
}
