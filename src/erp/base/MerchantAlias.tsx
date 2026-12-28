import { useEffect, useRef, useState } from "react";
import { Button, Input } from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationCard, ApplicationPageStack } from "@dev-mainsequence/command-center-sdk/layout";
import { ResourceActionConfirmationDialog } from "@dev-mainsequence/command-center-sdk/views";
import { FormField, ReadOnlyField } from "../FormField";
import { ReferencePicker } from "../ReferencePicker";
import { normalizeDisplayName, recordDisplayName } from "../reference-display";
import { ApiError, BUSINESS_ENTITY_KIND, ROOT, type BaseApi, type BaseRecord } from "./api";

export type MerchantAlias = {
  alias_uid: string;
  movement_uid: string;
  movement_version: number;
  account_version: number;
  bank_account_uid: string;
  bank_account_display_name: string;
  operating_company_uid: string;
  operating_company_display_name: string;
  source: string;
  descriptor: string;
  descriptor_source: "remittance_text" | "card_merchant";
  decision: "unconfirmed" | "verified" | "revoked" | "conflict";
  version: number;
  canonical_party_uid: string | null;
  canonical_party_display_name: string | null;
  can_configure: boolean;
  can_revoke: boolean;
};
type Client = Pick<BaseApi, "request">;
const parties = ROOT + "/parties/";
const finance = "/api/finance/v1";
const organization = { kind: BUSINESS_ENTITY_KIND };

export function DirectoryAliases({ api, party, disabled }: { api: Client; party: string; disabled: boolean }) {
  const [items, setItems] = useState<MerchantAlias[]>([]);
  const [error, setError] = useState(false);
  const [revision, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setError(false);
    setItems([]);
    void api.request<{ items: MerchantAlias[] }>({
      path: finance + "/merchant-aliases/", query: { party_uid: party }, signal,
    }).then(reply => {
      if (!signal.aborted) setItems(reply.items);
    }).catch(cause => {
      if (!signal.aborted && !(cause instanceof ApiError && [403, 404].includes(cause.status))) setError(true);
    });
    return () => controller.abort();
  }, [api, party, revision]);

  if (!items.length && !error) return null;
  return <ApplicationCard header={<h2>Bank merchant aliases</h2>}>
    {error && <div role="alert">Could not check merchant aliases. <Button onClick={() => retry(v => v + 1)}>Reload aliases</Button></div>}
    {items.map(item => <AliasReview key={item.alias_uid + "/" + item.version}
      api={api} alias={item} disabled={disabled} onReload={() => retry(v => v + 1)} />)}
  </ApplicationCard>;
}

export function AliasReview({ api, alias, disabled, onReload }: {
  api: Client; alias: MerchantAlias; disabled: boolean; onReload: () => void;
}) {
  const [action, setAction] = useState<"assign" | "revoke">();
  const [selection, select] = useState("");
  const [supplier, setSupplier] = useState<BaseRecord>();
  const [reference, setReference] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [pending, setPending] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [error, setError] = useState("");
  const submitting = useRef(false);
  const name = normalizeDisplayName(alias.descriptor);
  const company = normalizeDisplayName(alias.operating_company_display_name, alias.operating_company_uid);
  const account = normalizeDisplayName(alias.bank_account_display_name, alias.bank_account_uid);
  const saved = normalizeDisplayName(alias.canonical_party_display_name, alias.canonical_party_uid ?? undefined);
  const chosen = supplier?.uid === selection ? recordDisplayName(supplier) : undefined;
  const revoke = action === "revoke";
  const locked = disabled || pending || blocked;
  const ready = alias.can_configure && !locked && !!reference.trim() &&
    (revoke ? alias.can_revoke : !!chosen && selection !== alias.canonical_party_uid);

  useEffect(() => {
    if (!selection) return;
    const controller = new AbortController();
    const { signal } = controller;
    setError("");
    void api.request<BaseRecord>({ path: parties + encodeURIComponent(selection) + "/", signal }).then(row => {
      if (signal.aborted) return;
      if (row.uid !== selection || row.kind !== BUSINESS_ENTITY_KIND || row.archived_at || !recordDisplayName(row)) {
        setError("Choose an active business entity.");
      } else setSupplier(row);
    }).catch(() => { if (!signal.aborted) setError("Supplier unavailable. Choose another business entity."); });
    return () => controller.abort();
  }, [api, selection]);

  if (!name || !company || !account || !normalizeDisplayName(alias.source)) return null;
  const scope = [company, account].join(" · ");
  function cancel() {
    setAction(undefined); setSupplier(undefined); select(""); setReference(""); setError("");
  }
  async function save() {
    if (!ready || !action || submitting.current) return;
    submitting.current = true;
    setPending(true);
    const path = finance + "/bank-movements/" + encodeURIComponent(alias.movement_uid) + "/merchant-alias/";
    const target = revoke ? null : selection;
    try {
      // A lost response can follow a committed write. Never resend before reading.
      await api.request({ path, method: "PUT", body: {
        alias_uid: alias.alias_uid, request_uid: crypto.randomUUID(), expected_version: alias.version,
        expected_movement_version: alias.movement_version, expected_account_version: alias.account_version,
        evidence_reference: reference.trim(), canonical_party_uid: target,
        expected_party_version: revoke ? null : supplier?.version,
      } }).catch(() => undefined);
      const current = await api.request<MerchantAlias>({ path });
      if (current.alias_uid !== alias.alias_uid || current.movement_uid !== alias.movement_uid ||
          current.bank_account_uid !== alias.bank_account_uid || current.operating_company_uid !== alias.operating_company_uid ||
          current.version !== alias.version + 1 || current.canonical_party_uid !== target ||
          current.decision !== (revoke ? "revoked" : "verified")) throw new Error("Unconfirmed alias");
      onReload();
    } catch {
      setBlocked(true);
      setError("Could not verify the change. Reload the alias and check the supplier and your access before trying again.");
    } finally {
      submitting.current = false;
      setConfirm(false);
      setPending(false);
    }
  }

  return <section aria-label="Bank merchant alias" className="erp-control-surface">
    <ApplicationPageStack>
      <div className="base-alias-facts">
        <ReadOnlyField label="Merchant alias" value={name} help="The exact merchant name on the bank record." />
        {alias.decision === "verified" && <ReadOnlyField label="Confirmed supplier"
          help="The supplier linked to this name on this account. Confirming the supplier does not approve any payment."
          value={saved && alias.canonical_party_uid
            ? <a href={"/directory/business-entities/" + encodeURIComponent(alias.canonical_party_uid)}>{saved}</a>
            : "Name unavailable"} />}
        <ReadOnlyField label="Operating company" value={company} help="Only this company can use this alias." />
        <ReadOnlyField label="Bank account" value={account} help="Only charges on this account can use this alias." />
      </div>
      {alias.decision === "conflict" && <p role="alert">Supplier evidence conflicts. Review the saved alias before reuse.</p>}
      {alias.decision === "revoked" && <ReadOnlyField label="Alias status" value="Revoked"
        help="Finance no longer uses this name to identify the supplier for new charges." />}
      {alias.can_configure && !action && <div className="base-merge-actions">
        {alias.decision !== "conflict" && <Button variant="secondary" disabled={locked} onClick={() => setAction("assign")}>
          {alias.decision === "verified" ? "Correct merchant alias" : "Confirm merchant alias"}
        </Button>}
        {alias.can_revoke && <Button variant="secondary" className="erp-destructive" disabled={locked} onClick={() => setAction("revoke")}>Revoke alias</Button>}
      </div>}
      {error && <p role="alert">{error}</p>}
      {blocked && <Button variant="secondary" onClick={onReload}>Reload alias</Button>}
      {action && !blocked && <form onSubmit={event => { event.preventDefault(); if (ready) setConfirm(true); }}>
        <ApplicationPageStack>
          {!revoke && <FormField required label="Legal supplier" disabled={locked}
            help="Check the legal issuer on the original invoice. A matching amount alone cannot identify the supplier.">
            <ReferencePicker api={api} path={parties} detailPath={parties} query={organization} match={organization}
              label="Legal supplier" placeholder="Find a business entity" selectedLabel={chosen} value={selection}
              onChange={value => { setSupplier(undefined); select(value); }} />
          </FormField>}
          <FormField required label="Evidence reference" disabled={locked}
            help="Identify the record supporting this decision. Leave out personal details and bank account numbers.">
            <Input required maxLength={255} placeholder="e.g. Supplier confirmation SC-274" value={reference}
              onChange={event => setReference(event.target.value)} />
          </FormField>
          <div className="base-merge-actions">
            <Button variant="primary" type="submit" disabled={!ready}>Review alias</Button>
            <Button variant="secondary" type="button" disabled={pending} onClick={cancel}>Cancel</Button>
          </div>
        </ApplicationPageStack>
      </form>}
      <ResourceActionConfirmationDialog open={confirm} title={revoke ? "Withdraw merchant alias" : "Confirm exact merchant alias"}
        description={`${revoke ? "Stop reusing " + name : "Map " + name + " to " + chosen} for ${scope}? Evidence · ${reference.trim()}. Original bookings and business records stay separate.`}
        actionLabel="Merchant alias" confirmButtonLabel={revoke ? "Confirm revocation" : "Save alias"}
        confirmationValue="" onConfirmationValueChange={() => {}} onClose={() => { if (!pending) setConfirm(false); }}
        confirmDisabled={!ready} pending={pending} onConfirm={() => void save()} />
    </ApplicationPageStack>
  </section>;
}
