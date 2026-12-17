const MENU_ID = "save-to-trip";
const NOMINATIM = "https://nominatim.openstreetmap.org";

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: MENU_ID,
    title: "Save “%s” to trip bucket",
    contexts: ["selection"]
  });
});

// ---------- Right-click handler ----------
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== MENU_ID || !tab || !tab.id) return;
  const query = (info.selectionText || "").replace(/\s+/g, " ").trim().slice(0, 200);
  if (!query) return;

  // Inject the on-page panel into the current tab only (no always-on content script).
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["content.js"] });
  } catch (e) {
    flashBadge("!", "#b3261e"); // e.g. browser PDF viewer or internal pages
    return;
  }

  const send = (msg) => chrome.tabs.sendMessage(tab.id, msg).catch(() => {});
  send({ type: "STATUS", text: `Finding “${query}”…` });

  try {
    const results = await geocode(query);
    send({ type: "CHOOSE", query, results });
  } catch (e) {
    send({ type: "CHOOSE", query, results: [], error: "Couldn't reach the map service. You can still save the name." });
  }
});

// ---------- Geocoding (OpenStreetMap Nominatim) ----------
async function geocode(query) {
  const { area = "" } = await chrome.storage.local.get({ area: "" });
  const hint = area.trim();

  const coords = parseCoords(query);
  if (coords) return reverse(coords.lat, coords.lon);

  let results = await search(hint ? `${query}, ${hint}` : query);
  if (!results.length && hint) results = await search(query); // hint may have been too narrow
  return results;
}

function parseCoords(text) {
  const m = text.match(/^\s*(-?\d{1,2}(?:\.\d+)?)\s*°?\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)\s*°?\s*$/);
  if (!m) return null;
  const lat = parseFloat(m[1]), lon = parseFloat(m[2]);
  return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : null;
}

async function nominatim(path, params) {
  const url = new URL(NOMINATIM + path);
  for (const [k, v] of Object.entries({ format: "jsonv2", addressdetails: 1, "accept-language": navigator.language || "en", ...params }))
    url.searchParams.set(k, v);
  const res = await fetch(url);
  if (!res.ok) throw new Error("HTTP " + res.status);
  return res.json();
}

async function search(q) {
  const data = await nominatim("/search", { q, limit: 6 });
  const seen = new Set();
  return data
    .filter((r) => !seen.has(r.place_id) && seen.add(r.place_id))
    .slice(0, 5)
    .map((r) => toPlace(r, q.split(",")[0]));
}

async function reverse(lat, lon) {
  const r = await nominatim("/reverse", { lat, lon, zoom: 18 });
  if (!r || r.error) return [{ name: `${lat}, ${lon}`, address: "", lat, lon, kind: "Place" }];
  const place = toPlace(r, `${lat}, ${lon}`);
  place.lat = lat; place.lon = lon; // keep the exact point the user highlighted
  return [place];
}

function toPlace(r, fallbackName) {
  const addr = r.display_name || "";
  return {
    name: (r.name || fallbackName || addr.split(",")[0] || "Unnamed place").trim(),
    address: addr,
    lat: Number(r.lat),
    lon: Number(r.lon),
    kind: kindOf(r)
  };
}

function kindOf(r) {
  const t = String(r.type || "");
  if (/restaurant|cafe|fast_food|bar|pub|food_court|biergarten|bakery|ice_cream/.test(t)) return "Eat & drink";
  if (/hotel|hostel|guest_house|motel|apartment|resort|chalet|camp_site|homestay/.test(t)) return "Stay";
  if (/viewpoint|peak|attraction|beach|waterfall|museum|park|castle|temple|place_of_worship|monument|cliff|lake/.test(t)) return "See & do";
  return "Place";
}

// ---------- Saving ----------
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (sender.id !== chrome.runtime.id || !msg || msg.type !== "SAVE") return;
  savePlace(msg.place, sender.tab).then(sendResponse).catch(() => sendResponse({ ok: false }));
  return true;
});

async function savePlace(p, tab) {
  const lat = Number.isFinite(p.lat) ? p.lat : null;
  const lon = Number.isFinite(p.lon) ? p.lon : null;
  const item = {
    id: crypto.randomUUID(),
    name: String(p.name || "").slice(0, 200),
    address: String(p.address || "").slice(0, 500),
    kind: String(p.kind || "Place").slice(0, 30),
    lat: lat !== null && lon !== null ? lat : null,
    lon: lat !== null && lon !== null ? lon : null,
    sourceUrl: tab && /^https?:/.test(tab.url || "") ? tab.url : "",
    sourceTitle: tab && tab.title ? tab.title.slice(0, 200) : "",
    savedAt: Date.now()
  };
  if (!item.name) return { ok: false };

  const { trip = [] } = await chrome.storage.local.get("trip");
  const dup = trip.find((t) => t.name === item.name && t.lat === item.lat && t.lon === item.lon);
  if (dup) return { ok: true, duplicate: true, count: trip.length };

  trip.unshift(item);
  await chrome.storage.local.set({ trip });
  updateBadge(trip.length);
  return { ok: true, count: trip.length };
}

function updateBadge(n) {
  chrome.action.setBadgeBackgroundColor({ color: "#0e7c6b" });
  chrome.action.setBadgeText({ text: n ? String(n) : "" });
}

function flashBadge(text, color) {
  chrome.action.setBadgeBackgroundColor({ color });
  chrome.action.setBadgeText({ text });
  setTimeout(async () => {
    const { trip = [] } = await chrome.storage.local.get("trip");
    updateBadge(trip.length);
  }, 2500);
}

chrome.runtime.onStartup.addListener(async () => {
  const { trip = [] } = await chrome.storage.local.get("trip");
  updateBadge(trip.length);
});
chrome.storage.onChanged.addListener((c) => { if (c.trip) updateBadge((c.trip.newValue || []).length); });
