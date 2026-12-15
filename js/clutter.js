// Hero clutter: hover (or tap) the pile to spread everything out.
document.querySelectorAll('[data-clutter]').forEach((pile) => {
  // Phones: scale the pile so its spread-out size fits the screen width
  const small = matchMedia('(max-width: 860px)');
  const hero = pile.closest('.hero');
  const copy = hero && hero.querySelector('.hero-text');
  // Size of everything once spread out (px, at scale 1), with a little breathing room
  const SPREAD_W = 740, SPREAD_H = 690;
  const fit = () => {
    if (small.matches) {
      // Phones: pile sits under the copy, as wide as the screen allows
      pile.style.left = pile.style.top = pile.style.scale = pile.style.transformOrigin = '';
      if (hero) hero.style.height = '';
      pile.style.setProperty('--s', Math.min(0.62, (innerWidth - 12) / 770).toFixed(3));
      return;
    }
    if (!hero || !copy) return;
    // Desktop: fill the free space to the right of the copy, centred both ways
    const h = hero.getBoundingClientRect();
    const range = document.createRange();
    let copyRight = 0;
    copy.querySelectorAll('h1, .tagline, .typed, .hero-actions').forEach((el) => {
      range.selectNodeContents(el);
      copyRight = Math.max(copyRight, range.getBoundingClientRect().right - h.left);
    });
    const navH = 96, gap = 48, edge = 24;
    // Stay inside the same max-width frame as the nav (see --frame in style.css)
    const frame = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--frame')) || 1440;
    const left = copyRight + gap, right = h.width - Math.max(0, (h.width - frame) / 2) - edge;
    const heroH = h.height;
    const top = navH, bottom = heroH - 16;
    let s = Math.max(0.45, Math.min(1.15, (right - left) / SPREAD_W, (bottom - top) / SPREAD_H));
    const cx = (left + right) / 2, cy = (top + bottom) / 2;
    const place = (sc, x, y) => {
      pile.style.transformOrigin = '50% 50%';
      pile.style.scale = sc.toFixed(3);
      pile.style.left = (x - 320) + 'px';
      pile.style.top = (y - 320) + 'px';
      pile.style.right = 'auto';
    };
    place(s, cx, cy);
    // Measure the spread-out pile for real and centre it in the free space (equal room above and below)
    const was = pile.classList.contains('is-spread');
    pile.classList.add('is-measuring', 'is-spread');
    const hr = hero.getBoundingClientRect();
    let t = Infinity, b = -Infinity, l = Infinity, r = -Infinity;
    pile.querySelectorAll('.ci').forEach((el) => {
      const q = el.getBoundingClientRect();
      if (!q.width) return;
      t = Math.min(t, q.top); b = Math.max(b, q.bottom); l = Math.min(l, q.left); r = Math.max(r, q.right);
    });
    if (!was) pile.classList.remove('is-spread');
    void pile.offsetWidth;
    pile.classList.remove('is-measuring');
    if (b > t) {
      const fitS = Math.min(1, (bottom - top - 24) / (b - t), (right - left) / (r - l));
      const s2 = s * fitS;
      // Box centre after rescaling around the pile's own centre
      const pcx = cx, pcy = cy;
      const midY = pcy + ((t + b) / 2 - hr.top - pcy) * fitS;
      const midX = pcx + ((l + r) / 2 - hr.left - pcx) * fitS;
      place(s2, cx + (cx - midX), cy + (cy - midY));
    }
  };
  fit();
  addEventListener('resize', fit);
  if (document.fonts) document.fonts.ready.then(fit);
  let timer = 0;
  const spread = () => { clearTimeout(timer); pile.classList.add('is-spread'); };
  const gather = () => { clearTimeout(timer); timer = setTimeout(() => pile.classList.remove('is-spread'), 350); };

  // Mouse: only spread when the pointer is over an actual object, not the empty box around them
  pile.addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse' && e.target.closest('.ci')) spread(); });
  pile.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') gather(); });

  // Touch: first tap spreads, the next tap opens the link
  pile.addEventListener('click', (e) => {
    if (!pile.classList.contains('is-spread')) { e.preventDefault(); spread(); }
  });
  // Keyboard: tabbing into the pile spreads it
  pile.addEventListener('focusin', spread);
  pile.addEventListener('focusout', (e) => { if (!pile.contains(e.relatedTarget)) gather(); });
});

// No hover on touch screens: the pile opens as it scrolls into the middle of the screen and closes again as it leaves
if (matchMedia('(hover: none)').matches && 'IntersectionObserver' in window) {
  document.querySelectorAll('[data-clutter]').forEach((pile) => {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => pile.classList.toggle('is-spread', e.isIntersecting));
    }, { rootMargin: '-35% 0px -25% 0px' });
    io.observe(pile);
  });
}
