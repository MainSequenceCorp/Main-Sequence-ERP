import { defineNavigationApplication } from "@dev-mainsequence/command-center-sdk/navigation";
export const catalogDestinations = [
  ["items", "Products and services"], ["categories", "Product categories"],
  ["units", "Units of measure"], ["unit-groups", "Unit groups"],
] as const;
function CatalogIcon({ className }: { className?: string }) {
  return <svg aria-hidden="true" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="m12 3 9 5v9l-9 5-9-5V8zM3 8l9 5 9-5M12 13v9M7 5l9 5" /></svg>;
}
export function buildCatalogApplication() {
  return defineNavigationApplication({ id: "catalog", label: "Catalog", description: "Products, services and quantities", href: "/catalog/items", icon: CatalogIcon, defaultDestinationId: "catalog.items", subApplications: [
    { id: "catalog.records", label: "Products and quantities", destinations: catalogDestinations.map(([key, label]) => ({ id: `catalog.${key}`, label, href: `/catalog/${key}`, icon: CatalogIcon })) },
  ] });
}
