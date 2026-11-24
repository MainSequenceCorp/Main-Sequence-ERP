import { useEffect, useState } from "react";
import { Button, Input } from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationCard, ApplicationPageStack } from "@dev-mainsequence/command-center-sdk/layout";
import { FormField } from "../FormField";
import { CatalogApi, ROOT, type CatalogRecord } from "./api";
import { Choice, Reference } from "./Fields";

export function Conversion({ api, unit }: { api: CatalogApi; unit: CatalogRecord }) {
  const [quantity, setQuantity] = useState("1"), [target, setTarget] = useState(""), [rounding, setRounding] = useState("up");
  const [result, setResult] = useState(""), [error, setError] = useState(""), [pending, setPending] = useState(false);
  useEffect(() => { setResult(""); setError(""); }, [quantity, target, rounding]);
  return <ApplicationCard header={<h2>Convert a quantity</h2>}><form onSubmit={event => {
    event.preventDefault(); if (pending) return; setPending(true); setError(""); setResult("");
    void api.request<{ quantity: string; rounded: boolean; rounding_increment: string }>({ path: `${ROOT}/convert/`, method: "POST", body: { quantity, from_unit_uid: unit.uid, to_unit_uid: target, rounding } }).then(value => setResult(`Converted quantity: ${value.quantity}${value.rounded ? ` (rounded to a multiple of ${value.rounding_increment})` : " (exact)"}`)).catch(cause => setError(cause.message)).finally(() => setPending(false));
  }}><ApplicationPageStack>
    <p>Convert from {unit.name} to a unit in the same group. This calculation does not change any records.</p>
    <FormField label="Quantity" help={`Enter the amount in ${unit.name} before conversion.`} required disabled={pending}><Input value={quantity} placeholder="e.g. 2.5" onChange={event => setQuantity(event.target.value)} required inputMode="decimal" /></FormField>
    <FormField label="Convert to" help="Choose the unit you want the result expressed in." required disabled={pending}><Reference api={api} resource="units" label="Convert to" value={target} onChange={setTarget} groupUid={String(unit.group_uid)} /></FormField>
    <FormField label="Rounding" help="Choose how to round when the result falls between increments of the target unit." disabled={pending}><Choice label="Rounding" value={rounding} onChange={setRounding} options={[{ value: "up", label: "Away from zero" }, { value: "half_up", label: "Nearest, ties away from zero" }, { value: "half_even", label: "Nearest, ties to even" }]} /></FormField>
    <Button type="submit" disabled={!target || !!unit.archived_at} pending={pending}>Convert quantity</Button>
    {result && <p role="status">{result}</p>}{error && <p role="alert">{error}</p>}
  </ApplicationPageStack></form></ApplicationCard>;
}
