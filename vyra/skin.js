// The skin close-up in the treatment section: four rendered pictures that fade into each other. Not to scale.
// With a mouse the picture follows the step under it. On phones and tablets it stays in view and follows the scroll, or a tap.
const view = document.getElementById('skinView'), steps = [...document.querySelectorAll('#skinSteps button')], pics = [...document.querySelectorAll('#skinView img')];
if (view) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches; let at = 0, touched = false, timer = 0;
  const go = i => { at = i; pics.forEach((p, j) => { p.classList.toggle('on', j <= i); p.setAttribute('aria-hidden', j !== i); }); steps.forEach((b, j) => { b.classList.toggle('on', j === i); b.setAttribute('aria-pressed', j === i); }); };
  const narrow = matchMedia('(max-width: 980px) and (min-height: 560px)');   // the same line as in index.html, where the picture becomes sticky
  let held = null;   // where the page was when a step was tapped, so a tiny scroll doesn't undo the tap
  const pick = i => { touched = true; clearInterval(timer); if (i !== at) go(i); };
  steps.forEach((b, i) => {
    b.addEventListener('click', () => { held = scrollY; pick(i); });
    b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') pick(i); });
    b.addEventListener('focus', () => { if (b.matches(':focus-visible')) pick(i); });
  });
  let queued = false;
  const follow = () => {
    queued = false; if (!narrow.matches) { steps.forEach(b => b.classList.remove('past')); return; }
    const v = view.getBoundingClientRect(), boxes = steps.map(b => b.getBoundingClientRect()); if (v.top > innerHeight || boxes[3].bottom < 0) return;
    boxes.forEach((b, i) => steps[i].classList.toggle('past', b.bottom < v.bottom));   // gone behind the picture
    if (held !== null && Math.abs(scrollY - held) < 70) return; held = null;
    const line = v.bottom + (innerHeight - v.bottom) * .42; let best = 0; boxes.forEach((b, i) => { if (b.top <= line) best = i; });
    if (best !== at) pick(best);
  };
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(follow); } };
  addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask);
  go(0);
  if (!still) new IntersectionObserver(e => { clearInterval(timer); if (e[0].isIntersecting && !touched && !narrow.matches) timer = setInterval(() => go((at + 1) % 4), 5000); }, { threshold: .3 }).observe(view);
}
// after a scan, point to the lowest reading and to the signs the scan saw
addEventListener('aevoro:scan', e => { const low = [...e.detail.bars].sort((a, b) => a[1] - b[1])[0]; document.querySelectorAll('#reads .read').forEach(r => r.classList.toggle('lowest', (!!low && r.dataset.read === low[0]) || /some|many/.test((e.detail.signs || {})[r.dataset.sign] || ''))); });
