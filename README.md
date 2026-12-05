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
  1. Copy `blog/_template.html` to `blog/your-post-name.html` and write the post.
  2. In `blog/index.html`, copy one `<a class="post-card">` block to the top of the list and update it.
  3. The post lives at `/blog/your-post-name`.
- **New certificate:** put the image in `images/certs/` and a small copy in `images/certs/thumbs/` (same file name), then add one line to the `CERTS` list at the bottom of `certificates.html`.
- **Gallery photos:** upload to `images/gallery/` and set `img: '/images/gallery/name.webp'` on that moment in the `MOMENTS` list in `gallery.html`.
- **Résumé:** replace `files/Anika-Akter-Toni-Resume.pdf` (keep the same name).

## Folder map

```
css/style.css        all styles
js/main.js           menu, footer, dark mode, bear, animations
images/              hero photo, favicon, certificates (+ thumbs), gallery
files/               résumé PDF
blog/                blog index, posts, _template.html
vercel.json          clean URLs (no .html in links)
```
