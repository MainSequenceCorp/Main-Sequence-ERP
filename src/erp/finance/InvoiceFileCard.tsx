import { useEffect, useRef, useState } from "react";
import { Button, Input } from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationCard, ApplicationPageStack } from "@dev-mainsequence/command-center-sdk/layout";
import { FormField } from "../FormField";
import type { FinanceApi, FinanceRecord } from "./api";

const mediaTypes = ["application/pdf", "image/png", "image/jpeg"];
const maxBytes = 2_000_000;

export function InvoiceFileCard({ api, bill, canAttach, disabled, attach }: {
  api: FinanceApi;
  bill: FinanceRecord;
  canAttach: boolean;
  disabled: boolean;
  attach: (file: File) => Promise<void>;
}) {
  const original = bill.invoice_file;
  const [selected, setSelected] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");
  const downloadRequest = useRef<AbortController | null>(null);
  useEffect(() => () => downloadRequest.current?.abort(), []);

  async function download(filename: string) {
    if (downloadRequest.current) return;
    const request = new AbortController();
    downloadRequest.current = request;
    setDownloading(true);
    setError("");
    try {
      const file = await api.downloadInvoiceFile(bill.uid, request.signal);
      if (request.signal.aborted) return;
      const url = URL.createObjectURL(file);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (cause) {
      if (!request.signal.aborted) {
        setError(cause instanceof Error ? cause.message : "The original invoice file could not be downloaded.");
      }
    } finally {
      downloadRequest.current = null;
      if (!request.signal.aborted) setDownloading(false);
    }
  }

  return (
    <ApplicationCard header={<h2>Original invoice file</h2>}>
      <ApplicationPageStack>
        {original ? (
          <>
            <p style={{ overflowWrap: "anywhere" }}>{original.filename}</p>
            <Button type="button" pending={downloading} onClick={() => void download(original.filename)}>
              Download original
            </Button>
          </>
        ) : canAttach ? (
          <form onSubmit={async event => {
            event.preventDefault();
            if (!selected || disabled || uploading) return;
            setUploading(true);
            try {
              await attach(selected);
            } finally {
              setUploading(false);
            }
          }}>
            <ApplicationPageStack>
              <FormField
                label="Choose original file"
                help="Select the supplier’s original PDF, PNG, or JPEG. Finance can attach one original to this bill."
                description="PDF, PNG, or JPEG up to 2 MB."
                error={error || undefined}
                required
                disabled={disabled}
              >
                <Input
                  type="file"
                  accept={mediaTypes.join(",")}
                  required
                  onChange={event => {
                    const file = event.target.files?.[0] ?? null;
                    if (file && (file.size > maxBytes || !file.size || !mediaTypes.includes(file.type))) {
                      setError("Choose a nonempty PDF, PNG, or JPEG up to 2 MB.");
                      setSelected(null);
                      event.target.value = "";
                      return;
                    }
                    setError("");
                    setSelected(file);
                  }}
                />
              </FormField>
              <Button type="submit" disabled={!selected || disabled} pending={uploading}>
                Attach original
              </Button>
            </ApplicationPageStack>
          </form>
        ) : (
          <p>No original invoice file attached.</p>
        )}
        {original && error && <p role="alert">{error}</p>}
      </ApplicationPageStack>
    </ApplicationCard>
  );
}
