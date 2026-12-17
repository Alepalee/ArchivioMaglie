// Utilità di interfaccia condivise: creazione elementi, formati, finestre, avvisi.
(function (AP) {
  'use strict';

  function h(tag, attrs = {}, ...figli) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style' && typeof v === 'object') {
        for (const [p, val] of Object.entries(v)) {
          if (p.startsWith('--')) el.style.setProperty(p, val);
          else el.style[p] = val;
        }
      }
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, v);
    }
    for (const f of figli.flat(Infinity)) {
      if (f === null || f === undefined || f === false) continue;
      el.append(f instanceof Node ? f : document.createTextNode(String(f)));
    }
    return el;
  }

  function svg(tag, attrs = {}, ...figli) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) if (v !== null && v !== undefined) el.setAttribute(k, v);
    for (const f of figli.flat()) if (f) el.append(f);
    return el;
  }

  const euroFmt = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 2 });
  const euro = (n) => (n === null || n === undefined ? '—' : `${euroFmt.format(n)}€`);
  const numero = (n, dec = 0) => new Intl.NumberFormat('it-IT', { maximumFractionDigits: dec, minimumFractionDigits: dec }).format(n);
  const percento = (n) => `${numero(n * 100, 1)}%`;

  // "2024-25" -> "2024–25" (lineetta come nelle figurine)
  const stagione = (s) => (s || '').replace('-', '–');

  function dataEstesa(iso) {
    if (!iso) return null;
    const d = new Date(iso + 'T00:00:00');
    return d.toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  // Sigla di riserva quando la squadra non ne ha una: iniziali delle parole significative.
  function siglaDi(nome) {
    if (!nome) return '';
    const parole = nome.split(/\s+/).filter((p) => !/^(football|club|fc|ac|de|di|del|the|calcio)$/i.test(p));
    const base = parole.length ? parole : nome.split(/\s+/);
    return base.length === 1 ? base[0].slice(0, 3).toUpperCase() : base.map((p) => p[0]).join('').slice(0, 3).toUpperCase();
  }

  // ---------- finestre modali ----------

  // La pagina sotto i popup resta ferma: si memorizza la posizione di scroll,
  // si blocca il body e alla chiusura si torna esattamente allo stesso punto.
  let scrollSalvato = 0;
  function bloccaPagina() {
    if (document.body.classList.contains('bloccato')) return;
    scrollSalvato = window.scrollY;
    document.body.style.top = `-${scrollSalvato}px`;
    document.body.classList.add('bloccato');
  }
  function sbloccaPagina() {
    document.body.classList.remove('bloccato');
    document.body.style.top = '';
    window.scrollTo({ top: scrollSalvato, left: 0, behavior: 'instant' });
  }

  function apriModale(contenuto, { classe = '', onChiudi } = {}) {
    const ultimoFocus = document.activeElement;
    const root = document.getElementById('modale-root');
    const sfondo = h('div', { class: `modale-sfondo ${classe}` });
    const chiudi = () => {
      sfondo.remove();
      document.removeEventListener('keydown', tasti);
      if (!root.children.length) sbloccaPagina();
      onChiudi?.();
      ultimoFocus?.focus?.({ preventScroll: true });
    };
    const tasti = (e) => {
      if (e.key === 'Escape' && root.lastElementChild === sfondo) chiudi();
    };
    sfondo.addEventListener('mousedown', (e) => {
      if (e.target === sfondo) chiudi();
    });
    document.addEventListener('keydown', tasti);
    sfondo.append(contenuto);
    bloccaPagina();
    root.append(sfondo);
    requestAnimationFrame(() => contenuto.querySelector('[autofocus], button, input, select, textarea')?.focus({ preventScroll: true }));
    return chiudi;
  }

  function conferma({ titolo, testo, ok = 'Conferma', pericolo = false }) {
    return new Promise((resolve) => {
      let esito = false;
      const box = h('div', { class: 'dialogo', role: 'alertdialog', 'aria-modal': 'true' },
        h('h2', { class: 'scritta-populista' }, titolo),
        h('p', {}, testo),
        h('div', { class: 'dialogo-azioni' },
          h('button', { class: 'bottone', type: 'button', onclick: () => chiudi() }, 'Annulla'),
          h('button', { class: `bottone ${pericolo ? 'bottone-pericolo' : 'bottone-giallo'}`, type: 'button', autofocus: true,
            onclick: () => { esito = true; chiudi(); } }, ok)));
      const chiudi = apriModale(box, { classe: 'modale-centro', onChiudi: () => resolve(esito) });
    });
  }

  function avviso(testo, tipo = 'ok') {
    const root = document.getElementById('avvisi');
    const el = h('div', { class: `avviso avviso-${tipo}`, role: 'status' }, testo);
    root.append(el);
    setTimeout(() => el.remove(), tipo === 'errore' ? 6000 : 3000);
  }

  Object.assign(AP, { h, svg, euro, numero, percento, stagione, dataEstesa, siglaDi, apriModale, conferma, avviso });
})(window.AP = window.AP || {});
