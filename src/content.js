// Własne emotki w Gmailu i Google Chat:
//  - wpisz :nazwa:  -> zamienia się na emotkę
//  - ikonka w pasku narzędzi czatu -> panel z emotkami
(() => {
  let emotes = {};
  const load = (force, done) =>
    chrome.runtime.sendMessage({ type: "getEmotes", force: !!force }, (r) => {
      if (done) done();
      if (chrome.runtime.lastError) return;
      if (r && r.emotes) {
        emotes = r.emotes;
        if (panel) renderGrid();
        if (typeof rescanAll === "function") rescanAll();
      }
    });
  load();
  setInterval(() => load(), 10 * 60 * 1000);

  const EDITOR_SEL = 'div[role="textbox"][contenteditable="true"]';
  const isChat = (el) =>
    location.hostname === "chat.google.com" || !!el.closest("c-wiz[data-group-id], [data-is-room]");

  // ---- wstawianie emotki ----
  // sticker=true: znacznik :!nazwa: (duża naklejka), inaczej :nazwa: (emotka w wysokości tekstu)
  function insertEmote(name, editor, sticker) {
    const url = emotes[name];
    if (!url) return;
    editor.focus();
    const tag = sticker ? `:!${name}:` : `:${name}:`;
    if (isChat(editor)) {
      // Czat: wysyłamy zwykły tekst – obrazek pokazuje się po stronie klienta (renderNode).
      document.execCommand("insertText", false, tag + " ");
    } else if (sticker) {
      document.execCommand(
        "insertHTML",
        false,
        `<img src="${url}" alt="${tag}" title="${tag}" height="128" style="height:128px">&nbsp;`
      );
    } else {
      document.execCommand(
        "insertHTML",
        false,
        `<img src="${url}" alt="${tag}" title="${tag}" height="24" style="height:24px;vertical-align:middle">&nbsp;`
      );
    }
  }

  // ---- :nazwa: ----
  const RE = /:(!?)([a-zA-Z0-9_+-]{1,64}):$/;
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
      const sticker = m[1] === "!";
      const name = m[2].toLowerCase();
      if (!emotes[name]) return;
      if (isChat(t)) return;
      const range = document.createRange();
      range.setStart(node, end - m[0].length);
      range.setEnd(node, end);
      sel.removeAllRanges();
      sel.addRange(range);
      const editor = t.closest('div[role="textbox"]');
      if (isChat(editor)) return; // w czacie zostaje tekst :nazwa:, obrazek rysuje renderChat
      insertEmote(name, editor, sticker);
    },
    true
  );

  // ---- panel ----
  let mode = "emote"; // "emote" | "sticker"
  let panel = null, tabs = null, grid = null, search = null, currentEditor = null, anchorBtn = null;

  const style = document.createElement("style");
  style.textContent = `
    .emotki-btn{width:32px;height:32px;border:0;border-radius:50%;background:transparent;color:rgb(68,71,70);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;padding:0;margin:0 2px}
    .emotki-btn:hover{background:rgba(68,71,70,.08)}
    .emotki-panel{position:fixed;z-index:2147483646;width:320px;max-height:320px;background:#fff;color:#1f1f1f;border-radius:12px;box-shadow:0 4px 16px rgba(0,0,0,.28);display:flex;flex-direction:column;font:14px Roboto,Arial,sans-serif}
    .emotki-top{display:flex;align-items:center;margin:8px 8px 0}
    .emotki-top input{flex:1;min-width:0;margin:0 !important}
    .emotki-refresh{flex:none;width:36px;height:36px;margin-left:4px;border:0;border-radius:50%;background:transparent;color:#444746;cursor:pointer;display:flex;align-items:center;justify-content:center}
    .emotki-refresh:hover{background:#e8eaed}
    .emotki-refresh.spin svg{animation:emotki-spin .8s linear infinite}
    @keyframes emotki-spin{to{transform:rotate(360deg)}}
    .emotki-panel input{margin:8px;padding:8px 12px;border:1px solid #c4c7c5;border-radius:20px;font:inherit;outline:none}
    .emotki-grid{overflow:auto;padding:4px 8px 8px;display:grid;grid-template-columns:repeat(auto-fill,40px);gap:4px}
    .emotki-tabs{display:flex;margin:8px 8px 0;border-bottom:1px solid #e0e0e0}
    .emotki-tabs button{flex:1;border:0;background:transparent;padding:8px;font:inherit;color:#5f6368;cursor:pointer;border-bottom:2px solid transparent}
    .emotki-tabs button.active{color:#0b57d0;border-bottom-color:#0b57d0}
    .emotki-grid.stickers{grid-template-columns:repeat(auto-fill,88px)}
    .emotki-grid.stickers button{width:88px;height:88px}
    .emotki-grid button{width:40px;height:40px;border:0;border-radius:8px;background:transparent;cursor:pointer;padding:4px}
    .emotki-grid button:hover{background:#e8eaed}
    .emotki-grid img{width:100%;height:100%;object-fit:contain}
    .emotki-empty{grid-column:1/-1;color:#5f6368;padding:12px;text-align:center}`;
  document.documentElement.appendChild(style);

  function renderGrid() {
    const q = search.value.trim().toLowerCase();
    grid.textContent = "";
    grid.className = "emotki-grid" + (mode === "sticker" ? " stickers" : "");
    for (const t of tabs.children) t.classList.toggle("active", t.dataset.mode === mode);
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
      b.title = mode === "sticker" ? ":!" + n + ":" : ":" + n + ":";
      const img = document.createElement("img");
      img.src = emotes[n];
      img.alt = n;
      img.loading = "lazy";
      b.appendChild(img);
      b.addEventListener("mousedown", (e) => e.preventDefault());
      b.addEventListener("click", () => {
        if (currentEditor) insertEmote(n, currentEditor, mode === "sticker");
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
    const top = document.createElement("div");
    top.className = "emotki-top";
    const rb = document.createElement("button");
    rb.type = "button";
    rb.className = "emotki-refresh";
    rb.title = "Odśwież emotki";
    rb.innerHTML =
      '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M17.65 6.35A7.96 7.96 0 0 0 12 4a8 8 0 1 0 7.75 10h-2.08A6 6 0 1 1 12 6c1.66 0 3.14.69 4.22 1.78L13 11h7V4z"/></svg>';
    rb.addEventListener("mousedown", (e) => e.preventDefault());
    rb.addEventListener("click", () => {
      rb.classList.add("spin");
      load(true, () => rb.classList.remove("spin"));
    });
    top.append(search, rb);
    tabs = document.createElement("div");
    tabs.className = "emotki-tabs";
    for (const [m, label] of [["emote", "Emotki"], ["sticker", "Naklejki"]]) {
      const tb = document.createElement("button");
      tb.type = "button";
      tb.dataset.mode = m;
      tb.textContent = label;
      tb.addEventListener("mousedown", (e) => e.preventDefault());
      tb.addEventListener("click", () => {
        mode = m;
        renderGrid();
      });
      tabs.appendChild(tb);
    }
    panel.append(tabs, top, grid);
    document.body.appendChild(panel);
    renderGrid();
    const r = btn.getBoundingClientRect();
    const h = panel.offsetHeight;
    panel.style.left = Math.max(8, Math.min(innerWidth - 328, r.right - 320)) + "px";
    panel.style.top = (r.top - h - 8 > 8 ? r.top - h - 8 : r.bottom + 8) + "px";
    document.addEventListener("mousedown", onDocDown, true);
    document.addEventListener("keydown", onKey, true);
    search.focus();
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


  // ---- Czat: :nazwa: w wiadomościach -> obrazek (tylko po stronie klienta) ----
  const TOKEN = /:(!?)([a-zA-Z0-9_+-]{1,64}):/g;
  style.textContent += `
    .emotki-inline{height:1.35em;width:auto;vertical-align:-0.3em;display:inline-block;margin:0 1px}
    .emotki-sticker{height:128px;max-width:100%;width:auto;vertical-align:bottom;display:inline-block;margin:2px}`;
  const onChatHost = location.hostname === "chat.google.com";
  const inScope = (el) =>
    !el.closest('[contenteditable="true"], script, style, textarea, input, .emotki-panel, [data-emotki]') &&
    (onChatHost || !!el.closest("c-wiz[data-group-id], [data-is-room]"));

  function renderNode(root) {
    if (!Object.keys(emotes).length) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.data.includes(":") && inScope(n.parentElement || root) ? 1 : 2),
    });
    const nodes = [];
    for (let n = walker.nextNode(); n; n = walker.nextNode()) nodes.push(n);
    for (const n of nodes) {
      const text = n.data;
      let last = 0, found = false;
      const frag = document.createDocumentFragment();
      for (const m of text.matchAll(TOKEN)) {
        const name = m[2].toLowerCase();
        if (!emotes[name]) continue;
        found = true;
        if (m.index > last) frag.append(text.slice(last, m.index));
        const img = document.createElement("img");
        img.className = m[1] ? "emotki-sticker" : "emotki-inline";
        img.src = emotes[name];
        img.alt = m[0];
        img.title = m[0];
        img.draggable = false;
        frag.append(img);
        last = m.index + m[0].length;
      }
      if (!found) continue;
      if (last < text.length) frag.append(text.slice(last));
      const wrap = document.createElement("span");
      wrap.setAttribute("data-emotki", "");
      wrap.append(frag);
      n.replaceWith(wrap);
    }
  }

  let rt = 0;
  const pending = new Set();
  const flush = () => {
    rt = 0;
    for (const el of pending) if (el.isConnected) renderNode(el);
    pending.clear();
  };
  new MutationObserver((muts) => {
    for (const m of muts) {
      if (m.type === "characterData") {
        if (m.target.parentElement) pending.add(m.target.parentElement);
      } else for (const a of m.addedNodes) pending.add(a.nodeType === 1 ? a : a.parentElement);
    }
    pending.delete(null);
    if (!rt) rt = setTimeout(flush, 200);
  }).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  const rescanAll = () => renderNode(document.body);
  setTimeout(rescanAll, 1500);

  let t = 0;
  new MutationObserver(() => {
    if (t) return;
    t = setTimeout(() => ((t = 0), inject()), 300);
  }).observe(document.documentElement, { childList: true, subtree: true });
  inject();
})();
