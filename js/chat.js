// "Talk to me" chat. Talks to the Cloudflare Worker named in this script's data-api.
(() => {
  const API = document.currentScript && document.currentScript.dataset.api;
  if (!API) return;
  const EMAIL = 'pragativishwakarma.work@gmail.com';
  const MAX_TURNS = 12;
  const KEY = 'pv-chat';
  const GREETING = "Hi, I'm Pragati! Well… the AI version. Ask me about my work, how I think, or Duke (the real boss).";
  const SUGGESTIONS = ['So what do you actually do?', 'Tell me about Crave', "Who's Duke?", 'How do I reach you?'];
  const THINKING = ['Hmm, let me think…', 'Okay, one sec…', 'Ooh, good one…', 'Thinking…'];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  let history = [];
  try { history = JSON.parse(sessionStorage.getItem(KEY)) || []; } catch { history = []; }
  const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(history)); } catch {} };

  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const orb = () => { const o = el('span', 'pvc-orb'); o.setAttribute('aria-hidden', 'true'); return o; };

  // Reply text → DOM. Only this site's links and the email become links (never raw HTML).
  // animate: each word fades in one after another, like someone talking.
  const linkRe = new RegExp('((?:https://)?(?:www\\.)?pragativishwakarma\\.com(?:/[^\\s)]*)?|' + EMAIL.replace(/\./g, '\\.') + ')', 'g');
  function richText(node, text, animate) {
    let i = 0;
    const words = (parent, str) => str.split(/(\s+)/).forEach((w) => {
      if (!w) return;
      if (!animate || /^\s+$/.test(w)) { parent.append(w); return; }
      const s = el('span', 'pvc-w', w); s.style.animationDelay = (i++ * 45) + 'ms'; parent.append(s);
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

  const launcher = el('button', 'pvc-launch');
  launcher.type = 'button';
  launcher.setAttribute('aria-haspopup', 'dialog');
  launcher.setAttribute('aria-expanded', 'false');
  launcher.setAttribute('aria-label', 'Talk to AI Pragati');
  launcher.dataset.cursor = '';
  launcher.append(orb(), el('span', 'pvc-launch-text'));
  launcher.lastChild.innerHTML = 'Talk to <b>me</b>';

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
      <button type="submit" class="pvc-send" aria-label="Send">↑</button>
    </form>`;
  const headOrb = orb();
  panel.querySelector('.pvc-head').prepend(headOrb);
  document.body.append(launcher, panel);

  const log = panel.querySelector('.pvc-log');
  const chips = panel.querySelector('.pvc-chips');
  const form = panel.querySelector('.pvc-form');
  const input = panel.querySelector('textarea');
  const send = panel.querySelector('.pvc-send');
  const toBottom = () => { log.scrollTop = log.scrollHeight; };

  function bubble(role, text, animate) {
    const b = el('div', 'pvc-msg ' + (role === 'user' ? 'is-user' : 'is-bot'));
    if (role === 'user') b.textContent = text;
    else {
      const ms = richText(b, text, animate && !calm.matches);
      if (ms) { const t = setInterval(toBottom, 120); setTimeout(() => clearInterval(t), ms + 500); }
    }
    log.append(b); toBottom(); return b;
  }
  function limitReached() { return history.filter((m) => m.role === 'user').length >= MAX_TURNS; }
  function lockIfDone() {
    if (!limitReached()) return;
    input.disabled = send.disabled = true;
    input.placeholder = 'That’s a wrap for this chat! Email me for more.';
  }
  function render() {
    log.textContent = '';
    bubble('assistant', GREETING, history.length === 0);
    history.forEach((m) => bubble(m.role, m.content, false));
    chips.hidden = history.length > 0;
    lockIfDone();
  }
  SUGGESTIONS.forEach((s) => { const c = el('button', 'pvc-chip', s); c.type = 'button'; c.addEventListener('click', () => ask(s)); chips.append(c); });

  let busy = false;
  async function ask(text) {
    text = text.trim();
    if (!text || busy || limitReached()) return;
    busy = true; send.disabled = true; chips.hidden = true;
    history.push({ role: 'user', content: text }); save();
    bubble('user', text);
    const think = el('div', 'pvc-think');
    const o = orb(); o.classList.add('is-thinking');
    think.append(o, THINKING[Math.floor(Math.random() * THINKING.length)]);
    log.append(think); toBottom();
    headOrb.classList.add('is-thinking');
    let reply;
    try {
      const res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: history }) });
      const data = await res.json().catch(() => ({}));
      reply = data.reply || `Oops, something broke on my side. Email me at ${EMAIL}?`;
      if (res.ok) history.push({ role: 'assistant', content: reply });
      else history.pop();                                   // failed turns don't count
    } catch {
      history.pop();
      reply = `Hmm, I couldn't connect just now. Check your internet, or email me at ${EMAIL}.`;
    }
    save();
    think.remove(); headOrb.classList.remove('is-thinking');
    bubble('assistant', reply, true);
    busy = false; send.disabled = false;
    lockIfDone(); input.focus();
  }

  function open() {
    panel.hidden = false; launcher.setAttribute('aria-expanded', 'true'); launcher.classList.add('is-open');
    if (!log.childElementCount) render();
    input.focus();
  }
  function close() {
    panel.hidden = true; launcher.setAttribute('aria-expanded', 'false'); launcher.classList.remove('is-open'); launcher.focus();
  }
  launcher.addEventListener('click', () => (panel.hidden ? open() : close()));
  panel.querySelector('.pvc-close').addEventListener('click', close);
  panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  form.addEventListener('submit', (e) => { e.preventDefault(); const t = input.value; input.value = ''; input.style.height = ''; ask(t); });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); } });
  input.addEventListener('input', () => { input.style.height = ''; input.style.height = Math.min(input.scrollHeight, 120) + 'px'; });
})();
