import { useEffect, useRef, useState } from "react";
import { Button, Input } from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationCard, ApplicationPageStack } from "@dev-mainsequence/command-center-sdk/layout";
import { ResourceActionConfirmationDialog } from "@dev-mainsequence/command-center-sdk/views";
import { FormField } from "../FormField";
import { SupportingDocuments, useInvoiceDocuments } from "./SupportingDocuments";
import type { FinanceApi, FinanceRecord, InvoiceDocument, InvoiceDocumentChange } from "./api";

const mediaTypes = ["application/pdf", "image/png", "image/jpeg"];
const maxBytes = 2_000_000;

export function InvoiceFileCard({ api, invoice, canWrite, disabled, pending, change, reloadInvoice }: {
  api: FinanceApi;
  invoice: FinanceRecord;
  canWrite: boolean;
  disabled: boolean;
  pending: boolean;
  change: (requestUid: string, command: InvoiceDocumentChange) => Promise<boolean>;
  reloadInvoice: () => void;
}) {
  const files = useInvoiceDocuments(api, invoice);
  const { items, loading, error: loadError, stale: newerVersion } = files;
  const [downloadError, setDownloadError] = useState("");
  const [edit, setEdit] = useState<{ kind: "add" | "replace"; document?: InvoiceDocument }>();
  const [remove, setRemove] = useState<InvoiceDocument>();
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState("");
  const [downloading, setDownloading] = useState<string>();
  const downloadRequest = useRef<AbortController | null>(null);
  const request = useRef("");
  const removeRequest = useRef("");

  useEffect(() => () => downloadRequest.current?.abort(), []);

  const locked = disabled || !items;

  function choose(action?: typeof edit) {
    setEdit(action);
    setFile(null);
    setFileError("");
    request.current = crypto.randomUUID();
  }

  async function download(document: InvoiceDocument) {
    if (downloadRequest.current) return;
    const controller = new AbortController();
    downloadRequest.current = controller;
    setDownloading(document.uid);
    setDownloadError("");
    try {
      const { blob, filename } = await api.downloadInvoiceDocument(invoice.uid, document.uid, controller.signal);
      if (controller.signal.aborted) return;
      const url = URL.createObjectURL(blob);
      const anchor = window.document.createElement("a");
      anchor.href = url;
      anchor.download = filename ?? document.filename;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (cause) {
      if (!controller.signal.aborted) {
        setDownloadError(cause instanceof Error ? cause.message : "Could not download the document.");
      }
    } finally {
      downloadRequest.current = null;
      if (!controller.signal.aborted) setDownloading(undefined);
    }
  }

  return <ApplicationCard header={<h2>Supporting documents</h2>}>
    <ApplicationPageStack>
      {loading && <p role="status">Loading supporting documents…</p>}
      {loadError && <div>
        <p role="alert">{loadError}</p>
        <Button variant="secondary" onClick={files.reload}>Reload documents</Button>
      </div>}
      {newerVersion && !loading && !pending && !loadError &&
        <Button variant="secondary" disabled={disabled} onClick={reloadInvoice}>Reload invoice to edit documents</Button>}
      {items && <SupportingDocuments files={items}>{document => <>
          <Button variant="secondary" aria-label={`Download ${document.filename}`} disabled={Boolean(downloading)}
            pending={downloading === document.uid} onClick={() => void download(document)}>Download</Button>
          {canWrite && <>
            <Button variant="secondary" aria-label={`Replace ${document.filename}`} disabled={locked}
              onClick={() => choose({ kind: "replace", document })}>Replace</Button>
            <Button variant="secondary" className="erp-destructive" aria-label={`Remove ${document.filename}`} disabled={locked}
              onClick={() => { removeRequest.current = crypto.randomUUID(); setRemove(document); }}>Remove</Button>
          </>}
      </>}</SupportingDocuments>}
      {downloadError && <p role="alert">{downloadError}</p>}
      {canWrite && (!edit ? <div>
        <Button variant="secondary" disabled={locked} onClick={() => choose({ kind: "add" })}>Add document</Button>
      </div> : <form onSubmit={async event => {
        event.preventDefault();
        if (!file || locked) return;
        const command = edit.document
          ? { kind: "replace" as const, documentUid: edit.document.uid, file }
          : { kind: "add" as const, file };
        if (await change(request.current, command)) choose();
      }}>
        <ApplicationPageStack>
          {edit.document && <p style={{ overflowWrap: "anywhere" }}>Replacing {edit.document.filename}</p>}
          <FormField
            label={edit.kind === "replace" ? "Replacement file" : "Supporting document"}
            help="Choose a PDF, PNG or JPEG up to 2 MB."
            error={fileError || undefined}
            required
            disabled={locked}
          >
            <Input type="file" key={edit.document?.uid ?? "new"} accept={mediaTypes.join(",")} required
              onChange={event => {
                const next = event.target.files?.[0] ?? null;
                request.current = crypto.randomUUID();
                if (next && (next.size > maxBytes || !next.size || !mediaTypes.includes(next.type))) {
                  setFileError("Choose a nonempty PDF, PNG or JPEG up to 2 MB.");
                  setFile(null);
                  event.target.value = "";
                  return;
                }
                setFileError("");
                setFile(next);
              }}
            />
          </FormField>
          <div className="posting-actions">
            <Button variant="primary" type="submit" disabled={!file || locked} pending={pending}>
              {edit.kind === "replace" ? "Save replacement" : "Upload document"}
            </Button>
            <Button variant="secondary" type="button" disabled={pending} onClick={() => choose()}>Cancel</Button>
          </div>
        </ApplicationPageStack>
      </form>)}
    </ApplicationPageStack>
    <ResourceActionConfirmationDialog
      open={Boolean(remove)}
      title="Remove supporting document?"
      actionLabel="Remove document"
      confirmButtonLabel="Remove document"
      description={remove && `${remove.filename} will be removed from the active documents. Its history will be retained.`}
      confirmationValue=""
      onConfirmationValueChange={() => {}}
      pending={pending}
      confirmDisabled={locked}
      onClose={() => { if (!pending) setRemove(undefined); }}
      onConfirm={async () => {
        if (remove && !locked) {
          await change(removeRequest.current, { kind: "remove", documentUid: remove.uid });
          setRemove(undefined);
        }
      }}
    />
  </ApplicationCard>;
}
