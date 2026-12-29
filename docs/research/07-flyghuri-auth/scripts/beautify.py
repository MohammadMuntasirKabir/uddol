#!/usr/bin/env python3
"""Tiny JS pretty-printer for minified Next.js chunks (tokenizer-aware, no deps)."""
import sys, re

def tokens(src):
    i, n = 0, len(src)
    out = []
    while i < n:
        c = src[i]
        if c in '"\'`':
            q = c
            j = i + 1
            while j < n:
                if src[j] == '\\':
                    j += 2
                    continue
                if src[j] == q:
                    j += 1
                    break
                j += 1
            out.append(('str', src[i:j]))
            i = j
        elif c == '/' and i + 1 < n and src[i+1] == '/':
            j = src.find('\n', i)
            j = n if j < 0 else j
            out.append(('cmt', src[i:j])); i = j
        elif c == '/' and i + 1 < n and src[i+1] == '*':
            j = src.find('*/', i + 2)
            j = n if j < 0 else j + 2
            out.append(('cmt', src[i:j])); i = j
        elif c.isalpha() or c in '_$':
            j = i
            while j < n and (src[j].isalnum() or src[j] in '_$'):
                j += 1
            out.append(('id', src[i:j])); i = j
        elif c.isdigit():
            j = i
            while j < n and (src[j].isalnum() or src[j] in '._'):
                j += 1
            out.append(('num', src[i:j])); i = j
        elif c.isspace():
            i += 1
        else:
            out.append(('op', c)); i += 1
    return out

def beautify(src, indent='  '):
    toks = tokens(src)
    res, depth, paren, line = [], 0, 0, []

    def flush(force=False):
        nonlocal line
        if line or force:
            res.append(''.join(line).rstrip())
            line = []

    def emit(s):
        line.append(s)

    for idx, (kind, val) in enumerate(toks):
        if kind == 'op' and val in '{':
            emit(val); depth += 1; flush()
        elif kind == 'op' and val == '}':
            flush(); depth = max(0, depth - 1); emit(indent * depth + val)
            nxt = toks[idx+1][1] if idx + 1 < len(toks) else ''
            if nxt in (';', ',', ')', ']', '.', '(', '?'):
                pass
            else:
                flush()
        elif kind == 'op' and val == ';':
            emit(val); flush()
        elif kind == 'op' and val == ',' and paren == 0 and depth > 0:
            emit(val); flush()
        else:
            if kind == 'op' and val == '(':
                paren += 1
            if kind == 'op' and val == ')':
                paren = max(0, paren - 1)
            emit(val)
        if not line and kind != 'op':
            line.append(indent * depth)
    flush(True)
    return '\n'.join(res)

if __name__ == '__main__':
    for p in sys.argv[1:]:
        with open(p, encoding='utf-8', errors='replace') as f:
            data = f.read()
        out = beautify(data)
        with open(p + '.pretty', 'w', encoding='utf-8') as f:
            f.write(out)
        print(p, '->', p + '.pretty', len(out.splitlines()), 'lines')
