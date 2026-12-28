import { useEffect, useRef, useState } from "react";
import { Button, Input } from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationCard, ApplicationPageStack } from "@dev-mainsequence/command-center-sdk/layout";
import { ResourceActionConfirmationDialog } from "@dev-mainsequence/command-center-sdk/views";
import { FormField } from "../FormField";
import { ReferencePicker } from "../ReferencePicker";
import { normalizeDisplayName, recordDisplayName } from "../reference-display";
import { ApiError, BUSINESS_ENTITY_KIND, ROOT, type BaseApi, type BaseRecord } from "./api";

type Assignment = {
  source: "banking" | "finance.mail-import";
  operating_company_uid: string;
  operating_company_display_name: string;
  bank_account_uid?: string | null;
  bank_account_display_name?: string;
  observed_party_uid: string;
  observed_party_display_name: string;
  canonical_party_uid?: string | null;
  canonical_party_display_name?: string;
  suggestions?: { party_uid: string; display_name: string; reason: string }[];
  decision: string;
  basis: string;
  unassigned_merchant?: boolean;
  can_configure: boolean;
  version: number;
};

const parties = ROOT + "/parties/";
const organization = { kind: BUSINESS_ENTITY_KIND };
const statuses: Record<string, string> = {
  verified: "Verified supplier", confirmed: "Confirmed assignment", provisional: "Provisional identity",
  unresolved: "Supplier unverified", conflict: "Conflicting supplier evidence", revoked: "Assignment revoked",
};
const bases: Record<string, string> = {
  scoped_mapping: "Confirmed for this source", tax_identifier: "Tax identifier", verified_alias: "Verified alias",
  revoked: "Revoked by an operator", unverified: "No confirmed supplier mapping",
};

export function SupplierAssignments({ api, party, disabled }: {
  api: BaseApi; party: BaseRecord; disabled: boolean;
}) {
  const [results, setResults] = useState<Assignment[]>([]);
  const [revision, retry] = useState(0);
  const [error, setError] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setError(false);
    setResults([]);
    void api.request<{ items: Assignment[] }>({
      path: parties + encodeURIComponent(party.uid) + "/supplier-resolutions/", signal,
    }).then(({ items }) => {
      if (!signal.aborted) setResults(items.filter(item =>
        item.observed_party_uid === party.uid || item.canonical_party_uid === party.uid));
    }).catch(cause => {
      if (!signal.aborted && !(cause instanceof ApiError && [403, 404].includes(cause.status))) setError(true);
    });
    return () => controller.abort();
  }, [api, party.uid, revision]);

  if (!results.length && !error && !notice) return null;
  return <ApplicationCard header={<h2>Supplier assignments</h2>}>
    <ApplicationPageStack>
      <p>Correct an assignment only for the company and source shown. Merging duplicate businesses changes
        references throughout the Directory.</p>
      {notice && <p role="status">{notice}</p>}
      {error && <div role="alert">Could not load supplier assignments. <Button onClick={() => retry(v => v + 1)}>Reload assignments</Button></div>}
      {results.map(item => <AssignmentDetails
        key={[item.operating_company_uid, item.source, item.bank_account_uid, item.observed_party_uid, item.version].join("/")}
        api={api} item={item} disabled={disabled}
        reload={message => { setNotice(message); retry(v => v + 1); }} />)}
    </ApplicationPageStack>
  </ApplicationCard>;
}

function AssignmentDetails({ api, item, disabled, reload }: {
  api: BaseApi; item: Assignment; disabled: boolean; reload: (message: string) => void;
}) {
  const [action, setAction] = useState<"change" | "revoke">();
  const [selection, select] = useState("");
  const [target, setTarget] = useState<BaseRecord>();
  const [evidence, setEvidence] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [error, setError] = useState("");
  const submitting = useRef(false);
  const company = normalizeDisplayName(item.operating_company_display_name, item.operating_company_uid);
  const account = normalizeDisplayName(item.bank_account_display_name, item.bank_account_uid ?? undefined);
  const observed = normalizeDisplayName(item.observed_party_display_name, item.observed_party_uid);
  const canonical = normalizeDisplayName(item.canonical_party_display_name, item.canonical_party_uid ?? undefined);
  const sameAmount = [...new Set(item.suggestions?.filter(s => s.reason === "amount_only")
    .map(s => normalizeDisplayName(s.display_name, s.party_uid)).filter(Boolean))];
  const scope = item.source === "banking" ? account : "Invoice import";
  const selected = target?.uid === selection ? recordDisplayName(target) : undefined;
  const canEdit = item.can_configure && !item.unassigned_merchant && !!company && !!observed && !!scope &&
    (item.source === "finance.mail-import" || (item.source === "banking" && !!item.bank_account_uid));
  const revoking = action === "revoke";
  const locked = disabled || pending || blocked;
  const ready = canEdit && !locked && !!evidence.trim() &&
    (revoking ? !!item.canonical_party_uid : !!selected && selection !== item.canonical_party_uid);

  useEffect(() => {
    if (!selection) return;
    const controller = new AbortController();
    setError("");
    const { signal } = controller;
    void api.request<BaseRecord>({ path: parties + encodeURIComponent(selection) + "/", signal })
      .then(record => {
        if (signal.aborted) return;
        if (record.uid !== selection || record.archived_at || record.kind !== BUSINESS_ENTITY_KIND || !recordDisplayName(record)) {
          setError("Choose an active business entity.");
        } else setTarget(record);
      }).catch(() => { if (!signal.aborted) setError("The selected business entity is unavailable."); });
    return () => controller.abort();
  }, [api, selection]);

  async function save() {
    if (submitting.current || !ready || !action) return;
    submitting.current = true;
    setPending(true);
    setError("");
    try {
      await api.request({
        path: ROOT + "/supplier-resolutions/", method: "PUT",
        body: { request_uid: crypto.randomUUID(), expected_version: item.version,
          operating_company_uid: item.operating_company_uid, source: item.source,
          observed_party_uid: item.observed_party_uid,
          ...(item.source === "banking" && { bank_account_uid: item.bank_account_uid }),
          ...(revoking ? { basis: "revoked" } : { basis: "scoped_mapping", canonical_party_uid: selection }),
          evidence_reference: evidence.trim() },
      });
      reload(revoking ? "Assignment revoked." : "Assignment saved. Both business records remain separate.");
    } catch (cause) {
      const uncertain = !(cause instanceof ApiError) || cause.status >= 500 || [403, 409].includes(cause.status);
      setBlocked(uncertain);
      setError(uncertain ? "Reload the assignment and check its saved state before trying again."
        : "The assignment could not be saved. Check the supplier and evidence.");
    } finally {
      setConfirming(false);
      setPending(false);
      submitting.current = false;
    }
  }

  return <section aria-label="Supplier assignment">
    <ApplicationPageStack>
      <strong>{company ?? "Operating company unavailable"} · {scope ?? "Account unavailable"}</strong>
      <p>{item.source === "banking" ? "Merchant" : "Invoice issuer"} · {observed ?? "Unavailable"}<br/>
        Supplier · {canonical ?? "Unconfirmed"}<br/>
        {statuses[item.decision] ?? "Check supplier identity"}{bases[item.basis] && " · " + bases[item.basis]}</p>
      {item.unassigned_merchant && <p>These payments have no identified merchant. Review the individual
        movements in Finance. A single supplier assignment would affect unrelated payments.</p>}
      {!item.unassigned_merchant && sameAmount.length > 0 && <p>A bill for the same amount names {sameAmount.join(", ")}.
        {" "}Verify the issuer before correcting the assignment. The amount alone does not confirm the supplier.</p>}
      {canEdit && !action && <div className="base-merge-actions">
        <Button disabled={locked} onClick={() => setAction("change")}>Correct assignment</Button>
        {!!item.canonical_party_uid && item.version > 0 && <Button disabled={locked} onClick={() => setAction("revoke")}>Revoke assignment</Button>}
      </div>}
      {error && <p role="alert">{error}</p>}
      {blocked && <Button onClick={() => reload("")}>Reload assignments</Button>}
      {canEdit && action && !blocked && <form onSubmit={event => {
        event.preventDefault();
        if (ready) setConfirming(true);
      }}>
        <ApplicationPageStack>
          {!revoking && <FormField required label="Legal supplier" disabled={locked}
            help="Choose the organization verified as the issuer. A similar name or an equal payment amount alone is insufficient.">
            <ReferencePicker api={api} label="Legal supplier" path={parties} detailPath={parties}
              query={organization} match={organization} placeholder="Find a business entity" value={selection}
              selectedLabel={selected} onChange={next => { setTarget(undefined); select(next); }} />
          </FormField>}
          <FormField required label="Evidence reference" disabled={locked}
            help="Refer to verification supporting this change. Do not enter a bank account number or a tax ID.">
            <Input required maxLength={255} value={evidence} placeholder="e.g. Supplier confirmation SC-274"
              onChange={event => setEvidence(event.target.value)} />
          </FormField>
          <div className="base-merge-actions">
            <Button type="submit" disabled={!ready}>{revoking ? "Review revocation" : "Review assignment"}</Button>
            <Button type="button" disabled={pending} onClick={() => {
              setAction(undefined); setEvidence(""); setError(""); setTarget(undefined); select("");
            }}>Cancel</Button>
          </div>
        </ApplicationPageStack>
      </form>}
      <ResourceActionConfirmationDialog open={confirming} title={revoking ? "Revoke supplier assignment" : "Confirm supplier assignment"}
        description={`${revoking ? "Revoke the assignment for " + observed : "Assign " + observed + " to " + selected} for ${company} · ${scope}? This affects future matching. Both business records and the original evidence are preserved.`}
        actionLabel="Supplier assignment" confirmButtonLabel={revoking ? "Revoke assignment" : "Save assignment"}
        confirmationValue="" onConfirmationValueChange={() => {}} onClose={() => { if (!pending) setConfirming(false); }}
        confirmDisabled={!ready} pending={pending} onConfirm={() => void save()} />
    </ApplicationPageStack>
  </section>;
}
