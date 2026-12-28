import { useEffect, useRef, useState } from "react";
import { Badge, Button } from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationCard, ApplicationCardGrid, ApplicationPage, ApplicationPageHeader, ApplicationPageStack } from "@dev-mainsequence/command-center-sdk/layout";
import { ActivityIndicator, ApplicationStatusScreen } from "@dev-mainsequence/command-center-sdk/feedback";
import { LocalePreferences } from "../erp/base/LocalePreferences";
import type { BaseApi } from "../erp/base/api";
import { ErpSettingsApi, ErpSettingsError, isOptionalModule, type ErpBootstrap, type ModulePreflight, type ModuleSettings } from "./erp-settings-api";

interface Props { api: ErpSettingsApi; bootstrap: ErpBootstrap; refresh: () => Promise<void> }
const message = (cause: unknown) => cause instanceof Error ? cause.message : "Settings could not be saved.";

export function UserPreferencesPage({ api, baseApi, bootstrap, refresh }: Props & { baseApi: BaseApi }) {
  const [hidden, setHidden] = useState(bootstrap.preferences.hidden_module_keys);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => setHidden(bootstrap.preferences.hidden_module_keys), [bootstrap.preferences.version]);
  const modules = bootstrap.modules.filter(item => isOptionalModule(item.key));
  async function save() {
    setBusy(true); setError(null); setNotice(null);
    try { await api.preferences(hidden, bootstrap.preferences.version); await refresh(); setNotice("Your menu preferences have been saved."); }
    catch (cause) { setError(message(cause)); }
    finally { setBusy(false); }
  }
  async function reload() {
    setBusy(true); setError(null); setNotice(null);
    try { const current = await api.getPreferences(); setHidden(current.hidden_module_keys); await refresh(); }
    catch (cause) { setError(message(cause)); }
    finally { setBusy(false); }
  }
  return <ApplicationPage maxWidth="wide">
    <ApplicationPageHeader eyebrow="Settings" title="User Preferences" description="Your preferences apply only to you in this environment." actions={<Button onClick={() => window.location.assign("/docs/settings/user-preferences/")}>Help</Button>} />
    <ApplicationPageStack>
      <LocalePreferences api={baseApi} />
      <ApplicationCard data-onboarding-anchor="menu-preferences" header={<h2>Menu preferences</h2>}>
        <ApplicationPageStack>
          <p>Choose the optional modules shown in your left menu. Hiding a module keeps authorized direct links usable.</p>
          {error ? <p role="alert">{error} Reload the latest settings before trying again.</p> : null}
          {notice ? <p role="status">{notice}</p> : null}
          <div>
            <Button pending={busy} variant="primary" onClick={() => void save()}>Save menu preferences</Button>{" "}
            <Button disabled={busy} onClick={() => void reload()}>Reload menu preferences</Button>
          </div>
        </ApplicationPageStack>
      </ApplicationCard>
      <ApplicationCardGrid>{modules.map(module => <ApplicationCard key={module.key} header={<h2>{module.title}</h2>}>
        <p><Badge variant={!module.active ? "neutral" : module.can_access ? "success" : "warning"}>{!module.provisioned ? "Unavailable" : !module.active ? "Inactive" : !module.can_access ? "Access restricted" : hidden.includes(module.key) ? "Hidden from my menu" : "Shown in my menu"}</Badge></p>
        <Button disabled={busy} aria-pressed={hidden.includes(module.key)} onClick={() => { setNotice(null); setHidden(current => current.includes(module.key) ? current.filter(key => key !== module.key) : [...current, module.key]); }}>{hidden.includes(module.key) ? `Show ${module.title}` : `Hide ${module.title}`}</Button>
      </ApplicationCard>)}</ApplicationCardGrid>
    </ApplicationPageStack>
  </ApplicationPage>;
}

interface ModuleSettingsProps extends Omit<Props, "refresh"> {
  onPolicyChange: (policy: ModuleSettings) => void;
}

export function ModuleSettingsPage({ api, bootstrap, onPolicyChange }: ModuleSettingsProps) {
  const [settings, setSettings] = useState<ModuleSettings | null>(null);
  const [draft, setDraft] = useState<{ keys: string[]; version: number } | null>(null);
  const [review, setReview] = useState<ModulePreflight | null>(null);
  const [pending, setPending] = useState<"review" | "save" | "reload" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; saved: boolean } | null>(null);
  const [generation, setGeneration] = useState(0);
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const feedback = useRef<HTMLDivElement>(null);
  const requestRef = useRef<{ fingerprint: string; uid: string } | null>(null);
  const loadedVersion = settings?.policy_version;

  useEffect(() => {
    if (!bootstrap.can_manage || (loadedVersion !== undefined && loadedVersion >= bootstrap.policy_version)) return;
    const controller = new AbortController();
    void api.modules(controller.signal).then(next => {
      if (!controller.signal.aborted) setSettings(current => current && current.policy_version > next.policy_version ? current : next);
    }).catch(cause => { if (!controller.signal.aborted) setError(message(cause)); });
    return () => controller.abort();
  }, [api, bootstrap.can_manage, bootstrap.policy_version, generation, loadedVersion]);
  useEffect(() => { if (review) reviewHeading.current?.focus(); }, [review]);
  useEffect(() => { if (error || notice) feedback.current?.focus(); }, [error, notice]);

  if (!bootstrap.can_manage) return <ApplicationPage><ApplicationPageHeader title="Modules" description="You need administrator permission to change active modules." /></ApplicationPage>;
  if (!settings) return <ApplicationStatusScreen variant="contained" state={error ? "error" : "loading"} title={error ? "Modules are unavailable" : "Loading module settings"} message={error ?? "Reading the current environment policy."} action={error ? { label: "Retry", onSelect: () => { setError(null); setGeneration(current => current + 1); } } : undefined} />;

  const savedKeys: string[] = settings.active_module_keys.filter(isOptionalModule);
  const policyVersion = settings.policy_version;
  const selectedKeys = draft?.keys ?? savedKeys;
  const busy = pending !== null;
  const stale = draft !== null && draft.version < Math.max(policyVersion, bootstrap.policy_version);
  const modules = settings.modules.filter(item => isOptionalModule(item.key));
  const title = (key: string) => settings.modules.find(item => item.key === key)?.title ?? (key === "base" ? "Business Directory" : key);
  const activations = selectedKeys.filter(key => !savedKeys.includes(key)).map(title);
  const deactivations = savedKeys.filter(key => !selectedKeys.includes(key)).map(title);
  const changed = activations.length > 0 || deactivations.length > 0;
  const blockerMessage = (blocker: ModulePreflight["blockers"][number]) => {
    const related = blocker.related_module_keys.map(title).join(", ");
    if (blocker.code === "missing_prerequisite") return `${title(blocker.module_key)} must be active${related ? ` for ${related}` : ""}.`;
    if (blocker.code === "active_dependent") return `Keep ${title(blocker.module_key)} active or also deactivate its dependent modules${related ? `: ${related}` : ""}.`;
    if (blocker.code === "module_unavailable") return `${title(blocker.module_key)} needs an approved, compatible deployment before it can be activated.`;
    return `${title(blocker.module_key)} cannot be changed until the server's dependency checks pass.`;
  };
  function select(keys: string[]) {
    const matchesSaved = keys.length === savedKeys.length && keys.every(key => savedKeys.includes(key));
    setDraft(matchesSaved ? null : { keys, version: draft?.version ?? policyVersion });
    setReview(null);
    setError(null);
    setNotice(null);
  }

  async function preflight() {
    if (!draft || busy || stale || !changed) return;
    setPending("review"); setError(null); setNotice(null); setReview(null);
    try { setReview(await api.preflight(draft.keys, draft.version)); }
    catch (cause) { setError(message(cause)); }
    finally { setPending(null); }
  }

  async function save() {
    if (!draft || !review?.valid || busy || stale) return;
    setPending("save"); setError(null); setNotice(null);
    const fingerprint = JSON.stringify([draft.version, [...draft.keys].sort()]);
    if (requestRef.current?.fingerprint !== fingerprint) requestRef.current = { fingerprint, uid: crypto.randomUUID() };
    try {
      const next = await api.saveModules(draft.keys, draft.version, requestRef.current.uid);
      requestRef.current = null;
      setSettings(next);
      setDraft(null);
      setReview(null);
      onPolicyChange(next);
      const matches = next.active_module_keys.length === draft.keys.length && draft.keys.every(key => next.active_module_keys.includes(key));
      const outcome = [activations.length ? `Activated ${activations.join(", ")}.` : "", deactivations.length ? `Deactivated ${deactivations.join(", ")}.` : ""].filter(Boolean).join(" ");
      setNotice(matches
        ? { text: outcome, saved: true }
        : { text: "The server returned a newer module selection. Review the current active modules.", saved: false });
    } catch (cause) {
      if (cause instanceof ErpSettingsError && cause.status === 409) setReview(null);
      setError(message(cause));
    } finally { setPending(null); }
  }

  async function reload() {
    if (busy) return;
    setPending("reload"); setError(null); setNotice(null);
    try {
      const next = await api.modules();
      requestRef.current = null;
      setSettings(next);
      setDraft(null);
      setReview(null);
      onPolicyChange(next);
      setNotice({ text: "Latest module settings loaded.", saved: false });
    } catch (cause) { setError(message(cause)); }
    finally { setPending(null); }
  }

  return <ApplicationPage maxWidth="wide">
    <ApplicationPageHeader eyebrow="Settings" title="Modules" description="Control optional modules for everyone in this environment. Existing permissions continue to apply." actions={<>
      <Button onClick={() => window.location.assign("/docs/settings/modules/")}>Help</Button>
      <Button pending={pending === "review"} disabled={!changed || stale || !!review || (busy && pending !== "review")} variant="primary" onClick={() => void preflight()}>Review changes</Button>
    </>} />
    <ApplicationPageStack>
      <ApplicationCard>
        <div ref={feedback} tabIndex={-1}>
          <div role="status">
            {pending ? <p><ActivityIndicator size="small" /> {pending === "review" ? "Checking module requirements…" : pending === "save" ? "Saving module changes…" : "Loading latest module settings…"}</p>
              : notice ? <p>{notice.saved ? <><Badge variant="success">Saved</Badge>{" "}</> : null}{notice.text}</p>
              : changed ? <p><Badge variant="warning">Unsaved changes</Badge> Review and save your selection to apply it.</p>
              : <p>Select the modules to change, then review and save. Deactivation preserves stored records.</p>}
          </div>
          {error || stale ? <p role="alert"><Badge variant="danger">{stale ? "Settings changed" : "Request failed"}</Badge>{" "}{error ?? "Reload the latest settings and review your selection again."}</p> : null}
        </div>
        <Button pending={pending === "reload"} disabled={busy && pending !== "reload"} onClick={() => void reload()}>Reload latest settings</Button>
      </ApplicationCard>
      {review && !stale ? <ApplicationCard header={<h2 ref={reviewHeading} tabIndex={-1}>Review module changes</h2>}>
        {activations.length > 0 ? <p>This will activate {activations.join(", ")}.</p> : null}
        {deactivations.length > 0 ? <p>This will deactivate {deactivations.join(", ")}.</p> : null}
        {review.blockers.length ? <><Badge variant="warning">Changes blocked</Badge><ul>{review.blockers.map((blocker, index) => <li key={`${blocker.module_key}:${blocker.code}:${index}`}>{blockerMessage(blocker)}</li>)}</ul></> : null}
        {review.required_module_keys.filter(isOptionalModule).length ? <Button disabled={busy} onClick={() => select([...new Set([...selectedKeys, ...review.required_module_keys.filter(isOptionalModule)])])}>Add required modules</Button> : null}
        {review.affected_features.length ? <><h3>Affected workflows</h3><ul>{review.affected_features.map((feature, index) => <li key={feature.key ?? index}>{feature.title ?? feature.key ?? "Module workflow"}{typeof feature.available_after === "boolean" ? ` — ${feature.available_after ? "available" : "unavailable"} after saving` : ""}{feature.required_modules?.length ? `; requires ${feature.required_modules.map(title).join(", ")}` : ""}.</li>)}</ul></> : null}
        <Button pending={pending === "save"} disabled={!review.valid || !changed || (busy && pending !== "save")} variant="primary" onClick={() => void save()}>Save active modules</Button>
      </ApplicationCard> : null}
      <ApplicationCardGrid>{modules.map(module => {
        const isActive = savedKeys.includes(module.key);
        const isSelected = selectedKeys.includes(module.key);
        const hasChange = isActive !== isSelected;
        const action = hasChange
          ? `Undo ${isSelected ? "activation" : "deactivation"} for ${module.title}`
          : `${isSelected ? "Deactivate" : "Activate"} ${module.title}`;
        return <ApplicationCard key={module.key} header={<h2>{module.title}</h2>}>
          <p><Badge variant={hasChange || !module.provisioned ? "warning" : isActive ? "success" : "neutral"}>
            {hasChange ? (isSelected ? "Pending activation" : "Pending deactivation") : !module.provisioned ? "Unavailable" : isActive ? "Active" : "Inactive"}
          </Badge></p>
          {module.prerequisites.length ? <p>Requires {module.prerequisites.map(title).join(", ")}.</p> : null}
          <Button disabled={busy || stale || (!module.provisioned && !isActive && !isSelected)} aria-pressed={isSelected} onClick={() => select(isSelected ? selectedKeys.filter(key => key !== module.key) : [...selectedKeys, module.key])}>
            {action}
          </Button>
        </ApplicationCard>;
      })}</ApplicationCardGrid>
    </ApplicationPageStack>
  </ApplicationPage>;
}
