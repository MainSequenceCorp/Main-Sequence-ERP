// Explicit browser fixture only; never imported by the production application.
import { createStaticSiteIframeHost, type StaticSiteIframeContextInput } from "@dev-mainsequence/command-center-sdk/embed";

const childOrigin = new URLSearchParams(window.location.search).get("childOrigin")!;
const frame = document.createElement("iframe");
frame.title = "CRM language fixture";
frame.style.cssText = "display:block;width:100%;height:100vh;border:0";
document.body.style.margin = "0";
document.body.append(frame);
let context: StaticSiteIframeContextInput = {
  themeId: "quartz-light", themeMode: "light", locale: "de",
  userUid: "11111111-1111-4111-8111-111111111111",
};
const counts = { ready: 0, credentials: 0, loads: 0 };
const host = createStaticSiteIframeHost({
  targetOrigin: childOrigin,
  targetWindow: frame.contentWindow!,
  context,
  onReady: () => { counts.ready += 1; },
  resolveFastApiCredential: async request => {
    counts.credentials += 1;
    return {
      resourceReleaseUid: request.resourceReleaseUid,
      rpcUrl: window.location.origin,
      token: "isolated-language-fixture-token",
      expiresAt: new Date(Date.now() + 600_000).toISOString(),
    };
  },
});
window.addEventListener("message", event => host.handleMessage(event));
frame.addEventListener("load", () => { counts.loads += 1; });
Object.assign(window, {
  localeFixtureCounts: counts,
  changeFixtureLocale(locale: string) { context = { ...context, locale }; host.updateContext(context); },
  changeFixtureTheme(dark: boolean) {
    context = { ...context, themeId: dark ? "main-sequence-space" : "quartz-light", themeMode: dark ? "dark" : "light" };
    host.updateContext(context);
  },
  sendLegacyFixtureContext() {
    const user = { id: context.userUid, uid: context.userUid, user_uid: context.userUid };
    frame.contentWindow!.postMessage({ channel: "mainsequence.crm", version: 1, type: "initialize", payload: { theme: context.themeMode, themeId: context.themeId, user } }, childOrigin);
  },
});
frame.src = childOrigin + "/contacts";
