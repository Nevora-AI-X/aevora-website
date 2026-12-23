// Finds wrinkles, fine lines, dark spots, pimples (small red spots) and pores in a face photo. Plain pixel measurements, run in the browser:
// nothing is uploaded and no outside service is used. Every length is relative to the width of the face,
// so the same face reads alike in a small and a large photo.
//
// readSkin({data,width,height}, points): RGBA pixels and MediaPipe's 478 face points (0 to 1 across the picture).

// Areas of the face, as MediaPipe point numbers; [a, b, t] is a point part of the way from a to b. Eyes, brows, lips and nostrils are left out.
export const AREAS = {
  forehead: [[54, 68, .7], [103, 104, .5], [67, 69, .4], [109, 108, .4], [10, 151, .4], [338, 337, .4], [297, 299, .4], [332, 333, .5], [284, 298, .7], 293, 334, 296, 336, 9, 107, 66, 105, 63],
  frown: [107, 9, 336, 285, 8, 55],
  eyeR: [113, [156, 33, .15], [139, 33, .25], [34, 33, .3], [227, 33, .3], [116, 33, .15], 111, 31, 226],
  eyeL: [342, [383, 263, .15], [368, 263, .25], [264, 263, .3], [447, 263, .3], [345, 263, .15], 340, 261, 446],
  underR: [31, 228, 229, 230, 231, 232, 121, 120, 119, 118, 117, 111],
  underL: [261, 448, 449, 450, 451, 452, 350, 349, 348, 347, 346, 340],
  cheekR: [116, 117, 118, 119, 100, 142, 203, 206, 207, 187, 147, 123],
  cheekL: [345, 346, 347, 348, 329, 371, 423, 426, 427, 411, 376, 352],
  lowR: [147, 187, 207, 216, 212, 202, 211, 170, 169, 135, 138, 215, 177],
  lowL: [376, 411, 427, 436, 432, 422, 431, 395, 394, 364, 367, 435, 401],
  chin: [202, 204, 194, 201, 200, 421, 418, 424, 422, 431, 395, 369, 175, 140, 170, 211],
  smileR: [129, 203, 206, 216, 212, 186, 92, 165],
  smileL: [358, 423, 426, 436, 432, 410, 322, 391],
  nose: [122, 6, 351, 412, 399, 437, 420, 360, 275, 4, 45, 131, 198, 217, 174, 188]
};

// The corner points of an area.
export const outline = (name, P) => AREAS[name].map(i => Array.isArray(i) ? [0, 1].map(k => P[i[0]][k] + (P[i[1]][k] - P[i[0]][k]) * i[2]) : P[i]);

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// Shrinks by averaging whole areas, so fine detail does not turn into false speckle.
function shrink(src, W, H) {
  const { data, width: w, height: h } = src, out = [0, 1, 2].map(() => new Float32Array(W * H)), sx = w / W, sy = h / H;
  for (let y = 0; y < H; y++) {
    const y0 = y * sy, y1 = Math.min(h, y0 + sy);
    for (let x = 0; x < W; x++) {
      const x0 = x * sx, x1 = Math.min(w, x0 + sx);
      let r = 0, g = 0, b = 0, n = 0;
      for (let v = Math.floor(y0); v < y1; v++) {
        const wy = Math.min(v + 1, y1) - Math.max(v, y0);
        for (let u = Math.floor(x0); u < x1; u++) {
          const k = wy * (Math.min(u + 1, x1) - Math.max(u, x0)), p = (v * w + u) * 4;
          r += data[p] * k; g += data[p + 1] * k; b += data[p + 2] * k; n += k;
        }
      }
      const i = y * W + x; out[0][i] = r / n; out[1][i] = g / n; out[2][i] = b / n;
    }
  }
  return out;
}

function blur(a, W, H, s) {
  const r = Math.ceil(s * 3), k = new Float32Array(2 * r + 1); let t = 0;
  for (let i = -r; i <= r; i++) t += k[i + r] = Math.exp(-i * i / (2 * s * s));
  for (let i = 0; i < k.length; i++) k[i] /= t;
  const m = new Float32Array(W * H), o = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    const q = y * W;
    for (let x = 0; x < W; x++) {
      let v = 0;
      if (x >= r && x < W - r) for (let i = -r; i <= r; i++) v += k[i + r] * a[q + x + i];
      else for (let i = -r; i <= r; i++) v += k[i + r] * a[q + Math.min(W - 1, Math.max(0, x + i))];
      m[q + x] = v;
    }
  }
  for (let y = 0; y < H; y++) for (let i = -r; i <= r; i++) { const q = Math.min(H - 1, Math.max(0, y + i)) * W, c = k[i + r], p = y * W; for (let x = 0; x < W; x++) o[p + x] += c * m[q + x]; }
  return o;
}

function fill(poly, W, H, mask, bit) {
  const ys = poly.map(p => p[1]), y0 = Math.max(0, Math.floor(Math.min(...ys))), y1 = Math.min(H - 1, Math.ceil(Math.max(...ys)));
  for (let y = y0; y <= y1; y++) {
    const xs = [];
    for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; if ((a[1] <= y) !== (b[1] <= y)) xs.push(a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); }
    xs.sort((p, q) => p - q);
    for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.max(0, Math.ceil(xs[i])); x <= Math.min(W - 1, xs[i + 1]); x++) mask[y * W + x] |= bit;
  }
}

const NAMES = Object.keys(AREAS), BIT = Object.fromEntries(NAMES.map((n, i) => [n, 1 << i]));
const median = a => { const s = Float32Array.from(a).sort(); return s.length ? s[s.length >> 1] : 0; };

// The face at a chosen size: log colour planes, area mask (skin only) and scale.
function prepare(src, points, faceW) {
  const P0 = points.map(p => [(p.x ?? p[0]) * src.width, (p.y ?? p[1]) * src.height]), native = dist(P0[234], P0[454]);
  const z = Math.min(1, faceW / native), xs = P0.map(p => p[0]), ys = P0.map(p => p[1]), pad = native * .06;
  const x0 = Math.max(0, Math.floor(Math.min(...xs) - pad)), y0 = Math.max(0, Math.floor(Math.min(...ys) - pad)), x1 = Math.min(src.width, Math.ceil(Math.max(...xs) + pad)), y1 = Math.min(src.height, Math.ceil(Math.max(...ys) + pad));
  const cw = x1 - x0, ch = y1 - y0, cut = new Uint8ClampedArray(cw * ch * 4);
  for (let y = 0; y < ch; y++) cut.set(src.data.subarray(((y + y0) * src.width + x0) * 4, ((y + y0) * src.width + x1) * 4), y * cw * 4);
  const W = Math.round(cw * z), H = Math.round(ch * z), [R, G, B] = shrink({ data: cut, width: cw, height: ch }, W, H);
  const P = P0.map(p => [(p[0] - x0) * z, (p[1] - y0) * z]), F = native * z, n = W * H, area = new Uint16Array(n);
  for (const name of NAMES) fill(outline(name, P), W, H, area, BIT[name]);
  const Y = new Float32Array(n), lr = new Float32Array(n), lg = new Float32Array(n), lb = new Float32Array(n);
  for (let i = 0; i < n; i++) { Y[i] = Math.log(.299 * R[i] + .587 * G[i] + .114 * B[i] + 6); lr[i] = Math.log(R[i] + 6); lg[i] = Math.log(G[i] + 6); lb[i] = Math.log(B[i] + 6); }
  // Leave out what is not skin: hair, glasses, glare and anything far from the face's own colour.
  const wide = blur(Y, W, H, F * .006), ca = blur(lr.map((v, i) => v - lb[i]), W, H, F * .006), at = [], ac = [];
  for (let i = 0; i < n; i += 7) if (area[i]) { at.push(wide[i]); ac.push(ca[i]); }
  const my = median(at), mc = median(ac), bad = new Float32Array(n);
  for (let i = 0; i < n; i++) if (wide[i] < my - .75 || Math.abs(ca[i] - mc) > .45 || (R[i] > 250 && G[i] > 246 && B[i] > 240)) bad[i] = 1;
  // The plain border added around a photo that was cropped close to the face.
  for (let i = 0; i < n; i++) if (Math.abs(R[i] - 233) < 4 && Math.abs(G[i] - 238) < 4 && Math.abs(B[i] - 244) < 4) bad[i] = 9;
  const near = blur(bad, W, H, F * .012);
  for (let i = 0; i < n; i++) if (near[i] > .03) area[i] = 0;
  const back = p => [((p[0] + .5) / z + x0) / src.width, ((p[1] + .5) / z + y0) / src.height];
  return { W, H, F, native, area, Y, lr, lg, lb, P, back };
}

// Curvature at one size: how much darker a point is than its sides, along (k2) and across (k1) the mark.
function curve(a, W, H, s) {
  const g = blur(a, W, H, s), n = W * H, k1 = new Float32Array(n), k2 = new Float32Array(n), th = new Float32Array(n), q = s * s;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x, xx = (g[i - 1] + g[i + 1] - 2 * g[i]) * q, yy = (g[i - W] + g[i + W] - 2 * g[i]) * q, xy = (g[i + W + 1] + g[i - W - 1] - g[i + W - 1] - g[i - W + 1]) / 4 * q;
    const t = (xx + yy) / 2, d = Math.hypot((xx - yy) / 2, xy);
    k1[i] = t + d; k2[i] = t - d; th[i] = .5 * Math.atan2(2 * xy, xx - yy); // direction across the mark
  }
  return { g, k1, k2, th };
}

const count = (f, bits) => { let c = 0; for (let i = 0; i < f.area.length; i++) if (f.area[i] & bits) c++; return c; };

function findLines(f) {
  const { W, H, F, area, lg, P } = f, n = W * H, best = new Float32Array(n), dir = new Float32Array(n);
  for (const s of [.0032, .005, .0075]) {
    const c = curve(lg, W, H, Math.max(.9, F * s));
    for (let i = 0; i < n; i++) if (area[i]) { const v = c.k1[i] - 1.5 * Math.abs(c.k2[i]); if (v > best[i]) { best[i] = v; dir[i] = c.th[i]; } }
  }
  const roll = Math.atan2(P[263][1] - P[33][1], P[263][0] - P[33][0]), up = BIT.frown, side = BIT.eyeR | BIT.eyeL, under = BIT.underR | BIT.underL;
  // Lines run across the forehead, up between the brows and outwards from the eyes. Hair mostly does not.
  const okDir = (i, t) => {
    let a = Math.abs(((t - roll) % Math.PI + Math.PI) % Math.PI - Math.PI / 2) * 180 / Math.PI; // 0: runs across the face, 90: up and down
    const m = area[i];
    if (m & up) return a > 50;
    if (m & BIT.forehead) return a < 35;
    if (m & side) return a < 60;
    if (m & (BIT.smileR | BIT.smileL)) return a > 25; // the fold from the nose to the mouth
    return !!(m & under) && a < 60;
  };
  const LO = .006, HI = .012, ridge = new Uint8Array(n);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x, v = best[i]; if (v < LO || v > .3 || !okDir(i, dir[i])) continue;
    const dx = Math.round(Math.cos(dir[i])), dy = Math.round(Math.sin(dir[i]));
    if (v >= best[i + dy * W + dx] && v >= best[i - dy * W - dx]) ridge[i] = v > HI ? 2 : 1;
  }
  const seen = new Uint8Array(n), lines = [];
  for (let i0 = 0; i0 < n; i0++) {
    if (ridge[i0] !== 2 || seen[i0]) continue;
    const st = [i0], px = []; seen[i0] = 1;
    while (st.length) { const i = st.pop(); px.push(i); for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const j = i + dy * W + dx; if (j >= 0 && j < n && ridge[j] && !seen[j]) { seen[j] = 1; st.push(j); } } }
    let ax = 1e9, bx = 0, ay = 1e9, by = 0, sum = 0; const where = {};
    for (const i of px) { const x = i % W, y = i / W | 0; ax = Math.min(ax, x); bx = Math.max(bx, x); ay = Math.min(ay, y); by = Math.max(by, y); sum += best[i]; for (const k of NAMES) if (area[i] & BIT[k]) where[k] = (where[k] || 0) + 1; }
    const len = Math.hypot(bx - ax, by - ay); if (len < F * .025 || px.length < len * .6) continue;
    lines.push({ len: len / F, depth: sum / px.length, area: Object.entries(where).sort((p, q) => q[1] - p[1])[0][0], px });
  }
  return lines;
}

// The same picture seen at several mark sizes.
const layers = (Y, f, sizes) => sizes.map(s => Math.max(.8, f.F * s)).map(s => ({ s, ...curve(Y, f.W, f.H, s) }));

// Round marks darker than the skin around them, or lighter ones with light set.
function findDots(f, sizes, bits, min, light) {
  const { W, H, area } = f, dots = [], K1 = light ? 'k2' : 'k1', K2 = light ? 'k1' : 'k2', q = light ? -1 : 1;
  for (const L of sizes) {
    const k1 = L[K1], k2 = L[K2], at = {}; // for light marks both curvatures change sign and swap places
    for (let i = 0; i < area.length; i += 3) if (area[i] & bits) (at[area[i]] ||= []).push(Math.abs(k1[i] + k2[i]) / 2);
    const rough = {}; for (const k in at) rough[k] = median(at[k]) / .6745;
    const r = Math.max(1, Math.round(L.s));
    for (let y = r + 1; y < H - r - 1; y++) for (let x = r + 1; x < W - r - 1; x++) {
      const i = y * W + x; if (!(area[i] & bits)) continue;
      const v = q * (k1[i] + k2[i]) / 2; if (v < min || q * k2[i] < .45 * q * k1[i]) continue;
      let top = true; for (let dy = -r; dy <= r && top; dy++) for (let dx = -r; dx <= r; dx++) { const j = i + dy * W + dx; if (j !== i && q * (k1[j] + k2[j]) / 2 > v) { top = false; break; } }
      if (!top) continue;
      dots.push({ x, y, r: L.s * 1.6, v, noise: rough[area[i]] });
    }
  }
  dots.sort((a, b) => b.v - a.v);
  const keep = []; for (const d of dots) if (!keep.some(k => Math.hypot(k.x - d.x, k.y - d.y) < Math.max(k.r, d.r) * 1.3)) keep.push(d);
  return keep;
}

// How much darker the middle is than a ring around it, for each colour.
function ringOf(f, d) {
  const { W, H, lr, lg, lb } = f, a = [0, 0, 0], b = [0, 0, 0]; let n = 0, m = 0; const R = Math.ceil(d.r * 2.4);
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
    const x = d.x + dx, y = d.y + dy, q = Math.hypot(dx, dy); if (x < 0 || y < 0 || x >= W || y >= H) continue; const i = y * W + x;
    if (q <= Math.max(.8, d.r * .6)) { a[0] += lr[i]; a[1] += lg[i]; a[2] += lb[i]; n++; } else if (q > d.r * 1.6 && q <= R) { b[0] += lr[i]; b[1] += lg[i]; b[2] += lb[i]; m++; }
  }
  return a.map((v, k) => b[k] / m - v / n);
}

// Dots in a photo are partly camera grain. Grain makes as many light dots as dark ones; freckles, spots and
// pores are only dark. So light dots are counted too, and taken off the total.
const SPOT = [.0045, .007, .011], PIMPLE = [.01, .014, .02], PORE = [.0022, .003];
// Brown marks darken blue most and red a little. Pimples darken green and blue but hardly red.
const isSpot = d => d.c[1] > .04 && d.c[0] > 0 && d.c[2] > d.c[0] && d.v > 2.5 * d.noise;
const isPimple = d => d.c[1] - d.c[0] > .045 && d.c[0] < .7 * d.c[1] && d.c[2] < 2.2 * d.c[1] && d.v > 4.5 * d.noise;
const pick = (f, sizes, bits, min, ok, light) => findDots(f, sizes, bits, min, light).map(d => ({ ...d, c: ringOf(f, d).map(v => light ? -v : v) })).filter(ok);

// Where each of the five steps begins, from "very few" up. Set on one group of faces (see README).
export const CUTS = { lines: [.15, .35, .7, 1.3], fine: [.15, .35, .6, .95], spots: [2, 5, 12, 25], pimples: [.3, .8, 1.4, 2.2], pores: [80, 250, 650, 1400] };
export const PORE_FACE = 480; // pores need at least this many pixels across the face
const DEEP = .03, FINE = .016; // how dark a line is: from FINE up it is a fine line, from DEEP up a wrinkle
// Only as many marks are shown as there are dark ones beyond the light ones, strongest first, so grain is not circled.
const best = (dark, pale) => dark.slice().sort((a, b) => b.v / b.noise - a.v / a.noise).slice(0, Math.max(0, dark.length - pale.length));
const FEW = ['lines', 'fine', 'spots', 'pimples']; // four marks or more are never "very few"
const step = (v, c) => c.filter(x => v >= x).length;

export function readSkin(src, points) {
  const f = prepare(src, points, 640), bitsOf = a => a.reduce((m, k) => m | BIT[k], 0), size = f.F ** 2;
  const seen = names => { // how much of these areas is clear skin
    let a = 0, b = 0;
    for (const k of names) { const m = new Uint16Array(f.W * f.H); fill(outline(k, f.P), f.W, f.H, m, 1); for (let i = 0; i < m.length; i++) if (m[i]) { b++; if (f.area[i]) a++; } }
    return b ? a / b : 0;
  };
  const main = ['forehead', 'cheekR', 'cheekL', 'nose', 'underR', 'underL'], poreAreas = ['cheekR', 'cheekL', 'nose'], out = { faceWidth: Math.round(f.native) };
  const say = (name, score, s, marks) => out[name] = { score, seen: s, level: s < .5 ? null : Math.max(step(score, CUTS[name]), marks.length > 3 && FEW.includes(name) ? 1 : 0), marks };

  const lines = findLines(f), long = a => a.reduce((s, l) => s + l.len, 0), path = l => l.px.map(i => f.back([i % f.W, i / f.W | 0]));
  const smile = l => l.area === 'smileR' || l.area === 'smileL', deep = lines.filter(l => l.depth > DEEP && !smile(l)), fine = lines.filter(l => l.depth > FINE && l.depth <= DEEP && l.len > .035);
  const lineSeen = seen(['forehead', 'frown', 'eyeR', 'eyeL']);
  say('lines', long(deep), lineSeen, deep.map(path));
  say('fine', long(fine), lineSeen, fine.map(path));

  // The lower face counts too, unless a beard or stubble makes it much rougher than the cheeks.
  const dark = layers(f.Y, f, SPOT), rough = k => { const v = []; for (let i = 0; i < f.area.length; i++) if (f.area[i] & BIT[k]) v.push(Math.abs(dark[0].k1[i] + dark[0].k2[i])); return median(v); };
  const usual = [...poreAreas.map(rough)].sort((a, b) => a - b)[1], smooth = ['lowR', 'lowL', 'chin'].filter(k => rough(k) < 2.2 * usual);
  const red = layers(f.lg.map((v, i) => v - f.lr[i]), f, PIMPLE), pb = bitsOf(['forehead', 'cheekR', 'cheekL', 'nose', ...smooth]);
  const pimples = pick(f, red, pb, .008, isPimple), notRed = pick(f, red, pb, .008, isPimple, true), redness = a => a.reduce((s, d) => s + d.c[1] - d.c[0], 0);
  const mark = d => [...f.back([d.x, d.y]), d.r / f.native], dotSeen = seen(main);
  say('pimples', (redness(pimples) - redness(notRed)) / Math.max(.08, count(f, pb) / size), dotSeen, best(pimples, notRed).map(mark));

  const sb = bitsOf([...main, 'eyeR', 'eyeL', ...smooth]), own = d => !pimples.some(p => Math.hypot(p.x - d.x, p.y - d.y) < p.r), sum = a => a.reduce((s, d) => s + d.c[1], 0);
  const spots = pick(f, dark, sb, .006, isSpot).filter(own), pale = pick(f, dark, sb, .006, isSpot, true);
  say('spots', (sum(spots) - sum(pale)) / Math.max(.05, count(f, sb) / size), dotSeen, best(spots, pale).map(mark));

  const poreSeen = seen(poreAreas);
  if (f.native < PORE_FACE) out.pores = { score: null, seen: poreSeen, level: null, small: true, marks: [] };
  else {
    const h = f.native > 660 ? prepare(src, points, 1000) : f, hb = bitsOf(poreAreas), k = h.F / f.F, big = [...spots.filter(d => d.c[1] > .07), ...pimples].map(d => [(d.x + .5) * k, (d.y + .5) * k, d.r * k * 1.1]);
    const at = layers(h.Y, h, PORE), small = light => findDots(h, at, hb, .015, light).filter(d => !big.some(b => Math.hypot(b[0] - d.x, b[1] - d.y) < b[2]));
    const holes = small(false), grain = small(true);
    say('pores', (holes.length - grain.length / 2) / Math.max(.05, count(h, hb) / h.F ** 2), poreSeen, best(holes, grain.slice(grain.length >> 1)).map(d => h.back([d.x, d.y])));
  }
  return out;
}

// Used as a worker by the page, so the scan animation stays smooth.
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope)
  self.onmessage = e => { try { self.postMessage({ res: readSkin(e.data.image, e.data.points) }); } catch (err) { self.postMessage({ error: String(err) }); } };
