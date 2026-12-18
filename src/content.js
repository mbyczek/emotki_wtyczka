// Własne emotki w Gmailu i Google Chat:
//  - wpisz :nazwa:  -> zamienia się na emotkę
//  - ikonka w pasku narzędzi czatu -> panel z emotkami
(() => {
  let emotes = {};
  const load = () =>
    chrome.runtime.sendMessage({ type: "getEmotes" }, (r) => {
      if (chrome.runtime.lastError) return;
      if (r && r.emotes) {
        emotes = r.emotes;
        if (panel) renderGrid();
      }
    });
  load();
  setInterval(load, 10 * 60 * 1000);

  const EDITOR_SEL = 'div[role="textbox"][contenteditable="true"]';
  const isChat = (el) =>
    location.hostname === "chat.google.com" || !!el.closest("c-wiz[data-group-id], [data-is-room]");

  // ---- wstawianie emotki ----
  const EXT = { "image/png": "png", "image/gif": "gif", "image/jpeg": "jpg", "image/webp": "webp" };

  // Czat: emotka jest dołączana jako załącznik-obrazek (Czat nie obsługuje obrazków w treści).
  function attachToChat(name, editor) {
    chrome.runtime.sendMessage({ type: "getImage", url: emotes[name] }, (r) => {
      if (chrome.runtime.lastError || !r) return;
      const bin = atob(r.b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const type = r.type.split(";")[0].trim();
      const file = new File([bytes], `${name}.${EXT[type] || "png"}`, { type });
      const dt = new DataTransfer();
      dt.items.add(file);

      // 1) ukryty <input type=file> przycisku „Prześlij plik"
      let input = null;
      for (let el = editor; el && el !== document.body && !input; el = el.parentElement) {
        input = el.querySelector('input[type="file"]');
      }
      if (input) {
        input.files = dt.files;
        input.dispatchEvent(new Event("change", { bubbles: true }));
        return;
      }
      // 2) awaryjnie: symulowane wklejenie pliku
      editor.focus();
      editor.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
    });
  }

  function insertEmote(name, editor) {
    const url = emotes[name];
    if (!url) return;
    editor.focus();
    if (isChat(editor)) {
      attachToChat(name, editor);
    } else {
      document.execCommand(
        "insertHTML",
        false,
        `<img src="${url}" alt=":${name}:" title=":${name}:" height="24" style="height:24px;vertical-align:middle">&nbsp;`
      );
    }
  }

  // ---- :nazwa: ----
  const RE = /:([a-zA-Z0-9_+-]{1,64}):$/;
  document.addEventListener(
    "input",
    (e) => {
      const t = e.target;
      if (!(t instanceof HTMLElement) || !t.isContentEditable) return;
      if (!t.closest('div[role="textbox"]')) return;
      if (e.inputType && !e.inputType.startsWith("insert")) return;
      const sel = getSelection();
      if (!sel || !sel.rangeCount || !sel.isCollapsed) return;
      const node = sel.anchorNode;
      if (!node || node.nodeType !== Node.TEXT_NODE) return;
      const end = sel.anchorOffset;
      const m = RE.exec(node.data.slice(0, end));
      if (!m) return;
      const name = m[1].toLowerCase();
      if (!emotes[name]) return;
      const range = document.createRange();
      range.setStart(node, end - m[0].length);
      range.setEnd(node, end);
      sel.removeAllRanges();
      sel.addRange(range);
      const editor = t.closest('div[role="textbox"]');
      if (isChat(editor)) document.execCommand("delete"); // usuń wpisane :nazwa:
      insertEmote(name, editor);
    },
    true
  );

  // ---- panel ----
  let panel = null, grid = null, search = null, currentEditor = null, anchorBtn = null;

  const style = document.createElement("style");
  style.textContent = `
    .emotki-btn{width:32px;height:32px;border:0;border-radius:50%;background:transparent;color:rgb(68,71,70);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;padding:0;margin:0 2px}
    .emotki-btn:hover{background:rgba(68,71,70,.08)}
    .emotki-panel{position:fixed;z-index:2147483646;width:320px;max-height:320px;background:#fff;color:#1f1f1f;border-radius:12px;box-shadow:0 4px 16px rgba(0,0,0,.28);display:flex;flex-direction:column;font:14px Roboto,Arial,sans-serif}
    .emotki-panel input{margin:8px;padding:8px 12px;border:1px solid #c4c7c5;border-radius:20px;font:inherit;outline:none}
    .emotki-grid{overflow:auto;padding:4px 8px 8px;display:grid;grid-template-columns:repeat(auto-fill,40px);gap:4px}
    .emotki-grid button{width:40px;height:40px;border:0;border-radius:8px;background:transparent;cursor:pointer;padding:4px}
    .emotki-grid button:hover{background:#e8eaed}
    .emotki-grid img{width:100%;height:100%;object-fit:contain}
    .emotki-empty{grid-column:1/-1;color:#5f6368;padding:12px;text-align:center}`;
  document.documentElement.appendChild(style);

  function renderGrid() {
    const q = search.value.trim().toLowerCase();
    grid.textContent = "";
    const names = Object.keys(emotes).filter((n) => n.includes(q)).sort();
    if (!names.length) {
      const d = document.createElement("div");
      d.className = "emotki-empty";
      d.textContent = Object.keys(emotes).length ? "Brak wyników" : "Brak emotek";
      grid.appendChild(d);
      return;
    }
    for (const n of names) {
      const b = document.createElement("button");
      b.type = "button";
      b.title = ":" + n + ":";
      const img = document.createElement("img");
      img.src = emotes[n];
      img.alt = n;
      img.loading = "lazy";
      b.appendChild(img);
      b.addEventListener("mousedown", (e) => e.preventDefault());
      b.addEventListener("click", () => {
        if (currentEditor) insertEmote(n, currentEditor);
        closePanel();
      });
      grid.appendChild(b);
    }
  }

  function closePanel() {
    if (!panel) return;
    panel.remove();
    panel = null;
    document.removeEventListener("mousedown", onDocDown, true);
    document.removeEventListener("keydown", onKey, true);
  }
  const onDocDown = (e) => {
    if (panel && !panel.contains(e.target) && !(anchorBtn && anchorBtn.contains(e.target))) closePanel();
  };
  const onKey = (e) => {
    if (e.key === "Escape") closePanel();
  };

  function openPanel(btn, editor) {
    if (panel) return closePanel();
    currentEditor = editor;
    anchorBtn = btn;
    panel = document.createElement("div");
    panel.className = "emotki-panel";
    search = document.createElement("input");
    search.placeholder = "Szukaj emotek…";
    search.addEventListener("input", renderGrid);
    grid = document.createElement("div");
    grid.className = "emotki-grid";
    panel.append(search, grid);
    document.body.appendChild(panel);
    renderGrid();
    const r = btn.getBoundingClientRect();
    const h = panel.offsetHeight;
    panel.style.left = Math.max(8, Math.min(innerWidth - 328, r.right - 320)) + "px";
    panel.style.top = (r.top - h - 8 > 8 ? r.top - h - 8 : r.bottom + 8) + "px";
    document.addEventListener("mousedown", onDocDown, true);
    document.addEventListener("keydown", onKey, true);
    search.focus();
    load();
  }

  // ---- ikonka w pasku narzędzi czatu ----
  const ICON =
    '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><circle cx="12" cy="12" r="8.6" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="9" cy="10" r="1.2" fill="currentColor"/><circle cx="15" cy="10" r="1.2" fill="currentColor"/><path d="M8.3 14.2c.9 1.4 2.2 2.1 3.7 2.1s2.8-.7 3.7-2.1" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path d="M19.5 2.5v4M17.5 4.5h4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';

  function findEditor(from) {
    for (let el = from; el && el !== document.body; el = el.parentElement) {
      const e = el.querySelector(EDITOR_SEL);
      if (e) return e;
    }
    return null;
  }

  function inject() {
    for (const host of document.querySelectorAll("[data-gif-picker-button-id]")) {
      if (host.querySelector(".emotki-btn")) continue;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "emotki-btn";
      btn.title = btn.ariaLabel = "Własne emotki";
      btn.innerHTML = ICON;
      btn.addEventListener("mousedown", (e) => e.preventDefault()); // nie zabieraj fokusu edytorowi
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const ed = findEditor(host);
        if (ed) openPanel(btn, ed);
      });
      host.appendChild(btn);
    }
  }

  let t = 0;
  new MutationObserver(() => {
    if (t) return;
    t = setTimeout(() => ((t = 0), inject()), 300);
  }).observe(document.documentElement, { childList: true, subtree: true });
  inject();
})();
