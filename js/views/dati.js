// Pagina DATI: statistiche calcolate in tempo reale dalla collezione.
(function (AP) {
  'use strict';
  const { h, euro, numero, percento, store, barre, colonne, andamento, vuoto } = AP;

  const S = AP;
  // Le sezioni di sintesi occupano entrambe le colonne della griglia.
  const LARGHE = new Set(['A', 'F', 'G']);

  function riquadro(lettera, titolo, ...contenuto) {
    return h('section', { class: `riquadro${LARGHE.has(lettera) ? ' riquadro-largo' : ''}`, 'aria-labelledby': `sez-${lettera}` },
      h('header', { class: 'riquadro-testa' },
        h('span', { class: 'riquadro-lettera', 'aria-hidden': 'true' }, lettera),
        h('h2', { class: 'scritta-populista', id: `sez-${lettera}` }, titolo)),
      h('div', { class: 'riquadro-corpo' }, ...contenuto));
  }

  function sottotitolo(testo) {
    return h('h3', { class: 'riquadro-sotto' }, testo);
  }

  function tessera(valore, etichetta, dettaglio) {
    return h('div', { class: 'tessera' },
      h('span', { class: 'tessera-valore' }, valore),
      h('span', { class: 'tessera-etichetta' }, etichetta),
      dettaglio ? h('span', { class: 'tessera-dettaglio' }, dettaglio) : null);
  }

  function notaMancanti(n, cosa) {
    if (!n) return null;
    return h('p', { class: 'nota' }, `${n} ${n === 1 ? 'maglia' : 'maglie'} senza ${cosa}: ${n === 1 ? 'esclusa' : 'escluse'} dal calcolo.`);
  }

  const descrivi = (lista) => {
    if (!lista?.length) return null;
    const m = lista[0];
    const altri = lista.length > 1 ? ` (+${lista.length - 1})` : '';
    return `${m.squadra} ${m.tipo} ${m.stagione}${altri}`;
  };

  function disegna(radice) {
    const { maglie } = store.get();
    const pan = S.panoramica(maglie);
    const p = pan.prezzi;

    const squadre = S.distribuzione(maglie, 'squadra');
    const sponsor = S.distribuzione(maglie, 'sponsor_tecnico');
    const tipi = S.distribuzione(maglie, 'tipo');
    const versioni = S.distribuzione(maglie, 'versione');
    const campionati = S.distribuzione(maglie, 'campionato');
    const fasce = S.fascePrezzo(maglie);
    const punti = S.andamentoPrezzi(maglie);
    const anni = S.acquistiPerAnno(maglie);

    const pagina = h('div', { class: 'pagina-dati' });

    if (!maglie.length) {
      pagina.append(h('div', { class: 'album-messaggio' },
        h('p', { class: 'scritta-populista' }, 'Ancora nessun dato'),
        h('p', {}, 'Le statistiche compariranno con la prima maglia della collezione.')));
      radice.replaceChildren(pagina);
      return;
    }

    // A. Panoramica
    pagina.append(riquadro('A', 'Panoramica',
      h('div', { class: 'tessere' },
        tessera(numero(pan.totale), 'Maglie totali'),
        tessera(numero(pan.squadre), 'Squadre'),
        tessera(numero(pan.sponsor), 'Sponsor tecnici'),
        tessera(p.n ? euro(Math.round(p.media)) : '—', 'Prezzo medio'),
        tessera(p.n ? euro(p.max) : '—', 'Prezzo massimo', descrivi(p.piuCare)),
        tessera(p.n ? euro(p.min) : '—', 'Prezzo minimo', descrivi(p.menoCare))),
      notaMancanti(p.mancanti, 'prezzo')));

    // B. Squadre — percentuali sul totale della collezione
    pagina.append(riquadro('B', 'Squadre',
      barre(squadre.voci, { tip: (v) => `${v.nome}: ${v.n} ${v.n === 1 ? 'maglia' : 'maglie'} · ${percento(v.quota)} della collezione` })));

    // C. Sponsor tecnici
    pagina.append(riquadro('C', 'Sponsor tecnici',
      barre(sponsor.voci.map((v) => ({ ...v, logo: store.sponsor(v.nome)?.logo }))),
      notaMancanti(sponsor.mancanti, 'sponsor tecnico')));

    // D. Tipologie
    pagina.append(riquadro('D', 'Tipologie di maglia',
      h('div', { class: 'pila' },
        h('div', {}, sottotitolo('Tipologia sportiva'), barre(tipi.voci), notaMancanti(tipi.mancanti, 'tipologia')),
        h('div', {}, sottotitolo('Tipologia di produzione'),
          versioni.voci.length ? barre(versioni.voci) : vuoto('Indica la versione (Authentic o Replica) nelle schede delle maglie.'),
          notaMancanti(versioni.voci.length ? versioni.mancanti : 0, 'versione')))));

    // E. Campionati
    pagina.append(riquadro('E', 'Campionati',
      campionati.voci.length ? barre(campionati.voci) : vuoto('Nessun campionato indicato.'),
      notaMancanti(campionati.mancanti, 'campionato')));

    // F. Prezzi
    pagina.append(riquadro('F', 'Analisi dei prezzi',
      h('div', { class: 'tessere tessere-piccole' },
        tessera(p.n ? euro(Math.round(p.media)) : '—', 'Media'),
        tessera(p.n ? euro(Math.round(p.mediana)) : '—', 'Mediana'),
        tessera(p.n ? euro(p.max) : '—', 'Massimo'),
        tessera(p.n ? euro(p.min) : '—', 'Minimo'),
        tessera(p.n ? euro(p.totale) : '—', 'Spesa totale')),
      notaMancanti(p.mancanti, 'prezzo'),
      h('div', { class: 'due-colonne due-colonne-larga' },
        h('div', {}, sottotitolo('Andamento dei prezzi di acquisto'), andamento(punti, { media: p.n ? p.media : undefined }),
          punti.some((x) => x.approssimata) ? h('p', { class: 'nota' }, 'I quadrati vuoti indicano maglie con il solo anno di acquisto.') : null),
        h('div', {}, sottotitolo('Distribuzione dei prezzi'),
          colonne(fasce, {
            valore: (v) => String(v.n),
            tip: (v) => `${v.nome}: ${v.n} ${v.n === 1 ? 'maglia' : 'maglie'} · ${percento(v.quota)}`,
          })))));

    // G. Acquisti per anno — due grafici distinti (quantità e spesa), mai su doppio asse
    const anniVoci = anni.anni.map((a) => ({ ...a, nome: String(a.anno) }));
    pagina.append(riquadro('G', 'Acquisti per anno',
      anniVoci.length
        ? h('div', { class: 'due-colonne' },
          h('div', {}, sottotitolo('Maglie acquistate'),
            colonne(anniVoci, { tip: (v) => `${v.anno}: ${v.n} ${v.n === 1 ? 'maglia acquistata' : 'maglie acquistate'}` })),
          h('div', {}, sottotitolo('Spesa complessiva'),
            colonne(anniVoci, {
              formato: (v) => v.spesa,
              valore: (v) => euro(v.spesa),
              tip: (v) => `${v.anno}: ${euro(v.spesa)} spesi${v.senzaPrezzo ? ` (${v.senzaPrezzo} senza prezzo)` : ''}`,
            })))
        : vuoto('Nessun anno di acquisto indicato: completa il campo «Anno acquisto» nelle schede delle maglie.'),
      anniVoci.length ? notaMancanti(anni.senzaAnno, 'anno di acquisto') : null));

    radice.replaceChildren(pagina);
  }

  function vistaDati(radice) {
    disegna(radice);
    return store.ascolta(() => disegna(radice));
  }

  Object.assign(AP, { vistaDati });
})(window.AP = window.AP || {});
