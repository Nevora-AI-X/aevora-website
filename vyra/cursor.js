// A small VYRA pen that follows the mouse and leaves glowing cells and DNA beads behind it.
// The normal arrow stays, so clicking feels the same. Touch screens and "reduce motion" don't get it.
if (matchMedia('(hover: hover) and (pointer: fine)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  // places where the pen would cover something people need to see or type
  const QUIET = 'input,textarea,select,label,dialog,aside,.scrim,.cam,.xcanvas,#sFrame';
  const SOFT = 'a,button,[role="button"]';   // the pen goes faint here, so the words stay readable
  const REST = 2600, STEP = 34;   // ms without movement before it fades, px between cells

  const pen = document.createElement('div'); pen.className = 'mpen'; pen.setAttribute('aria-hidden', 'true');
  const img = new Image(); img.src = 'vyra/photos/cursor-pen.webp'; img.alt = ''; pen.append(img);
  const cells = Array.from({ length: 22 }, (_, i) => { const c = document.createElement('span'); c.className = i % 3 === 2 ? 'mcell bead' : 'mcell'; c.setAttribute('aria-hidden', 'true'); return c; });
  document.body.append(...cells, pen);

  let mx = 0, my = 0, x = 0, y = 0, tilt = 0, running = false, shown = false, next = 0, left = 0, rest = 0;
  const show = on => { if (on !== shown) { shown = on; pen.classList.toggle('on', on); } };

  function drop(px, py, spread) {
    const c = cells[next++ % cells.length], bead = c.classList.contains('bead'), size = bead ? .26 + Math.random() * .2 : .65 + Math.random() * .75;
    const a = Math.random() * Math.PI * 2, dx = Math.cos(a) * spread, dy = Math.sin(a) * spread - 12;
    const at = (k, s) => `translate(${px + dx * k}px,${py + dy * k}px) scale(${s})`;
    c.animate([{ transform: at(0, size * .2), opacity: 0 }, { transform: at(.35, size), opacity: .95, offset: .22 }, { transform: at(1, size * .55), opacity: 0 }], { duration: 1000 + Math.random() * 700, easing: 'cubic-bezier(.2,.7,.3,1)' });
  }

  function frame() {
    const vx = mx - x, vy = my - y; x += vx * .3; y += vy * .3;
    tilt += (Math.max(-24, Math.min(24, vx * .32 - vy * .12)) - tilt) * .16;
    pen.style.transform = `translate(${x}px,${y}px) rotate(${tilt}deg)`;
    running = Math.abs(vx) + Math.abs(vy) > .2 || Math.abs(tilt) > .1;
    if (running) requestAnimationFrame(frame);
  }

  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const quiet = !!e.target.closest?.(QUIET), d = shown ? Math.hypot(e.clientX - mx, e.clientY - my) : 0;
    mx = e.clientX; my = e.clientY;
    if (!shown) { x = mx; y = my; }
    show(!quiet); pen.classList.toggle('soft', !!e.target.closest?.(SOFT)); clearTimeout(rest); rest = setTimeout(() => show(false), REST);
    if (!quiet && (left += d) > STEP) { left = 0; drop(mx, my, 26); }
    if (!running) { running = true; requestAnimationFrame(frame); }
  }, { passive: true });
  addEventListener('pointerdown', e => { if (!shown || e.pointerType !== 'mouse') return; pen.classList.add('press'); for (let i = 0; i < 6; i++) drop(mx, my, 46); }, { passive: true });
  for (const t of ['pointerup', 'pointercancel', 'dragend', 'blur']) addEventListener(t, () => pen.classList.remove('press'));
  document.documentElement.addEventListener('pointerleave', () => show(false));
}
