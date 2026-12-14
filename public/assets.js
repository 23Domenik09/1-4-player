/* Zentrale Grafik-Konfiguration. Ohne Eintrag zeichnet die Seite einfache Formen.
   Bilder nach public/img/ legen und hier eintragen, z. B. 'spiel.vier-gewinnt': 'img/vier-gewinnt.webp'

   Verfügbare Schlüssel:
     spiel.<id>            Kachelbild auf der Startseite
     wuerfel.1 … 6         Würfelseiten
     figur.1 … 4           Spielfigur von Spieler 1 bis 4 (Ärgere-dich-nicht, Leiterspiel)
     stein.1 … 4           Spielstein von Spieler 1 bis 4 (Vier gewinnt, Dame, Mühle, Sternhalma, Reversi)
     karte.<farbe>.<wert>  Spielkarten; Farben: herz, karo, pik, kreuz, rosen, schellen, schilten, eicheln;
                           Werte: 2 … 10, b, d, k, a (Schweizer Karten: u = Under, o = Ober)
     karte.rueckseite      Rückseite der Karten
     paare.<motiv>         Bilder bei «Paare finden», z. B. paare.apfel (Liste in games/paare-finden/view.js)
     paare.rueckseite      Rückseite dieser Karten
     farbe.1 … 8           Farbstifte bei «Farbcode knacken»
     schach.weiss.<figur>  Schachfiguren: koenig, dame, turm, laeufer, springer, bauer (ebenso schach.schwarz.<figur>) */
export const ASSETS = {
  'karte.rueckseite': 'img/karte-rueckseite.webp',
  'paare.rueckseite': 'img/paare-rueckseite.webp'
};
/* Ganze Reihen; der Dateiname ist der Schlüssel mit Bindestrichen. Ohne eine Zeile zeichnet die Seite wieder die einfachen Formen. */
const row = (key, dir, ext, names) => names.forEach(n => { ASSETS[`${key}.${n}`] = `img/${dir}${key.replace('.', '-')}-${n}.${ext}`; });
row('spiel', '', 'webp', ['schiffe-versenken', 'aergere-dich-nicht', 'vier-gewinnt', 'dame', 'schach', 'muehle', 'sternhalma', 'leiterspiel', 'wuerfel-fuenfer', 'mau-mau',
  'jass', 'paare-finden', 'kaestchenspiel', 'tic-tac-toe', 'reversi', 'galgenmaennchen', 'domino', 'farbcode', 'kalaha', 'wissensquiz']);
row('paare', '', 'webp', ['apfel', 'banane', 'kirschen', 'trauben', 'pilz', 'blume', 'baum', 'kaktus', 'sonne', 'mond', 'schneemann', 'regenschirm',
  'katze', 'hund', 'frosch', 'fisch', 'biene', 'schildkroete', 'auto', 'flugzeug', 'schiff', 'ball', 'gitarre', 'schluessel']);
for (const [key, n] of [['figur', 4], ['stein', 4], ['wuerfel', 6], ['farbe', 8]]) row(key, 'svg/', 'svg', Array.from({ length: n }, (_, i) => i + 1));
for (const side of ['weiss', 'schwarz']) row('schach.' + side, 'svg/', 'svg', ['koenig', 'dame', 'turm', 'laeufer', 'springer', 'bauer']);
for (const suit of ['herz', 'karo', 'pik', 'kreuz']) row('karte.' + suit, 'karten/', 'svg', [2, 3, 4, 5, 6, 7, 8, 9, 10, 'b', 'd', 'k', 'a']);
for (const suit of ['rosen', 'schellen', 'schilten', 'eicheln']) row('karte.' + suit, 'karten/', 'svg', [6, 7, 8, 9, 10, 'u', 'o', 'k', 'a']);
export const asset = key => ASSETS[key] || null;

/* Bilder eines Spiels vorladen, damit Karten und Figuren beim ersten Auftauchen nicht kurz leer sind */
const USES = {
  'aergere-dich-nicht': ['figur', 'wuerfel'], leiterspiel: ['figur', 'wuerfel'], 'wuerfel-fuenfer': ['wuerfel'],
  'vier-gewinnt': ['stein'], dame: ['stein'], muehle: ['stein'], sternhalma: ['stein'], reversi: ['stein'],
  'mau-mau': ['karte.rueckseite', 'karte.herz', 'karte.karo', 'karte.pik', 'karte.kreuz'], jass: ['karte.rosen', 'karte.schellen', 'karte.schilten', 'karte.eicheln'],
  'paare-finden': ['paare'], farbcode: ['farbe'], schach: ['schach']
};
let held = []; // Verweise halten, sonst darf der Browser die Bilder wieder verwerfen
export function preload(id) {
  const keys = Object.keys(ASSETS).filter(k => (USES[id] || []).some(u => k === u || k.startsWith(u + '.')));
  held = keys.map(k => { const img = new Image(); img.src = ASSETS[k]; return img; });
}
