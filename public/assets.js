/* Zentrale Grafik-Konfiguration. Ohne Eintrag zeichnet die Seite einfache Formen.
   Bilder nach public/img/ legen und hier eintragen, z. B. 'spiel.vier-gewinnt': 'img/vier-gewinnt.webp'

   Verfügbare Schlüssel:
     spiel.<id>            Kachelbild auf der Startseite
     wuerfel.1 … 6         Würfelseiten
     figur.1 … 4           Spielfigur von Spieler 1 bis 4 (Ärgere-dich-nicht, Leiterspiel)
     stein.1 … 4           Spielstein von Spieler 1 bis 4 (Vier gewinnt, Dame, Mühle, Sternhalma, Reversi)
     schach.weiss.<figur>  Schachfiguren: koenig, dame, turm, laeufer, springer, bauer (ebenso schach.schwarz.<figur>) */
export const ASSETS = {
};
export const asset = key => ASSETS[key] || null;
