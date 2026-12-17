// La figurina: unico componente usato da album, dettaglio e anteprima del CMS.
(function (AP) {
  'use strict';
  const { h, euro, stagione, siglaDi, store } = AP;

  function trasformaImmagine(img, m) {
    img.style.objectFit = m.img_adatta === 'cover' ? 'cover' : 'contain';
    img.style.transform =
      `translate(${m.img_x || 0}%, ${m.img_y || 0}%) scale(${m.img_zoom || 1}) rotate(${m.img_ruota || 0}deg)`;
  }

  function casellaLogo(m) {
    const sp = store.sponsor(m.sponsor_tecnico);
    return h('span', { class: 'fig-logo', title: m.sponsor_tecnico || '' },
      sp?.logo
        ? h('img', { src: store.risolvi(sp.logo), alt: m.sponsor_tecnico, draggable: 'false' })
        : m.sponsor_tecnico ? h('span', { class: 'fig-sigla' }, m.sponsor_tecnico.slice(0, 3).toUpperCase()) : null);
  }

  function casellaStemma(m) {
    const sq = store.squadra(m.squadra);
    return h('span', { class: 'fig-stemma' },
      sq?.stemma
        ? h('img', { src: store.risolvi(sq.stemma), alt: m.squadra, draggable: 'false' })
        : h('span', { class: 'fig-sigla' }, sq?.sigla || siglaDi(m.squadra)));
  }

  /**
   * @param m      maglia
   * @param opts   { tag: 'button'|'div', onclick, modifica: bool, conPrezzo: bool }
   */
  function figurina(m, { tag = 'button', onclick, modifica = false, conPrezzo = true } = {}) {
    const img = m.immagine ? h('img', { class: 'fig-foto', src: store.risolvi(m.immagine), alt: '', draggable: 'false', loading: 'lazy' }) : null;
    if (img) trasformaImmagine(img, m);
    const etichetta = [m.tipo, stagione(m.stagione)].filter(Boolean).join(' | ');
    const prezzo = conPrezzo && m.costo !== null && m.costo !== undefined && m.mostra_prezzo ? h('span', { class: 'fig-prezzo', 'aria-hidden': 'true' }, euro(m.costo)) : null;

    const el = h(tag, {
      class: `figurina${modifica ? ' figurina-modifica' : ''}`,
      type: tag === 'button' ? 'button' : null,
      onclick,
      'aria-label': `${m.squadra}, ${etichetta}${m.costo !== null && m.costo !== undefined ? `, ${euro(m.costo)}` : ''}`,
      dataset: { id: m.id || '' },
    },
      prezzo,
      h('span', { class: 'fig-pannello' },
        h('span', { class: 'fig-cornice' }, img),
        casellaLogo(m),
        h('span', { class: 'fig-fondo' },
          casellaStemma(m),
          h('span', { class: 'fig-etichetta' }, etichetta))),
      h('span', { class: 'fig-nome' }, m.squadra || '—'));
    return el;
  }

  function figurinaMancante({ aggiungi } = {}) {
    return h('div', { class: 'figurina figurina-mancante' },
      h('span', { class: 'mancante-etichetta' }, 'Figurina mancante'),
      aggiungi ? h('button', { class: 'mancante-piu', type: 'button', onclick: aggiungi, 'aria-label': 'Aggiungi una nuova maglia' }, '+') : null);
  }

  Object.assign(AP, { trasformaImmagine, figurina, figurinaMancante });
})(window.AP = window.AP || {});
