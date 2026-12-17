// Injected on demand (after a right-click) — shows a small panel in the page
// so the user never has to leave the tab.
(() => {
  if (window.__tripBucketLoaded) return;
  window.__tripBucketLoaded = true;

  const host = document.createElement("div");
  host.style.cssText = "all:initial;position:fixed;top:16px;right:16px;z-index:2147483647;";
  const shadow = host.attachShadow({ mode: "closed" });
  shadow.innerHTML = `
  <style>
    :host { all: initial; }
    .panel {
      --bg:#f4f7f6; --ink:#12302f; --muted:#52706d; --rule:#cfdcd9; --accent:#0e7c6b; --on-accent:#fff; --hover:#e3eeeb;
      width: 330px; max-width: calc(100vw - 32px); box-sizing: border-box;
      background: var(--bg); color: var(--ink); border: 1px solid var(--rule); border-top: 3px solid var(--accent);
      border-radius: 6px; box-shadow: 0 8px 28px rgba(8,32,30,.25);
      font: 13px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif; padding: 10px;
      animation: in .14s ease-out;
    }
    @keyframes in { from { opacity:0; transform: translateY(-6px);} to { opacity:1; transform:none; } }
    @media (prefers-reduced-motion: reduce) { .panel { animation: none; } }
    @media (prefers-color-scheme: dark) {
      .panel { --bg:#16201f; --ink:#e4efec; --muted:#97b3af; --rule:#2c3f3d; --accent:#4cc2a8; --on-accent:#0b1a18; --hover:#203130; }
    }
    .title { font-weight: 600; margin: 0 0 6px; word-break: break-word; }
    .msg { color: var(--muted); margin: 0 0 6px; }
    .opt { display:block; width:100%; text-align:left; background:transparent; color:inherit; font:inherit;
           border:1px solid var(--rule); border-radius:4px; padding:7px 9px; margin:0 0 6px; cursor:pointer; }
    .opt:hover, .opt:focus-visible { background: var(--hover); border-color: var(--accent); outline: none; }
    .name { font-weight: 600; }
    .kind { color: var(--accent); font-size: 12px; margin-left: 6px; }
    .addr { color: var(--muted); font-size: 12px; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }
    .row { display:flex; gap:8px; justify-content:flex-end; margin-top:2px; }
    .btn { font:inherit; border-radius:4px; padding:5px 10px; cursor:pointer; border:1px solid var(--rule); background:transparent; color:inherit; }
    .btn.primary { background: var(--accent); color: var(--on-accent); border-color: var(--accent); }
    .btn:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
    .ok { color: var(--accent); font-weight: 600; }
  </style>
  <div class="panel" role="dialog" aria-live="polite"></div>`;
  const panel = shadow.querySelector(".panel");
  let dismissTimer = null;

  function open(node) {
    clearTimeout(dismissTimer);
    panel.replaceChildren(...node);
    if (!host.isConnected) document.documentElement.appendChild(host);
  }
  function close() { clearTimeout(dismissTimer); host.remove(); }
  function closeSoon(ms = 2200) { clearTimeout(dismissTimer); dismissTimer = setTimeout(close, ms); }

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function save(place, label) {
    open([el("p", "msg", "Saving…")]);
    chrome.runtime.sendMessage({ type: "SAVE", place }, (res) => {
      if (chrome.runtime.lastError || !res || !res.ok) {
        open([el("p", "msg", "Couldn't save. Try again.")]);
      } else if (res.duplicate) {
        open([el("p", "msg", `“${label}” is already in your trip.`)]);
      } else {
        const p = el("p", "ok", `Saved “${label}” · ${res.count} in trip`);
        open([p]);
      }
      closeSoon();
    });
  }

  function choose(query, results, error) {
    const nodes = [];
    nodes.push(el("p", "title", results.length ? `Which “${query}”?` : `“${query}”`));
    if (!results.length) {
      nodes.push(el("p", "msg", error || "No map match found. Set a trip area in the extension popup (e.g. “Goa, India”) to improve results."));
    }
    for (const r of results) {
      const b = el("button", "opt");
      const top = el("div");
      top.append(el("span", "name", r.name), el("span", "kind", r.kind));
      b.append(top, el("div", "addr", r.address || `${r.lat}, ${r.lon}`));
      b.addEventListener("click", () => save(r, r.name));
      nodes.push(b);
    }
    const row = el("div", "row");
    const nameOnly = el("button", "btn", "Save name only");
    nameOnly.addEventListener("click", () => save({ name: query, address: "", lat: null, lon: null, kind: "Place" }, query));
    const cancel = el("button", "btn", "Cancel");
    cancel.addEventListener("click", close);
    row.append(nameOnly, cancel);
    nodes.push(row);
    open(nodes);
    const first = panel.querySelector(".opt, .btn");
    if (first) first.focus({ preventScroll: true });
  }

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type === "STATUS") open([el("p", "msg", msg.text)]);
    else if (msg.type === "CHOOSE") choose(msg.query, msg.results || [], msg.error);
  });

  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && host.isConnected) close(); }, true);
})();
