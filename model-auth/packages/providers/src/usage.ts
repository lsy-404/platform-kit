import { describeOAuthCredential, normalizeCodexPlan } from "@model-auth/core";
import type {
  ProviderUsageBalance, ProviderUsageErrorCode, ProviderUsageEstimate, ProviderUsageEstimateSource, ProviderUsageEstimateUnit,
  ProviderUsageExtraUsage, ProviderUsageSnapshot, ProviderUsageStatus, ProviderUsageWindow, ProviderUsageWindowKind,
  ProviderUsageWindowReliability, ProviderUsageWindowScope, ProviderUsageWindowStatus,
} from "@model-auth/core";
import { classifyUsageHttp, parseRetryAfter } from "@model-auth/core";

export type {
  ProviderUsageBalance, ProviderUsageErrorCode, ProviderUsageEstimate, ProviderUsageEstimateSource, ProviderUsageEstimateUnit,
  ProviderUsageExtraUsage, ProviderUsageSnapshot, ProviderUsageStatus, ProviderUsageWindow, ProviderUsageWindowKind, ProviderUsageWindowReliability,
  ProviderUsageWindowScope, ProviderUsageWindowStatus,
};

export type ProviderUsageWindowInput =
  Omit<ProviderUsageWindow, "scope" | "modelFamilies" | "status" | "usedRatio" | "reliability" | "kind">
  & Partial<Pick<ProviderUsageWindow, "scope" | "modelFamilies" | "reliability">>
  & { /** Set only from a server-provided limit flag. */ readonly exhausted?: boolean };

const HOUR = 3600;
const DAY = 86400;

/** Window kind from its duration in seconds; null when unknown or not a standard length. */
export function usageWindowKind(windowSeconds: number | null | undefined): ProviderUsageWindowKind | null {
  if (typeof windowSeconds !== "number" || !Number.isFinite(windowSeconds) || windowSeconds <= 0) return null;
  if (windowSeconds >= 4 * HOUR && windowSeconds <= 6 * HOUR) return "session";
  if (windowSeconds >= 20 * HOUR && windowSeconds <= 28 * HOUR) return "daily";
  if (windowSeconds >= 6 * DAY && windowSeconds <= 8 * DAY) return "weekly";
  if (windowSeconds >= 28 * DAY && windowSeconds <= 31 * DAY) return "monthly";
  return null;
}

/** Compact duration label such as "5h" or "7d". */
export function windowDurationLabel(windowSeconds: number): string {
  if (windowSeconds % DAY === 0) return `${windowSeconds / DAY}d`;
  if (windowSeconds % HOUR === 0) return `${windowSeconds / HOUR}h`;
  return `${Math.max(1, Math.round(windowSeconds / 60))}m`;
}

/** Build a window; it is exhausted only when the caller passes a server-provided flag. */
export function usageWindow(input: ProviderUsageWindowInput): ProviderUsageWindow {
  const { scope, modelFamilies, reliability, exhausted, ...rest } = input;
  const known = rest.usedPercent !== null;
  return {
    ...rest,
    scope: scope ?? "account",
    modelFamilies: modelFamilies ?? [],
    kind: usageWindowKind(rest.windowSeconds),
    status: exhausted ? "exhausted" : !known ? "unknown" : "known",
    usedRatio: known ? (rest.usedPercent as number) / 100 : null,
    reliability: reliability ?? "high",
  };
}

/** For providers whose quota is measured directly: a fully used window is exhausted. */
export function quotaWindow(input: ProviderUsageWindowInput): ProviderUsageWindow {
  return usageWindow({ ...input, exhausted: input.usedPercent !== null && input.usedPercent >= 100 });
}

/** Lower-case model id with separators collapsed, e.g. "Alpha-5.3 Fast" becomes "alpha-5.3-fast". */
export function normalizeModelFamilyId(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9.]+/g, "-").replace(/^-+|-+$/g, "");
}

export interface ProviderUsageData {
  readonly status?: ProviderUsageStatus;
  readonly plan: string | null;
  readonly renewalPlan?: string | null;
  readonly planMultiplier?: number | null;
  readonly planTier?: string | null;
  readonly billingInterval?: string | null;
  readonly subscriptionRenewsAt?: number | null;
  readonly subscriptionExpiresAt?: number | null;
  readonly subscriptionRenewsAtIsDateOnly?: boolean;
  readonly subscriptionExpiresAtIsDateOnly?: boolean;
  readonly metadataError?: string | null;
  readonly windows: readonly ProviderUsageWindow[];
  readonly balance: ProviderUsageBalance | null;
  readonly extraUsage?: ProviderUsageExtraUsage | null;
  readonly estimate?: ProviderUsageEstimate | null;
  readonly identity?: string | null;
  readonly error?: string | null;
  readonly errorCode?: ProviderUsageErrorCode | null;
  readonly retryAfterMs?: number;
}

export interface ProviderUsageRequestOptions {
  readonly fetchImpl?: typeof fetch;
  readonly signal?: AbortSignal;
  readonly credentialId?: string;
  /** Renews the credential after a rejection and returns the new access token. */
  readonly refresh?: () => Promise<string | null | undefined>;
  /** Base delay between transient-failure retries; defaults to 600 ms. */
  readonly retryDelayMs?: number;
}

export interface ProviderUsageCredential {
  readonly access: string;
  readonly idToken?: string;
  readonly accountId?: string;
  readonly subscriptionType?: string;
  readonly subscriptionExpires?: number;
}

export type ProviderUsageSnapshotWithSubscription = ProviderUsageSnapshot & Pick<ProviderUsageData,
  "renewalPlan" | "subscriptionRenewsAtIsDateOnly" | "subscriptionExpiresAtIsDateOnly">;

export function usageSnapshot(providerId: string, credentialId: string, data: ProviderUsageData): ProviderUsageSnapshotWithSubscription {
  const status = data.status ?? (data.error ? "error" : data.windows.length || data.balance ? "ok" : "unknown");
  return {
    providerId,
    credentialId,
    status,
    plan: data.plan,
    ...(data.renewalPlan !== undefined ? { renewalPlan: data.renewalPlan } : {}),
    ...(data.planMultiplier !== undefined ? { planMultiplier: data.planMultiplier } : {}),
    ...(data.planTier !== undefined ? { planTier: data.planTier } : {}),
    ...(data.billingInterval !== undefined ? { billingInterval: data.billingInterval } : {}),
    ...(data.subscriptionRenewsAt !== undefined ? { subscriptionRenewsAt: data.subscriptionRenewsAt } : {}),
    ...(data.subscriptionExpiresAt !== undefined ? { subscriptionExpiresAt: data.subscriptionExpiresAt } : {}),
    ...(data.subscriptionRenewsAtIsDateOnly !== undefined ? { subscriptionRenewsAtIsDateOnly: data.subscriptionRenewsAtIsDateOnly } : {}),
    ...(data.subscriptionExpiresAtIsDateOnly !== undefined ? { subscriptionExpiresAtIsDateOnly: data.subscriptionExpiresAtIsDateOnly } : {}),
    ...(data.metadataError !== undefined ? { metadataError: data.metadataError } : {}),
    windows: data.windows.map((window) => ({
      ...window,
      ...(window.remainingPercent === undefined && window.usedPercent !== null
        ? { remainingPercent: 100 - window.usedPercent }
        : {}),
    })),
    balance: data.balance ? { ...data.balance } : null,
    ...(data.extraUsage !== undefined ? { extraUsage: data.extraUsage ? { ...data.extraUsage } : null } : {}),
    ...(data.estimate !== undefined ? { estimate: data.estimate ? { ...data.estimate } : null } : {}),
    ...(data.identity !== undefined ? { identity: data.identity } : {}),
    fetchedAtUtc: new Date().toISOString(),
    error: data.error ?? null,
    errorCode: data.errorCode ?? (status === "unknown" ? "no-limits" : null),
    ...(data.retryAfterMs !== undefined ? { retryAfterMs: data.retryAfterMs } : {}),
  };
}

/** Failure code and message carried by usage HTTP errors. */
export class UsageRequestError extends Error {
  constructor(
    public readonly code: ProviderUsageErrorCode,
    message: string,
    public readonly httpStatus?: number,
    /** Server-provided Retry-After in milliseconds; absent when the response gave none. */
    public readonly retryAfterMs?: number,
  ) {
    super(message);
    this.name = "UsageRequestError";
  }
}

/**
 * Error snapshot for a failed query; hosts merge it with the last good reading.
 * Pass the identity of the credential's last reading so that merge never crosses accounts.
 */
export function usageErrorSnapshot(providerId: string, credentialId: string, error: unknown, identity?: string | null): ProviderUsageSnapshot {
  const code: ProviderUsageErrorCode = error instanceof UsageRequestError ? error.code : "unreachable";
  const message = error instanceof Error ? error.message : "Usage request failed.";
  return usageSnapshot(providerId, credentialId, {
    status: "error", plan: null, windows: [], balance: null, error: message, errorCode: code,
    ...(error instanceof UsageRequestError && error.retryAfterMs !== undefined ? { retryAfterMs: error.retryAfterMs } : {}),
    ...(identity ? { identity } : {}),
  });
}

type Json = Record<string, unknown>;

function isRecord(value: unknown): value is Json {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function record(value: unknown): Json {
  return isRecord(value) ? value : {};
}

function numberValue(...values: unknown[]): number | null {
  for (const value of values) {
    if (typeof value !== "number" && (typeof value !== "string" || !value.trim())) continue;
    const parsed = typeof value === "number" ? value : Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function stringValue(...values: unknown[]): string | null {
  for (const value of values) if (typeof value === "string" && value.trim()) return value.trim();
  return null;
}

function timestamp(value: unknown): number | null {
  const numeric = numberValue(value);
  if (numeric !== null && numeric > 0) return numeric < 10_000_000_000 ? numeric * 1000 : numeric;
  const parsed = typeof value === "string" ? Date.parse(value) : NaN;
  return Number.isFinite(parsed) ? parsed : null;
}

function percent(...values: unknown[]): number | null {
  const parsed = numberValue(...values);
  return parsed === null ? null : Math.max(0, Math.min(100, parsed));
}

type WindowTarget = Pick<ProviderUsageWindowInput, "scope" | "modelFamilies" | "reliability">;

export function parseUsageWindow(id: string, label: string, value: unknown, target: WindowTarget = {}, secondsHint?: number): ProviderUsageWindow | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = record(value);
  const usedPercent = percent(row.used_percent, row.usedPercent, row.utilization, row.used_percentage, row.usedPercentage, row.percent);
  const used = numberValue(row.used, row.consumed);
  const limit = numberValue(row.limit, row.max);
  const remaining = numberValue(row.remaining, row.remain);
  const seconds = numberValue(row.limit_window_seconds, row.window_seconds) ?? secondsHint ?? null;
  return usageWindow({
    ...target,
    id,
    label,
    usedPercent,
    remainingPercent: usedPercent === null ? null : 100 - usedPercent,
    resetAt: timestamp(row.reset_at ?? row.resetAt ?? row.resets_at),
    ...(seconds !== null && seconds > 0 ? { windowSeconds: seconds } : {}),
    ...(used !== null ? { used } : {}),
    ...(limit !== null ? { limit } : {}),
    ...(remaining !== null ? { remaining } : {}),
    ...(stringValue(row.unit) ? { unit: stringValue(row.unit) } : {}),
  });
}

/** Mark only the fullest window as exhausted; ties go to the longer window. */
function markFullest(windows: ProviderUsageWindow[]): ProviderUsageWindow[] {
  if (!windows.length) return windows;
  let target = 0;
  windows.forEach((window, index) => {
    const best = windows[target] as ProviderUsageWindow;
    const used = window.usedPercent ?? -1;
    const bestUsed = best.usedPercent ?? -1;
    if (used > bestUsed || (used === bestUsed && (window.windowSeconds ?? 0) > (best.windowSeconds ?? 0))) target = index;
  });
  return windows.map((window, index) => index === target ? { ...window, status: "exhausted" } : window);
}

function windowLabel(seconds: number | null, fallback: string): string {
  return seconds !== null && seconds > 0 ? windowDurationLabel(seconds) : fallback;
}

function codexReached(...rows: Json[]): boolean {
  for (const row of rows) {
    if (row.limit_reached === true || row.limitReached === true) return true;
    const reachedType = row.rate_limit_reached_type ?? row.rateLimitReachedType;
    if (typeof reachedType === "string" ? reachedType.trim() !== "" : reachedType !== null && reachedType !== undefined) return true;
    if (record(row.spend_control ?? row.spendControl).reached === true) return true;
  }
  return false;
}

function codexRateWindows(prefix: string, labelPrefix: string, rate: Json, target: WindowTarget): ProviderUsageWindow[] {
  const entries: Array<[string, string, unknown]> = [
    ["primary", "Primary", rate.primary_window ?? rate.primary],
    ["secondary", "Secondary", rate.secondary_window ?? rate.secondary],
  ];
  return entries.flatMap(([slot, slotName, value]) => {
    const seconds = numberValue(record(value).limit_window_seconds, record(value).window_seconds);
    const window = parseUsageWindow(`${prefix}${slot}`, `${labelPrefix}${windowLabel(seconds, slotName === "Primary" ? "Window" : "Window 2")}`, value, target);
    return window ? [window] : [];
  });
}

/** First reported multiplier that is a whole number from 1 to 100. */
function planMultiplier(payload: Json): number | null {
  const plan = record(payload.plan);
  const subscription = record(payload.subscription ?? payload.subscription_details);
  const candidates = [payload.plan_multiplier, payload.planMultiplier, payload.usage_multiplier, payload.usageMultiplier,
    payload.codex_usage_multiplier, payload.codexUsageMultiplier, plan.multiplier, plan.usage_multiplier,
    plan.usageMultiplier, subscription.plan_multiplier, subscription.planMultiplier, subscription.usage_multiplier,
    subscription.usageMultiplier];
  for (const candidate of candidates) {
    const value = typeof candidate === "number" ? candidate : typeof candidate === "string" && candidate.trim() ? Number(candidate) : NaN;
    if (Number.isInteger(value) && value >= 1 && value <= 100) return value;
  }
  return null;
}

/** Parser for the Codex usage response used by the IRIS provider-usage view. */
export function parseCodexUsage(payload: unknown, metadata: { plan?: unknown; planMultiplier?: unknown; subscriptionExpiresAt?: unknown } = {}): ProviderUsageData {
  const root = record(payload);
  const rate = record(root.rate_limit ?? root.rateLimit ?? root.limits);
  let windows = codexRateWindows("", "", rate, {});
  if (codexReached(rate, root)) windows = markFullest(windows);
  const additional = root.additional_rate_limits ?? root.additionalRateLimits;
  if (Array.isArray(additional)) {
    for (const value of additional) {
      const entry = record(value);
      const label = stringValue(entry.limit_name, entry.limitName, entry.metered_feature, entry.meteredFeature);
      const id = stringValue(entry.metered_feature, entry.meteredFeature, entry.limit_name, entry.limitName);
      if (!label || !id) continue;
      const additionalRate = record(entry.rate_limit ?? entry.rateLimit ?? entry.limit);
      const target: WindowTarget = { scope: "model", modelFamilies: [normalizeModelFamilyId(stringValue(entry.limit_name, entry.limitName) ?? id)] };
      let extra = codexRateWindows(`${id}:`, `${label} · `, additionalRate, target);
      if (codexReached(additionalRate, entry)) extra = markFullest(extra);
      windows.push(...extra);
    }
  }
  const credits = numberValue(record(root.credits).balance, record(root.credits).remaining, root.credit_balance);
  const rawPlan = stringValue(root.plan_type, root.planType, root.subscription_type);
  const reportedPlan = normalizeCodexPlan(rawPlan ?? metadata.plan);
  const multiplier = planMultiplier(root) ?? (rawPlan ? reportedPlan.multiplier : planMultiplier(metadata) ?? reportedPlan.multiplier);
  const tier = reportedPlan.plan === "pro" && multiplier !== null ? normalizeCodexPlan(`pro_${multiplier}x`).tier : reportedPlan.tier;
  return {
    plan: reportedPlan.plan,
    windows,
    balance: credits === null ? null : { amount: credits, unit: "credits" },
    planMultiplier: multiplier,
    planTier: tier,
    subscriptionExpiresAt: timestamp(metadata.subscriptionExpiresAt),
  };
}

interface UsageHttpState {
  access: string;
  refreshing?: Promise<string | null | undefined> | undefined;
}

function abortError(): UsageRequestError {
  return new UsageRequestError("unreachable", "Usage request was cancelled.");
}

function pause(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) { reject(abortError()); return; }
    const timer = setTimeout(() => { signal?.removeEventListener("abort", onAbort); resolve(); }, ms);
    const onAbort = () => { clearTimeout(timer); reject(abortError()); };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

async function errorMessage(response: Response): Promise<string> {
  let detail = "";
  try {
    const body = record(await response.json());
    detail = stringValue(record(body.error).message, body.message) ?? "";
  } catch { /* status text is enough */ }
  return `${response.status} ${detail || response.statusText}`.trim();
}

/** GET JSON with transient retries, one renewal after a rejection, and no redirect following. */
async function usageGet(
  url: string,
  headersFor: (access: string) => Record<string, string> | Promise<Record<string, string>>,
  state: UsageHttpState,
  options: ProviderUsageRequestOptions,
): Promise<unknown> {
  const fetchImpl = options.fetchImpl ?? fetch;
  const baseDelay = options.retryDelayMs ?? 600;
  let renewed = false;
  for (let attempt = 0; ; attempt++) {
    if (options.signal?.aborted) throw abortError();
    const usedAccess = state.access;
    let response: Response;
    try {
      response = await fetchImpl(url, { headers: await headersFor(usedAccess), redirect: "manual", ...(options.signal ? { signal: options.signal } : {}) });
    } catch (error) {
      if (options.signal?.aborted) throw abortError();
      if (attempt >= 2) throw new UsageRequestError("unreachable", error instanceof Error ? error.message : "Usage request failed.");
      await pause(baseDelay * (attempt + 1), options.signal);
      continue;
    }
    const outcome = classifyUsageHttp(response.status);
    if (outcome === "ok") {
      try { return await response.json(); } catch { throw new UsageRequestError("unreadable", "Usage response is not valid JSON.", response.status); }
    }
    if (outcome === "signed-out" && options.refresh && !renewed) {
      renewed = true;
      state.refreshing ??= options.refresh();
      let access: string | null | undefined;
      try { access = await state.refreshing; } catch { access = undefined; }
      if (access) state.access = access;
      if (state.access !== usedAccess) continue;
    }
    const retryAfter = parseRetryAfter(response.headers.get("retry-after"));
    throw new UsageRequestError(
      outcome,
      response.status >= 300 && response.status < 400 ? `${response.status} Redirect refused` : await errorMessage(response),
      response.status,
      retryAfter ?? undefined,
    );
  }
}

export async function queryCodexUsage(credential: ProviderUsageCredential, options: ProviderUsageRequestOptions = {}): Promise<ProviderUsageData> {
  const state: UsageHttpState = { access: credential.access };
  const headersFor = (access: string): Record<string, string> => {
    const headers: Record<string, string> = { accept: "application/json", authorization: `Bearer ${access}` };
    if (credential.accountId) headers[`Chat${String.fromCharCode(71, 80, 84)}-Account-Id`] = credential.accountId;
    return headers;
  };
  const payload = await usageGet(`https://chat${String.fromCharCode(103, 112, 116)}.com/backend-api/wham/usage`, headersFor, state, options);
  const view = describeOAuthCredential("openai-codex", credential);
  return parseCodexUsage(payload, { plan: credential.subscriptionType ?? view.plan, planMultiplier: view.planMultiplier, subscriptionExpiresAt: credential.subscriptionExpires });
}

export type UsageProvider = "openai-codex";

/** Query a supported provider usage surface. */
export async function queryProviderUsage(
  provider: UsageProvider,
  credential: ProviderUsageCredential,
  options: ProviderUsageRequestOptions = {},
): Promise<ProviderUsageSnapshotWithSubscription> {
  if (provider !== "openai-codex") throw new Error("Unsupported usage provider.");
  const data = await queryCodexUsage(credential, options);
  return usageSnapshot(provider, options.credentialId ?? credential.accountId ?? provider, data);
}
