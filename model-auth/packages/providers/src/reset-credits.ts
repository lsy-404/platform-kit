import type { ProviderUsageCredential, ProviderUsageRequestOptions } from "./usage.js";

export interface CodexResetCredit {
  readonly id: string;
  readonly resetType: string;
  readonly status: string;
  readonly grantedAt: number;
  readonly expiresAt: number | null;
  readonly title: string | null;
  readonly description: string | null;
}

export interface CodexResetCredits {
  readonly availableCount: number;
  readonly credits: readonly CodexResetCredit[];
}

export type CodexResetRedemptionCode = "reset" | "nothing_to_reset" | "no_credit" | "already_redeemed" | "unknown";

export interface CodexResetRedemption {
  readonly code: CodexResetRedemptionCode;
  readonly rawCode: string | null;
  readonly windowsReset: number;
}

export interface CodexResetRedemptionInput {
  readonly creditId: string;
  readonly requestId: string;
}

const CODEX_ORIGIN = "https://chatgpt.com/backend-api/wham";
const RESET_TIMEOUT_MS = 12_000;
const CODEX_RESET_CODES: readonly CodexResetRedemptionCode[] = ["reset", "nothing_to_reset", "no_credit", "already_redeemed"];
export async function queryCodexResetCredits(
  credential: ProviderUsageCredential,
  options: ProviderUsageRequestOptions = {},
): Promise<CodexResetCredits> {
  const payload = await requestJson(options.fetchImpl ?? fetch, `${CODEX_ORIGIN}/rate-limit-reset-credits`, {
    method: "GET",
    headers: codexHeaders(credential),
    redirect: "manual",
  }, options.signal);
  return parseCodexResetCredits(payload);
}

export async function redeemCodexResetCredit(
  credential: ProviderUsageCredential,
  input: CodexResetRedemptionInput,
  options: ProviderUsageRequestOptions = {},
): Promise<CodexResetRedemption> {
  const creditId = required(input.creditId, "Codex reset credit id");
  const requestId = required(input.requestId, "Codex reset request id");
  const payload = await requestJson(options.fetchImpl ?? fetch, `${CODEX_ORIGIN}/rate-limit-reset-credits/consume`, {
    method: "POST",
    headers: { ...codexHeaders(credential), "content-type": "application/json" },
    redirect: "manual",
    body: JSON.stringify({ redeem_request_id: requestId, credit_id: creditId }),
  }, options.signal);
  return parseCodexResetRedemption(payload);
}

export function parseCodexResetCredits(value: unknown): CodexResetCredits {
  const root = record(value);
  const availableCount = integer(root.available_count);
  if (availableCount === null || !Array.isArray(root.credits)) throw new Error("Codex reset credits response is invalid.");
  return {
    availableCount,
    credits: root.credits.map((value) => {
      const item = record(value);
      const id = nonEmptyString(item.id);
      const resetType = nonEmptyString(item.reset_type);
      const status = nonEmptyString(item.status);
      const grantedAt = timestamp(item.granted_at);
      const expiresAt = item.expires_at === null || item.expires_at === undefined ? null : timestamp(item.expires_at);
      if (!id || !resetType || !status || grantedAt === null || (item.expires_at != null && expiresAt === null)) {
        throw new Error("Codex reset credit entry is invalid.");
      }
      return {
        id,
        resetType,
        status,
        grantedAt,
        expiresAt,
        title: nonEmptyString(item.title),
        description: nonEmptyString(item.description),
      };
    }),
  };
}

function parseCodexResetRedemption(value: unknown): CodexResetRedemption {
  const root = record(value);
  const rawCode = nonEmptyString(root.code);
  const code = rawCode && CODEX_RESET_CODES.includes(rawCode as CodexResetRedemptionCode)
    ? rawCode as CodexResetRedemptionCode
    : "unknown";
  const windowsReset = root.windows_reset === undefined ? 0 : integer(root.windows_reset);
  if (windowsReset === null) throw new Error("Codex reset redemption response is invalid.");
  return { code, rawCode, windowsReset };
}

async function requestJson(fetchImpl: typeof fetch, url: string, init: RequestInit, signal?: AbortSignal): Promise<unknown> {
  const timeout = AbortSignal.timeout(RESET_TIMEOUT_MS);
  const requestSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;
  let response: Response;
  try {
    response = await fetchImpl(url, { ...init, redirect: "manual", signal: requestSignal });
  } catch (error) {
    if (signal?.aborted) throw new Error("Reset credit request was cancelled.");
    throw new Error(error instanceof Error && error.name === "TimeoutError" ? "Reset credit request timed out." : "Reset credit request failed.");
  }
  if (!response.ok || response.redirected) throw new Error(`Reset credit request failed (${response.status}).`);
  try { return await response.json(); } catch { throw new Error("Reset credit response is invalid JSON."); }
}

function codexHeaders(credential: ProviderUsageCredential): Record<string, string> {
  if (typeof credential?.access !== "string" || !credential.access.trim()) throw new Error("OpenAI OAuth access token is required.");
  const headers: Record<string, string> = { accept: "application/json", authorization: `Bearer ${credential.access}` };
  if (typeof credential.accountId === "string" && credential.accountId.trim()) headers["ChatGPT-Account-ID"] = credential.accountId.trim();
  return headers;
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function nonEmptyString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function integer(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : null;
}

function timestamp(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function required(value: string, label: string): string {
  const result = value.trim();
  if (!result) throw new Error(`${label} is required.`);
  return result;
}
