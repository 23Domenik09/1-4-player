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
};
export const asset = key => ASSETS[key] || null;
