# Live Catcher

Chrome-extensie die een Twitch-tab op de achtergrond opent zodra een van jouw kanalen live gaat.

## Installeren
1. Ga naar `chrome://extensions` en zet **Ontwikkelaarsmodus** aan.
2. Klik **Uitgepakte extensie laden** en kies deze map.
3. Klik op het Live Catcher-icoon en voeg kanalen toe.

## Goed om te weten
- Geopende tabs komen in de paarse tabgroep "Twitch".
- De popup toont per kanaal hoeveel channel points het saldo gestegen is in die tabs (gemeten per minuut) en het huidige saldo. 
- De bonuskist (+50) wordt automatisch aangeklikt, op alle twitch.tv-tabs.
- **Puntenoverzicht** onderaan de popup opent een pagina met de gewonnen punten per kanaal en het totaal. Daar kun je ook kanalen toevoegen en verwijderen.
- Niet verbonden aan Twitch.
- Controle elke minuut, alleen zolang Chrome open is.
- Per uitzending wordt één keer een tab geopend. Sluit je ze zelf, dan blijft ze dicht.
- Een nieuwe tab komt 5 seconden naar voren en springt dan terug; anders start Chrome de video niet.
- De speler wordt ingesteld om met geluid te starten. Blokkeert Chrome autoplay met geluid in een nieuwe tab, dan start hij toch gedempt.
- Start de speler toch gedempt, dan klikt de extensie via het `debugger`-recht één keer op "dempen opheffen". Chrome toont daarbij kort een balk dat de extensie de browser debugt.
- De extensie staat geluid toe voor twitch.tv. Chrome pauzeert gedempte video op de achtergrond, dus wil je stilte: demp het **tabblad** (Tabblad dempen, niet "Site dempen"), niet de Twitch-speler.
- Stopt de stream, dan sluit de tab na twee offline controles (1 à 2 minuten), ook na een raid. Ben je zelf verder genavigeerd, dan blijft ze open.
- `keepalive.js` werkt op alle twitch.tv-tabs, niet alleen de automatisch geopende.
- Staat Chrome's geheugenbesparing aan, voeg dan `twitch.tv` toe aan "Deze sites altijd actief houden".
- De live-status komt van Twitch' niet-gedocumenteerde web-API.

Test: `node --test`

## Licentie
[MIT](LICENSE): vrij te bekijken en te hergebruiken.
