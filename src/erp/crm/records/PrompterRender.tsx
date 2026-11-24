import { useState, type FormEvent } from "react";
import { Button, Textarea } from "@dev-mainsequence/command-center-sdk/controls";
import { FormField } from "../../FormField";
import type { CrmApi } from "../api";
import type { PrompterPreview } from "../solution-selling/types";
import { recordPath } from "./api";
import { ReferenceField } from "./fields";
import { characterCount, draftViolations } from "./prompter-constraints";

function countLabel(value: string, limit: number | null | undefined): string {
  const count = characterCount(value);
  return limit == null ? `${count} characters · no business limit` : `${count} / ${limit} characters · ${Math.max(0, limit - count)} remaining`;
}

export function PrompterRender({ api, uid }: { api: CrmApi; uid: string }) {
  const [contactUid, setContactUid] = useState<string | null>(null);
  const [companyUid, setCompanyUid] = useState<string | null>(null);
  const [leadUid, setLeadUid] = useState<string | null>(null);
  const [profileUid, setProfileUid] = useState<string | null>(null);
  const [dealUid, setDealUid] = useState<string | null>(null);
  const [assessmentUid, setAssessmentUid] = useState<string | null>(null);
  const [inputsText, setInputsText] = useState("");
  const [preview, setPreview] = useState<PrompterPreview | null>(null);
  const [draft, setDraft] = useState({ text: "", subject: null as string | null });
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<"render" | "validate" | null>(null);
  const [serverChecked, setServerChecked] = useState(false);
  const violations = preview ? draftViolations(draft.text, draft.subject, preview) : [];
  const checked = serverChecked && preview && draft.text === preview.text && draft.subject === preview.subject;
  const fieldError = (field: "text" | "subject") => {
    const issue = violations.find(item => item.field === field);
    if (!issue) return undefined;
    const excess = issue.actual - issue.limit;
    return `${field === "subject" ? "Subject" : "Body"} exceeds its limit by ${excess} ${excess === 1 ? "character" : "characters"} (${issue.actual} / ${issue.limit}).`;
  };

  async function render(event: FormEvent) {
    event.preventDefault(); setError(null);
    if (pending) return;
    if (!contactUid || !companyUid) { setError("Select both a Contact and the relevant Company before rendering."); return; }
    const inputs: Record<string, string> = {};
    for (const line of inputsText.split("\n").map(value => value.trim()).filter(Boolean)) {
      const separator = line.indexOf("=");
      if (separator < 1) { setError("Enter each additional input as key=value on its own line."); return; }
      const key = line.slice(0, separator).trim();
      if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(key) || Object.hasOwn(inputs, key)) { setError("Input names must be unique letters, numbers, or underscores, starting with a letter."); return; }
      inputs[key] = line.slice(separator + 1).trim();
    }
    setPending("render"); setServerChecked(false);
    try {
      const result = await api.request<PrompterPreview>({ method: "POST", path: `${recordPath("prompters", uid)}render/`, body: { contact_uid: contactUid, company_uid: companyUid, lead_uid: leadUid, profile_uid: profileUid, deal_uid: dealUid, solution_selling_uid: assessmentUid, inputs } });
      setPreview(result); setDraft({ text: result.text, subject: result.subject ?? null }); setServerChecked(true);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "The draft could not be rendered."); }
    finally { setPending(null); }
  }

  async function validate() {
    if (pending) return;
    setPending("validate"); setError(null); setServerChecked(false);
    try {
      const result = await api.request<PrompterPreview>({ method: "POST", path: `${recordPath("prompters", uid)}validate/`, body: draft });
      // Preserve edits made while this request was in flight. Only an exact
      // match to the checked response is presented as server-validated.
      setPreview(result); setServerChecked(true);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "The draft could not be validated."); }
    finally { setPending(null); }
  }

  return <form className="solution-render" onSubmit={render}>
    <p>Select the exact records to use. A Company is never inferred from the Contact’s affiliations. Rendering does not send anything.</p>
    <ReferenceField api={api} disabled={pending !== null} help="Choose the person the template should address." label="Contact" onChange={setContactUid} resource="contacts" value={contactUid} />
    <ReferenceField api={api} disabled={pending !== null} help="Choose the company whose details the template can use." label="Company" onChange={setCompanyUid} resource="companies" value={companyUid} />
    <ReferenceField api={api} disabled={pending !== null} help="Supply current outreach details when the template uses lead context." label="Lead" onChange={setLeadUid} optional resource="leads" value={leadUid} />
    <ReferenceField api={api} disabled={pending !== null} help="Choose the reusable audience and potential pain to include in the template." label="Prospecting profile" onChange={setProfileUid} optional resource="prospecting-profiles" value={profileUid} />
    <ReferenceField api={api} disabled={pending !== null} help="Choose the sales opportunity to include in the draft context." label="Deal" onChange={setDealUid} optional resource="deals" value={dealUid} />
    <ReferenceField api={api} disabled={pending !== null} help="Include discovery context from a saved opportunity assessment." label="Opportunity assessment" onChange={setAssessmentUid} optional resource="assessments" value={assessmentUid} />
    <FormField help="Supply values for the named inputs the template expects." description="One key=value pair per line, such as topic=deployment delays." disabled={pending !== null} label="Additional inputs"><Textarea placeholder="topic=deployment delays" onChange={event => setInputsText(event.target.value)} rows={4} value={inputsText} /></FormField>
    {error ? <p role="alert">{error}</p> : null}
    <Button disabled={pending !== null} pending={pending === "render"} type="submit" variant="primary">Render draft</Button>
    {preview ? <>
      <p>The draft has not been sent or saved. Limits count Unicode characters, including spaces and line breaks.</p>
      {draft.subject !== null ? <FormField help="Review or edit the subject generated from the saved template." description={countLabel(draft.subject, preview.max_subject_characters)} disabled={pending === "render"} error={fieldError("subject")} label="Draft subject"><Textarea placeholder="Next steps for the inventory rollout" onChange={event => setDraft(current => ({ ...current, subject: event.target.value }))} rows={2} value={draft.subject} /></FormField> : null}
      <FormField help="Review or edit the generated draft before validating it against the saved limits." description={countLabel(draft.text, preview.max_characters)} disabled={pending === "render"} error={fieldError("text")} label="Draft body"><Textarea placeholder="Hi Alex, would you be open to a short discovery call?" onChange={event => setDraft(current => ({ ...current, text: event.target.value }))} rows={12} value={draft.text} /></FormField>
      <div aria-live="polite" role="status">
        {!checked ? <p>Edited draft: validate it against the current saved constraints.</p> : preview.is_valid ? <p>Draft meets the saved constraints.</p> : <p>Revise the draft to meet its constraints.</p>}
      </div>
      <Button disabled={pending !== null} pending={pending === "validate"} onClick={() => void validate()} type="button" variant="secondary">Validate edited draft</Button>
    </> : null}
  </form>;
}
