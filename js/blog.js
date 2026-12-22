/* ==========================================================
   Anika's notebook · blog post extras
   - reading progress bar
   - auto table of contents from the article's h2[id]
   - copy-link button and hero image fallback
   Share bar, author box, follow box, related posts and previous / next
   are static HTML written by scripts/build_blog.py; the code below only
   builds them itself for a post that has not been built yet.
   Everything is optional: if something is missing, it just skips.
   ========================================================== */
(function () {
  'use strict';

  var SITE = 'https://anikatonni.vercel.app';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }
  function say(msg) { if (typeof window.toast === 'function') window.toast(msg); }

  var ICONS = {
    linkedin: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9.75h4v11H3zM9.5 9.75h3.8v1.5h.06c.53-1 1.83-2.06 3.77-2.06 4.03 0 4.77 2.65 4.77 6.1v5.46h-4v-4.84c0-1.16-.02-2.64-1.61-2.64-1.61 0-1.86 1.26-1.86 2.56v4.92h-4z"/></svg>',
    facebook: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.87.25-1.46 1.5-1.46h1.6V4.46A21 21 0 0 0 14.27 4.3c-2.3 0-3.87 1.4-3.87 3.98v2.22H7.8v3h2.6V21z"/></svg>',
    whatsapp: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2a9.9 9.9 0 0 0-8.5 14.98L2 22l5.17-1.5A9.9 9.9 0 1 0 12.04 2zm0 18.1a8.2 8.2 0 0 1-4.18-1.15l-.3-.18-3.07.9.92-3-.2-.31a8.2 8.2 0 1 1 6.83 3.74zm4.5-6.14c-.25-.12-1.46-.72-1.69-.8-.23-.08-.39-.12-.55.12-.16.25-.63.8-.78.96-.14.17-.29.19-.53.06-.25-.12-1.04-.38-1.98-1.22-.73-.65-1.23-1.46-1.37-1.7-.14-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.12-.15.16-.25.25-.41.08-.17.04-.31-.02-.44-.06-.12-.55-1.33-.76-1.82-.2-.48-.4-.41-.55-.42h-.47a.9.9 0 0 0-.65.31c-.23.25-.86.84-.86 2.05 0 1.2.88 2.37 1 2.53.12.17 1.73 2.64 4.2 3.7.58.25 1.04.4 1.4.52.59.19 1.12.16 1.55.1.47-.07 1.46-.6 1.66-1.17.2-.58.2-1.07.15-1.17-.06-.1-.22-.17-.47-.29z"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.33l4.37 5.78zm-1.08 16.2h1.7L7.4 4.73H5.58z"/></svg>',
    link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1.5 1.5"/><path d="M14 11a5 5 0 0 0-7.07 0l-3 3a5 5 0 0 0 7.07 7.07l1.5-1.5"/></svg>',
    chev: '<svg class="chev" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 4.5 6 8l4-3.5"/></svg>'
  };

  function init() {
    var article = document.querySelector('article.prose');
    if (!article) return;
    document.body.classList.add('is-post');

    var slug = article.getAttribute('data-slug') || location.pathname.replace(/\/+$/, '').split('/').pop().replace(/\.html$/, '');
    var tags = (article.getAttribute('data-tags') || '').split(',').map(function (t) { return t.trim().toLowerCase(); }).filter(Boolean);
    var canonical = document.querySelector('link[rel="canonical"]');
    var url = canonical ? canonical.href : SITE + '/blog/' + slug;
    var h1 = document.querySelector('.post-head h1');
    var title = h1 ? h1.textContent.trim() : document.title;

    heroFallback();
    progressBar(article);
    toc(article);

    // Normal case: share bar, author box, follow box, prev/next and related posts
    // are already in the HTML (scripts/build_blog.py). Only wire up the copy button.
    var staticAfter = document.querySelector('.post-after');
    if (staticAfter) {
      var copy = staticAfter.querySelector('.share-btn.copy');
      if (copy) { copy.hidden = false; wireCopy(copy, copy.getAttribute('data-url') || url); }
      return;
    }

    // Fallback for a post that has not been through the build script yet.
    var after = el('div', 'post-after');
    var anchor = article.closest('.post-body') || article;
    anchor.parentNode.insertBefore(after, anchor.nextSibling);

    after.appendChild(shareBar(url, title));
    after.appendChild(authorBox());
    var nav = el('nav', 'post-nav');
    nav.setAttribute('aria-label', 'More posts');
    after.appendChild(nav);

    var related = el('section', 'related');
    related.setAttribute('aria-labelledby', 'related-title');
    after.parentNode.insertBefore(related, after.nextSibling);

    loadPosts(function (posts) {
      if (!posts || !posts.length) { nav.remove(); related.remove(); return; }
      prevNext(nav, posts, slug);
      relatedPosts(related, posts, slug, tags);
    });
  }

  // hero photo is hotlinked from Unsplash: if it fails, the local art shows and the credit chip hides
  function heroFallback() {
    var fig = document.querySelector('.post-hero');
    var img = fig && fig.querySelector('img');
    if (!img) return;
    function mark() { fig.classList.add('is-fallback'); }
    if (img.complete && img.naturalWidth === 0 && img.getAttribute('src').indexOf('unsplash') > -1) mark();
    img.addEventListener('error', mark);
    if (/\/images\/blog\//.test(img.getAttribute('src') || '')) mark();
  }

  // ---------- (a) reading progress ----------
  function progressBar(article) {
    var wrap = el('div', 'read-progress', '<span></span>');
    wrap.setAttribute('aria-hidden', 'true');
    document.body.appendChild(wrap);
    var bar = wrap.firstChild;
    var ticking = false;
    function update() {
      ticking = false;
      var r = article.getBoundingClientRect();
      var total = r.height - innerHeight * 0.6;
      var done = -r.top + innerHeight * 0.25;
      var p = total > 0 ? Math.min(1, Math.max(0, done / total)) : 0;
      bar.style.transform = 'scaleX(' + p + ')';
    }
    function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll, { passive: true });
    update();
  }

  // ---------- (b) table of contents ----------
  function toc(article) {
    var heads = Array.prototype.filter.call(article.querySelectorAll('h2[id]'), function (h) {
      return !h.closest('.faq') && h.id !== 'faq-title';
    });
    if (heads.length < 2) return;

    var box = el('details', 'toc');
    box.setAttribute('aria-label', 'Table of contents');
    var wide = matchMedia('(min-width: 1260px)');
    if (wide.matches || innerWidth > 700) box.open = true;
    box.innerHTML = '<summary>in this post <small>' + heads.length + ' parts</small>' + ICONS.chev + '</summary>' +
      '<ol>' + heads.map(function (h) {
        return '<li><a href="#' + esc(h.id) + '">' + esc(h.textContent.trim()) + '</a></li>';
      }).join('') + '</ol>';

    var wrap = el('div', 'post-body');
    article.parentNode.insertBefore(wrap, article);
    wrap.appendChild(article);
    wrap.appendChild(box);
    // on small screens, show the card above the article
    function place() {
      if (wide.matches) { wrap.appendChild(box); box.open = true; }
      else wrap.insertBefore(box, article);
    }
    place();
    if (wide.addEventListener) wide.addEventListener('change', place);

    // close the card after a tap on mobile
    box.addEventListener('click', function (e) {
      if (e.target.closest('a') && !wide.matches && innerWidth <= 700) box.open = false;
    });

    // highlight the section being read
    var links = box.querySelectorAll('a');
    var ticking = false;
    function mark() {
      ticking = false;
      var current = heads[0].id;
      for (var i = 0; i < heads.length; i++) {
        if (heads[i].getBoundingClientRect().top < innerHeight * 0.35) current = heads[i].id;
      }
      links.forEach(function (a) { a.classList.toggle('active', a.getAttribute('href') === '#' + current); });
    }
    addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(mark); } }, { passive: true });
    mark();
  }

  // ---------- (c) share bar ----------
  function shareBar(url, title) {
    var u = encodeURIComponent(url);
    var t = encodeURIComponent(title);
    var items = [
      ['linkedin', 'LinkedIn', 'https://www.linkedin.com/sharing/share-offsite/?url=' + u],
      ['facebook', 'Facebook', 'https://www.facebook.com/sharer/sharer.php?u=' + u],
      ['whatsapp', 'WhatsApp', 'https://wa.me/?text=' + t + '%20' + u],
      ['x', 'X', 'https://twitter.com/intent/tweet?text=' + t + '&url=' + u]
    ];
    var box = el('div', 'share-bar');
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', 'Share this post');
    box.innerHTML = '<span class="label">liked it? pass it on ✿</span><div class="btns">' +
      items.map(function (it) {
        return '<a class="share-btn" href="' + it[2] + '" target="_blank" rel="noopener" aria-label="Share on ' + it[1] + '">' +
          ICONS[it[0]] + '<span class="txt">' + it[1] + '</span></a>';
      }).join('') +
      '<button type="button" class="share-btn copy" aria-label="Copy link to this post">' + ICONS.link + '<span class="txt">copy link</span></button></div>';

    wireCopy(box.querySelector('.copy'), url);
    return box;
  }

  function wireCopy(btn, url) {
    var label = btn.querySelector('.txt');
    btn.addEventListener('click', function () {
      function ok() {
        btn.classList.add('copied');
        label.textContent = 'copied!';
        say('link copied 💜');
        clearTimeout(btn._t);
        btn._t = setTimeout(function () { btn.classList.remove('copied'); label.textContent = 'copy link'; }, 2000);
      }
      function fallback() {
        var ta = document.createElement('textarea');
        ta.value = url; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); ok(); } catch (e) { say(url); }
        ta.remove();
      }
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(url).then(ok, fallback);
      else fallback();
    });
  }

  // ---------- (d) author box (fallback only) ----------
  function authorBox() {
    var box = el('aside', 'author-box');
    box.setAttribute('aria-label', 'About the author');
    box.innerHTML =
      '<img src="/images/anika-hero-sm.webp" alt="Anika Akter Toni" width="92" height="92" loading="lazy" onerror="this.style.visibility=\'hidden\'">' +
      '<div><p class="by">written by</p><h2>Anika Akter Toni</h2>' +
      '<p class="bio">Marketing Executive and brand storyteller from Dhaka. BUBT marketing grad who loves B2B, social media, campus clubs and writing things down. Soft, but ambitious.</p>' +
      '<p class="links"><a href="/about">more about me →</a><a href="/contact">say hi 💌</a></p></div>';
    return box;
  }

  // ---------- data ----------
  function loadPosts(cb) {
    if (!window.fetch) { cb(null); return; }
    fetch('/blog/posts.json', { credentials: 'same-origin' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) { cb(Array.isArray(d) ? d : (d && d.posts) || null); })
      .catch(function () { cb(null); });
  }

  // ---------- (f) previous / next ----------
  function prevNext(nav, posts, slug) {
    var list = posts.slice().sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
    var i = -1;
    for (var k = 0; k < list.length; k++) if (list[k].slug === slug) i = k;
    if (i < 0) { nav.remove(); return; }
    var older = list[i - 1], newer = list[i + 1];
    var html = '';
    if (older) html += '<a class="prev" href="' + esc(older.url) + '" rel="prev"><span class="dir">← older post</span><span class="t">' + esc(older.title) + '</span></a>';
    if (newer) html += '<a class="next" href="' + esc(newer.url) + '" rel="next"><span class="dir">newer post →</span><span class="t">' + esc(newer.title) + '</span></a>';
    if (!html) { nav.remove(); return; }
    nav.innerHTML = html;
  }

  // ---------- (e) related posts ----------
  function relatedPosts(section, posts, slug, tags) {
    var others = posts.filter(function (p) { return p.slug !== slug; });
    if (!others.length) { section.remove(); return; }
    var scored = others.map(function (p, idx) {
      var pt = (p.tags || []).map(function (t) { return String(t).toLowerCase(); });
      var score = 0;
      tags.forEach(function (t) { if (pt.indexOf(t) > -1) score++; });
      return { p: p, score: score, idx: idx };
    });
    scored.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      if (a.p.date !== b.p.date) return a.p.date < b.p.date ? 1 : -1; // newest first
      return a.idx - b.idx;
    });
    var pick = scored.slice(0, 3).map(function (s) { return s.p; });
    section.innerHTML = '<p class="kicker">keep reading ·</p><h2 id="related-title">More from the notebook</h2>' +
      '<div class="post-grid">' + pick.map(card).join('') + '</div>';
  }

  function card(p) {
    var img = p.thumb || p.image || '/images/blog/default.svg';
    return '<a class="post-card" href="' + esc(p.url) + '">' +
      '<div class="thumb"><img src="' + esc(img) + '" alt="' + esc(p.alt || '') + '" loading="lazy" onerror="this.onerror=null;this.src=\'/images/blog/default.svg\'"></div>' +
      (p.emoji ? '<span class="emoji" aria-hidden="true">' + esc(p.emoji) + '</span>' : '') +
      '<p class="meta">' + esc(p.date_human || '') + (p.minutes ? ' · ' + esc(p.minutes) + ' min read' : '') + '</p>' +
      '<h3>' + esc(p.title) + '</h3><span class="more">read it →</span></a>';
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
