# 1-4 Player

20 klassische Brett-, Karten-, Würfel- und Rätselspiele im Browser: allein gegen Bots, lokal am gleichen Gerät oder online mit Raumcode. Ohne Framework und ohne Konto.

**Spielen:** https://23domenik09.github.io/1-4-player/

| Kategorie | Spiele |
|---|---|
| Brett | Schiffe versenken, Ärgere-dich-nicht, Vier gewinnt, Dame, Schach, Mühle, Sternhalma, Leiterspiel, Kästchenspiel, Tic-Tac-Toe (auch Ultimate), Reversi, Domino, Kalaha |
| Karten, Würfel | Mau-Mau, Jass (Schieber), Würfel-Fünfer |
| Rätsel | Paare finden, Galgenmännchen, Farbcode knacken, Wissensquiz |

- **Gegen Bots:** drei Stärken (leicht, mittel, schwer).
- **Lokal:** Menschen und Bots gemischt. Bei verdeckten Karten oder Flotten erscheint «Gerät weitergeben».
- **Online:** Raum erstellen, Link verschicken, freie Plätze mit Bots füllen. Wer die Verbindung verliert, kommt über denselben Link zurück. Nach 45 Sekunden spielt solange ein Bot.
- Lokale Partien werden automatisch gespeichert und lassen sich auf der Startseite fortsetzen.

## Auf dem eigenen PC testen (ohne Installation)

```powershell
powershell -ExecutionPolicy Bypass -File tools\serve.ps1
```

- Seite: http://localhost:8123/public/
- Tests: http://localhost:8123/test/
- Online lässt sich hier mit mehreren Fenstern desselben Browsers ausprobieren. Das Fenster des Gastgebers muss offen bleiben, denn es übernimmt die Aufgabe des Servers.

## Veröffentlichen über GitHub

Bei jeder Änderung auf `main` testet GitHub alles und veröffentlicht danach die Seite (`.github/workflows/seite.yml`). Im Repository muss unter **Settings → Pages** als Quelle **GitHub Actions** gewählt sein.

Ohne Git geht es im Browser: **Add file → Upload files**, Dateien und Ordner hineinziehen, warten, **Commit changes** klicken. Dabei beachten:

- Höchstens 100 Dateien pro Mal, am besten nur die geänderten. Die Ordner müssen gleich heissen wie hier.
- Gleich nach dem Hochladen auf «Commit changes» klicken. Liegen die Dateien lange dort, verwirft GitHub sie.
- Dateien mit einem Punkt am Anfang (`.github`, `.gitignore`) bearbeitet man direkt auf GitHub mit dem Stift.

Ob es geklappt hat, steht unter **Actions**. Bei einem roten Kreuz wurde nichts veröffentlicht, die alte Seite läuft weiter. Schlägt nur der Schritt «seite» fehl, hilft **Actions → Testen und veröffentlichen → Run workflow**.

## Online-Modus einrichten

Für Partien über das Internet braucht es einen kleinen Server, der alle Züge prüft. Er ist für Cloudflare Workers vorbereitet. Solange er fehlt, funktionieren Bots und lokales Spiel ganz normal, und «Online» meldet «noch nicht eingerichtet».

1. Ein Konto bei [Cloudflare](https://dash.cloudflare.com/sign-up) anlegen. Cloudflare braucht dabei keinen Zugriff auf GitHub.
2. Dort unter **My Profile → API Tokens** einen Token mit der Vorlage «Edit Cloudflare Workers» erstellen.
3. Auf GitHub unter **Settings → Secrets and variables → Actions** eintragen:
   - Secret `CLOUDFLARE_API_TOKEN`: der Token
   - Secret `CLOUDFLARE_ACCOUNT_ID`: die Konto-ID aus der Cloudflare-Übersicht
4. Unter **Actions → Run workflow** starten. Danach steht im Schritt «server» die Adresse, z. B. `https://brettspiele-server.<konto>.workers.dev`.
5. Diese Adresse bei GitHub als Variable (nicht Secret) `SERVER_URL` eintragen und den Workflow nochmals starten.
6. Empfohlen: in `wrangler.toml` bei `ORIGINS` die Adresse der Seite eintragen, hier `https://23domenik09.github.io`. Dann nimmt der Server nur Anfragen dieser Seite an.

Den Token nie in eine Datei oder einen Chat schreiben.

## Aufbau

| Ordner | Inhalt |
|---|---|
| `public/core/` | Gemeinsame Teile: Ablauf (`app.js`), Spieltisch (`table.js`), laufende Partie (`session.js`), Online-Raum (`room.js`), Verbindung (`net.js`), Ton, Würfel, Karten, Brett mit Figuren (`board.js`), Suche für Bots (`search.js`) |
| `public/games/<spiel>/` | `meta.json` (Name, Regeln, Einstellungen), `rules.js`, `bot.js`, `view.js`, `style.css` |
| `public/css/theme.css` | Alle Farben, Schriften, Abstände und Rundungen |
| `public/assets.js` | Liste eigener Grafiken |
| `server/` | Online-Server, nutzt dieselben `rules.js`, `bot.js` und `room.js` |
| `test/` | Tests für Regeln, Bots und Online-Raum |
| `tools/` | Kleiner Webserver für Tests auf dem eigenen PC |

Das Aussehen ändern: siehe [DESIGN.md](DESIGN.md).

Online entscheidet immer der Server: Er prüft jeden Zug mit `rules.js`, würfelt und mischt selbst und schickt jedem Spieler nur, was dieser sehen darf.

## Fragen und Wörter ergänzen

- Quizfragen: `public/games/wissensquiz/fragen.json`. Pro Gebiet eine Liste, jede Frage mit `stufe` (1 leicht, 2 mittel, 3 schwer), `frage`, `richtig` und drei Antworten unter `falsch`. Die Reihenfolge wird im Spiel gemischt.
- Wörter: `public/games/galgenmaennchen/woerter.json`. Pro Thema eine Liste mit Wörtern von 3 bis 16 Buchstaben, ohne Leerzeichen und Bindestriche.

Die Tests prüfen, ob beide Dateien vollständig sind und nichts doppelt vorkommt.

## Neues Spiel

Einen Ordner mit den fünf Dateien unter `public/games/` anlegen, am einfachsten als Kopie eines ähnlichen Spiels. `build.mjs` trägt es auf GitHub automatisch in `games/index.json` und `server/games.js` ein. Für den Test auf dem eigenen PC muss der Eintrag von Hand in `games/index.json`.

Zusätzliche Angaben in `meta.json`:

| Feld | Bedeutung |
|---|---|
| `hidden` | Es gibt verdeckte Informationen, lokal braucht es den Sichtschutz |
| `pace` | Pause der Bots in Millisekunden, für Spiele mit langen Bewegungen |
| `teams` | Platz 1 und 3 spielen zusammen gegen 2 und 4 |
| `note` | Hinweis beim Einrichten |
| `data` | JSON-Datei mit Inhalten, die an `rules.js` übergeben wird |

`rules.js` baut auf `makeRules` aus `core/rules-kit.js` auf, `view.js` liefert `mount`, `prompt`, `describe` und `sound`. Beides ist am Anfang von `rules-kit.js` und `table.js` beschrieben.
