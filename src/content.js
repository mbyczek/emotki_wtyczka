// Gmail: zamienia :nazwa: na obrazek z repozytorium w oknie pisania wiadomości.
(() => {
  let emotes = {};
  const load = () =>
    chrome.runtime.sendMessage({ type: "getEmotes" }, (r) => {
      if (chrome.runtime.lastError) return;
      if (r && r.emotes) emotes = r.emotes;
    });
  load();
  setInterval(load, 10 * 60 * 1000);

  const RE = /:([a-zA-Z0-9_+-]{1,64}):$/;

  document.addEventListener(
    "input",
    (e) => {
      const t = e.target;
      if (!(t instanceof HTMLElement) || !t.isContentEditable) return;
      if (!t.closest('div[role="textbox"]')) return; // tylko pole pisania wiadomości
      if (e.inputType && !e.inputType.startsWith("insert")) return;

      const sel = getSelection();
      if (!sel || !sel.rangeCount || !sel.isCollapsed) return;
      const node = sel.anchorNode;
      if (!node || node.nodeType !== Node.TEXT_NODE) return;

      const end = sel.anchorOffset;
      const m = RE.exec(node.data.slice(0, end));
      if (!m) return;
      const url = emotes[m[1].toLowerCase()];
      if (!url) return;

      const range = document.createRange();
      range.setStart(node, end - m[0].length);
      range.setEnd(node, end);
      sel.removeAllRanges();
      sel.addRange(range);
      const name = m[1].toLowerCase();
      document.execCommand(
        "insertHTML",
        false,
        `<img src="${url}" alt=":${name}:" title=":${name}:" height="24" style="height:24px;vertical-align:middle">&nbsp;`
      );
    },
    true
  );
})();
