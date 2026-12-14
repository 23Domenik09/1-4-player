# 1-4 Player

20 klassische Brett-, Karten-, Würfel- und Rätselspiele im Browser: gegen Bots, lokal am gleichen Gerät oder online mit Raumcode.

## Auf dem eigenen PC testen (ohne Installation)

```powershell
powershell -ExecutionPolicy Bypass -File tools\serve.ps1
```

- Seite: http://localhost:8123/public/
- Tests: http://localhost:8123/test/
- Online lässt sich hier mit mehreren Fenstern desselben Browsers ausprobieren. Das Fenster des Gastgebers muss offen bleiben.

## Veröffentlichen über GitHub

Bei jedem Push auf `main` testet GitHub alles und veröffentlicht die Seite (`.github/workflows/seite.yml`).

1. Im Repository unter **Settings → Pages** als Quelle **GitHub Actions** wählen.
2. Für das Online-Spiel zusätzlich ein Cloudflare-Konto anlegen und unter **Settings → Secrets and variables → Actions** eintragen:
   - Secret `CLOUDFLARE_API_TOKEN` (Vorlage „Edit Cloudflare Workers“) und Secret `CLOUDFLARE_ACCOUNT_ID`
   - Variable `SERVER_URL`: Adresse des Servers, z. B. `https://brettspiele-server.<konto>.workers.dev`
3. Empfohlen: in `wrangler.toml` bei `ORIGINS` die Adresse der Seite eintragen.

Ohne Schritt 2 funktionieren Bots und lokales Spiel, der Online-Modus meldet „noch nicht eingerichtet“.

## Aufbau

| Ordner | Inhalt |
|---|---|
| `public/core/` | Gemeinsame Teile: Ablauf, Spieltisch, Online-Raum (`room.js`), Ton, Würfel, Brett mit Figuren (`board.js`), Suche für Bots (`search.js`) |
| `public/games/<spiel>/` | `meta.json` (Name, Regeln, Einstellungen), `rules.js`, `bot.js`, `view.js`, `style.css` |
| `public/css/theme.css` | Alle Farben, Schriften, Abstände und Rundungen |
| `public/assets.js` | Eigene Grafiken für Kacheln, Figuren und Würfel |
| `server/` | Cloudflare-Server, nutzt dieselben `rules.js` und `bot.js` |
| `test/` | Tests für Regeln, Bots und Online-Raum |

In `meta.json` verlängert `pace` (Millisekunden) die Pause der Bots bei Spielen mit langen Bewegungen, `teams` kennzeichnet Spiele mit festen Partnern, `note` ist ein Hinweis beim Einrichten und `data` nennt eine JSON-Datei mit Inhalten, die beim Laden an `rules.js` übergeben wird.

## Fragen und Wörter ergänzen

- Quizfragen: `public/games/wissensquiz/fragen.json`. Pro Gebiet eine Liste, jede Frage mit `stufe` (1 leicht, 2 mittel, 3 schwer), `frage`, `richtig` und drei Antworten unter `falsch`. Die Reihenfolge wird im Spiel gemischt.
- Wörter: `public/games/galgenmaennchen/woerter.json`. Pro Thema eine Liste mit Wörtern von 3 bis 16 Buchstaben, ohne Leerzeichen und Bindestriche.

Die Tests prüfen, ob beide Dateien vollständig sind und nichts doppelt vorkommt.

## Neues Spiel

Für ein neues Spiel einen Ordner mit diesen fünf Dateien unter `public/games/` anlegen. `build.mjs` trägt es auf GitHub automatisch in `games/index.json` und `server/games.js` ein.
