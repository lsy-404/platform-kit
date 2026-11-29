import { createProviderAdapter, type ProviderAdapter, type ProviderAdapterHost } from "@model-auth/core";

/** Token counts reported by one Anthropic Messages response. */
export interface AnthropicRequestUsage {
  readonly input?: number;
  readonly output?: number;
  readonly cacheRead?: number;
  readonly cacheWrite?: number;
  readonly cacheWrite5m?: number;
  readonly cacheWrite1h?: number;
}

/** Normalize the provider's response usage without treating omitted fields as zero. */
export function normalizeAnthropicRequestUsage(value: unknown): AnthropicRequestUsage | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const source = value as Record<string, unknown>;
  const count = (entry: unknown): number | undefined => typeof entry === "number" && Number.isSafeInteger(entry) && entry >= 0 ? entry : undefined;
  const result: {
    input?: number; output?: number; cacheRead?: number; cacheWrite?: number; cacheWrite5m?: number; cacheWrite1h?: number;
  } = {};
  const input = count(source.input_tokens);
  const output = count(source.output_tokens);
  const cacheRead = count(source.cache_read_input_tokens);
  const cacheWrite = count(source.cache_creation_input_tokens);
  if (input !== undefined) result.input = input;
  if (output !== undefined) result.output = output;
  if (cacheRead !== undefined) result.cacheRead = cacheRead;
  if (cacheWrite !== undefined) result.cacheWrite = cacheWrite;
  const creation = source.cache_creation;
  if (creation && typeof creation === "object" && !Array.isArray(creation)) {
    const details = creation as Record<string, unknown>;
    const short = count(details.ephemeral_5m_input_tokens);
    const long = count(details.ephemeral_1h_input_tokens);
    if (short !== undefined) result.cacheWrite5m = short;
    if (long !== undefined) result.cacheWrite1h = long;
    if (cacheWrite === undefined && short !== undefined && long !== undefined) result.cacheWrite = short + long;
  }
  return Object.keys(result).length ? result : null;
}


const ANTHROPIC_API_ORIGIN = "https://api.anthropic.com";

export function createAnthropicAdapter(host: ProviderAdapterHost): ProviderAdapter {
  return createProviderAdapter({ providerId: "anthropic", displayName: "Claude API", authMethods: ["api-key"], defaultModelId: "", models: [] }, host);
}

export function createAnthropicApiFetch(apiKey: string, fetchImpl: typeof fetch = fetch): typeof fetch {
  const key = apiKey.trim();
  if (!/^sk-ant-api[\w-]+$/.test(key)) throw new Error("A Claude Console API key is required.");
  return async (input, init) => {
    const request = new Request(input, init);
    if (new URL(request.url).origin !== ANTHROPIC_API_ORIGIN) throw new Error("Invalid Claude API destination.");
    const headers = new Headers(request.headers);
    headers.delete("authorization");
    headers.set("x-api-key", key);
    if (!headers.has("anthropic-version")) headers.set("anthropic-version", "2026-10-21");
    return fetchImpl(new Request(request, { headers, redirect: "error" }));
  };
}
