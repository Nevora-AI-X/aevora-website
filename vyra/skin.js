// The skin close-up in the treatment section: four rendered pictures that fade into each other. Not to scale.
const view = document.getElementById('skinView'), steps = [...document.querySelectorAll('#skinSteps button')], pics = [...document.querySelectorAll('#skinView img')];
if (view) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches; let at = 0, touched = false, timer = 0;
  const go = i => { at = i; pics.forEach((p, j) => { p.classList.toggle('on', j <= i); p.setAttribute('aria-hidden', j !== i); }); steps.forEach((b, j) => { b.classList.toggle('on', j === i); b.setAttribute('aria-pressed', j === i); }); };
  steps.forEach((b, i) => b.addEventListener('click', () => { touched = true; clearInterval(timer); go(i); }));
  go(0);
  if (!still) new IntersectionObserver(e => { clearInterval(timer); if (e[0].isIntersecting && !touched) timer = setInterval(() => go((at + 1) % 4), 5000); }, { threshold: .3 }).observe(view);
}
// after a scan, point to the lowest reading and to the signs the scan saw
addEventListener('aevoro:scan', e => { const low = [...e.detail.bars].sort((a, b) => a[1] - b[1])[0]; document.querySelectorAll('#reads .read').forEach(r => r.classList.toggle('lowest', (!!low && r.dataset.read === low[0]) || /some|many/.test((e.detail.signs || {})[r.dataset.sign] || ''))); });
