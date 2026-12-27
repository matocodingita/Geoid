# Geoid (beta)

Player musicale con statistiche e Wrapped annuale. Codice scritto da zero, senza parti di Liner.

## Avvio
1. Apri la cartella in VS Code e premi **Go Live** (Live Server). Aprire il file con doppio clic non funziona.
2. In **Cerca** incolla un link di YouTube: funziona subito.
3. Per cercare per nome: crea una chiave **YouTube Data API v3** su Google Cloud Console, limitala al tuo sito e inseriscila in Impostazioni.

Test: `npm test`

## Struttura
- `index.html`, `style.css`: interfaccia desktop e mobile
- `app.js`: player, ricerca, pagine
- `stats.js`: calcolo di statistiche e Wrapped
- `sw.js`, `manifest.webmanifest`: installazione come PWA

## Limiti della beta
- La riproduzione usa il player ufficiale di YouTube, che resta visibile. YouTube Music non offre un'API pubblica.
- Mancano: testi sincronizzati, album, generi, pagine artista, playlist multiple, consigli, sincronizzazione tra dispositivi.
- Su telefono non è garantita la riproduzione in background.
- I dati restano nel browser in uso.
