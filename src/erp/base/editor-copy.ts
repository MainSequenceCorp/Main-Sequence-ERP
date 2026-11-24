import { BUSINESS_ENTITY_KIND } from "./api";

export const businessEntityLabel = "Business entity";

type FieldCopy = { help: string; placeholder?: string };

export const recordNames: Record<string, string> = {
  addresses: "address",
  affiliations: "affiliation",
  countries: "country",
  currencies: "currency",
  languages: "language",
  "number-sequences": "number sequence",
  "operating-companies": "operating company",
  subdivisions: "subdivision",
};

const names: Record<string, FieldCopy> = {
  addresses: { help: "Give this address a label so people can distinguish it from other addresses.", placeholder: "e.g. Head office" },
  affiliations: { help: "Give the relationship a short name that will be recognizable in the directory.", placeholder: "e.g. Board appointment" },
  countries: { help: "Use the country name people should see in address pickers.", placeholder: "e.g. Austria" },
  currencies: { help: "Use the full name people should see in currency pickers.", placeholder: "e.g. Euro" },
  languages: { help: "Use the full name people should see in language pickers.", placeholder: "e.g. German" },
  "number-sequences": { help: "Describe the documents or records that use this sequence.", placeholder: "e.g. Customer invoices" },
  "operating-companies": { help: "This name appears when people choose the company.", placeholder: "e.g. Northstar Austria" },
  parties: { help: "Use the full name people should see in the directory.", placeholder: "e.g. Alex Morgan or Northstar Studio" },
  settings: { help: "Use a short name for the shared defaults.", placeholder: "e.g. Shared defaults" },
  subdivisions: { help: "Enter the full name of the state, province or region.", placeholder: "e.g. Vienna" },
};

const codes: Record<string, FieldCopy> = {
  countries: { help: "Enter the two-letter uppercase country code. The code stays fixed after saving.", placeholder: "e.g. AT" },
  currencies: { help: "Enter the three-letter uppercase currency code. The code stays fixed after saving.", placeholder: "e.g. EUR" },
  languages: { help: "Enter a language tag, with a region or script where needed. The code stays fixed after saving.", placeholder: "e.g. de-AT" },
  "number-sequences": { help: "Start with a lowercase letter. Use lowercase letters, digits, hyphens or underscores. The code stays fixed after saving.", placeholder: "e.g. customer_invoice" },
  subdivisions: { help: "Start with the selected country's uppercase code, followed by a hyphen and the region code.", placeholder: "e.g. AT-9" },
};

const fields: Record<string, FieldCopy> = {
  emails: { help: "Enter one email address per line.", placeholder: "e.g. alex@example.com" },
  phones: { help: "Enter one phone number per line. Add the country code where possible.", placeholder: "e.g. +43 1 555 0100" },
  language_uid: { help: "Choose a language already listed in Settings." },
  person_uid: { help: "Choose the person who holds or held this role." },
  organization_uid: { help: "Choose the business entity where the person holds or held this role." },
  job_title: { help: "Enter the person's title at the business entity, if known.", placeholder: "e.g. Finance director" },
  role: { help: "Describe how the person is affiliated with the business entity.", placeholder: "e.g. Board member" },
  status: { help: "Choose whether the affiliation is current, former or unknown." },
  started_period: { help: "Use YYYY, YYYY-MM or YYYY-MM-DD, depending on how much of the start date you know.", placeholder: "e.g. 2025-04" },
  ended_period: { help: "Use YYYY, YYYY-MM or YYYY-MM-DD. Choose Former when entering an end date.", placeholder: "e.g. 2026-10-31" },
  party_uid: { help: "Choose the person or business entity this address belongs to." },
  country_uid: { help: "Choose an existing country from Settings." },
  subdivision_uid: { help: "Choose a state, province or region belonging to the selected country, if applicable." },
  street: { help: "Include the street name and building number. Add the unit or suite if needed.", placeholder: "e.g. 24 Market Street, Suite 3" },
  city: { help: "Enter the city or locality shown in the postal address.", placeholder: "e.g. Vienna" },
  postal_code: { help: "Use the postal code for this address. Include spaces or hyphens where customary.", placeholder: "e.g. 1010" },
  currency_uid: { help: "Choose the default currency for this record from Settings." },
  parent_uid: { help: "Choose a parent company if this company belongs to a group." },
  operating_company_uid: { help: "Choose an existing operating company, if this setting applies to one company." },
  prefix: { help: "Enter any text that should appear before each allocated number.", placeholder: "e.g. INV-" },
  padding: { help: "Set the minimum number of digits. A padding of 6 renders the first number as 000001.", placeholder: "e.g. 6" },
  symbol: { help: "Enter the symbol people recognize for this currency.", placeholder: "e.g. €" },
  minor_units: { help: "Set the number of decimal places for this currency, from 0 to 6.", placeholder: "e.g. 2" },
  rounding: { help: "For a halfway value, half even rounds to the nearest even digit. Half up rounds away from zero." },
  timezone: { help: "Enter a time zone from the IANA list, usually in Region/City format.", placeholder: "e.g. Europe/Vienna" },
};

export function fieldCopy(resource: string, field: string, kind: unknown): FieldCopy | undefined {
  if (field === "name") {
    if (resource === "parties" && kind === "person") return { ...names.parties, placeholder: "e.g. Alex Morgan" };
    if (resource === "parties" && kind === BUSINESS_ENTITY_KIND) return { ...names.parties, placeholder: "e.g. Northstar Studio" };
    return names[resource];
  }
  if (field === "code") return codes[resource];
  if (field === "party_uid" && resource === "operating-companies") {
    return { help: "Choose a business entity from the directory. The link stays fixed." };
  }
  if (field === "currency_uid" && resource === "operating-companies") {
    return { help: "Choose the currency used for this company's financial records." };
  }
  return fields[field];
}
