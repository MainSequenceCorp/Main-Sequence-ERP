import { useState } from "react";
import { Button } from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationCard } from "@dev-mainsequence/command-center-sdk/layout";
import { ReadOnlyField } from "../../FormField";
import { accountError, accountTypes, eligible, parents, type Account, type AccountDraft, type AccountType, type Mapping } from "./model";
import { Pick, ProtectDraft, Table, TextField, type Configured } from "./shared";

function EditAccount({config, submit, account, cancel}: Configured & {account?: Account; cancel: () => void}) {
  const [values, set] = useState<AccountDraft>({
    name: account?.name ?? "", code: account?.code ?? "", description: account?.description ?? "",
    type: account?.type ?? "Asset", posting: account?.posting ?? true, parent: account?.parent ?? null,
  });
  const [error, fail] = useState("");
  return <form className="books-stack" onSubmit={event => {
    event.preventDefault();
    const issue = accountError(config.accounts, values, account?.uid);
    if (issue) return fail(issue);
    submit({kind: "account", previous: account && {uid: account.uid, version: account.version},
      values: {...values, code: values.code.trim(), name: values.name.trim()}});
  }}>
    <ProtectDraft />
    <h2>{account ? "Edit " + account.display_name : "New account"}</h2>
    <div className="books-grid">
      <TextField label="Account code" help="Enter a unique code. Leading zeros are kept." placeholder="e.g. 0042"
        value={values.code} onChange={code => set({...values, code})} />
      <TextField label="Account name" help="Give this account a recognizable name." placeholder="e.g. Equipment"
        value={values.name} onChange={name => set({...values, name})} />
      {account ? <>
        <ReadOnlyField label="Account type" help="Create another account to use a different category." value={values.type} />
        <ReadOnlyField label="Account use" help="Account use is fixed at creation." value={values.posting ? "Posting account" : "Group"} />
      </> : <>
      <Pick label="Account type" help="Choose the financial statement category." value={values.type.toLowerCase() + "-type"}
        choices={accountTypes.map(type => ({uid: type.toLowerCase() + "-type", display_name: type}))}
        onChange={id => set({...values, type: accountTypes.find(t => t.toLowerCase() + "-type" === id) as AccountType, parent: null})} />
      <Pick label="Account use" help="Groups organize accounts. Only posting accounts accept journal lines."
        value={values.posting ? "post" : "summary"} onChange={value => set({...values, posting: value === "post"})}
        choices={[{uid: "post", display_name: "Posting account"}, {uid: "summary", display_name: "Group"}]} />
      </>}
      <Pick label="Parent group" optional="Top level" help="Choose a group in the same category." value={values.parent}
        choices={parents(config.accounts, values.type, account?.uid)} onChange={id => set({...values, parent: id || null})} />
      <TextField optional label="Description" help="Explain when this account is used." placeholder="e.g. Workshop tools"
        value={values.description} onChange={description => set({...values, description})} />
    </div>
    {error && <p role="alert">{error}</p>}
    <div className="books-actions">
      <Button type="submit" variant="primary">Save account</Button>
      <Button type="button" onClick={cancel}>Cancel</Button>
    </div>
  </form>;
}

export function Chart(props: Configured) {
  const {config: {accounts}, capabilities, submit} = props;
  const configure = capabilities.includes("finance.configure");
  const [editing, edit] = useState<Account | "new">();
  const [confirm, ask] = useState<Account>();
  const [search, filter] = useState("");
  const [archived, showArchived] = useState(false);
  const names = new Map(accounts.map(row => [row.uid, row.display_name]));
  const rows = accounts.filter(row => (archived || !row.archivedAt)
    && row.display_name.toLowerCase().includes(search.trim().toLowerCase())).sort((a,b) => a.code.localeCompare(b.code));
  if (editing && configure) return <EditAccount {...props} account={editing === "new" ? undefined : editing} cancel={() => edit(undefined)} />;
  if (confirm && configure) return <div className="books-stack">
    <h2>{confirm.archivedAt ? "Restore" : "Archive"} {confirm.display_name}?</h2>
    <p>{confirm.archivedAt ? "The account becomes available for selection again." : "Existing journal lines remain in history. New postings cannot use this account."}</p>
    <div className="books-actions"><Button variant="primary" onClick={() => submit({
      kind: confirm.archivedAt ? "restore" : "archive", uid: confirm.uid, version: confirm.version,
    })}>Confirm change</Button><Button onClick={() => ask(undefined)}>Cancel</Button></div>
  </div>;
  return <div className="books-stack">
    <div className="books-actions">
      <TextField optional label="Find an account" placeholder="e.g. Equipment" value={search} onChange={filter}
        help="Search by account name or code." />
      <Button onClick={() => showArchived(!archived)}>{archived ? "Hide archived" : "Include archived"}</Button>
      {configure && <Button variant="primary" onClick={() => edit("new")}>New account</Button>}
    </div>
    {rows.length ? <Table name="Accounts" headings={["Account", "Type", "Parent group", "Use", ...(configure ? ["Actions"] : [])]}>
      {rows.map(row => <tr key={row.uid}>
        <th scope="row">{row.display_name}{row.description && <p>{row.description}</p>}</th>
        <td>{row.type}</td><td>{row.parent ? names.get(row.parent) ?? "Unavailable group" : "Top level"}</td>
        <td>{row.archivedAt ? "Archived" : row.posting ? "Posting" : "Group"}</td>
        {configure && <td><div className="books-actions">
          {!row.archivedAt && <Button onClick={() => edit(row)}>Edit</Button>}
          <Button onClick={() => ask(row)}>{row.archivedAt ? "Restore" : "Archive"}</Button>
        </div></td>}
      </tr>)}
    </Table> : <p role="status">{accounts.length ? "No accounts match your filters." : "No accounts have been set up."}</p>}
  </div>;
}

const assignments = (rows: Mapping[]) => Object.fromEntries(rows.map(row => [row.uid, row.account]));

export function Settings({config, submit, capabilities}: Configured) {
  const [editing, edit] = useState(false);
  const [date, setDate] = useState(config.lockedThrough ?? "");
  const [defaults, setDefaults] = useState(config.defaults);
  const [funding, setFunding] = useState(config.funding);
  const configure = capabilities.includes("finance.configure");
  const editable = configure && editing;
  const candidates = (row: Mapping) => config.accounts.filter(account => eligible(account, row.types));
  const invalid = [...defaults, ...funding].some(row => row.account && !candidates(row).some(account => account.uid === row.account));
  function section(title: string, rows: Mapping[], change: (rows: Mapping[]) => void) {
    return <ApplicationCard header={<h2>{title}</h2>}>
      <div className="books-grid">
        {rows.length === 0 && <p>No mappings available.</p>}
        {rows.map(row => editable
          ? <Pick key={row.uid} label={row.display_name} help={row.help} value={row.account} optional="Unassigned"
              choices={candidates(row)} onChange={id => change(rows.map(item => item === row ? {...row, account: id || null} : item))} />
          : <ReadOnlyField key={row.uid} label={row.display_name} help={row.help}
              value={row.account ? config.accounts.find(a => a.uid === row.account)?.display_name ?? "Unavailable account" : "Unassigned"} />)}
      </div>
    </ApplicationCard>;
  }
  const help = "Finance rejects postings and reversals on or before this date. Clearing the date removes this protection.";
  return <div className="books-stack">
    {editable && <ProtectDraft />}
    <p>Unassigned accounts block only the transactions that need them.</p>
    {section("Default accounts", defaults, setDefaults)}
    {section("Funding accounts", funding, setFunding)}
    {editable ? <TextField optional date label="Locked through" help={help} value={date} onChange={setDate} />
      : <ReadOnlyField label="Locked through" help={help} value={date || "No date set"} />}
    {editable && config.lockedThrough && date < config.lockedThrough &&
      <p role="alert">This change will reopen previously protected dates.</p>}
    {configure && <div className="books-actions">{editable ? <>
      <Button variant="primary" disabled={invalid} onClick={() => submit({kind: "settings", version: config.version,
        lockedThrough: date || null, defaults: assignments(defaults), funding: assignments(funding)})}>Save settings</Button>
      <Button onClick={() => {setDate(config.lockedThrough ?? ""); setDefaults(config.defaults); setFunding(config.funding); edit(false);}}>Cancel</Button>
    </> : <Button onClick={() => edit(true)}>Edit settings</Button>}</div>}
  </div>;
}
