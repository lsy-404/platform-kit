# @model-auth/providers

Real provider authentication, requests and usage queries for trusted desktop host processes. Never import this package into a renderer or send its credentials through renderer IPC.

Requires Node.js 22.12 or later.

## Custom aggregate API

Import `createAggregateApi` from `@model-auth/providers/aggregate`. Pass an HTTPS gateway URL and a key issued by that gateway. The URL may include a path prefix and a trailing `/v1`. Call `listModels(signal?)` to read the authorized catalog. Use its full model IDs when calling `createResponse(body, { signal, sessionId, interaction })`. The returned Fetch response preserves streaming, HTTP status and headers. `interaction` (`"interactive"`, `"agent"` or `"background"`) is sent as the `X-Client-Interaction` header when given. The gateway selects the upstream account and applies its quota and billing rules.

Call `listSources(signal?)` to read the gateway's source document from `GET {apiBase}/sources` with the same key. A source is one upstream subscription or API account the key may use, with its `status` (`active`, `unavailable` or `denied`), `funding` (`included`, `gift` or `paid`), model IDs as `/v1/models` lists them, request `protocols`, `balance`, `spent`, quota `windows`, `renewsAt`, `validUntil` and, for a group of upstream accounts, `accounts` (the member count; the group's window ids are prefixed `<alias>:`). The document's `control` is returned as data. It resolves `null` on HTTP 404 (the gateway publishes no sources), rejects on any other non-2xx status, and otherwise returns the document validated by `parseGatewaySources` from `@model-auth/core`. Redirects are rejected.

When the gateway owner has stopped the key, `listModels` and `createResponse` receive HTTP 423 with `X-Gateway-Stop: 1`. `listModels` and a non-200 `listSources` throw `GatewayStoppedError` (from `@model-auth/core`) carrying the `GatewayStop`; `createResponse` returns the raw response, so callers detect a stop with `parseGatewayStop(response.status, response.headers, body)`, and with the `error` payload of an SSE `error` event on a stream. A stop is final for the session: do not retry and do not fail over to another credential, model or device. Resume only after `listSources` returns a document whose `control.state` is `"active"`; a stopped gateway still answers that read with 200.

## Anthropic API key

`createAnthropicAdapter(host)` describes API-key authentication. `createAnthropicApiFetch(apiKey, fetchImpl?)` binds a Claude Console API key to requests for the Anthropic API origin. `normalizeAnthropicRequestUsage(value)` returns the token counts reported in a single Messages response.

Import these functions from `@model-auth/providers/anthropic`.

## OpenAI Codex browser authorization

```ts
import { authorizeOpenAI, refreshOpenAI } from "@model-auth/providers/openai";

const credential = await authorizeOpenAI({ openExternal, signal });
await secureStore.set(accountId, credential);
const renewed = await refreshOpenAI(credential, { signal });
await secureStore.set(accountId, renewed);
```

Browser authorization uses PKCE and a correlated loopback callback on port 1455. The host opens the system browser and propagates cancellation through `signal`. Authorization is bounded by `timeoutMs` (ten minutes by default). If the port is occupied and `notify` is supplied, `authorizeOpenAI` switches to device authorization and reports the device code through a `device_code` notice.

Credentials contain `type: "oauth"`, `access`, `refresh`, `expires` (Unix milliseconds), and optional `accountId` and `idToken`. Store and renew them only in a trusted host process. Persist rotated tokens before the next request. A successful token exchange is required and service account restrictions still apply.

## WorkBuddy browser authorization

```ts
import { authorizeWorkBuddy, refreshWorkBuddy } from "@model-auth/providers/workbuddy";

const credential = await authorizeWorkBuddy({ openExternal: host.openExternal, signal });
await secureStore.set(accountId, credential);
const renewed = await refreshWorkBuddy(credential);
await secureStore.set(accountId, renewed);
```

`openExternal` opens the validated vendor login URL in the system browser. Each call owns a separate cookie session. Browser login is bounded to ten minutes and can be cancelled with an AbortSignal. Only a completed token exchange returns a credential.

Credentials contain `access`, `refresh`, `expires` (Unix milliseconds), and optional `accountId`, `userId`, `enterpriseId`, `domain`, and `label`. Store them in an OS credential store or encrypted host storage. Give every new account its own host credential ID; reauthorization replaces only the selected ID. Refresh before expiry and persist rotated tokens before inference. `workBuddyHeaders` and `WORKBUDDY_ENDPOINTS.chatBase` provide the native request binding.

The host owns model availability, secret persistence, account removal and routing policy. OAuth switches, credential ordering, and cooldowns are handled by `@model-auth/core`. Removing a local credential is not a claim of vendor-side revocation.

## ChatGPT Codex model catalog

### Daybreak access

Pass `cyberAccessProgram: "daybreak_blue"` or `"daybreak_red"` to `authorizeOpenAI` to sign in with ChatGPT and require the selected program in the account's live model catalog. The selected program survives `refreshOpenAI`. Catalog models preserve `availableAccessPrograms.cyber`; use it to restrict account model choices.

For API credentials supplied by the user, `listOpenAIModels(apiKey, { cyberAccessProgram })` reads the project's visible model IDs and filters documented program compatibility. A model listing does not establish program approval. Use `openAICyberRequestBody(payload, program)` when sending Responses requests, and surface access errors without silently changing the selected program.

Hosts can expose `cyberAccessPrograms: ["standard", "daybreak_blue", "daybreak_red"]` on OpenAI/Codex Vue provider entries. OAuth actions and API-key payloads then include `cyberAccessProgram`; persist it alongside the selected credential and return it in credential metadata. Reconnecting a credential retains its program.

`listOpenAICodexModels(credential, options?)` reads the account's visible Codex models; `parseOpenAICodexModels` parses a raw catalog response. The catalog is filtered by the `client_version` query value, so it defaults to the latest official Codex CLI version. Pass `clientVersion` to override it.

## Latest client versions

Provider requests that identify an official client resolve its newest published version automatically: Codex (npm registry), Grok CLI (`x.ai/cli/stable`) and the Trae IDE application and build (the Trae release manifest). `latestClientVersion(client, options?)` from `@model-auth/providers/client-versions` exposes the lookup for `"codex"`, `"grok"`, `"trae-app"` and `"trae-build"`. Each target has a built-in minimum, so a lookup that returns an older value resolves to the minimum, and a lookup that fails resolves to the last known version or the minimum instead of throwing; a failed source is retried after five minutes. Successful lookups are cached process-wide for six hours and concurrent callers share one request, so a supplied `fetchImpl` is used only when it starts a new lookup. Explicit `clientVersion` and `appVersion` options always win. `grokHeaders` takes the client version as an argument.

## Trae browser authorization

```ts
import { authorizeTrae, refreshTrae, listTraeModels, completeTrae } from "@model-auth/providers/trae";

const credential = await authorizeTrae({ openExternal, signal });
const models = await listTraeModels(credential, { signal });
const result = await completeTrae(credential, {
  model: models[0].name,
  messages: [{ role: "user", content: "Hello" }],
  signal,
});
```

The host opens the browser and securely stores the whole credential, including its client ID and device key. Authorization uses a correlated loopback callback, PKCE and the same device binding for token exchange and refresh. No installed Trae CLI is required. Refresh the stored credential with `refreshTrae` before it expires and persist the rotated value atomically.

Model discovery returns the account's actual service metadata. `streamTrae` and `completeTrae` currently support text and reasoning with usage when supplied by the service. Structured tool definitions and tool messages are rejected because that wire contract has not been verified. Authentication and inference preserve server account and entitlement checks.

## Gemini API key access

`listGeminiModels(apiKey, { fetchImpl, signal })` from `@model-auth/providers/gemini` reads `GET https://generativelanguage.googleapis.com/v1beta/models` with the key in the `x-goog-api-key` header, follows `nextPageToken`, and returns the models that support `generateContent` as `{ id, displayName, inputTokenLimit, outputTokenLimit, thinking }`. A successful listing also verifies the key. Failures throw `GeminiError` with `code` `signed-out` (401, 403 or an invalid key), `rate-limited` (429, with `retryAfterMs`), `http`, `response`, `transport` or `aborted`; messages never contain the key or response bodies, and redirects are not followed. Capability id `google` supports several keys per host, and `webSearchToolFor("google-generative-ai", "api-key")` returns the `googleSearch` tool.

## Grok access and usage

`authorizeGrok` and `refreshGrok` provide the browser authentication lifecycle. `grokHeaders` binds a trusted-host request to the returned access token, and `queryGrokUsage` reads non-secret credit windows and balances from the provider billing surface. All usage snapshots preserve source precision and may carry a host-owned token/request estimate.

## Structured usage windows

Every `ProviderUsageWindow` carries `scope` (`account`, `model-family` or `model`), normalized `modelFamilies`, `status` (`known`, `unknown` or `exhausted`), `usedRatio` (0..1, null when unknown), `reliability` (`high`, or `low` for estimated sources) and `resetAt`. Providers fill these fields themselves, so consumers never infer scope from labels. `kind` (`session`, `daily`, `weekly`, `monthly` or null) is derived from the window duration. Set `exhausted` when the service reports the limit or the provider directly measures the full quota. A window the provider lists without usage data is reported with status `unknown` rather than omitted. Use `usageWindow` to build windows and `normalizeModelFamilyId` to normalize ids.

## Usage requests and errors

Codex usage queries retry transient network failures twice and call the host-supplied `refresh` once after a 401 or 403. They honor `signal`, refuse redirects and return rate limits immediately. A `Retry-After` header in seconds or as an HTTP date becomes `UsageRequestError.retryAfterMs` for Codex and appears as `retryAfterMs` on Ollama and OpenCode Go failure snapshots. Failures carry `errorCode` (`signed-out`, `rate-limited`, `server-error`, `unreadable`, `unreachable`, `no-limits`); `usageErrorSnapshot(providerId, credentialId, error, identity?)` builds an error snapshot (with `retryAfterMs` and the given `identity`) that hosts can merge with `mergeUsageReading` from core.

## Codex plans and tiers

`normalizeCodexPlan` maps the reported name to `{ plan, multiplier, tier }`. Official `prolite`, `pro`, and `promax` identify Pro 5x, 10x, and 25x; `tier` preserves those identities while `plan` is `pro`. Numeric names such as `pro_10x_usage_based` retain their encoded size (1 to 100). Go and Plus remain distinct, workspace aliases normalize to their plan family, unknown names pass through, and values containing `@` are dropped. An explicit service multiplier wins. Usage queries read token claims when the usage response omits its plan.

## OpenCode Go usage

For OpenCode Go inference, use `opencodeGoRequestHeaders({ userAgent, sessionId })` from `@model-auth/providers/opencode`. Supply the host's own user agent and a session ID that remains stable for the conversation; both must be nonblank. Add the returned headers to each inference request. The host owns the session ID lifecycle.

`queryOpencodeGoKeyUsage(apiKey, options)` reads the Go subscription quota from `https://opencode.ai/inference/go/v1/usage` with a Bearer API key. `parseOpencodeGoUsage` maps the `rolling`, `weekly` and `monthly` windows to session, weekly and monthly usage with their reset times, and the plan is reported as `Go`. A payload without both the session and weekly windows is unreadable. A 403 carrying the `EntitlementError` body means the key has no Go subscription and yields an `unknown` snapshot with `no-limits`; any other 403 is a `server-error`. Window lengths are the documented 5 hours, 7 days and 30 days; dollar limits are not reported by the endpoint and stay unknown.

## Ollama usage

`queryOllamaKeyUsage(apiKey, options)` reads `GET https://ollama.com/api/balance` with the API key as a bearer token and never follows redirects. `parseOllamaBalance` maps the response: a monthly USD allowance becomes a `monthly` window with `used`, `limit` and `remaining` in USD and the period end as `resetAt`; legacy plans report `session` (5 hours) and `weekly` (7 days) windows from `remaining_percent` and `resets_at`; unexpired purchased credits become the `balance` in USD. The endpoint carries no plan name, so `plan` is null. 401 and 403 report `signed-out`, 429 reports `rate-limited` with `retryAfterMs`; Ollama allows 10 balance requests per minute per user, shared across keys and devices. A response with no allowance and no purchased credits is an `unknown` snapshot with `no-limits`.

## Dynamic authentication and generic requests

Hosts may expose `ProviderAuthPrompt` and `ProviderAuthNotice` events through the core adapter interaction to support device codes, browser URLs, selections, and manual codes. The same adapter boundary contains generic `logout`, `request`, `stream`, and `queryUsage` callbacks; provider secrets never appear in `CredentialMetadata`, Vue state, or usage snapshots.

## Pi OAuth bridge

`@model-auth/providers/pi` adapts a host-provided Pi provider OAuth object and imports neither Pi nor credential storage. It supports Pi's `openai-codex`, `github-copilot`, `kimi-coding`, `openrouter`, `xai`, `meta`, and `radius` OAuth providers. `listPiOAuthProviders` discovers available descriptors; `createPiOAuthAdapter` maps shared prompts, notices, cancellation, credential validation, refresh, and request-auth resolution. Radius has no static `models.dev` binding; its models must come from its live Pi provider. Its credential envelope binds the provider ID while retaining all provider-specific Pi credential fields.

A trusted host can pass provider objects from `builtinProviders()` in `@earendil-works/pi-ai/providers/all` to this bridge. Store each returned credential envelope securely by account, serialize refreshes for that account, and persist rotated credentials before using `toAuth()`. Forward login notices and prompts to the UI without sending credentials there. `availableModelIds()` applies Pi's credential-specific model filter so the host can populate the account's visible model list; refresh dynamic Pi catalogs before reading them. The host remains responsible for inference transport.

## Reset vouchers

Import reset operations from `@model-auth/providers/reset-credits`. `queryCodexResetCredits` uses the selected OAuth credential and account. Timestamps are epoch milliseconds; an absent expiry stays null.

After explicit user confirmation, call `redeemCodexResetCredit` with the selected credit ID and a caller-generated request id. Keep that request id across unresolved attempts. Requests never follow redirects or retry a redemption. Inspect the returned result code and refresh usage and reset offers after an attempt; an unknown result does not establish that a reset failed.
