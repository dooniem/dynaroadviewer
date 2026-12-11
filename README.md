# DynaroadViewer

En nettleserbasert visning av skråstreksplaner (tid–sted-planer) fra DynaRoad og Topcon Project. Vieweren viser planen. Den endrer ikke data.

Alt ligger i én fil, `index.html`. Den kan åpnes rett fra disk i nettleseren, legges på en webserver eller publiseres med GitHub Pages.

## Filformater

| Format | Kilde |
|---|---|
| `.drproj` | DynaRoad (gzip-komprimert XML-arkiv) |
| `.tpp` | Topcon Project (samme arkiv, gzip) |
| `.xml` | Ukomprimert eksport av samme arkiv |

Åpne en fil med **Åpne fil** eller dra den inn i vinduet. Uten fil vises en innebygd, fiktiv eksempelplan (Fv. 998 Nordvik–Sørvik).

## Funksjoner

- **Time-location**: locations som kolonner med linjaler, aktiviteter som skrålinjer eller blokker, avhengigheter, helligdager og ferier fra kalenderen.
- **Location layouts og enkelt-locations**: alle layouts i fila kan velges, i tillegg til hver enkelt location.
- **Filtre** lagret i fila: utvalg, kriterier og/eller.
- **Etiketter**: som i fila, vis alle eller skjul alle.
- **Presentasjon** som i DynaRoad: materialfarger, linjetykkelse, linjestiler og symboler på strekene.
- **Kart**: senterlinjer med profilnummer, location-polygoner, polygoner og bilder fra Map View, og en datoglidebryter som viser pågående arbeid. Bakgrunnskart fra Kartverket når siden kjører utenfor en lukket visning.
- **Egenskapspanel** med sammenleggbare grupper, mouseover med nøkkeltall og forgjengere, og Ctrl/Cmd+klikk for å velge flere aktiviteter og summere mengder.
- **Zoom**: hjul og dra, «Zoom til rute» (Shift+dra) og «Vis alt».
- **PDF** i A4–A0, av utsnittet eller hele planen.

## Planmappe (SharePoint uten app-registrering)

Brukeren synkroniserer SharePoint-biblioteket med OneDrive (*Synkroniser* eller *Legg til snarvei i Mine filer* i SharePoint), og trykker **Planmappe** i vieweren. Mappen velges én gang. Etterpå lister vieweren alle `.drproj`-, `.tpp`- og `.xml`-filer i mappen og undermappene, med de nyeste øverst og med søk. Nye filer du legger ut på SharePoint, dukker opp når synkroniseringen har hentet dem.

- Vieweren får ingen tilgang til SharePoint. Den leser bare filer brukeren selv har synkronisert og valgt.
- Nettleseren husker mappen. Neste gang ber den bare om å bekrefte tilgangen.
- Planmappe krever Chrome eller Edge. I andre nettlesere virker **Åpne fil** som før, og filvelgeren kan også bla i den synkroniserte mappen.

## Åpne en plan fra en lenke

Legg adressen til fila bak et spørsmålstegn:

```
https://<der vieweren ligger>/index.html?https://firma.sharepoint.com/sites/Prosjekt/Delte%20dokumenter/Plan.drproj
```

`?file=<adresse>` virker også. Knappen med lenkeikonet øverst lager en slik adresse som kan kopieres og deles.

- **Vanlige nettadresser** (for eksempel en fil på en webserver eller i et offentlig repo) hentes direkte. Serveren må tillate at fila hentes fra en annen side (CORS).
- **SharePoint og OneDrive** krever innlogging. Nettleseren får ikke hente filer fra SharePoint direkte fra en annen side, så vieweren henter dem gjennom Microsoft Graph etter at brukeren har logget inn. Brukere uten tilgang til fila får en feilmelding.

### Oppsett for SharePoint (én gang)

1. Registrer en app i Microsoft Entra ID (Azure-portalen → *App registrations* → *New registration*).
2. Velg plattformen **Single-page application**, og legg inn adressen der vieweren ligger som redirect-URI, for eksempel `https://firma.github.io/dynaroadviewer/index.html`.
3. Under *API permissions*: legg til Microsoft Graph, delegert tillatelse **Files.Read.All**. Noen organisasjoner krever at en administrator godkjenner den.
4. Kopier *Application (client) ID* inn i `DV_CONFIG.msClientId` i `index.html`. Bytt eventuelt `msTenant` fra `organizations` til organisasjonens tenant-id.

Innloggingen kjører i et eget vindu (OAuth med PKCE) og bruker ingen eksterne biblioteker.

## Utvikling

- `src/topcon.js` – leser arkivet og bygger planen (locations, layouts, oppgaver, kalendere, filtre, kartdata).
- `src/sample.js` – den innebygde eksempelplanen, bygd som et DynaRoad-arkiv.
- `tools/build.py` – kopierer `src/` inn i `index.html`. Kjør `python3 tools/build.py` etter endringer i `src/`.

Resten av appen (tegning, meny, panel, kart, PDF) ligger direkte i `index.html`.

## Begrensninger

- Vieweren viser bare data, og ingenting kan redigeres.
- Bakgrunnskart og lenker virker ikke når siden kjører i en lukket visning som ikke tillater nettverkskall (for eksempel som Claude-artifact).
- Noen avanserte filterregler blir tilnærmet («unhauled quantity» regnes som mengde).
