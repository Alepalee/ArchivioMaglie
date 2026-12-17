// Grafici in HTML/SVG con il linguaggio dell'album: barre gialle bordate di nero,
// un'unica serie per grafico, valori sempre scritti e tooltip al passaggio.
(function (AP) {
  'use strict';
  const { h, svg, euro, percento } = AP;

  // ---------- tooltip condiviso ----------
  let tip = null;
  function tooltip() {
    if (!tip) {
      tip = h('div', { class: 'grafico-tooltip', role: 'tooltip', hidden: true });
      document.body.append(tip);
    }
    return tip;
  }
  function mostraTip(e, testo) {
    const t = tooltip();
    t.textContent = testo;
    t.hidden = false;
    const r = t.getBoundingClientRect();
    let x = e.clientX + 14;
    let y = e.clientY - r.height - 12;
    if (x + r.width > window.innerWidth - 8) x = e.clientX - r.width - 14;
    if (y < 8) y = e.clientY + 18;
    t.style.left = `${x}px`;
    t.style.top = `${y}px`;
  }
  function nascondiTip() {
    if (tip) tip.hidden = true;
  }
  function conTooltip(el, testo) {
    el.addEventListener('pointermove', (e) => mostraTip(e, testo));
    el.addEventListener('pointerleave', nascondiTip);
    el.addEventListener('focus', () => {
      const r = el.getBoundingClientRect();
      mostraTip({ clientX: r.left + r.width / 2, clientY: r.top }, testo);
    });
    el.addEventListener('blur', nascondiTip);
    return el;
  }

  function vuoto(testo) {
    return h('p', { class: 'grafico-vuoto' }, testo);
  }

  // ---------- barre orizzontali: confronto tra categorie ----------
  function barre(voci, { valore = (v) => `${v.n} · ${percento(v.quota)}`, tip: testoTip, max } = {}) {
    if (!voci.length) return vuoto('Nessun dato disponibile');
    const massimo = max ?? Math.max(...voci.map((v) => v.n), 1);
    return h('ul', { class: 'barre' }, voci.map((v) => {
      const riga = h('li', { class: 'barre-riga', tabindex: '0' },
        h('span', { class: 'barre-nome' }, v.nome),
        h('span', { class: 'barre-binario' },
          h('span', { class: 'barre-barra', style: { width: `${(v.n / massimo) * 100}%` } })),
        h('span', { class: 'barre-valore' }, valore(v)));
      return conTooltip(riga, testoTip ? testoTip(v) : `${v.nome}: ${v.n} ${v.n === 1 ? 'maglia' : 'maglie'} · ${percento(v.quota)}`);
    }));
  }

  // ---------- colonne verticali: serie ordinate (anni, fasce di prezzo) ----------
  function colonne(voci, { valore = (v) => String(v.n), tip: testoTip, formato = (v) => v.n } = {}) {
    if (!voci.length) return vuoto('Nessun dato disponibile');
    const massimo = Math.max(...voci.map(formato), 1);
    return h('div', { class: 'colonne', style: { '--n': voci.length } }, voci.map((v) => {
      const col = h('div', { class: 'colonne-col', tabindex: '0' },
        h('span', { class: 'colonne-valore' }, valore(v)),
        h('span', { class: 'colonne-binario' },
          h('span', { class: `colonne-barra${formato(v) === 0 ? ' colonne-zero' : ''}`, style: { height: `${(formato(v) / massimo) * 100}%` } })),
        h('span', { class: 'colonne-nome' }, v.nome));
      return conTooltip(col, testoTip ? testoTip(v) : `${v.nome}: ${valore(v)}`);
    }));
  }

  // ---------- andamento nel tempo ----------
  function andamento(punti, { media } = {}) {
    if (!punti.length) return vuoto('Aggiungi l’anno o la data di acquisto alle maglie per vedere l’andamento dei prezzi nel tempo.');
    const box = h('div', { class: 'linea' });
    const disegna = () => {
      const W = box.clientWidth;
      if (!W || W === box._larghezza) return;
      box._larghezza = W;
      const H = Math.max(220, Math.min(320, W * 0.45));
      const m = { t: 20, r: 18, b: 34, l: 52 };
      const t0 = punti[0].data.getTime();
      let t1 = punti[punti.length - 1].data.getTime();
      const pad = t1 === t0 ? 1000 * 3600 * 24 * 180 : (t1 - t0) * 0.04;
      const x0 = t0 - pad;
      t1 += pad;
      const vmax = Math.max(...punti.map((p) => p.costo), 1) * 1.12;
      const X = (t) => m.l + ((t - x0) / (t1 - x0)) * (W - m.l - m.r);
      const Y = (v) => m.t + (1 - v / vmax) * (H - m.t - m.b);

      const g = svg('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img',
        'aria-label': 'Prezzo di acquisto delle maglie nel tempo' });
      // griglia orizzontale (4 tacche)
      const passo = Math.max(5, Math.ceil(vmax / 4 / 5) * 5);
      for (let v = 0; v <= vmax; v += passo) {
        g.append(svg('line', { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), class: 'linea-griglia' }));
        const t = svg('text', { x: m.l - 8, y: Y(v) + 4, 'text-anchor': 'end', class: 'linea-asse' });
        t.textContent = euro(v);
        g.append(t);
      }
      // tacche anni
      const a0 = new Date(x0).getFullYear();
      const a1 = new Date(t1).getFullYear();
      const salto = Math.max(1, Math.ceil((a1 - a0 + 1) / Math.max(2, Math.floor(W / 70))));
      for (let a = a0; a <= a1; a += salto) {
        const tx = new Date(a, 0, 1).getTime();
        if (tx < x0 || tx > t1) continue;
        g.append(svg('line', { x1: X(tx), x2: X(tx), y1: H - m.b, y2: H - m.b + 5, class: 'linea-tacca' }));
        const t = svg('text', { x: X(tx), y: H - m.b + 20, 'text-anchor': 'middle', class: 'linea-asse' });
        t.textContent = a;
        g.append(t);
      }
      g.append(svg('line', { x1: m.l, x2: W - m.r, y1: H - m.b, y2: H - m.b, class: 'linea-base' }));
      if (media !== undefined) {
        g.append(svg('line', { x1: m.l, x2: W - m.r, y1: Y(media), y2: Y(media), class: 'linea-media' }));
        const t = svg('text', { x: W - m.r, y: Y(media) - 6, 'text-anchor': 'end', class: 'linea-asse linea-media-testo' });
        t.textContent = `media ${euro(Math.round(media))}`;
        g.append(t);
      }
      g.append(svg('polyline', { points: punti.map((p) => `${X(p.data.getTime())},${Y(p.costo)}`).join(' '), class: 'linea-tratto' }));
      for (const p of punti) {
        const cx = X(p.data.getTime());
        const cy = Y(p.costo);
        const gruppo = svg('g', { class: 'linea-punto', tabindex: '0' },
          svg('circle', { cx, cy, r: 14, class: 'linea-bersaglio' }),
          svg('rect', { x: cx - 5, y: cy - 5, width: 10, height: 10, class: p.approssimata ? 'linea-marca linea-marca-anno' : 'linea-marca' }));
        const quando = p.approssimata
          ? `${p.data.getFullYear()}`
          : p.data.toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' });
        conTooltip(gruppo, `${p.maglia.squadra} ${p.maglia.tipo} ${p.maglia.stagione} — ${euro(p.costo)} (${quando})`);
        g.append(gruppo);
      }
      box.replaceChildren(g);
    };
    new ResizeObserver(disegna).observe(box);
    return box;
  }

  Object.assign(AP, { conTooltip, vuoto, barre, colonne, andamento });
})(window.AP = window.AP || {});
