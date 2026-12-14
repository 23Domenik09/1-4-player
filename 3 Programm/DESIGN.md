# Neues Design für 1-4 Player

Diese Anleitung ist für die Überarbeitung mit ChatGPT (oder einem anderen Werkzeug) gedacht. Fertige Prompts für den Stil und jedes einzelne Bild stehen in [DESIGN-PROMPTS.md](DESIGN-PROMPTS.md). Das Aussehen ist vom Spielablauf getrennt: Für ein neues Design muss keine Spielregel angefasst werden.

## In drei Schritten

1. **Farben, Schriften, Abstände:** nur `public/css/theme.css` ändern. Das wirkt sofort auf alle 20 Spiele.
2. **Bilder:** Dateien nach `public/img/` legen und in `public/assets.js` eintragen.
3. **Aufbau und Details:** bei Bedarf `public/css/layout.css` (Seite, Knöpfe, Karten, Dialoge) und `public/games/<spiel>/style.css` (ein einzelnes Spiel).

## Was geändert werden darf

| Datei | Ändern? | Inhalt |
|---|---|---|
| `public/css/theme.css` | ja, zuerst | alle Farben, Schriften, Abstände, Rundungen, Schatten, Tempo |
| `public/assets.js` | ja | Liste der eigenen Bilder |
| `public/img/` | ja | Bilddateien (`svg/` Figuren, Steine, Würfel; `karten/` Spielkarten) |
| `public/css/layout.css` | ja | Aufbau der Seite und gemeinsame Bausteine |
| `public/games/*/style.css` | ja | Aussehen eines einzelnen Spiels |
| `public/config.js` | nur `name` | Name der Seite |
| `public/games/*/meta.json` | nur `symbol`, `short` | Zeichen und Kurztext auf der Kachel |
| `public/games/*/tutorial.json` | nur die Texte unter `t` | Schritte des Tutorials |
| `rules.js`, `bot.js`, `view.js`, `core/`, `server/`, `test/` | **nein** | Spielablauf, Bots, Online, Tests |

## Feste Regeln

Damit nach dem Redesign alles weiter funktioniert:

- Klassennamen, `id`s und `data-…`-Attribute nicht umbenennen. Der Programmcode sucht danach.
- Farben nur in `theme.css` festlegen und überall mit `var(--name)` verwenden. Keine Inline-Styles.
- Variablen nicht löschen oder umbenennen, nur ihren Wert ändern. Neue dürfen dazukommen.
- `[hidden] { display: none !important; }` in `layout.css` muss bleiben.
- `--x`, `--y`, `--from`, `--cols` und `--player` setzt der Programmcode bzw. die Klasse `.p0` bis `.p3`. In den Spiel-Stilen stehen lassen.
- Bedienelemente mindestens 44 px hoch lassen (Finger auf dem Handy).
- Text und Hintergrund brauchen genug Kontrast (mindestens 4.5 : 1).
- Spieler nie nur an der Farbe unterscheidbar machen. Die Ringe und Punkte auf den Steinen helfen bei Farbenblindheit.
- `prefers-reduced-motion` am Ende von `layout.css` behalten.

## Variablen in `theme.css`

| Gruppe | Variablen |
|---|---|
| Schrift | `--font-body`, `--font-title`, `--text-s`, `--text-m`, `--text-l`, `--text-xl` |
| Flächen und Text | `--bg`, `--bg-image`, `--bg-text`, `--bg-text-muted` (Schrift direkt auf dem Hintergrund), `--surface`, `--surface-2`, `--border`, `--text`, `--text-muted`, `--accent`, `--accent-text`, `--ok`, `--bad`, `--overlay` |
| Abstände, Form | `--space-1` bis `--space-6`, `--radius-s`, `--radius-m`, `--radius-pill`, `--shadow`, `--focus` |
| Spieler | `--player1-color` bis `--player4-color`, `--player-edge`, `--player-text` (Schrift auf der Spielerfarbe) |
| Alle Bretter | `--board-bg`, `--board-line`, `--board-field`, `--board-mark`, `--highlight`, `--win` |
| Dame, Schach | `--square-light`, `--square-dark`, `--piece-light`, `--piece-dark` |
| Leiterspiel, Kalaha, Domino | `--ladder`, `--snake`, `--seed`, `--tile-bg`, `--tile-pip` |
| Schiffe versenken | `--sea`, `--ship`, `--hit`, `--miss` |
| Würfel und Karten | `--die-bg`, `--die-pip`, `--card-w`, `--card-bg`, `--card-edge`, `--card-back`, `--card-back-2`, `--card-red`, `--card-black`, `--card-table`, `--suit-…` |
| Farbcode knacken | `--code-1` bis `--code-8` |
| Bewegung | `--speed-fast`, `--speed-move`, `--speed` |

Gut zu wissen:

- `--accent` ist der Hintergrund der Hauptknöpfe, `--accent-text` die Schrift darauf. Weisse Schrift braucht also ein dunkles `--accent`. `--accent-text` steht auch auf `--ok` und `--bad`.
- Innerhalb von `.p0` bis `.p3` ist `--player` die Farbe des jeweiligen Spielers.
- Für ein dunkles Design zusätzlich `color-scheme: dark` setzen, damit Auswahlfelder und Bildlaufleisten mitziehen.
- `--bg-image` ist ein Hintergrundbild für die ganze Seite. Bildpfade in `theme.css` gelten ab dem Ordner `css`, also `url(../img/hintergrund.webp)`.
- Eine Webschrift als Datei nach `public/fonts/` legen und oben in `theme.css` mit `@font-face` einbinden. So werden keine Daten an fremde Server geschickt.

## Eigene Bilder

Alle Bilder sind in `public/assets.js` eingetragen. Ein Bild austauschen: neue Datei mit demselben Namen nach `public/img/` legen, fertig. Ganze Reihen trägt dort eine Zeile `row(…)` ein; der Dateiname ist der Schlüssel mit Bindestrichen (`schach.weiss.dame` → `schach-weiss-dame.svg`). Ein einzelnes Bild mit anderem Namen:

```js
ASSETS['figur.1'] = 'img/meine-figur.webp'; // Pfad ab dem Ordner public
```

Fehlt ein Eintrag, zeichnet die Seite die einfache Form. Ist ein Eintrag da, aber die Datei fehlt, meldet das der Test.

| Schlüssel | Anzahl | Format | Verwendung |
|---|---|---|---|
| `spiel.<id>` | 20 | quer, z. B. 600 × 280, wird zugeschnitten | Kachel auf der Startseite |
| `figur.1` … `figur.4` | 4 | quadratisch, durchsichtig | Ärgere-dich-nicht, Leiterspiel |
| `stein.1` … `stein.4` | 4 | quadratisch, rund, durchsichtig | Vier gewinnt, Dame, Mühle, Sternhalma, Reversi |
| `schach.weiss.<figur>`, `schach.schwarz.<figur>` | 12 | quadratisch, durchsichtig | `koenig`, `dame`, `turm`, `laeufer`, `springer`, `bauer` |
| `wuerfel.1` … `wuerfel.6` | 6 | quadratisch | alle Würfelspiele |
| `karte.<farbe>.<wert>` | 52 + 36 | Verhältnis 5 : 7, z. B. 250 × 350 | Mau-Mau: `herz`, `karo`, `pik`, `kreuz` mit `2` … `10`, `b`, `d`, `k`, `a`. Jass: `rosen`, `schellen`, `schilten`, `eicheln` mit `6` … `10`, `u`, `o`, `k`, `a` |
| `karte.rueckseite` | 1 | 5 : 7 | Kartenrücken |
| `paare.<motiv>` | 24 | quadratisch | Paare finden, die Namen stehen oben in `games/paare-finden/view.js` |
| `paare.rueckseite` | 1 | quadratisch | Rückseite bei Paare finden |
| `farbe.1` … `farbe.8` | 8 | quadratisch, rund | Farbcode knacken |

Die `<id>` der Spiele sind die Ordnernamen unter `public/games/`: `schiffe-versenken`, `aergere-dich-nicht`, `vier-gewinnt`, `dame`, `schach`, `muehle`, `sternhalma`, `leiterspiel`, `wuerfel-fuenfer`, `mau-mau`, `jass`, `paare-finden`, `kaestchenspiel`, `tic-tac-toe`, `reversi`, `galgenmaennchen`, `domino`, `farbcode`, `kalaha`, `wissensquiz`.

Am besten eignen sich SVG oder WebP, möglichst unter 100 KB pro Bild. Nur eigene oder frei nutzbare Grafiken verwenden und keine Logos oder Figuren bekannter Spielemarken nachahmen.

## Wichtige Klassen

| Bereich | Klassen |
|---|---|
| Knöpfe, Felder | `.btn` (`.primary`, `.big`, `.icon`), `.input`, `.select`, `.choice`, `.toggle`, `.tag` |
| Flächen | `.app`, `.panel`, `.narrow`, `.bar`, `.row` |
| Startseite | `.home-tools`, `.join`, `.more`, `.games`, `.game-tile`, `.game-art` |
| Einrichten, Warteraum | `.coach-offer` (Tutorial starten), `.seats`, `.seat`, `.room-code` |
| Tutorial | `.coach` (`.waiting` = wartet auf einen Zug), `.coach-text`, `.coach-count` |
| Spieltisch | `.table`, `.players`, `.player` (`.active` = ist dran), `.prompt`, `.board`, `.score`, `.log`, `.emojis`, `.bubble`, `.cover` (Gerät weitergeben) |
| Bretter mit Figuren | `.field-board`, `.square`, `.piece`, `.stone`, `.spot` (`.from` = wählbar, `.sel` = gewählt, `.to` = Ziel), `.last` (letzter Zug) |
| Würfel, Karten | `.die`, `.card` (`.back`, `.sel`), `.suit`, `.hand` |
| Meldungen | `.dialog`, `.ranking`, `.toast`, `.netbar` |

Die eigenen Klassen eines Spiels stehen in dessen `style.css`. Die Dateien sind kurz.

## Vorlage für ChatGPT

Diese Dateien mitschicken: `DESIGN.md`, `public/css/theme.css`, `public/css/layout.css`, `public/assets.js` und ein bis zwei Bildschirmfotos. Für ein einzelnes Spiel zusätzlich dessen `style.css`.

> Überarbeite das Aussehen meiner Brettspiele-Seite. Stil: **[hier beschreiben, z. B. gemütlicher Holztisch, warme Farben, runde Formen]**.
> Halte dich an die festen Regeln in DESIGN.md. Ändere zuerst nur die Werte in theme.css und gib mir die ganze Datei zurück. Benenne keine Klassen und keine Variablen um. Schreibe keine Farben direkt in layout.css. Achte auf gut lesbaren Text und auf Handys ab 320 px Breite.

Danach für die Bilder:

> Erstelle passend zu diesem Stil die Kachelbilder für die Startseite, quer 600 × 280, ohne Text und ohne Markenlogos. Nenne die Dateien nach den Schlüsseln in DESIGN.md und gib mir den fertigen Inhalt von assets.js.

## Nach dem Redesign prüfen

1. Seite lokal starten (siehe `README.md`) und die Startseite, das Einrichten und den Warteraum anschauen.
2. Diese sieben Spiele decken fast alle Bausteine ab: Schach, Ärgere-dich-nicht, Mau-Mau, Jass, Würfel-Fünfer, Schiffe versenken, Wissensquiz.
3. Das Fenster auf Handybreite verkleinern (375 px). Nichts darf seitlich über den Rand ragen.
4. Mit F12 die Konsole öffnen: Es dürfen keine roten Meldungen stehen. Ein Fehler 404 bedeutet meistens einen falschen Bildpfad in `assets.js`.
5. http://localhost:8123/test/ öffnen. Unten muss «ALLES OK» stehen.
