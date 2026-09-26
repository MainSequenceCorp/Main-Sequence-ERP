---
title: Google Contacts
description: Review saved Google Contacts and choose which people to add or link in CRM.
audience: end-user
pageType: feature
---

# Google Contacts

## Open this page

Select **Google Workspace → Google Contacts**. The section appears when your CRM has Google Workspace enabled and you have import access.

## What you can do

Connect your Google account with read access to saved Contacts, preview up to 50 people at a time, and decide what to do with each one. A preview does not create CRM records.

## Common tasks

Select **Connect Google Contacts** if the source is not yet authorized. Google authorization opens in a new tab; use the fallback link if needed. Approve access and return to CRM. Select **Preview selected source**. Each result starts at **Skip**. Choose **Create contact** or **Link existing Contact** when appropriate, then select **Apply choice** for that person. Check the proposed match before linking.

## Understand what you see

An existing source link means the Google person is already connected to a CRM Contact. A possible CRM match is a suggestion based on the email address; it does not confirm that the people are the same. Imported Contacts are shared according to CRM access rules. Disconnecting Google later does not remove them.

## If something goes wrong

If **Connect** reports that the integration is not configured, ask your CRM operator to follow [Set up Google access](../set-up-google-access.md). If the preparation tab closes and CRM reports that its API did not respond, the local Main Sequence sign-in or API connection needs attention; Google authorization has not started. After Google approval, return to the CRM tab. CRM checks the pending connection while that tab is visible, slowing its retries if the API becomes unavailable. Refreshing the same browser tab resumes that check for up to ten minutes; it does not ask for Google consent again. If CRM cannot confirm the final connection, refresh the page to check whether it was saved before trying again. If authorization expires or fails, start it again. If a preview expires, load it again before applying a choice. Edit an already linked Contact in the normal CRM Contact editor.
