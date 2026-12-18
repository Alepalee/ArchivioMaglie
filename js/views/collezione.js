// Pagina COLLEZIONE: l'album con ricerca, filtri e dettaglio della figurina.
(function (AP) {
  'use strict';
  const { h, store, figurina, figurinaMancante, apriDettaglio } = AP;

  const FILTRI = [
    { key: 'squadra', label: 'Squadra' },
    { key: 'stagione', label: 'Stagione', ordina: (a, b) => b.localeCompare(a) },
    { key: 'campionato', label: 'Campionato' },
    { key: 'sponsor_tecnico', label: 'Sponsor tecnico' },
    { key: 'tipo', label: 'Tipo di maglia' },
  ];

  // Lo stato dei filtri resta valido passando da una pagina all'altra.
  const filtri = { testo: '', aperti: false, ordine: 'acquisto' };

  function normalizza(s) {
    return (s || '').toString().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  }

  // Ordine base del sito: dalla maglia acquistata più di recente alla più vecchia.
  // Conta la data di acquisto; se manca, l'anno di acquisto. Le maglie senza data
  // vanno in fondo. A parità di data resta l'ordine dell'album (posizione nel CMS).
  function chiaveAcquisto(m) {
    if (m.data_acquisto && /^\d{4}-\d{2}-\d{2}$/.test(m.data_acquisto)) return m.data_acquisto;
    if (m.anno_acquisto) return `${m.anno_acquisto}-00-00`;
    return '';
  }
  function ordinaPerAcquisto(maglie) {
    return maglie
      .map((m, i) => ({ m, i, k: chiaveAcquisto(m) }))
      .sort((a, b) => (a.k === b.k ? a.i - b.i : a.k < b.k ? 1 : -1))
      .map((x) => x.m);
  }

  // Ordinamenti disponibili. Tutti partono dall'ordine per acquisto, così a parità
  // (stessa squadra, stesso sponsor…) le maglie restano dalla più recente.
  const testoIt = (a, b) => (a || '').localeCompare(b || '', 'it');
  const vuotiInFondo = (a, b, confronta) => (!a && !b ? 0 : !a ? 1 : !b ? -1 : confronta(a, b));
  const ORDINI = [
    { key: 'aggiunta', label: 'Data di aggiunta',
      // più recenti prima; a parità di data resta la posizione nell'album
      confronta: (a, b) => vuotiInFondo(a.creato, b.creato, (x, y) => (x === y ? 0 : x < y ? 1 : -1)) },
    { key: 'stagione', label: 'Stagione',
      confronta: (a, b) => vuotiInFondo(a.stagione, b.stagione, (x, y) => y.localeCompare(x)) },
    { key: 'squadra', label: 'Squadra', confronta: (a, b) => vuotiInFondo(a.squadra, b.squadra, testoIt) },
    { key: 'sponsor', label: 'Sponsor tecnico',
      confronta: (a, b) => vuotiInFondo(a.sponsor_tecnico, b.sponsor_tecnico, testoIt) },
    { key: 'acquisto', label: 'Data di acquisto', confronta: null },
  ];

  function ordina(maglie) {
    const base = ordinaPerAcquisto(maglie);
    const o = ORDINI.find((x) => x.key === filtri.ordine);
    if (o === undefined || !o.confronta) return base;
    if (o.key === 'aggiunta') {
      // qui la parità va risolta con la posizione nell'album, non con l'acquisto
      return maglie.map((m, i) => ({ m, i }))
        .sort((a, b) => o.confronta(a.m, b.m) || a.i - b.i).map((x) => x.m);
    }
    return base.slice().sort(o.confronta); // sort è stabile: a parità resta l'ordine per acquisto
  }

  function filtraMaglie(maglie) {
    const q = normalizza(filtri.testo).trim();
    return ordina(maglie).filter((m) => {
      for (const f of FILTRI) if (filtri[f.key] && m[f.key] !== filtri[f.key]) return false;
      if (!q) return true;
      const testo = normalizza([m.squadra, m.tipo, m.stagione, m.sponsor_tecnico, m.campionato,
        m.versione, m.condizione, m.metodo_acquisto, m.note, store.squadra(m.squadra)?.sigla].join(' '));
      return q.split(/\s+/).every((p) => testo.includes(p));
    });
  }

  const filtriAttivi = () => Boolean(filtri.testo.trim() || FILTRI.some((f) => filtri[f.key]));

  // L'editor viene usato solo in modalità modifica (dopo l'accesso).
  const apriEditor = (m) => AP.apriEditor(m);

  function vistaCollezione(radice) {
    const griglia = h('div', { class: 'album', role: 'list' });
    const contatore = h('span', { class: 'barra-contatore', 'aria-live': 'polite' });
    const pannelloFiltri = h('div', { class: 'filtri-pannello', id: 'filtri-pannello' });
    const cerca = h('input', {
      class: 'campo-input', type: 'search', placeholder: 'Cerca squadra, stagione, sponsor…', value: filtri.testo,
      'aria-label': 'Cerca nella collezione',
      oninput: (e) => { filtri.testo = e.target.value; disegnaAlbum(); },
    });
    const bottoneFiltri = h('button', {
      class: 'bottone', type: 'button', 'aria-expanded': String(filtri.aperti), 'aria-controls': 'filtri-pannello',
      onclick: () => {
        filtri.aperti = !filtri.aperti;
        bottoneFiltri.setAttribute('aria-expanded', String(filtri.aperti));
        pannelloFiltri.hidden = !filtri.aperti;
      },
    }, 'Filtri');
    const azzera = h('button', {
      class: 'bottone', type: 'button',
      onclick: () => {
        filtri.testo = '';
        cerca.value = '';
        for (const f of FILTRI) filtri[f.key] = '';
        disegnaFiltri();
        disegnaAlbum();
      },
    }, 'Azzera');
    pannelloFiltri.hidden = !filtri.aperti;

    const ordinamento = h('label', { class: 'barra-ordina' },
      h('span', { class: 'barra-ordina-etichetta' }, 'Ordina'),
      h('select', {
        class: 'barra-ordina-scelta', 'aria-label': 'Ordina le maglie per',
        onchange: (e) => { filtri.ordine = e.target.value; disegnaAlbum(); },
      }, ORDINI.map((o) => h('option', { value: o.key, selected: filtri.ordine === o.key }, o.label))));

    const barra = h('div', { class: 'barra-album' },
      h('label', { class: 'barra-cerca' }, cerca), bottoneFiltri, azzera, contatore, ordinamento);

    radice.replaceChildren(h('section', { class: 'pagina-collezione', 'aria-label': 'Collezione' }, barra, pannelloFiltri, griglia));

    function disegnaFiltri() {
      const { maglie } = store.get();
      pannelloFiltri.replaceChildren(...FILTRI.map((f) => {
        const valori = [...new Set(maglie.map((m) => m[f.key]).filter(Boolean))].sort(f.ordina || ((a, b) => a.localeCompare(b, 'it')));
        if (filtri[f.key] && !valori.includes(filtri[f.key])) filtri[f.key] = '';
        return h('label', { class: 'campo' },
          h('span', { class: 'campo-etichetta' }, f.label),
          h('select', {
            class: 'campo-input', onchange: (e) => { filtri[f.key] = e.target.value; disegnaAlbum(); },
          }, h('option', { value: '' }, 'Tutti'), valori.map((v) => h('option', { value: v, selected: filtri[f.key] === v }, v))));
      }));
    }

    function disegnaAlbum() {
      const { maglie, admin } = store.get();
      const visibili = filtraMaglie(maglie);
      const attivi = filtriAttivi();
      azzera.hidden = !attivi;
      contatore.textContent = attivi
        ? `${visibili.length} di ${maglie.length} figurine`
        : `${maglie.length} ${maglie.length === 1 ? 'figurina' : 'figurine'}`;

      const elementi = visibili.map((m, i) => h('div', { class: 'slot', role: 'listitem' },
        figurina(m, {
          modifica: admin,
          onclick: () => (admin ? apriEditor(m) : apriDettaglio(visibili, i)),
        })));

      const vuoto = !maglie.length;
      if (vuoto || (attivi && !visibili.length)) {
        elementi.unshift(h('div', { class: 'album-messaggio' },
          h('p', { class: 'scritta-populista' }, vuoto ? "L'album è ancora vuoto" : 'Nessuna figurina trovata'),
          h('p', {}, vuoto
            ? (admin ? 'Attacca la prima figurina con il tasto +.' : 'Le prime maglie arriveranno presto.')
            : 'Prova a cambiare la ricerca o i filtri.')));
      }
      griglia.replaceChildren(...elementi);
      griglia.dataset.mancanti = attivi ? '0' : '1';
      completaRiga();
      if (!AP._figurineAttaccate) {
        AP._figurineAttaccate = true;
        attaccaFigurine(griglia);
      }
    }

    // Primo caricamento del sito: le figurine vengono "attaccate" all'album una alla volta,
    // man mano che entrano nello schermo. Solo la prima volta, non a ogni filtro o ricerca.
    function attaccaFigurine(contenitore) {
      if (!('IntersectionObserver' in window) || !('animate' in Element.prototype)) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const carte = [...contenitore.querySelectorAll('.slot:not(.slot-mancante) > .figurina')];
      if (!carte.length) return;
      carte.forEach((c) => c.classList.add('da-attaccare'));
      let coda = 0;
      let azzeraCoda = null;
      const osservatore = new IntersectionObserver((voci) => {
        voci.filter((v) => v.isIntersecting).forEach((v) => {
          const carta = v.target;
          osservatore.unobserve(carta);
          carta.style.animationDelay = `${coda * 90}ms`;
          coda++;
          carta.classList.replace('da-attaccare', 'attacca');
          carta.addEventListener('animationend', () => {
            carta.classList.remove('attacca');
            carta.style.animationDelay = '';
          }, { once: true });
        });
        clearTimeout(azzeraCoda);
        azzeraCoda = setTimeout(() => { coda = 0; }, 120);
      }, { rootMargin: '0px 0px -6% 0px' });
      carte.forEach((c) => osservatore.observe(c));
    }

    // Riempie l'ultima riga dell'album con figurine mancanti, come le caselle vuote dell'album cartaceo.
    function completaRiga() {
      griglia.querySelectorAll('.slot-mancante').forEach((s) => s.remove());
      if (griglia.dataset.mancanti !== '1') return;
      const { admin, maglie } = store.get();
      const colonne = getComputedStyle(griglia).gridTemplateColumns.split(' ').filter(Boolean).length || 1;
      let mancanti = (colonne - (maglie.length % colonne)) % colonne;
      if (!maglie.length) mancanti = colonne;
      if (admin && mancanti === 0) mancanti = colonne;
      for (let i = 0; i < mancanti; i++) {
        griglia.append(h('div', { class: 'slot slot-mancante', role: 'listitem' },
          figurinaMancante({ aggiungi: admin ? () => apriEditor(null) : null })));
      }
    }

    let colonnePrima = 0;
    const osserva = new ResizeObserver(() => {
      const c = getComputedStyle(griglia).gridTemplateColumns.split(' ').length;
      if (c !== colonnePrima) {
        colonnePrima = c;
        completaRiga();
      }
    });
    osserva.observe(griglia);

    const aggiorna = () => {
      disegnaFiltri();
      disegnaAlbum();
    };
    aggiorna();
    const stacca = store.ascolta(aggiorna);
    return () => {
      stacca();
      osserva.disconnect();
    };
  }

  Object.assign(AP, { filtraMaglie, vistaCollezione });
})(window.AP = window.AP || {});
