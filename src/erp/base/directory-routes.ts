import { BUSINESS_ENTITY_KIND } from "./api";

export const partyDirectories = {
  people: { key: "people", path: "/directory/people", kind: "person", label: "People", itemLabel: "person" },
  "business-entities": {
    key: "business-entities", path: "/directory/business-entities", kind: BUSINESS_ENTITY_KIND,
    label: "Business entities", itemLabel: "business entity",
  },
} as const;

export type PartyDirectory = typeof partyDirectories[keyof typeof partyDirectories];
export type DirectoryNavigate = (path: string, options?: { replace?: boolean }) => void;

export function partyDirectoryForRoute(key: string | undefined) {
  return Object.values(partyDirectories).find(directory => directory.key === key);
}

export function partyDirectoryForKind(kind: unknown) {
  return Object.values(partyDirectories).find(directory => directory.kind === kind);
}
