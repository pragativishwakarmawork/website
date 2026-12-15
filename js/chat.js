// "Ask AI Pragati" chat bubble. Talks to the Cloudflare Worker named in this script's data-api.
(() => {
  const API = document.currentScript && document.currentScript.dataset.api;
  if (!API) return;
  const EMAIL = 'pragativishwakarma.work@gmail.com';
  const MAX_TURNS = 12;
  const KEY = 'pv-chat';
  const SUGGESTIONS = ['What kind of designer are you?', 'Tell me about Crave', 'What tools do you use?', 'How can I reach you?'];

  let history = [];
  try { history = JSON.parse(sessionStorage.getItem(KEY)) || []; } catch { history = []; }
  const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(history)); } catch {} };

  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };

  // Reply text → DOM, turning only site links and the email into links (never raw HTML).
  const linkRe = new RegExp('((?:https://)?(?:www\\.)?pragativishwakarma\\.com(?:/[^\\s)]*)?|' + EMAIL.replace(/\./g, '\\.') + ')', 'g');
  function richText(node, text) {
    text.split('\n').forEach((line, i) => {
      if (i) node.append(document.createElement('br'));
      line.split(linkRe).forEach((part, j) => {
        if (j % 2 === 0) { if (part) node.append(part); return; }
        const href = part.replace(/[.,!?]+$/, ''), tail = part.slice(href.length);
        const a = el('a', null, href === EMAIL ? EMAIL : href.replace(/^https:\/\/(www\.)?/, ''));
        a.href = href === EMAIL ? 'mailto:' + EMAIL : (href.startsWith('http') ? href : 'https://' + href);
        node.append(a); if (tail) node.append(tail);
      });
    });
  }

  const launcher = el('button', 'pvc-launch');
  launcher.type = 'button';
  launcher.setAttribute('aria-haspopup', 'dialog');
  launcher.setAttribute('aria-expanded', 'false');
  launcher.dataset.cursor = '';
  launcher.innerHTML = '<span class="pvc-spark" aria-hidden="true">✦</span><span>Ask AI Pragati</span>';

  const panel = el('section', 'pvc-panel');
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Chat with AI Pragati');
  panel.hidden = true;
  panel.dataset.cursor = '';
  panel.innerHTML = `
    <header class="pvc-head">
      <div><p class="pvc-title">AI Pragati <span class="pvc-badge">AI</span></p>
      <p class="pvc-sub">An AI version of me that knows this portfolio. It can get things wrong.</p></div>
      <button type="button" class="pvc-close" aria-label="Close chat">×</button>
    </header>
    <div class="pvc-log" aria-live="polite"></div>
    <div class="pvc-chips"></div>
    <form class="pvc-form">
      <label class="sr-only" for="pvc-input">Your message</label>
      <textarea id="pvc-input" rows="1" maxlength="600" placeholder="Ask me about my work…"></textarea>
      <button type="submit" class="pvc-send" aria-label="Send">↑</button>
    </form>`;
  document.body.append(launcher, panel);

  const log = panel.querySelector('.pvc-log');
  const chips = panel.querySelector('.pvc-chips');
  const form = panel.querySelector('.pvc-form');
  const input = panel.querySelector('textarea');
  const send = panel.querySelector('.pvc-send');

  function bubble(role, text) {
    const b = el('div', 'pvc-msg ' + (role === 'user' ? 'is-user' : 'is-bot'));
    if (role === 'user') b.textContent = text; else richText(b, text);
    log.append(b); log.scrollTop = log.scrollHeight; return b;
  }
  function render() {
    log.textContent = '';
    bubble('assistant', "Hi! I'm an AI version of Pragati. Ask me anything about my work, process or how to reach me.");
    history.forEach((m) => bubble(m.role, m.content));
    chips.hidden = history.length > 0;
    const turns = history.filter((m) => m.role === 'user').length;
    if (turns >= MAX_TURNS) { input.disabled = send.disabled = true; input.placeholder = 'That’s all for this chat. Email me for more!'; }
  }
  SUGGESTIONS.forEach((s) => { const c = el('button', 'pvc-chip', s); c.type = 'button'; c.addEventListener('click', () => ask(s)); chips.append(c); });

  let busy = false;
  async function ask(text) {
    text = text.trim();
    if (!text || busy) return;
    busy = true; send.disabled = true; chips.hidden = true;
    history.push({ role: 'user', content: text }); save();
    bubble('user', text);
    const typing = bubble('assistant', '…'); typing.classList.add('is-typing');
    let reply;
    try {
      const res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: history }) });
      const data = await res.json().catch(() => ({}));
      reply = data.reply || `Something went wrong on my side. You can email me at ${EMAIL}.`;
      if (!res.ok) { history.pop(); save(); }            // failed turns don't count
      else { history.push({ role: 'assistant', content: reply }); save(); }
    } catch {
      history.pop(); save();
      reply = `I couldn't connect just now. Check your internet, or email me at ${EMAIL}.`;
    }
    typing.remove(); bubble('assistant', reply);
    busy = false; send.disabled = false;
    render(); input.focus();
  }

  function open() {
    panel.hidden = false; launcher.setAttribute('aria-expanded', 'true'); launcher.classList.add('is-open');
    render(); input.focus();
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
