// Fetches definitions on behalf of content scripts (avoids page CSP/CORS issues)
// and keeps a small in-memory cache.
const cache = new Map();
const MAX_CACHE = 500;

async function lookup(word) {
  if (cache.has(word)) return cache.get(word);

  let result;
  try {
    const res = await fetch(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`
    );
    if (res.status === 404) {
      result = { ok: false, error: "No definition found." };
    } else if (!res.ok) {
      result = { ok: false, error: `Dictionary unavailable (${res.status}).` };
    } else {
      const data = await res.json();
      result = { ok: true, entry: simplify(data) };
    }
  } catch (e) {
    result = { ok: false, error: "Couldn't reach the dictionary. Check your connection." };
  }

  // Only cache definitive answers, not network errors
  if (result.ok || result.error === "No definition found.") {
    if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value);
    cache.set(word, result);
  }
  return result;
}

// Reduce the API response to: word, phonetic, up to 3 parts of speech with 2 meanings each.
function simplify(entries) {
  const first = entries[0] || {};
  const phonetic =
    first.phonetic ||
    (first.phonetics || []).map((p) => p.text).find(Boolean) ||
    "";

  const meanings = [];
  for (const entry of entries) {
    for (const m of entry.meanings || []) {
      if (meanings.length >= 3) break;
      if (meanings.some((x) => x.partOfSpeech === m.partOfSpeech)) continue;
      meanings.push({
        partOfSpeech: m.partOfSpeech,
        definitions: (m.definitions || []).slice(0, 2).map((d) => ({
          definition: d.definition,
          example: d.example || ""
        }))
      });
    }
  }
  return { word: first.word, phonetic, meanings };
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg && msg.type === "LOOKUP" && typeof msg.word === "string") {
    lookup(msg.word.toLowerCase()).then(sendResponse);
    return true; // keep the channel open for the async response
  }
});
