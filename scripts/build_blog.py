#!/usr/bin/env python3
"""Build the blog's generated files from the posts in blog/*.html.

Run from anywhere:  python3 scripts/build_blog.py

It reads every post (skipping blog/index.html and files starting with "_";
the starter template lives at scripts/_post-template.html) and regenerates,
idempotently:
  - blog/<slug>.html    head: robots index,follow + og/twitter/JSON-LD image
                        pointing at images/og/<slug>.jpg; hero fallback class;
                        share bar, author box, "follow along" box, prev/next
                        and 3 related posts between
                        <!-- POST-EXTRAS:START --> / <!-- POST-EXTRAS:END -->
  - blog/posts.json     (newest first; used by /js/blog.js)
  - blog/feed.xml       (RSS 2.0)
  - blog/index.html     cards between <!-- POSTS:START --> / <!-- POSTS:END -->,
                        JSON-LD between <!-- BLOG-JSONLD:START --> / <!-- BLOG-JSONLD:END -->,
                        count between <!-- POSTCOUNT:START --> / <!-- POSTCOUNT:END -->
  - index.html          3 newest cards between <!-- HOME-POSTS:START --> / <!-- HOME-POSTS:END -->
  - sitemap.xml         only the block between <!-- BLOG-URLS:START --> /
                        <!-- BLOG-URLS:END --> is rewritten (/blog + every post
                        with real <lastmod> and <image:image>); the rest is kept

Missing share images are generated with scripts/make_og.py when Pillow is
installed. Exits non-zero if any post is skipped or invalid.
"""
import email.utils
import datetime as dt
import html
import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import quote
from xml.sax.saxutils import escape as xml_escape

ROOT = Path(__file__).resolve().parent.parent
BLOG = ROOT / "blog"
SITE = "https://anikatonni.vercel.app"
BLOG_TITLE = "Anika's notebook"
BLOG_DESC = "Notes on marketing, B2B, careers, campus clubs and learning by Anika Akter Toni, a marketer from Dhaka, Bangladesh."
DHAKA = dt.timezone(dt.timedelta(hours=6))
FALLBACK_IMG = "/images/blog/default.svg"
OG_DIR = ROOT / "images" / "og"
LINKEDIN = "https://www.linkedin.com/in/anikaaktertonni"
PLACEHOLDER = re.compile(r"\{\{[^{}\n]{1,80}\}\}")
ROBOTS = "index, follow, max-image-preview:large"
MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split()


class PostParser(HTMLParser):
    """Collects the bits of a post we need, without any third-party parser."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.meta = {}          # name/property -> content (first wins)
        self.tags_meta = []     # article:tag values
        self.canonical = None
        self.data_tags = None
        self.data_slug = None
        self.datetime = None
        self._capture = None    # which text block we are inside
        self._depth = 0
        self.text = {"h1": "", "postcat": "", "dek": "", "meta": "", "credit": ""}
        self.hero_alt = None

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        cls = (a.get("class") or "").split()
        if tag == "meta":
            key = a.get("property") or a.get("name")
            if key:
                if key == "article:tag":
                    self.tags_meta.append(a.get("content", ""))
                self.meta.setdefault(key, a.get("content", ""))
        elif tag == "link" and a.get("rel") == "canonical":
            self.canonical = a.get("href")
        elif tag == "article" and "data-tags" in a and self.data_tags is None:
            self.data_tags = a.get("data-tags")
            self.data_slug = a.get("data-slug")
        elif tag == "time" and self.datetime is None and a.get("datetime"):
            self.datetime = a.get("datetime")
        elif tag == "img" and self.hero_alt is None and self._in_hero:
            self.hero_alt = a.get("alt")

        if tag == "figure" and "post-hero" in cls:
            self._in_hero = True

        if self._capture:
            self._depth += 1
            return
        target = None
        if tag == "h1" and not self.text["h1"]:
            target = "h1"
        elif tag == "p" and "post-cat" in cls and not self.text["postcat"]:
            target = "postcat"
        elif tag == "p" and "dek" in cls and not self.text["dek"]:
            target = "dek"
        elif tag == "p" and "meta" in cls and not self.text["meta"]:
            target = "meta"
        elif tag == "figcaption" and self._in_hero and not self.text["credit"]:
            target = "credit"
        if target:
            self._capture = target
            self._depth = 1

    _in_hero = False

    def handle_startendtag(self, tag, attrs):
        # void elements written as <meta ... /> etc. must not change depth
        cap, self._capture = self._capture, None
        self.handle_starttag(tag, attrs)
        self._capture = cap

    def handle_endtag(self, tag):
        if tag == "figure":
            self._in_hero = False
        if self._capture:
            self._depth -= 1
            if self._depth <= 0:
                self._capture = None

    def handle_data(self, data):
        if self._capture:
            self.text[self._capture] += data


VOID = {"meta", "link", "img", "br", "hr", "input", "source", "wbr"}


class SafePostParser(PostParser):
    """Void tags never get an end tag, so they must not bump the depth counter."""

    def handle_starttag(self, tag, attrs):
        if tag in VOID and self._capture:
            cap, self._capture = self._capture, None
            super().handle_starttag(tag, attrs)
            self._capture = cap
            return
        super().handle_starttag(tag, attrs)


def clean(s):
    return re.sub(r"\s+", " ", (s or "")).strip()


def thumb_url(url):
    """Smaller crop of the hero for cards (Unsplash only)."""
    if "images.unsplash.com" in url:
        u = re.sub(r"([?&])w=\d+", r"\1w=800", url)
        u = re.sub(r"([?&])h=\d+", r"\1h=450", u)
        return u
    return url


def human_date(d):
    return f"{MONTHS[d.month - 1]} {d.year}"


def og_path(slug):
    return OG_DIR / f"{slug}.jpg"


def og_url(slug):
    return f"{SITE}/images/og/{slug}.jpg"


def parse_post(path):
    raw = path.read_text(encoding="utf-8")
    ph = PLACEHOLDER.search(raw)
    if ph:
        return None, f"still has a placeholder {ph.group(0)}"
    p = SafePostParser()
    p.feed(raw)
    m = p.meta
    canonical = p.canonical or m.get("og:url") or ""
    slug = canonical.rstrip("/").rsplit("/", 1)[-1] if canonical else ""
    slug = slug or p.data_slug or path.stem
    if slug != path.stem:
        return None, f"canonical slug '{slug}' does not match the file name '{path.stem}'"
    if p.data_slug and p.data_slug != path.stem:
        return None, f"data-slug '{p.data_slug}' does not match the file name '{path.stem}'"
    title = clean(p.text["h1"]) or clean(m.get("og:title"))
    date_s = (p.datetime or m.get("article:published_time") or "")[:10]
    try:
        date = dt.date.fromisoformat(date_s)
    except ValueError:
        return None, "no valid <time datetime> / article:published_time"
    mod_s = (m.get("article:modified_time") or "")[:10]
    try:
        modified = max(dt.date.fromisoformat(mod_s), date)
    except ValueError:
        modified = date
    if not title:
        return None, "no <h1>"
    for block in re.findall(r'<script type="application/ld\+json">(.*?)</script>', raw, re.S):
        try:
            json.loads(block)
        except ValueError as err:
            return None, f"JSON-LD is not valid JSON ({err})"
    mins = re.search(r"(\d+)\s*min", p.text["meta"])
    category = clean(m.get("article:section")) or "Notes"
    postcat = clean(p.text["postcat"])
    emoji = postcat.split(" ", 1)[0] if postcat else ""
    if emoji and emoji.isascii():  # no emoji there, just the word
        emoji = ""
    tags_src = p.data_tags if p.data_tags is not None else ",".join(p.tags_meta)
    tags = [t.strip().lower() for t in tags_src.split(",") if t.strip()]
    hero = re.search(r'<figure class="post-hero">\s*<img[^>]*\ssrc="([^"]+)"', raw)
    image = html.unescape(hero.group(1)) if hero else (m.get("og:image") or FALLBACK_IMG)
    if "/images/og/" in image:  # never use the share card as the card thumbnail
        image = FALLBACK_IMG
    alt = p.hero_alt or m.get("og:image:alt") or title
    desc = clean(m.get("description"))
    dek = clean(p.text["dek"])
    credit = clean(p.text["credit"])
    credit = re.sub(r"^photo:\s*", "", credit, flags=re.I)
    credit = re.sub(r"\s+on unsplash$", "", credit, flags=re.I)
    if credit.lower() == "unsplash":
        credit = ""
    return {
        "slug": slug,
        "url": f"/blog/{slug}",
        "permalink": f"{SITE}/blog/{slug}",
        "title": title,
        "description": desc,
        "excerpt": dek or desc,
        "date": date.isoformat(),
        "modified": modified.isoformat(),
        "date_human": human_date(date),
        "minutes": int(mins.group(1)) if mins else None,
        "category": category,
        "emoji": emoji,
        "tags": tags,
        "image": image,
        "thumb": thumb_url(image),
        "alt": clean(alt),
        "photographer": credit,
        "og_image": og_url(slug),
        "file": path.name,
    }, None


def collect():
    posts, skipped = [], []
    for f in sorted(BLOG.glob("*.html")):
        if f.name == "index.html" or f.name.startswith("_"):
            continue
        post, why = parse_post(f)
        if post:
            posts.append(post)
        else:
            skipped.append((f.name, why))
    seen = {}
    for p in posts:
        if p["slug"] in seen:
            raise SystemExit(f"[build_blog] duplicate slug '{p['slug']}' in {seen[p['slug']]} and {p['file']}")
        seen[p["slug"]] = p["file"]
    posts.sort(key=lambda x: (x["date"], x["slug"]), reverse=True)
    return posts, skipped


def ensure_og_images(posts):
    """Make share images for posts that have none yet (needs Pillow)."""
    missing = [p for p in posts if not og_path(p["slug"]).exists()]
    if not missing:
        return
    try:
        sys.path.insert(0, str(Path(__file__).resolve().parent))
        import make_og  # noqa: E402
    except ImportError as err:
        print(f"  WARNING: cannot make share images ({err}); run scripts/make_og.py", file=sys.stderr)
        return
    for p in missing:
        make_og.make_post(BLOG / p["file"])
        print(f"  made     images/og/{p['slug']}.jpg")


def share_image(p):
    return p["og_image"] if og_path(p["slug"]).exists() else (p["image"] if p["image"].startswith("http") else SITE + p["image"])


# ---------------------------------------------------------------- writers
def write_if_changed(path, text):
    old = path.read_text(encoding="utf-8") if path.exists() else None
    if old != text:
        path.write_text(text, encoding="utf-8")
        return True
    return False


def replace_between(text, start, end, inner, file_label):
    pat = re.compile(re.escape(start) + r".*?" + re.escape(end), re.S)
    if not pat.search(text):
        raise SystemExit(f"[build_blog] markers {start} ... {end} not found in {file_label}")
    return pat.sub(lambda _: start + inner + end, text, count=1)


def e(s):
    return html.escape(str(s), quote=True)


def index_card(p, indent="          ", reveal=True):
    meta = f"{p['date_human']} · {p['minutes']} min read · {p['category'].lower()}" if p["minutes"] else f"{p['date_human']} · {p['category'].lower()}"
    return (
        f'{indent}<a class="post-card{" rv" if reveal else ""}" href="{e(p["url"])}" data-tags="{e(",".join(p["tags"]))}" data-category="{e(p["category"].lower())}">'
        f'<div class="thumb"><img src="{e(p["thumb"])}" alt="{e(p["alt"])}" width="800" height="450" '
        f"onerror=\"this.onerror=null;this.src='{FALLBACK_IMG}'\" loading=\"lazy\"></div>\n"
        f'{indent}  <span class="emoji" aria-hidden="true">{e(p["emoji"])}</span>\n'
        f'{indent}  <p class="meta"><time datetime="{p["date"]}">{e(meta)}</time></p>\n'
        f'{indent}  <h3>{e(p["title"])}</h3>\n'
        f'{indent}  <p>{e(p["excerpt"])}</p>\n'
        f'{indent}  <span class="more">read it →</span>\n'
        f"{indent}</a>"
    )


def home_card(p, i):
    delay = f' style="transition-delay:.{i}s"' if i else ""
    meta = f"{p['date_human']} · {p['minutes']} min read" if p["minutes"] else p["date_human"]
    return (
        f'          <a class="post-card rv" href="{e(p["url"])}"{delay}><div class="thumb"><img src="{e(p["thumb"])}" alt="{e(p["alt"])}" width="800" height="450" '
        f"onerror=\"this.onerror=null;this.src='{FALLBACK_IMG}'\" loading=\"lazy\"></div>"
        f'<span class="emoji" aria-hidden="true">{e(p["emoji"])}</span><p class="meta">{e(meta)}</p><h3>{e(p["title"])}</h3>'
        f'<p>{e(p["excerpt"])}</p><span class="more">read it →</span></a>'
    )


def build_posts_json(posts):
    public = [{k: v for k, v in p.items() if k != "file"} for p in posts]
    return json.dumps(public, ensure_ascii=False, indent=2) + "\n"


def rfc822(date_iso):
    d = dt.datetime.combine(dt.date.fromisoformat(date_iso), dt.time(10, 0), DHAKA)
    return email.utils.format_datetime(d)


def build_feed(posts):
    x = xml_escape
    last = rfc822(posts[0]["date"]) if posts else email.utils.format_datetime(dt.datetime.now(DHAKA))
    items = []
    for p in posts:
        cats = [p["category"]] + [t for t in p["tags"] if t.lower() != p["category"].lower()]
        cat_xml = "".join(f"\n      <category>{x(c)}</category>" for c in cats)
        img = share_image(p)
        local = og_path(p["slug"])
        length = local.stat().st_size if img == p["og_image"] and local.exists() else 0
        mime = "image/svg+xml" if img.endswith(".svg") else "image/jpeg"
        items.append(
            "    <item>\n"
            f"      <title>{x(p['title'])}</title>\n"
            f"      <link>{x(p['permalink'])}</link>\n"
            f"      <guid isPermaLink=\"true\">{x(p['permalink'])}</guid>\n"
            f"      <description>{x(p['description'] or p['excerpt'])}</description>\n"
            f"      <pubDate>{rfc822(p['date'])}</pubDate>\n"
            f"      <dc:creator>Anika Akter Toni</dc:creator>{cat_xml}\n"
            f"      <enclosure url=\"{x(img)}\" type=\"{mime}\" length=\"{length}\"/>\n"
            "    </item>"
        )
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">\n'
        "  <channel>\n"
        f"    <title>{x(BLOG_TITLE)}</title>\n"
        f"    <link>{SITE}/blog</link>\n"
        f"    <description>{x(BLOG_DESC)}</description>\n"
        "    <language>en</language>\n"
        f"    <lastBuildDate>{last}</lastBuildDate>\n"
        f'    <atom:link href="{SITE}/blog/feed.xml" rel="self" type="application/rss+xml"/>\n'
        "    <image>\n"
        f"      <url>{SITE}/images/og/page-blog.jpg</url>\n"
        f"      <title>{x(BLOG_TITLE)}</title>\n"
        f"      <link>{SITE}/blog</link>\n"
        "    </image>\n"
        + "\n".join(items)
        + "\n  </channel>\n</rss>\n"
    )


def build_blog_jsonld(posts):
    data = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "CollectionPage",
                "@id": f"{SITE}/blog#page",
                "url": f"{SITE}/blog",
                "name": "Blog · Anika Akter Toni",
                "description": BLOG_DESC,
                "inLanguage": "en",
                "primaryImageOfPage": f"{SITE}/images/og/page-blog.jpg",
                "isPartOf": {"@id": f"{SITE}/#website"},
                "about": {"@id": f"{SITE}/#person"},
                "mainEntity": {"@id": f"{SITE}/blog#blog"},
                "breadcrumb": {
                    "@type": "BreadcrumbList",
                    "itemListElement": [
                        {"@type": "ListItem", "position": 1, "name": "Home", "item": f"{SITE}/"},
                        {"@type": "ListItem", "position": 2, "name": "Blog", "item": f"{SITE}/blog"},
                    ],
                },
            },
            {
                "@type": "Blog",
                "@id": f"{SITE}/blog#blog",
                "url": f"{SITE}/blog",
                "name": BLOG_TITLE,
                "description": BLOG_DESC,
                "inLanguage": "en",
                "author": {"@id": f"{SITE}/#person"},
                "publisher": {"@id": f"{SITE}/#person"},
                "blogPost": [
                    {
                        "@type": "BlogPosting",
                        "@id": f"{p['permalink']}#article",
                        "headline": p["title"],
                        "url": p["permalink"],
                        "datePublished": f"{p['date']}T10:00:00+06:00",
                        "dateModified": f"{p['modified']}T10:00:00+06:00",
                        "image": share_image(p),
                        "description": p["description"] or p["excerpt"],
                        "articleSection": p["category"],
                        "keywords": p["tags"],
                        "author": {"@id": f"{SITE}/#person"},
                    }
                    for p in posts
                ],
            },
        ],
    }
    body = json.dumps(data, ensure_ascii=False, indent=1).replace("</", "<\\/")
    return f'\n  <script type="application/ld+json">\n{body}\n  </script>\n  '


def update_blog_index(posts):
    path = BLOG / "index.html"
    text = path.read_text(encoding="utf-8")
    cards = "\n" + "\n\n".join(index_card(p, reveal=i >= 3) for i, p in enumerate(posts)) + "\n          "
    text = replace_between(text, "<!-- POSTS:START -->", "<!-- POSTS:END -->", cards, "blog/index.html")
    if "<!-- BLOG-JSONLD:START -->" in text:
        text = replace_between(text, "<!-- BLOG-JSONLD:START -->", "<!-- BLOG-JSONLD:END -->", build_blog_jsonld(posts), "blog/index.html")
    if "<!-- POSTCOUNT:START -->" in text:
        n = len(posts)
        text = replace_between(text, "<!-- POSTCOUNT:START -->", "<!-- POSTCOUNT:END -->", f"<b>{n}</b> {'post' if n == 1 else 'posts'}", "blog/index.html")
    return write_if_changed(path, text)


def update_home(posts):
    path = ROOT / "index.html"
    text = path.read_text(encoding="utf-8")
    cards = "\n" + "\n".join(home_card(p, i) for i, p in enumerate(posts[:3])) + "\n          "
    text = replace_between(text, "<!-- HOME-POSTS:START -->", "<!-- HOME-POSTS:END -->", cards, "index.html")
    return write_if_changed(path, text)


SM_START, SM_END = "<!-- BLOG-URLS:START -->", "<!-- BLOG-URLS:END -->"
IMAGE_NS = 'xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"'


def update_sitemap(posts):
    """Rewrite only the blog block; every other <url> line stays as it is."""
    path = ROOT / "sitemap.xml"
    text = path.read_text(encoding="utf-8") if path.exists() else (
        '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n</urlset>\n'
    )
    # drop the old generated block and any loose blog <url> entries
    text = re.sub(r"[ \t]*" + re.escape(SM_START) + r".*?" + re.escape(SM_END) + r"[ \t]*\n?", "", text, flags=re.S)

    def is_blog(u):
        loc = re.search(r"<loc>\s*(.*?)\s*</loc>", u, re.S)
        if not loc:
            return False
        part = loc.group(1).replace(SITE, "")
        return part == "/blog" or part.startswith("/blog/")

    text = re.sub(r"[ \t]*<url>.*?</url>[ \t]*\n?", lambda mm: "" if is_blog(mm.group(0)) else mm.group(0), text, flags=re.S)
    if "xmlns:image=" not in text:
        text = text.replace(
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"',
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" ' + IMAGE_NS, 1)
    x = xml_escape
    newest = max((p["modified"] for p in posts), default=dt.date.today().isoformat())
    lines = [
        f"  {SM_START}",
        f"  <url><loc>{SITE}/blog</loc><lastmod>{newest}</lastmod><changefreq>weekly</changefreq><priority>0.8</priority>"
        f"<image:image><image:loc>{SITE}/images/og/page-blog.jpg</image:loc></image:image></url>",
    ]
    for p in posts:
        imgs = [share_image(p)]
        if p["image"].startswith("http") and p["image"] not in imgs:
            imgs.append(p["image"])
        img_xml = "".join(f"<image:image><image:loc>{x(i)}</image:loc></image:image>" for i in imgs)
        lines.append(f"  <url><loc>{x(p['permalink'])}</loc><lastmod>{p['modified']}</lastmod><priority>0.7</priority>{img_xml}</url>")
    lines.append(f"  {SM_END}")
    block = "\n".join(lines) + "\n"
    if "</urlset>" not in text:
        raise SystemExit("[build_blog] sitemap.xml has no </urlset>")
    head, tail = text.rsplit("</urlset>", 1)
    text = head.rstrip("\n") + "\n" + block + "</urlset>" + tail
    return write_if_changed(path, text)


# ---------------------------------------------------------------- post pages
SHARE_ICONS = {
    "linkedin": '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9.75h4v11H3zM9.5 9.75h3.8v1.5h.06c.53-1 1.83-2.06 3.77-2.06 4.03 0 4.77 2.65 4.77 6.1v5.46h-4v-4.84c0-1.16-.02-2.64-1.61-2.64-1.61 0-1.86 1.26-1.86 2.56v4.92h-4z"/></svg>',
    "facebook": '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.87.25-1.46 1.5-1.46h1.6V4.46A21 21 0 0 0 14.27 4.3c-2.3 0-3.87 1.4-3.87 3.98v2.22H7.8v3h2.6V21z"/></svg>',
    "whatsapp": '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2a9.9 9.9 0 0 0-8.5 14.98L2 22l5.17-1.5A9.9 9.9 0 1 0 12.04 2zm0 18.1a8.2 8.2 0 0 1-4.18-1.15l-.3-.18-3.07.9.92-3-.2-.31a8.2 8.2 0 1 1 6.83 3.74zm4.5-6.14c-.25-.12-1.46-.72-1.69-.8-.23-.08-.39-.12-.55.12-.16.25-.63.8-.78.96-.14.17-.29.19-.53.06-.25-.12-1.04-.38-1.98-1.22-.73-.65-1.23-1.46-1.37-1.7-.14-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.12-.15.16-.25.25-.41.08-.17.04-.31-.02-.44-.06-.12-.55-1.33-.76-1.82-.2-.48-.4-.41-.55-.42h-.47a.9.9 0 0 0-.65.31c-.23.25-.86.84-.86 2.05 0 1.2.88 2.37 1 2.53.12.17 1.73 2.64 4.2 3.7.58.25 1.04.4 1.4.52.59.19 1.12.16 1.55.1.47-.07 1.46-.6 1.66-1.17.2-.58.2-1.07.15-1.17-.06-.1-.22-.17-.47-.29z"/></svg>',
    "x": '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.33l4.37 5.78zm-1.08 16.2h1.7L7.4 4.73H5.58z"/></svg>',
    "link": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1.5 1.5"/><path d="M14 11a5 5 0 0 0-7.07 0l-3 3a5 5 0 0 0 7.07 7.07l1.5-1.5"/></svg>',
    "rss": '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="19" r="2.4"/><path d="M3 10.5v3a7.5 7.5 0 0 1 7.5 7.5h3A10.5 10.5 0 0 0 3 10.5zm0-7.5v3a15 15 0 0 1 15 15h3A18 18 0 0 0 3 3z"/></svg>',
}
EX_START, EX_END = "<!-- POST-EXTRAS:START -->", "<!-- POST-EXTRAS:END -->"
HERO_ONERROR = "this.onerror=null;this.src='{src}';this.parentNode.classList.add('is-fallback')"


def related_for(p, posts, n=3):
    """Shared tags first, then newest."""
    tags = set(p["tags"])
    others = [(i, q) for i, q in enumerate(posts) if q["slug"] != p["slug"]]
    others.sort(key=lambda iq: (-len(tags & set(iq[1]["tags"])), -int(iq[1]["date"].replace("-", "")), iq[0]))
    return [q for _, q in others[:n]]


def share_bar_html(p):
    u, t = quote(p["permalink"], safe=""), quote(p["title"], safe="")
    items = [
        ("linkedin", "LinkedIn", f"https://www.linkedin.com/sharing/share-offsite/?url={u}"),
        ("facebook", "Facebook", f"https://www.facebook.com/sharer/sharer.php?u={u}"),
        ("whatsapp", "WhatsApp", f"https://wa.me/?text={t}%20{u}"),
        ("x", "X", f"https://twitter.com/intent/tweet?text={t}&url={u}"),
    ]
    btns = "".join(
        f'<a class="share-btn" href="{e(href)}" target="_blank" rel="noopener" aria-label="Share on {label}">'
        f'{SHARE_ICONS[k]}<span class="txt">{label}</span></a>'
        for k, label, href in items
    )
    # the copy button needs JavaScript, so blog.js un-hides it
    btns += (
        f'<button type="button" class="share-btn copy" data-url="{e(p["permalink"])}" aria-label="Copy link to this post" hidden>'
        f'{SHARE_ICONS["link"]}<span class="txt">copy link</span></button>'
    )
    return (
        '      <div class="share-bar" role="group" aria-label="Share this post">'
        f'<span class="label">liked it? pass it on ✿</span><div class="btns">{btns}</div></div>\n'
    )


AUTHOR_BOX = (
    '      <aside class="author-box" aria-labelledby="author-name">\n'
    '        <img src="/images/anika-hero-sm.webp" alt="Portrait of Anika Akter Toni" width="92" height="92" loading="lazy">\n'
    '        <div><p class="by">written by</p><h2 id="author-name">Anika Akter Toni</h2>\n'
    '          <p class="bio">Marketing Executive and storyteller from Dhaka. BUBT marketing grad who loves B2B, social media, '
    'campus clubs and writing things down. Soft, but ambitious.</p>\n'
    '          <p class="links"><a href="/about">more about me →</a><a href="/experience">my experience →</a><a href="/contact">say hi 💌</a></p></div>\n'
    '      </aside>\n'
)

FOLLOW_BOX = (
    '      <aside class="follow-box" aria-labelledby="follow-title">\n'
    '        <p class="kicker">follow along ·</p>\n'
    '        <h2 id="follow-title">Want the next note?</h2>\n'
    '        <p>No newsletter, no spam. I share every new post on LinkedIn, and the RSS feed updates the moment a note goes live.</p>\n'
    '        <p class="follow-btns">'
    f'<a class="btn-ink" href="{LINKEDIN}" target="_blank" rel="noopener me">{SHARE_ICONS["linkedin"]}follow me on LinkedIn</a>'
    f'<a class="btn-paper" href="/blog/feed.xml" type="application/rss+xml">{SHARE_ICONS["rss"]}subscribe via RSS</a></p>\n'
    '      </aside>\n'
)


def related_card(q):
    meta = q["date_human"] + (f" · {q['minutes']} min read" if q["minutes"] else "")
    return (
        f'        <a class="post-card" href="{e(q["url"])}"><div class="thumb"><img src="{e(q["thumb"])}" alt="{e(q["alt"])}" '
        f'width="800" height="450" loading="lazy" onerror="this.onerror=null;this.src=\'{FALLBACK_IMG}\'"></div>'
        + (f'<span class="emoji" aria-hidden="true">{e(q["emoji"])}</span>' if q["emoji"] else "")
        + f'<p class="meta">{e(meta)}</p><h3>{e(q["title"])}</h3><span class="more">read it →</span></a>\n'
    )


def extras_html(p, posts):
    chrono = sorted(posts, key=lambda q: (q["date"], q["slug"]))
    i = next(k for k, q in enumerate(chrono) if q["slug"] == p["slug"])
    older = chrono[i - 1] if i > 0 else None
    newer = chrono[i + 1] if i + 1 < len(chrono) else None
    nav = ""
    if older:
        nav += f'<a class="prev" href="{e(older["url"])}" rel="prev"><span class="dir">← older post</span><span class="t">{e(older["title"])}</span></a>'
    if newer:
        nav += f'<a class="next" href="{e(newer["url"])}" rel="next"><span class="dir">newer post →</span><span class="t">{e(newer["title"])}</span></a>'
    rel = related_for(p, posts)
    out = "\n    <!-- generated by scripts/build_blog.py, do not edit by hand -->\n"
    out += '    <div class="post-after">\n'
    out += share_bar_html(p) + AUTHOR_BOX + FOLLOW_BOX
    if nav:
        out += f'      <nav class="post-nav" aria-label="More posts">{nav}</nav>\n'
    out += "    </div>\n"
    if rel:
        out += (
            '    <section class="related" aria-labelledby="related-title">\n'
            '      <p class="kicker">keep reading ·</p><h2 id="related-title">More from the notebook</h2>\n'
            '      <div class="post-grid">\n' + "".join(related_card(q) for q in rel) + "      </div>\n    </section>\n"
        )
    return out + "    "


def set_meta(text, attr, key, value):
    """Set the content of <meta attr="key" ...>, or add the tag after <title>."""
    pat = re.compile(r'<meta %s="%s" content="[^"]*">' % (attr, re.escape(key)))
    tag = f'<meta {attr}="{key}" content="{e(value)}">'
    if pat.search(text):
        return pat.sub(lambda _: tag, text, count=1)
    return text.replace("</title>", "</title>\n  " + tag, 1)


def patch_post(p, posts):
    path = BLOG / p["file"]
    text = path.read_text(encoding="utf-8")
    img = share_image(p)
    text = set_meta(text, "name", "robots", ROBOTS)
    text = set_meta(text, "property", "og:image", img)
    text = set_meta(text, "name", "twitter:image", img)
    if img == p["og_image"]:
        text = set_meta(text, "property", "og:image:alt", f"{p['title']}, a note by Anika Akter Toni")
        if 'property="og:image:type"' not in text:
            text = text.replace('<meta property="og:image:width"',
                                '<meta property="og:image:type" content="image/jpeg">\n  <meta property="og:image:width"', 1)

    # JSON-LD: BlogPosting image -> share card first, hero photo second
    def fix_ld(mm):
        data = json.loads(mm.group(2))
        for node in data.get("@graph", [data]):
            if node.get("@type") == "BlogPosting":
                imgs = [img]
                if p["image"].startswith("http") and p["image"] not in imgs:
                    imgs.append(p["image"])
                node["image"] = imgs
        body = json.dumps(data, ensure_ascii=False, indent=2).replace("</", "<\\/")
        body = "\n".join("  " + ln for ln in body.splitlines())
        return mm.group(1) + "\n" + body + "\n  " + mm.group(3)

    text = re.sub(r'(<script type="application/ld\+json">)(.*?)(</script>)', fix_ld, text, count=1, flags=re.S)

    # hero: if the Unsplash photo fails, show local art and hide the credit chip
    own_svg = ROOT / "images" / "blog" / f"{p['slug']}.svg"
    src = f"/images/blog/{p['slug']}.svg" if own_svg.exists() else FALLBACK_IMG
    handler = HERO_ONERROR.format(src=src)
    text = re.sub(
        r'(<figure class="post-hero">\s*<img[^>]*?)\sonerror="[^"]*"',
        lambda mm: mm.group(1) + f' onerror="{handler}"', text, count=1)
    text = re.sub(r'(<figure class="post-hero">.*?)<figcaption>', r'\1<figcaption class="credit">', text, count=1, flags=re.S)

    # static extras right after the article
    block = extras_html(p, posts)
    if EX_START in text:
        text = replace_between(text, EX_START, EX_END, block, p["file"])
    else:
        if text.count("</article>") != 1:
            raise SystemExit(f"[build_blog] {p['file']}: expected exactly one </article>")
        text = text.replace("</article>", "</article>\n    " + EX_START + block + EX_END, 1)
    return write_if_changed(path, text)


def main():
    posts, skipped = collect()
    if not posts:
        raise SystemExit("[build_blog] no posts found, nothing written")
    ensure_og_images(posts)
    changed = {f"blog/{p['file']}": patch_post(p, posts) for p in posts}
    changed.update({
        "blog/posts.json": write_if_changed(BLOG / "posts.json", build_posts_json(posts)),
        "blog/feed.xml": write_if_changed(BLOG / "feed.xml", build_feed(posts)),
        "blog/index.html": update_blog_index(posts),
        "index.html": update_home(posts),
        "sitemap.xml": update_sitemap(posts),
    })
    print(f"[build_blog] {len(posts)} posts:")
    for p in posts:
        print(f"  {p['date']}  {p['slug']:<46} {p['minutes'] or '?'} min  [{', '.join(p['tags'])}]")
    for f, c in changed.items():
        print(f"  {'updated  ' if c else 'unchanged'} {f}")
    if skipped:
        for name, why in skipped:
            print(f"  SKIPPED {name}: {why}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
