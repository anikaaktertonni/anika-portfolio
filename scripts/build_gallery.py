#!/usr/bin/env python3
"""Build the gallery wall for gallery.html.

Single source of truth: scripts/gallery-moments.json
  - "solo_order": the portraits shown as big tiles (in this order). Each big tile
    is followed by 4 small ones in the "all" view (the phone layout the owner approved).
  - "moments": one object per photo:
      img    file name in /images/gallery/ without .webp (required)
      src    optional: original lives at /images/<src>.webp instead
      tall   true for portrait photos
      date, title, cap (handwritten caption), text (lightbox story)
      cat    me | clubs | campus | work   (filter chips)
      story  optional blog slug for the "read the story" link

To add a photo: drop name.webp (max ~1200px wide) in /images/gallery/, add an
entry to gallery-moments.json, then run:  python3 scripts/build_gallery.py
The script makes 320/640/1080 WebP variants, rewrites the wall between the
GALLERY:WALL markers and the ImageGallery JSON-LD between the GALLERY:LD markers.
"""
import html
import json
import os
import re
import sys

from PIL import Image

# ============================================================================
#  PHOTO SIZES: mark photos by their "img" name (see gallery-moments.json)
#
#  hero  = full-width feature box. Desktop: a 16:9 box across the whole album,
#          the WHOLE photo shown uncropped and centred, sides filled with a soft
#          blurred copy of the same photo. Phone: full width, natural shape.
#          Uses the original full-quality file.
#  large = bigger than the normal big tiles. Desktop: two columns wide, with the
#          next small photos stacked beside it. Phone: full width. Uncropped.
#  (anything else: normal tile; portraits listed in "solo_order" in the JSON
#   are the big portrait tiles on phones.)
# ============================================================================
FEATURE = {
    'hero': ['evening-event', 'rotaract-womens-day'],
    'large': ['anika-hero-sm', 'blue-saree', 'teal-saree', 'beach-hibiscus', 'beach-red-dress', 'rooftop-sunset-friends'],
}

#  ORDER PINS: photos forced to the very start or the very end of the album
#  ("all" view), in the order listed. Everything else keeps the normal rhythm.
PIN = {
    'first': ['evening-event'],
    'last': ['rotaract-womens-day'],
}

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = 'https://anikatonni.vercel.app'
GAL = os.path.join(ROOT, 'images', 'gallery')
PAGE = os.path.join(ROOT, 'gallery.html')
DATA = os.path.join(ROOT, 'scripts', 'gallery-moments.json')
WIDTHS = (320, 640, 1080)
QUALITY = 72
TAPES = ['#cbb8ef', '#f2a7c3', '#f6ecc2', '#d7eee2', '#d3dbf7']
CATS = {'me': 'just me', 'clubs': 'clubs & service', 'campus': 'campus', 'work': 'work & awards'}
MONTHS = {m: m.capitalize() for m in 'jan feb mar apr may jun jul aug sep oct nov dec'.split()}


def esc(s):
    return html.escape(str(s), quote=True)


def original_path(m):
    if m.get('src'):
        return os.path.join(ROOT, 'images', m['src'] + '.webp'), '/images/' + m['src'] + '.webp'
    return os.path.join(GAL, m['img'] + '.webp'), '/images/gallery/' + m['img'] + '.webp'


def variants(m):
    """Make missing variants; return [(url, w, h)] smallest first."""
    path, url = original_path(m)
    im = Image.open(path)
    ow, oh = im.size
    base = m.get('src') or m['img']
    out = []
    for w in WIDTHS:
        if w >= ow:
            continue
        h = round(oh * w / ow)
        vp = os.path.join(GAL, f'{base}-{w}.webp')
        if not os.path.exists(vp) or os.path.getmtime(vp) < os.path.getmtime(path):
            im.convert('RGB').resize((w, h), Image.LANCZOS).save(vp, 'WEBP', quality=QUALITY, method=6)
        out.append((f'/images/gallery/{base}-{w}.webp', w, h))
    if ow <= WIDTHS[-1]:
        out.append((url, ow, oh))
    return out


def nice_date(d):
    return ' '.join(MONTHS.get(p, p) for p in d.split())


def alt_text(m):
    sentences = re.split(r'(?<=[.!?])\s+', m['text'].strip())
    desc = sentences[0]
    if len(desc) < 50 and len(sentences) > 1:
        desc += ' ' + sentences[1]
    who = '' if 'Anika' in m['title'] else 'Anika Akter Toni, '
    return f"{who}{m['title']} ({nice_date(m['date'])}): {desc}"


def kind(m):
    if m['img'] in FEATURE['hero']:
        return 'hero'
    if m['img'] in FEATURE['large']:
        return 'large'
    return ''


def order_all(moments, solo):
    pinned = set(PIN['first']) | set(PIN['last'])
    by = {m['img']: m for m in moments}
    first = [by[k] for k in PIN['first'] if k in by]
    last = [by[k] for k in PIN['last'] if k in by]
    moments = [m for m in moments if m['img'] not in pinned]
    wide = lambda m: m['img'] in solo or kind(m)
    solos = [m for m in moments if wide(m)]
    solos.sort(key=lambda m: solo.index(m['img']) if m['img'] in solo else len(solo))
    rest = [m for m in moments if not wide(m)]
    out = first
    for s in solos:
        out.append(s)
        out.extend(rest[:4])
        rest = rest[4:]
    out.extend(rest)
    return out + last


def tile(m, i, solo, eager):
    vs = variants(m)
    feat = kind(m)
    big = m['img'] in solo or bool(feat)
    rot = (1 if i % 2 else -1) * (1 + (i % 3) * 0.8)
    rot = round(rot, 1)
    srcset = ', '.join(f'{u} {w}w' for u, w, _ in vs)
    if big:
        sizes = '(max-width: 700px) 92vw, (max-width: 1100px) 42vw, 340px'
        src = next((u for u, w, _ in vs if w >= 640), vs[-1][0])
    else:
        sizes = '(max-width: 700px) 45vw, (max-width: 1100px) 42vw, 340px'
        src = next((u for u, w, _ in vs if w >= 320), vs[-1][0])
    full_u, full_w, full_h = vs[-1]
    o_path, o_url = original_path(m)
    ow, oh = Image.open(o_path).size
    if feat:
        # features: full quality, never cropped
        if ow > full_w:
            vs = vs + [(o_url, ow, oh)]
            srcset = ', '.join(f'{u} {w}w' for u, w, _ in vs)
        full_u, full_w, full_h = o_url, ow, oh
        if feat == 'hero':
            src, srcset, sizes = o_url, '', ''
        else:
            sizes = '(max-width: 700px) 92vw, 760px'
            src = next((u for u, w, _ in vs if w >= 1080), o_url)
    pw, ph = next(((w, h) for u, w, h in vs if u == src), (full_w, full_h))
    cls = 'moment rv' + (' tall' if m.get('tall') else '') + (' big' if big else '') + (f' feat feat-{feat}' if feat else '')
    load = 'loading="eager" fetchpriority="high"' if i == 0 else ('loading="eager"' if eager else 'loading="lazy"')
    data = {
        'cat': m['cat'], 'title': m['title'], 'date': m['date'], 'text': m['text'],
        'full': full_u, 'w': full_w, 'h': full_h,
    }
    if m.get('story'):
        data['story'] = m['story']
    if m['img'] in PIN['last']:
        data['pin'] = 'last'
    attrs = ' '.join(f'data-{k}="{esc(v)}"' for k, v in data.items())
    set_attr = f' srcset="{esc(srcset)}" sizes="{sizes}"' if srcset else ''
    pic_style = f' style="aspect-ratio:{ow}/{oh}"' if feat == 'large' else ''
    bg = f'<img class="bg" src="{esc(src)}" alt="" aria-hidden="true" {load} decoding="async">' if feat == 'hero' else ''
    return (
        f'<a class="{cls}" id="m-{esc(m["img"])}" href="{esc(full_u)}" data-i="{i}" {attrs} style="rotate:{rot}deg">'
        f'<figure class="polaroid"><span class="tape" aria-hidden="true" style="top:-12px;left:50%;translate:-50% 0;rotate:{round(-rot * 2, 1)}deg;background:{TAPES[i % len(TAPES)]}"></span>'
        f'<span class="pic"{pic_style}>{bg}<img class="ph" src="{esc(src)}"{set_attr} width="{pw}" height="{ph}" alt="{esc(alt_text(m))}" {load} decoding="async"></span>'
        f'<figcaption><span class="date">{esc(m["date"])}</span><span class="cap">{esc(m["cap"])}</span></figcaption></figure></a>'
    )


def json_ld(ordered):
    media = []
    for m in ordered:
        vs = variants(m)
        if kind(m):
            o_path, o_url = original_path(m)
            ow, oh = Image.open(o_path).size
            if ow > vs[-1][1]:
                vs = vs + [(o_url, ow, oh)]
        media.append({
            '@type': 'ImageObject',
            'contentUrl': SITE + vs[-1][0],
            'thumbnailUrl': SITE + vs[0][0],
            'width': vs[-1][1],
            'height': vs[-1][2],
            'name': m['title'],
            'caption': f"{m['title']}: {m['text']}",
            'creator': {'@id': SITE + '/#person'},
            'creditText': 'Anika Akter Toni',
            'url': f"{SITE}/gallery#m-{m['img']}",
        })
    ld = {
        '@context': 'https://schema.org',
        '@type': 'ImageGallery',
        '@id': SITE + '/gallery#gallery',
        'name': 'Little moments: the photo album of Anika Akter Toni',
        'description': 'Photos from Anika Akter Toni\'s journey: Rotaract and Leo Club service, BUBT campus events, YSSE, TEDxUttara, ICL and personal moments.',
        'url': SITE + '/gallery',
        'author': {'@id': SITE + '/#person'},
        'about': {'@id': SITE + '/#person'},
        'numberOfItems': len(media),
        'associatedMedia': media,
    }
    return '<script type="application/ld+json">\n' + json.dumps(ld, ensure_ascii=False, indent=1).replace('</', '<\\/') + '\n</script>'


def replace_between(text, name, body):
    pat = re.compile(rf'(<!-- GALLERY:{name} START -->)(.*?)(<!-- GALLERY:{name} END -->)', re.S)
    if not pat.search(text):
        sys.exit(f'markers GALLERY:{name} not found in gallery.html')
    return pat.sub(lambda mo: mo.group(1) + '\n' + body + '\n' + mo.group(3), text, count=1)


def main():
    data = json.load(open(DATA, encoding='utf-8'))
    solo = data['solo_order']
    moments = data['moments']
    names = {m['img'] for m in moments}
    for lst in list(FEATURE.values()) + list(PIN.values()):
        for k in lst:
            if k not in names:
                sys.exit(f'unknown photo name in FEATURE/PIN: {k}')
    for m in moments:
        assert m['cat'] in CATS, m
        for k in ('title', 'cap', 'text'):
            if '\u2014' in m[k] or '\u2013' in m[k]:
                sys.exit(f'dash found in {m["img"]}.{k}: use a comma or hyphen')
    ordered = order_all(moments, solo)
    wall = '\n'.join(tile(m, i, solo, i < 3) for i, m in enumerate(ordered))
    page = open(PAGE, encoding='utf-8').read()
    page = replace_between(page, 'WALL', wall)
    page = replace_between(page, 'LD', json_ld(ordered))
    counts = {k: sum(1 for m in moments if m['cat'] == k) for k in CATS}
    chips = [f'<button type="button" class="chip" data-f="all" aria-pressed="true">all <span class="n">{len(moments)}</span></button>']
    for k in ('clubs', 'campus', 'work', 'me'):
        chips.append(f'<button type="button" class="chip" data-f="{k}" aria-pressed="false">{esc(CATS[k])} <span class="n">{counts[k]}</span></button>')
    page = replace_between(page, 'CHIPS', '\n'.join(chips))
    open(PAGE, 'w', encoding='utf-8').write(page)
    print(f'gallery: {len(ordered)} moments, counts {counts}')


if __name__ == '__main__':
    main()
