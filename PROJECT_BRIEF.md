# Uddol — project brief

Working brand: **Uddol** (উড়াল — flight / take-off). Provisional name, rename-friendly.

A new, original Bangladesh-focused online travel platform. Not a clone: we study the reference
sites for product scope and flows, then ship a deliberately distinct brand, layout and voice.

## Stack

- Frontend: Next.js (App Router, TypeScript, Tailwind CSS v4) — dev port **3200**
- Backend: FastAPI (Python) — dev port **8000**
- Backend integration: FarhanTrip / flybookingbd API — `https://api.flybookingbd.com/v1`
  (auth endpoints documented in `docs/api/flybookingbd-auth.md`)

## Reference sites (studied, never copied)

- https://gozayaan.com/?search=flight
- https://firsttrip.com/
- https://takeoffbd.com/
- https://sharetrip.net/
- https://flyghuri.com/ (+ `/auth/signup`, `/auth/login`)

## Hard rules

- No copied logos, brand names, copy, images, illustrations or code from the references.
- All final copy/media comes from the user later; the build uses clearly marked placeholders
  kept in one content module so they can be swapped.
- The sample registration payload in the API notes is **example data**. Never send it (or any
  real personal data) to a live endpoint.

## Design direction (to be confirmed by the research findings)

Warm editorial "paper & ink": cream/paper canvas, deep ink navy, marigold/saffron accent,
serif display + humanist sans body, ticket-stub / route-line motifs. Intentionally unlike
the teal/green/blue + white-card OTA house style of the five references.
