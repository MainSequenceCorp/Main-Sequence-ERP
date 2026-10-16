// Command Center allows its credential/ticket resolver 120 seconds. The child
// must leave time for that bounded result to arrive instead of racing it.
export const hostedBridgeReplyTimeoutMs = 125_000;

const unmatchedReplies = new Set([
  "Rejected unmatched static-site FastAPI credential response.",
  "Rejected unmatched static-site FastAPI credential error.",
  "Rejected unmatched static-site FastAPI WebSocket response.",
  "Rejected unmatched static-site FastAPI WebSocket error.",
  "Rejected unmatched static-site platform response.",
  "Rejected unmatched static-site platform error.",
]);

export function isUnmatchedIframeReply(message: string): boolean {
  // The SDK has already rejected the payload and does not invalidate the
  // established session. Never broaden this to permission or malformed errors.
  return unmatchedReplies.has(message);
}
