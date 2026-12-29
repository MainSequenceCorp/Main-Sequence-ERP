import { useEffect, useMemo, useRef, useState } from "react";
import {link} from "./accounting/model";
import { Button } from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationCard, ApplicationPage, ApplicationPageStack } from "@dev-mainsequence/command-center-sdk/layout";
import { EntitySummary, ResourceDetailShell, ResourceListPage } from "@dev-mainsequence/command-center-sdk/views";
import {
  ApiError, employeeExpenseAmount, employeeExpensePersonStatus, employeeExpenseState, employeeExpensesPath,
  type EmployeeExpense, type FinanceApi,
} from "./api";
import { FormField } from "../FormField";
import { SupportingDocuments } from "./SupportingDocuments";
import { IntakeReviews } from "./IntakeReviews";
import { supplierReference } from "./SupplierLink";
import { Reference } from "./Reference";

const helpPath = "/docs/finance/employee-expenses/";
const title = "Employee expenses";

function ExpenseDocuments({ api, expense }: { api: FinanceApi; expense: EmployeeExpense }) {
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");
  const request = useRef<AbortController | null>(null);
  const original = expense.original_document;

  useEffect(() => () => request.current?.abort(), []);

  async function download() {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setError("");
    setDownloading(true);
    try {
      const { blob, filename } = await api.downloadExpenseOriginal(expense.uid, original.uid, controller.signal);
      if (controller.signal.aborted) return;
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename ?? original.filename;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (cause) {
      if (!controller.signal.aborted) {
        setError(cause instanceof Error ? cause.message : "Could not download the document.");
      }
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setDownloading(false);
    }
  }

  return (
    <ApplicationCard header={<h2>Supporting documents</h2>}>
      <SupportingDocuments files={[original]}>{file =>
        <Button variant="secondary" aria-label={`Download ${file.filename}`} onClick={() => void download()} pending={downloading} disabled={downloading}>
          Download
        </Button>
      }</SupportingDocuments>
      {error && <p role="alert">{error}</p>}
    </ApplicationCard>
  );
}

function ExpensePersonForm({ api, expense, onSave, onReload }: {
  api: FinanceApi;
  expense: EmployeeExpense;
  onSave: (updated: EmployeeExpense) => void;
  onReload: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [personUid, setPersonUid] = useState(expense.person_uid ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [checkSaved, setCheckSaved] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  async function save() {
    if (request.current || checkSaved || !personUid || personUid === expense.person_uid) return;
    const controller = new AbortController();
    request.current = controller;
    setSaving(true);
    setError("");
    try {
      const updated = await api.linkExpensePerson(expense.uid, personUid, expense.version, controller.signal);
      if (!controller.signal.aborted) {
        setEditing(false);
        onSave(updated);
      }
    } catch (cause) {
      if (!controller.signal.aborted) {
        setError(cause instanceof Error ? cause.message : "Could not save the person link.");
        setCheckSaved(!(cause instanceof ApiError) || cause.status === 409 || cause.status >= 500);
      }
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setSaving(false);
    }
  }

  return (
    <ApplicationCard header={<h2>Person link</h2>}>
      {!editing ? (
        <Button onClick={() => setEditing(true)}>{expense.person_uid ? "Change person" : "Link person"}</Button>
      ) : (
        <form onSubmit={event => { event.preventDefault(); void save(); }}>
          <ApplicationPageStack>
            <FormField label="Person" help="Choose the verified Business Directory person for this expense."
              required disabled={saving || checkSaved}>
              <Reference api={api} resource="people" label="Person" value={personUid}
                selectedLabel={personUid === expense.person_uid ? expense.person_name ?? undefined : undefined}
                optionSubtitle={person => Array.isArray(person.emails)
                  ? person.emails.find((email): email is string => typeof email === "string" && email.includes("@"))
                  : undefined}
                onChange={setPersonUid} />
            </FormField>
            {error && <p role="alert">{error}</p>}
            <div>
              {checkSaved
                ? <Button type="button" onClick={onReload}>Reload saved expense</Button>
                : <Button type="submit" variant="primary" pending={saving}
                    disabled={saving || !personUid || personUid === expense.person_uid}>Save person link</Button>}
              <Button type="button" disabled={saving} onClick={() => {
                setPersonUid(expense.person_uid ?? "");
                setError("");
                setEditing(false);
              }}>Cancel</Button>
            </div>
          </ApplicationPageStack>
        </form>
      )}
    </ApplicationCard>
  );
}

function ExpenseDetail({ api, uid, canWrite, navigate }: {
  api: FinanceApi;
  uid: string;
  canWrite: boolean;
  navigate: (path: string) => void;
}) {
  const [record, setRecord] = useState<EmployeeExpense>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    void api.employeeExpense(uid, controller.signal).then(result => {
      if (!controller.signal.aborted) setRecord(result);
    }).catch(cause => {
      if (!controller.signal.aborted) {
        setError(cause instanceof Error ? cause.message : "Could not load employee expense.");
      }
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [api, uid, reload]);

  return (
    <ResourceDetailShell
      loading={loading}
      error={error || null}
      breadcrumbs={[
        { id: "employee-expenses", label: title, onSelect: () => navigate(employeeExpensesPath) },
        { id: uid, label: record?.display_name || record?.name || "Employee expense" },
      ]}
      headerActions={<>
        <Button onClick={() => navigate(employeeExpensesPath)}>Back to list</Button>
        {error && <Button onClick={() => setReload(value => value + 1)}>Retry</Button>}
        <Button onClick={() => navigate(helpPath)}>Help</Button>
      </>}
      summary={record && <EntitySummary onLinkSelect={navigate} summary={{
        entity: { id: record.uid, type: "employee-expense", title: record.display_name || record.name },
        badges: [
          { key: "state", label: employeeExpenseState(record), tone: "neutral" },
          { key: "person-link", label: employeeExpensePersonStatus(record), tone: record.employee_uid ? "success" : "warning" },
        ],
        inline_fields: [
          { key: "supplier", label: "Supplier", ...supplierReference({ uid: record.supplier_uid, name: record.supplier_name }) },
          { key: "reference", label: "Supplier reference", value: record.supplier_reference || "Not available" },
          { key: "company", label: "Operating company", value: record.company_name },
          { key: "printed-buyer", label: "Printed buyer", value: record.printed_buyer || "Not available" },
          { key: "person", label: "Person", value: record.person_name || "Pending match" },
          { key: "document-date", label: "Document date", value: record.document_date || "Not available" },
        ],
        highlight_fields: [{ key: "total", label: "Total", value: employeeExpenseAmount(record) },
          ...(record.outstanding != null ? [{key: "outstanding", label: "Outstanding",
            value: [record.outstanding, record.currency_code].filter(Boolean).join(" ")}] : [])],
        stats: [],
      }}/>}
    >
      {record && <ApplicationPageStack>
        {api.accounting && <div><Button onClick={() => navigate(link("review", record.operating_company_uid, "expense", record.uid))}>
          {record.state === "draft" ? "Review accounting" : "View journal entries"}
        </Button></div>}
        {canWrite && record.state === "draft" && <ExpensePersonForm key={`${record.version}:${reload}`} api={api} expense={record}
          onSave={setRecord} onReload={() => setReload(value => value + 1)} />}
        <ExpenseDocuments api={api} expense={record} />
        <IntakeReviews api={api} canWrite={canWrite}
          scope={{ target_kind: "expense", target_uid: record.uid, company: record.operating_company_uid }} />
      </ApplicationPageStack>}
    </ResourceDetailShell>
  );
}

export function EmployeeExpenses({ api, uid, canWrite, navigate }: {
  api: FinanceApi;
  uid?: string;
  canWrite: boolean;
  navigate: (path: string) => void;
}) {
  const definition = useMemo(() => api.employeeExpensesDefinition(), [api]);
  return (
    <ApplicationPage data-onboarding-anchor="employee-expenses" maxWidth="wide" className="erp-control-surface">
      {uid
        ? <ExpenseDetail key={uid} api={api} uid={uid} canWrite={canWrite} navigate={navigate} />
        : <ResourceListPage definition={definition} tablePresentation="auto" searchable refreshable pageSize={25}
            navigation={{ open: intent => navigate(`${employeeExpensesPath}/${intent.uid}`) }}
            primaryActions={[{ id: "help", label: "Help", onSelect: () => navigate(helpPath) }]}
          />}
    </ApplicationPage>
  );
}
