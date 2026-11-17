---
title: Set up Google access
description: Create a Google Cloud OAuth app and configure the CRM extension so users can connect accounts.
audience: end-user
pageType: task
slug: /google-workspace/set-up-google-access/
---

# Set up Google access

## Before you start

You need access to a Google Cloud project and to the CRM API deployment settings. If your users belong to a Google Workspace organization, an administrator may need to approve the OAuth app in Workspace API controls. Each CRM user later chooses their own Google account; you do not enter a user's password into CRM. The CRM uses an OAuth **Web application** client, not a Marketplace listing or Workspace add-on.

Know the public CRM **API** hostname before creating the OAuth client. The backend callback must be registered exactly as `https://YOUR_CRM_API_HOST/extensions/google/oauth/callback/`, including the trailing slash. Use a separate localhost Web client and registered localhost callback for local testing.

## Steps

1. In [Google Cloud Console](https://console.cloud.google.com/), create or select the project that will own the CRM integration. For an Internal app, select a project under the intended Workspace organization.
2. Open **APIs & Services → Library** and enable **People API**, **Gmail API**, and **Google Calendar API**. These let CRM preview saved Contacts, selected Gmail message headers, and selected Calendar events.
3. Open **Google Auth Platform → Branding** and enter the app name, support email, and developer contact email. Under **Audience**, choose **Internal** only for users in that project's Workspace organization; choose **External** for personal Gmail accounts or users outside it. For an External app in **Testing**, add each test account under **Audience → Test users**.
4. Open **Google Auth Platform → Data Access** and add `openid`, `email`, `https://www.googleapis.com/auth/contacts.readonly`, `https://www.googleapis.com/auth/gmail.readonly`, `https://www.googleapis.com/auth/calendar.events.readonly`, and `https://www.googleapis.com/auth/calendar.calendarlist.readonly`. Gmail read-only is a restricted scope. The CRM requests all four read scopes in one **Connect Google Workspace** flow; adding a scope here does not grant it to CRM.
5. Open **Google Auth Platform → Clients → Create Client**, choose **Web application**, and register the exact backend callback URI above under **Authorized redirect URIs**. Save the client ID and client secret securely. This design does not require an Authorized JavaScript origin.
6. In the CRM API environment, set `GOOGLE_OAUTH_REDIRECT_URI` to the registered callback URI. Set `extensions.google_workspace.active: true` in the API repository's `config/crm.yaml` (already enabled in this repository). Create the three required Main Sequence Secrets described below in the Environment used by the CRM API runtime. The extension can appear in CRM before these Secrets are configured, but **Connect** will not work until all three contain valid values.
7. Apply CRM MetaTable migration `0008` through the repository's Main Sequence migration provider before starting the API version with this extension. Then open CRM and verify that **Google Workspace** appears for a user with import permission.
8. If your Workspace blocks the app, ask its administrator to review **Google Admin console → Security → Access and data control → API controls → Manage App Access** for this OAuth client ID and grant the approved access level. For an External app, complete Google's publication and verification process before broad production use; Gmail's restricted scope may require an additional security assessment.
9. In CRM, connect a test Google account once and confirm the account card lists Contacts, Gmail, and Calendar as available. Preview one Contact, one Calendar event, and one selected Gmail correspondent. Import only selected items, then disconnect.

### Required Main Sequence Secrets

| Secret name | Value and purpose |
| --- | --- |
| `CRM_GOOGLE_OAUTH_CLIENT_ID` | The Web client ID from Google Cloud Step 5. It identifies the OAuth app. |
| `CRM_GOOGLE_OAUTH_CLIENT_SECRET` | The matching Web client secret from Step 5. The CRM API uses it when exchanging the authorization code for tokens. |
| `CRM_GOOGLE_TOKEN_ENCRYPTION_KEY` | A separate CRM-generated 32-byte random key encoded as URL-safe base64. The API uses it to encrypt stored per-user Google grants; it does not come from Google Cloud. Keep the same key while grants exist or they become unreadable. |

Store each value in its own Main Sequence **Secret** accessible to the API runtime. Placeholder values do not complete setup. Keep the values out of Git, `.env`, the frontend, and ordinary CRM records. The API repository's `docs/crm/google_workspace_module/setup.md` gives the operator procedure for replacing placeholder Secret records.

## Expected result

Users can connect their own Google accounts without changing CRM sign-in. The CRM shows the connected account and granted source features without showing Google tokens. Imports require an explicit per-item decision. Imported Contacts and Interactions remain CRM records after Google access is disconnected.

## If something goes wrong

- `redirect_uri_mismatch` means the API callback in Google Cloud differs from `GOOGLE_OAUTH_REDIRECT_URI` in scheme, host, path, or trailing slash.
- An External app in Testing accepts only listed test users; its grants for these scopes may expire after seven days. Publish and complete the applicable Google review for broader use.
- If Google consent succeeds but CRM says the connection is unavailable, check the extension flag, all three Secrets, migration `0008`, and the user's `crm.transfer.import` permission. The Google completion tab is separate; return to the original CRM window.
- If Calendar list permission was declined, enter `primary` or a known calendar ID. Calendar event preview still requires Calendar event permission.
- If Gmail is blocked, check the app audience, Workspace Admin API controls, and Google's restricted-scope review requirements.

See Google's [project setup](https://developers.google.com/workspace/guides/create-project), [API enablement](https://developers.google.com/workspace/guides/enable-apis), [consent configuration](https://developers.google.com/workspace/guides/configure-oauth-consent), and [OAuth client setup](https://developers.google.com/workspace/guides/create-credentials) for the current Console screens.
