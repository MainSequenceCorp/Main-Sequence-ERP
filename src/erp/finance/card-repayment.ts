// The server enforces company scope and claims both movements in one transaction.
// Check its projection against the exact selection before presenting a decision.
export const repaymentContract = "finance.card-repayment@v1";
export type Leg = {
  movement_uid: string; bank_account_uid: string; version: number; display_name: string;
  source_label: string; account_kind: "bank" | "credit_card" | null; entry_kind: string | null;
  signed_amount: string; currency_code: string; booking_date: string; state: string;
};
export type Transfer = {
  contract: typeof repaymentContract; transfer_uid: string; version: number;
  status: "confirmed" | "undone"; debit: Leg; repayment: Leg; reason: string;
};
export type Review = {
  contract: typeof repaymentContract; movement: Leg; candidates: Leg[]; page_index: number;
  has_next: boolean; actions: ("confirm" | "undo")[]; reason: "ineligible" | "no_candidates" | null;
  transfer: Transfer | null;
};
export type Booking = Pick<Leg, "bank_account_uid" | "booking_date" | "currency_code" | "signed_amount" | "state" | "version"> & {
  uid: string;
};
export type Attempt = {
  request: string; reason: string; debit: Leg; repayment: Leg; undo: Transfer | null;
};

const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const label = (name: string) => typeof name === "string" && name.trim() && !uuid.test(name);
const date = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d)) &&
  new Date(d).toISOString().slice(0, 10) === d;
// Never round money or compare IEEE-754 amounts.
function decimal(value: string) {
  if (typeof value !== "string" || !/^-?(0|[1-9]\d*)(\.\d+)?$/.test(value)) return null;
  const [whole, fraction] = value.split(".");
  return whole + "." + (fraction ?? "").replace(/0+$/, "");
}

function leg(item: Leg) {
  return item && uuid.test(item.movement_uid) && uuid.test(item.bank_account_uid)
    && Number.isSafeInteger(item.version) && item.version > 0 && date(item.booking_date)
    && label(item.display_name) && label(item.source_label) && /^[A-Z]{3}$/.test(item.currency_code)
    && decimal(item.signed_amount) !== null;
}

function open(state: string) {
  return state === "unmatched" || state === "needs_review";
}

export function asBooking(item: Leg): Booking {
  return { ...item, uid: item.movement_uid };
}

function matches(item: Leg, booking: Booking) {
  return leg(item) && item.movement_uid === booking.uid && item.bank_account_uid === booking.bank_account_uid
    && item.version === booking.version && item.state === booking.state
    && item.currency_code === booking.currency_code && item.booking_date === booking.booking_date
    && decimal(item.signed_amount) === decimal(booking.signed_amount);
}

function pair(debit: Leg, repayment: Leg, linked: boolean) {
  return leg(debit) && leg(repayment) && debit.account_kind === "bank" && debit.entry_kind === "debit"
    && repayment.account_kind === "credit_card" && repayment.entry_kind === "repayment"
    && repayment.movement_uid !== debit.movement_uid && debit.bank_account_uid !== repayment.bank_account_uid
    && [debit, repayment].every(row => linked ? row.state === "internal_transfer" : open(row.state))
    && debit.currency_code === repayment.currency_code && debit.signed_amount.startsWith("-")
    && decimal(repayment.signed_amount) !== "0." && decimal(debit.signed_amount.slice(1)) === decimal(repayment.signed_amount)
    && Math.abs(Date.parse(debit.booking_date) - Date.parse(repayment.booking_date)) <= 7 * 86400000;
}

export function sides(row: Leg, other: Leg) {
  return row.account_kind === "bank" ? { debit: row, repayment: other } : { debit: other, repayment: row };
}

function validTransfer(value: Transfer, undo: boolean) {
  return value?.contract === repaymentContract && uuid.test(value.transfer_uid)
    && value.version === (undo ? 2 : 1) && value.status === (undo ? "undone" : "confirmed")
    && typeof value.reason === "string" && value.reason.trim() && pair(value.debit, value.repayment, !undo);
}

export function validReview(view: Review, selected: Booking, page: number): boolean {
  if (view?.contract !== repaymentContract || !matches(view.movement, selected) || page !== view.page_index ||
      !Array.isArray(view.candidates) || view.candidates.length > 25 || typeof view.has_next !== "boolean" ||
      !Array.isArray(view.actions) || view.actions.length > 1) return false;
  const { movement, transfer, candidates, actions, reason } = view;
  if (transfer !== null) {
    if (!validTransfer(transfer, false) || page || view.has_next || candidates.length || reason !== null ||
        actions.some(action => action !== "undo")) return false;
    const side = transfer[movement.account_kind === "bank" ? "debit" : "repayment"];
    return !!matches(side, selected) && side.entry_kind === movement.entry_kind && side.account_kind === movement.account_kind;
  }
  if (selected.state === "internal_transfer" || actions.some(action => action !== "confirm")) return false;
  if (!candidates.length) return !view.has_next && (reason === "ineligible" || reason === "no_candidates");
  return reason === null && candidates.every(other => {
    const { debit, repayment } = sides(movement, other);
    return pair(debit, repayment, false);
  }) && new Set(candidates.map(item => item.movement_uid)).size === candidates.length;
}

export function optionsFor(candidates: Leg[]) {
  const options = candidates.map(row => ({ value: row.movement_uid, label: row.display_name,
    subtitle: [row.booking_date, row.signed_amount + " " + row.currency_code, row.source_label].join(" · ") }));
  return options.filter(option => !options.some(other => other !== option &&
    other.label === option.label && other.subtitle === option.subtitle));
}

export function decision(attempt: Attempt) {
  const { request, reason, debit, repayment, undo } = attempt;
  return { request_uid: request, reason, expected_debit_version: debit.version,
    expected_repayment_version: repayment.version, ...(undo ? { expected_version: undo.version }
      : { debit_uid: debit.movement_uid, repayment_uid: repayment.movement_uid }) };
}

export function verifies(attempt: Attempt, reply: Transfer) {
  if (!validTransfer(reply, !!attempt.undo) || reply.reason !== attempt.reason ||
      (attempt.undo && attempt.undo.transfer_uid !== reply.transfer_uid)) return false;
  return (["debit", "repayment"] as const).every(key => {
    const before = attempt[key], after = reply[key];
    return !!matches(after, { ...asBooking(before), version: before.version + 1, state: after.state });
  });
}

export function reflects(view: Review, receipt: Transfer) {
  return receipt.status === "undone" ? view.transfer === null :
    view.transfer?.transfer_uid === receipt.transfer_uid && view.transfer.reason === receipt.reason &&
    !!matches(view.transfer.debit, asBooking(receipt.debit)) && !!matches(view.transfer.repayment, asBooking(receipt.repayment));
}
