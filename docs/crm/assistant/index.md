---
title: Assistant
description: Ask the ERP assistant about your work in a compact rail or a full conversation page.
audience: end-user
pageType: feature
slug: /assistant/
---

# Assistant

## Open this page

Choose the floating **Assistant** button in the ERP to open the right rail
beside your current work. Choose **Expand** in the rail or open the
`/assistant` application route for the full conversation page.

The launcher appears when ERP bootstrap finds a usable assistant runtime.
Local development can use the local Tau process. A deployment uses the site's
configured Main Sequence Agent and your existing Main Sequence sign-in.

## What you can do

Ask the assistant to find a person or business entity in Business Directory, look
up a Catalog item, or convert quantities between units. Directory and Catalog
lookups are available with CRM disabled if you have access to those modules.

With the ERP tool catalogue enabled, the assistant can also prepare quotations
and invoice drafts, follow purchase receipts and stock movements, track project
tasks and production orders, and run saved reports. It uses the modules and
permissions available in your current Environment. Ask which tools you can use
for a specific task.

Use the owning ERP screen to confirm financial posting, bank reconciliation,
public publication, Directory or Catalog archival, and module activation.

The rail and full page share one conversation. On a wide screen the rail sits
beside the ERP. On a narrower screen it floats over the page. You can inspect
the tools the assistant used to answer.

## Common tasks

- In the rail, choose **Expand** for the full conversation and **Minimize** to return to the ERP page you were viewing.
- Press **Enter** to send and **Shift+Enter** for a new line. While the assistant is working, **Enter** adds your message to a queue that sends when it finishes; **Stop** ends the answer.
- In the full page, choose **New session** or select a conversation in the explorer. **Search conversations** finds one by its title.
- Choose a model in the picker under the message box. With local Tau, a new conversation's first message uses the model Tau was started with; your choice applies from the next message.
- With a deployed Agent, **Model providers** manages model access.

## Understand what you see

The status badge on the full page tells you whether the assistant is idle, queued, working,
complete, or in error. Until local Tau can reload conversations, a page reload starts a new local
conversation, and the assistant says so.
The assistant can make mistakes. Check important answers against ERP records and other reliable
sources before taking action. Opening or chatting with the assistant does not itself update records.

## If something goes wrong

If Assistant is absent, refresh the ERP after the local Tau runtime starts, or ask your operator to
check the deployed Agent runtime. In local development the ERP API and Tau must share the same
signed-in session. If a deployed assistant cannot reach the platform or Agent runtime, ask your
operator to check the host's platform-request permission and the runtime's allowed browser origins.
ERP pages remain usable while chat is unavailable.
