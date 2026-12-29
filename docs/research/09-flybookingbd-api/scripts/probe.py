#!/usr/bin/env python3
"""Read-only probe of FarhanTrip / flybookingbd public surfaces.

GET/OPTIONS/HEAD only. No POST, no auth attempts, no fuzzing. Fixed, hand-picked URLs.
Saves per-request headers + bodies under data/probe/ and an index at data/probes.json.
"""
import json, os, re, time, hashlib
from pathlib import Path
import requests

BASE = Path(__file__).resolve().parent.parent
OUT = BASE / "data" / "probe"
OUT.mkdir(parents=True, exist_ok=True)

UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 uddol-recon/1.0"
S = requests.Session()
S.headers.update({"User-Agent": UA, "Accept": "*/*"})

GETS = [
    ("api_root", "https://api.flybookingbd.com/"),
    ("api_robots", "https://api.flybookingbd.com/robots.txt"),
    ("api_sitemap", "https://api.flybookingbd.com/sitemap.xml"),
    ("admin_root", "https://flybookingbd.com/"),
    ("admin_robots", "https://flybookingbd.com/robots.txt"),
    ("admin_sitemap", "https://flybookingbd.com/sitemap.xml"),
    ("admin_www", "https://www.flybookingbd.com/"),
    ("api_farhantrip_root", "https://api.farhantrip.com/"),
    ("api_farhantrip_robots", "https://api.farhantrip.com/robots.txt"),
    ("farhantrip_root", "https://farhantrip.com/"),
    ("farhantrip_robots", "https://farhantrip.com/robots.txt"),
    ("farhantrip_www", "https://www.farhantrip.com/"),
    # --- safe GET discovery on api.flybookingbd.com ---
    ("disc_v1", "https://api.flybookingbd.com/v1"),
    ("disc_v1_slash", "https://api.flybookingbd.com/v1/"),
    ("disc_v1_airports", "https://api.flybookingbd.com/v1/airports"),
    ("disc_v1_airlines", "https://api.flybookingbd.com/v1/airlines"),
    ("disc_v1_flights", "https://api.flybookingbd.com/v1/flights"),
    ("disc_v1_search", "https://api.flybookingbd.com/v1/search"),
    ("disc_v1_flight_search", "https://api.flybookingbd.com/v1/flight/search"),
    ("disc_v1_booking", "https://api.flybookingbd.com/v1/booking"),
    ("disc_api", "https://api.flybookingbd.com/api"),
    ("disc_api_v1", "https://api.flybookingbd.com/api/v1"),
    ("disc_docs", "https://api.flybookingbd.com/docs"),
    ("disc_swagger", "https://api.flybookingbd.com/swagger"),
    ("disc_openapi", "https://api.flybookingbd.com/openapi.json"),
    ("disc_v1_docs", "https://api.flybookingbd.com/v1/docs"),
    ("disc_v1_openapi", "https://api.flybookingbd.com/v1/openapi.json"),
    ("disc_health", "https://api.flybookingbd.com/health"),
    ("disc_index_php", "https://api.flybookingbd.com/index.php"),
    # --- api.farhantrip.com mirror check ---
    ("disc_ft_v1", "https://api.farhantrip.com/v1"),
    ("disc_ft_v1_airports", "https://api.farhantrip.com/v1/airports"),
    ("disc_ft_v1_register_otp_verify_get", "https://api.farhantrip.com/v1/register/register_otp_verify"),
    # --- public legal/info pages of admin host ---
    ("admin_terms", "https://flybookingbd.com/terms"),
    ("admin_privacy", "https://flybookingbd.com/privacy"),
    ("admin_about", "https://flybookingbd.com/about"),
]

PREFLIGHTS = [
    ("opt_register", "https://api.flybookingbd.com/v1/register", "POST"),
    ("opt_register_verify", "https://api.flybookingbd.com/v1/register/register_otp_verify", "POST"),
    ("opt_login", "https://api.flybookingbd.com/v1/login", "POST"),
    ("opt_airports", "https://api.flybookingbd.com/v1/airports", "GET"),
    ("opt_admin_root", "https://flybookingbd.com/", "GET"),
    ("opt_admin_process", "https://flybookingbd.com/account/process", "POST"),
]

HDRS_OF_INTEREST = ["server", "content-type", "location", "access-control-allow-origin",
                    "access-control-allow-methods", "access-control-allow-headers",
                    "access-control-allow-credentials", "access-control-max-age",
                    "x-frame-options", "x-content-type-options", "content-security-policy",
                    "set-cookie", "x-powered-by", "strict-transport-security", "vary",
                    "cache-control", "expires", "pragma", "x-ratelimit-limit", "x-request-id"]


def cookie_names(resp):
    names = []
    for c in resp.raw.headers.getlist("Set-Cookie") if hasattr(resp.raw, "headers") else []:
        names.append(c.split("=")[0].strip())
    if not names:
        for k, v in resp.raw.headers.items():
            if k.lower() == "set-cookie":
                names.append(v.split("=")[0].strip())
    return names


def body_shape(resp):
    ct = resp.headers.get("content-type", "")
    text = resp.text
    out = {"len": len(text), "sha1": hashlib.sha1(resp.content).hexdigest()[:12]}
    if "json" in ct:
        try:
            j = resp.json()
            out["json_type"] = type(j).__name__
            if isinstance(j, dict):
                out["json_keys"] = list(j.keys())[:20]
            out["json"] = j
        except Exception as e:
            out["json_error"] = str(e)
            out["snippet"] = text[:300]
    elif "html" in ct:
        m = re.search(r"<title>(.*?)</title>", text, re.I | re.S)
        out["title"] = m.group(1).strip()[:200] if m else None
        out["snippet"] = text[:300]
    else:
        out["snippet"] = text[:300]
    return out


def save_headers(name, resp):
    lines = [f"{resp.request.method} {resp.url}", f"HTTP/{resp.raw.version/10:.1f} {resp.status_code} {resp.reason}"]
    for k, v in resp.raw.headers.items():
        if k.lower() == "set-cookie":
            v = v.split("=")[0] + "=<redacted>"
        lines.append(f"{k}: {v}")
    (OUT / f"{name}.headers.txt").write_text("\n".join(lines) + "\n")


def do_get(name, url):
    try:
        r = S.get(url, timeout=25, allow_redirects=False)
        save_headers(name, r)
        ext = ".json" if "json" in r.headers.get("content-type", "") else (".html" if "html" in r.headers.get("content-type", "") else ".txt")
        (OUT / f"{name}{ext}").write_bytes(r.content[:200000])
        rec = {"kind": "GET", "name": name, "url": url, "status": r.status_code,
               "content_type": r.headers.get("content-type"), "location": r.headers.get("location"),
               "server": r.headers.get("server"), "bytes": len(r.content),
               "set_cookie_names": cookie_names(r),
               "cors": {k: v for k, v in r.headers.items() if k.lower().startswith("access-control")},
               "security_headers": {k: r.headers.get(k) for k in ["x-frame-options", "content-security-policy", "x-content-type-options", "strict-transport-security"] if r.headers.get(k)},
               "shape": body_shape(r)}
        return rec
    except Exception as e:
        return {"kind": "GET", "name": name, "url": url, "error": repr(e)}


def do_options(name, url, method):
    try:
        r = S.options(url, timeout=25, allow_redirects=False, headers={
            "Origin": "http://localhost:3200",
            "Access-Control-Request-Method": method,
            "Access-Control-Request-Headers": "content-type,authorization",
            "Referer": "http://localhost:3200/",
        })
        save_headers(name, r)
        body = r.content[:20000]
        (OUT / f"{name}.body.txt").write_bytes(body)
        return {"kind": "OPTIONS", "name": name, "url": url, "req_method": method,
                "status": r.status_code, "allow": r.headers.get("allow"),
                "content_type": r.headers.get("content-type"), "bytes": len(r.content),
                "cors": {k: v for k, v in r.headers.items() if k.lower().startswith("access-control")},
                "set_cookie_names": cookie_names(r),
                "shape": body_shape(r)}
    except Exception as e:
        return {"kind": "OPTIONS", "name": name, "url": url, "error": repr(e)}


def main():
    results = {"probed_at_utc": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
               "user_agent": UA, "gets": [], "preflights": []}
    for name, url in GETS:
        rec = do_get(name, url)
        results["gets"].append(rec)
        print(f"{rec.get('status','ERR')} {name:38s} {rec.get('content_type','')[:40]:40s} {rec.get('bytes', rec.get('error',''))}")
        time.sleep(0.7)
    for name, url, m in PREFLIGHTS:
        rec = do_options(name, url, m)
        results["preflights"].append(rec)
        print(f"{rec.get('status','ERR')} OPTIONS {name:32s} cors={rec.get('cors')}")
        time.sleep(0.7)
    (BASE / "data" / "probes.json").write_text(json.dumps(results, indent=2, default=str))
    print("wrote", BASE / "data" / "probes.json")


if __name__ == "__main__":
    main()
