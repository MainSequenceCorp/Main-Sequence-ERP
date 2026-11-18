import { useEffect, useRef, useState } from "react";
import { Badge, Button } from "@dev-mainsequence/command-center-sdk/controls";
import { ApplicationCard, ApplicationCardGrid, ApplicationPage, ApplicationPageHeader, ApplicationPageStack } from "@dev-mainsequence/command-center-sdk/layout";
import { ApplicationStatusScreen } from "@dev-mainsequence/command-center-sdk/feedback";
import { ErpSettingsApi, isOptionalModule, type ErpBootstrap, type ModulePreflight, type ModuleSettings } from "./erp-settings-api";

interface Props { api: ErpSettingsApi; bootstrap: ErpBootstrap; refresh: () => Promise<void> }
const message = (cause: unknown) => cause instanceof Error ? cause.message : "Settings could not be saved.";

export function UserPreferencesPage({ api, bootstrap, refresh }: Props) {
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
    <ApplicationPageHeader eyebrow="Settings" title="User Preferences" description="Choose the optional modules shown in your left menu. Your choices apply only to you in this environment." actions={<><Button onClick={() => window.location.assign("/docs/settings/user-preferences/")}>Help</Button><Button pending={busy} variant="primary" onClick={() => void save()}>Save preferences</Button></>} />
    <ApplicationPageStack>
      <ApplicationCard><p>Hiding a module keeps authorized direct links usable. Business Directory and Settings stay in your menu.</p>{error ? <p role="alert">{error} Reload the latest settings before trying again.</p> : null}{notice ? <p role="status">{notice}</p> : null}<Button disabled={busy} onClick={() => void reload()}>Reload latest settings</Button></ApplicationCard>
      <ApplicationCardGrid>{modules.map(module => <ApplicationCard key={module.key} header={<h2>{module.title}</h2>}>
        <p><Badge variant={!module.active ? "neutral" : module.can_access ? "success" : "warning"}>{!module.provisioned ? "Unavailable" : !module.active ? "Inactive" : !module.can_access ? "Access restricted" : hidden.includes(module.key) ? "Hidden from my menu" : "Shown in my menu"}</Badge></p>
        <Button disabled={busy} aria-pressed={hidden.includes(module.key)} onClick={() => { setNotice(null); setHidden(current => current.includes(module.key) ? current.filter(key => key !== module.key) : [...current, module.key]); }}>{hidden.includes(module.key) ? `Show ${module.title}` : `Hide ${module.title}`}</Button>
      </ApplicationCard>)}</ApplicationCardGrid>
    </ApplicationPageStack>
  </ApplicationPage>;
}

export function ModuleSettingsPage({ api, bootstrap, refresh }: Props) {
  const [settings, setSettings] = useState<ModuleSettings | null>(null);
  const [active, setActive] = useState<string[]>([]);
  const [review, setReview] = useState<ModulePreflight | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [generation, setGeneration] = useState(0);
  const requestRef = useRef<{ fingerprint: string; uid: string } | null>(null);
  useEffect(() => {
    if (!bootstrap.can_manage) return;
    const controller = new AbortController();
    if (settings?.policy_version !== bootstrap.policy_version) setSettings(null);
    setError(null); setReview(null);
    void api.modules(controller.signal).then(next => { setSettings(next); setActive(next.active_module_keys.filter(isOptionalModule)); }).catch(cause => { if (!controller.signal.aborted) setError(message(cause)); });
    return () => controller.abort();
  }, [api, bootstrap.can_manage, bootstrap.policy_version, generation]);
  if (!bootstrap.can_manage) return <ApplicationPage><ApplicationPageHeader title="Modules" description="You need administrator permission to change active modules." /></ApplicationPage>;
  if (!settings) return <ApplicationStatusScreen variant="contained" state={error ? "error" : "loading"} title={error ? "Modules are unavailable" : "Loading module settings"} message={error ?? "Reading the current environment policy."} action={error ? { label: "Retry", onSelect: () => setGeneration(current => current + 1) } : undefined} />;
  const modules = settings.modules.filter(item => isOptionalModule(item.key));
  const title = (key: string) => settings.modules.find(item => item.key === key)?.title ?? (key === "base" ? "Business Directory" : key);
  const blockerMessage = (blocker: ModulePreflight["blockers"][number]) => {
    const related = blocker.related_module_keys.map(title).join(", ");
    if (blocker.code === "missing_prerequisite") return `${title(blocker.module_key)} must be active${related ? ` for ${related}` : ""}.`;
    if (blocker.code === "active_dependent") return `Keep ${title(blocker.module_key)} active or also deactivate its dependent modules${related ? `: ${related}` : ""}.`;
    if (blocker.code === "module_unavailable") return `${title(blocker.module_key)} needs an approved, compatible deployment before it can be activated.`;
    return `${title(blocker.module_key)} cannot be changed until the server's dependency checks pass.`;
  };
  const changed = active.length !== settings.active_module_keys.filter(isOptionalModule).length || active.some(key => !settings.active_module_keys.includes(key));
  async function preflight() {
    if (!settings) return;
    setBusy(true); setError(null); setNotice(null); setReview(null);
    try { setReview(await api.preflight(active, settings.policy_version)); }
    catch (cause) { setError(message(cause)); }
    finally { setBusy(false); }
  }
  async function save() {
    if (!settings || !review?.valid) return;
    setBusy(true); setError(null); setNotice(null);
    const fingerprint = JSON.stringify([settings.policy_version, [...active].sort()]);
    if (requestRef.current?.fingerprint !== fingerprint) requestRef.current = { fingerprint, uid: crypto.randomUUID() };
    try { const next = await api.saveModules(active, settings.policy_version, requestRef.current.uid); requestRef.current = null; setSettings(next); setActive(next.active_module_keys.filter(isOptionalModule)); setReview(null); await refresh(); setNotice("Active modules have been saved for this environment."); }
    catch (cause) { setError(message(cause)); setReview(null); }
    finally { setBusy(false); }
  }
  return <ApplicationPage maxWidth="wide">
    <ApplicationPageHeader eyebrow="Settings" title="Modules" description="Control optional modules for everyone in this environment. Existing permissions continue to apply." actions={<><Button onClick={() => window.location.assign("/docs/settings/modules/")}>Help</Button><Button pending={busy} disabled={!changed} variant="primary" onClick={() => void preflight()}>Review changes</Button></>} />
    <ApplicationPageStack>
      <ApplicationCard><p>Deactivation blocks new business access and preserves stored records. Business Directory and Settings remain available.</p>{error ? <p role="alert">{error} Reload the latest settings and review your changes again.</p> : null}{notice ? <p role="status">{notice}</p> : null}<Button disabled={busy} onClick={() => { setNotice(null); setGeneration(current => current + 1); }}>Reload latest settings</Button></ApplicationCard>
      <ApplicationCardGrid>{modules.map(module => <ApplicationCard key={module.key} header={<h2>{module.title}</h2>}>
        <p><Badge variant={!module.provisioned ? "warning" : active.includes(module.key) ? "success" : "neutral"}>{!module.provisioned ? "Unavailable" : active.includes(module.key) ? "Selected as active" : "Selected as inactive"}</Badge></p>
        {module.prerequisites.length ? <p>Requires: {module.prerequisites.map(title).join(", ")}.</p> : null}
        <Button disabled={busy || !module.provisioned && !active.includes(module.key)} aria-pressed={active.includes(module.key)} onClick={() => { setReview(null); setNotice(null); setActive(current => current.includes(module.key) ? current.filter(key => key !== module.key) : [...current, module.key]); }}>{active.includes(module.key) ? `Deactivate ${module.title}` : `Activate ${module.title}`}</Button>
      </ApplicationCard>)}</ApplicationCardGrid>
      {review ? <ApplicationCard header={<h2>Review module changes</h2>}>
        <p>Active optional modules after saving: {active.length ? active.map(title).join(", ") : "None"}.</p>
        {review.required_module_keys.filter(isOptionalModule).length ? <><p>Required modules to add: {review.required_module_keys.filter(isOptionalModule).map(title).join(", ")}.</p><Button disabled={busy} onClick={() => { setActive(current => [...new Set([...current, ...review.required_module_keys.filter(isOptionalModule)])]); setReview(null); }}>Add required modules</Button></> : null}
        {review.blockers.length ? <ul role="alert">{review.blockers.map((blocker, index) => <li key={`${blocker.module_key}:${blocker.code}:${index}`}>{blockerMessage(blocker)}</li>)}</ul> : null}
        {review.affected_features.length ? <><h3>Affected workflows</h3><ul>{review.affected_features.map((feature, index) => <li key={feature.key ?? index}>{feature.title ?? feature.key ?? "Module workflow"}{typeof feature.available_after === "boolean" ? ` — ${feature.available_after ? "available" : "unavailable"} after saving` : ""}{feature.required_modules?.length ? `; requires ${feature.required_modules.map(title).join(", ")}` : ""}.</li>)}</ul></> : null}
        <p>{review.valid ? "The server has accepted this proposal. Saving checks permissions and dependencies again." : "Resolve the blockers and review the changes again before saving."}</p>
        <Button pending={busy} disabled={!review.valid} variant="primary" onClick={() => void save()}>Save active modules</Button>
      </ApplicationCard> : null}
    </ApplicationPageStack>
  </ApplicationPage>;
}
