# Third-party notices

Uddol's frontend self-hosts its web fonts, so the font files are redistributed
with the application. This file lists those fonts and their licence, the full
SIL Open Font License 1.1 text, and the principal runtime components. It is a
notice index, not a warranty. No project-wide `LICENSE` file has been chosen
yet (see the end of this file).

## Fonts — SIL Open Font License 1.1

| Font | Used for | Source | Copyright | Licence |
|---|---|---|---|---|
| Instrument Serif | Display / headings (`--font-display`) | [Google Fonts / Instrument](https://github.com/Instrument/instrument-serif) | Copyright 2022 The Instrument Serif Project Authors (https://github.com/Instrument/instrument-serif) | SIL OFL 1.1 |
| Manrope | UI text (`--font-sans`) | [Google Fonts / Manrope](https://github.com/googlefonts/manrope) | Copyright 2018 The Manrope Project Authors (https://github.com/googlefonts/manrope) | SIL OFL 1.1 |
| Noto Sans Bengali (subset, weight 500) | Bengali wordmark text only | [Google Fonts / Noto Sans Bengali](https://github.com/notofonts/bengali) | Copyright 2022 The Noto Project Authors (https://github.com/notofonts/bengali) | SIL OFL 1.1 |

Notes:

- Instrument Serif and Manrope are fetched at build time by `next/font/google`
  and self-hosted by Next.js. Noto Sans Bengali is a static glyph subset
  (`src/app/fonts/noto-sans-bengali-subset.woff2`) that covers the Bengali
  wordmark (উড়াল) at weight 500 and is loaded with `next/font/local`.
- Subsetting and format conversion (woff2) are modifications permitted under
  OFL 1.1; the font names are not used to imply endorsement, and the fonts are
  not sold on their own.
- Under OFL 1.1 §2, each copy of the Font Software must include the copyright
  notice and licence above/below. The copyright strings and the full licence
  text are reproduced here; the upstream repositories remain the authoritative
  source (e.g. `https://github.com/google/fonts/tree/main/ofl/<family>/OFL.txt`).

## Runtime dependencies

| Component | Licence | Where used |
|---|---|---|
| Next.js | MIT | Frontend runtime (server + client) |
| React / React DOM | MIT | Frontend |
| Tailwind CSS | MIT | Compiled stylesheet |
| FastAPI | MIT | Backend API |
| Starlette | BSD-3-Clause | Backend (via FastAPI) |
| Uvicorn | BSD-3-Clause | Backend ASGI server |
| HTTPX | BSD-3-Clause | Backend provider client |
| Pydantic / pydantic-settings | MIT | Backend schemas and settings |
| email-validator | CC0-1.0 (as declared upstream) | Backend registration validation |

Development-only tools (pytest, ruff, ESLint, TypeScript, Playwright,
Tailwind CLI/turbopack plugin) are not redistributed in production images but
remain subject to their own licences in the repository/toolchain. This table is
a summary of principal components, not an exhaustive transitive inventory;
generate an authoritative list from `package-lock.json` and `backend/uv.lock`
when required (e.g. `npx license-checker --summary` or
`uv run --with pip-licenses pip-licenses`).

## Project licence

No `LICENSE` file exists at the time of writing. The project's own licence
terms (proprietary or open source) are a client/owner decision and must be
recorded before distributing the repository or a public deployment. This notice
covers third-party components only.

---

## SIL Open Font License, Version 1.1

```text
Copyright 2022 The Instrument Serif Project Authors (https://github.com/Instrument/instrument-serif)
Copyright 2018 The Manrope Project Authors (https://github.com/googlefonts/manrope)
Copyright 2022 The Noto Project Authors (https://github.com/notofonts/bengali)

This Font Software is licensed under the SIL Open Font License, Version 1.1.
This license is copied below, and is also available with a FAQ at:
https://scripts.sil.org/OFL

-----------------------------------------------------------
SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007
-----------------------------------------------------------

PREAMBLE
The goals of the Open Font License (OFL) are to stimulate worldwide
development of collaborative font projects, to support the font creation
efforts of academic and linguistic communities, and to provide a free and
open framework in which fonts may be shared and improved in partnership
with others.

The OFL allows the licensed fonts to be used, studied, modified and
redistributed freely as long as they are not sold by themselves. The
fonts, including any derivative works, can be bundled, embedded,
redistributed and/or sold with any software provided that any reserved
names are not used by derivative works. The fonts and derivatives,
however, cannot be released under any other type of license. The
requirement for fonts to remain under this license does not apply
to any document created using the fonts or their derivatives.

DEFINITIONS
"Font Software" refers to the set of files released by the Copyright
Holder(s) under this license and clearly marked as such. This may
include source files, build scripts and documentation.

"Reserved Font Name" refers to any names specified as such after the
copyright statement(s).

"Original Version" refers to the collection of Font Software components as
distributed by the Copyright Holder(s).

"Modified Version" refers to any derivative made by adding to, deleting,
or substituting -- in part or in whole -- any of the components of the
Original Version, by changing formats or by porting the Font Software to a
new environment.

"Author" refers to any designer, engineer, programmer, technical
writer or other person who contributed to the Font Software.

PERMISSION & CONDITIONS
Permission is hereby granted, free of charge, to any person obtaining
a copy of the Font Software, to use, study, copy, merge, embed, modify,
redistribute, and sell modified and unmodified copies of the Font
Software, subject to the following conditions:

1) Neither the Font Software nor any of its individual components,
in Original or Modified Versions, may be sold by itself.

2) Original or Modified Versions of the Font Software may be bundled,
redistributed and/or sold with any software, provided that each copy
contains the above copyright notice and this license. These can be
included either as stand-alone text files, human-readable headers or
in the appropriate machine-readable metadata fields within text or
binary files as long as those fields can be easily viewed by the user.

3) No Modified Version of the Font Software may use the Reserved Font
Name(s) unless explicit written permission is granted by the corresponding
Copyright Holder. This restriction only applies to the primary font name as
presented to the users.

4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font
Software shall not be used to promote, endorse or advertise any
Modified Version, except to acknowledge the contribution(s) of the
Copyright Holder(s) and the Author(s) or with their explicit written
permission.

5) The Font Software, modified or unmodified, in part or in whole,
must be distributed entirely under this license, and must not be
distributed under any other license. The requirement for fonts to
remain under this license does not apply to any document created
using the Font Software.

TERMINATION
This license becomes null and void if any of the above conditions are
not met.

DISCLAIMER
THE FONT SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT
OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL THE
COPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
INCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL
DAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
FROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM
OTHER DEALINGS IN THE FONT SOFTWARE.
```
