// @vitest-environment node

import { describe, expect, it, vi } from "vitest";
import {
  parseCodexUsage, queryCodexUsage, usageErrorSnapshot, usageSnapshot,
  usageWindowKind, UsageRequestError,
} from "../../model-auth/packages/providers/src/usage.js";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const byId = <T extends { id: string }>(items: readonly T[]) => Object.fromEntries(items.map(item => [item.id, item]));
const credential = { access: "synthetic-access" };

describe("window kinds and labels", () => {
  it("derives kinds from durations", () => {
    expect(usageWindowKind(18000)).toBe("session");
    expect(usageWindowKind(86400)).toBe("daily");
    expect(usageWindowKind(604800)).toBe("weekly");
    expect(usageWindowKind(30 * 86400)).toBe("monthly");
    expect(usageWindowKind(1234)).toBeNull();
    expect(usageWindowKind(undefined)).toBeNull();
  });

  it("labels Codex windows from their duration", () => {
    const parsed = parseCodexUsage({ rate_limit: {
      primary_window: { used_percent: 10, limit_window_seconds: 18000 },
      secondary_window: { used_percent: 20, limit_window_seconds: 604800 },
    } });
    expect(parsed.windows.map(w => [w.id, w.label, w.kind])).toEqual([["primary", "5h", "session"], ["secondary", "7d", "weekly"]]);
  });

  it("uses a neutral label and null kind when the duration is missing", () => {
    const parsed = parseCodexUsage({ rate_limit: { primary_window: { used_percent: 10 }, secondary_window: { used_percent: 20 } } });
    expect(parsed.windows.map(w => w.kind)).toEqual([null, null]);
    for (const window of parsed.windows) expect(window.label).not.toMatch(/7|day|Primary|Secondary/i);
  });
});

describe("exhaustion", () => {
  it("does not treat a full window as exhausted without a server flag", () => {
    const parsed = parseCodexUsage({ rate_limit: { primary_window: { used_percent: 100, limit_window_seconds: 18000 } } });
    expect(parsed.windows[0]?.status).toBe("known");
  });

  it("marks only the fullest Codex window when the server reports the limit", () => {
    const rate = { primary_window: { used_percent: 100, limit_window_seconds: 18000 }, secondary_window: { used_percent: 60, limit_window_seconds: 604800 } };
    for (const root of [{ rate_limit: { ...rate, limit_reached: true } }, { rate_limit: rate, rate_limit_reached_type: "primary" }, { rate_limit: rate, spend_control: { reached: true } }]) {
      expect(parseCodexUsage(root).windows.map(w => w.status)).toEqual(["exhausted", "known"]);
    }
    expect(parseCodexUsage({ rate_limit: { ...rate, limit_reached: false }, rate_limit_reached_type: null }).windows.map(w => w.status)).toEqual(["known", "known"]);
  });
});

describe("plan multipliers", () => {
  it("maps prolite to Pro 5x and passes other plans through", () => {
    expect(parseCodexUsage({ plan_type: "prolite" })).toMatchObject({ plan: "pro", planMultiplier: 5 });
    expect(parseCodexUsage({ plan_type: "plus" })).toMatchObject({ plan: "plus", planMultiplier: null });
  });

  it("maps every ChatGPT plan alias to its tier", () => {
    const table: Array<[string, string, number | null, string]> = [
      ["prolite", "pro", 5, "prolite"], ["pro_lite", "pro", 5, "prolite"], ["pro-lite", "pro", 5, "prolite"], ["Pro Lite", "pro", 5, "prolite"],
      ["pro", "pro", 10, "pro"], ["promax", "pro", 25, "promax"],
      ["team", "business", null, "business"], ["teams", "business", null, "business"], ["business", "business", null, "business"], ["self_serve_business_usage_based", "business", null, "business"],
      ["enterprise", "enterprise", null, "enterprise"], ["enterprise_cbp_usage_based", "enterprise", null, "enterprise"],
      ["free", "free", null, "free"], ["go", "go", null, "go"], ["plus", "plus", null, "plus"], ["edu", "edu", null, "edu"],
    ];
    for (const [raw, plan, multiplier, tier] of table) {
      expect(parseCodexUsage({ plan_type: raw }), raw).toMatchObject({ plan, planTier: tier, planMultiplier: multiplier });
    }
  });

  it("lets an explicit multiplier win and never surfaces an email as a plan", () => {
    expect(parseCodexUsage({ plan_type: "pro", plan_multiplier: 5 })).toMatchObject({ plan: "pro", planMultiplier: 5 });
    expect(parseCodexUsage({ plan_type: "pro", plan_multiplier: 25 })).toMatchObject({ plan: "pro", planMultiplier: 25 });
    expect(parseCodexUsage({ plan_type: "owner@example.test" })).toMatchObject({ plan: null, planTier: null, planMultiplier: null });
    expect(parseCodexUsage({}, { plan: "prolite" })).toMatchObject({ plan: "pro", planMultiplier: 5 });
  });
});

describe("request policy", () => {
  const options = { retryDelayMs: 0 };

  it("retries transient network errors at most twice", async () => {
    let calls = 0;
    const fetchImpl = (async () => { calls++; if (calls < 3) throw new TypeError("network"); return json({ rate_limit: {} }); }) as unknown as typeof fetch;
    await expect(queryCodexUsage(credential, { ...options, fetchImpl })).resolves.toMatchObject({ windows: [] });
    expect(calls).toBe(3);
    calls = 0;
    const failing = (async () => { calls++; throw new TypeError("network"); }) as unknown as typeof fetch;
    await expect(queryCodexUsage(credential, { ...options, fetchImpl: failing })).rejects.toMatchObject({ code: "unreachable" });
    expect(calls).toBe(3);
  });

  it("does not retry rate limits or server errors", async () => {
    for (const [status, code] of [[429, "rate-limited"], [503, "server-error"]] as const) {
      const fetchImpl = vi.fn(async () => json({ error: { message: "slow down" } }, status));
      await expect(queryCodexUsage(credential, { ...options, fetchImpl: fetchImpl as unknown as typeof fetch })).rejects.toMatchObject({ code });
      expect(fetchImpl).toHaveBeenCalledTimes(1);
    }
  });

  it("stops immediately when aborted", async () => {
    const controller = new AbortController();
    const fetchImpl = vi.fn(async () => { controller.abort(); throw new TypeError("network"); });
    await expect(queryCodexUsage(credential, { retryDelayMs: 50, fetchImpl: fetchImpl as unknown as typeof fetch, signal: controller.signal })).rejects.toBeInstanceOf(UsageRequestError);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("refreshes once after a rejection and retries with the new token", async () => {
    const seen: string[] = [];
    const fetchImpl = (async (_url: string, init: RequestInit) => {
      const authorization = (init.headers as Record<string, string>).authorization!;
      seen.push(authorization);
      return authorization === "Bearer renewed" ? json({ rate_limit: {} }) : json({}, 401);
    }) as unknown as typeof fetch;
    const refresh = vi.fn(async () => "renewed");
    await queryCodexUsage(credential, { ...options, fetchImpl, refresh });
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(seen).toEqual(["Bearer synthetic-access", "Bearer renewed"]);
    const stillRejected = (async () => json({}, 401)) as unknown as typeof fetch;
    const again = vi.fn(async () => "renewed");
    await expect(queryCodexUsage(credential, { ...options, fetchImpl: stillRejected, refresh: again })).rejects.toMatchObject({ code: "signed-out" });
    expect(again).toHaveBeenCalledTimes(1);
  });

  it("does not follow redirects and treats them as a rejected credential", async () => {
    let init: RequestInit | undefined;
    const fetchImpl = (async (_url: string, request: RequestInit) => { init = request; return new Response(null, { status: 302, headers: { location: "https://elsewhere.example.test" } }); }) as unknown as typeof fetch;
    await expect(queryCodexUsage(credential, { ...options, fetchImpl })).rejects.toMatchObject({ code: "signed-out" });
    expect(init?.redirect).toBe("manual");
  });

  it("reports unreadable bodies", async () => {
    const fetchImpl = (async () => new Response("not json", { status: 200 })) as unknown as typeof fetch;
    await expect(queryCodexUsage(credential, { ...options, fetchImpl })).rejects.toMatchObject({ code: "unreadable" });
  });
});

describe("snapshots", () => {
  it("builds error snapshots with a code", () => {
    expect(usageErrorSnapshot("p", "c", new UsageRequestError("signed-out", "401"))).toMatchObject({ status: "error", errorCode: "signed-out", error: "401" });
    expect(usageErrorSnapshot("p", "c", new Error("x"))).toMatchObject({ errorCode: "unreachable" });
  });

  it("flags readings without limits", () => {
    expect(usageSnapshot("p", "c", { plan: null, windows: [], balance: null })).toMatchObject({ status: "unknown", errorCode: "no-limits" });
    expect(usageSnapshot("p", "c", { plan: null, windows: [], balance: { amount: 1, unit: "credits" } }).errorCode).toBeNull();
  });
});
