# ADR 0004 — In-memory mock stores with TTL and caps

- **Status:** Accepted
- **Date:** 2026-12-31
- **Scope:** `backend/app/flights_engine.py` (`FlightSessionStore`), `booking_store.py`,
  `account_store.py`, `mock_provider.py`, `guard.py`, `ratelimit.py`

## Context

Mock mode has to behave like a real service for a full search → fare → booking
→ payment → account journey, without any database, cache or queue in the
development stack. Those journeys need state:

- a search result set that the client can page, filter and book from, but not
  forever (inventory should not be bookable days later);
- a booking hold that expires if the user walks away (the UI shows a countdown);
- per-user data: profile, saved travellers, mock passwords and tokens;
- abuse controls: OTP attempt caps and rate-limit windows;
- reset tokens and login challenges that are single-use and short-lived.

The deployment target is also small: one container, one uvicorn worker, one
Next.js server. Adding Postgres + Redis on day one would slow down the parity
work and create a second thing to operate before there is live traffic.

## Decision

Use **in-process, bounded, TTL-aware stores** attached to `app.state`, with a
single sweeper, and document the single-worker constraint everywhere it matters.

1. **One store object per concern**, each with a small API:
   `FlightSessionStore` (`create/get/delete/sweep/was_expired`),
   `BookingStore` (`create/get/save/list_for_user/context/sweep/pnr_exists`),
   `AccountStore` (`add/list/delete/sweep`), `MockProvider` (auth methods +
   `sweep`), `AttemptGuard`, `SlidingWindowLimiter`, `SingleFlight`.
2. **Bounded by construction.** Every growth-capable map has a cap:
   500 search sessions, 1000 bookings, 2000 idempotency pairs, 50 travellers
   per user / 2000 users, 1000 entries per MockProvider map, 5000 guard records,
   5000 limiter keys, 1024 single-flight keys, 500 visa inquiries. Overflow
   evicts expired entries first, then the oldest/soonest-expiring.
3. **TTL is encoded in the record and checked on read**, not only by the
   sweeper:
   - search session 900 s → `410 SEARCH_EXPIRED` (the store keeps a bounded
     `_expired` ID map so expiry is distinguishable from "never existed");
   - booking hold 1800 s → `EXPIRED` state, with terminal records dropped
     after 24 h;
   - mock OTP 300 s, access token 1 h, refresh 30 d, reset 900 s, login
     challenge 300 s;
   - OTP guard record 900 s.
4. **One lifespan sweeper, every 60 s**, calls `sweep()` on the limiter, guard,
   mock provider, flight sessions, booking store and account store. It is
   memory reclamation; correctness never depends on it firing.
5. **Locks are coarse and local.** `BookingStore` uses `threading.RLock`,
   `MockProvider` and `AccountStore` use a `threading.Lock`; the OTP guard uses
   a per-email `asyncio.Lock` plus an in-process `SingleFlight` to coalesce
   concurrent provider calls. None of this is a distributed lock.
6. **One worker is a supported configuration, not an accident.**
   `Dockerfile.api` runs uvicorn with its default single worker;
   `compose.yaml` has one `api` service; `DEPLOYMENT.md` and the README state
   the constraint. Multi-worker is explicitly out of scope until step 8 of
   the migration path in `docs/architecture/OVERVIEW.md` §8.3 lands.

## Consequences

Positive:

- Zero infrastructure: `uv run pytest` and `make api-mock` start with no
  services; the whole parity contract is testable in 4 seconds.
- Expiry is a first-class, testable behaviour (410s, hold countdowns,
  single-use reset tokens) rather than a production-only concern.
- Memory cannot run away silently: caps and sweeps are code, not policy.
- The store APIs are the seams a Redis/DB implementation needs, and the
  migration path is written down.

Negative / accepted:

- **Everything resets on restart or deploy.** In-flight search sessions,
  bookings, holds, accounts, tokens and counters vanish. The UI already treats
  a 401 as an expired session and a missing search as `410`; demo users simply
  re-register.
- **One worker only.** With more than one worker or replica, rate limits and
  OTP caps multiply, sessions and bookings 404 on the wrong worker, logout
  only revokes on one worker, and the sweeper runs per worker. This is the
  single biggest scaling limitation of the current build.
- **Returned booking dicts are mutable and aliased.** Routers mutate in place
  and call `store.save()`. A shared store would need copy-on-read or
  transactions.
- **Memory is per-payload.** A booking embeds the full itinerary snapshot, so
  the 1000-booking cap is the dominant memory term; large itineraries are not
  trimmed.
- **No durability or audit.** Visa inquiries and consent flags are not
  persisted; a crash loses them. Acceptable for a mock, not for production.
- **Clock handling is mixed:** sessions/tokens use `time.monotonic()` or
  wall-clock epochs depending on the store, and booking hold expiry uses the
  ISO timestamp. Tests inject clocks where the store allows it.

## Alternatives considered

- **SQLite file.** Durable and simple, but adds file locks, migration and
  cleanup to a dev stack, and would leak demo state between test runs unless
  every test used a temp file.
- **Redis from the start.** Solves multi-worker correctly, but adds a service
  to every local/CI run before there is any live traffic to justify it. The
  code is shaped for this swap (ADR references and §8.3 of the overview).
- **Stateless signed tokens (JWT) and no server state.** Works for identity,
  but not for search sessions, holds, single-use reset tokens, logout
  revocation or OTP attempt caps; we would still need a store.
- **In-memory SQLite or an ORM with an in-memory dialect.** Gives a schema and
  migrations, but hides the explicit TTL/eviction semantics that the API
  contract depends on (410 vs 404, hold expiry) behind ORM conventions.
