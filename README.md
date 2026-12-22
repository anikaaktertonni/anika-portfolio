# anika's corner 💜

Personal portfolio of **Anika Akter Toni**, Marketing Executive & brand storyteller.
Live at [anikatonni.vercel.app](https://anikatonni.vercel.app).

Plain HTML, CSS and JavaScript. No build step: Vercel serves the files as they are.

## Pages

| URL | File |
| --- | --- |
| `/` | `index.html` |
| `/about` | `about.html` |
| `/experience` | `experience.html` |
| `/certificates` | `certificates.html` |
| `/gallery` | `gallery.html` |
| `/blog` | `blog/index.html` |
| `/contact` | `contact.html` |

## Common edits

- **Menu, footer, social links:** edit once in `js/main.js` (`LINKS` and `PAGES`). Every page picks it up.
- **Colours and fonts:** top of `css/style.css` (`:root` for light mode, `html[data-theme='dark']` for dark mode).
- **New blog post:**
  1. Copy `scripts/_post-template.html` (or an existing post) to `blog/your-post-slug.html`. The file name must equal the slug in the canonical URL and `data-slug`. Fill every `{{PLACEHOLDER}}` and keep the meta tags, `<time datetime>`, `.post-cat`, `.dek`, the hero `<figure>` with its `Photo: Name on Unsplash` caption and `data-tags` on the `<article>`.
  2. Run `python3 scripts/build_blog.py`. It makes the post's share image (`images/og/<slug>.jpg`, via `scripts/make_og.py`, needs Pillow + fontTools), sets `robots` to index/follow, points og/twitter/JSON-LD images at the share image, writes the share bar, author box, "follow along" box, previous/next links and 3 related posts into the post (between `POST-EXTRAS` markers), and regenerates `blog/posts.json`, `blog/feed.xml` (RSS), the cards + JSON-LD on `/blog`, the 3 newest cards on the home page and the blog part of `sitemap.xml`. Safe to run any time. It exits with an error if a post is invalid (placeholder left, slug mismatch, duplicate slug, broken JSON-LD).
  3. The post lives at `/blog/your-post-slug`. `js/blog.js` adds the reading progress bar, table of contents and the copy-link button on top of the static HTML.
- **Share images:** `python3 scripts/make_og.py` rebuilds every 1200x630 card in `images/og/` (posts + `page-*.jpg` for the main pages). Fonts: `npm i --prefix /tmp/ogfonts @fontsource/fraunces @fontsource/inter @fontsource/caveat`.
- **New certificate:** put the image in `images/certs/` and a small copy in `images/certs/thumbs/` (same file name), then add one line to the `CERTS` list at the bottom of `certificates.html`.
- **Gallery photos:** upload to `images/gallery/` and set `img: '/images/gallery/name.webp'` on that moment in the `MOMENTS` list in `gallery.html`.
- **Résumé:** replace `files/Anika-Akter-Toni-Resume.pdf` (keep the same name).

## Folder map

```
css/style.css        all styles
js/main.js           menu, footer, dark mode, bear, animations
images/              hero photo, favicon, certificates (+ thumbs), gallery
files/               résumé PDF
blog/                blog index, posts, posts.json + feed.xml (generated)
css/blog.css         post + blog index styles
js/blog.js           reading progress, TOC, copy link (rest is static HTML)
js/blog-index.js     blog index search + topic chips
scripts/build_blog.py  regenerates blog listings, post extras, RSS and sitemap
scripts/make_og.py     branded share images (images/og/)
scripts/_post-template.html  starter for new posts (noindex)
vercel.json          clean URLs (no .html in links)
```
