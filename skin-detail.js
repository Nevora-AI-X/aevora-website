// Finds visible lines, dark spots and pores in a face photo. Plain pixel measurements, run in the browser:
// nothing is uploaded and no outside service is used. Every length is relative to the width of the face,
// so the same face reads alike in a small and a large photo.
//
// readSkin({data,width,height}, points): RGBA pixels and MediaPipe's 478 face points (0 to 1 across the picture).

// Areas of the face, as MediaPipe point numbers; [a, b, t] is a point part of the way from a to b. Eyes, brows, lips, nostrils and beard areas are left out.
export const AREAS = {
  forehead: [[54, 68, .7], [103, 104, .5], [67, 69, .4], [109, 108, .4], [10, 151, .4], [338, 337, .4], [297, 299, .4], [332, 333, .5], [284, 298, .7], 293, 334, 296, 336, 9, 107, 66, 105, 63],
  frown: [107, 9, 336, 285, 8, 55],
  eyeR: [113, [156, 33, .15], [139, 33, .25], [34, 33, .3], [227, 33, .3], [116, 33, .15], 111, 31, 226],
  eyeL: [342, [383, 263, .15], [368, 263, .25], [264, 263, .3], [447, 263, .3], [345, 263, .15], 340, 261, 446],
  underR: [31, 228, 229, 230, 231, 232, 121, 120, 119, 118, 117, 111],
  underL: [261, 448, 449, 450, 451, 452, 350, 349, 348, 347, 346, 340],
  cheekR: [116, 117, 118, 119, 100, 142, 203, 206, 207, 187, 147, 123],
  cheekL: [345, 346, 347, 348, 329, 371, 423, 426, 427, 411, 376, 352],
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
    return !!(m & under) && a < 60;
  };
  const LO = .010, HI = .022, ridge = new Uint8Array(n);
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
    const len = Math.hypot(bx - ax, by - ay); if (len < F * .035 || px.length < len * .6) continue;
    lines.push({ len: len / F, depth: sum / px.length, area: Object.entries(where).sort((p, q) => q[1] - p[1])[0][0], px });
  }
  return lines;
}

// Round marks darker than the skin around them.
function findDots(f, sizes, bits, min, light) {
  const { W, H, F, area } = f, Y = light ? f.Y.map(v => -v) : f.Y, dots = [];
  for (const s of sizes) {
    const L = { s: Math.max(.8, F * s), ...curve(Y, W, H, Math.max(.8, F * s)) }, at = {};
    for (let i = 0; i < area.length; i += 3) if (area[i] & bits) (at[area[i]] ||= []).push(Math.abs(L.k1[i] + L.k2[i]) / 2);
    const rough = {}; for (const k in at) rough[k] = median(at[k]) / .6745;
    const r = Math.max(1, Math.round(L.s));
    for (let y = r + 1; y < H - r - 1; y++) for (let x = r + 1; x < W - r - 1; x++) {
      const i = y * W + x; if (!(area[i] & bits)) continue;
      const v = (L.k1[i] + L.k2[i]) / 2; if (v < min || L.k2[i] < .45 * L.k1[i]) continue;
      let top = true; for (let dy = -r; dy <= r && top; dy++) for (let dx = -r; dx <= r; dx++) { const j = i + dy * W + dx; if (j !== i && (L.k1[j] + L.k2[j]) / 2 > v) { top = false; break; } }
      if (!top) continue;
      dots.push({ x, y, r: L.s * 1.6, v, area: NAMES.find(k => area[i] & BIT[k] & bits), noise: rough[area[i]], i });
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
const SPOT = [.0045, .007, .011], PORE = [.0022, .003];
const isSpot = d => d.c[1] > .07 && d.c[0] > 0 && d.c[2] > d.c[0] * 1.2 && d.v > 3 * d.noise;
const spotsIn = (f, bits, light) => findDots(f, SPOT, bits, .012, light).map(d => ({ ...d, c: ringOf(f, d).map(v => light ? -v : v) })).filter(isSpot);

// Where few, some and many begin. Set on one group of faces, then checked on others (see README).
export const CUTS = { lines: [.3, .7], spots: [6, 14], pores: [300, 1000] };
export const PORE_FACE = 550; // pores need at least this many pixels across the face
const LEVELS = ['few', 'some', 'many'], WEIGHT = { underR: .3, underL: .3 }; // everyone has some creases under the eyes
const level = (v, c) => LEVELS[(v >= c[0]) + (v >= c[1])];

export function readSkin(src, points) {
  const f = prepare(src, points, 640), seen = names => { // how much of these areas is clear skin
    let a = 0, b = 0;
    for (const k of names) { const m = new Uint16Array(f.W * f.H); fill(outline(k, f.P), f.W, f.H, m, 1); for (let i = 0; i < m.length; i++) if (m[i]) { b++; if (f.area[i]) a++; } }
    return b ? a / b : 0;
  };
  const dotAreas = ['forehead', 'cheekR', 'cheekL', 'nose', 'underR', 'underL'], poreAreas = ['cheekR', 'cheekL', 'nose'], bitsOf = a => a.reduce((m, k) => m | BIT[k], 0);
  const out = { faceWidth: Math.round(f.native) };

  const lines = findLines(f).filter(l => l.depth > .02), lineScore = lines.reduce((s, l) => s + l.len * (WEIGHT[l.area] || 1), 0);
  const lineSeen = seen(['forehead', 'frown', 'eyeR', 'eyeL']);
  out.lines = { score: lineScore, seen: lineSeen, level: lineSeen < .5 ? null : level(lineScore, CUTS.lines), marks: lines.map(l => l.px.map(i => f.back([i % f.W, i / f.W | 0]))) };

  const sb = bitsOf(dotAreas), dark = spotsIn(f, sb), pale = spotsIn(f, sb, true), sum = a => a.reduce((s, d) => s + d.c[1], 0);
  const spotScore = (sum(dark) - sum(pale)) / Math.max(.05, count(f, sb) / f.F ** 2), spotSeen = seen(dotAreas);
  out.spots = { score: spotScore, seen: spotSeen, level: spotSeen < .5 ? null : level(spotScore, CUTS.spots), marks: dark.map(d => [...f.back([d.x, d.y]), d.r / f.native]) };

  const poreSeen = seen(poreAreas);
  if (f.native < PORE_FACE || poreSeen < .5) out.pores = { score: null, seen: poreSeen, level: null, marks: [] };
  else {
    const h = f.native > 660 ? prepare(src, points, 1000) : f, pb = bitsOf(poreAreas), k = h.F / f.F, big = dark.map(d => [(d.x + .5) * k, (d.y + .5) * k, d.r * k * 1.1]);
    const small = light => findDots(h, PORE, pb, .015, light).filter(d => !big.some(b => Math.hypot(b[0] - d.x, b[1] - d.y) < b[2]));
    const holes = small(false), score = (holes.length - small(true).length / 2) / Math.max(.05, count(h, pb) / h.F ** 2);
    out.pores = { score, seen: poreSeen, level: level(score, CUTS.pores), marks: holes.map(d => h.back([d.x, d.y])) };
  }
  return out;
}

// Used as a worker by the page, so the scan animation stays smooth.
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope)
  self.onmessage = e => { try { self.postMessage({ res: readSkin(e.data.image, e.data.points) }); } catch (err) { self.postMessage({ error: String(err) }); } };
