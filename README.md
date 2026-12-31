# Trailer Spotter

"Hey Siri, trailer spotted" zet een waarneming in een Google Sheet; `index.html` (GitHub Pages) toont een heatmap, de meest geziene trailers, wat er nieuw is sinds je vorige bezoek, een periodefilter, zoeken op nummer, een paar opvallende feiten, een weekgrafiek en een paspoort per trailer (rekenwerk in `stats.js`). Deze repo bevat alleen code, geen data of sleutels.

## Instellen

1. Google Sheet met tab `Sightings` (kopregel; kolommen: nummer, datum, tijd, plaats, gesproken tekst, coördinaten, kaartlink).
2. Extensions > Apps Script: plak `apps-script/Code.gs`.
3. Project Settings > Script Properties: `KEY` (schrijfsleutel van de Shortcut) en `READ_KEY` (leescode voor de link). Kies lange willekeurige waarden.
4. Deploy als web-app (Execute as: Me, Who has access: Anyone). Bij een update: Deploy > Manage deployments > bewerken > New version, dan blijft de URL gelijk.
5. Shortcut op de iPhone: POST (Form) naar de `/exec`-URL met `key`, `text`, `lat`, `lon`; spreek het antwoord uit.
6. GitHub: Settings > Pages > branch `main`, map root.

## Delen

`https://mschuur00.github.io/TrailerSpotter/#<deployment-id>.<READ_KEY>`

Het deployment-id is het stuk tussen `/s/` en `/exec`. Wie de link heeft, ziet exacte plekken en tijden. Intrekken: wijzig `READ_KEY`.

## Als app op de iPhone

Open je link in Safari > Deel > Zet op beginscherm. De laatste gegevens worden op het toestel bewaard.
