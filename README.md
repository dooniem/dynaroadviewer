# Planviewer

Enkel nettleserbasert visning av tid–sted-planer. Alt ligger i én fil, `index.html`, som kan åpnes rett fra disk eller fra en webserver. Vieweren leser bare filer brukeren selv velger, og sender ingen data videre.

## Bruk

- **Åpne fil**: velg en planfil, eller dra den inn i vinduet. Uten fil vises en fiktiv eksempelplan.
- **Planmappe** (Chrome/Edge): velg en lokal eller synkronisert mappe én gang, så listes planfilene der med de nyeste øverst.
- **Lenke**: legg adressen til en fil bak `?` i adressen til vieweren.

## Utvikling

- `src/topcon.js`: leser filformatet.
- `src/sample.js`: eksempelplanen.
- `tools/build.py`: kopierer `src/` inn i `index.html` (`python3 tools/build.py`).

Oppsett for innlogging mot SharePoint står som kommentar ved `DV_CONFIG` i `index.html`.
