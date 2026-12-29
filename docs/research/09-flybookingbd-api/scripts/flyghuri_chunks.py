#!/usr/bin/env python3
"""Download FlyGhuri's /auth/signup + /auth/login Next.js chunks (static, public) and
extract endpoint / auth-header / DTO patterns. Pattern reference ONLY: api.flyghuri.com is a
separate Django backend, NOT flybookingbd."""
import json, re, time
from pathlib import Path
from urllib.parse import urljoin
import requests

BASE = Path(__file__).resolve().parent.parent
OUT = BASE / "data" / "flyghuri" / "chunks"
OUT.mkdir(parents=True, exist_ok=True)
UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"
S = requests.Session()
S.headers.update({"User-Agent": UA})
PAGES = {"signup": "https://flyghuri.com/auth/signup", "login": "https://flyghuri.com/auth/login"}

manifest = {"pages": {}, "chunks": []}
chunks = {}
for key, url in PAGES.items():
    r = S.get(url, timeout=30)
    html = r.text
    manifest["pages"][key] = {"url": url, "status": r.status_code, "bytes": len(html)}
    for m in re.finditer(r'/_next/static/[^"\']+\.js', html):
        chunks.setdefault(m.group(0), set()).add(key)
    # inline RSC payload text can contain strings too
    (OUT / f"{key}.html").write_text(html)
    time.sleep(0.5)

for path, keys in sorted(chunks.items()):
    url = "https://flyghuri.com" + path
    fn = path.split("/")[-1]
    r = S.get(url, timeout=30)
    (OUT / fn).write_bytes(r.content)
    manifest["chunks"].append({"path": path, "file": fn, "status": r.status_code, "bytes": len(r.content), "seen_on": sorted(keys)})
    time.sleep(0.25)

(BASE / "data" / "flyghuri" / "chunks_manifest.json").write_text(json.dumps(manifest, indent=2))
print("chunks:", len(manifest["chunks"]), "total bytes:", sum(c["bytes"] for c in manifest["chunks"]))
