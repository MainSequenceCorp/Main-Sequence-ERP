/** Only the API's public error/readiness fields, never a raw response or traceback. */
export function crmErrorDetail(payload: unknown, status: number, fallback = `CRM request failed (${status}).`): { message: string; code?: string } {
  const object = (value: unknown): Record<string, unknown> | null => typeof value === "object" && value !== null ? value as Record<string, unknown> : null;
  const body = object(payload);
  const error = object(body?.error);
  let message = typeof error?.message === "string" ? error.message : typeof body?.detail === "string" ? body.detail : fallback;
  const readiness = object(body?.readiness ?? body);
  if (readiness?.status === "not_ready" && Array.isArray(readiness.checks)) {
    const failures = readiness.checks.flatMap(value => {
      const check = object(value);
      return check && check.status !== "ready" && typeof check.id === "string" && typeof check.status === "string" && typeof check.message === "string"
        ? [`${check.id}: ${check.message}`] : [];
    });
    if (failures.length) message += ` ${failures.join("; ")}`;
  }
  return { message, ...(typeof error?.code === "string" ? { code: error.code } : {}) };
}
