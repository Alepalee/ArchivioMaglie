// Avvio e navigazione. Si usano indirizzi con # (#/, #/dati, #/accesso) così il sito
// funziona sia su GitHub Pages sia aprendo index.html direttamente dal disco.
(function (AP) {
  'use strict';
  const { h, store, vistaCollezione, vistaDati, vistaAccesso, barraCms } = AP;

  const vista = document.getElementById('vista');
  const barraRoot = document.getElementById('barra-cms');
  let smonta = null;

  const PAGINE = {
    '/': { titolo: 'Collezione', monta: (r) => vistaCollezione(r) },
    '/dati': { titolo: 'Dati', monta: (r) => vistaDati(r) },
    '/accesso': { titolo: 'Accesso', monta: (r) => vistaAccesso(r, { naviga }) },
  };

  function percorso() {
    const p = (location.hash.replace(/^#/, '') || '/').replace(/\/+$/, '') || '/';
    return PAGINE[p] ? p : '/';
  }

  function mostra() {
    const p = percorso();
    const pagina = PAGINE[p];
    if (typeof smonta === 'function') smonta();
    smonta = null;
    document.title = `${pagina.titolo} — AP.FOOTBALL.ARCHIVE`;
    document.querySelectorAll('.nav-voce').forEach((a) => {
      const attiva = a.getAttribute('href') === `#${p}`;
      a.classList.toggle('attiva', attiva);
      if (attiva) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    smonta = pagina.monta(vista);
  }

  function naviga(url) {
    const hash = `#${url}`;
    if (location.hash !== hash) location.hash = hash;
    else mostra();
    window.scrollTo(0, 0);
  }

  window.addEventListener('hashchange', () => {
    mostra();
    window.scrollTo(0, 0);
  });

  // La barra del CMS compare solo dopo l'accesso.
  let adminPrima = null;
  store.ascolta(({ admin }) => {
    if (admin === adminPrima) return;
    adminPrima = admin;
    document.body.classList.toggle('modalita-modifica', admin);
    barraRoot.replaceChildren(...(admin ? [barraCms({ naviga })] : []));
  });

  // Se mancano i dati (file non ancora creato) l'album parte vuoto.
  if (!window.ARCHIVIO_DATI) window.ARCHIVIO_DATI = null;

  store.carica()
    .then(mostra)
    .catch(() => {
      vista.replaceChildren(h('div', { class: 'album-messaggio' },
        h('p', { class: 'scritta-populista' }, 'Archivio non disponibile'),
        h('p', {}, 'Ricarica la pagina tra qualche istante.')));
    });
})(window.AP = window.AP || {});
