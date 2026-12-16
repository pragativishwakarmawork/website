// "Talk to me": AI Pragati. Chat + voice, lives in the navbar, can take visitors to pages.
// Talks to the Cloudflare Worker named in this script's data-api.
(() => {
  const API = document.currentScript && document.currentScript.dataset.api;
  if (!API) return;
  const EMAIL = 'pragativishwakarma.work@gmail.com';
  const SITE = 'https://pragativishwakarma.com';
  const MAX_TURNS = 12;
  const KEY = 'pv-chat', OPEN_KEY = 'pv-chat-open';
  const GREETING = "Hi, I'm Pragati! Well… the AI version.\n\nAsk me about my work, how I think, or Duke (the real boss). I can also show you around.";
  const SUGGESTIONS = ['So what do you actually do?', 'Tell me about Crave', "I'm hiring, what should I see?", "Who's Duke?"];
  const THINKING = ['Hmm, let me think…', 'Okay, one sec…', 'Ooh, good one…', 'Thinking…'];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const phone = matchMedia('(max-width: 860px)');
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const canVoice = !!(SR && window.speechSynthesis);

  // history items: { role, content, actions? }  (actions are kept for redrawing buttons; the relay ignores them)
  let history = [];
  // Moving between pages keeps the chat; refreshing the page starts a new one
  const refreshed = performance.getEntriesByType('navigation')[0]?.type === 'reload';
  try { if (refreshed) sessionStorage.removeItem(KEY); history = JSON.parse(sessionStorage.getItem(KEY)) || []; } catch { history = []; }
  const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(history)); } catch {} };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const orb = (cls) => { const o = el('span', 'pvc-orb' + (cls ? ' ' + cls : '')); o.setAttribute('aria-hidden', 'true'); return o; };

  // ---------- text → DOM (only this site's links and the email become links; never raw HTML)
  const linkRe = new RegExp('((?:https://)?(?:www\\.)?pragativishwakarma\\.com(?:/[^\\s)]*)?|' + EMAIL.replace(/\./g, '\\.') + ')', 'g');
  function richText(node, text, animate) {
    let i = 0;
    const words = (parent, str) => str.split(/(\s+)/).forEach((w) => {
      if (!w) return;
      if (!animate || /^\s+$/.test(w)) { parent.append(w); return; }
      const s = el('span', 'pvc-w', w); s.style.animationDelay = (i++ * 45) + 'ms'; s.addEventListener('animationend', () => s.replaceWith(w), { once: true }); parent.append(s);
    });
    text.split('\n').forEach((line, li) => {
      if (li) node.append(document.createElement('br'));
      line.split(linkRe).forEach((part, j) => {
        if (j % 2 === 0) { if (part) words(node, part); return; }
        const href = part.replace(/[.,!?]+$/, ''), tail = part.slice(href.length);
        const a = el('a');
        a.href = href === EMAIL ? 'mailto:' + EMAIL : (href.startsWith('http') ? href : 'https://' + href);
        words(a, href === EMAIL ? EMAIL : href.replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, ''));
        node.append(a); if (tail) words(node, tail);
      });
    });
    return i * 45;
  }
  const chunks = (text) => text.split(/\n\s*\n+/).map((t) => t.trim()).filter(Boolean);

  // ---------- where the site lives on this host (works on localhost too)
  function localHref(url) {
    const u = new URL(url);
    let path = u.pathname.replace(/^\//, '');
    if (path === '') path = 'index.html';
    else if (!path.endsWith('/') && !path.includes('.')) path += '.html';
    else if (path.endsWith('/')) path += 'index.html';
    return ROOT + path + u.hash;
  }
  const ROOT = (() => { const s = document.querySelector('script[src*="js/chat.js"]'); return s ? s.getAttribute('src').replace(/js\/chat\.js.*$/, '') : '/'; })();
  const samePage = (href) => { const a = new URL(href, location.href); const norm = (p) => p.replace(/index\.html$/, '').replace(/\.html$/, ''); return norm(a.pathname) === norm(location.pathname); };

  function goTo(url) {
    const href = localHref(url);
    const target = new URL(href, location.href);
    if (samePage(href)) {
      const t = target.hash && document.getElementById(target.hash.slice(1));
      if (phone.matches) close();
      if (t) t.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'start' });
      else window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    try { sessionStorage.setItem(OPEN_KEY, phone.matches ? 'peek' : '1'); } catch {}
    location.href = href;
  }

  // ---------- launcher (in the navbar, next to Résumé)
  const launcher = el('button', 'pvc-launch');
  launcher.type = 'button';
  launcher.setAttribute('aria-haspopup', 'dialog');
  launcher.setAttribute('aria-expanded', 'false');
  launcher.setAttribute('aria-label', 'Talk to AI Pragati');
  launcher.dataset.cursor = '';
  const launchOrb = orb();
  launcher.append(launchOrb, el('span', 'pvc-launch-text', 'Talk to me'));
  const cta = document.querySelector('.nav .nav-cta') || document.querySelector('.nav .nav-toggle');
  if (cta) cta.before(launcher); else { launcher.classList.add('is-floating'); document.body.append(launcher); }

  // ---------- panel
  const panel = el('section', 'pvc-panel');
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Chat with AI Pragati');
  panel.hidden = true;
  panel.dataset.cursor = '';
  panel.innerHTML = `
    <header class="pvc-head">
      <div class="pvc-who"><p class="pvc-title">Pragati</p>
      <p class="pvc-sub">the AI version · might get things wrong</p></div>
      <button type="button" class="pvc-close" aria-label="Close chat">✕</button>
    </header>
    <div class="pvc-log" aria-live="polite"></div>
    <div class="pvc-chips"></div>
    <form class="pvc-form">
      <label class="sr-only" for="pvc-input">Your message</label>
      <textarea id="pvc-input" rows="1" maxlength="600" placeholder="Say hi, or ask me anything…"></textarea>
      <button type="button" class="pvc-voice-btn" aria-label="Start voice" title="Start voice" data-tip="Start voice">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/></svg>
      </button>
      <button type="submit" class="pvc-send" aria-label="Send">↑</button>
    </form>
    <div class="pvc-voice" hidden>
      <div class="pvc-voice-text" aria-live="polite"></div>
      <div class="pvc-voice-stage">${''}</div>
      <p class="pvc-voice-state">Listening…</p>
      <div class="pvc-voice-bar">
        <button type="button" class="pvc-mic" aria-label="Mute microphone" aria-pressed="false">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/></svg>
        </button>
        <button type="button" class="pvc-end">End voice</button>
      </div>
    </div>`;
  const headOrb = orb();
  panel.querySelector('.pvc-head').prepend(headOrb);
  const bigOrb = orb('pvc-orb-xl');
  panel.querySelector('.pvc-voice-stage').append(bigOrb);
  document.body.append(panel);

  const log = panel.querySelector('.pvc-log');
  const chips = panel.querySelector('.pvc-chips');
  const form = panel.querySelector('.pvc-form');
  const input = panel.querySelector('textarea');
  const send = panel.querySelector('.pvc-send');
  const voiceBtn = panel.querySelector('.pvc-voice-btn');
  const voiceView = panel.querySelector('.pvc-voice');
  const voiceText = panel.querySelector('.pvc-voice-text');
  const voiceState = panel.querySelector('.pvc-voice-state');
  const micBtn = panel.querySelector('.pvc-mic');
  if (!canVoice) voiceBtn.remove();
  const toBottom = () => { log.scrollTop = log.scrollHeight; };

  // ---------- drawing messages
  function userMsg(text) { const b = el('div', 'pvc-msg is-user', text); log.append(b); toBottom(); return b; }
  function botMsg(text, animate) {
    const b = el('div', 'pvc-msg is-bot');
    const ms = richText(b, text, animate && !calm.matches);
    log.append(b); toBottom();
    if (ms) { const t = setInterval(toBottom, 120); setTimeout(() => clearInterval(t), ms + 500); }
    return ms;
  }
  function actionBtns(actions, animate) {
    if (!actions || !actions.length) return;
    const row = el('div', 'pvc-actions');
    actions.forEach((a) => {
      const b = el('button', 'pvc-action');
      b.type = 'button';
      b.append(el('span', null, a.label), el('span', 'pvc-action-arrow', '→'));
      b.addEventListener('click', () => goTo(a.url));
      row.append(b);
    });
    if (animate && !calm.matches) row.classList.add('is-new');
    log.append(row); toBottom();
  }
  function thinking() {
    const t = el('div', 'pvc-think');
    const o = orb('is-thinking');
    t.append(o, THINKING[Math.floor(Math.random() * THINKING.length)]);
    log.append(t); toBottom();
    return t;
  }
  const limitReached = () => history.filter((m) => m.role === 'user').length >= MAX_TURNS;
  function lockIfDone() {
    if (!limitReached()) return;
    input.disabled = send.disabled = true;
    input.placeholder = 'That’s a wrap for this chat! Email me for more.';
  }
  function render() {
    log.textContent = '';
    chunks(GREETING).forEach((c) => botMsg(c, false));
    history.forEach((m) => {
      if (m.role === 'user') userMsg(m.content);
      else { chunks(m.content).forEach((c) => botMsg(c, false)); actionBtns(m.actions, false); }
    });
    chips.hidden = history.length > 0;
    lockIfDone();
  }
  SUGGESTIONS.forEach((s) => { const c = el('button', 'pvc-chip', s); c.type = 'button'; c.addEventListener('click', () => ask(s)); chips.append(c); });

  // ---------- talking to the relay
  let busy = false;
  // Which page the visitor is on, and which sections are on screen, so "this page" makes sense to the agent.
  function whereAmI() {
    const path = location.pathname.replace(/index\.html$/, '').replace(/\.html$/, '');
    const sections = [...document.querySelectorAll('main [id]')].filter((n) => {
      if (!n.matches('section, div, article, li')) return false;
      const b = n.getBoundingClientRect();
      return b.height > 0 && b.top < innerHeight * 0.6 && b.bottom > innerHeight * 0.25;
    }).map((n) => n.id).slice(0, 20);
    return { path, sections };
  }
  async function fetchReply(voice) {
    try {
      const res = await fetch(API, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ voice, page: whereAmI(), messages: history.map((m) => ({ role: m.role, content: m.content })) }),
      });
      const data = await res.json().catch(() => ({}));
      return { ok: res.ok, reply: data.reply || `Oops, something broke on my side. Email me at ${EMAIL}?`, actions: Array.isArray(data.actions) ? data.actions : [] };
    } catch {
      return { ok: false, reply: `Hmm, I couldn't connect just now. Check your internet, or email me at ${EMAIL}.`, actions: [] };
    }
  }

  async function ask(text, voice = false) {
    text = text.trim();
    if (!text || busy || limitReached()) return null;
    busy = true; send.disabled = true; chips.hidden = true;
    history.push({ role: 'user', content: text }); save();
    userMsg(text);
    let t = thinking();
    headOrb.classList.add('is-thinking'); launchOrb.classList.add('is-thinking');
    const r = await fetchReply(voice);
    if (r.ok) history.push({ role: 'assistant', content: r.reply, actions: r.actions });
    else history.pop();                                     // failed turns don't count
    save();
    headOrb.classList.remove('is-thinking'); launchOrb.classList.remove('is-thinking');
    // Several short messages, one after another, like someone texting.
    const parts = chunks(r.reply);
    for (let i = 0; i < parts.length; i++) {
      if (i) { t = thinking(); await sleep(calm.matches ? 150 : 450 + Math.min(parts[i].length * 8, 700)); }
      t.remove();
      const ms = botMsg(parts[i], true);
      await sleep(Math.min(ms, 1600) + 150);
    }
    if (!parts.length) t.remove();
    actionBtns(r.actions, true);
    busy = false; send.disabled = false;
    lockIfDone();
    if (!voiceOn) input.focus({ preventScroll: true });
    const go = r.actions.find((a) => a.go);
    if (go && !voiceOn) { await sleep(900); goTo(go.url); }
    return r;
  }

  // ---------- voice mode (browser speech: listen → ask → speak → listen)
  let voiceOn = false, rec = null, muted = false, speaking = false;
  let pickedVoice = null;
  function chooseVoice() {
    const vs = speechSynthesis.getVoices().filter((v) => /^en/i.test(v.lang));
    const pref = [/en-IN/i, /Samantha|Karen|Moira|Tessa|Veena|Isha|Google UK English Female|Female/i];
    pickedVoice = vs.find((v) => pref[0].test(v.lang) && /female|veena|isha|google/i.test(v.name)) || vs.find((v) => pref[1].test(v.name)) || vs.find((v) => pref[0].test(v.lang)) || vs[0] || null;
  }
  if (canVoice) { chooseVoice(); speechSynthesis.addEventListener?.('voiceschanged', chooseVoice); }

  function setVoiceState(s) {
    voiceView.dataset.state = s;
    voiceState.textContent = { listening: muted ? 'Mic is off' : 'Listening…', thinking: 'Thinking…', speaking: 'Speaking…', idle: '' }[s] || '';
    bigOrb.classList.toggle('is-thinking', s === 'thinking');
  }
  // Natural voice from the relay (Cloudflare Aura), played through Web Audio so the orb can move with it.
  // Falls back to the browser's own voice if that fails (offline, daily limit, old browser).
  // Played through a normal <audio> element (media volume), not Web Audio: while the mic is in use,
  // Web Audio can get routed like a phone call (quiet / earpiece) until the volume button is pressed.
  let player = null, playUrl = null;
  const SILENT = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
  const session = (type) => { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch {} };
  function unlockAudio() {            // runs inside the "Start voice" tap, so later playback is allowed
    player = player || new Audio();
    player.playsInline = true; player.preload = 'auto';
    player.src = SILENT; player.volume = 1;
    player.play().catch(() => {});
  }
  const spoken = (text) => text.replace(/https?:\/\/\S+/g, '').replace(EMAIL, 'my email, it’s on the site').replace(/\s*\n+\s*/g, ' ').trim();
  function browserSpeak(plain) {
    return new Promise((resolve) => {
      const u = new SpeechSynthesisUtterance(plain);
      if (pickedVoice) u.voice = pickedVoice;
      u.rate = 1.02; u.pitch = 1.05; u.volume = 1;
      u.onboundary = () => { bigOrb.classList.remove('is-pop'); void bigOrb.offsetWidth; bigOrb.classList.add('is-pop'); };
      u.onend = u.onerror = () => resolve();
      speechSynthesis.cancel(); speechSynthesis.speak(u);
    });
  }
  async function naturalSpeak(plain) {
    if (!player) throw new Error('no audio');
    const res = await fetch(TTS, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: plain.slice(0, 700) }) });
    if (!res.ok) throw new Error('tts ' + res.status);
    const blob = await res.blob();
    if (!voiceOn) return;
    if (playUrl) URL.revokeObjectURL(playUrl);
    playUrl = URL.createObjectURL(blob);
    await new Promise((resolve, reject) => {
      player.onended = resolve; player.onerror = () => reject(new Error('playback'));
      player.src = playUrl; player.volume = 1;
      player.play().catch(reject);
    });
  }
  const TTS = new URL('/tts', API).href;
  async function speak(text) {
    const plain = spoken(text);
    speaking = true; setVoiceState('speaking');
    session('playback');               // iPhone: play through the speaker at media volume
    try { await naturalSpeak(plain); } catch { if (voiceOn) await browserSpeak(plain); }
    speaking = false;
  }
  function stopAudio() { try { player && player.pause(); } catch {} speechSynthesis.cancel(); }
  function listen() {
    if (!voiceOn || speaking || busy) return;
    setVoiceState('listening');
    if (muted) return;
    rec = new SR();
    rec.lang = 'en-IN'; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
    let finalText = '';
    rec.onresult = (e) => {
      let interim = '';
      for (const r of e.results) (r.isFinal ? (finalText = r[0].transcript) : (interim += r[0].transcript));
      voiceText.textContent = finalText || interim;
      voiceText.classList.add('is-user');
    };
    rec.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { voiceState.textContent = 'I need mic access for voice. You can still type!'; voiceOn = false; setTimeout(stopVoice, 2200); }
    };
    rec.onend = async () => {
      rec = null;
      if (!voiceOn) return;
      const said = finalText.trim();
      if (!said) { setTimeout(listen, 250); return; }
      setVoiceState('thinking');
      const r = await ask(said, true);
      if (!voiceOn) return;
      voiceText.classList.remove('is-user');
      voiceText.textContent = r ? r.reply.replace(/\n\s*\n+/g, ' ') : '';
      if (r) await speak(r.reply);
      const go = r && r.actions.find((a) => a.go);
      if (go && voiceOn) { if (samePage(localHref(go.url))) goTo(go.url); else { stopVoice(); goTo(go.url); return; } }
      if (voiceOn) { if (limitReached()) { voiceState.textContent = 'That’s a wrap for this chat!'; return; } listen(); }
    };
    session('play-and-record');
    try { rec.start(); } catch { setTimeout(listen, 400); }
  }
  function startVoice() {
    if (!canVoice || limitReached()) return;
    unlockAudio();
    voiceOn = true; muted = false; micBtn.setAttribute('aria-pressed', 'false');
    panel.classList.add('is-voice'); voiceView.hidden = false;
    voiceText.classList.remove('is-user');
    voiceText.textContent = history.length ? 'I’m listening. Go ahead!' : 'Hi! Just talk to me, I’m listening.';
    listen();
  }
  function stopVoice() {
    voiceOn = false;
    try { rec && rec.abort(); } catch {}
    rec = null; stopAudio(); speaking = false; session('auto');
    panel.classList.remove('is-voice'); voiceView.hidden = true;
    toBottom();
  }
  voiceBtn && voiceBtn.addEventListener('click', startVoice);
  panel.querySelector('.pvc-end').addEventListener('click', stopVoice);
  micBtn.addEventListener('click', () => {
    muted = !muted; micBtn.setAttribute('aria-pressed', String(muted));
    micBtn.setAttribute('aria-label', muted ? 'Unmute microphone' : 'Mute microphone');
    if (muted) { try { rec && rec.abort(); } catch {} setVoiceState('listening'); } else listen();
  });

  // ---------- open / close
  function open() {
    panel.hidden = false; launcher.setAttribute('aria-expanded', 'true'); launcher.classList.add('is-open');
    if (!log.childElementCount) {
      render();
      if (!history.length && !calm.matches) {   // greet with the fade-in on first open
        log.textContent = '';
        (async () => { const g = chunks(GREETING); for (let i = 0; i < g.length; i++) { const ms = botMsg(g[i], true); await sleep(Math.min(ms, 1400) + 250); } })();
      }
    }
    if (!phone.matches) input.focus({ preventScroll: true });
    toBottom();
  }
  function close() {
    if (voiceOn) stopVoice();
    panel.hidden = true; launcher.setAttribute('aria-expanded', 'false'); launcher.classList.remove('is-open');
  }
  launcher.addEventListener('click', () => (panel.hidden ? open() : (close(), launcher.focus())));
  panel.querySelector('.pvc-close').addEventListener('click', () => { close(); launcher.focus(); });
  panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') { close(); launcher.focus(); } });
  document.addEventListener('pointerdown', (e) => {
    if (!panel.hidden && !voiceOn && !phone.matches && !panel.contains(e.target) && !launcher.contains(e.target)) close();
  });
  form.addEventListener('submit', (e) => { e.preventDefault(); const t = input.value; input.value = ''; input.style.height = ''; ask(t); });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); } });
  input.addEventListener('input', () => { input.style.height = ''; input.style.height = Math.min(input.scrollHeight, 120) + 'px'; });

  // Came here because the chat sent us? Reopen it (desktop) or nudge the orb (phone).
  let flag = null;
  try { flag = sessionStorage.getItem(OPEN_KEY); sessionStorage.removeItem(OPEN_KEY); } catch {}
  if (flag === '1') setTimeout(open, 500);
  else if (flag === 'peek') { launcher.classList.add('is-nudge'); setTimeout(() => launcher.classList.remove('is-nudge'), 4000); }
})();
