(() => {
  if (window.__hoverDictionaryLoaded) return;
  window.__hoverDictionaryLoaded = true;

  const HOVER_DELAY = 450; // ms the pointer must rest on a word
  const WORD_CHAR = /[A-Za-z\u00C0-\u024F'’-]/;

  let settings = { enabled: true, requireAlt: false };
  let hoverTimer = null;
  let currentWord = null;
  let lastPoint = { x: 0, y: 0 };
  let tooltipHovered = false;

  chrome.storage.sync.get(settings, (s) => (settings = { ...settings, ...s }));
  chrome.storage.onChanged.addListener((changes) => {
    for (const k in changes) settings[k] = changes[k].newValue;
    if (!settings.enabled) hide();
  });

  // ---------- Tooltip (in a shadow root so page CSS can't touch it) ----------
  const host = document.createElement("div");
  host.style.cssText = "all:initial;position:fixed;top:0;left:0;z-index:2147483647;";
  const shadow = host.attachShadow({ mode: "closed" });
  shadow.innerHTML = `
    <style>
      :host { all: initial; }
      .card {
        --paper: #fbfaf7; --ink: #1d2433; --muted: #5c6577;
        --rule: #d9d4c7; --pos: #2f5d8a; --shadow: rgba(29,36,51,.18);
        position: fixed; max-width: 320px; min-width: 200px;
        background: var(--paper); color: var(--ink);
        border: 1px solid var(--rule); border-left: 3px solid var(--pos);
        border-radius: 4px; box-shadow: 0 6px 24px var(--shadow);
        padding: 10px 14px 12px; font: 13px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif;
        opacity: 0; transform: translateY(4px); pointer-events: none;
        transition: opacity .12s ease, transform .12s ease;
        max-height: 320px; overflow-y: auto;
      }
      .card.show { opacity: 1; transform: none; pointer-events: auto; }
      @media (prefers-color-scheme: dark) {
        .card { --paper: #1f232b; --ink: #ebe7dd; --muted: #a3aab8;
                --rule: #39404c; --pos: #7fb0e0; --shadow: rgba(0,0,0,.5); }
      }
      @media (prefers-reduced-motion: reduce) { .card { transition: none; } }
      .head { display: flex; align-items: baseline; gap: 8px; margin-bottom: 4px; }
      .word { font: 600 18px/1.2 Georgia, "Iowan Old Style", serif; }
      .phon { color: var(--muted); font-size: 12px; }
      .pos { font-style: italic; color: var(--pos); margin-top: 6px; }
      ol { margin: 2px 0 0; padding-left: 18px; }
      li { margin: 2px 0; }
      .ex { color: var(--muted); font-style: italic; }
      .msg { color: var(--muted); }
    </style>
    <div class="card" role="tooltip"></div>`;
  const card = shadow.querySelector(".card");
  card.addEventListener("mouseenter", () => (tooltipHovered = true));
  card.addEventListener("mouseleave", () => { tooltipHovered = false; hide(); });

  function mount() {
    if (!host.isConnected) (document.body || document.documentElement).appendChild(host);
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function render(html, rect) {
    mount();
    card.innerHTML = html;
    card.classList.add("show");
    // Position below the word, flipping above if there's no room.
    const pad = 8;
    const cw = card.offsetWidth, ch = card.offsetHeight;
    let left = Math.min(Math.max(pad, rect.left), window.innerWidth - cw - pad);
    let top = rect.bottom + 6;
    if (top + ch > window.innerHeight - pad) top = Math.max(pad, rect.top - ch - 6);
    card.style.left = left + "px";
    card.style.top = top + "px";
  }

  function hide() {
    card.classList.remove("show");
    currentWord = null;
  }

  function renderEntry(entry) {
    let html = `<div class="head"><span class="word">${escapeHtml(entry.word)}</span>` +
      (entry.phonetic ? `<span class="phon">${escapeHtml(entry.phonetic)}</span>` : "") + `</div>`;
    for (const m of entry.meanings) {
      html += `<div class="pos">${escapeHtml(m.partOfSpeech)}</div><ol>`;
      for (const d of m.definitions) {
        html += `<li>${escapeHtml(d.definition)}` +
          (d.example ? ` <span class="ex">“${escapeHtml(d.example)}”</span>` : "") + `</li>`;
      }
      html += `</ol>`;
    }
    return html;
  }

  // ---------- Finding the word under the pointer ----------
  function caretAt(x, y) {
    if (document.caretPositionFromPoint) {
      const p = document.caretPositionFromPoint(x, y);
      return p && { node: p.offsetNode, offset: p.offset };
    }
    if (document.caretRangeFromPoint) {
      const r = document.caretRangeFromPoint(x, y);
      return r && { node: r.startContainer, offset: r.startOffset };
    }
    return null;
  }

  function wordAt(x, y) {
    const caret = caretAt(x, y);
    if (!caret || !caret.node || caret.node.nodeType !== Node.TEXT_NODE) return null;

    const parent = caret.node.parentElement;
    if (parent && parent.closest("input, textarea, [contenteditable=''], [contenteditable='true'], script, style"))
      return null;

    const text = caret.node.textContent;
    let start = caret.offset, end = caret.offset;
    while (start > 0 && WORD_CHAR.test(text[start - 1])) start--;
    while (end < text.length && WORD_CHAR.test(text[end])) end++;

    let word = text.slice(start, end).replace(/^['’-]+|['’-]+$/g, "");
    if (word.length < 2 || !/[A-Za-z]/.test(word)) return null;

    // Make sure the pointer is actually over the word, not just near the end of a line.
    const range = document.createRange();
    range.setStart(caret.node, start);
    range.setEnd(caret.node, end);
    const rects = Array.from(range.getClientRects());
    const hit = rects.find((r) => x >= r.left - 1 && x <= r.right + 1 && y >= r.top - 1 && y <= r.bottom + 1);
    if (!hit) return null;

    return { word: word.replace(/’/g, "'"), rect: hit };
  }

  // ---------- Events ----------
  function onMove(e) {
    if (!settings.enabled) return;
    if (e.composedPath && e.composedPath().includes(host)) return;
    lastPoint = { x: e.clientX, y: e.clientY };
    clearTimeout(hoverTimer);

    if (settings.requireAlt && !e.altKey) {
      if (!tooltipHovered) hide();
      return;
    }

    hoverTimer = setTimeout(() => {
      const found = wordAt(lastPoint.x, lastPoint.y);
      if (!found) { if (!tooltipHovered) hide(); return; }
      if (found.word.toLowerCase() === currentWord && card.classList.contains("show")) return;

      // Don't fire while the user is selecting text
      const sel = window.getSelection();
      if (sel && !sel.isCollapsed) return;

      currentWord = found.word.toLowerCase();
      const requested = currentWord;
      render(`<div class="msg">Looking up “${escapeHtml(found.word)}”…</div>`, found.rect);

      chrome.runtime.sendMessage({ type: "LOOKUP", word: found.word }, (res) => {
        if (chrome.runtime.lastError || currentWord !== requested) return;
        if (!res || !res.ok) {
          render(`<div class="head"><span class="word">${escapeHtml(found.word)}</span></div>` +
            `<div class="msg">${escapeHtml(res ? res.error : "Lookup failed.")}</div>`, found.rect);
        } else {
          render(renderEntry(res.entry), found.rect);
        }
      });
    }, HOVER_DELAY);
  }

  document.addEventListener("mousemove", onMove, { passive: true });
  document.addEventListener("scroll", () => { if (!tooltipHovered) hide(); }, { passive: true, capture: true });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") hide(); });
  document.addEventListener("mouseleave", () => { clearTimeout(hoverTimer); });
})();
