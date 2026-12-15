// Hero gradient-blob grid.
// Direct port of the custom Framer code component, using the settings from the hero.
(function () {
  const canvas = document.querySelector('.hero-grid-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // ---- Settings (same as in Framer) ----
  const cell = 25;          // grid cell size
  const radius = 80;        // how far the bulge reaches
  const push = 5;           // bulge strength
  const glow = 120;         // gradient blob size
  const intensity = 0.45;   // colour amount
  const hueSpeed = 0;       // colour shift on scroll
  const dots = true;        // coloured dots on grid corners
  const ease = 0.14;        // how quickly the blob follows the cursor
  const fadeBottom = 0;
  const idleDrift = false;
  const freezeEvent = 'holo-hover';
  const bg = 'rgb(242, 241, 239)';
  const lineColor = 'rgb(227, 227, 227)';
  const palette = [
    'rgb(34, 197, 94)',   // flow (green)
    'rgb(59, 130, 246)',  // calm (blue)
    'rgb(236, 72, 153)',  // roam (pink)
    'rgb(239, 68, 68)',   // bold (red)
    'rgb(250, 204, 21)',  // rise (yellow)
  ].map(c => c.match(/\d+/g).map(Number));

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const animate = !reduced;

  let W = 0, H = 0, raf = 0, frozen = false, visible = true, lastMove = 0, hueShift = 0;
  let presence = 0;                              // 0 = cursor away, 1 = cursor here
  const target = { cx: 0, cy: 0, active: false };
  const pos = { x: 0, y: 0 };                    // smoothed cursor position
  const pt = { x: 0, y: 0, t: 0, ang: 0, r: 0, g: 0, b: 0 };
  const segs = [];

  const resize = () => {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = r.width; H = r.height;
    canvas.width = Math.max(1, Math.round(W * dpr));
    canvas.height = Math.max(1, Math.round(H * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const hue = (deg) => {
    const f = (((deg + hueShift) / 360) % 1 + 1) % 1 * 5;
    const i = Math.floor(f), t = f - i;
    const a = palette[i % 5], b = palette[(i + 1) % 5];
    pt.r = a[0] + (b[0] - a[0]) * t;
    pt.g = a[1] + (b[1] - a[1]) * t;
    pt.b = a[2] + (b[2] - a[2]) * t;
  };
  const rgba = (a) => `rgba(${Math.round(pt.r)},${Math.round(pt.g)},${Math.round(pt.b)},${a})`;

  // Where a grid point ends up after the cursor bulge
  const warp = (x, y) => {
    const dx = x - pos.x, dy = y - pos.y, d2 = dx * dx + dy * dy;
    pt.x = x; pt.y = y; pt.t = 0; pt.ang = 0;
    if (frozen || presence <= 0.001 || d2 < 1e-4) return;
    const d = Math.sqrt(d2), n = d / radius;
    if (n < 1) {
      const k = 6.75 * n * (1 - n) * (1 - n) * push * presence;
      pt.x = x + dx / d * k;
      pt.y = y + dy / d * k;
    }
    const m = d / (radius * 1.15);
    if (m < 1) {
      const e = 1 - m;
      pt.t = e * e * presence;
      pt.ang = Math.atan2(dy, dx) * 180 / Math.PI;
    }
  };

  const line = (horizontal, fixed) => {
    const len = horizontal ? W : H;
    let px = 0, py = 0;
    for (let s = 0; ; s += 16) {
      const v = Math.min(s, len);
      warp(horizontal ? v : fixed, horizontal ? fixed : v);
      if (s === 0) ctx.moveTo(pt.x, pt.y);
      else {
        ctx.lineTo(pt.x, pt.y);
        if (pt.t > 0.02) segs.push(px, py, pt.x, pt.y, pt.ang, pt.t);
      }
      px = pt.x; py = pt.y;
      if (v >= len) break;
    }
  };

  const draw = () => {
    hueShift = animate ? scrollY * hueSpeed : 0;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, W, H);

    // Gradient blob: 10 soft radial gradients in a ring around the cursor
    if (!frozen && presence > 0.01 && glow > 0 && intensity > 0) {
      for (let i = 0; i < 10; i++) {
        const deg = i / 10 * 360, rad = deg * Math.PI / 180;
        hue(deg);
        const x = pos.x + Math.cos(rad) * glow * 0.4;
        const y = pos.y + Math.sin(rad) * glow * 0.4;
        const g = ctx.createRadialGradient(x, y, 0, x, y, glow * 0.6);
        const a = 0.12 * intensity * presence;
        g.addColorStop(0, rgba(a));
        g.addColorStop(1, rgba(0));
        ctx.fillStyle = g;
        ctx.fillRect(x - glow * 0.6, y - glow * 0.6, glow * 1.2, glow * 1.2);
      }
    }

    // Grid lines (bent around the cursor)
    const start = (W % cell) / 2 + 0.5;
    segs.length = 0;
    const saved = presence;
    if (frozen) presence = 0;
    ctx.beginPath();
    for (let x = start; x <= W; x += cell) line(false, x);
    for (let y = H - 0.5; y >= 0; y -= cell) line(true, y);
    ctx.lineWidth = 1;
    ctx.strokeStyle = lineColor;
    ctx.stroke();

    // Coloured line segments near the cursor
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    for (let i = 0; i < segs.length; i += 6) {
      hue(segs[i + 4]);
      ctx.beginPath();
      ctx.moveTo(segs[i], segs[i + 1]);
      ctx.lineTo(segs[i + 2], segs[i + 3]);
      ctx.strokeStyle = rgba(Math.min(1, segs[i + 5] * intensity * 1.4));
      ctx.stroke();
    }
    presence = saved;

    // Coloured dots on grid corners near the cursor
    if (dots && !frozen && presence > 0.01) {
      for (let x = start; x <= W; x += cell) {
        for (let y = H - 0.5; y >= 0; y -= cell) {
          warp(x, y);
          if (pt.t < 0.05) continue;
          hue(pt.ang);
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 1.6 + pt.t * 3, 0, Math.PI * 2);
          ctx.fillStyle = rgba(Math.min(0.6, 0.2 + pt.t * 0.45));
          ctx.fill();
        }
      }
    }

    if (fadeBottom > 0) {
      const h = Math.min(fadeBottom, H);
      const g = ctx.createLinearGradient(0, H - h, 0, H);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(0,0,0,1)');
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = g;
      ctx.fillRect(0, H - h, W, h);
    }

    ctx.globalCompositeOperation = 'destination-over';
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
  };

  // Move the smoothed cursor toward the real one; returns true while still moving
  const step = (now) => {
    if (frozen) return false;
    const r = canvas.getBoundingClientRect();
    const drifting = idleDrift && now - lastMove > 2500;
    if (drifting) {
      target.cx = r.left + W * (0.5 + 0.28 * Math.cos(now * 4e-4));
      target.cy = r.top + H * (0.5 + 0.22 * Math.sin(now * 6e-4));
      target.active = true;
    }
    const tx = target.cx - r.left, ty = target.cy - r.top;
    const want = target.active && !frozen ? 1 : 0;
    if (presence < 0.01 && want === 1) { pos.x = tx; pos.y = ty; }
    pos.x += (tx - pos.x) * ease;
    pos.y += (ty - pos.y) * ease;
    presence += (want - presence) * 0.1;
    return drifting || Math.abs(tx - pos.x) > 0.1 || Math.abs(ty - pos.y) > 0.1 || Math.abs(want - presence) > 0.003;
  };

  const loop = (now) => {
    const moving = step(now);
    draw();
    raf = moving && visible ? requestAnimationFrame(loop) : 0;
  };
  const kick = () => { if (animate && visible && !raf) raf = requestAnimationFrame(loop); };

  const onMove = (e) => {
    if (frozen || e.pointerType !== 'mouse') return; // phones/tablets: no bulge under the finger
    target.cx = e.clientX; target.cy = e.clientY; target.active = true;
    lastMove = performance.now();
    kick();
  };
  const onLeave = () => { if (!frozen) { target.active = false; kick(); } };
  const onScroll = () => { if (animate && !raf) raf = requestAnimationFrame(loop); };
  const onFreeze = (e) => { frozen = !!e.detail; kick(); };

  resize();
  if (animate) raf = requestAnimationFrame(loop);
  else { presence = 0; pos.x = W / 2; pos.y = H / 2; draw(); }

  new ResizeObserver(() => { resize(); animate ? kick() : draw(); }).observe(canvas);
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) kick();
    else if (raf) { cancelAnimationFrame(raf); raf = 0; }
  }).observe(canvas);
  addEventListener('pointermove', onMove);
  addEventListener('scroll', onScroll, { passive: true });
  document.documentElement.addEventListener('pointerleave', onLeave);
  addEventListener(freezeEvent, onFreeze);
})();
