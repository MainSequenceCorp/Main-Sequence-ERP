import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Button } from "@dev-mainsequence/command-center-sdk/controls";
import { createTutorialGuideStore, createTutorialPathResolver } from "@dev-mainsequence/command-center-sdk/guide";
import { GuideLayer, GuideStepList, useTutorialGuide } from "@dev-mainsequence/command-center-sdk/guide/react";
import { ApplicationCard, ApplicationCardGrid, ApplicationPage, ApplicationPageHeader, ApplicationPageStack } from "@dev-mainsequence/command-center-sdk/layout";
import { useSdkTranslation } from "@dev-mainsequence/command-center-sdk/localization/react";
import type { NavigationApplicationDefinition } from "@dev-mainsequence/command-center-sdk/navigation";
import { availableTours, translate, type Tour } from "./catalog";
import "./tutorials.css";

export function useErpTours(applications: NavigationApplicationDefinition[], session: string) {
  // Menu definitions are rebuilt on every render. Recreate the store only when
  // the session or the set of teachable destinations actually changes.
  const routes = new Set(applications.flatMap(app => app.subApplications.flatMap(group =>
    group.destinations.flatMap(item => item.href && !item.disabled ? [item.href] : []))));
  const sections = availableTours(routes);
  const scope = JSON.stringify([session, sections.map(tour => tour.steps[0].path.elements.map(item => item.route))]);
  return useMemo(() => {
    const resolvePath = createTutorialPathResolver(sections);
    const store = createTutorialGuideStore({ resolvePath, storageKeyPrefix: "mainsequence.erp.tutorials" });
    return { sections, store, resolvePath };
  }, [scope]);
}

type Tours = ReturnType<typeof useErpTours>;
type Navigate = (path: string) => void;

function TourCard({ tour, store }: { tour: Tour; store: Tours["store"] }) {
  const [expanded, setExpanded] = useState(false);
  const { key, titleKey, guide, steps: [step] } = tour;
  const title = translate(titleKey);
  return <ApplicationCard className="erp-tour" data-tour={key} aria-label={title}>
    <h3>{title}</h3>
    <p>{translate(step.copy.valueKey)}</p>
    <div className="erp-tour-actions">
      <Button variant="primary" size="small" aria-label={`Start ${title}`}
        onClick={() => store.getState().start(key)}>Start</Button>
      <Button variant="ghost" size="small" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        {expanded ? "Close" : `${step.path.elements.length} steps`}
      </Button>
      <a href={guide} aria-label={`${title} guide`}>Guide</a>
    </div>
    {expanded && <div className="erp-tour-outline">
      <strong>{translate(step.copy.titleKey)}</strong>
      <GuideStepList store={store} path={step.path} currentIndex={null}
        onSelect={index => store.getState().startAt(key, index)} translate={translate} />
    </div>}
  </ApplicationCard>;
}

export function TutorialsPage({ tours }: { tours: Tours }) {
  const isConnector = (tour: Tour) => tour.key === "banking" || tour.key === "google_workspace";
  const groups = [
    { id: "section-tutorials", heading: "ERP sections", items: tours.sections.filter(tour => !isConnector(tour)) },
    { id: "connector-tutorials", heading: "Connectors", items: tours.sections.filter(isConnector) },
  ];
  return <ApplicationPage maxWidth="wide" className="erp-tutorials">
    <ApplicationPageHeader title="Tutorials" actions={<>
      {groups[1].items.length > 0 && <a href="#connector-tutorials">Jump to connectors</a>}
      <a href="/docs/">Documentation</a>
    </>}
      description="Choose a section to explore in ERP. Start at the beginning or open the steps to jump ahead. The tour never saves a record or connects an account for you." />
    <ApplicationPageStack>
      {groups.filter(group => group.items.length).map(({ id, heading, items }) => <section key={id}>
        <h2 id={id} tabIndex={-1} className="erp-tutorials-heading">{heading}</h2>
        <ApplicationCardGrid>
          {items.map(tour => <TourCard key={tour.key} tour={tour} store={tours.store} />)}
        </ApplicationCardGrid>
      </section>)}
    </ApplicationPageStack>
  </ApplicationPage>;
}

export function TutorialLayer({ tours, userUid, navigate, path, ready }: {
  tours: Tours; userUid: string; navigate: Navigate; path: string; ready: boolean;
}) {
  const { store, resolvePath } = tours;
  const { t } = useSdkTranslation();
  const guide = useTutorialGuide(store, state => state.guide);
  const finished = useTutorialGuide(store, state => state.finished[0]);
  const tour = tours.sections.find(item => item.key === (guide?.stepKey ?? finished?.stepKey));
  const destination = guide && resolvePath(guide.stepKey)?.elements[guide.index]?.route;
  const lastGuide = useRef(guide);
  // A returning module can briefly render its previous list before the
  // readiness effect runs. Never attach the guide to that outgoing list.
  const [committedPath, setCommittedPath] = useState(path);
  useEffect(() => setCommittedPath(path), [path]);
  const showGuide = ready && path === committedPath && path === destination;

  useLayoutEffect(() => {
    const changed = lastGuide.current !== guide;
    lastGuide.current = guide;
    if (guide?.status !== "running" || !destination || destination === path) return;
    // Only an explicit start, jump or Next should move between ERP screens.
    // Back, menu links and opening records must never be redirected by the tour.
    if (changed) navigate(destination);
    if (!changed || window.location.pathname !== destination) store.getState().pause();
  }, [guide, destination, navigate, path, store]);

  useEffect(() => {
    if (guide || path === "/tutorials") store.getState().clearFinished();
  }, [store, guide, path]);

  const paused = guide?.status === "paused";
  const dismiss = () => {
    store.getState().stop();
    store.getState().clearFinished();
  };
  return <>
    <GuideLayer store={store} resolvePath={showGuide ? resolvePath : () => null} translate={translate}
      navigate={navigate} userUid={userUid} />
    {tour && (paused || finished) && <aside data-onboarding-ui="summary" className="erp-tour-summary">
      <ApplicationCard>
        <strong role="status">{translate(tour.titleKey)} · {paused ? t("tutorialGuidePaused") : "Tour complete"}</strong>
        <div className="erp-tour-actions">
          {paused ? <Button size="small" variant="primary"
            onClick={() => store.getState().startAt(guide.stepKey, guide.index)}>{t("tutorialContinue")}</Button>
            : <Button size="small" variant="primary" onClick={() => { dismiss(); navigate("/tutorials"); }}>All tutorials</Button>}
          <Button size="small" variant="ghost" onClick={dismiss}>{paused ? t("guideClose") : "Close"}</Button>
        </div>
      </ApplicationCard>
    </aside>}
  </>;
}
