#!/usr/bin/env python3
"""Build labelled contact sheets from screenshots (for review + report figures)."""
from PIL import Image, ImageDraw
import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
S = os.path.join(ROOT, 'screens')
OUT = os.path.join(S, 'sheets')
os.makedirs(OUT, exist_ok=True)

def fit(img, w, h):
    img.thumbnail((w, h), Image.LANCZOS)
    return img

def sheet(name, items, cols, cell_w, cell_h, label_h=26, bg=(24, 24, 28)):
    rows = (len(items) + cols - 1) // cols
    W = cols * (cell_w + 12) + 12
    H = rows * (cell_h + label_h + 12) + 12
    canvas = Image.new('RGB', (W, H), bg)
    d = ImageDraw.Draw(canvas)
    for i, (label, path) in enumerate(items):
        r, c = divmod(i, cols)
        x = 12 + c * (cell_w + 12)
        y = 12 + r * (cell_h + label_h + 12)
        try:
            im = Image.open(path).convert('RGB')
            im = fit(im, cell_w, cell_h)
            canvas.paste(im, (x, y + label_h))
        except Exception as e:
            d.text((x + 4, y + label_h + 4), f'MISSING {label}: {e}', fill=(255, 80, 80))
        d.text((x + 2, y + 6), label, fill=(255, 235, 180))
    out = os.path.join(OUT, name)
    canvas.save(out, optimize=True)
    print(out, canvas.size)

site_names = ['gozayaan', 'sharetrip', 'firsttrip', 'takeoffbd', 'flyghuri']
sheet('sheet-mobile-home.png', [(f'{s} home 390x844', f'{S}/{s}-home-390.png') for s in site_names], 5, 390, 844)
sheet('sheet-footers.png', [(f'{s} footer', f'{S}/{s}-home-footer-1440.png') for s in site_names], 2, 700, 438)
auth = [
    ('flyghuri signin 1440', 'flyghuri-auth-login-1440.png'), ('flyghuri signup 1440', 'flyghuri-auth-signup-1440.png'),
    ('sharetrip login 1440', 'sharetrip-login-1440.png'), ('sharetrip signup 1440', 'sharetrip-signup-1440.png'),
    ('firsttrip signin 1440', 'firsttrip-signin-1440.png'), ('firsttrip signup 1440', 'firsttrip-signup-1440.png'),
    ('takeoffbd signin 1440', 'takeoffbd-signin-1440.png'), ('takeoffbd signup 1440', 'takeoffbd-signup-1440.png'),
    ('gozayaan auth overlay 1440', 'gozayaan-auth-1440.png'),
]
sheet('sheet-auth-desktop.png', [(l, f'{S}/{p}') for l, p in auth], 2, 760, 475)
sheet('sheet-auth-mobile.png', [(l.replace('1440', '390'), f'{S}/{p.replace("1440", "390")}') for l, p in auth if 'gozayaan-auth' not in p] + [('gozayaan auth overlay 390', f'{S}/gozayaan-auth-390.png')], 5, 300, 650)
# full page sheets: split into two (tall images)
full = [(s, f'{S}/{s}-home-full-1440.jpg') for s in site_names]
sheet('sheet-fullpages-a.png', full[:3], 3, 480, 1750)
sheet('sheet-fullpages-b.png', full[3:], 2, 560, 1750)
# header strips (top 150px of each 1440 home shot), stacked
canvas = Image.new('RGB', (1440, (150 + 26) * len(site_names) + 10), (20, 20, 24))
d = ImageDraw.Draw(canvas)
for i, s in enumerate(site_names):
    im = Image.open(f'{S}/{s}-home-1440.png').convert('RGB').crop((0, 0, 1440, 150))
    y = 10 + i * (150 + 26)
    canvas.paste(im, (0, y + 22))
    d.text((8, y + 4), s, fill=(255, 230, 170))
canvas.save(os.path.join(OUT, 'sheet-headers.png'), optimize=True)
print(os.path.join(OUT, 'sheet-headers.png'), canvas.size)
