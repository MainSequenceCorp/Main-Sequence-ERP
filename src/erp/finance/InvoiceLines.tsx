import { useRef } from "react";
import { Button, Input } from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationCard } from "@dev-mainsequence/command-center-sdk/layout";
import { FormField, ReadOnlyField } from "../FormField";
import type { FinanceLine } from "./api";

export type DraftLine = {
  key: string;
  values: FinanceLine;
  original?: FinanceLine;
};

// The key and calculated amounts belong to the row, even when its position changes.
// Only values go into the invoice request.
export function draftLine(original?: FinanceLine): DraftLine {
  const { description, quantity, unit_price, discount, tax_rate, line_amount, amount_basis } = original ?? {
    description: "", quantity: "1", unit_price: "0", discount: "0", tax_rate: "0",
  };
  return {
    key: crypto.randomUUID(),
    original,
    values: {
      description, quantity, unit_price, discount, tax_rate,
      ...(line_amount != null ? { line_amount, amount_basis } : {}),
    },
  };
}

export function lineAmounts({ values, original }: DraftLine) {
  // The printed amount and its basis are read-only. Only these inputs affect pricing.
  if (original && values.quantity === original.quantity && values.unit_price === original.unit_price &&
      values.discount === original.discount && values.tax_rate === original.tax_rate) return original;
}

const fields = [
  ["description", "Description", "Describe the product or service covered by this line.", "e.g. On-site installation"],
  ["quantity", "Quantity", "Enter the quantity covered by this line.", "e.g. 2"],
  ["unit_price", "Unit price", "Enter the price for one unit before discount and tax.", "e.g. 125.00"],
  ["discount", "Discount (%)", "Enter the percentage deducted from this line. Use 0 for no discount.", "e.g. 10"],
  ["tax_rate", "Tax (%)", "Enter the tax rate as a percentage. Use 0 if no tax applies.", "e.g. 20"],
] as const;

type Props = {
  lines: DraftLine[];
  onChange: (lines: DraftLine[]) => void;
  currency?: string;
  totalsPending: boolean;
  locked: boolean;
  sourceLocked: boolean;
};

export function InvoiceLines({ lines, onChange, currency, totalsPending, locked, sourceLocked }: Props) {
  const addButton = useRef<HTMLButtonElement>(null);
  const removeButtons = useRef(new Map<string, HTMLButtonElement>());
  const canEditLines = !locked && !sourceLocked;

  function remove(index: number) {
    const neighbor = lines[index + 1] ?? lines[index - 1];
    onChange(lines.filter((_, i) => i !== index));
    const focus = neighbor ? removeButtons.current.get(neighbor.key) : addButton.current;
    focus?.focus();
  }

  return <>
    <div className="finance-lines-heading">
      <h3>Invoice lines{currency ? " (" + currency + ")" : ""}</h3>
      {totalsPending && <p role="status">Save to recalculate totals.</p>}
    </div>
    {lines.map((row, index) => {
      const line = row.values;
      const amounts = currency ? lineAmounts(row) : undefined;
      const number = index + 1;
      const removeLabel = "Remove line " + number;
      return <ApplicationCard key={row.key} className="finance-line-card" header={
        <div className="finance-line__header">
          <h3>Line {number}</h3>
          {canEditLines && <Button
            ref={button => { if (button) removeButtons.current.set(row.key, button); else removeButtons.current.delete(row.key); }}
            type="button" variant="secondary" size="small" iconOnly
            aria-label={removeLabel} title={removeLabel} onClick={() => remove(index)}>
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 6h18M9 6V3h6v3M5 6l1 14a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1l1-14M10 10v7m4-7v7" />
            </svg>
          </Button>}
        </div>
      }>
        <div className="finance-fields finance-line">
          {line.line_amount != null && <div className="finance-line__facts">
            <ReadOnlyField label="Printed line amount"
              value={line.line_amount + (line.amount_basis === "gross" ? " including tax" : line.amount_basis === "net" ? " before tax" : "")}
              help="The line amount shown on the supplier’s invoice." />
            {line.quantity != null && <ReadOnlyField label="Quantity" value={line.quantity}
              help="The quantity shown on the supplier’s invoice." />}
            {Number(line.discount) > 0 && <ReadOnlyField label="Discount included" value={line.discount + "%"}
              help="The printed amount already includes this discount." />}
          </div>}
          {fields.map(([key, label, help, placeholder]) => {
            if (line.line_amount != null && key !== "description" && key !== "tax_rate") return null;
            return <FormField key={key} label={label + " " + number} help={help} required
              disabled={locked || (sourceLocked && key !== "tax_rate")}>
              <Input required inputMode={key === "description" ? "text" : "decimal"} placeholder={placeholder}
                value={line[key] ?? ""} onChange={event => onChange(lines.map(item => item === row
                  ? { ...row, values: { ...line, [key]: event.target.value } } : item))} />
            </FormField>;
          })}
          {amounts && <div className="finance-line__facts finance-line__totals" role="group" aria-label={"Amounts for line " + number}>
            <ReadOnlyField label="Net" value={amounts.net_total ?? "—"} help="Line amount before tax." />
            <ReadOnlyField label="Tax" value={amounts.tax_total ?? "—"} help="Tax on this line." />
            <ReadOnlyField label="Total" value={amounts.total ?? "—"} help="Line amount including tax." />
          </div>}
        </div>
      </ApplicationCard>;
    })}
    {canEditLines && <Button ref={addButton} type="button" variant="secondary" disabled={lines.length >= 100}
      onClick={() => onChange([...lines, draftLine()])}>Add line</Button>}
  </>;
}
