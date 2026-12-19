# Mappa degli attori

Una mappa del mondo interattiva con i 1000 attori più famosi, ognuno segnato nel suo luogo di nascita.
È un globo 3D quando sei lontano e diventa una mappa piatta quando zoommi.

## Aprirla sul Mac

1. Apri il **Terminale**.
2. Entra nella cartella del progetto, per esempio `cd ~/mappa-attori`.
3. Scrivi `python3 -m http.server 8000`.
4. Nel browser apri **http://localhost:8000**.

Per fermarla, premi `Ctrl + C` nel Terminale.

## Aggiornare i dati

    python3 scripts/fetch-actors

Lo script scarica i candidati da Wikidata e le visite di Wikipedia degli ultimi 12 mesi, poi calcola il punteggio
e scrive `data/actors.geojson`. Le risposte già scaricate restano in `data/cache`: se lo rilanci, non riscarica tutto.
Per ricominciare da zero, cancella `data/cache`.

**Nota:** la versione pubblicata ora usa solo il numero di Wikipedia, perché il servizio delle visite
rifiutava le richieste dal computer cloud con cui è stata costruita (`--solo-sitelinks`).
Per la classifica completa con le visite, lancia dal Mac `python3 scripts/fetch-actors`, senza opzioni.

### Come si calcola la fama

- **Chi entra:** persone (Q5) che hanno tra le occupazioni attore (Q33999), attore cinematografico (Q10800557)
  o attore televisivo (Q10798782), con una pagina in più di 30 Wikipedia. Chi è solo attore teatrale o doppiatore non entra.
- **Candidati:** i 3000 con più Wikipedia (sitelinks).
- **Punteggio:** la media tra il percentile per numero di Wikipedia e il percentile per visite su Wikipedia inglese
  negli ultimi 12 mesi.
- **Sulla mappa:** i primi 1000 che hanno un luogo di nascita con coordinate. Si usa solo il luogo di nascita.

## Fonti

- Mappa: [OpenFreeMap](https://openfreemap.org), dati © [OpenStreetMap](https://www.openstreetmap.org/copyright).
- Libreria della mappa: [MapLibre GL JS](https://maplibre.org) (copia in `vendor/`, licenza BSD).
- Attori: [Wikidata](https://www.wikidata.org) (CC0) e [statistiche di Wikimedia](https://wikimedia.org/api/rest_v1/).
- Foto: Wikimedia Commons.
