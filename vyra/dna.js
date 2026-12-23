// The DNA strand in the hero. It sits between the photo and a cut-out of the pen, so it passes behind the pen.
// Near the mouse (or a finger) the strand opens and its beads become living cells; when the mouse leaves they join again.
const cv = document.getElementById('dna'), hero = document.getElementById('top');
const gl = cv && cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true });
if (gl) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const VS = `#version 300 es
  layout(location=0) in vec2 q; layout(location=1) in vec4 p; layout(location=2) in vec4 a;
  uniform vec2 res; uniform float pad; out vec2 u; flat out vec4 A; flat out float R, Z;
  void main(){ u=q*pad; A=a; R=p.w; Z=p.z; vec2 c=(p.xy+u*p.w)/res*2.-1.; gl_Position=vec4(c.x,-c.y,-p.z/4000.,1.); }`;
  // light: the same window light as the photo, high on the left, with a pale bounce from the stone
  const LIGHT = `
  const vec3 L=normalize(vec3(-.55,.72,.62));
  float box(vec3 r){ vec2 d=abs(vec2(dot(r,normalize(vec3(.8,.62,0.))),dot(r,normalize(vec3(-.3,.38,-.8)))))-vec2(.30,.34); return smoothstep(.10,-.06,max(d.x,d.y))*step(0.,dot(r,L)); }`;
  const BEAD = `#version 300 es
  precision highp float; in vec2 u; flat in vec4 A; flat in float R, Z; out vec4 o; ${LIGHT}
  void main(){ float d=dot(u,u); float e=1.4/max(R,1.); if(d>1.) discard; vec3 n=vec3(u.x,-u.y,sqrt(1.-d));
    vec3 c = A.x<.5 ? vec3(.20,.43,.76) : A.x<1.5 ? vec3(.55,.75,.93) : A.x<2.5 ? vec3(.90,.93,.96) : vec3(.62,.80,.93);
    float nl=dot(n,L), w=clamp((nl+.45)/1.45,0.,1.), f=pow(1.-n.z,3.); vec3 r=reflect(vec3(0,0,-1),n);
    vec3 amb=mix(vec3(.50,.50,.52),vec3(.86,.92,1.),n.y*.5+.5);
    vec3 k=c*(amb*.62+vec3(1.,.96,.9)*w*w*.95); k=mix(k,(c*.55+.45)*(.80+.25*w),pow(clamp(1.-n.z,0.,1.),1.6)*.55);   // frosted glass: edges glow
    k*=A.y; float s=box(r)*.38+pow(max(dot(r,L),0.),40.)*.35; k+=vec3(1.,.99,.97)*s*A.y*(.45+.55*f)+vec3(.9,.95,1.)*f*.28*A.y;
    k=mix(k,vec3(.86,.87,.88),A.z); gl_FragDepth=clamp(.5-(Z+n.z*R)/8000.,0.,1.);
    float al=smoothstep(1.,1.-2.*e,d); o=vec4(k,1.)*al; if(al<.02) discard; }`;
  const CELL = `#version 300 es
  precision highp float; in vec2 u; flat in vec4 A; flat in float R, Z; uniform float t; out vec4 o; ${LIGHT}
  float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); }
  float no(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
  float fb(vec2 p){ return no(p)*.55+no(p*2.1+7.)*.3+no(p*4.3+3.)*.15; }
  void main(){ float s=A.w*6.28, g=atan(u.y,u.x), w=1.+.050*sin(g*2.+t*.6+s)+.036*sin(g*3.-t*.45+s*2.)+.016*sin(g*5.+t*.8+s); vec2 v=u/w; float d=length(v); if(d>1.) discard;
    float z=sqrt(1.-d*d); vec3 n=vec3(v.x,-v.y,z), r=reflect(vec3(0,0,-1),n); float e=3./max(R,1.);
    vec2 b=v+.10*vec2(fb(v*2.+s),fb(v*2.+s+9.)); float far=clamp(dot(vec3(-n.x,-n.y,n.z),L)*.5+.5,0.,1.);              // clear bodies glow on the side away from the light
    vec3 tint=mix(vec3(.60,.80,.96),vec3(.74,.86,.97),fract(A.w*7.)); float body=fb(b*4.+s*3.), dots=smoothstep(.70,.80,no(b*15.+s*5.))*smoothstep(.92,.6,d);
    vec3 c=tint*(.78+.36*far)-(body-.5)*.16-dots*vec3(.16,.12,.05); float al=.34+.16*body+.18*dots;
    float shell=smoothstep(.70,.985,d); c=mix(c,vec3(.30,.55,.86),shell*.62); al=mix(al,.80,shell*.85); c+=vec3(.9,.96,1.)*smoothstep(.86,.93,d)*smoothstep(.99,.94,d)*.30*far;
    vec2 o2=.24*vec2(cos(s*3.),sin(s*3.)), k=v-o2-.025*vec2(sin(t*.5+s),cos(t*.4+s)); float ka=atan(k.y,k.x), nd=length(k)/(.46+.05*sin(ka*2.+s)+.03*sin(ka*3.+s*4.));
    float ni=smoothstep(1.,.72,nd), gr=fb(k*9.+s*6.); vec3 nc=mix(vec3(.44,.47,.80),vec3(.66,.72,.94),clamp(.55-.9*dot(k,vec2(.55,.72))+.0,0.,1.))-(gr-.45)*.30; nc-=smoothstep(.66,.74,no(k*7.+s*8.))*.12;
    c=mix(c,nc,ni*.72); al=mix(al,.84,ni*.7);
    float hi=pow(max(dot(r,L),0.),26.)*.42+smoothstep(.80,.88,d)*smoothstep(.95,.89,d)*smoothstep(.55,.95,dot(normalize(vec2(n.x,n.y)+1e-4),normalize(L.xy)))*.55; c+=hi; al=min(1.,al+hi*.8); c=mix(c,vec3(.88,.89,.90),A.z);
    al*=smoothstep(1.,1.-e,d)*A.y; o=vec4(min(c,1.)*al,al); gl_FragDepth=clamp(.5-Z/8000.,0.,1.); }`;
  const SHADE = `#version 300 es
  precision highp float; in vec2 u; flat in vec4 A; out vec4 o; void main(){ float d=length(u)/1.0; float a=exp(-d*d*.9)*.20*A.y; o=vec4(vec3(.16,.19,.26)*a,a); }`;
  const make = fs => { const P = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) console.error('DNA shader', gl.getShaderInfoLog(h)); gl.attachShader(P, h); } gl.linkProgram(P); return { P, res: gl.getUniformLocation(P, 'res'), pad: gl.getUniformLocation(P, 'pad'), t: gl.getUniformLocation(P, 't') }; };
  const bead = make(BEAD), cell = make(CELL), shade = make(SHADE);

  // the strand, in units of its own radius
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const RISE = .32, TURN = Math.PI * 2 / 10.5, GROOVE = 2.35, N = 76, SUB = 18, RUNG = 9;
  const pairs = Array.from({ length: N }, (_, i) => ({ i, k: 0, flip: rnd() < .5, warm: rnd() < .5,
    cells: Array.from({ length: 2 }, (_, j) => ({ r: j ? .13 + rnd() * .16 : .34 + rnd() * .34, x: (rnd() - .5) * 1.6, y: (rnd() - .5) * 3.6, z: (rnd() - .5) * 2.2, s: rnd(), w: .3 + rnd() * .5 })), j: Array.from({ length: SUB * 2 + RUNG }, () => [rnd() - .5, rnd() - .5, rnd() - .5]) }));
  const MAX = N * (SUB * 2 + RUNG), B = new Float32Array(MAX * 8), C = new Float32Array(N * 2 * 8), K = new Float32Array(MAX * 8);

  gl.bindVertexArray(gl.createVertexArray());
  const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const inst = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, inst); gl.bufferData(gl.ARRAY_BUFFER, B.byteLength, gl.DYNAMIC_DRAW);
  for (const l of [1, 2]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, (l - 1) * 16); gl.vertexAttribDivisor(l, 1); }

  let W = 0, H = 0, D = 1, ax, ay, ux, uy, R, len;
  function size() {
    D = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight; if (!W) return; cv.width = W * D; cv.height = H * D;
    const tall = W < 761, a = tall ? [.10, -.10] : [.47, -.12], b = tall ? [.98, 1.08] : [1.0, 1.04];   // where the strand enters and leaves the picture
    ax = a[0] * W; ay = a[1] * H; const dx = b[0] * W - ax, dy = b[1] * H - ay; len = Math.hypot(dx, dy); ux = dx / len; uy = dy / len; R = tall ? W * .105 : Math.min(H * .088, W * .056);
  }
  // mouse and touch. With no mouse yet, the strand opens by itself now and then to show what it can do
  const M = { x: -9999, y: -9999, on: false, used: false };
  hero.addEventListener('pointermove', e => { const b = cv.getBoundingClientRect(); M.x = e.clientX - b.left; M.y = e.clientY - b.top; M.on = M.used = true; }, { passive: true });
  hero.addEventListener('pointerdown', e => { const b = cv.getBoundingClientRect(); M.x = e.clientX - b.left; M.y = e.clientY - b.top; M.on = M.used = true; if (e.pointerType !== 'mouse') { clearTimeout(M.t); M.t = setTimeout(() => { M.on = false; }, 2600); } }, { passive: true });
  hero.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') M.on = false; });

  const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  function build(t, dt) {
    const rot = t * .38, reach = R * 3.1; let n = 0, m = 0;
    let hx = M.x, hy = M.y, act = M.on ? 1 : 0;
    if (!M.used && !still) { const c = (t + 6) % 11, f = .30 + .42 * ((Math.floor((t + 6) / 11) * .618) % 1); act = c > 6.5 && c < 9.6 ? 1 : 0; hx = ax + ux * len * f; hy = ay + uy * len * f; }
    const put = (A, i, s, v, z, r, kind, lum, fog, sd) => { const p = 1 + z * .05, S = s + z * .22; A[i] = (ax + ux * S * R - uy * v * R * p) * D; A[i + 1] = (ay + uy * S * R + ux * v * R * p) * D; A[i + 2] = z * R * D; A[i + 3] = r * R * p * D; A[i + 4] = kind; A[i + 5] = lum; A[i + 6] = fog; A[i + 7] = sd; };
    for (const P of pairs) {
      const s = P.i * RISE, X = ax + ux * s * R, Y = ay + uy * s * R, al = (X - hx) * ux + (Y - hy) * uy, across = (X - hx) * uy - (Y - hy) * ux, dist = Math.hypot(al, across * .5),   /* reacts from a little way off, also over the pen */ goal = act * ss(reach, reach * .30, dist);
      P.k += (goal - P.k) * (1 - Math.exp(-dt * (goal > P.k ? 4.2 : 1.7))); const k = P.k, open = ss(0, .75, k), melt = ss(.42, .92, k), breathe = Math.sin(t * .8 + P.i * .35) * .02;
      if (s * R > len + 3 * R) continue;
      for (const side of [0, 1]) for (let j = 0; j < SUB; j++) {
        const q = j / SUB, th = rot + (P.i + q) * TURN + side * GROOVE, c = Math.cos(th), z = Math.sin(th), J = P.j[side * SUB + j], a = 1 + breathe + open * (.55 + .25 * J[0]), keep = j % 6 === 2, r = .165 * (1 - (keep ? melt : ss(.10, .42, k))); if (r < .004) continue;
        put(B, n, (P.i + q) * RISE + J[1] * open * 1.1, c * a + (side ? -1 : 1) * open * .25, z * a + J[2] * open * .8, r, side, .70 + .30 * ss(-1, .7, z), .34 * ss(.1, -1.1, z), 0); n += 8;
      }
      const th1 = rot + P.i * TURN, th2 = th1 + GROOVE, c1 = Math.cos(th1), z1 = Math.sin(th1), c2 = Math.cos(th2), z2 = Math.sin(th2);
      for (let j = 0; j < RUNG; j++) {
        const q = (j + 1) / (RUNG + 1), J = P.j[SUB * 2 + j], half = q < .5, pull = open * .42 * (half ? -1 : 1) * Math.min(1, Math.abs(q - .5) < .06 ? 1.2 : 1), Q = Math.min(1, Math.max(0, q + pull * (half ? q : 1 - q))), z = z1 + (z2 - z1) * Q, r = .098 * (1 - melt); if (r < .004) continue;
        put(B, n, s + J[0] * open * 1.3, c1 + (c2 - c1) * Q + J[1] * open * 1.3, z + J[2] * open * 1.2, r, half !== P.flip ? 2 : 3, .60 + .34 * ss(-1, .8, z), .34 * ss(.1, -1.1, z), 0); n += 8;
      }
      P.cells.forEach((c, j) => { const g = ss(.30 + j * .12, 1, k); if (g < .01) return; const f = .35 + .65 * g; put(C, m, s + c.x * f + Math.sin(t * c.w + c.s * 9) * .14, c.y * f + Math.cos(t * c.w * .8 + c.s * 7) * .14, c.z * f, c.r * g * (1 + .03 * Math.sin(t * 1.3 + c.s * 6)), 4, Math.min(1, g * 2), .12 * ss(.2, -1, c.z), c.s); m += 8; });
    }
    return [n / 8, m / 8];
  }
  const order = new Uint16Array(MAX), depth = new Float32Array(MAX), S = new Float32Array(MAX * 8);
  function sorted(A, n) { // back to front
    for (let i = 0; i < n; i++) { order[i] = i; depth[i] = A[i * 8 + 2]; }
    order.subarray(0, n).sort((a, b) => depth[a] - depth[b]); for (let i = 0; i < n; i++) { const a = order[i] * 8, b = i * 8; for (let q = 0; q < 8; q++) S[b + q] = A[a + q]; } A.set(S.subarray(0, n * 8));
  }
  function draw(t, dt) {
    if (!W) return; const [n, m] = build(t, dt); sorted(B, n); sorted(C, m);   // back to front, so soft edges blend with what is behind them
    gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.BLEND);
    const pass = (p, data, count, pad) => { if (!count) return; gl.useProgram(p.P); gl.uniform2f(p.res, cv.width, cv.height); gl.uniform1f(p.pad, pad); if (p.t) gl.uniform1f(p.t, t); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count * 8); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count); };
    // soft shadow on the stone, down and to the right like the pen's
    let c = 0; const sh = (A, i) => { K[c] = A[i] + R * D * 1.15; K[c + 1] = A[i + 1] + R * D * 1.75; K[c + 2] = 0; K[c + 3] = A[i + 3] + R * D * .16; K[c + 5] = A[i + 4] === 4 ? .8 : 1; c += 8; };
    for (let i = 0; i < n; i += 3) sh(B, i * 8); for (let i = 0; i < m && c < K.length; i++) sh(C, i * 8);
    gl.disable(gl.DEPTH_TEST); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE); pass(shade, K, c / 8, 2.2);
    gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); pass(bead, B, n, 1);
    // cells are clear, so they are drawn from back to front
    gl.depthMask(false); pass(cell, C, m, 1.12); gl.depthMask(true);
  }
  let seen = true, last = 0, T = 0;
  const loop = now => { if (!seen || document.hidden) { last = 0; return; } const dt = last ? Math.min(.05, (now - last) / 1000) : .016; last = now; T += dt; draw(T, dt); requestAnimationFrame(loop); };
  const start = () => { if (!last && !still) requestAnimationFrame(loop); };
  size(); draw(0, 0); cv.classList.add('on');
  new ResizeObserver(() => { size(); draw(T, 0); }).observe(cv);
  if (still) hero.addEventListener('pointermove', () => draw(0, .1), { passive: true });
  new IntersectionObserver(e => { seen = e[0].isIntersecting; if (seen) start(); }).observe(cv); document.addEventListener('visibilitychange', start);
  // for tests: step the clock by hand
  cv.dnaStep = (t, x, y, on = true) => { seen = false; M.used = true; M.on = on; M.x = x; M.y = y; for (let i = 0; i < 60; i++) build(t, .05); draw(t, 0); };
}
