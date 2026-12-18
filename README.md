# Emotki do Gmaila

Wpisz `:nazwa:` w oknie pisania wiadomości w Gmailu, a zamieni się w obrazek `emotes/nazwa.png` z tego repozytorium.
Odbiorca widzi obrazek (ładowany z `raw.githubusercontent.com`), więc **repo musi być publiczne**.

## Dodawanie emotek
Wrzuć plik `nazwa.png|gif|jpg|webp` do katalogu `emotes/` (nazwa: litery a-z, cyfry, `_`, `-`, `+`) i zrób `git push` na `main`.
Wtyczki odświeżają listę co ~10 minut. Bez przebudowy wtyczki.

**Użycie:** `:nazwa:` = emotka (wysokość tekstu), `:!nazwa:` = naklejka (te same obrazki, 128 px wysokości). W panelu są zakładki „Emotki" i „Naklejki".

**Rozmiar emotek: 64×64 px** (kwadrat, najlepiej PNG z przezroczystym tłem lub GIF). Większe obrazki działają, ale wolniej się ładują – jako emotki i tak są wyświetlane w wysokości tekstu. Naklejki to ten sam plik powiększony do 128 px, więc dla ostrej naklejki wgraj plik większy (np. 128×128). Lista odświeża się też ręcznie przyciskiem ⟳ w panelu emotek.

## Firefox (z automatycznymi aktualizacjami)
1. Konto na https://addons.mozilla.org, klucze API: https://addons.mozilla.org/developers/addon/api/key/
2. `npm i -g web-ext`, potem:
   `export WEB_EXT_API_KEY=... WEB_EXT_API_SECRET=...`
3. `./release.sh` – podpisuje (kanał unlisted), tworzy `releases/emotki-X.Y.Z.xpi`, uzupełnia `updates.json`.
4. `git add -A && git commit && git push` – podpisany .xpi leży w `releases/`, więc osobny GitHub Release nie jest potrzebny.
5. Zainstaluj .xpi w Firefoksie (przeciągnij na okno). Kolejne wersje Firefox sam pobierze z `updates.json`.
Nowa wersja = podbij `version` w `firefox/manifest.json` (i `chrome/manifest.json`).

## Chrome (bez aktualizacji)
`./build.sh`, potem `chrome://extensions` → Tryb dewelopera → „Załaduj rozpakowane” → `dist/chrome`.
Nowe emotki pojawią się same (pobierane z GitHuba); zmiany w kodzie wymagają ręcznego przeładowania.
