# AP.FOOTBALL.ARCHIVE

Archivio digitale della collezione di maglie da calcio, in forma di album di figurine.
Sito completamente statico: niente server, niente installazioni.

## Vederlo in locale

Apri `index.html` con un doppio clic (Chrome, Safari, Firefox, Edge).
Pagine: `#/` Collezione · `#/dati` Statistiche · `#/accesso` CMS privato (non linkato nel sito).

## Pubblicarlo su GitHub Pages

1. Crea un repository su GitHub e carica tutto il contenuto di questa cartella.
2. Repository → Settings → Pages → Source: «Deploy from a branch», branch `main`, cartella `/ (root)`.
3. Il sito sarà su `https://<utente>.github.io/<repository>/`.

## CMS privato

Le modifiche vengono salvate direttamente nel repository: ogni salvataggio è un commit.
Solo chi ha un token GitHub con permesso di scrittura sul repository può modificare;
i visitatori vedono il sito in sola lettura.

Creare il token (una volta):
GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens →
Generate new token → Repository access: «Only select repositories» (solo questo repository) →
Repository permissions → **Contents: Read and write**.

Poi apri `#/accesso`, inserisci repository (`utente/nome`), branch e token.
Il token resta salvato solo nel tuo browser (per la sessione, o finché non premi «Esci» se scegli «Ricorda»).

Note:
- Dopo un salvataggio GitHub Pages pubblica la modifica in circa 1 minuto (a volte la cache del browser
  impiega qualche minuto in più). Nella tua sessione di modifica le modifiche sono visibili subito.
- Se modifichi dal sito aperto in locale, i file sulla tua cartella non cambiano: usa `git pull`
  per riallinearla.
- Puoi scrivere il repository in `js/config.js` per non doverlo inserire a ogni accesso.

## Struttura

    index.html
    data/collezione.js     dati della collezione (maglie, squadre, sponsor, impostazioni visive)
    img/maglie/            foto delle maglie
    img/loghi/sponsor/     loghi degli sponsor tecnici forniti
    img/loghi/squadre/     stemmi forniti
    img/loghi/caricati/    loghi e stemmi caricati dal CMS
    fonts/                 Populista Regular / Storto
    style/                 style.css (base, nav, album), figurina.css, dati.css, cms.css,
                           effetti.css (ombre al passaggio, retino sulle foto, figurine che si attaccano)
    js/config.js           repository e branch
    js/ui.js, model.js, store.js, github.js, stats.js, charts.js
    js/contorni.js         contorno e ombra delle scritte Populista (filtro SVG; spessori in CSS
                           con --contorno e --ombra-testo)
    js/components/         figurina.js
    js/views/              collezione.js, dettaglio.js, dati.js
    js/cms/                accesso.js, editor.js, immagini.js, barra.js

## Ordine delle figurine

L'album mostra le maglie dalla più recente acquistata alla più vecchia (data di acquisto, oppure
anno di acquisto). Le maglie senza data vanno in fondo; a parità di data vale la "Posizione"
impostata nel CMS.

## Backup

Dal CMS: **Esporta** scarica un file JSON con dati, impostazioni e immagini; **Importa** lo ripristina
(sostituendo la collezione attuale). Inoltre ogni modifica resta nella cronologia dei commit di GitHub.
