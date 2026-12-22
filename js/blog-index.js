/* ==========================================================
   Blog index: topic chips + search (all client side)
   Reads data-tags / data-category from the generated cards.
   ========================================================== */
(function () {
  'use strict';

  function init() {
    var grid = document.getElementById('post-grid');
    if (!grid) return;
    var cards = Array.prototype.slice.call(grid.querySelectorAll('.post-card'));
    var input = document.getElementById('post-search');
    var chipsBox = document.getElementById('post-chips');
    var count = document.getElementById('post-count');
    var empty = document.getElementById('no-results');
    var total = cards.length;

    var info = cards.map(function (c) {
      var tags = (c.getAttribute('data-tags') || '').split(',').map(function (t) { return t.trim(); }).filter(Boolean);
      var cat = (c.getAttribute('data-category') || '').trim();
      return { el: c, tags: tags, cat: cat, text: (c.textContent + ' ' + tags.join(' ') + ' ' + cat).toLowerCase() };
    });

    // topics = tags (shared vocabulary), most used first; search also matches categories
    var freq = {};
    info.forEach(function (i) {
      var seen = {};
      i.tags.forEach(function (t) {
        if (seen[t]) return; seen[t] = 1; freq[t] = (freq[t] || 0) + 1;
      });
    });
    var topics = Object.keys(freq).sort(function (a, b) { return freq[b] - freq[a] || a.localeCompare(b); });

    var active = 'all';
    var params = new URLSearchParams(location.search);
    if (params.get('topic') && freq[params.get('topic')]) active = params.get('topic');
    if (params.get('q') && input) input.value = params.get('q');

    if (chipsBox && topics.length > 1) {
      chipsBox.innerHTML = ['all'].concat(topics).map(function (t) {
        var n = t === 'all' ? total : freq[t];
        return '<button type="button" class="filter-chip" data-topic="' + t.replace(/"/g, '&quot;') + '" aria-pressed="' + (t === active) + '">' +
          t + ' <small>' + n + '</small></button>';
      }).join('');
      chipsBox.addEventListener('click', function (e) {
        var b = e.target.closest('.filter-chip');
        if (!b) return;
        active = b.getAttribute('data-topic');
        chipsBox.querySelectorAll('.filter-chip').forEach(function (c) { c.setAttribute('aria-pressed', String(c === b)); });
        apply(true);
      });
    }

    var timer;
    if (input) input.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(function () { apply(true); }, 120); });

    function apply(updateUrl) {
      var q = input ? input.value.trim().toLowerCase() : '';
      var words = q ? q.split(/\s+/) : [];
      var shown = 0;
      info.forEach(function (i) {
        var okTopic = active === 'all' || i.tags.indexOf(active) > -1 || i.cat === active;
        var okText = words.every(function (w) { return i.text.indexOf(w) > -1; });
        var ok = okTopic && okText;
        i.el.hidden = !ok;
        if (ok) { shown++; i.el.classList.add('in'); }
      });
      if (count) {
        count.innerHTML = shown === total
          ? '<b>' + total + '</b> ' + (total === 1 ? 'post' : 'posts')
          : 'showing <b>' + shown + '</b> of ' + total;
      }
      if (empty) empty.classList.toggle('show', shown === 0);
      if (updateUrl && history.replaceState) {
        var p = new URLSearchParams();
        if (active !== 'all') p.set('topic', active);
        if (q) p.set('q', q);
        var s = p.toString();
        history.replaceState(null, '', location.pathname + (s ? '?' + s : ''));
      }
    }
    apply(false);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
