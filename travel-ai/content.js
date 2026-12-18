// Injected on demand after a right-click. Shows the AI result in a small panel
// on the current page so the user never has to switch tabs.
(() => {
  if (window.__tripBucketAiLoaded) return;
  window.__tripBucketAiLoaded = true;

  const host = document.createElement("div");
  host.style.cssText = "all:initial;position:fixed;top:16px;right:16px;z-index:2147483647;";
  const shadow = host.attachShadow({ mode: "closed" });
  shadow.innerHTML = `
  <style>
    :host { all: initial; }
    .panel {
      --bg:#f4f7f6; --ink:#12302f; --muted:#52706d; --rule:#cfdcd9; --accent:#0e7c6b; --on-accent:#fff; --warn:#8a5a00; --err:#b3261e;
      width: 340px; max-width: calc(100vw - 32px); box-sizing: border-box;
      background: var(--bg); color: var(--ink); border: 1px solid var(--rule); border-top: 3px solid var(--accent);
      border-radius: 6px; box-shadow: 0 8px 28px rgba(8,32,30,.25);
      font: 13px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif; padding: 12px;
      animation: in .14s ease-out;
    }
    @keyframes in { from { opacity:0; transform: translateY(-6px);} to { opacity:1; transform:none; } }
    @media (prefers-reduced-motion: reduce) { .panel { animation: none; } }
    @media (prefers-color-scheme: dark) {
      .panel { --bg:#16201f; --ink:#e4efec; --muted:#97b3af; --rule:#2c3f3d; --accent:#4cc2a8; --on-accent:#0b1a18; --warn:#e6b450; --err:#f2867e; }
    }
    .head { display:flex; justify-content:space-between; gap:8px; align-items:baseline; }
    .name { font-weight: 600; font-size: 14px; word-break: break-word; }
    .kind { color: var(--accent); font-size: 12px; white-space: nowrap; }
    .addr { color: var(--ink); margin-top: 4px; }
    .coords { font-variant-numeric: tabular-nums; margin-top: 2px; }
    .sum { color: var(--muted); margin-top: 6px; }
    .chips { display:flex; flex-wrap:wrap; gap:6px; margin-top:8px; }
    .chip { font-size: 11px; border:1px solid var(--rule); border-radius: 10px; padding: 1px 8px; color: var(--muted); }
    .chip.good { color: var(--accent); border-color: var(--accent); }
    .chip.warn { color: var(--warn); border-color: var(--warn); }
    .note { color: var(--muted); font-size: 11px; margin-top: 6px; }
    .msg { color: var(--muted); margin: 0; }
    .err { color: var(--err); margin: 0 0 8px; }
    .row { display:flex; gap:8px; justify-content:flex-end; margin-top:10px; }
    .btn { font:inherit; border-radius:4px; padding:5px 12px; cursor:pointer; border:1px solid var(--rule); background:transparent; color:inherit; }
    .btn.primary { background: var(--accent); color: var(--on-accent); border-color: var(--accent); font-weight: 600; }
    .btn:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
    .ok { color: var(--accent); font-weight: 600; margin: 0; }
  </style>
  <div class="panel" role="dialog"></div>`;
  const panel = shadow.querySelector(".panel");
  let timer = null;

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    if (cls === "msg" || cls === "ok" || cls === "err") n.setAttribute("role", "status"); // announce final states, not every streamed token
    return n;
  };
  const open = (nodes) => { clearTimeout(timer); panel.replaceChildren(...nodes); if (!host.isConnected) document.documentElement.appendChild(host); };
  const close = () => { clearTimeout(timer); host.remove(); };
  const closeSoon = (ms = 2200) => { clearTimeout(timer); timer = setTimeout(close, ms); };

  function save(place) {
    open([el("p", "msg", "Saving…")]);
    chrome.runtime.sendMessage({ type: "SAVE", place }, (res) => {
      if (chrome.runtime.lastError || !res || !res.ok) open([el("p", "err", "Couldn't save. Try again.")]);
      else if (res.duplicate) open([el("p", "msg", `“${place.name}” is already in your trip.`)]);
      else open([el("p", "ok", `Saved “${place.name}” · ${res.count} in trip`)]);
      closeSoon();
    });
  }

  const buttons = (items) => {
    const row = el("div", "row");
    for (const [label, primary, fn] of items) {
      const b = el("button", "btn" + (primary ? " primary" : ""), label);
      b.addEventListener("click", fn);
      row.append(b);
    }
    return row;
  };

  function showResult(query, p) {
    const nodes = [];
    const notes = (p.notes || []).join(" ");
    if (!p.usable) {
      nodes.push(el("p", "err", `Couldn't find “${query}”.`));
      nodes.push(el("div", "note", (notes ? notes + " " : "") + "Try setting a Trip area in the extension popup (e.g. “Goa, India”), or select a slightly longer name."));
      nodes.push(buttons([
        ["Save name only", false, () => save({ name: query, kind: "Place" })],
        ["Close", true, close]
      ]));
      open(nodes);
      return;
    }
    const head = el("div", "head");
    head.append(el("span", "name", p.name), el("span", "kind", p.kind));
    nodes.push(head);

    const addr = p.address || [p.city, p.country].filter(Boolean).join(", ");
    nodes.push(el("div", "addr", addr || "Address not found"));
    nodes.push(el("div", "coords", p.lat != null ? `${p.lat.toFixed(5)}, ${p.lon.toFixed(5)}` : "Coordinates not available"));
    if (p.summary) nodes.push(el("div", "sum", p.summary));

    const chips = el("div", "chips");
    chips.append(el("span", "chip " + (p.confidence === "high" ? "good" : p.confidence === "low" ? "warn" : ""), `${p.confidence} confidence`));
    if (p.coordSource === "OpenStreetMap") chips.append(el("span", "chip good", "Coordinates: OpenStreetMap"));
    if (p.coordSource === "AI") chips.append(el("span", "chip warn", "Coordinates: AI estimate"));
    if (p.grounded) chips.append(el("span", "chip good", "Checked with Google Search"));
    nodes.push(chips);
    if (p.coordSource === "AI") nodes.push(el("div", "note", "The map service had no match, so these coordinates come from the AI. Double-check them."));
    if (notes) nodes.push(el("div", "note", notes));

    nodes.push(buttons([["Discard", false, close], ["Save to trip", true, () => save(p)]]));
    open(nodes);
    const primary = panel.querySelector(".btn.primary");
    if (primary) primary.focus({ preventScroll: true });
  }

  // ---------- Live card: fields fill in while Gemini's reply streams ----------
  const KIND = { restaurant: "Eat & drink", hotel: "Stay", viewpoint: "See & do", other: "Place" };
  let live = null;

  function cancel() { chrome.runtime.sendMessage({ type: "CANCEL" }); close(); }

  function ensureLive(query) {
    if (live && live.root.isConnected) return live;
    const root = el("div");
    const head = el("div", "head");
    const name = el("span", "name", query), kind = el("span", "kind");
    head.append(name, kind);
    const addr = el("div", "addr"), sum = el("div", "sum"), note = el("div", "note");
    note.setAttribute("role", "status");
    const row = buttons([["Cancel", false, cancel]]);
    root.append(head, addr, sum, note, row);
    open([root]);
    live = { root, name, kind, addr, sum, note, query };
    return live;
  }

  function showPartial(query, f, noteText) {
    const L = ensureLive(query);
    L.name.textContent = f.name || query;
    L.kind.textContent = f.category ? KIND[f.category] || "" : "";
    L.addr.textContent = f.address || [f.city, f.country].filter(Boolean).join(", ");
    L.sum.textContent = (f.summary || "") + (f._typing === "summary" ? " ▍" : "");
    L.note.textContent = noteText || "";
  }

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type === "STATUS") open([el("p", "msg", msg.text)]);
    else if (msg.type === "PARTIAL") showPartial(msg.query, msg.fields || {}, msg.note);
    else if (msg.type === "RESULT") showResult(msg.query, msg.place);
    else if (msg.type === "ERROR") {
      const nodes = [el("p", "err", msg.text)];
      const items = [];
      if (msg.canSaveName) items.push(["Save name only", false, () => save({ name: msg.query, kind: "Place" })]);
      items.push(["Close", true, close]);
      nodes.push(buttons(items));
      open(nodes);
    }
  });

  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && host.isConnected) close(); }, true);
})();
