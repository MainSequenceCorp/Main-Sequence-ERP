/** Tau's local A2A v1 Message wire format. */
export function localTauMessage(contextId: string, text: string, messageId: string) {
  return { message: { messageId, contextId, role: "ROLE_REQUESTER", parts: [{ text }] } };
}

export function localTauResponseText(payload: unknown): string {
  if (!payload || typeof payload !== "object" || !("message" in payload)) throw new Error("Tau returned no message.");
  const message = payload.message;
  if (!message || typeof message !== "object" || !("parts" in message) || !Array.isArray(message.parts)) throw new Error("Tau returned an invalid message.");
  const text = message.parts.flatMap(part => part && typeof part === "object" && "text" in part && typeof part.text === "string" ? [part.text] : []).join("\n");
  if (!text) throw new Error("Tau returned an empty reply.");
  return text;
}
