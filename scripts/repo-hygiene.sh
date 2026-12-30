#!/usr/bin/env bash
# Lightweight repository hygiene checks used by CI and locally.
# No network and no secrets; requires git, bash and python3 (stdlib only).
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "${ROOT_DIR}"

fail=0

report() {
  printf '%s\n' "$*" >&2
  fail=1
}

for script in scripts/verify.sh scripts/repo-hygiene.sh; do
  if [[ ! -f "${script}" || ! -x "${script}" ]]; then
    report "error: ${script} must exist and be executable (chmod +x)."
  fi
done

if hits="$(git grep -nE '^(<<<<<<< |>>>>>>> )' -- . 2>/dev/null)"; then
  printf '%s\n' "${hits}" >&2
  report "error: merge conflict markers found in tracked files."
fi

if hits="$(git grep -nE -- '-----BEGIN ([A-Z0-9 ]+ )?PRIVATE KEY-----' 2>/dev/null)"; then
  printf '%s\n' "${hits}" >&2
  report "error: private key material found in tracked files."
fi

if hits="$(git grep -nE -- '(AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{36}|sk_live_[A-Za-z0-9]{16,})' 2>/dev/null)"; then
  printf '%s\n' "${hits}" >&2
  report "error: credential-like token found in tracked files."
fi

forbidden_dirs="$(git ls-files | grep -E '(^|/)(node_modules|\.next|\.venv|__pycache__|\.pytest_cache|\.ruff_cache|\.mypy_cache|\.pip-audit-cache|qa-shots|htmlcov|playwright-report|test-results|coverage)/' || true)"
if [[ -n "${forbidden_dirs}" ]]; then
  printf '%s\n' "${forbidden_dirs}" >&2
  report "error: generated/ignored directories are tracked."
fi

forbidden_env="$(git ls-files | grep -E '(^|/)\.env(\..*)?$' | grep -vE '^(\.env\.example|\.env\.production\.example|backend/\.env\.example)$' || true)"
if [[ -n "${forbidden_env}" ]]; then
  printf '%s\n' "${forbidden_env}" >&2
  report "error: tracked .env files other than the example templates."
fi

forbidden_keys="$(git ls-files | grep -E '\.(pem|key|p12|pfx)$' || true)"
if [[ -n "${forbidden_keys}" ]]; then
  printf '%s\n' "${forbidden_keys}" >&2
  report "error: key/certificate files are tracked."
fi

python3 - <<'PY' || fail=1
import json
import subprocess
import sys
import tomllib
from pathlib import Path

MAX_BYTES = 1024 * 1024
BINARY_SUFFIXES = {
    ".gif",
    ".ico",
    ".jpeg",
    ".jpg",
    ".pdf",
    ".png",
    ".webp",
    ".woff",
    ".woff2",
    ".zip",
}

raw = subprocess.check_output(["git", "ls-files", "-z"])
paths = [p.decode("utf-8", "surrogateescape") for p in raw.split(b"\0") if p]

errors = []
json_count = 0
toml_count = 0

for rel in paths:
    path = Path(rel)
    if not path.is_file():
        continue

    suffix = path.suffix.lower()
    if suffix == ".json":
        json_count += 1
        try:
            with path.open(encoding="utf-8") as handle:
                json.load(handle)
        except Exception as exc:  # noqa: BLE001 - report any parser error
            errors.append(f"{rel}: invalid JSON ({exc})")

    if suffix == ".toml":
        toml_count += 1
        try:
            with path.open("rb") as handle:
                tomllib.load(handle)
        except Exception as exc:  # noqa: BLE001 - report any parser error
            errors.append(f"{rel}: invalid TOML ({exc})")

    try:
        size = path.stat().st_size
    except OSError as exc:
        errors.append(f"{rel}: cannot stat ({exc})")
        continue
    if size > MAX_BYTES:
        errors.append(f"{rel}: {size} bytes exceeds {MAX_BYTES // 1024} KiB limit")

    # Captured research artefacts under docs/ are exempt from the LF check.
    if rel.startswith("docs/") or suffix in BINARY_SUFFIXES:
        continue
    try:
        data = path.read_bytes()
    except OSError as exc:
        errors.append(f"{rel}: cannot read ({exc})")
        continue
    if b"\x00" in data:
        continue
    if b"\r" in data:
        errors.append(f"{rel}: contains CR line endings (expected LF; see .gitattributes)")

if errors:
    print("\n".join(errors), file=sys.stderr)
    sys.exit(1)

print(
    f"checked {len(paths)} tracked files: {json_count} JSON, {toml_count} TOML valid; "
    f"no file above {MAX_BYTES // 1024} KiB; LF line endings"
)
PY

if [[ "${fail}" -ne 0 ]]; then
  printf '\nRepository hygiene checks failed.\n' >&2
  exit 1
fi

printf '\nRepository hygiene checks passed.\n'
