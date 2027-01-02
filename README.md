# Owen in 3D

Begehbares 3D-Modell von Owen (Teck) aus offenen Geodaten, mit Burg Teck und Minispielen. Spaßprojekt.

Spielen: https://thekeks.github.io/owen-in-3d/

Minispiele: Segelflug von der Teck, Teck-Downhill (echte Strecke mit Schanzen, Hindernissen und Toren), Streuobst-Ernte, Die Teckbahn erwischen, Glocken-Memory, Ballonjagd, Zeitungsbote, Nachtwächter und „Wo in Owen bin ich?“.

## Starten
1. GitHub → Actions → „Owen bauen“ (lädt die Daten und schreibt sie nach `web/data/`).
2. Repo holen und `python3 -m http.server -d web 8000` ausführen, dann http://localhost:8000 öffnen.

Lokal bauen: `pip install -r requirements.txt && python tools/build.py`

Testdaten ohne Download (kein echtes Owen):
`python tools/fake.py raw && python tools/build.py --no-download`

## Steuerung
WASD/Pfeile laufen, Shift rennen, Ziehen umschauen, F fliegen (Leertaste/C Höhe). Am Handy gibt es einen Joystick.

## Quellen
- Datenquelle: LGL, www.lgl-bw.de, dl-de/by-2-0 (Daten verändert)
- © OpenStreetMap-Mitwirkende (ODbL)
- three.js (MIT)
