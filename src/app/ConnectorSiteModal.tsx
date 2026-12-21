import { useEffect, useRef, useState } from "react";
import { ConnectorWindow } from "@dev-mainsequence/erp-connector-base/window";
import { StaticSitePlatformRequestError, type StaticSiteIframeClient } from "@dev-mainsequence/command-center-sdk/embed";
import { ApplicationStatusScreen } from "@dev-mainsequence/command-center-sdk/feedback";
import { StaticSiteIframe, type StaticSiteIframeProps } from "@dev-mainsequence/command-center-sdk/embed/react";
import type { ConnectorSite } from "./erp-settings-api";

export type SiteContext = Pick<StaticSiteIframeProps, "themeId" | "themeMode" | "userUid" | "locale">;
const sandbox = "allow-forms allow-same-origin allow-scripts allow-popups allow-popups-to-escape-sandbox";

type LaunchState = "opening" | "attached" | "denied" | "unavailable" | "failed";

function LaunchFeedback({ state, retry }: { state: Exclude<LaunchState, "attached">; retry?: () => void }) {
  const messages = {
    opening: ["Opening configuration", "Waiting for Command Center to connect the site."],
    denied: ["Access denied", "Ask an administrator for access to this configuration site."],
    unavailable: ["Configuration unavailable", "Close this window and ask an administrator to check the configuration site."],
    failed: ["Could not open configuration", "Try opening the site again. If the problem continues, contact your administrator."],
  };
  const [title, message] = messages[state];
  return <ApplicationStatusScreen as="section" titleAs="h3" variant="contained"
    state={state === "opening" ? "loading" : "error"} title={title} message={message}
    action={state === "failed" && retry ? { label: "Retry", onSelect: retry } : undefined} />;
}

function HostedSite({ host, site, title }: { host: StaticSiteIframeClient; site: ConnectorSite; title: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [state, setState] = useState<LaunchState>("opening");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const iframe = frame.current!;
    const controller = new AbortController();
    let launchId: string | undefined;
    let navigated = false;

    async function request(action: "launch" | "attach" | "close", body: object, signal?: AbortSignal) {
      const path = `/api/v1/command-center/embedded-static-sites/${action}/`;
      const response = await host.sendPlatformRequest(new Request(new URL(path, window.location.origin), {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal,
      }));
      if (response.status === 403) throw new StaticSitePlatformRequestError("access_denied");
      if (!response.ok) throw new Error("Site launch unavailable");
      return response;
    }
    function release() {
      if (navigated) {
        iframe.removeAttribute("src");
        navigated = false;
      }
      if (launchId) {
        void request("close", { launchId }).catch(() => undefined);
        launchId = undefined;
      }
    }
    function stop() {
      controller.abort();
      release();
    }
    async function open() {
      const { signal } = controller;
      const response = await request("launch", { releaseUid: site.release_uid }, signal);
      const launch = await response.json();
      if (typeof launch?.launchId !== "string" || !launch.launchId) throw new Error("Invalid launch");
      launchId = launch.launchId;
      signal.throwIfAborted();
      if (!URL.canParse(launch.launchUrl)) throw new StaticSitePlatformRequestError("invalid_request");
      const url = new URL(launch.launchUrl);
      if (!["https:", "http:"].includes(url.protocol) || url.origin !== site.origin || url.username || url.password) {
        throw new StaticSitePlatformRequestError("invalid_request");
      }
      const child = iframe.contentWindow;
      const frameIndex = child ? Array.from(window.frames).indexOf(child) : -1;
      if (!iframe.isConnected || frameIndex < 0) throw new Error("Frame unavailable");
      await request("attach", { launchId, frameIndex }, signal);
      signal.throwIfAborted();
      if (!iframe.isConnected || iframe.contentWindow !== child) throw new Error("Frame changed");
      iframe.src = url.href;
      navigated = true;
      setState("attached");
    }
    void open().catch((error: unknown) => {
      release();
      if (controller.signal.aborted) return;
      const code = error instanceof StaticSitePlatformRequestError ? error.code : undefined;
      if (code === "access_denied") setState("denied");
      else if (code && code !== "temporarily_unavailable") setState("unavailable");
      else setState("failed");
    });
    window.addEventListener("pagehide", stop);
    return () => { window.removeEventListener("pagehide", stop); stop(); };
  }, [host, site.release_uid, site.revision_uid, site.origin, attempt]);
  return <>
    {state !== "attached" && <LaunchFeedback state={state} retry={() => {
      setState("opening");
      setAttempt(value => value + 1);
    }} />}
    <iframe hidden={state !== "attached"} ref={frame} title={title}
      sandbox={sandbox} referrerPolicy="no-referrer" />
  </>;
}

export function ConnectorSiteModal({ site, host, title, context, returnFocusId, onClose }: {
  site: ConnectorSite; host: StaticSiteIframeClient | null; title: string; context: SiteContext;
  returnFocusId: string; onClose: () => void;
}) {
  const local = import.meta.env.DEV && window.parent === window;
  const url = new URL(site.origin);
  const loopback = ["127.0.0.1", "localhost"].includes(url.hostname) &&
    ["127.0.0.1", "localhost"].includes(window.location.hostname);
  const valid = site.origin !== window.location.origin &&
    (local ? loopback : (url.protocol === "https:" || loopback));
  useEffect(() => {
    if (!valid) return;
    function shareDocsOrigin(event: MessageEvent) {
      if (event.origin !== site.origin || event.data !== "erp.requestDocumentationOrigin") return;
      const child = Array.from(window.frames).find(frame => frame === event.source);
      child?.postMessage("erp.documentationOrigin", site.origin);
    }
    window.addEventListener("message", shareDocsOrigin);
    return () => window.removeEventListener("message", shareDocsOrigin);
  }, [site.origin, valid]);
  return <ConnectorWindow title={title} returnFocusId={returnFocusId} onClose={onClose}>
    {valid && local
      ? <StaticSiteIframe {...context} src={site.origin} allowedOrigin={site.origin} title={title}
          sandbox={sandbox} />
      : valid && host
        ? <HostedSite site={site} host={host} title={title} />
        : <LaunchFeedback state="unavailable" />}
  </ConnectorWindow>;
}
