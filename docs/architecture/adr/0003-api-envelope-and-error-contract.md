# ADR 0003 — One JSON envelope and stable error codes

- **Status:** Accepted
- **Date:** 2026-12-31
- **Scope:** `backend/app/responses.py`, `main.py`, `routers/*`, `src/lib/api.ts`, `src/lib/types.ts`

## Context

The API serves two very different consumers: our own frontend and the
flybookingbd provider (as a pass-through in live mode). Early on, handlers
returned a mix of bare objects, FastAPI's default `{"detail": …}` errors, and
provider-shaped payloads. That caused three problems:

- the frontend could not tell a success from a failure without checking HTTP
  status, and could not show a user-safe message consistently;
- errors had no machine-readable code, so UI branching on `"wrong OTP"` would
  have depended on English copy;
- there was no correlation ID to connect a user-reported failure to a server
  log.

Support tickets and the audit wave also needed a single place to state what
every failure looks like.

## Decision

Adopt one **JSON envelope** for every Uddol-authored response:

```json
{ "status": true,  "status_code": 200, "message": "OK", "data": { } }
{ "status": false, "status_code": 422, "message": "…", "error_code": "VALIDATION_FAILED", "request_id": "…" }
```

Specific rules:

1. **HTTP status is authoritative and mirrored in `status_code`.** Success is
   `status: true`; failure is `status: false`. `data` is omitted when there is
   nothing to return.
2. **`error_code` is a stable uppercase token.** Defaults map from the HTTP
   status (`NOT_FOUND`, `CONFLICT`, `VALIDATION_FAILED`, `RATE_LIMITED`,
   `CAPABILITY_UNAVAILABLE`, `PROVIDER_UNAVAILABLE`, `PROVIDER_TIMEOUT`, …).
   Domain codes are explicit where a status alone is ambiguous:
   `SEARCH_EXPIRED` (410), `HOLD_EXPIRED` (410), `NOT_CONFIRMED` (409),
   `INVALID_OTP` (400), `AUTH_INVALID` (401), `INVALID_TOKEN` (400),
   `REGISTRATION_LEGAL_PENDING` (503).
3. **`request_id` is always echoed on errors** and in the `X-Request-Id`
   header on every response. A client-supplied ID is accepted when it matches
   `^[A-Za-z0-9-]{8,64}$`; otherwise one is generated.
4. **Validation errors are flattened to one message.** The first Pydantic
   error becomes `422 VALIDATION_FAILED` with a field-prefixed, human-readable
   sentence (e.g. `depart must be a valid date (YYYY-MM-DD)`). `extra="forbid"`
   on auth request models turns unknown fields into this path.
5. **Errors are never cached.** `Cache-Control: no-store` on every status ≥ 400
   and on all auth/account/booking/search paths; public GETs get
   `public, max-age=300, stale-while-revalidate=600`; other responses get no
   cache header.
6. **`Retry-After` accompanies 429** (header and `retry_after` body field).
7. **Unhandled exceptions become a generic 500 envelope** from the middleware
   or the exception handler — no stack traces, no framework detail pages.
8. **The provider is normalised at the boundary.** `normalise_response`
   requires an envelope with boolean `status`; a non-envelope 2xx is a
   `502 PROVIDER_UNAVAILABLE` ("unexpected response"), a provider 4xx with
   `status: false` is passed through, and transport/timeout become 502/504.
   When the provider returns a valid error envelope it is passed through with
   `request_id` added; provider error copy is not rewritten.
9. **The frontend treats the envelope as the only wire format.**
   `apiFetch` returns an `ApiResult` that extends the envelope with
   `httpStatus`, `networkError` and `retryAfter`; non-envelope bodies become a
   neutral "unexpected response" failure. Transport failures resolve (never
   reject) as `status_code: 504` (timeout) or `0` (network/abort).

## Consequences

Positive:

- One parser, one error renderer, one retry path (`retryAfter`) on the client;
  status/code pairs are testable and covered by `tests/test_error_codes.py`.
- Correlation works end to end: browser error → `request_id` → `uddol.request`
  log line.
- Live and mock responses look the same to the caller, including the error
  codes the UI switches on (`CAPABILITY_UNAVAILABLE`, `REGISTRATION_LEGAL_PENDING`).
- 429 and 410 have precise semantics: "wait N seconds" and "expired, start
  again" are distinguishable from 404.

Negative / accepted:

- The envelope is not REST-pure: HTTP status and body status can disagree if a
  handler is careless, and the empty `data` omission means clients must check
  presence. Both are enforced by tests, not by the type system on the server.
- Provider pass-through is an exception: success payloads from the provider may
  omit Uddol's `message` conventions and use provider field names. The client
  tolerates this, but it is the one place the envelope is not guaranteed by
  Uddol code. A future provider adapter should map these responses rather than
  pass them through.
- `_first_error_message` returns only the first validation error; a form with
  several mistakes gets one message at a time (the client does its own
  client-side validation for the rest).
- `error_code` is not a closed enum in the type system; new codes can be added
  by any handler and must be documented here.

## Alternatives considered

- **RFC 7807 `application/problem+json`.** Standard and expressive, but the
  existing frontend, the provider's own envelope and the parity contract all
  assume `status`/`message`/`data`; migrating would be churn with no user
  benefit. Rejected.
- **Bare HTTP status + FastAPI defaults (`{"detail": …}`).** Simplest, but
  loses the machine-readable code, gives inconsistent error shapes across
  validation, HTTP exceptions and middleware, and would force the client to
  parse English.
- **GraphQL or RPC-style `{ok, result, error}`.** Would replace the endpoint
  layout demanded by the provider contract and add a schema layer the project
  does not need yet.
- **Returning 200 with `status: false` everywhere.** Avoids gateway
  interference with error bodies but hides failures from monitoring, caches and
  the browser's own semantics. Rejected; HTTP status is kept meaningful.
