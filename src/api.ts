import { createHttpResourceAdapter, defineResourceApplication, type ResourceApplicationDefinition, type ResourceListRequest, type ResourceListResult } from "@dev-mainsequence/command-center-sdk/resource";
import type { StaticSiteIframeClient } from "@dev-mainsequence/command-center-sdk/embed";

export const API_ROOT = "/api/crm/v1";
export const EXTENSIONS_API_ROOT = "/extensions";

export class CrmApiError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string) {
    super(message);
    this.name = "CrmApiError";
  }
}

export interface CrmRequest {
  method?: "GET" | "POST" | "PATCH" | "PUT";
  path: string;
  query?: Readonly<Record<string, unknown>>;
  body?: unknown;
  signal?: AbortSignal;
  idempotencyKey?: string;
}

export class CrmApi {
  private readonly pendingIntentKeys = new Map<string, string>();
  private constructor(private readonly fetchCrm: (path: string, init: RequestInit) => Promise<Response>, private readonly onUnauthorized?: () => void) {}

  static delegated(iframe: StaticSiteIframeClient, releaseUid: string): CrmApi {
    return new CrmApi((path, init) => iframe.fetchFastApi({ resourceReleaseUid: releaseUid, path }, init));
  }

  static localDevelopment(onUnauthorized?: () => void): CrmApi {
    if (!import.meta.env.DEV || window.parent !== window) throw new Error("The direct CRM transport is only available in top-level Vite development.");
    return new CrmApi((path, init) => fetch(path, { ...init, credentials: "same-origin", redirect: "error" }), onUnauthorized);
  }

  async request<T>(request: CrmRequest): Promise<T> {
    const url = new URL(request.path, "https://crm.invalid");
    if (!url.pathname.startsWith(`${API_ROOT}/`) && !url.pathname.startsWith(`${EXTENSIONS_API_ROOT}/`)) {
      throw new Error("CRM API path is outside the configured API roots.");
    }
    for (const [key, value] of Object.entries(request.query ?? {})) {
      if (value === undefined || value === null || value === "") continue;
      url.searchParams.set(key, typeof value === "object" ? JSON.stringify(value) : String(value));
    }
    const body = request.body instanceof FormData ? request.body : request.body === undefined ? undefined : JSON.stringify(request.body);
    const mutation = !!request.method && request.method !== "GET";
    const intent = mutation ? `${request.method}:${url.pathname}${url.search}:${body instanceof FormData ? [...body.entries()].map(([key, value]) => `${key}:${value instanceof File ? `${value.name}:${value.size}:${value.lastModified}` : value}`).join("|") : body ?? ""}` : "";
    if (mutation && !this.pendingIntentKeys.has(intent)) {
      if (this.pendingIntentKeys.size >= 100) this.pendingIntentKeys.delete(this.pendingIntentKeys.keys().next().value!);
      this.pendingIntentKeys.set(intent, request.idempotencyKey ?? crypto.randomUUID());
    }
    const headers: Record<string, string> = {};
    if (body && !(body instanceof FormData)) headers["Content-Type"] = "application/json";
    if (mutation) headers["Idempotency-Key"] = request.idempotencyKey ?? this.pendingIntentKeys.get(intent)!;
    const response = await this.fetchCrm(`${url.pathname}${url.search}`, { method: request.method ?? "GET", body, headers, signal: request.signal });
    const contentType = response.headers.get("content-type") ?? "";
    if (!response.ok) {
      let message = `CRM request failed (${response.status}).`;
      let code: string | undefined;
      if (contentType.includes("json")) {
        const payload = await response.json().catch(() => null) as Record<string, unknown> | null;
        const error = payload?.error as Record<string, unknown> | undefined;
        if (typeof error?.message === "string") message = error.message;
        else if (typeof payload?.detail === "string") message = payload.detail;
        const readiness = (payload?.readiness ?? payload) as Record<string, unknown> | null;
        if (readiness?.status === "not_ready" && Array.isArray(readiness.checks)) {
          const failures = readiness.checks
            .filter((item): item is { id: string; status: string; message: string } => typeof item === "object" && item !== null && typeof item.id === "string" && typeof item.status === "string" && typeof item.message === "string")
            .filter(item => item.status !== "ready")
            .map(item => `${item.id}: ${item.message}`);
          if (failures.length) message = `${message} ${failures.join("; ")}`;
        }
        if (typeof error?.code === "string") code = error.code;
      }
      if (response.status < 500) this.pendingIntentKeys.delete(intent);
      if (response.status === 401) this.onUnauthorized?.();
      throw new CrmApiError(message, response.status, code);
    }
    if (mutation) this.pendingIntentKeys.delete(intent);
    if (response.status === 204) return undefined as T;
    if (!contentType.includes("json")) return response.blob() as Promise<T>;
    return response.json() as Promise<T>;
  }
}

export interface CrmRecord { uid: string; version?: number; archived_at?: string | null; [key: string]: unknown }

export function createResourceDefinition<T extends CrmRecord>(
  api: CrmApi,
  resource: string,
  label: string,
  columns: ResourceApplicationDefinition<T, string>["columns"],
  itemLabel = label.endsWith("s") ? label.slice(0, -1) : label,
): ResourceApplicationDefinition<T, string> {
  const base = `${API_ROOT}/${resource}/`;
  const adapter = createHttpResourceAdapter<T, string, ResourceListResult<T>>({
    client: { request: <R,>(request: { method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"; path: string; query?: Readonly<Record<string, unknown>>; body?: unknown; signal?: AbortSignal }) => {
      const query = request.path.endsWith("/discovery/") && request.query
        ? { ...(request.query.search ? { search: request.query.search } : {}), filters: Object.fromEntries(Object.entries(request.query).filter(([key]) => key !== "search")) }
        : request.query;
      return api.request<R>({ ...request, query, method: request.method === "DELETE" ? "POST" : request.method });
    } },
    endpoints: { list: base, discovery: `${base}discovery/`, detail: uid => `${base}${encodeURIComponent(uid)}/` },
    serializeListQuery: (request: ResourceListRequest) => ({
      page_index: request.pageIndex,
      page_size: request.pageSize,
      ...(request.search ? { search: request.search.trim() } : {}),
      ...(request.sort?.length ? { ordering: `${request.sort[0].direction === "descending" ? "-" : ""}${request.sort[0].key}` } : {}),
      ...(request.filters && Object.keys(request.filters).length ? { filters: request.filters } : {}),
    }),
    normalizeList: response => {
      if (!response || !Array.isArray(response.items) || !response.pageInfo || !Number.isInteger(response.pageInfo.totalItems)) {
        throw new Error("The CRM returned an invalid collection response.");
      }
      return response;
    },
  });
  return defineResourceApplication({ id: resource, label, itemLabel, getId: item => item.uid, adapter, columns,
    activation: { resolve: item => ({ resource, uid: item.uid }) },
  });
}
