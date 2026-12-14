# Design-Liste mit fertigen Prompts

Alles zum Kopieren in ChatGPT, der Reihe nach. Die Technik dahinter steht in [DESIGN.md](DESIGN.md).

## Übersicht

| Nr. | Was | Bilder | Wichtig? |
|---|---|---|---|
| 1 | Stil festlegen | – | **zuerst** |
| 2 | Farben und Schriften (`theme.css`) | – | **bringt am meisten** |
| 3 | Kachelbilder der Startseite | 20 | **ja** |
| 4 | Hintergrund, Kartenrückseiten, Symbol der Seite | 4 | ja |
| 5 | Spielfiguren, Spielsteine, Würfel, Farbstifte | 22 | schön |
| 6 | Schachfiguren | 12 | schön |
| 7 | Bilder für «Paare finden» | 24 | schön |
| 8 | Spielkarten | 88 | freiwillig, die gezeichneten Karten sind gut lesbar |
| 9 | Feinschliff pro Spiel (`style.css`) | – | am Schluss |

Mit den Nummern 1 bis 4 sieht die Seite schon ganz anders aus. Fehlt ein Bild, zeichnet die Seite die einfache Form. Du kannst also Stück für Stück umstellen.

**So geht es:**

1. Einen neuen Chat öffnen und mit Prompt 1 beginnen. Für alle Bilder **im selben Chat bleiben**, sonst ändert sich der Stil.
2. Jedes fertige Bild unter dem angegebenen Dateinamen in `public/img/` speichern. Der Name ist immer der Schlüssel mit Bindestrichen: `spiel.schach` wird `spiel-schach.webp`. SVG-Dateien kommen in die Unterordner (siehe ganz unten).
3. Bilder auf die angegebene Grösse verkleinern und als WebP speichern, möglichst unter 100 KB. ChatGPT liefert sonst sehr grosse PNG-Dateien.
4. Eintragen ist nicht nötig, solange Name und Ordner gleich bleiben (siehe ganz unten).

## 1. Stil festlegen

Einen der drei Stile in den Prompt einsetzen oder einen eigenen schreiben.

| Stil | Beschreibung zum Einsetzen |
|---|---|
| **A: Spieltisch** (Empfehlung) | gemütlicher Spieleabend, warmes Holz, grüner Filz, weiches Lampenlicht, sanfte Schatten, leicht abgerundete Formen, handwerklich und hochwertig |
| **B: Papier** | flache Formen wie aus farbigem Papier geschnitten, wenige kräftige Farben, feine Schatten zwischen den Schichten, heller cremefarbener Grund, freundlich und klar |
| **C: Nacht** | dunkles Blau als Grund, leuchtende Spielfarben, feine Lichtkanten, ruhig und modern, kein Neon-Durcheinander |

```text
Du hilfst mir beim Aussehen meiner Webseite «1-4 Player» mit 20 klassischen Brett-, Karten-, Würfel- und Rätselspielen.

Der Stil ist: [STIL HIER EINSETZEN]

Für alle Bilder in diesem Chat gilt:
- immer derselbe Stil, dieselbe Beleuchtung von links oben, dieselbe Farbpalette
- die vier Spielerfarben sind Rot #c8443a, Blau #2f6fbf, Grün #2f8a57 und Gold #d39a1e
- keine Schrift, keine Buchstaben, keine Zahlen, ausser ich verlange es
- keine Logos, keine bekannten Spielemarken und keine geschützten Figuren nachahmen
- keine Menschen und keine Hände
- gut erkennbar, auch wenn das Bild nur so gross wie ein Daumen ist

Fasse den Stil zuerst in fünf Stichworten zusammen und nenne mir eine Palette mit acht Farben als Hex-Werte. Erstelle noch kein Bild.
```

## 2. Farben und Schriften

Diese Dateien anhängen: `DESIGN.md`, `public/css/theme.css` und ein Bildschirmfoto der Startseite.

```text
Passe meine Datei theme.css an unseren Stil an.
- Ändere nur die Werte. Benenne keine Variable um und lösche keine.
- Halte dich an «Feste Regeln» und «Gut zu wissen» in DESIGN.md.
- Text und Hintergrund brauchen mindestens 4.5 : 1 Kontrast. Auf --accent, --ok und --bad steht die Schrift --accent-text.
- Die vier Spielerfarben und die acht Farben --code-1 bis --code-8 müssen klar unterscheidbar bleiben.
- Verwende nur Schriften, die auf Windows, Mac, iPhone und Android schon vorhanden sind.
- Bei einem dunklen Stil zusätzlich color-scheme: dark setzen.
Gib mir die ganze Datei zurück und schreibe darunter in drei Sätzen, was sich geändert hat.
```

Danach `layout.css` anhängen:

```text
Verfeinere jetzt layout.css passend zu theme.css: Kacheln der Startseite, Knöpfe, Flächen, Spielerleiste, Tutorial-Feld (.coach) und Dialoge.
- Klassennamen, Aufbau und [hidden] nicht ändern, keine Farben direkt hineinschreiben, nur Variablen verwenden.
- Knöpfe bleiben mindestens 44 px hoch. Bei 320 px Breite darf nichts über den Rand ragen.
- prefers-reduced-motion am Ende behalten.
Gib mir die ganze Datei zurück.
```

## 3. Kachelbilder der Startseite (20)

Dateien: `spiel-<id>.webp`, 600 × 280 Pixel. Zuerst diesen Satz schicken, danach jeden Prompt einzeln:

```text
Jetzt kommen 20 Kachelbilder im Querformat. Das Motiv liegt in der Mitte, oben und unten bleibt je ein Fünftel ruhiger Hintergrund, weil dort zugeschnitten wird. Pro Bild nur ein klares Motiv, leicht schräg von oben gesehen. Ich nenne dir jetzt eins nach dem anderen.
```

**Schiffe versenken** – `spiel-schiffe-versenken.webp`

```text
Kachelbild: ein kleines Spielzeug-Kriegsschiff aus Holz auf einem blauen Meer mit feinem Quadratraster. Daneben steckt ein roter Stift in einem Feld und ein weisser in einem anderen.
```

**Ärgere-dich-nicht** – `spiel-aergere-dich-nicht.webp`

```text
Kachelbild: vier schlichte Kegelfiguren in Rot, Blau, Grün und Gold auf einem Laufweg aus runden Feldern, davor ein Würfel mit sechs Augen. Eigener Entwurf, kein bekanntes Spielbrett nachbilden.
```

**Vier gewinnt** – `spiel-vier-gewinnt.webp`

```text
Kachelbild: Ausschnitt eines stehenden Gitters mit runden Löchern. Rote und blaue runde Scheiben liegen darin, vier rote bilden eine schräge Reihe. Eine Scheibe fällt gerade von oben hinein.
```

**Dame** – `spiel-dame.webp`

```text
Kachelbild: flache runde Spielsteine in Rot und Blau auf einem karierten Brett. Vorne liegen zwei rote Steine übereinander als Dame.
```

**Schach** – `spiel-schach.webp`

```text
Kachelbild: ein weisser Springer und ein schwarzer König stehen sich auf einem karierten Brett gegenüber, im Hintergrund unscharf einige Bauern.
```

**Mühle** – `spiel-muehle.webp`

```text
Kachelbild: Ausschnitt eines Mühlebretts mit drei ineinanderliegenden Quadraten aus Linien. Drei rote runde Steine bilden eine Reihe, daneben liegen zwei blaue.
```

**Sternhalma** – `spiel-sternhalma.webp`

```text
Kachelbild: ein sechszackiges Sternbrett aus Holz mit kleinen Mulden, darin glänzende Kugeln in Rot, Blau, Grün und Gold in ihren Ecken.
```

**Leiterspiel** – `spiel-leiterspiel.webp`

```text
Kachelbild: ein Spielfeld aus Quadraten ohne Zahlen. Eine Holzleiter führt schräg nach oben, eine freundliche grüne Schlange schlängelt sich nach unten. Eine rote Kegelfigur steht am Fuss der Leiter.
```

**Würfel-Fünfer** – `spiel-wuerfel-fuenfer.webp`

```text
Kachelbild: fünf weisse Würfel rollen aus einem Lederbecher auf den Tisch. Drei davon zeigen fünf Augen.
```

**Mau-Mau** – `spiel-mau-mau.webp`

```text
Kachelbild: ein Fächer aus fünf Spielkarten. Zu sehen sind nur grosse Farbsymbole: Herz, Pik, Karo und Kreuz, keine Buchstaben und Zahlen. Daneben ein verdeckter Kartenstapel.
```

**Jass** – `spiel-jass.webp`

```text
Kachelbild: vier Spielkarten liegen als Stich übereinander auf einem Teppich. Ihre Symbole sind eine rote Rose, eine goldene Schelle, ein blaugelbes Wappenschild und eine Eichel. Daneben eine kleine Schiefertafel mit Kreidestrichen.
```

**Paare finden** – `spiel-paare-finden.webp`

```text
Kachelbild: sechs quadratische Kärtchen auf dem Tisch. Vier liegen verdeckt mit einem schlichten Muster, zwei sind aufgedeckt und zeigen denselben roten Apfel.
```

**Kästchenspiel** – `spiel-kaestchenspiel.webp`

```text
Kachelbild: ein Raster aus Punkten auf kariertem Papier, einige sind mit farbigen Linien verbunden. Zwei geschlossene Kästchen sind rot ausgemalt, eines blau. Daneben liegt ein Farbstift.
```

**Tic-Tac-Toe** – `spiel-tic-tac-toe.webp`

```text
Kachelbild: ein Feld aus drei mal drei Quadraten. Rote Kreuze und blaue Kreise liegen als dicke Holzteile darauf, drei Kreuze bilden eine schräge Reihe.
```

**Reversi** – `spiel-reversi.webp`

```text
Kachelbild: runde Steine mit einer roten und einer blauen Seite auf einem Rasterbrett. Ein Stein wird gerade umgedreht und steht hochkant.
```

**Galgenmännchen** – `spiel-galgenmaennchen.webp`

```text
Kachelbild: eine Schiefertafel mit einer Reihe leerer Striche für ein gesuchtes Wort. Darüber hängt ein fröhliches Strichmännchen mit den Händen an einer Turnstange, harmlos und kindlich mit Kreide gezeichnet.
```

**Domino** – `spiel-domino.webp`

```text
Kachelbild: eine geschwungene Kette aus cremefarbenen Dominosteinen mit dunklen Punkten. Die Punktzahlen der sich berührenden Hälften sind gleich, vorne liegt ein einzelner Stein bereit.
```

**Farbcode knacken** – `spiel-farbcode.webp`

```text
Kachelbild: eine Holzleiste mit vier runden Farbstiften in Rot, Gelb, Blau und Grün, daneben kleine schwarze und weisse Stifte als Hinweise. Dahinter ein offenes Vorhängeschloss. Eigener Entwurf, kein bekanntes Spiel nachbilden.
```

**Kalaha** – `spiel-kalaha.webp`

```text
Kachelbild: ein längliches Holzbrett mit zwei Reihen runder Mulden und je einer grossen Mulde an den Enden, gefüllt mit glänzenden Glaskugeln und Samen.
```

**Wissensquiz** – `spiel-wissensquiz.webp`

```text
Kachelbild: ein grosser roter Buzzer auf einem Tisch, dahinter eine leuchtende Glühbirne, ein kleiner Globus und ein Bücherstapel.
```

## 4. Hintergrund, Rückseiten, Symbol

**Hintergrund der Seite** – `hintergrund.webp`, 1920 × 1200. In `theme.css` eintragen: `--bg-image: url(../img/hintergrund.webp);`

```text
Erstelle ein sehr ruhiges Hintergrundbild für die ganze Webseite im Querformat: nur Material und Licht in unserem Stil, keine Gegenstände, sehr wenig Kontrast. Darauf stehen Text und Knöpfe. In der Mitte muss es besonders gleichmässig sein.
```

**Rückseite der Spielkarten** – `karte-rueckseite.webp`, 250 × 350

```text
Erstelle die Rückseite einer Spielkarte im Hochformat 5 : 7, randlos und ohne runde Ecken: ein symmetrisches geometrisches Muster mit schmalem hellem Rahmen. Es sieht gleich aus, wenn man die Karte auf den Kopf stellt.
```

**Rückseite bei «Paare finden»** – `paare-rueckseite.webp`, 300 × 300

```text
Erstelle eine quadratische Kartenrückseite, randlos: ein schlichtes, sich wiederholendes Muster in einer Farbe unserer Palette, fröhlich und ruhig, ohne einzelnes Motiv in der Mitte.
```

**Symbol im Browser-Tab** – `public/icon.svg` ersetzen

```text
Schreibe mir ein Symbol als SVG-Code mit viewBox 0 0 64 64: ein Würfel von vorne mit vier Augen in Rot, Blau, Grün und Gold und runden Ecken. Nur einfache Formen, kein Text, keine eingebetteten Bilder. Es muss auch bei 16 Pixel erkennbar sein.
```

## 5. Figuren, Steine, Würfel, Farbstifte

Solche kleinen Teile am besten als **SVG-Code** verlangen: Sie bleiben scharf und brauchen fast keinen Platz. Den Code als Datei mit der Endung `.svg` speichern.

**Spielfiguren (4)** – `figur-1.svg` bis `figur-4.svg`

```text
Schreibe mir vier einzelne SVG-Dateien mit viewBox 0 0 100 100 und durchsichtigem Hintergrund: eine Kegelfigur für Brettspiele, leicht von oben gesehen, sie füllt die Fläche fast aus. Alle haben dieselbe Form und einen dunklen Umriss.
Farben und Zeichen auf dem Kopf: 1 Rot #c8443a mit Ring, 2 Blau #2f6fbf mit Punkt, 3 Grün #2f8a57 mit Dreieck, 4 Gold #d39a1e mit Quadrat.
Kein Text, keine Skripte, keine eingebetteten Bilder. Nenne über jedem Code den Dateinamen figur-1.svg bis figur-4.svg.
```

**Spielsteine (4)** – `stein-1.svg` bis `stein-4.svg`

```text
Schreibe mir vier einzelne SVG-Dateien mit viewBox 0 0 100 100 und durchsichtigem Hintergrund: ein flacher runder Spielstein genau von oben, der Kreis füllt die Fläche bis zum Rand. Feine Rille am Rand, dunkler Umriss, die Mitte bleibt ruhig, weil dort manchmal eine Krone gezeichnet wird.
Farben und Zeichen: 1 Rot #c8443a mit Ring, 2 Blau #2f6fbf mit Punkt, 3 Grün #2f8a57 mit kleinem Dreieck, 4 Gold #d39a1e mit kleinem Quadrat.
Die Steine müssen auch ohne Farbe unterscheidbar sein. Nenne über jedem Code den Dateinamen stein-1.svg bis stein-4.svg.
```

**Würfel (6)** – `wuerfel-1.svg` bis `wuerfel-6.svg`

```text
Schreibe mir sechs einzelne SVG-Dateien mit viewBox 0 0 100 100: eine Würfelseite genau von vorne, runde Ecken, feine Kante, heller Grund und dunkle Augen. Die Dateien zeigen 1 bis 6 Augen in der üblichen Anordnung. Prüfe bei jeder Datei, ob die Anzahl Punkte stimmt. Nenne über jedem Code den Dateinamen wuerfel-1.svg bis wuerfel-6.svg.
```

**Farbstifte (8)** – `farbe-1.svg` bis `farbe-8.svg`

```text
Schreibe mir acht einzelne SVG-Dateien mit viewBox 0 0 100 100 und durchsichtigem Hintergrund: ein runder, leicht glänzender Farbstift von oben, der Kreis füllt die Fläche fast aus.
Farben und ein grosses, gut lesbares Zeichen in der Mitte: 1 Rot Kreis, 2 Blau Quadrat, 3 Grün Dreieck, 4 Gelb Stern, 5 Violett Raute, 6 Orange Kreuz, 7 Türkis Herz, 8 Braun Ring.
Die Zeichen helfen Menschen, die Farben schlecht unterscheiden. Nenne über jedem Code den Dateinamen farbe-1.svg bis farbe-8.svg.
```

## 6. Schachfiguren (12)

Dateien: `schach-weiss-koenig.svg`, `schach-schwarz-koenig.svg` und so weiter mit `dame`, `turm`, `laeufer`, `springer`, `bauer`.

```text
Schreibe mir zwölf einzelne SVG-Dateien mit viewBox 0 0 100 100 und durchsichtigem Hintergrund: ein vollständiger Satz Schachfiguren, von vorne gesehen, in unserem Stil, eigener Entwurf.
- Figuren: König mit Kreuz, Dame mit Krone, Turm, Läufer mit Kerbe, Springer als Pferdekopf, Bauer.
- Weiss: helle Füllung mit dunklem Umriss. Schwarz: dunkle Füllung mit hellem Umriss. Beide müssen auf hellen und dunklen Feldern gut sichtbar sein.
- Alle stehen auf derselben Grundlinie und haben denselben Sockel. König und Dame sind am höchsten, der Bauer ist am kleinsten.
Beginne mit den sechs weissen. Nenne über jedem Code den Dateinamen: schach-weiss-koenig.svg, schach-weiss-dame.svg, schach-weiss-turm.svg, schach-weiss-laeufer.svg, schach-weiss-springer.svg, schach-weiss-bauer.svg. Danach dasselbe mit schach-schwarz-….
```

## 7. Bilder für «Paare finden» (24)

Dateien: `paare-<motiv>.webp`, 300 × 300.

```text
Jetzt kommen 24 quadratische Bilder für ein Kartenspiel, bei dem man gleiche Paare sucht. Jedes zeigt genau einen Gegenstand gross in der Mitte auf einem einfarbigen hellen Grund, mit etwas Rand und ohne Text. Die Grundfarbe wechselt von Bild zu Bild, damit man die Karten schnell unterscheidet.
Erstelle sie einzeln in dieser Reihenfolge. Nach jedem Bild sage ich «weiter»:
1 apfel: roter Apfel mit Blatt
2 banane: zwei gelbe Bananen
3 kirschen: zwei Kirschen am Stiel
4 trauben: violette Weintrauben
5 pilz: roter Pilz mit weissen Punkten
6 blume: Sonnenblume
7 baum: Tannenbaum
8 kaktus: Kaktus im Topf
9 sonne: lachende Sonne
10 mond: schmaler gelber Mond mit Sternen auf Nachtblau
11 schneemann: Schneemann mit Schal
12 regenschirm: offener bunter Regenschirm
13 katze: Gesicht einer orangen Katze
14 hund: Gesicht eines braunen Hundes
15 frosch: grüner Frosch
16 fisch: blauer Fisch
17 biene: dicke Biene
18 schildkroete: Schildkröte von der Seite
19 auto: kleines rotes Auto
20 flugzeug: weisses Flugzeug am Himmel
21 schiff: Segelschiff
22 ball: Ball mit bunten Streifen
23 gitarre: Gitarre aus Holz
24 schluessel: alter goldener Schlüssel
Beginne mit 1.
```

## 8. Spielkarten (freiwillig)

Bild-KIs verzählen sich bei Karten oft: falsche Anzahl Symbole, erfundene Buchstaben. Darum nur als SVG und jede Karte kontrollieren. Für Mau-Mau braucht es 52 Dateien, für Jass 36. **Es müssen immer alle Karten eines Spiels fertig sein**, sonst sieht es gemischt aus.

```text
Schreibe mir ein kleines HTML-Programm, das 52 Spielkarten als einzelne SVG-Dateien erzeugt und als ZIP zum Herunterladen anbietet, ohne fremde Bibliotheken.
- viewBox 0 0 250 350, weisser Grund in unserem Stil, keine runden Ecken (die macht die Webseite).
- Oben links gross der Wert und darunter das Farbsymbol. Die Karten liegen in der Hand übereinander, oft sieht man nur die linken 40 Pixel.
- Zwei bis Zehn: die richtige Anzahl Symbole in üblicher Anordnung. Bube, Dame, König: schlichte eigene Zeichnung aus Krone, Hut oder Schild. Ass: ein grosses Symbol.
- Herz und Karo rot #b3362b, Pik und Kreuz fast schwarz #22262c.
- Beschriftung: 2 bis 10, B, D, K, A.
- Dateinamen: karte-herz-2.svg bis karte-herz-10.svg, dann karte-herz-b.svg, -d, -k, -a. Ebenso mit karo, pik und kreuz.
```

Für die Schweizer Karten im selben Chat:

```text
Erweitere das Programm um 36 Schweizer Karten im gleichen Stil: Farben rosen, schellen, schilten und eicheln mit den Werten 6, 7, 8, 9, 10, U (Under), O (Ober), K und A. Zeichne die Symbole selbst: rote Rose, goldene Schelle, Wappenschild, braune Eichel. Beim Under sitzt das Symbol in der Mitte unten, beim Ober oben. Dateinamen: karte-rosen-6.svg bis karte-rosen-10.svg, dann karte-rosen-u.svg, -o, -k, -a. Ebenso mit den anderen Farben.
```

## 9. Feinschliff pro Spiel

Immer anhängen: `DESIGN.md`, `theme.css`, die `style.css` des Spiels (`public/games/<id>/style.css`) und ein Bildschirmfoto. Den Wunsch aus der Tabelle einsetzen.

```text
Verbessere das Aussehen von [SPIEL] auf meiner Webseite. Wunsch: [WUNSCH].
- Ändere nur diese style.css und gib mir die ganze Datei zurück.
- Klassennamen und Variablen nicht umbenennen. Nur Farben aus theme.css mit var(--name) verwenden. Brauchst du eine neue Farbe, nenne mir die Zeile für theme.css.
- Was --x, --y, --from, --cols oder --player verwendet, bleibt so.
- Markierungen für erlaubte Züge und den letzten Zug müssen deutlich sichtbar bleiben.
- Auf dem Handy (320 bis 400 px Breite) darf nichts über den Rand ragen.
```

| Spiel (`id`) | Wunsch zum Einsetzen |
|---|---|
| Schiffe versenken (`schiffe-versenken`) | Das Meer wirkt wie Wasser mit feinem Raster, Schiffe haben runde Enden, Treffer und Fehlschüsse sind auf einen Blick verschieden |
| Ärgere-dich-nicht (`aergere-dich-nicht`) | Laufweg mit deutlichen runden Feldern, Häuser und Zielfelder in der Spielerfarbe, ruhiges Brett |
| Vier gewinnt (`vier-gewinnt`) | Das Gitter wirkt räumlich mit Schatten in den Löchern, die gewählte Spalte leuchtet dezent, die Gewinnreihe fällt auf |
| Dame (`dame`) | Edles Holzbrett mit Rand, die Krone der Dame ist gut sichtbar |
| Schach (`schach`) | Ruhiges Turnierbrett, Feldnamen klein und lesbar, Schach am König deutlich rot |
| Mühle (`muehle`) | Kräftige Linien wie ins Holz eingelassen, Punkte als kleine Mulden, wählbare Steine und der letzte Zug gut sichtbar |
| Sternhalma (`sternhalma`) | Mulden statt flacher Kreise, Ecken zart in der Spielerfarbe, Wege kaum sichtbar |
| Leiterspiel (`leiterspiel`) | Wechselnde helle Felder, Leitern wie aus Holz, freundliche Schlangen, Zahlen gut lesbar |
| Würfel-Fünfer (`wuerfel-fuenfer`) | Punkteblatt wie ein gedruckter Block, mögliche Punkte klar von eingetragenen unterscheidbar, behaltene Würfel deutlich angehoben |
| Mau-Mau (`mau-mau`) | Kartentisch mit Filz, Ablage und Stapel als Mittelpunkt, Farbwunsch und Strafkarten als auffällige Plakette |
| Jass (`jass`) | Jassteppich, Stich in der Mitte, Trumpf immer sichtbar, Punkte wie auf einer Schiefertafel |
| Paare finden (`paare-finden`) | Karten drehen sich weich um, gefundene Paare bekommen einen Rahmen in der Spielerfarbe |
| Kästchenspiel (`kaestchenspiel`) | Kariertes Papier, Linien wie mit Farbstift, gewonnene Kästchen zart ausgemalt |
| Tic-Tac-Toe (`tic-tac-toe`) | Dicke runde Zeichen. Bei «Ultimate» ist das nächste Brett klar hervorgehoben, der Rest tritt zurück |
| Reversi (`reversi`) | Grüner Filz mit feinem Raster, mögliche Felder als kleine Punkte |
| Galgenmännchen (`galgenmaennchen`) | Schiefertafel mit Kreidestrichen, Tasten als runde Kreideknöpfe, geratene Buchstaben klar erledigt |
| Domino (`domino`) | Steine wie aus Elfenbein-Kunststoff mit Mittelkerbe und weichem Schatten, offene Enden gut sichtbar |
| Farbcode knacken (`farbcode`) | Holzleiste mit Löchern für die Stifte, Hinweise als kleine volle und leere Stifte, aktuelle Reihe hervorgehoben |
| Kalaha (`kalaha`) | Geschnitztes Holzbrett mit tiefen Mulden und glänzenden Kugeln, Anzahl gut lesbar |
| Wissensquiz (`wissensquiz`) | Grosse ruhige Fragekarte, vier deutliche Antwortfelder, richtig und falsch auch ohne Farbe erkennbar |

## Bilder eintragen

Alle Bilder dieser Liste sind schon in `public/assets.js` eingetragen. Wer ein Bild neu macht, ersetzt nur die Datei:

| Bilder | Ordner |
|---|---|
| Kacheln, Hintergrund, Rückseiten, «Paare finden» (WebP) | `public/img/` |
| Figuren, Steine, Würfel, Farbstifte, Schach (SVG) | `public/img/svg/` |
| Spielkarten (SVG) | `public/img/karten/` |

Für ein anderes Dateiformat oder einen anderen Namen die passende Zeile in `public/assets.js` ändern. Danach die Prüfliste am Ende von [DESIGN.md](DESIGN.md) durchgehen.