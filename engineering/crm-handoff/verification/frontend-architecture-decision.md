# CRM frontend architecture decision

- **Application purpose:** CRM tracking and data-transfer workflows embedded in Command Center.
- **Production embedding / local policy:** Production uses `createStaticSiteIframeClient` and the SDK delegated FastAPI transport. The direct Vite transport is an explicit top-level development-only path.
- **Navigation:** One Command Center navigation panel with Contacts, Companies, Deals, Tasks, Activity, and capability-authorized transfer/settings destinations. Record subdivisions use `ResourceDetailShell` tabs.
- **Startup and reconnect:** The viewport `ApplicationStatusScreen` is shown until host context/theme, delegated transport, and the single `/api/crm/v1/bootstrap/` request succeed. Bootstrap includes readiness. Session changes abort and clear the existing application session before restarting the gate.
- **Theme:** SDK theme styles are imported once. Host presets are applied through `resolveCommandCenterThemeById`; the dark Main Sequence preset is the local and unknown-dark fallback, with the SDK's Main Sequence light preset for unknown light hosts.
- **Pages and resources:** `ApplicationPage`, `ApplicationPageStack`, and `ApplicationCard` own page rhythm and standard surfaces. `ResourceListPage`, `ResourceDetailShell`, `ResourcePicker`, and typed HTTP resource adapters own collections, details, pickers, pagination, discovery, and bulk-action lifecycle.
- **Specialized domains:** The deal board remains CRM-owned geometry inside SDK page/cards and uses the SDK viewport hook. Transfer details use `ResourceDetailShell` plus the SDK summary/card primitives.
- **Rejected alternatives:** No independent top bar, sidebar, token/auth client, generic static table, hard-coded visual palette, or standalone production shell.
