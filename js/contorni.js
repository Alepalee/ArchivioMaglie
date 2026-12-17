/* =========================================================
   Contorno e ombra delle scritte Populista (titolo, menu, prezzi, numeri, titoli).

   Perché un filtro SVG e non text-shadow / -webkit-text-stroke:
   - le text-shadow senza sfocatura vengono disegnate senza antialiasing (bordi a scalini);
   - -webkit-text-stroke fa punte sugli angoli acuti e l'ombra non include il contorno.
   Il filtro sfoca leggermente la forma delle lettere e la "taglia" con una soglia netta:
   ne esce un contorno arrotondato e liscio, calcolato alla risoluzione dello schermo,
   più un'ombra piena che copia lettera + contorno (come nello screen di riferimento).

   Spessori in CSS, relativi alla dimensione del testo:
     --contorno     raggio del contorno (es. 0.075em)
     --ombra-testo  spostamento dell'ombra in basso a sinistra (es. 0.085em)
   ========================================================= */
(function (AP) {
  'use strict';

  const SELETTORE = '.titolo, .nav-voce span, .fig-prezzo, .tessera-valore, .scritta-populista';
  const NS = 'http://www.w3.org/2000/svg';
  const INCHIOSTRO = '#161616';
  const PASSO = 0.25; // i filtri sono condivisi tra testi di misura simile
  // quota dello spessore che viene arrotondata: 0 = angoli vivi, 1 = tutto tondo
  const ARROTONDAMENTO = 0.3;
  let defs = null;
  const creati = new Set();

  function contenitore() {
    if (defs) return defs;
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('width', '0');
    svg.setAttribute('height', '0');
    svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    defs = document.createElementNS(NS, 'defs');
    svg.append(defs);
    document.body.append(svg);
    return defs;
  }

  function nodo(tag, attr) {
    const n = document.createElementNS(NS, tag);
    Object.entries(attr).forEach(([k, v]) => n.setAttribute(k, v));
    return n;
  }

  function filtro(raggio, ombra) {
    const id = `contorno-${raggio}-${ombra}`.replace(/\./g, '_');
    if (creati.has(id)) return id;
    creati.add(id);
    // 1) espansione ad angoli vivi (feMorphology) per gran parte dello spessore;
    // 2) breve sfocatura + soglia per l'ultimo tratto: arrotonda appena gli angoli
    //    e rende il bordo liscio. Con soglia 5% il bordo cade a ~1.645σ.
    const parteMorbida = Math.max(0.5, raggio * ARROTONDAMENTO);
    const espansione = Math.max(0, raggio - parteMorbida);
    const sigma = parteMorbida / 1.645;
    const soglia = 0.05;
    // transizione di ~0.5px: liscia ma netta. La pendenza minima 1/soglia garantisce
    // che dove alpha = 0 l'uscita resti 0 (intercetta ≤ -0.5): sui testi piccoli
    // altrimenti l'intera area del filtro diventerebbe un rettangolo grigio.
    const pendenza = Math.max(sigma / 0.103 / 0.5, 1 / soglia);
    const f = nodo('filter', {
      id, x: '-0.15', y: '-0.4', width: '1.3', height: '1.8', 'color-interpolation-filters': 'sRGB',
    });
    const fa = nodo('feFuncA', { type: 'linear', slope: pendenza.toFixed(3), intercept: (0.5 - pendenza * soglia).toFixed(3) });
    const ct = nodo('feComponentTransfer', { result: 'c' });
    ct.append(fa);
    const unione = nodo('feMerge', { result: 'forma' });
    unione.append(nodo('feMergeNode', { in: 'ombra' }), nodo('feMergeNode', { in: 'c' }));
    const finale = nodo('feMerge', {});
    finale.append(nodo('feMergeNode', { in: 'inchiostro' }), nodo('feMergeNode', { in: 'SourceGraphic' }));
    f.append(
      nodo('feMorphology', { in: 'SourceAlpha', operator: 'dilate', radius: espansione.toFixed(3), result: 'espanso' }),
      nodo('feGaussianBlur', { in: 'espanso', stdDeviation: sigma.toFixed(3) }),
      ct,
      nodo('feOffset', { in: 'c', dx: String(-ombra), dy: String(ombra), result: 'ombra' }),
      unione,
      nodo('feFlood', { 'flood-color': INCHIOSTRO }),
      nodo('feComposite', { in2: 'forma', operator: 'in', result: 'inchiostro' }),
      finale,
    );
    contenitore().append(f);
    return id;
  }

  function inPixel(valore, dimensione) {
    const v = String(valore || '').trim();
    const n = parseFloat(v);
    if (!Number.isFinite(n)) return 0;
    return v.endsWith('em') ? n * dimensione : n;
  }

  const arrotonda = (v) => Math.max(PASSO, Math.round(v / PASSO) * PASSO);

  function applica(el) {
    const st = getComputedStyle(el);
    const dim = parseFloat(st.fontSize) || 16;
    const raggio = arrotonda(inPixel(st.getPropertyValue('--contorno'), dim));
    const ombra = arrotonda(inPixel(st.getPropertyValue('--ombra-testo'), dim));
    const valore = `url(#${filtro(raggio, ombra)})`;
    if (el.style.filter !== valore) el.style.filter = valore;
  }

  let richiesto = false;
  function aggiornaTutto() {
    if (richiesto) return;
    richiesto = true;
    requestAnimationFrame(() => {
      richiesto = false;
      document.querySelectorAll(SELETTORE).forEach(applica);
    });
  }

  function avvia() {
    aggiornaTutto();
    new MutationObserver(aggiornaTutto).observe(document.body, { childList: true, subtree: true });
    window.addEventListener('resize', aggiornaTutto);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(aggiornaTutto);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', avvia);
  else avvia();

  Object.assign(AP, { aggiornaContorni: aggiornaTutto });
})(window.AP = window.AP || {});
