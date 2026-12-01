import {
  GATEWAY_INTERACTION_HEADER,
  GatewayStoppedError,
  parseGatewaySources,
  parseGatewayStop,
  type GatewayInteraction,
  type GatewaySources,
} from "@model-auth/core";

export interface AggregateModel {
  readonly id: string;
  readonly [field: string]: unknown;
}

/** An OpenAI-compatible gateway keeps ownership of source selection and billing. */
export function createAggregateApi(endpoint: string, apiKey: string, fetchImpl: typeof fetch = fetch) {
  const url = new URL(endpoint);
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) {
    throw new Error("An HTTPS gateway endpoint is required.");
  }
  const key = apiKey.trim();
  if (!key) throw new Error("A gateway API key is required.");
  const base = url.href.replace(/\/+$/, "");
  const apiBase = base.endsWith("/v1") ? base : base + "/v1";
  const authorization = "Bearer " + key;

  async function throwIfStopped(response: Response): Promise<void> {
    const stop = parseGatewayStop(response.status, response.headers, await response.clone().json().catch(() => null));
    if (stop) throw new GatewayStoppedError(stop);
  }

  return {
    async listModels(signal?: AbortSignal): Promise<AggregateModel[]> {
      const response = await fetchImpl(apiBase + "/models", { headers: { authorization }, redirect: "error", signal: signal ?? null });
      if (!response.ok) await throwIfStopped(response);
      if (!response.ok) throw new Error(`Gateway model catalog returned HTTP ${response.status}.`);
      const catalog: unknown = await response.json();
      if (!catalog || typeof catalog !== "object" || !("data" in catalog) || !Array.isArray(catalog.data)) {
        throw new Error("Invalid gateway model catalog.");
      }
      const models = new Map<string, AggregateModel>();
      for (const row of catalog.data) {
        if (!row || typeof row !== "object" || typeof row.id !== "string" || !row.id.trim()) {
          throw new Error("Invalid gateway model ID.");
        }
        if (!models.has(row.id)) models.set(row.id, row);
      }
      return [...models.values()];
    },
    /** Resolves null when the gateway publishes no source document. */
    async listSources(signal?: AbortSignal): Promise<GatewaySources | null> {
      const response = await fetchImpl(apiBase + "/sources", { headers: { authorization }, redirect: "error", signal: signal ?? null });
      if (response.status === 404) return null;
      if (!response.ok) await throwIfStopped(response);
      if (!response.ok) throw new Error(`Gateway source document returned HTTP ${response.status}.`);
      return parseGatewaySources(await response.json());
    },
    createResponse(body: { model: string; [field: string]: unknown }, options: { signal?: AbortSignal; sessionId?: string; interaction?: GatewayInteraction } = {}): Promise<Response> {
      const headers = new Headers({ authorization, "content-type": "application/json" });
      if (options.sessionId) headers.set("session-id", options.sessionId);
      if (options.interaction) headers.set(GATEWAY_INTERACTION_HEADER, options.interaction);
      return fetchImpl(apiBase + "/responses", { method: "POST", headers, body: JSON.stringify(body), redirect: "error", signal: options.signal ?? null });
    },
  };
}
