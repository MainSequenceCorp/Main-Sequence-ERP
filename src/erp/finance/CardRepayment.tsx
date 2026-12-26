import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { Button, Textarea, useFieldControlProps } from "@dev-mainsequence/command-center-sdk/controls";
import { ResourcePicker } from "@dev-mainsequence/command-center-sdk/views";
import { FormField, ReadOnlyField } from "../FormField";
import { ApiError, ROOT, type FinanceApi } from "./api";
import type { Movement } from "./BankReconciliation";
import {
  asBooking, decision, optionsFor, reflects, repaymentContract, sides, validReview, verifies,
  type Attempt, type Booking, type Leg, type Review, type Transfer,
} from "./card-repayment";
import "./card-repayment.css";

const endpoint = ROOT + "/card-repayments/";
// An uncertain decision belongs to this signed-in client and both legs.
// Keep recovery available when navigating between accounts during review.
const unresolved = new WeakMap<FinanceApi, Map<string, Attempt>>();

async function read(api: FinanceApi, booking: Booking, page: number, signal?: AbortSignal) {
  const view = await api.request<Review>({
    path: ROOT + "/bank-movements/" + encodeURIComponent(booking.uid) + "/card-repayment/",
    query: { page_index: page }, signal,
  });
  if (!validReview(view, booking, page)) throw new Error("Unverified transfer review");
  return view;
}

function Picker(props: ComponentProps<typeof ResourcePicker>) {
  return <ResourcePicker {...useFieldControlProps()} {...props} />;
}

function Side({ leg }: { leg: Leg }) {
  const debit = leg.account_kind === "bank";
  return <ReadOnlyField label={debit ? "From bank account" : "To credit card"}
    help={debit ? "Check the outgoing debit against the bank statement." : "Check the repayment on the card statement."}
    value={<span className="card-transfer-side">
      <strong>{leg.signed_amount} {leg.currency_code}</strong>
      <span>{leg.display_name}</span>
      <span><time dateTime={leg.booking_date}>{leg.booking_date}</time> · {leg.source_label}</span>
    </span>} />;
}

type Props = {
  api: FinanceApi; movement: Movement; canWrite: boolean; disabled: boolean; children: ReactNode;
  onReload: (status?: Transfer["status"]) => void;
};

export function CardRepayment(props: Props) {
  const { api, movement, children } = props;
  const protectedRow = movement.state === "internal_transfer" || movement.evidence.entry_kind === "repayment";
  if (!api.contracts.includes(repaymentContract)) return protectedRow
    ? <p>Card repayment details require an updated Finance service.</p> : children;
  if (!protectedRow && (movement.payment_uid || movement.evidence.booking_status !== "booked" ||
      movement.evidence.correction || movement.reverses_movement_uid || !movement.signed_amount.startsWith("-") ||
      !["unmatched", "needs_review"].includes(movement.state))) return children;
  return <ReviewPanel {...props} protectedRow={protectedRow}
    key={[movement.bank_account_uid, movement.uid, movement.version].join("/")} />;
}

function ReviewPanel({ api, movement, canWrite, disabled, onReload, children, protectedRow }: Props & { protectedRow: boolean }) {
  const [pending, setPending] = useState(() => unresolved.get(api)?.get(movement.uid));
  const [expanded, setExpanded] = useState(protectedRow || !!pending);
  const [page, setPage] = useState(0);
  const [view, setView] = useState<Review>();
  const [target, setTarget] = useState("");
  const [reason, setReason] = useState("");
  const [undoing, setUndoing] = useState(false);
  const [error, setError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [canRetry, setCanRetry] = useState(false);
  const [revision, refresh] = useState(0);
  const active = useRef(false);

  useEffect(() => {
    if (!expanded || pending) return;
    const controller = new AbortController();
    setView(undefined);
    setError(false);
    setTarget("");
    setReason("");
    setUndoing(false);
    read(api, movement, page, controller.signal).then(result => {
      if (!controller.signal.aborted) setView(result);
    }).catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [api, expanded, movement, page, revision, pending]);

  const linked = view?.transfer ?? null;
  const options = optionsFor(view?.candidates ?? []);
  const selected = view?.candidates.find(item => item.movement_uid === target && options.some(o => o.value === target));
  const pair = linked ?? (selected && view ? sides(view.movement, selected) : null);
  const allowed = canWrite && view?.actions.includes(linked ? "undo" : "confirm");
  const blocked = disabled || saving;

  async function submit(retry = false) {
    if (active.current || blocked || !canWrite) return;
    if (!pending && (!allowed || !pair || !reason.trim() || (linked && !undoing))) return;
    const attempt: Attempt = pending ?? {
      request: crypto.randomUUID(), reason: reason.trim(), undo: linked,
      debit: pair!.debit, repayment: pair!.repayment,
    };
    const { debit, repayment, request, undo } = attempt;
    const records = unresolved.get(api) ?? new Map<string, Attempt>();
    if (!pending && (records.has(debit.movement_uid) || records.has(repayment.movement_uid))) {
      setError(true);
      return;
    }
    unresolved.set(api, records);
    const forget = () => {
      for (const row of [debit, repayment]) {
        if (records.get(row.movement_uid) === attempt) records.delete(row.movement_uid);
      }
    };
    active.current = true;
    setSaving(true);
    setCanRetry(false);
    records.set(debit.movement_uid, attempt);
    records.set(repayment.movement_uid, attempt);
    const lookup = async () => {
      try {
        return await api.request<Transfer>({ path: endpoint + "operations/" + request + "/" });
      } catch (cause) {
        // An absent operation may still be in flight. Only an explicit retry can
        // repeat the original intent, with its original ID and versions.
        if (cause instanceof ApiError && cause.status === 404) setCanRetry(true);
        throw cause;
      }
    };
    try {
      let result: Transfer;
      if (pending && !retry) result = await lookup();
      else {
        try {
          result = await api.request<Transfer>({
            method: "POST", path: endpoint + (undo ? undo.transfer_uid + "/undo/" : ""), body: decision(attempt),
          });
        } catch (cause) {
          if (cause instanceof ApiError && [400, 401, 403, 404, 409, 422].includes(cause.status)) {
            forget();
            setPending(undefined);
            setError(true);
            return;
          }
          result = await lookup();
        }
      }
      if (!verifies(attempt, result)) throw new Error("Unexpected transfer receipt");
      const latest = await Promise.all([result.debit, result.repayment].map(row => read(api, asBooking(row), 0)));
      if (!latest.every(current => reflects(current, result))) throw new Error("Cannot verify both movements");
      forget();
      setPending(undefined);
      setView(undefined);
      onReload(result.status);
    } catch {
      setPending(attempt);
    } finally {
      active.current = false;
      setSaving(false);
    }
  }

  if (!expanded) return <>
    <div><Button variant="secondary" disabled={disabled} onClick={() => setExpanded(true)}>Match card repayment</Button></div>
    {children}
  </>;
  const choosingDebit = view?.movement.account_kind === "credit_card";
  const label = choosingDebit ? "Bank debit" : "Card repayment";
  return <section className="card-transfer" aria-label="Card repayment review">
    <h3>{linked ? "Internal transfer" : "Card repayment"}</h3>
    {pending ? <>
      <p role="status">Finance has not verified both bookings yet. Check the original request before making another decision.</p>
      {canWrite && <Button disabled={blocked} onClick={() => void submit()}>Check transfer result</Button>}
      {canWrite && canRetry && <Button variant="secondary" disabled={blocked}
        onClick={() => void submit(true)}>Retry same request</Button>}
    </> : error ? <>
      <p role="alert">Could not verify this pair. Reload the movements and check your access.</p>
      <Button disabled={blocked} onClick={() => { onReload(); refresh(n => n + 1); }}>Reload movements</Button>
    </> : !view ? <p role="status">Checking both accounts…</p> : <>
      {linked ? <p>Both bookings are linked. The original purchases stay unchanged.</p> :
        <p>Compare the bank debit and the card credit. Matching records an internal transfer and creates no new expense or payment.</p>}
      <div className="card-transfer-pair">
        {pair ? <><Side leg={pair.debit} /><Side leg={pair.repayment} /></> :
          view.reason !== "ineligible" && <Side leg={view.movement} />}
      </div>
      {linked ? <>
        <ReadOnlyField label="Match reason" value={linked.reason} help="The reason given when these bookings were linked." />
        {allowed && !undoing && <Button variant="secondary" disabled={blocked} onClick={() => setUndoing(true)}>Undo match</Button>}
        {undoing && <p>Undo releases both bookings for review. It does not reverse the bank transfer.</p>}
      </> : <>
        {view.reason === "ineligible" ? <p>This booking is ineligible for a card repayment match.</p> :
          !view.candidates.length ? <p>No matching {choosingDebit ? "bank debit" : "card repayment"} found. Check both accounts for booked entries in the same currency within seven days.</p> :
          <p>Check both statements before choosing. Equal amounts can describe different payments.</p>}
        {options.length < view.candidates.length && <p>Some entries look identical. Check the original bookings before matching.</p>}
        {options.length > 0 && <FormField required={!!allowed} label={label} disabled={blocked}
          help="Compare the masked account, date and source record. Only opposite amounts in the same currency are shown.">
          <Picker ariaLabel={label} fullWidth searchable options={options} value={target} disabled={blocked}
            onValueChange={uid => { setTarget(uid); setReason(""); }} />
        </FormField>}
        {(page > 0 || view.has_next) && <div className="posting-actions">
          <Button variant="secondary" disabled={blocked || !page} onClick={() => setPage(page - 1)}>Previous matches</Button>
          <Button variant="secondary" disabled={blocked || !view.has_next} onClick={() => setPage(page + 1)}>Next matches</Button>
        </div>}
      </>}
      {allowed && pair && (!linked || undoing) && <>
        <FormField required label={linked ? "Reason for undo" : "Reason for match"} disabled={blocked}
          help="Record what you verified. Leave private account details out of the reason.">
          <Textarea disabled={blocked} value={reason} maxLength={500} onChange={event => setReason(event.target.value)}
            placeholder={linked ? "e.g. The bank debit belongs to another card." : "e.g. Both statements show the same repayment."} />
        </FormField>
        <div className="posting-actions">
          <Button variant="primary" disabled={blocked || !reason.trim()} onClick={() => void submit()}>
            {linked ? "Confirm undo" : "Confirm transfer"}
          </Button>
          <Button variant="secondary" disabled={blocked} onClick={() => { setReason(""); setUndoing(false); setTarget(""); }}>Cancel</Button>
        </div>
      </>}
    </>}
    {!protectedRow && !pending && !error && <div><Button variant="ghost" disabled={blocked}
      onClick={() => { setView(undefined); setPage(0); setExpanded(false); }}>Close transfer review</Button></div>}
  </section>;
}
