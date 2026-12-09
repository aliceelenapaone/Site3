# Mockup 3D gatefold

## Avvio

Servi questa cartella con un server statico, per esempio:

```bash
npx serve .
```

Apri l'indirizzo locale mostrato dal server. I moduli three.js vengono caricati da jsDelivr tramite import map e il font New Order dal Web Project Adobe Fonts; è quindi necessaria una connessione internet.

## Copertina

Inserisci la grafica in `assets/cover.jpg`. Il file deve essere una singola immagine orizzontale che contiene, da sinistra a destra, **retro, dorso e fronte**. La dimensione fisica attesa è:

- larghezza: `2 × 315 mm + 3,5 mm di dorso + 2 × 5 mm di abbondanza` (638,5 mm);
- altezza: `315 mm + 2 × 5 mm di abbondanza` (325 mm).

Se il file manca o non è leggibile, il mockup usa una texture segnaposto a scacchi e registra un avviso nella console. Il taglio visibile esclude il bleed; le misure della grafica vengono convertite in UV normalizzate a partire dai millimetri configurati in `main.js`.

## Configurazione

Le costanti all'inizio di `main.js` controllano larghezza/altezza dei pannelli, abbondanza, spessore del cartoncino e dorso, nonché le misure del disco. `FIT_CLEARANCE_MM` regola il piccolo gioco tra disco e pannello mobile. Per cambiare l'abbondanza o le dimensioni, prepara `cover.jpg` con le nuove proporzioni corrispondenti: il ritaglio UV si aggiorna automaticamente.

La scena è interattiva: trascina per ruotare, usa **Open/Close** o fai clic sulla copertina. Il punto d'orbita passa gradualmente dal centro del disco al dorso durante l'apertura e ritorna al disco in chiusura, mantenendo il mockup centrato. Tema chiaro/scuro e preferenza vengono gestiti dall'interfaccia e salvati in `localStorage`.
