// Glowing cells and DNA beads that the mouse leaves behind it. Touch screens and "reduce motion" don't get them.
if (matchMedia('(hover: hover) and (pointer: fine)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  // places where they would cover something people need to see or type
  const QUIET = 'input,textarea,select,label,dialog,aside,.scrim,.cam,.xcanvas,#sFrame', STEP = 34;   // px between cells
  const cells = Array.from({ length: 22 }, (_, i) => { const c = document.createElement('span'); c.className = i % 3 === 2 ? 'mcell bead' : 'mcell'; c.setAttribute('aria-hidden', 'true'); return c; });
  document.body.append(...cells);
  let mx = null, my = 0, next = 0, left = 0;

  function drop(px, py, spread) {
    const c = cells[next++ % cells.length], bead = c.classList.contains('bead'), size = bead ? .26 + Math.random() * .2 : .65 + Math.random() * .75;
    const a = Math.random() * Math.PI * 2, dx = Math.cos(a) * spread, dy = Math.sin(a) * spread - 12;
    const at = (k, s) => `translate(${px + dx * k}px,${py + dy * k}px) scale(${s})`;
    c.animate([{ transform: at(0, size * .2), opacity: 0 }, { transform: at(.35, size), opacity: .95, offset: .22 }, { transform: at(1, size * .55), opacity: 0 }], { duration: 1000 + Math.random() * 700, easing: 'cubic-bezier(.2,.7,.3,1)' });
  }

  const quiet = e => e.pointerType !== 'mouse' || !!e.target.closest?.(QUIET);
  addEventListener('pointermove', e => {
    if (mx !== null) left += Math.hypot(e.clientX - mx, e.clientY - my);
    mx = e.clientX; my = e.clientY;
    if (left > STEP && !quiet(e)) { left = 0; drop(mx, my, 26); }
  }, { passive: true });
  addEventListener('pointerdown', e => { if (!quiet(e)) for (let i = 0; i < 6; i++) drop(e.clientX, e.clientY, 46); }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { mx = null; });
}
