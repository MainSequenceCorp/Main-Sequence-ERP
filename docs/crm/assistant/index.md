---
title: Assistant
description: Ask the CRM assistant about your work in a compact rail or a full conversation page.
audience: end-user
pageType: feature
slug: /assistant/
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
a wide screen the rail sits beside the CRM; on a narrower screen it floats over the page. Answers
stream in with formatting, tables, and code, and you can open the assistant's reasoning and the
tools it used. The assistant looks and works the same with the local Tau process in development
and with the deployed Agent.

## Common tasks

- In the rail, choose **Expand** for the full conversation and **Minimize** to return to the CRM page you were viewing.
- Press **Enter** to send and **Shift+Enter** for a new line. While the assistant is working, **Enter** adds your message to a queue that sends when it finishes; **Stop** ends the answer.
- In the full page, choose **New session** or select a conversation in the explorer. **Search conversations** finds one by its title.
- Choose a model in the picker under the message box. With local Tau, a new conversation's first message uses the model Tau was started with; your choice applies from the next message.
- With a deployed Agent, **Model providers** manages model access.

## Understand what you see

The status badge on the full page tells you whether the assistant is idle, queued, working,
complete, or in error. Until local Tau can reload conversations, a page reload starts a new local
conversation, and the assistant says so.
The assistant can make mistakes. Check important answers against CRM records and other reliable
sources before taking action. Opening or chatting with the assistant does not itself update CRM
records.

## If something goes wrong

If Assistant is absent, refresh CRM after the local Tau runtime starts, or ask your operator to
check the deployed Agent runtime. In local development the CRM API and Tau must share the same
signed-in session. If a deployed assistant cannot reach the platform or Agent runtime, ask your
operator to check the host's platform-request permission and the runtime's allowed browser origins.
Ordinary CRM pages remain usable while chat is unavailable.
