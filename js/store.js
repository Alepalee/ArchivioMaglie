// Stato condiviso. I dati pubblicati stanno in data/collezione.js (caricato come
// script, quindi funziona anche aprendo index.html dal disco). In modalità modifica
// i dati più recenti si leggono da GitHub e ogni modifica è un commit.
(function (AP) {
  'use strict';

  const PERCORSO_DATI = 'data/collezione.js';
  const PREFISSO = 'window.ARCHIVIO_DATI = ';
  // Solo i file caricati dal CMS possono essere eliminati automaticamente.
  const CARTELLE_GESTITE = ['img/maglie/', 'img/loghi/caricati/'];

  const vuoto = () => ({ formato: 'ap-football-archive', versione: 2, maglie: [], squadre: [], sponsor: [] });
  const stato = { maglie: [], squadre: [], sponsor: [], admin: false, sessione: null, caricato: false };
  const ascoltatori = new Set();
  // Anteprime locali delle immagini appena caricate, finché GitHub Pages non le pubblica.
  const anteprime = new Map();

  function notifica() {
    for (const fn of ascoltatori) fn(stato);
  }

  function applica(dati) {
    stato.maglie = dati.maglie || [];
    stato.squadre = dati.squadre || [];
    stato.sponsor = dati.sponsor || [];
  }

  function serializza(dati) {
    return `${PREFISSO}${JSON.stringify(dati, null, 2)};\n`;
  }

  function interpreta(testo) {
    const inizio = testo.indexOf('{');
    const fine = testo.lastIndexOf('}');
    if (inizio < 0 || fine < inizio) throw new Error('data/collezione.js non leggibile');
    return JSON.parse(testo.slice(inizio, fine + 1));
  }

  const clona = (x) => JSON.parse(JSON.stringify(x));

  function riferimenti(dati) {
    const set = new Set();
    for (const m of dati.maglie || []) {
      if (m.immagine) set.add(m.immagine);
      for (const f of m.foto || []) if (f.percorso) set.add(f.percorso);
    }
    for (const s of dati.squadre || []) if (s.stemma) set.add(s.stemma);
    for (const s of dati.sponsor || []) if (s.logo) set.add(s.logo);
    return set;
  }

  async function leggiRemoto() {
    const testo = await AP.github.leggiFile(stato.sessione, PERCORSO_DATI).catch((e) => {
      if (e.status === 404) return serializza(vuoto());
      throw e;
    });
    return interpreta(testo);
  }

  const store = {
    get: () => stato,
    ascolta(fn) {
      ascoltatori.add(fn);
      return () => ascoltatori.delete(fn);
    },

    async carica() {
      applica(clona(window.ARCHIVIO_DATI || vuoto()));
      const s = AP.github.leggiSessione();
      if (s) {
        stato.sessione = s;
        stato.admin = true;
        try {
          applica(await leggiRemoto());
        } catch (e) {
          if (e.status === 401 || e.status === 403 || e.status === 404) {
            AP.github.esci();
            stato.sessione = null;
            stato.admin = false;
          }
        }
      }
      stato.caricato = true;
      notifica();
    },

    async accedi(sessione, ricorda) {
      await AP.github.verifica(sessione);
      AP.github.salvaSessione(sessione, ricorda);
      stato.sessione = sessione;
      stato.admin = true;
      applica(await leggiRemoto());
      notifica();
    },

    esci() {
      AP.github.esci();
      stato.sessione = null;
      stato.admin = false;
      notifica();
    },

    /**
     * Applica una modifica ai dati più recenti presenti su GitHub e la salva con un commit.
     * modifica(dati) cambia i dati e restituisce i file da caricare [{ percorso, contenuto }].
     */
    async salva(messaggio, modifica) {
      if (!stato.admin) throw new Error('Accesso richiesto');
      for (let tentativo = 0; tentativo < 2; tentativo++) {
        const prima = await leggiRemoto();
        const dati = clona(prima);
        const file = (await modifica(dati)) || [];
        const usati = riferimenti(dati);
        const elimina = [...riferimenti(prima)].filter((p) => !usati.has(p) && CARTELLE_GESTITE.some((c) => p.startsWith(c)));
        try {
          await AP.github.commit(stato.sessione, messaggio, {
            scrivi: [{ percorso: PERCORSO_DATI, contenuto: serializza(dati) }, ...file],
            elimina,
          });
          applica(dati);
          notifica();
          return dati;
        } catch (e) {
          if (!(e.status === 409 || e.status === 422) || tentativo) throw e;
        }
      }
      return null;
    },

    registraAnteprima(percorso, blob) {
      anteprime.set(percorso, URL.createObjectURL(blob));
    },
    risolvi(percorso) {
      return anteprime.get(percorso) || percorso;
    },

    squadra(nome) {
      if (!nome) return null;
      return stato.squadre.find((s) => s.nome.toLowerCase() === nome.toLowerCase()) || null;
    },
    sponsor(nome) {
      if (!nome) return null;
      return stato.sponsor.find((s) => s.nome.toLowerCase() === nome.toLowerCase()) || null;
    },
    serializza,
    interpreta,
  };

  AP.store = store;
})(window.AP = window.AP || {});
