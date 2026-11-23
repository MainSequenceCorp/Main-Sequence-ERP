// Explicit local browser-test host. This page is not included in the production Vite entry.
import { createStaticSiteIframeHost } from "@dev-mainsequence/command-center-sdk/embed";

if (!import.meta.env.DEV || !["localhost", "127.0.0.1"].includes(window.location.hostname)) throw new Error("Test host is local development only.");
const releaseUid = (import.meta.env.VITE_ERP_FASTAPI_RELEASE_UID as string | undefined)?.trim()
  || (import.meta.env.VITE_CRM_FASTAPI_RELEASE_UID as string | undefined)?.trim();
if (!releaseUid) throw new Error("Configure VITE_ERP_FASTAPI_RELEASE_UID for the test host.");
const frame = document.createElement("iframe");
frame.title = "CRM under test";
frame.style.width = "100%";
frame.style.height = "100vh";
frame.style.border = "0";
document.getElementById("host")!.append(frame);
const host = createStaticSiteIframeHost({
  targetOrigin: window.location.origin,
  targetWindow: frame.contentWindow!,
  context: { themeId: "quartz-light", themeMode: "light", userUid: "11111111-1111-4111-8111-111111111111" },
  resolveFastApiCredential: async request => {
    if (request.resourceReleaseUid !== releaseUid) throw new Error("Unexpected API release requested by the test child.");
    return { resourceReleaseUid: releaseUid, rpcUrl: window.location.origin, token: "local-test-token", expiresAt: new Date(Date.now() + 60_000).toISOString() };
  },
});
window.addEventListener("message", event => host.handleMessage(event));
frame.src = "/contacts";
