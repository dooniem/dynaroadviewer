# Planviewer

Enkel nettleserbasert visning av tid–sted-planer. Alt ligger i én fil, `index.html`, som kan åpnes rett fra disk eller fra en webserver. Vieweren leser bare filer brukeren selv velger, og sender ingen data videre.

## Bruk

- **Åpne fil**: velg en planfil, eller dra den inn i vinduet. Uten fil vises en fiktiv eksempelplan.
- **Planmappe** (Chrome/Edge): velg en lokal eller synkronisert mappe én gang, så listes planfilene der med de nyeste øverst.
- **Lenke**: legg adressen til en fil bak `?` i adressen til vieweren.

## Utvikling

`index.html` er bygget og skal ikke redigeres direkte. Kilden ligger i `src/`:

- `src/index.html`: sideskjelettet (HTML og dialoger).
- `src/css/`: stiler.
- `src/topcon.js`: leser filformatet og regner massebalanse og rapporter.
- `src/sample.js`: eksempelplanen.
- `src/app/`: appen, én fil per del (tidslinje, kart, Gantt, rapport, PDF …).
- `src/FILES.md`: oversikt over hva som ligger hvor (lages av byggeskriptet).

Bygg med `python3 tools/build.py`. Det limer alt sammen til én `index.html`.

Oppsett for innlogging mot SharePoint står som kommentar ved `DV_CONFIG` i `src/app/open.js`.
