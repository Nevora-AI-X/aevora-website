// AEVORO: the VYRA pen taken apart and put back together, played from a rendered picture sequence.
// Frames live in vyra/frames (wide) and vyra/frames-tall (phones); each part has its own close-up in vyra/parts.
import { PARTS, SETS } from './vyra/vyra-parts.js';
const $ = id => document.getElementById(id);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas = $('explode3d'), box = $('xcanvas'), close = $('xclose');
if (canvas && box) {
  const g = canvas.getContext('2d'), keys = PARTS.map(p => p.key);
  const S = { ex: 0, sel: null, run: 0 }, V = { w: 1, h: 1, tall: false };
  let touched = false, played = false;

  // pictures: the first and last frames load early, the rest follow when the section is near
  const pics = {};
  const load = src => pics[src] ??= new Promise(ok => { const i = new Image(); i.onload = () => { pics[src].img = i; ok(i); }; i.onerror = () => ok(null); i.src = src; });
  const set = () => SETS[V.tall ? 'tall' : 'wide'];
  const src = i => `vyra/${set().dir}/${String(i).padStart(2, '0')}.webp`;
  const ready = () => Promise.all(Array.from({ length: set().n }, (_, i) => load(src(i))));
  const nearest = i => { for (let d = 0; d < set().n; d++) for (const j of [i - d, i + d]) { const im = j >= 0 && j < set().n && pics[src(j)]?.img; if (im) return im; } return null; };

  // the frame covers the stage; fit() also places the labels
  function fit() { const { w, h } = set(), k = Math.max(V.w / w, V.h / h); return { k, x: (V.w - w * k) / 2, y: (V.h - h * k) / 2, w: w * k, h: h * k }; }
  function draw() { const im = nearest(Math.round(S.ex * (set().n - 1))); if (!im) return; const f = fit(); g.imageSmoothingQuality = 'high'; g.drawImage(im, f.x, f.y, f.w, f.h); labels(); }
  function size() {
    const d = Math.min(devicePixelRatio || 1, 2); V.w = box.clientWidth; V.h = box.clientHeight; V.tall = V.w / V.h < 1;
    canvas.width = V.w * d; canvas.height = V.h * d; g.setTransform(d, 0, 0, d, 0, 0);
    PARTS.forEach((P, i) => { lbl[P.key].textContent = V.tall ? i + 1 : P.name; lbl[P.key].classList.toggle('pin', V.tall); });
    load(src(0)).then(draw); load(src(set().n - 1)).then(draw); draw();
  }

  // labels on the picture, with leader lines, and the list of parts below it
  const lbl = {}, btn = {}, line = {}, svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'leads'); svg.setAttribute('aria-hidden', 'true'); $('labels').appendChild(svg);
  PARTS.forEach((P, i) => {
    line[P.key] = svg.appendChild(document.createElementNS(svg.namespaceURI, 'line'));
    const open = async () => { const id = stop(); if (S.ex < 1) await separate(id); if (id === S.run) select(P.key); };
    const l = lbl[P.key] = document.createElement('button'); l.type = 'button'; l.className = 'lbl'; l.setAttribute('aria-label', P.name); l.addEventListener('click', open); $('labels').appendChild(l);
    const b = btn[P.key] = document.createElement('button'); b.type = 'button'; b.innerHTML = `<i>${i + 1}</i>${P.name}`; b.addEventListener('click', open); $('partBtns').appendChild(b);
  });
  function labels() {
    const show = S.ex > .97 && !S.sel, f = fit(), at = set().at; svg.classList.toggle('show', show && !V.tall);
    for (const k of keys) {
      const el = lbl[k], [ax, ay, lx, ly] = at[k]; el.classList.toggle('show', show); el.tabIndex = show ? 0 : -1;
      const hw = el.offsetWidth / 2 + 10, x = Math.min(V.w - hw, Math.max(hw, f.x + lx * f.w)), y = f.y + ly * f.h; el.style.left = x + 'px'; el.style.top = y + 'px';
      const n = line[k]; n.setAttribute('x1', f.x + ax * f.w); n.setAttribute('y1', f.y + ay * f.h); n.setAttribute('x2', x); n.setAttribute('y2', y);
    }
  }

  const text = (id, t) => { $(id).textContent = t; }, stage = t => text('stageTxt', t);
  // two stacked pictures cross-fade between close-ups
  const shots = [...box.querySelectorAll('.macro img')]; let top = 0;
  async function closeUp(P) {
    box.classList.toggle('near', !!P); close.hidden = !P; if (!P) { shots.forEach(i => i.classList.remove('on')); return; }
    const url = `vyra/parts/${P.key}.webp`; await load(url); if (S.sel !== P.key) return;
    top = 1 - top; shots[top].src = url; shots[top].alt = `Close-up of the ${P.name.toLowerCase()}`; shots[top].classList.add('on'); shots[1 - top].classList.remove('on'); shots[1 - top].alt = '';
  }
  function select(key) {
    S.sel = key; const P = PARTS.find(p => p.key === key), tb = $('pSpecs').tBodies[0]; tb.textContent = '';
    for (const k of keys) btn[k].classList.toggle('on', k === key);
    closeUp(P); labels();
    if (!P) { text('pIdx', 'Component'); text('pName', 'Select a component'); text('pFn', 'Press Separate, then choose any part of the pen, or pick one from the list.'); text('pEng', '–'); text('pBen', '–'); return; }
    text('pIdx', `Part ${PARTS.indexOf(P) + 1} of ${PARTS.length}${P.inside ? ' · inside, illustrated' : ''}`); text('pName', P.name); text('pFn', P.fn); text('pEng', P.eng); text('pBen', P.ben); stage(P.name);
    for (const [a, b] of P.specs) { const r = tb.insertRow(); r.insertCell().textContent = a; const c = r.insertCell(); c.textContent = b; if (b === 'To confirm') c.className = 'tbc'; }
  }

  const buttons = id => ['bExplore', 'bSeparate', 'bReassemble'].forEach(b => $(b).classList.toggle('on', b === id));
  const stop = () => { touched = true; return ++S.run; };
  const ease = k => k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
  const move = (id, to, ms) => new Promise(done => {
    const from = S.ex; if (reduce || from === to) { S.ex = to; draw(); return done(); } const t0 = performance.now(), dur = ms * Math.abs(to - from);
    requestAnimationFrame(function step(now) { if (id !== S.run) return done(); const k = Math.min(1, Math.max(0, (now - t0) / dur)); S.ex = from + (to - from) * ease(k); draw(); k < 1 ? requestAnimationFrame(step) : done(); });
  });
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function separate(id) { select(null); buttons('bSeparate'); stage('Separating'); await ready(); if (id !== S.run) return; await move(id, 1, 2300); if (id === S.run) stage('Choose a part'); }
  async function reassemble(id) { const near = !!S.sel; select(null); buttons('bReassemble'); stage('Reassembling'); await ready(); if (near && !reduce) await wait(450); if (id !== S.run) return; await move(id, 0, 2300); if (id === S.run) { stage('VYRA, complete'); buttons(null); } }
  async function tour(id) {
    await separate(id); buttons('bExplore'); if (!reduce) await wait(900);
    for (const [i, P] of PARTS.entries()) { if (id !== S.run) return; select(P.key); stage(`Tour · ${i + 1} of ${PARTS.length}`); if (PARTS[i + 1]) load(`vyra/parts/${PARTS[i + 1].key}.webp`); await wait(4600); }
    if (id === S.run) await reassemble(id);
  }
  $('bExplore').addEventListener('click', () => tour(stop()));
  $('bSeparate').addEventListener('click', () => separate(stop()));
  $('bReassemble').addEventListener('click', () => reassemble(stop()));
  const back = () => { stop(); select(null); buttons('bSeparate'); stage('Choose a part'); };
  close.addEventListener('click', () => { const k = S.sel; back(); lbl[k]?.focus({ preventScroll: true }); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && S.sel) back(); });

  // choose a part by clicking it in the picture
  const hit = e => { if (S.ex < .97 || S.sel) return null; const r = canvas.getBoundingClientRect(), f = fit(), x = (e.clientX - r.left - f.x) / f.w, y = (e.clientY - r.top - f.y) / f.h; let best = null, d = .09; for (const k of keys) { const [ax, ay] = set().at[k], q = Math.hypot(ax - x, (ay - y) * f.h / f.w); if (q < d) { d = q; best = k; } } return best; };
  canvas.addEventListener('pointermove', e => canvas.classList.toggle('pick', !!hit(e)));
  canvas.addEventListener('click', e => { const k = hit(e); if (k) { stop(); select(k); } });

  size(); new ResizeObserver(size).observe(box); stage('VYRA, complete');
  new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { o.disconnect(); ready(); } }, { rootMargin: '900px' }).observe(box);
  // the first time it is in view the pen opens by itself, then waits for the visitor
  new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { o.disconnect(); if (!played && !touched) { played = true; setTimeout(() => { if (!touched) separate(++S.run); }, 700); } } }, { threshold: .55 }).observe(box);
}
