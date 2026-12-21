import { normalizeDisplayName } from "../reference-display";

type Supplier = { uid?: string | null; name?: string | null };

// The saved party identifies the supplier. Directory resolves the party kind
// and any redirects after a merge. Import verification is a separate decision.
export function supplierReference({ uid, name }: Supplier) {
  if (!uid?.trim()) return { value: "No supplier assigned" };
  return {
    value: normalizeDisplayName(name, uid) ?? "Supplier name unavailable",
    href: "/directory/parties/" + encodeURIComponent(uid),
  };
}

export function SupplierLink({ uid, name, navigate }: Supplier & { navigate?: (path: string) => void }) {
  const { href, value } = supplierReference({ uid, name });
  if (!href) return <>{value}</>;
  return <a href={href} onClick={event => {
    if (!navigate || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(href);
  }}>{value}</a>;
}
