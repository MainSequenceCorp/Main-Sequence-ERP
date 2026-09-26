---
title: Assistant
description: Ask the CRM assistant about your work in a compact rail or a full conversation page.
audience: end-user
pageType: feature
---

# Assistant

## Open this page

Choose **Assistant** in the CRM navigation to open the full conversation page. On another CRM page,
choose the floating **Assistant** button to open the right rail without leaving your work.

The Assistant section and floating shortcut appear when CRM bootstrap finds a usable assistant
runtime. In local development this can be the local Tau process. In a deployment it is the
branch's Main Sequence Agent. If neither is available, the Assistant entry is hidden and the
rest of CRM stays usable. Your existing Main Sequence sign-in is used; CRM does not ask for a
separate assistant token.

## What you can do

Ask questions and continue a conversation. The rail and full page use the same conversation. On
a wide screen the rail sits beside the CRM; on a narrower screen it floats over the page. A
deployed Agent also provides recent sessions and model provider settings. Local Tau offers a
**New conversation** action and keeps that conversation in the local runtime.

## Common tasks

- In the rail, choose **Expand** for the full conversation and **Minimize** to return to the CRM page you were viewing.
- In local development, choose **New conversation** to start a fresh Tau conversation.
- With a deployed Agent, choose **New session** or select an existing session in the explorer. Use **Search sessions** to find a conversation, and **Model providers** to manage model access.

## Understand what you see

For a deployed Agent, the status badge tells you whether the assistant is idle, queued, working,
complete, or in error. Local Tau shows a working message while it answers.
The assistant can make mistakes. Check important answers against CRM records and other reliable
sources before taking action. Opening or chatting with the assistant does not itself update CRM
records.

## If something goes wrong

If Assistant is absent, refresh CRM after the local Tau runtime starts, or ask your operator to
check the deployed Agent runtime. In local development the CRM API and Tau must share the same
signed-in session. If a deployed assistant cannot reach the platform or Agent runtime, ask your
operator to check the host's platform-request permission and the runtime's allowed browser origins.
Ordinary CRM pages remain usable while chat is unavailable.
