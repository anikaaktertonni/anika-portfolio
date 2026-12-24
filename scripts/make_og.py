#!/usr/bin/env python3
"""Generate branded 1200x630 share images (Open Graph / Twitter cards).

    python3 scripts/make_og.py            # every blog post + every page
    python3 scripts/make_og.py --missing  # only images that do not exist yet
    python3 scripts/make_og.py quality-vs-cost page-about   # just these

Output:
    images/og/<post-slug>.jpg   one per blog post (title + category from the post)
    images/og/page-<name>.jpg   one per main page (see PAGES below)

Needs Pillow and fontTools (pip install pillow fonttools) and the Fraunces,
Inter and Caveat fonts from npm:

    npm i --prefix /tmp/ogfonts @fontsource/fraunces @fontsource/inter @fontsource/caveat

The .woff files are converted to .ttf once into ~/.cache/anika-og-fonts.
Set OG_FONT_DIR to point at another "@fontsource" folder if needed.
"""
import hashlib
import html
import os
import re
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
BLOG = ROOT / "blog"
OUT = ROOT / "images" / "og"
STICKERS = ROOT / "images" / "stickers"
W, H = 1200, 630
SITE_LABEL = "Anika Akter Toni  ·  anikatonni.vercel.app"

# brand colours (from css/style.css)
INK = (44, 35, 64)
INK_SOFT = (77, 66, 102)
VIOLET = (122, 88, 194)
VIOLET_DEEP = (91, 63, 160)
LAVENDER = (203, 184, 239)
LILAC = (231, 221, 248)
BLUSH = (247, 217, 230)
ROSE = (201, 87, 138)
PAPER = (253, 250, 255)

# stickers that work well large (ICL one left out: the site is about her, not the employer;
# evening and red-dress are narrow or turned away, so they are not used)
STICKER_POOL = ["rose", "teal", "skyblue", "palace", "bouquet", "report", "hibiscus"]

PAGES = {
    # name: (kicker, title, sticker)
    "home": ("marketer · storyteller · dhaka", "Hi, I'm Anika. I help brands tell stories that feel human.", "rose"),
    "about": ("the about page", "Soft, kind and quietly ambitious: the longer version", "teal"),
    "experience": ("experience", "Work, lead, repeat: from the production floor to client meetings", "report"),
    "certificates": ("certificates", "Certificates, awards and the courses that shaped me", "skyblue"),
    "gallery": ("gallery", "Moments from clubs, campus, events and work", "palace"),
    "contact": ("say hi", "Let's talk marketing, brands and good ideas", "bouquet"),
    "projects": ("projects", "Work, in short, plus a few things just for fun", "hibiscus"),
    "borahae-catch": ("mini game", "Borahae Catch: catch the purple hearts", "palace"),
    "memory-match": ("mini game", "Purple Memory Match: flip, match, smile", "teal"),
    "lavender-rush": ("3D runner game", "Lavender Rush: run, little bear, run", "rose"),
    "blog": ("the notebook", "Thoughts, written down: marketing, careers and campus notes", "rose"),
}


# ------------------------------------------------------------------ fonts
FONT_FILES = {
    "serif": ("fraunces", "fraunces-latin-500-normal.woff"),
    "serif_italic": ("fraunces", "fraunces-latin-400-italic.woff"),
    "sans": ("inter", "inter-latin-500-normal.woff"),
    "sans_bold": ("inter", "inter-latin-700-normal.woff"),
    "hand": ("caveat", "caveat-latin-700-normal.woff"),
}


def font_dirs():
    env = os.environ.get("OG_FONT_DIR")
    cands = [Path(env)] if env else []
    cands += [ROOT / "node_modules" / "@fontsource", Path("/tmp/ogfonts/node_modules/@fontsource")]
    return [c for c in cands if c.is_dir()]


def font_path(key):
    family, fname = FONT_FILES[key]
    cache = Path.home() / ".cache" / "anika-og-fonts"
    ttf = cache / fname.replace(".woff", ".ttf")
    if ttf.exists():
        return ttf
    for d in font_dirs():
        src = d / family / "files" / fname
        if src.exists():
            from fontTools.ttLib import TTFont
            cache.mkdir(parents=True, exist_ok=True)
            f = TTFont(str(src))
            f.flavor = None
            f.save(str(ttf))
            return ttf
    raise SystemExit(
        f"[make_og] font {fname} not found. Run:\n"
        "  npm i --prefix /tmp/ogfonts @fontsource/fraunces @fontsource/inter @fontsource/caveat"
    )


_fonts = {}


def font(key, size):
    k = (key, size)
    if k not in _fonts:
        _fonts[k] = ImageFont.truetype(str(font_path(key)), size)
    return _fonts[k]


# ------------------------------------------------------------------ helpers
def strip_emoji(s):
    s = re.sub(r"[\U00010000-\U0010FFFF\u2600-\u27BF\uFE0F\u200D]", "", s)
    return re.sub(r"\s+", " ", s).strip()


def wrap(draw, text, fnt, max_w):
    words, lines, cur = text.split(), [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if draw.textlength(t, font=fnt) <= max_w or not cur:
            cur = t
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def fit_title(draw, text, max_w, max_h):
    for size in range(72, 38, -2):
        fnt = font("serif", size)
        lines = wrap(draw, text, fnt, max_w)
        lh = int(size * 1.14)
        if len(lines) <= 4 and lh * len(lines) <= max_h:
            return fnt, lines, lh
    fnt = font("serif", 40)
    lines = wrap(draw, text, fnt, max_w)[:4]
    lines[-1] = lines[-1].rstrip(".,:;") + "..."
    return fnt, lines, 46


def heart(draw, cx, cy, r, fill):
    # two circles + a triangle: a tiny purple heart
    draw.ellipse((cx - r, cy - r, cx, cy), fill=fill)
    draw.ellipse((cx, cy - r, cx + r, cy), fill=fill)
    draw.polygon([(cx - r * 0.98, cy - r * 0.32), (cx + r * 0.98, cy - r * 0.32), (cx, cy + r * 1.05)], fill=fill)


def sparkle(draw, cx, cy, r, fill):
    k = r * 0.28
    draw.polygon([(cx, cy - r), (cx + k, cy - k), (cx + r, cy), (cx + k, cy + k),
                  (cx, cy + r), (cx - k, cy + k), (cx - r, cy), (cx - k, cy - k)], fill=fill)


def background():
    # diagonal lavender -> blush gradient
    base = Image.new("RGB", (W, H), PAPER)
    big = W + H
    grad = Image.linear_gradient("L").resize((big, big)).rotate(60, resample=Image.BICUBIC)
    grad = grad.crop(((big - W) // 2, (big - H) // 2, (big - W) // 2 + W, (big - H) // 2 + H))
    a = Image.new("RGB", (W, H), (241, 233, 252))
    b = Image.new("RGB", (W, H), (251, 230, 240))
    base = Image.composite(b, a, grad)
    # soft blobs (blur only the mask so edges never go grey)
    for box, col, a in (((760, 40, 1260, 540), LAVENDER, 150), ((-160, 430, 260, 830), BLUSH, 200), ((980, -120, 1280, 160), BLUSH, 170)):
        mask = Image.new("L", (W, H), 0)
        ImageDraw.Draw(mask).ellipse(box, fill=a)
        mask = mask.filter(ImageFilter.GaussianBlur(60))
        layer = Image.new("RGBA", (W, H), col + (255,))
        layer.putalpha(mask)
        base = Image.alpha_composite(base.convert("RGBA"), layer)
    # notebook ruling + margin line
    lines = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(lines)
    for y in range(78, H, 38):
        d.line((0, y, W, y), fill=VIOLET + (22,), width=1)
    d.line((52, 0, 52, H), fill=ROSE + (70,), width=2)
    return Image.alpha_composite(base, lines)


def sticker_layer(name, height=500):
    path = STICKERS / f"{name}.webp"
    im = Image.open(path).convert("RGBA")
    scale = height / im.height
    im = im.resize((max(1, int(im.width * scale)), height), Image.LANCZOS)
    im = im.filter(ImageFilter.UnsharpMask(radius=1.2, percent=60, threshold=2))
    return im


def pick_sticker(slug):
    h = int(hashlib.md5(slug.encode()).hexdigest(), 16)
    return STICKER_POOL[h % len(STICKER_POOL)]


def render(kicker, title, sticker, out_path, eyebrow="from Anika's notebook"):
    img = background()
    d = ImageDraw.Draw(img)

    # sticker of Anika, bottom right, with a soft shadow + backing circle
    st = sticker_layer(sticker, 520)
    sx = W - st.width - 46
    sx = max(sx, 780)
    sy = H - st.height + 6
    circle = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    cd = ImageDraw.Draw(circle)
    ccx, ccy, cr = sx + st.width // 2, sy + st.height // 2 + 40, 230
    cd.ellipse((ccx - cr, ccy - cr, ccx + cr, ccy + cr), fill=(255, 255, 255, 120), outline=LAVENDER + (255,), width=3)
    img = Image.alpha_composite(img, circle)
    smask = Image.new("L", (W, H), 0)
    smask.paste(st.split()[-1].point(lambda v: int(v * 0.30)), (sx + 10, sy + 12))
    shadow = Image.new("RGBA", (W, H), VIOLET_DEEP + (255,))
    shadow.putalpha(smask.filter(ImageFilter.GaussianBlur(12)))
    img = Image.alpha_composite(img, shadow)
    img.alpha_composite(st, (sx, sy))
    d = ImageDraw.Draw(img)

    # decorations
    heart(d, min(ccx + cr - 30, W - 40), ccy - cr + 30, 18, ROSE)
    heart(d, min(ccx + cr - 4, W - 26), ccy - cr + 96, 12, VIOLET)
    sparkle(d, ccx - cr + 40, ccy - cr - 4, 16, VIOLET)
    sparkle(d, ccx - cr + 4, ccy + 70, 10, ROSE)

    left, text_w = 92, min(sx - 92 - 36, 700)

    # eyebrow in handwriting
    d.text((left, 58), eyebrow, font=font("hand", 40), fill=ROSE)

    # category pill
    kick = strip_emoji(kicker).upper()
    kf = font("sans_bold", 19)
    kw = d.textlength(kick, font=kf, features=None)
    spacing = 2.2
    kw += spacing * (len(kick) - 1)
    py = 122
    d.rounded_rectangle((left, py, left + kw + 36, py + 40), radius=20, fill=(255, 255, 255), outline=LAVENDER, width=2)
    x = left + 18
    for ch in kick:
        d.text((x, py + 9), ch, font=kf, fill=VIOLET_DEEP)
        x += d.textlength(ch, font=kf) + spacing

    # title
    title = strip_emoji(title)
    top, bottom = 190, H - 110
    fnt, lines, lh = fit_title(d, title, text_w, bottom - top)
    block_h = lh * len(lines)
    y = top + max(0, (bottom - top - block_h) // 2 - 10)
    for ln in lines:
        d.text((left, y), ln, font=fnt, fill=INK)
        y += lh
    # hand-drawn underline under the last line
    last_w = d.textlength(lines[-1], font=fnt)
    uy = y + 4
    pts = [(left + i * last_w / 24, uy + (5 if i % 2 else 0) * 0.6) for i in range(25)]
    d.line(pts, fill=LAVENDER, width=5, joint="curve")

    # footer: name + url
    heart(d, left + 10, H - 56, 12, VIOLET)
    d.text((left + 32, H - 72), SITE_LABEL, font=font("sans", 24), fill=VIOLET_DEEP)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    img.convert("RGB").save(out_path, "JPEG", quality=86, optimize=True, progressive=True)
    return out_path


# ------------------------------------------------------------------ inputs
def post_info(path):
    raw = path.read_text(encoding="utf-8")
    h1 = re.search(r"<h1[^>]*>(.*?)</h1>", raw, re.S)
    sec = re.search(r'<meta property="article:section" content="([^"]*)"', raw)
    title = html.unescape(re.sub(r"<[^>]+>", "", h1.group(1))).strip() if h1 else path.stem
    cat = html.unescape(sec.group(1)) if sec else "notes"
    return title, cat


def post_files():
    return [f for f in sorted(BLOG.glob("*.html")) if f.name != "index.html" and not f.name.startswith("_")]


def make_post(path, missing_only=False):
    slug = path.stem
    out = OUT / f"{slug}.jpg"
    if missing_only and out.exists():
        return None
    title, cat = post_info(path)
    return render(cat, title, pick_sticker(slug), out)


# pages whose card uses a real screenshot of the page instead of a sticker
GAME_SHOTS = {
    "lavender-rush": (ROOT / "images" / "projects" / "lavender-rush.webp", "Lavender Rush",
                      "a 3D runner: hearts, Mochi, walls to break and four bosses"),
}


def render_game(shot, title, sub, kicker, out_path):
    """Full bleed game screenshot with a soft violet wash and the title on the left."""
    bg = Image.open(shot).convert("RGB")
    sc = max(W / bg.width, H / bg.height)
    bg = bg.resize((int(bg.width * sc + 0.5), int(bg.height * sc + 0.5)), Image.LANCZOS)
    left, top = (bg.width - W) // 2, (bg.height - H) // 2
    img = bg.crop((left, top, left + W, top + H)).convert("RGBA")
    # left to right wash so the type always reads
    wash = Image.new("L", (W, 1))
    for x in range(W):
        t = max(0.0, 1 - x / (W * 0.62))
        wash.putpixel((x, 0), int(225 * t ** 1.35))
    wash = wash.resize((W, H))
    layer = Image.new("RGBA", (W, H), (36, 22, 66, 255))
    layer.putalpha(wash)
    img = Image.alpha_composite(img, layer)
    d = ImageDraw.Draw(img)
    x0 = 72
    d.text((x0, 62), "anika's corner", font=font("hand", 42), fill=(247, 201, 220))
    kick = strip_emoji(kicker).upper()
    kf = font("sans_bold", 19)
    kw = sum(d.textlength(ch, font=kf) + 2.2 for ch in kick)
    d.rounded_rectangle((x0, 128, x0 + kw + 34, 168), radius=20, fill=(255, 255, 255))
    cx = x0 + 17
    for ch in kick:
        d.text((cx, 137), ch, font=kf, fill=VIOLET_DEEP)
        cx += d.textlength(ch, font=kf) + 2.2
    words = title.split(" ", 1)
    tf, tf_i = font("serif", 104), font("serif_italic", 104)
    d.text((x0, 196), words[0], font=tf, fill=(255, 255, 255))
    if len(words) > 1:
        d.text((x0, 304), words[1], font=tf_i, fill=(216, 180, 254))
    y = 440
    for ln in wrap(d, sub, font("sans", 30), 560):
        d.text((x0, y), ln, font=font("sans", 30), fill=(241, 234, 253))
        y += 40
    heart(d, x0 + 10, H - 52, 12, (247, 168, 200))
    d.text((x0 + 32, H - 68), SITE_LABEL, font=font("sans", 24), fill=(241, 234, 253))
    out_path.parent.mkdir(parents=True, exist_ok=True)
    img.convert("RGB").save(out_path, "JPEG", quality=86, optimize=True, progressive=True)
    return out_path


def make_page(name, missing_only=False):
    out = OUT / f"page-{name}.jpg"
    if missing_only and out.exists():
        return None
    kicker, title, sticker = PAGES[name]
    if name in GAME_SHOTS and GAME_SHOTS[name][0].exists():
        shot, t, sub = GAME_SHOTS[name]
        return render_game(shot, t, sub, kicker, out)
    eyebrow = "from Anika's notebook" if name == "blog" else "anika's corner"
    return render(kicker, title, sticker, out, eyebrow=eyebrow)


def main(argv):
    missing = "--missing" in argv
    names = [a for a in argv if not a.startswith("--")]
    made = []
    for f in post_files():
        if names and f.stem not in names:
            continue
        r = make_post(f, missing)
        if r:
            made.append(r)
    for n in PAGES:
        if names and f"page-{n}" not in names:
            continue
        r = make_page(n, missing)
        if r:
            made.append(r)
    for m in made:
        print(f"[make_og] wrote {m.relative_to(ROOT)} ({m.stat().st_size // 1024} KB)")
    if not made:
        print("[make_og] nothing to do")


if __name__ == "__main__":
    main(sys.argv[1:])
