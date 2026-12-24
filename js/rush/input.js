// Lavender Rush · keyboard, swipes and on screen buttons, plus the typed easter eggs.
const SECRETS = ['borahae', 'toni'];

export class Input {
  constructor(stage, game) {
    this.stage = stage;
    this.game = game;
    this.buf = '';
    this._key = this._key.bind(this);
    document.addEventListener('keydown', this._key);
    this._touch();
  }
  _typing(el) { return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)); }
  _key(e) {
    const g = this.game;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (this._typing(e.target)) return;
    const k = e.key;
    if (!k) return;
    g.audio.unlock();
    // typed secrets: once the letters spell the start of a secret, they stop steering the bear
    if (k.length === 1 && /[a-z]/i.test(k)) {
      const nb = (this.buf + k.toLowerCase()).slice(-8);
      let hit = null, prefix = false;
      for (const s of SECRETS) {
        if (nb.endsWith(s)) hit = s;
        for (let n = 2; n < s.length; n++) if (nb.endsWith(s.slice(0, n))) prefix = true;
      }
      this.buf = nb;
      if (hit) { this.buf = ''; g.secret(hit); e.preventDefault(); return; }
      if (prefix && this.buf.length >= 2 && !'wsfjp'.includes(k.toLowerCase()) && g.state === 'run') {
        // let "a" and "e" through only when they are clearly not part of a word being typed
        const low = k.toLowerCase();
        if (low === 'a' || low === 'e' || low === 'd' || low === 'm') { e.preventDefault(); return; }
      }
    }
    const state = g.state;
    const inStage = this.stage.contains(document.activeElement) || document.activeElement === document.body || !document.activeElement;
    if (state === 'run') {
      switch (k) {
        case 'ArrowLeft': case 'a': case 'A': g.act('left'); break;
        case 'ArrowRight': case 'd': case 'D': g.act('right'); break;
        case 'ArrowUp': case 'w': case 'W': case ' ': g.act('jump'); break;
        case 'ArrowDown': case 's': case 'S': g.act('down'); break;
        case 'f': case 'F': case 'j': case 'J': g.act('shoot'); break;
        case 'e': case 'E': g.act('spotlight'); break;
        case 'p': case 'P': case 'Escape': g.pause(); break;
        case 'm': case 'M': g.toggleMute(); break;
        default: return;
      }
      e.preventDefault();
      return;
    }
    if (k === 'm' || k === 'M') { g.toggleMute(); return; }
    if (state === 'pause' && (k === 'p' || k === 'P' || k === 'Escape' || (k === ' ' && inStage))) { e.preventDefault(); g.resume(); return; }
    if (state === 'over' && k === ' ' && inStage) { e.preventDefault(); g.start(); return; }
    if (state === 'menu' && (k === ' ' || k === 'Enter') && inStage && g.stageVisible()) { e.preventDefault(); g.start(); return; }
    if (state === 'board' && k === 'Escape') { g.closeBoard(); }
  }
  _touch() {
    const st = this.stage;
    let sx = 0, sy = 0, t0 = 0, id = null, used = false;
    const TH = 26;
    st.addEventListener('pointerdown', (e) => {
      this.game.audio.unlock();
      if (e.target.closest('button, a, input, .r-screen')) return;
      if (this.game.state !== 'run') return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      id = e.pointerId; sx = e.clientX; sy = e.clientY; t0 = performance.now(); used = false;
    }, { passive: true });
    st.addEventListener('pointermove', (e) => {
      if (id !== e.pointerId || used) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.abs(dx) < TH && Math.abs(dy) < TH) return;
      used = true;
      if (Math.abs(dx) > Math.abs(dy)) this.game.act(dx < 0 ? 'left' : 'right', 'swipe');
      else this.game.act(dy < 0 ? 'jump' : 'down', 'swipe');
    }, { passive: true });
    const end = (e) => {
      if (id !== e.pointerId) return;
      id = null;
      if (!used && performance.now() - t0 < 320 && this.game.state === 'run') this.game.act('jump', 'tap');
    };
    st.addEventListener('pointerup', end, { passive: true });
    st.addEventListener('pointercancel', () => { id = null; }, { passive: true });
    // stop the page from scrolling while playing on a phone
    st.addEventListener('touchmove', (e) => { if (this.game.state === 'run' && !e.target.closest('.r-screen')) e.preventDefault(); }, { passive: false });
    const hold = (el, fn) => {
      if (!el) return;
      el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.game.audio.unlock(); fn(); });
      el.addEventListener('click', (e) => { if (e.detail === 0) fn(); }); // keyboard activation
    };
    hold(document.getElementById('r-shoot'), () => this.game.act('shoot', 'button'));
    hold(document.getElementById('r-spot'), () => this.game.act('spotlight', 'button'));
  }
}
