import { useRef, useState } from "react";
import { Button } from "@dev-mainsequence/command-center-sdk/controls";
import { ResourceActionConfirmationDialog } from "@dev-mainsequence/command-center-sdk/views";
import { ApiError, ROOT, type FinanceApi, type FinanceRecord } from "./api";
import { canReviewCollection, collectionPreview, proposedCollection } from "./invoice-status";

type Props = {
  api: FinanceApi;
  bill: FinanceRecord;
  canWrite: boolean;
  disabled: boolean;
  onBusy: (busy: boolean) => void;
  onError: (message: string, mustReload: boolean) => void;
  reload: () => void;
};

export function CollectionReview({ api, bill, canWrite, disabled, onBusy, onError, reload }: Props) {
  const [proposal, setProposal] = useState<{ label: string; request: ReturnType<typeof collectionPreview> }>();
  const [busy, setBusy] = useState(false);
  const active = useRef(false);
  if (!canReviewCollection(bill, canWrite)) return null;

  async function submit(execute: boolean) {
    if (active.current || disabled || (execute && !proposal)) return;
    active.current = true;
    setBusy(true);
    onBusy(true);
    try {
      const request = proposal?.request ?? collectionPreview(bill, crypto.randomUUID());
      const result = await api.request<Record<string, unknown>>({
        path: ROOT + "/invoices/" + encodeURIComponent(bill.uid) + "/collection-method/",
        method: "PUT", body: { ...request, execute },
      });
      if (result.status === "preserved" || (execute && result.status === "recorded")) {
        setProposal(undefined);
        reload();
        return;
      }
      if (result.status === "unknown") {
        setProposal(undefined);
        onError("No clear collection instructions were found in the invoice file.", false);
        return;
      }
      if (execute) {
        setProposal(undefined);
        onError("Reload the bill to check the saved collection method before trying again.", true);
        return;
      }
      const label = proposedCollection(bill, result);
      if (label) setProposal({ label, request });
      else onError("Reload the bill to check the latest collection method.", true);
    } catch (error) {
      setProposal(undefined);
      if (error instanceof ApiError && error.status === 403) {
        onError("You need Finance editing access to review the collection method.", false);
      } else if (execute || (error instanceof ApiError && error.status === 409)) {
        onError("Reload the bill to check the saved collection method before trying again.", true);
      } else {
        onError("Finance could not check the invoice file. Try again later.", false);
      }
    } finally {
      active.current = false;
      setBusy(false);
      onBusy(false);
    }
  }

  return <>
    <Button variant="secondary" disabled={disabled || busy || !!proposal} pending={busy && !proposal}
      onClick={() => void submit(false)}>Check collection method</Button>
    <ResourceActionConfirmationDialog open={!!proposal} title={proposal ? `Save “${proposal.label}” as the collection method?` : "Collection method"}
      description={`Finance found this instruction in ${bill.invoice_file?.filename}. Saving it leaves the bill’s accounting status and payment confirmation unchanged.`}
      actionLabel="Save collection method" confirmButtonLabel="Save collection method"
      confirmationValue="" onConfirmationValueChange={() => {}} pending={busy}
      confirmDisabled={disabled || busy || !proposal}
      onClose={() => { if (!active.current) setProposal(undefined); }} onConfirm={() => submit(true)} />
  </>;
}
