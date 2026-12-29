# Third-party notices (proposed `THIRD_PARTY_NOTICES.md` at repo root)

Uddol bundles or serves the following third-party works. This file is a notice
index, not a substitute for the full licence texts. Before the first public
deployment, copy the complete licence texts into `licenses/` and link them here.

## Fonts (SIL Open Font License 1.1)

The production build self-hosts these font files (via `next/font/google`,
`src/app/layout.tsx`) and therefore redistributes them:

| Font | Designer / source | Licence |
|---|---|---|
| Instrument Serif | Instrument / Google Fonts | SIL OFL 1.1 |
| Manrope | Mikhail Sharanda / Google Fonts | SIL OFL 1.1 |
| Noto Sans Bengali | Google | SIL OFL 1.1 |

Required action: add the full OFL 1.1 text for each family under
`licenses/fonts/<family>/OFL.txt` (fetch from the upstream repository, e.g.
`https://github.com/google/fonts/tree/main/ofl/<family>`). OFL 1.1 §2 requires
the copyright notice and licence to travel with the font files; §1 permits
bundling and self-hosting. Do not rename the font files (reserved font names).

## Runtime dependencies

| Component | Licence | Where |
|---|---|---|
| Next.js | MIT | frontend bundle (server + client runtime) |
| React / React DOM | MIT | frontend bundle |
| Tailwind CSS | MIT | compiled CSS |
| FastAPI | MIT | backend |
| Starlette | BSD-3-Clause | backend (transitive) |
| Uvicorn | BSD-3-Clause | backend |
| HTTPX | BSD-3-Clause | backend |
| Pydantic / pydantic-settings | MIT | backend |
| email-validator | CC0-1.0 | backend (transitive) |

Generate the authoritative transitive list from `package-lock.json` and
`uv.lock` (e.g. `npx license-checker --summary` and `uv run --with pip-licenses
pip-licenses`) rather than maintaining this table by hand.

## Project licence

No `LICENSE` file exists yet. Until the client decides the terms, add a
`LICENSE` (or a "proprietary — all rights reserved" notice in `README.md`) so
contributors and hosting providers know the terms of use.
