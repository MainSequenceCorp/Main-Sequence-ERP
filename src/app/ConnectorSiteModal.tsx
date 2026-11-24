import { useEffect, useRef, useState } from "react";
import { ConnectorWindow } from "@dev-mainsequence/erp-connector-base/window";
import type { StaticSiteIframeClient } from "@dev-mainsequence/command-center-sdk/embed";
import { StaticSiteIframe, type StaticSiteIframeProps } from "@dev-mainsequence/command-center-sdk/embed/react";
import type { ConnectorSite } from "./erp-settings-api";

export type SiteContext = Pick<StaticSiteIframeProps, "themeId" | "themeMode" | "userUid" | "locale">;
const sandbox = "allow-forms allow-same-origin allow-scripts allow-popups allow-popups-to-escape-sandbox";

function HostedSite({ host, site, title }: { host: StaticSiteIframeClient; site: ConnectorSite; title: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [state, setState] = useState<"opening" | "attached" | "failed">("opening");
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
      const url = new URL(launch.launchUrl);
      if (!["https:", "http:"].includes(url.protocol) || url.origin !== site.origin || url.username || url.password) {
        throw new Error("Unexpected site origin");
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
    void open().catch(() => {
      release();
      if (!controller.signal.aborted) setState("failed");
    });
    window.addEventListener("pagehide", stop);
    return () => { window.removeEventListener("pagehide", stop); stop(); };
  }, [host, site.release_uid, site.revision_uid, site.origin]);
  return <>
    {state === "failed" && <p role="alert">Could not open this configuration site. Close it and try again.</p>}
    {state === "opening" && <p role="status">Opening configuration…</p>}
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
        : <p role="alert">The approved configuration site is unavailable.</p>}
  </ConnectorWindow>;
}
