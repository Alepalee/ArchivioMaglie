// Il "retro" della figurina: tutti i dati della singola maglia e le sue fotografie.
// La foto principale è quella della figurina; le fotografie aggiuntive compaiono
// solo qui, in una striscia di miniature e nel visore ingrandito.
(function (AP) {
  'use strict';
  const { h, apriModale, euro, stagione, dataEstesa, CAMPI, figurina, store } = AP;

  // Nel popup i nomi lunghi si abbreviano: "Football Club" → "FC".
  const abbrevia = (nome) => String(nome || '').replace(/\bfootball\s+club\b/gi, 'FC');

  function valore(m, c) {
    const v = m[c.key];
    if (v === null || v === undefined || v === '') return null;
    if (c.key === 'squadra') return abbrevia(v);
    if (c.key === 'costo') return euro(v);
    if (c.key === 'stagione') return stagione(v);
    if (c.key === 'data_acquisto') return dataEstesa(v);
    return String(v);
  }

  // Elenco delle fotografie: la principale per prima, poi quelle aggiuntive.
  function fotografie(m) {
    const elenco = [];
    if (m.immagine) elenco.push({ src: store.risolvi(m.immagine), didascalia: 'Foto principale', principale: true });
    (m.foto || []).forEach((f, i) => elenco.push({
      src: store.risolvi(f.percorso),
      didascalia: f.didascalia || `Fotografia ${i + 2}`,
      principale: false,
    }));
    return elenco;
  }

  const inCima = (el) => document.getElementById('modale-root').lastElementChild === el.parentElement;

  // ---------- visore ingrandito ----------
  function apriVisore(m, indice) {
    const elenco = fotografie(m);
    if (!elenco.length) return;
    let i = indice;
    const img = h('img', { class: 'visore-img', alt: '', draggable: 'false' });
    const palco = h('div', { class: 'visore-palco', title: 'Clicca per ingrandire' }, img);
    const contatore = h('span', { class: 'visore-contatore' });
    const etichetta = h('span', { class: 'visore-etichetta' });
    const strip = h('div', { class: 'visore-miniature' });
    const prec = h('button', { class: 'bottone', type: 'button', 'aria-label': 'Fotografia precedente', onclick: () => vai(-1) }, '←');
    const succ = h('button', { class: 'bottone', type: 'button', 'aria-label': 'Fotografia successiva', onclick: () => vai(1) }, '→');

    function zoom(attivo, e) {
      palco.classList.toggle('zoom', attivo);
      if (attivo && e) punta(e);
      palco.title = attivo ? 'Clicca per tornare alla vista intera' : 'Clicca per ingrandire';
    }
    function punta(e) {
      const r = palco.getBoundingClientRect();
      img.style.transformOrigin = `${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`;
    }
    palco.addEventListener('click', (e) => zoom(!palco.classList.contains('zoom'), e));
    palco.addEventListener('pointermove', (e) => { if (palco.classList.contains('zoom')) punta(e); });

    function disegna() {
      const f = elenco[i];
      zoom(false);
      img.src = f.src;
      img.alt = `${m.squadra} ${m.tipo} ${m.stagione} — ${f.didascalia}`;
      contatore.textContent = `Foto ${i + 1} / ${elenco.length}`;
      etichetta.textContent = f.didascalia;
      etichetta.classList.toggle('visore-etichetta-principale', f.principale);
      prec.disabled = i === 0;
      succ.disabled = i === elenco.length - 1;
      strip.querySelectorAll('button').forEach((b, j) => b.setAttribute('aria-current', j === i ? 'true' : 'false'));
    }
    function vai(d) {
      const n = i + d;
      if (n >= 0 && n < elenco.length) { i = n; disegna(); }
    }
    strip.append(...elenco.map((f, j) => h('button', {
      class: `galleria-miniatura${f.principale ? ' galleria-principale' : ''}`, type: 'button',
      'aria-label': f.didascalia, onclick: () => { i = j; disegna(); },
    }, h('img', { src: f.src, alt: '' }))));

    const box = h('div', { class: 'visore', role: 'dialog', 'aria-modal': 'true', 'aria-label': `Fotografie: ${m.squadra} ${m.tipo} ${m.stagione}` },
      h('div', { class: 'visore-testa' },
        h('div', { class: 'visore-info' }, contatore, etichetta),
        h('button', { class: 'bottone', type: 'button', onclick: () => chiudi() }, 'Chiudi ✕')),
      palco,
      h('div', { class: 'visore-piede' }, prec, strip, succ));
    const tasti = (e) => {
      if (!inCima(box)) return;
      if (e.key === 'ArrowLeft') vai(-1);
      if (e.key === 'ArrowRight') vai(1);
    };
    document.addEventListener('keydown', tasti);
    disegna();
    const chiudi = apriModale(box, { classe: 'modale-centro', onChiudi: () => document.removeEventListener('keydown', tasti) });
  }

  // ---------- dettaglio ----------
  function apriDettaglio(lista, indice) {
    let i = indice;
    const corpo = h('div', { class: 'dettaglio-corpo' });
    const box = h('article', { class: 'dettaglio', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'dettaglio-titolo' });

    function galleria(m) {
      const elenco = fotografie(m);
      if (elenco.length < 2) return null;
      return h('div', { class: 'galleria' },
        h('p', { class: 'galleria-titolo' }, `Fotografie · ${elenco.length}`),
        h('div', { class: 'galleria-miniature' }, elenco.map((f, j) => h('button', {
          class: `galleria-miniatura${f.principale ? ' galleria-principale' : ''}`, type: 'button',
          'aria-label': `Ingrandisci: ${f.didascalia}`, onclick: () => apriVisore(m, j),
        },
          h('img', { src: f.src, alt: '', loading: 'lazy' }),
          h('span', { class: 'galleria-didascalia' }, f.principale ? 'Principale' : f.didascalia)))));
    }

    function disegna() {
      const m = lista[i];
      const righe = CAMPI.map((c) => {
        const v = valore(m, c);
        return h('div', { class: `scheda-riga${v ? '' : ' scheda-vuota'}${c.key === 'note' ? ' scheda-note' : ''}` },
          h('dt', {}, c.label), h('dd', {}, v || 'Non indicato'));
      });
      const carta = figurina(m, { tag: 'div' });
      const nome = carta.querySelector('.fig-nome');
      if (nome) nome.textContent = abbrevia(m.squadra) || '—';
      if (m.immagine) {
        const pannello = carta.querySelector('.fig-pannello');
        pannello.classList.add('fig-ingrandibile');
        pannello.title = 'Ingrandisci la foto';
        pannello.addEventListener('click', () => apriVisore(m, 0));
      }
      corpo.replaceChildren(
        h('div', { class: 'dettaglio-sinistra' },
          h('div', { class: 'dettaglio-figurina slot' }, carta),
          galleria(m)),
        h('div', { class: 'dettaglio-scheda' },
          h('p', { class: 'dettaglio-numero' }, `Figurina n. ${String(i + 1).padStart(2, '0')} / ${String(lista.length).padStart(2, '0')}`),
          // tipologia e stagione sono già scritte sulla figurina: qui non si ripetono
          h('h2', { class: 'scritta-populista dettaglio-titolo', id: 'dettaglio-titolo' }, abbrevia(m.squadra)),
          h('dl', { class: 'scheda' }, righe)));
      prec.disabled = i === 0;
      succ.disabled = i === lista.length - 1;
      box.scrollTop = 0;
    }

    const vai = (d) => {
      const n = i + d;
      if (n >= 0 && n < lista.length) {
        i = n;
        disegna();
      }
    };
    const prec = h('button', { class: 'bottone', type: 'button', onclick: () => vai(-1), 'aria-label': 'Figurina precedente' }, '←');
    const succ = h('button', { class: 'bottone', type: 'button', onclick: () => vai(1), 'aria-label': 'Figurina successiva' }, '→');
    const tasti = (e) => {
      if (!inCima(box)) return;
      if (e.key === 'ArrowLeft') vai(-1);
      if (e.key === 'ArrowRight') vai(1);
    };

    box.append(
      h('div', { class: 'dettaglio-testa' },
        h('div', { class: 'dettaglio-frecce' }, prec, succ),
        h('button', { class: 'bottone', type: 'button', onclick: () => chiudi(), 'aria-label': 'Chiudi' }, 'Chiudi ✕')),
      corpo);
    disegna();
    document.addEventListener('keydown', tasti);
    const chiudi = apriModale(box, { classe: 'modale-centro', onChiudi: () => document.removeEventListener('keydown', tasti) });
  }

  Object.assign(AP, { apriDettaglio, apriVisore });
})(window.AP = window.AP || {});
