// The mini AEVORO robot as a living mouse pointer.
//   mouse moves   it flies with its back jet, and its fingertip is the exact click point
//   mouse stops   it hovers, then lands and thinks about the section it is in
//   left alone    it sits down and sleeps until the mouse moves again
// Only for a real mouse: phones and tablets are left alone. Text fields and the scan camera keep the normal cursor.
// Over links and buttons it gets smaller, so that their words stay readable.
const fine = matchMedia('(hover:hover) and (pointer:fine)'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const POSE = /*POSE*/{"fly": {"size": 1, "tip": [0.0426, 0.1383], "jets": [[0.3835, 0.7209], [0.8043, 0.7035]], "down": 0.12, "blink": 1}, "think": {"size": 1, "foot": 0.9878, "top": 0.0217, "blink": 1}, "sleep": {"size": 1, "foot": 0.9878, "top": 0.0991}}/*END*/;
const SIZE = 100, BOX = 340, C = BOX / 2;                 // robot size and drawing area, in px
const THINK = 1100, SLEEP = 9000;           // ms without movement: over a button it only ever points, then sleeps
const TYPING = 'textarea,select,[contenteditable],input:not([type=button]):not([type=submit]):not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]),.cam';
const HOT = 'a,button,summary,label,[role=button],[data-add],.pick';
const IDEA = { top: 'dna', technology: 'gear', pillars: 'gear', skin: 'face', treatment: 'spark', devices: 'pen', innovation: 'bulb', about: 'heart', contact: 'mail' };
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (now, want, rate, dt) => now + (want - now) * (1 - Math.exp(-rate * dt));

// small line pictures for the thought bubble, drawn in a 24 x 24 square
const ICON = {
  dna: 'M7 3c0 6 10 6 10 12 0 3-2 4-3 6M17 3c0 6-10 6-10 12 0 3 2 4 3 6M8 6h8M8.500 17h7',
  gear: 'M12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.200 2.200M16.200 16.200l2.200 2.200M18.400 5.600l-2.200 2.200M7.800 16.200l-2.200 2.200',
  face: 'M12 3.500c4 0 6 3 6 7 0 5-3 10-6 10s-6-5-6-10c0-4 2-7 6-7M9.500 10v.8M14.500 10v.8M10 15c1.300 1 2.700 1 4 0M3 13h18',
  spark: 'M12 3c.8 5.500 3.500 8.200 9 9-5.500.8-8.200 3.500-9 9-.8-5.500-3.500-8.200-9-9 5.500-.8 8.200-3.500 9-9',
  pen: 'M15.500 3.500l5 5L10 19l-5-5zM5 14l-1.500 6.500L10 19M12.500 6.500l5 5',
  bulb: 'M9 17c0-3-3-4-3-8a6 6 0 0 1 12 0c0 4-3 5-3 8zM9.500 20.500h5',
  heart: 'M12 20C5 15 3.500 12 3.500 9A4.400 4.400 0 0 1 12 7a4.400 4.400 0 0 1 8.500 2c0 3-1.500 6-8.500 11',
  mail: 'M3.500 6h17v12h-17zM3.500 7l8.500 6 8.500-6',
};
for (const k in ICON) ICON[k] = new Path2D(ICON[k]);

if (fine.matches) start();

async function start() {
  const pic = {};
  try {
    await Promise.all(Object.keys(POSE).flatMap(p => ['', '-blink'].map(async b => {
      if (b && !POSE[p].blink) return;
      const i = new Image(); i.src = `vyra/robot/${p}${b}.webp`; await i.decode(); pic[p + b] = i;
    })));
  } catch { return; }                                    // no picture: the normal pointer stays

  const cv = document.createElement('canvas'), g = cv.getContext('2d'), root = document.documentElement;
  cv.className = 'robot-pointer'; cv.setAttribute('aria-hidden', 'true'); document.body.append(cv);
  let x = 0, y = 0, px = 0, py = 0, vx = 0, vy = 0, on = false, hot = false, press = false, home = document.body, idea = 'bulb';
  let raf = 0, last = 0, moved = 0, state = 'fly', since = 0, old = null, tilt = 0, jet = 0, grow = 1, side = 1, up = 0, blinkAt = 2500, puffs = [], spill = 0, dpr = 0;
  const now = () => performance.now();

  const go = (s, t) => { if (s !== state) { old = { p: posed(), t }; state = s; since = t; cv.dataset.state = s; } };
  const posed = () => (state === 'think' || state === 'sleep' ? state : 'fly');
  const hide = () => { on = false; cv.classList.remove('on'); root.classList.remove('robot-on'); cancelAnimationFrame(raf); raf = 0; };
  const wake = () => { moved = now(); if (state !== 'fly') go('fly', moved); };

  function show(e) {
    const t = e.target instanceof Element ? e.target : document.body;
    const box = t.closest('dialog[open]') || document.body;     // an open window sits above the page, so the robot moves into it
    if (box !== home) { home = box; box.append(cv); }
    if (t.closest(TYPING)) return hide();
    hot = !!t.closest(HOT);
    if (!on) { on = true; px = x; py = y; vx = vy = 0; puffs = []; cv.classList.add('on'); root.classList.add('robot-on'); }
    if (!raf) { last = now(); raf = requestAnimationFrame(frame); }
  }
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return hide();
    if (e.clientX === x && e.clientY === y && on) { hot = !!(e.target.closest && e.target.closest(HOT)); return; }   // the page moved, not the mouse
    x = e.clientX; y = e.clientY; wake(); show(e); place();
  }, { passive: true });
  addEventListener('wheel', () => on && wake(), { passive: true });
  addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') { press = true; wake(); } });
  for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, () => { press = false; });
  root.addEventListener('mouseleave', hide); addEventListener('blur', hide);

  const place = () => { cv.style.transform = `translate3d(${x - C}px,${y - C}px,0)`; };

  function frame(t) {
    raf = requestAnimationFrame(frame);
    const dt = clamp((t - last) / 1000, .001, .05); last = t;
    const quiet = t - moved;
    vx = ease(vx, (x - px) / dt, 14, dt); vy = ease(vy, (y - py) / dt, 14, dt); px = x; py = y;
    if (quiet > SLEEP) go('sleep', t);
    else if (quiet > THINK && !hot && state !== 'think') {
      const s = document.elementFromPoint(x, y)?.closest('[id]'); let n = s; while (n && !IDEA[n.id]) n = n.parentElement?.closest('[id]');
      idea = n ? IDEA[n.id] : 'bulb'; go('think', t);
    }
    if (state === 'fly') { side = 1; up = 0; } else if (t === since) { side = x > innerWidth - 170 ? -1 : 1; up = y > innerHeight - 130 ? 1 : 0; }

    const speed = Math.hypot(vx, vy), flying = state === 'fly';
    tilt = ease(tilt, flying ? clamp(vx * .022, -26, 26) + clamp(vy * .008, -8, 8) : 0, 9, dt);
    jet = ease(jet, flying ? (still ? 0 : .42 + clamp(speed / 900, 0, 1)) : 0, flying ? 12 : 7, dt);
    grow = ease(grow, press ? (hot ? .58 : .86) : hot && flying ? .66 : 1, 18, dt);
    draw(t, dt, speed);
  }

  // where a pose stands: turn point on the page (0,0 = click point), the same point on the picture, angle, stretch
  function stand(p, t) {
    const q = POSE[p], s = SIZE * q.size, w = t / 1000, a = still ? 0 : 1;
    if (p === 'fly') return { ox: 0, oy: 0, ax: q.tip[0], ay: q.tip[1], r: tilt + a * Math.sin(w * 2.6) * 2.2, sx: grow, sy: grow, s };
    const gx = side * 52, gy = up ? -10 : SIZE + 8;       // feet beside the click point, so nothing is covered
    if (p === 'think') return { ox: gx, oy: gy + a * Math.sin(w * 2) * 1.5, ax: .5, ay: q.foot, r: a * (Math.sin(w * 1.15) * 3.2), sx: 1, sy: 1 + a * Math.sin(w * 2.3) * .012, s };
    const b = a * Math.sin(w * 1.7);
    return { ox: gx, oy: gy, ax: .5, ay: q.foot, r: b * .9, sx: 1 - b * .012, sy: 1 + b * .026, s };
  }

  function robot(p, t, alpha, pop, dt) {
    const q = POSE[p], k = stand(p, t), blink = q.blink && !still && t > blinkAt;
    if (t > blinkAt + 150) blinkAt = t + 1800 + Math.random() * 2600;
    g.save(); g.globalAlpha = alpha; g.translate(k.ox, k.oy); g.rotate(k.r * Math.PI / 180); g.scale(k.sx * pop, k.sy * (2 - pop));
    g.translate(-k.ax * k.s, -k.ay * k.s);
    if (p === 'fly' && jet > .03) for (const [nx, ny] of q.jets) {
      flame(nx * k.s, ny * k.s, q.down, t + nx * 900);
      const m = g.getTransform(), e = m.transformPoint(new DOMPoint(nx * k.s, ny * k.s)); spill += dt * jet * 45;
      if (jet > .6 && spill > 1) { spill = 0; puffs.push({ x: x + e.x / dpr - C, y: y + e.y / dpr - C, u: (Math.random() - .5) * 26 - vx * .05, v: 60 + Math.random() * 30, r: 2 + Math.random() * 2.5, a: 1 }); }
    }
    g.shadowColor = 'rgba(10,24,44,.3)'; g.shadowBlur = 7 * dpr; g.shadowOffsetY = 4 * dpr;
    g.drawImage(pic[p + (blink ? '-blink' : '')], 0, 0, k.s, k.s); g.restore();
    return k;
  }

  function flame(fx, fy, ang, t) {
    const f = .8 + .2 * Math.sin(t * .05) * Math.sin(t * .031), L = (11 + 33 * jet) * f, W = 4.6 + 2.8 * jet;
    g.save(); g.translate(fx, fy); g.rotate(ang);
    for (const [w, l, c0, c1] of [[W * 1.7, L, 'rgba(22,139,255,.55)', 'rgba(22,139,255,0)'], [W, L * .72, 'rgba(110,222,255,.95)', 'rgba(53,190,245,0)'], [W * .5, L * .42, '#fff', 'rgba(255,255,255,0)']]) {
      const n = g.createLinearGradient(0, 0, 0, l); n.addColorStop(0, c0); n.addColorStop(1, c1); g.fillStyle = n;
      g.beginPath(); g.moveTo(-w / 2, 0); g.quadraticCurveTo(-w * .62, l * .45, 0, l); g.quadraticCurveTo(w * .62, l * .45, w / 2, 0); g.closePath(); g.fill();
    }
    g.restore();
  }

  function bubble(t, k) {                                // dots, then the idea, then dots again
    const a = (t - since) / 1000, q = POSE.think, hx = k.ox + side * 20, hy = k.oy - k.s * (q.foot - q.top) - 2, cx = hx + side * 30, cy = hy - 20;
    const show = (d, r, bx, by) => { const s = clamp((a - d) * 5, 0, 1), o = s < 1 ? s * (1.7 - .7 * s) : 1; if (o > 0) { g.beginPath(); g.arc(bx, by, r * o, 0, TAU); g.fill(); g.stroke(); } return o; };
    g.save(); g.fillStyle = '#fff'; g.strokeStyle = 'rgba(22,100,200,.35)'; g.lineWidth = 1; g.shadowColor = 'rgba(10,24,44,.18)'; g.shadowBlur = 6 * dpr;
    show(.15, 2.4, hx, hy + 3); show(.3, 3.8, hx + side * 7, hy - 4);
    const o = show(.45, 18, cx, cy + Math.sin(t / 600) * 1.2); g.shadowColor = 'transparent';
    if (o >= 1) {
      const c = (a - .65) % 4.4, y0 = cy + Math.sin(t / 600) * 1.2;
      if (c < 2 || still) for (let i = 0; i < 3; i++) { const h = Math.max(0, Math.sin(c * 6 - i * .8)); g.fillStyle = `rgba(22,120,240,${.35 + h * .65})`; g.beginPath(); g.arc(cx - 7 + i * 7, y0 - h * 3, 2.3, 0, TAU); g.fill(); }
      else { const z = clamp((c - 2) * 6, 0, 1), m = .95 * z * (c > 4.15 ? (4.4 - c) * 4 : 1); g.translate(cx, y0); g.scale(m, m); g.translate(-12, -12); g.strokeStyle = '#1274E8'; g.lineWidth = 1.7; g.lineCap = g.lineJoin = 'round'; g.stroke(ICON[idea]); }
    }
    g.restore();
  }

  function snore(t, k) {
    const q = POSE.sleep; g.save(); g.textAlign = 'center'; g.lineJoin = 'round';
    for (let i = 0; i < 3; i++) {
      const c = still ? .3 + i * .22 : ((t - since) / 2600 + i / 3) % 1, a = Math.sin(Math.min(1, c * 1.15) * Math.PI);
      if (!still && (t - since) / 2600 < i / 3) continue;
      const f = 9 + c * 9; g.globalAlpha = Math.max(0, a); g.font = `600 ${f}px "Space Grotesk",sans-serif`;
      const zx = k.ox + side * (22 + c * 24) + Math.sin(c * 7) * 3, zy = k.oy - k.s * (q.foot - q.top) + 8 - c * 36;
      g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.9)'; g.strokeText('z', zx, zy); g.fillStyle = '#1274E8'; g.fillText('z', zx, zy);
    }
    g.restore();
  }

  function draw(t, dt) {
    const d = Math.min(3, devicePixelRatio || 1); if (d !== dpr) { dpr = d; cv.width = cv.height = BOX * d; }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, BOX, BOX); g.translate(C, C); g.imageSmoothingQuality = 'high';
    puffs = puffs.filter(p => (p.a -= dt * 2.3) > 0);
    for (const p of puffs) { p.x += p.u * dt; p.y += p.v * dt; p.r += dt * 9; g.fillStyle = `rgba(150,205,250,${p.a * .38})`; g.beginPath(); g.arc(p.x - x, p.y - y, p.r, 0, TAU); g.fill(); }
    const c = still ? 1 : clamp((t - since) / 200, 0, 1), now = posed();
    if (old && c < 1 && old.p !== now) robot(old.p, t, 1 - c, 1, dt); else old = null;
    const k = robot(now, t, old ? c : 1, 1 + (still ? 0 : Math.sin(clamp((t - since) / 420, 0, 1) * TAU) * .05), dt);
    if (state !== 'fly') { g.fillStyle = '#168BFF'; g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0, 3.5, 0, TAU); g.fill(); g.stroke(); }   // the click point stays marked
    if (state === 'think') bubble(t, k); if (state === 'sleep') snore(t, k);
  }
}
