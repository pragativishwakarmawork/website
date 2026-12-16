// Mobile menu
const nav = document.querySelector('.nav');
const toggle = document.querySelector('.nav-toggle');
if (toggle) toggle.addEventListener('click', () => {
  const open = nav.classList.toggle('open');
  toggle.setAttribute('aria-expanded', open);
  toggle.textContent = open ? 'CLOSE' : 'MENU';
});

// Typing text: "I see patterns in: In People. / In Products. / In Pixels."
const typed = document.querySelector('.typed');
if (typed) {
  const phrases = ['In People.', 'In Products.', 'In Pixels.'];
  let p = 0, i = 0, deleting = false;
  const tick = () => {
    const word = phrases[p];
    i += deleting ? -1 : 1;
    typed.textContent = word.slice(0, i);
    let delay = deleting ? 45 : 95;
    if (!deleting && i === word.length) { deleting = true; delay = 1600; }
    else if (deleting && i === 0) { deleting = false; p = (p + 1) % phrases.length; delay = 350; }
    setTimeout(tick, delay);
  };
  tick();
}

// About text: words turn dark as you scroll past them
const reveal = document.querySelector('.reveal-text');
if (reveal) {
  reveal.innerHTML = reveal.textContent.trim().split(/\s+/)
    .map(w => `<span class="w">${w}</span>`).join(' ');
  const words = [...reveal.querySelectorAll('.w')];
  const update = () => {
    const r = reveal.getBoundingClientRect();
    const start = innerHeight * 0.85, end = innerHeight * 0.35;
    const progress = Math.min(1, Math.max(0, (start - r.top) / (start - end + r.height * 0.5)));
    const n = Math.round(progress * words.length);
    words.forEach((w, k) => w.classList.toggle('on', k < n));
  };
  addEventListener('scroll', update, { passive: true });
  update();
}


// Button hover: the colour circle starts where the cursor enters and exits where it leaves
document.querySelectorAll('.btn').forEach(btn => {
  const place = (e) => {
    const r = btn.getBoundingClientRect();
    btn.style.setProperty('--fx', `${e.clientX - r.left}px`);
    btn.style.setProperty('--fy', `${e.clientY - r.top}px`);
    btn.style.setProperty('--fd', `${Math.hypot(r.width, r.height) * 2.3}px`);
  };
  let inside = false;
  btn.addEventListener('pointerenter', (e) => { inside = true; place(e); });
  btn.addEventListener('pointerleave', (e) => { inside = false; place(e); });
  // Backup in case the browser skips the enter event
  btn.addEventListener('pointermove', (e) => { if (!inside) { inside = true; place(e); } });
});

// Cursor label: any element with data-cursor="Text" shows that text next to the cursor.
// data-cursor="" on an inner element hides the label there (e.g. on buttons).
const cursor = document.querySelector('.cursor-label');
if (cursor && matchMedia('(hover: hover) and (pointer: fine)').matches) {
  // Shown as a popover so it stays above pop-up windows
  if (cursor.showPopover) cursor.showPopover();
  let x = 0, y = 0, raf = 0, current = null;
  // Move once per frame, straight to the pointer (no easing = no lag)
  const place = () => { raf = 0; cursor.style.transform = `translate3d(${x + 14}px, ${y + 16}px, 0)`; };
  const show = (el) => {
    const text = el ? el.getAttribute('data-cursor') : '';
    if (text) {
      if (el !== current) {
        cursor.textContent = text;
        cursor.classList.toggle('is-muted', /coming soon/i.test(text));
        cursor.classList.toggle('is-light', !!el.closest('.footer'));
      }
      cursor.classList.add('is-on');
    } else cursor.classList.remove('is-on');
    current = el;
  };
  addEventListener('pointermove', (e) => {
    x = e.clientX; y = e.clientY;
    if (!raf) raf = requestAnimationFrame(place);
    const el = e.target.closest('[data-cursor]');
    if (el !== current) show(el);
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => show(null));
  addEventListener('scroll', () => { const el = document.elementFromPoint(x, y); show(el && el.closest('[data-cursor]')); }, { passive: true });
}

// Shared pop-up window (journal entries, testimonials)
const note = document.querySelector('.note-window');
let openWindow = () => {};
if (note) {
  const scroller = note.querySelector('.note-scroll');
  const bar = note.querySelector('.note-bar');
  const barTitle = note.querySelector('.note-bar-title');
  let opener = null;
  openWindow = (title, content, from) => {
    opener = from || null;
    barTitle.textContent = title;
    note.setAttribute('aria-label', title);
    scroller.replaceChildren(content);
    scroller.scrollTop = 0;
    note.style.translate = ''; note.style.width = ''; note.style.height = ''; note.classList.remove('is-sized');
    note.showModal();
    // Put the cursor label back on top of the pop-up
    if (cursor && cursor.showPopover && cursor.matches(':popover-open')) { cursor.hidePopover(); cursor.showPopover(); }
    if (cursor) cursor.classList.remove('is-on');
    document.body.style.overflow = 'hidden';
  };
  const close = () => note.close();
  note.addEventListener('close', () => {
    document.body.style.overflow = '';
    document.querySelectorAll('.folder.is-selected').forEach(f => f.classList.remove('is-selected'));
    if (opener) opener.focus({ preventScroll: true });
  });
  note.querySelector('.light-close').addEventListener('click', close);
  // Click outside closes it (only when the press also started outside, so ending a drag or resize outside doesn't)
  const outside = (e) => { const r = note.getBoundingClientRect(); return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom; };
  let downOutside = false;
  note.addEventListener('pointerdown', (e) => { downOutside = e.target === note && outside(e); });
  note.addEventListener('click', (e) => { if (downOutside && outside(e)) close(); downOutside = false; });
  // Drag the window by its title bar
  let drag = null;
  bar.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    const [tx = 0, ty = 0] = (note.style.translate || '0px 0px').split(' ').map(parseFloat);
    drag = { x: e.clientX - tx, y: e.clientY - ty };
    bar.setPointerCapture(e.pointerId);
  });
  bar.addEventListener('pointermove', (e) => {
    if (!drag) return;
    note.style.translate = `${e.clientX - drag.x}px ${e.clientY - drag.y}px`;
  });
  bar.addEventListener('pointerup', () => { drag = null; });
}

// Curiosity Journal: pink folders open their entry
document.querySelectorAll('.folder.is-open').forEach(f => f.addEventListener('click', () => {
  const tpl = document.getElementById('entry-' + f.dataset.entry);
  if (!tpl) return;
  document.querySelectorAll('.folder.is-selected').forEach(x => x.classList.remove('is-selected'));
  f.classList.add('is-selected');
  openWindow(f.dataset.windowTitle || 'Curiosity Journal', tpl.content.cloneNode(true), f);
}));

// Testimonials: still carousel. Arrows, trackpad, or drag to scroll; click a card to read it all.
document.querySelectorAll('.testimonials').forEach((sec) => {
  const track = sec.querySelector('.quotes');
  const [prev, next] = sec.querySelectorAll('.t-arrow');
  const step = () => { const c = track.querySelector('.quote'); return c ? c.offsetWidth + 20 : 400; };
  const update = () => {
    prev.disabled = track.scrollLeft < 4;
    next.disabled = track.scrollLeft > track.scrollWidth - track.clientWidth - 4;
  };
  [prev, next].forEach(b => b.addEventListener('click', () => track.scrollBy({ left: step() * +b.dataset.dir, behavior: 'smooth' })));
  track.addEventListener('scroll', update, { passive: true });
  addEventListener('resize', update);
  update();

  // Mouse drag to scroll (touch already scrolls natively)
  let d = null, moved = false;
  track.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0 || e.target.closest('a, button')) return;
    d = { x: e.clientX, left: track.scrollLeft }; moved = false;
  });
  addEventListener('pointermove', (e) => {
    if (!d) return;
    const dx = e.clientX - d.x;
    if (!moved && Math.abs(dx) > 6) { moved = true; track.classList.add('is-dragging'); }
    if (moved) track.scrollLeft = d.left - dx;
  });
  addEventListener('pointerup', () => {
    if (!d) return;
    d = null;
    if (moved) {
      track.classList.remove('is-dragging');
      // settle on the nearest card
      const s = step(); track.scrollTo({ left: Math.round(track.scrollLeft / s) * s, behavior: 'smooth' });
    }
  });

  const openCard = (card) => {
    const box = document.createElement('div');
    box.className = 'note-quote';
    box.append(card.querySelector('.quote-text').cloneNode(true), card.querySelector('.who').cloneNode(true));
    openWindow('Kind words', box, card.querySelector('.quote-more'));
  };
  // Cards whose text already fits don't need the fade or 'Read full note'
  const markFits = () => track.querySelectorAll('.quote').forEach((c) => {
    const t = c.querySelector('.quote-text');
    c.classList.toggle('fits', t.scrollHeight <= t.clientHeight + 2);
  });
  markFits(); addEventListener('resize', markFits);
  track.querySelectorAll('.quote').forEach((card) => {
    card.addEventListener('click', (e) => {
      if (moved || e.target.closest('a')) return;
      openCard(card);
    });
  });
  // Keyboard: arrow keys move the carousel
  track.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); track.scrollBy({ left: step() * (e.key === 'ArrowRight' ? 1 : -1), behavior: 'smooth' }); }
  });
});

// Resizable windows: drag any edge or corner, like macOS.
// Both windows are centred, so each side grows by the same amount and the edge stays under the pointer.
document.querySelectorAll('[data-resizable]').forEach((win) => {
  const isNote = win.classList.contains('note-window');
  const min = isNote ? { w: 320, h: 220 } : { w: 440, h: 260 };
  ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].forEach((dir) => {
    const h = document.createElement('div');
    h.className = 'rz rz-' + dir;
    h.setAttribute('aria-hidden', 'true');
    h.dataset.cursor = 'Drag to resize';
    win.appendChild(h);
    let start = null;
    h.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      const r = win.getBoundingClientRect();
      start = { x: e.clientX, y: e.clientY, w: r.width, h: r.height };
      h.setPointerCapture(e.pointerId);
      document.body.classList.add('is-resizing');
    });
    h.addEventListener('pointermove', (e) => {
      if (!start) return;
      const dx = e.clientX - start.x, dy = e.clientY - start.y;
      const maxW = innerWidth - 16, maxH = innerHeight - 16;
      // Keep the pop-up's height when only its width changes, or it grows to fit the whole article and can't scroll
      if (isNote && !win.style.height) win.style.height = start.h + 'px';
      if (dir.includes('e') || dir.includes('w')) {
        const w = start.w + (dir.includes('e') ? dx : -dx) * 2;
        win.style.width = Math.max(min.w, Math.min(maxW, w)) + 'px';
      }
      if (dir.includes('n') || dir.includes('s')) {
        const hh = start.h + (dir.includes('s') ? dy : -dy) * (isNote ? 2 : 1);
        win.style.height = Math.max(min.h, Math.min(isNote ? maxH : 1400, hh)) + 'px';
      }
      win.classList.add('is-sized');
    });
    const end = () => { start = null; document.body.classList.remove('is-resizing'); };
    h.addEventListener('pointerup', end);
    h.addEventListener('pointercancel', end);
    h.addEventListener('click', (e) => e.stopPropagation());
  });
});

// Images open in a plain lightbox (the window style is only for journal entries).
// Images that share data-zoom-group get previous / next arrows (and arrow keys).
const lightbox = document.createElement('dialog');
lightbox.className = 'lightbox';
lightbox.innerHTML = '<button class="lb-close" type="button" aria-label="Close">×</button>'
  + '<button class="lb-arrow lb-prev" type="button" aria-label="Previous image">←</button>'
  + '<figure class="lb-fig"><img class="lb-img" alt=""><video class="lb-img lb-vid" muted loop playsinline controls hidden></video><figcaption class="lb-cap"></figcaption><p class="lb-count" aria-live="polite"></p></figure>'
  + '<button class="lb-arrow lb-next" type="button" aria-label="Next image">→\uFE0E</button>';
document.body.appendChild(lightbox);
const lbImg = lightbox.querySelector('img.lb-img'), lbVid = lightbox.querySelector('.lb-vid'), lbCap = lightbox.querySelector('.lb-cap'), lbCount = lightbox.querySelector('.lb-count');
let lbGroup = [], lbIndex = 0;
const showLb = (src, alt, caption, video) => {
  const el = video ? lbVid : lbImg;
  lbImg.hidden = !!video; lbVid.hidden = !video;
  if (video) { lbImg.removeAttribute('src'); lbVid.poster = video.poster || ''; lbVid.src = src; lbVid.setAttribute('aria-label', alt || ''); lbVid.play().catch(() => {}); }
  else { lbVid.pause(); lbVid.removeAttribute('src'); lbVid.load(); lbImg.src = src; lbImg.alt = alt || ''; }
  lbCap.textContent = caption || ''; lbCap.hidden = !caption;
  el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
};
const showGroupItem = (i) => {
  lbIndex = (i + lbGroup.length) % lbGroup.length;
  const im = lbGroup[lbIndex];
  const isVid = im.tagName === 'VIDEO';
  showLb(im.currentSrc || im.src, isVid ? im.getAttribute('aria-label') : im.alt, im.dataset.zoom, isVid ? im : null);
  lbCount.textContent = `${lbIndex + 1} / ${lbGroup.length}`;
};
const openLightbox = (src, alt, caption, group = [], index = 0) => {
  lbGroup = group; lightbox.classList.toggle('has-group', group.length > 1);
  if (group.length > 1) showGroupItem(index); else { showLb(src, alt, caption); lbCount.textContent = ''; }
  lightbox.showModal();
};
lightbox.querySelector('.lb-prev').addEventListener('click', (e) => { e.stopPropagation(); showGroupItem(lbIndex - 1); });
lightbox.querySelector('.lb-next').addEventListener('click', (e) => { e.stopPropagation(); showGroupItem(lbIndex + 1); });
lightbox.addEventListener('keydown', (e) => {
  if (lbGroup.length < 2) return;
  if (e.key === 'ArrowRight') { e.preventDefault(); showGroupItem(lbIndex + 1); }
  if (e.key === 'ArrowLeft') { e.preventDefault(); showGroupItem(lbIndex - 1); }
});
lightbox.addEventListener('click', (e) => { if (e.target !== lbImg && e.target !== lbVid) lightbox.close(); });
lightbox.addEventListener('close', () => { lbImg.removeAttribute('src'); lbVid.pause(); lbVid.removeAttribute('src'); lbVid.load(); document.dispatchEvent(new Event('lightbox-close')); });
document.querySelectorAll('[data-zoom]').forEach((im) => {
  const open = () => {
    const g = im.dataset.zoomGroup;
    if (g) {
      const group = [...document.querySelectorAll(`[data-zoom-group="${g}"]:not([data-dup])`)];
      const i = im.dataset.zoomI ? group.findIndex((g) => g.dataset.zoomI === im.dataset.zoomI) : group.indexOf(im);
      openLightbox('', '', '', group, Math.max(0, i));
    } else openLightbox(im.currentSrc || im.src, im.alt, im.dataset.zoom);
  };
  im.addEventListener('click', open);
  im.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
});
// Colour-message toggle inside journal entries: switch between the coloured blocks and the words
document.querySelector('.note-window')?.addEventListener('click', (e) => {
  const b = e.target.closest('.cv-toggle button');
  if (!b) return;
  const fig = b.closest('.cv-secret'), text = b.dataset.show === 'text';
  fig.classList.toggle('is-text', text);
  fig.querySelectorAll('.cv-toggle button').forEach((x) => { const on = x === b; x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', on); });
  fig.querySelector('.cv-plain').setAttribute('aria-hidden', !text);
  fig.querySelector('.cv-live').textContent = text ? fig.querySelector('.cv-plain').textContent : 'Showing the colour-coded version.';
});
// Images inside the journal window are added later, so listen on the window itself
document.querySelector('.note-window')?.addEventListener('click', (e) => {
  const im = e.target.closest('.note-body img[data-zoom]');
  if (im) openLightbox(im.currentSrc || im.src, im.alt, im.dataset.zoom);
});
document.querySelector('.note-window')?.addEventListener('keydown', (e) => {
  const im = e.target.closest?.('.note-body img[data-zoom]');
  if (im && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openLightbox(im.currentSrc || im.src, im.alt, im.dataset.zoom); }
});
document.querySelectorAll('[data-zoom-src]').forEach((btn) => {
  btn.addEventListener('click', () => openLightbox(btn.dataset.zoomSrc, btn.dataset.zoomTitle, btn.dataset.zoomTitle));
});

// Buttons with data-template open that <template> in the shared window, wide
if (note) document.querySelectorAll('[data-template]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const tpl = document.getElementById(btn.dataset.template);
    if (!tpl) return;
    openWindow(btn.dataset.windowTitle || '', tpl.content.cloneNode(true), btn);
    initTabs(note);
    note.classList.add('is-zoom');
    note.addEventListener('close', () => note.classList.remove('is-zoom'), { once: true });
  });
});

// Tabs: click or arrow keys switch panels
function initTabs(root) {
  root.querySelectorAll('[data-tabs]').forEach((box) => {
    const tabs = [...box.querySelectorAll('[role="tab"]')];
    const pick = (t) => {
      tabs.forEach((x) => {
        const on = x === t;
        x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1;
        box.querySelector('#' + x.getAttribute('aria-controls')).hidden = !on;
      });
      const panel = box.querySelector('#' + t.getAttribute('aria-controls'));
      const scroller = box.closest('.note-scroll');
      if (scroller && scroller.scrollTop > box.offsetTop) scroller.scrollTop = box.offsetTop - 8;
    };
    // "Next" buttons under each panel: switch tab, bring the tab bar back into view
    box.querySelectorAll('[data-tab-go]').forEach((btn) => btn.addEventListener('click', () => {
      const t = tabs[+btn.dataset.tabGo]; pick(t); t.focus({ preventScroll: true });
      const top = box.getBoundingClientRect().top;
      if (top < 0) window.scrollBy({ top: top - 100, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }));
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => pick(t));
      t.addEventListener('keydown', (e) => {
        const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!d) return;
        e.preventDefault(); const n = tabs[(i + d + tabs.length) % tabs.length]; pick(n); n.focus();
      });
    });
  });
}
initTabs(document);

// Home work cards: as the next card slides up, the one underneath shrinks a little
const stackCards = [...document.querySelectorAll('.work .project')];
if (stackCards.length > 1 && !document.querySelector('.work-list')) {
  const wide = matchMedia('(min-width: 861px)');
  let ticking = false;
  const update = () => {
    ticking = false;
    stackCards.forEach((card, i) => {
      const next = stackCards[i + 1];
      if (!wide.matches || !next) { card.style.transform = ''; card.style.filter = ''; return; }
      const top = parseFloat(getComputedStyle(card).top) || 0;
      const dist = next.getBoundingClientRect().top - top;
      const p = Math.min(1, Math.max(0, 1 - dist / card.offsetHeight));
      card.style.transform = `scale(${1 - 0.06 * p})`;
      card.style.filter = `brightness(${1 - 0.06 * p})`;
    });
  };
  const ask = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask);
  update();
}

// Work page: filter chips + cover preview that follows the cursor
const wl = document.querySelector('.work-list');
if (wl) {
  const rows = [...wl.querySelectorAll('.wl-row')];
  const chips = [...wl.querySelectorAll('.wl-chip')];
  const empty = wl.querySelector('.wl-empty');
  chips.forEach((c) => c.addEventListener('click', () => {
    chips.forEach((x) => { x.classList.toggle('is-on', x === c); x.setAttribute('aria-pressed', x === c); });
    const f = c.dataset.filter;
    let shown = 0;
    rows.forEach((r) => {
      const ok = f === 'all' || r.dataset.status === f || r.dataset.kind === f;
      r.hidden = !ok; if (ok) shown++;
    });
    empty.hidden = shown > 0;
  }));
}

// About: Duke photo pile. Click: the top photo slides off, goes to the back, the next one is on top.
const pile = document.querySelector('.dk-pile');
if (pile) {
  const order = [...pile.querySelectorAll('.dp')];
  const n = order.length;
  const cap = document.querySelector('.dk-cap'), count = document.querySelector('.dk-count b');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let busy = false;
  const restack = () => order.forEach((im, i) => { im.style.zIndex = n - i; im.dataset.depth = Math.min(i, 3); im.setAttribute('aria-hidden', i ? 'true' : 'false'); });
  let shown = 1;
  const next = async () => {
    if (busy) return;
    busy = true;
    const top = order[0];
    if (!still.matches) {
      const dir = shown % 2 ? 1 : -1;
      const out = { translate: `${dir * 62}% 3%`, rotate: `${dir * 7}deg` };
      await top.animate([{ translate: '0 0', rotate: '0deg' }, out], { duration: 320, easing: 'cubic-bezier(.4,0,.7,.4)' }).finished;
      order.push(order.shift()); restack();
      await top.animate([out, { translate: '0 0', rotate: '0deg' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.3,1)' }).finished;
    } else { order.push(order.shift()); restack(); }
    shown = shown % n + 1;
    cap.textContent = order[0].dataset.cap;
    count.textContent = String(shown).padStart(2, '0');
    busy = false;
  };
  pile.addEventListener('click', next);
  document.querySelector('.dk-next')?.addEventListener('click', next);
}

// Case studies: give every interactive thing a cursor hint, unless it already has one
if (document.querySelector('.case-study')) {
  const hint = (sel, text) => document.querySelectorAll(sel).forEach((el) => { if (!el.hasAttribute('data-cursor')) el.setAttribute('data-cursor', text); });
  hint('main a[target="_blank"]', 'Opens in a new tab ↗\uFE0E');
  hint('main a[href^="#"]', 'Jump to this section');
  hint('main [role="tab"]', 'Switch tab');
  hint('main [data-template]', 'Click to open');
  hint('main [data-zoom-src]', 'Click to enlarge');
  hint('main video', 'Play the demo');
}

// Arriving from another page with #something: jump there once the page has laid out
if (location.hash.length > 1) {
  const go = () => { const t = document.getElementById(location.hash.slice(1)); if (t) t.scrollIntoView({ behavior: 'instant', block: 'start' }); };
  if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true });
}

// About: artwork strip drifts slowly sideways, and can also be scrolled like a carousel:
// drag / swipe, trackpad sideways scroll, or the arrow buttons. Pauses on hover, focus and while the viewer is open.
const strip = document.querySelector('.gs');
if (strip) {
  const track = strip.querySelector('.gs-track');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const SPEED = 30; // drift, px per second
  let x = 0, v = 0, last = 0, hover = false, focus = false, viewer = false, dragging = false, raf = 0;
  const half = () => track.scrollWidth / 2;
  const wrap = () => { const h = half(); x = ((x % h) + h) % h; };
  const draw = () => { wrap(); track.style.transform = `translate3d(${-x}px, 0, 0)`; };
  const step = (t) => {
    const dt = last ? Math.min(64, t - last) / 1000 : 0; last = t;
    if (!dragging) {
      if (Math.abs(v) > 5) { x += v * dt; v *= Math.pow(0.04, dt); }       // glide after a fling or button press
      else { v = 0; if (!hover && !focus && !viewer && !still.matches) x += SPEED * dt; }
    }
    draw();
    raf = requestAnimationFrame(step);
  };
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting) { if (!raf) { last = 0; raf = requestAnimationFrame(step); } }
    else if (raf) { cancelAnimationFrame(raf); raf = 0; }
  }).observe(strip);

  // Drag (mouse) and swipe (touch)
  let startX = 0, startPos = 0, lastX = 0, lastT = 0, moved = false;
  strip.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    dragging = true; moved = false; v = 0;
    startX = lastX = e.clientX; startPos = x; lastT = performance.now();
  });
  strip.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - startX;
    if (!moved && Math.abs(dx) > 6) { moved = true; strip.classList.add('is-dragging'); strip.setPointerCapture(e.pointerId); }
    x = startPos - dx;
    const now = performance.now();
    if (now > lastT) { v = -(e.clientX - lastX) / ((now - lastT) / 1000); }
    lastX = e.clientX; lastT = now;
  });
  const end = () => { if (!dragging) return; dragging = false; strip.classList.remove('is-dragging'); if (performance.now() - lastT > 80) v = 0; v = Math.max(-2500, Math.min(2500, v)); };
  strip.addEventListener('pointerup', end);
  strip.addEventListener('pointercancel', end);
  // A drag should not also open the picture underneath
  strip.addEventListener('click', (e) => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);

  // Trackpad / shift + wheel sideways scroll
  strip.addEventListener('wheel', (e) => {
    const dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : (e.shiftKey ? e.deltaY : 0);
    if (!dx) return;
    e.preventDefault(); v = 0; x += dx;
  }, { passive: false });

  // Arrow buttons: glide about one screen-third at a time
  const nudge = (dir) => { v = dir * Math.max(900, strip.clientWidth * 1.4); };
  document.querySelector('.gs-prev')?.addEventListener('click', () => nudge(-1));
  document.querySelector('.gs-next')?.addEventListener('click', () => nudge(1));

  strip.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') hover = true; });
  strip.addEventListener('pointerleave', () => { hover = false; });
  strip.addEventListener('focusin', () => { focus = true; });
  strip.addEventListener('focusout', () => { focus = false; });
  lightbox.addEventListener('close', () => { viewer = false; });
  const vio = new IntersectionObserver((es) => es.forEach((e) => {
    const vd = e.target;
    if (e.isIntersecting && !still.matches) vd.play().catch(() => {}); else vd.pause();
  }), { rootMargin: '0px 200px' });
  strip.querySelectorAll('video').forEach((vd) => vio.observe(vd));
  strip.addEventListener('click', () => { if (lightbox.open) viewer = true; });
}

/* Download PDF: let people choose where to save it (Chrome/Edge "Save as" dialog); other browsers download normally */
document.querySelectorAll('.cv-actions a[download]').forEach((link) => {
  if (!window.showSaveFilePicker) return;
  link.addEventListener('click', async (e) => {
    e.preventDefault();
    try {
      const handle = await window.showSaveFilePicker({
        suggestedName: link.getAttribute('download'),
        types: [{ description: 'PDF document', accept: { 'application/pdf': ['.pdf'] } }],
      });
      const res = await fetch(link.href);
      if (!res.ok) throw new Error(res.status);
      const out = await handle.createWritable();
      await res.body.pipeTo(out);
    } catch (err) {
      if (err.name !== 'AbortError') window.location.href = link.href;
    }
  });
});

/* Outside the pixels: "View all" opens every artwork in one grid */
const gsAll = document.querySelector('.gs-all');
if (gsAll) {
  document.querySelector('.gs-all-btn')?.addEventListener('click', () => gsAll.showModal());
  gsAll.querySelector('.ga-close').addEventListener('click', () => gsAll.close());
  gsAll.addEventListener('click', (e) => { if (e.target === gsAll) gsAll.close(); });
}

/* Phones: no native video controls in the lightbox (their overlay never hides and a tap outside closes the viewer).
   Tap the video itself to pause / play instead. */
if (matchMedia('(hover: none)').matches) {
  lbVid.removeAttribute('controls');
  lbVid.addEventListener('click', (e) => { e.stopPropagation(); if (lbVid.paused) lbVid.play().catch(() => {}); else lbVid.pause(); });
}
