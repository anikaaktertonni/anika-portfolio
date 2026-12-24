#!/usr/bin/env python3
"""Add ?v=<8-char content hash> to every /css/*.css and /js/**/*.js reference in the site's HTML.

ES modules imported from inside a module (js/rush/*.js, js/vendor/*) are not stamped: they are
served with "must-revalidate", so browsers check them on each visit.

Idempotent: run it after any CSS/JS change (and after build_blog.py / build_gallery.py).
    python3 scripts/stamp_assets.py
"""
import hashlib, re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PAT = re.compile(r'((?:href|src)=")(/(?:css|js)/(?:[\w-]+/)*[\w.-]+\.(?:css|js))(?:\?v=[0-9a-f]*)?(")')
_cache = {}

def ver(p):
    if p not in _cache:
        f = ROOT / p.lstrip('/')
        _cache[p] = hashlib.sha256(f.read_bytes()).hexdigest()[:8] if f.exists() else None
    return _cache[p]

def sub(m):
    v = ver(m.group(2))
    return m.group(1) + m.group(2) + (f'?v={v}' if v else '') + m.group(3)

changed = 0
for f in sorted(ROOT.rglob('*.html')):
    if 'node_modules' in f.parts: continue
    s = f.read_text(encoding='utf-8')
    t = PAT.sub(sub, s)
    if t != s:
        f.write_text(t, encoding='utf-8'); changed += 1
        print('stamped', f.relative_to(ROOT))
print(f'[stamp_assets] {changed} file(s) changed')
