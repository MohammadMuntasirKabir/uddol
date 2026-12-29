#!/usr/bin/env python3
"""Print a compact design-token summary from computed-<site>-<page>.json files."""
import json, sys, glob, os

def short(name):
    return os.path.basename(name).replace('computed-', '').replace('.json', '')

def main(patterns):
    files = []
    for p in patterns:
        files += sorted(glob.glob(p))
    for f in files:
        d = json.load(open(f))
        print('=' * 70)
        print(short(f))
        for vp in ('1440', '390'):
            r = d.get(vp, {})
            if 'error' in r:
                print(f'  {vp}: ERROR {r["error"]}')
                continue
            pal = r.get('palette', {})
            print(f'  --- vp {vp} status {r.get("httpStatus")} title={r.get("title")!r}')
            print('   bg :', ', '.join(f'{k}:{v}' for k, v in pal.get('background', [])[:9]))
            print('   fg :', ', '.join(f'{k}:{v}' for k, v in pal.get('text', [])[:7]))
            print('   fonts:', ', '.join(f'{k}:{v}' for k, v in pal.get('fonts', [])[:5]))
            print('   weights:', ', '.join(f'{k}:{v}' for k, v in pal.get('weights', [])[:6]))
            print('   radii:', ', '.join(f'{k}:{v}' for k, v in pal.get('radii', [])[:7]))
            print('   shadows:', ' | '.join(f'{k[:60]}x{v}' for k, v in pal.get('shadows', [])[:3]))
            h1 = r.get('samples', {}).get('h1', [])
            if h1:
                print('   h1:', h1[0].get('text', '')[:80], '|', h1[0].get('fontFamily', '')[:40], h1[0].get('fontSize'), h1[0].get('fontWeight'), h1[0].get('color'), 'bg', h1[0].get('bg'))
            btns = r.get('samples', {}).get('buttons', [])[:4]
            for b in btns:
                print('   btn:', repr(b.get('text', '')[:30]), b.get('bg'), b.get('color'), 'r=', b.get('borderRadius'), 'font=', b.get('fontFamily', '')[:30], b.get('fontSize'), b.get('fontWeight'))
            hdrs = r.get('samples', {}).get('header', [])[:1]
            for h in hdrs:
                print('   header:', h.get('bg'), 'h=', h.get('rect', {}).get('h'), 'text=', repr(h.get('text', '')[:70]))
            print('   imgs:', len(r.get('content', {}).get('images', [])), 'svgs:', r.get('content', {}).get('svgCount'), 'bgurls:', len(r.get('content', {}).get('bgImageUrls', [])))
        print()

if __name__ == '__main__':
    main(sys.argv[1:] or ['/home/rownak/Projects/uddol/docs/research/10-design-distinctiveness/data/computed-*.json'])
