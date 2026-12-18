// Firefox: chrome.* nie zwraca obietnic, browser.* tak; Chrome MV3: chrome.* zwraca obietnice.
const api = globalThis.browser ?? globalThis.chrome;
// Pobiera listę emotek z repozytorium GitHub (katalog emotes/) i trzyma ją w cache.
const OWNER = "mbyczek";
const REPO = "emotki_wtyczka";
const BRANCH = "main";
const API_URL = `https://api.github.com/repos/${OWNER}/${REPO}/contents/emotes?ref=${BRANCH}`;
const RAW_BASE = `https://raw.githubusercontent.com/${OWNER}/${REPO}/${BRANCH}/emotes/`;
const TTL_MS = 10 * 60 * 1000;
const EXT_RE = /^([a-z0-9_+-]{1,64})\.(png|gif|jpe?g|webp)$/i;

async function fetchEmotes() {
  const res = await fetch(API_URL, { headers: { Accept: "application/vnd.github+json" } });
  if (!res.ok) throw new Error("GitHub API " + res.status);
  const files = await res.json();
  const emotes = {};
  for (const f of files) {
    if (f.type !== "file") continue;
    const m = EXT_RE.exec(f.name);
    if (m) emotes[m[1].toLowerCase()] = RAW_BASE + encodeURIComponent(f.name);
  }
  return emotes;
}

async function getEmotes(force) {
  const cached = (await api.storage.local.get("cache")).cache;
  if (!force && cached && Date.now() - cached.ts < TTL_MS) return cached.emotes;
  try {
    const emotes = await fetchEmotes();
    await api.storage.local.set({ cache: { ts: Date.now(), emotes } });
    return emotes;
  } catch (e) {
    console.warn("[emotki]", e);
    return cached ? cached.emotes : {}; // przy błędzie/limicie API użyj starego cache
  }
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg && msg.type === "getEmotes") {
    getEmotes(!!msg.force)
      .then((emotes) => sendResponse({ emotes }))
      .catch(() => sendResponse({ emotes: {} }));
    return true; // odpowiedź asynchroniczna
  }
});
