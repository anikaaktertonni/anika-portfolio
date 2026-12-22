#!/usr/bin/env python3
"""Build the blog's generated files from the posts in blog/*.html.

Run from anywhere:  python3 scripts/build_blog.py

It reads every post (skipping blog/index.html and files starting with "_")
and regenerates, idempotently:
  - blog/posts.json     (newest first; used by /js/blog.js)
  - blog/feed.xml       (RSS 2.0)
  - blog/index.html     cards between <!-- POSTS:START --> / <!-- POSTS:END -->,
                        JSON-LD between <!-- BLOG-JSONLD:START --> / <!-- BLOG-JSONLD:END -->,
                        count between <!-- POSTCOUNT:START --> / <!-- POSTCOUNT:END -->
  - index.html          3 newest cards between <!-- HOME-POSTS:START --> / <!-- HOME-POSTS:END -->
  - sitemap.xml         non-blog URLs kept, /blog + every post added with <lastmod>

Standard library only.
"""
import email.utils
import datetime as dt
import html
import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path
from xml.sax.saxutils import escape as xml_escape

ROOT = Path(__file__).resolve().parent.parent
BLOG = ROOT / "blog"
SITE = "https://anikatonni.vercel.app"
BLOG_TITLE = "Anika's notebook"
BLOG_DESC = "Notes on marketing, B2B, careers, campus clubs and learning by Anika Akter Toni, a marketer from Dhaka, Bangladesh."
DHAKA = dt.timezone(dt.timedelta(hours=6))
FALLBACK_IMG = "/images/blog/default.svg"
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
        self.text = {"h1": "", "postcat": "", "dek": "", "meta": ""}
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


def parse_post(path):
    raw = path.read_text(encoding="utf-8")
    if "{{" in raw:
        return None, "still has {{placeholders}}"
    p = SafePostParser()
    p.feed(raw)
    m = p.meta
    canonical = p.canonical or m.get("og:url") or ""
    slug = canonical.rstrip("/").rsplit("/", 1)[-1] if canonical else ""
    slug = slug or p.data_slug or path.stem
    title = clean(p.text["h1"]) or clean(m.get("og:title"))
    date_s = (p.datetime or m.get("article:published_time") or "")[:10]
    try:
        date = dt.date.fromisoformat(date_s)
    except ValueError:
        return None, "no valid <time datetime> / article:published_time"
    if not title:
        return None, "no <h1>"
    mins = re.search(r"(\d+)\s*min", p.text["meta"])
    category = clean(m.get("article:section")) or "Notes"
    postcat = clean(p.text["postcat"])
    emoji = postcat.split(" ", 1)[0] if postcat else ""
    if emoji and emoji.isascii():  # no emoji there, just the word
        emoji = ""
    tags_src = p.data_tags if p.data_tags is not None else ",".join(p.tags_meta)
    tags = [t.strip().lower() for t in tags_src.split(",") if t.strip()]
    image = m.get("og:image") or FALLBACK_IMG
    alt = m.get("og:image:alt") or p.hero_alt or title
    desc = clean(m.get("description"))
    dek = clean(p.text["dek"])
    return {
        "slug": slug,
        "url": f"/blog/{slug}",
        "permalink": f"{SITE}/blog/{slug}",
        "title": title,
        "description": desc,
        "excerpt": dek or desc,
        "date": date.isoformat(),
        "date_human": human_date(date),
        "minutes": int(mins.group(1)) if mins else None,
        "category": category,
        "emoji": emoji,
        "tags": tags,
        "image": image,
        "thumb": thumb_url(image),
        "alt": clean(alt),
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
    posts.sort(key=lambda x: (x["date"], x["slug"]), reverse=True)
    return posts, skipped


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


def index_card(p, indent="          "):
    meta = f"{p['date_human']} · {p['minutes']} min read · {p['category'].lower()}" if p["minutes"] else f"{p['date_human']} · {p['category'].lower()}"
    return (
        f'{indent}<a class="post-card rv" href="{e(p["url"])}" data-tags="{e(",".join(p["tags"]))}" data-category="{e(p["category"].lower())}">'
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
        img = p["image"] if p["image"].startswith("http") else SITE + p["image"]
        items.append(
            "    <item>\n"
            f"      <title>{x(p['title'])}</title>\n"
            f"      <link>{x(p['permalink'])}</link>\n"
            f"      <guid isPermaLink=\"true\">{x(p['permalink'])}</guid>\n"
            f"      <description>{x(p['description'] or p['excerpt'])}</description>\n"
            f"      <pubDate>{rfc822(p['date'])}</pubDate>\n"
            f"      <dc:creator>Anika Akter Toni</dc:creator>{cat_xml}\n"
            f"      <enclosure url=\"{x(img)}\" type=\"{'image/svg+xml' if img.endswith('.svg') else 'image/jpeg'}\" length=\"0\"/>\n"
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
        f"      <url>{SITE}/images/og-image.jpg</url>\n"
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
                        "image": p["image"] if p["image"].startswith("http") else SITE + p["image"],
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
    cards = "\n" + "\n\n".join(index_card(p) for p in posts) + "\n          "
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


def update_sitemap(posts):
    path = ROOT / "sitemap.xml"
    old = path.read_text(encoding="utf-8") if path.exists() else ""
    entries = re.findall(r"<url>.*?</url>", old, re.S)
    keep = []
    for u in entries:
        loc = re.search(r"<loc>\s*(.*?)\s*</loc>", u, re.S)
        if not loc:
            continue
        path_part = loc.group(1).replace(SITE, "")
        if path_part == "/blog" or path_part.startswith("/blog/"):
            continue
        keep.append("  " + re.sub(r"\s+", " ", u.strip()).replace("> <", "><"))
    newest = posts[0]["date"] if posts else dt.date.today().isoformat()
    blog = [f"  <url><loc>{SITE}/blog</loc><lastmod>{newest}</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url>"]
    for p in posts:
        blog.append(f"  <url><loc>{xml_escape(p['permalink'])}</loc><lastmod>{p['date']}</lastmod><priority>0.7</priority></url>")
    text = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "\n".join(keep + blog)
        + "\n</urlset>\n"
    )
    return write_if_changed(path, text)


def main():
    posts, skipped = collect()
    if not posts:
        raise SystemExit("[build_blog] no posts found, nothing written")
    changed = {
        "blog/posts.json": write_if_changed(BLOG / "posts.json", build_posts_json(posts)),
        "blog/feed.xml": write_if_changed(BLOG / "feed.xml", build_feed(posts)),
        "blog/index.html": update_blog_index(posts),
        "index.html": update_home(posts),
        "sitemap.xml": update_sitemap(posts),
    }
    print(f"[build_blog] {len(posts)} posts:")
    for p in posts:
        print(f"  {p['date']}  {p['slug']:<46} {p['minutes'] or '?'} min  [{', '.join(p['tags'])}]")
    for name, why in skipped:
        print(f"  SKIPPED {name}: {why}", file=sys.stderr)
    for f, c in changed.items():
        print(f"  {'updated  ' if c else 'unchanged'} {f}")


if __name__ == "__main__":
    main()
