const $ = (id) => document.getElementById(id);
let trip = [];

const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const mapsUrl = (p) => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(p.lat != null ? `${p.lat},${p.lon}` : p.name);
const coordText = (p) => (p.lat != null ? `${p.lat.toFixed(5)}, ${p.lon.toFixed(5)}` : "");

function render() {
  $("count").textContent = trip.length ? `${trip.length} saved` : "";
  ["csv", "gpx", "json", "clear"].forEach((id) => ($(id).disabled = !trip.length));
  const list = $("list");
  list.replaceChildren();
  if (!trip.length) {
    list.append(el("div", "empty", "Nothing saved yet. Highlight a restaurant, hotel or viewpoint name on any page, right-click, and choose “Look up with Gemini & save to trip”."));
    return;
  }
  for (const p of trip) {
    const item = el("div", "item");
    const top = el("div", "top");
    top.append(el("span", "name", p.name), el("span", "kind", p.kind));
    item.append(top);
    const addr = p.address || [p.city, p.country].filter(Boolean).join(", ");
    if (addr) item.append(el("div", "addr", addr));
    item.append(el("div", "coords", p.lat != null ? coordText(p) : "No coordinates saved"));
    if (p.summary) item.append(el("div", "sum", p.summary));

    const acts = el("div", "acts");
    const map = el("a", "", "Open map");
    map.href = mapsUrl(p); map.target = "_blank"; map.rel = "noopener noreferrer";
    acts.append(map);
    if (p.sourceUrl) {
      const src = el("a", "", "Source");
      src.href = p.sourceUrl; src.target = "_blank"; src.rel = "noopener noreferrer"; src.title = p.sourceTitle || p.sourceUrl;
      acts.append(src);
    }
    const copy = el("button", "link", "Copy");
    copy.addEventListener("click", async () => {
      await navigator.clipboard.writeText(p.lat != null ? coordText(p) : p.name);
      copy.textContent = "Copied"; setTimeout(() => (copy.textContent = "Copy"), 1200);
    });
    const del = el("button", "link danger", "Remove");
    del.addEventListener("click", async () => {
      trip = trip.filter((t) => t.id !== p.id);
      await chrome.storage.local.set({ trip }); render();
    });
    acts.append(copy, del);
    item.append(acts);
    list.append(item);
  }
}

// ---------- Export ----------
function download(name, mime, content) {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const a = document.createElement("a");
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const csvCell = (v) => { let s = String(v ?? ""); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
$("csv").addEventListener("click", () => {
  const head = ["Name", "Type", "Address", "City", "Country", "Latitude", "Longitude", "Summary", "Confidence", "Source", "Saved"];
  const rows = trip.map((p) => [p.name, p.kind, p.address, p.city, p.country, p.lat ?? "", p.lon ?? "", p.summary, p.confidence, p.sourceUrl, new Date(p.savedAt).toISOString()]);
  const body = [head, ...rows].map((r, i) => r.map((c, j) => (i && (j === 5 || j === 6) ? c : csvCell(c))).join(",")).join("\r\n");
  download("trip-bucket.csv", "text/csv;charset=utf-8", "\ufeff" + body);
});
const xml = (s) => String(s ?? "").replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" }[c]));
$("gpx").addEventListener("click", () => {
  const pts = trip.filter((p) => p.lat != null).map((p) =>
    `  <wpt lat="${p.lat}" lon="${p.lon}">\n    <name>${xml(p.name)}</name>\n    <desc>${xml([p.summary, p.address].filter(Boolean).join(" — "))}</desc>\n    <type>${xml(p.kind)}</type>\n` +
    (p.sourceUrl ? `    <link href="${xml(p.sourceUrl)}"/>\n` : "") + `  </wpt>`).join("\n");
  download("trip-bucket.gpx", "application/gpx+xml", `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Trip Bucket AI" xmlns="http://www.topografix.com/GPX/1/1">\n${pts}\n</gpx>\n`);
});
$("json").addEventListener("click", () => download("trip-bucket.json", "application/json", JSON.stringify(trip, null, 2)));

let armed = false;
$("clear").addEventListener("click", async () => {
  if (!armed) {
    armed = true; $("clear").textContent = "Click again to confirm";
    setTimeout(() => { armed = false; $("clear").textContent = "Clear all"; }, 3000);
    return;
  }
  trip = []; armed = false; $("clear").textContent = "Clear all";
  await chrome.storage.local.set({ trip }); render();
});

// ---------- Settings ----------
function showKey(key) {
  $("keyForm").hidden = !!key;
  $("keyDone").hidden = !key;
  $("keyTail").textContent = key ? `(…${key.slice(-4)})` : "";
}
$("saveKey").addEventListener("click", async () => {
  const key = $("key").value.trim();
  if (key.length < 20) { $("key").focus(); return; }
  await chrome.storage.local.set({ geminiKey: key });
  $("key").value = ""; showKey(key);
});
$("changeKey").addEventListener("click", async () => {
  await chrome.storage.local.remove("geminiKey");
  showKey(""); $("key").focus();
});
$("area").addEventListener("input", (e) => chrome.storage.local.set({ area: e.target.value }));
$("grounding").addEventListener("change", (e) => chrome.storage.local.set({ grounding: e.target.checked }));

chrome.storage.local.get({ trip: [], area: "", geminiKey: "", grounding: true }, (s) => {
  trip = s.trip; $("area").value = s.area; $("grounding").checked = s.grounding;
  showKey(s.geminiKey); render();
});
