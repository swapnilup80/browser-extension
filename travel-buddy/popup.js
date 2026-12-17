const $ = (id) => document.getElementById(id);
let trip = [];

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

const mapsUrl = (p) =>
  "https://www.google.com/maps/search/?api=1&query=" +
  encodeURIComponent(p.lat != null ? `${p.lat},${p.lon}` : p.name);

const coordText = (p) => (p.lat != null ? `${p.lat.toFixed(5)}, ${p.lon.toFixed(5)}` : "");

function render() {
  $("count").textContent = trip.length ? `${trip.length} saved` : "";
  ["csv", "gpx", "clear"].forEach((id) => ($(id).disabled = !trip.length));
  const list = $("list");
  list.replaceChildren();

  if (!trip.length) {
    list.append(el("div", "empty",
      "Nothing saved yet. Highlight a restaurant, hotel or viewpoint name on any page, right-click, and choose “Save to trip bucket”."));
    return;
  }

  for (const p of trip) {
    const item = el("div", "item");
    const top = el("div", "top");
    top.append(el("span", "name", p.name), el("span", "kind", p.kind));
    item.append(top);
    if (p.address) item.append(el("div", "addr", p.address));
    item.append(el("div", "coords", p.lat != null ? coordText(p) : "No coordinates saved"));

    const acts = el("div", "acts");
    const map = el("a", "", "Open map");
    map.href = mapsUrl(p); map.target = "_blank"; map.rel = "noopener noreferrer";
    acts.append(map);

    if (p.sourceUrl) {
      const src = el("a", "", "Source");
      src.href = p.sourceUrl; src.target = "_blank"; src.rel = "noopener noreferrer";
      src.title = p.sourceTitle || p.sourceUrl;
      acts.append(src);
    }

    const copy = el("button", "link", "Copy");
    copy.addEventListener("click", async () => {
      await navigator.clipboard.writeText(p.lat != null ? coordText(p) : p.name);
      copy.textContent = "Copied";
      setTimeout(() => (copy.textContent = "Copy"), 1200);
    });
    const del = el("button", "link danger", "Remove");
    del.addEventListener("click", async () => {
      trip = trip.filter((t) => t.id !== p.id);
      await chrome.storage.local.set({ trip });
      render();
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
  a.href = url; a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const csvCell = (v) => {
  let s = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // avoid spreadsheet formula injection
  return `"${s.replace(/"/g, '""')}"`;
};

$("csv").addEventListener("click", () => {
  const rows = [["Name", "Type", "Address", "Latitude", "Longitude", "Source", "Saved"]];
  for (const p of trip)
    rows.push([p.name, p.kind, p.address, p.lat ?? "", p.lon ?? "", p.sourceUrl, new Date(p.savedAt).toISOString()]);
  const body = rows.map((r, i) => r.map((c, j) => (i && (j === 3 || j === 4) ? c : csvCell(c))).join(",")).join("\r\n");
  download("trip-bucket.csv", "text/csv;charset=utf-8", "\ufeff" + body);
});

const xml = (s) => String(s ?? "").replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" }[c]));

$("gpx").addEventListener("click", () => {
  const pts = trip.filter((p) => p.lat != null).map((p) =>
    `  <wpt lat="${p.lat}" lon="${p.lon}">\n    <name>${xml(p.name)}</name>\n    <desc>${xml(p.address)}</desc>\n    <type>${xml(p.kind)}</type>\n` +
    (p.sourceUrl ? `    <link href="${xml(p.sourceUrl)}"/>\n` : "") + `  </wpt>`).join("\n");
  download("trip-bucket.gpx", "application/gpx+xml",
    `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Trip Bucket" xmlns="http://www.topografix.com/GPX/1/1">\n${pts}\n</gpx>\n`);
});

// Two-step clear
let armed = false;
$("clear").addEventListener("click", async () => {
  if (!armed) {
    armed = true; $("clear").textContent = "Click again to confirm";
    setTimeout(() => { armed = false; $("clear").textContent = "Clear all"; }, 3000);
    return;
  }
  trip = []; armed = false;
  await chrome.storage.local.set({ trip });
  $("clear").textContent = "Clear all";
  render();
});

// ---------- Trip area ----------
$("area").addEventListener("input", (e) => chrome.storage.local.set({ area: e.target.value }));

chrome.storage.local.get({ trip: [], area: "" }, (s) => {
  trip = s.trip; $("area").value = s.area; render();
});
