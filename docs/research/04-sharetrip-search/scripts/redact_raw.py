#!/usr/bin/env python3
"""Redact ephemeral/search tokens in raw captures (searchId, sequenceCode, providerCode, hotel session)."""
import os, re, json

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, 'raw')

UUID = re.compile(r'[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}')
PROV = re.compile(r'(\\?"providerCode\\?"\s*:\s*\\?")[0-9a-f]{32}(\\?")')
SEQ_JSON = re.compile(r'(\\?"sequenceCode\\?"\s*:\s*\\?")[A-Za-z0-9_-]+(\\?")')
SEQ_URL = re.compile(r'(sequenceCode=)[A-Za-z0-9_-]+')
HOTEL_SESSION = re.compile(r'6b33cab671a9cd09e0644111')


def redact_text(s):
    s = UUID.sub('<SEARCH_ID>', s)
    s = PROV.sub(lambda m: m.group(1) + '<PROVIDER_CODE_REDACTED>' + m.group(2), s)
    s = SEQ_JSON.sub(lambda m: m.group(1) + '<SEQUENCE_CODE>' + m.group(2), s)
    s = SEQ_URL.sub(r'\1<SEQUENCE_CODE>', s)
    s = HOTEL_SESSION.sub('<HOTEL_SESSION_ID>', s)
    return s


changed = 0
for name in sorted(os.listdir(RAW)):
    p = os.path.join(RAW, name)
    if not os.path.isfile(p):
        continue
    if not name.lower().endswith(('.json', '.txt', '.html', '.headers')):
        continue
    with open(p, encoding='utf-8', errors='ignore') as f:
        s = f.read()
    new = redact_text(s)
    if new != s:
        with open(p, 'w', encoding='utf-8') as f:
            f.write(new)
        changed += 1
        print('redacted', name)
print('files changed:', changed)

# sanity: parse remaining json
bad = []
for name in os.listdir(RAW):
    if name.endswith('.json'):
        try:
            json.load(open(os.path.join(RAW, name), encoding='utf-8'))
        except Exception as e:
            bad.append((name, str(e)[:90]))
print('unparseable json after redaction:', bad)
