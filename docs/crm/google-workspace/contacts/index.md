---
title: Google Contacts
description: Review saved Google Contacts and choose which people to add or link in CRM.
audience: end-user
pageType: feature
slug: /google-workspace/contacts/
---

# Google Contacts

## Open this page

Select **Google Workspace → Google Contacts**. The section appears when your CRM has Google Workspace enabled and you have import access.

## What you can do

Connect your Google account once for Contacts, Gmail, and Calendar read access, preview up to 50 saved people at a time, and decide what to do with each one. A preview does not create CRM records.

## Common tasks

Select **Connect Google Workspace** if you have not connected an account. Google requests Contacts, Gmail, and Calendar read permissions together in a new tab; use the fallback link if needed. Approve the permissions you want and return to CRM. If Contacts permission is missing, select **Complete Google permissions** to request it again. Select **Preview selected source**. Review a person in the prefilled Contact form before saving, or select a proposed CRM match and choose **Link selected Contact**. Check the proposed match before linking.

## Understand what you see

An existing source link means the Google person is already connected to a CRM Contact. A possible CRM match is a suggestion based on the email address; it does not confirm that the people are the same. Imported Contacts are shared according to CRM access rules. Disconnecting Google later does not remove them.

## If something goes wrong

If **Connect** reports that the integration is not configured, ask your CRM operator to follow [Set up Google access](../set-up-google-access.md). If the preparation tab closes and CRM reports that its API did not respond, the local Main Sequence sign-in or API connection needs attention; Google authorization has not started. After Google approval, return to the CRM tab. CRM checks the pending connection while that tab is visible, slowing its retries if the API becomes unavailable. Refreshing the same browser tab resumes that check for up to ten minutes; it does not ask for Google consent again. If CRM cannot confirm the final connection, refresh the page to check whether it was saved before trying again. If authorization expires or fails, start it again. If a preview expires, load it again before applying a choice. Edit an already linked Contact in the normal CRM Contact editor.
