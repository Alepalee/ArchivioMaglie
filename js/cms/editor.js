// Editor della figurina: dati della maglia, immagine e impostazioni visive.
// Si apre come pannello laterale (a tutto schermo su smartphone).
(function (AP) {
  'use strict';
  const { h, apriModale, conferma, avviso, store, CAMPI, OPZIONI, VISIVE_PREDEFINITE, nuovaMaglia, validaMaglia, nuovoId, figurina, trasformaImmagine, preparaImmagine } = AP;

  const SLIDER = [
    { key: 'img_zoom', label: 'Zoom', min: 0.3, max: 4, step: 0.01, fmt: (v) => `${Math.round(v * 100)}%` },
    { key: 'img_x', label: 'Orizzontale', min: -100, max: 100, step: 0.5, fmt: (v) => `${Math.round(v)}` },
    { key: 'img_y', label: 'Verticale', min: -100, max: 100, step: 0.5, fmt: (v) => `${Math.round(v)}` },
    { key: 'img_ruota', label: 'Rotazione', min: -20, max: 20, step: 0.5, fmt: (v) => `${v}°` },
  ];

  let uid = 0;

  function suggerimenti(nome) {
    const { maglie, squadre, sponsor } = store.get();
    const set = new Set(OPZIONI[nome] || []);
    if (nome === 'squadre') { squadre.forEach((s) => set.add(s.nome)); maglie.forEach((m) => set.add(m.squadra)); }
    if (nome === 'sponsor') { sponsor.forEach((s) => set.add(s.nome)); maglie.forEach((m) => m.sponsor_tecnico && set.add(m.sponsor_tecnico)); }
    if (nome === 'metodi') maglie.forEach((m) => m.metodo_acquisto && set.add(m.metodo_acquisto));
    if (nome === 'campionati') maglie.forEach((m) => m.campionato && set.add(m.campionato));
    return [...set].filter(Boolean).sort((a, b) => a.localeCompare(b, 'it'));
  }

  function opzioniSelezione(nome, attuale) {
    const { maglie } = store.get();
    const chiave = { tipi: 'tipo', versioni: 'versione', condizioni: 'condizione' }[nome];
    const valori = [...OPZIONI[nome]];
    for (const m of maglie) if (m[chiave] && !valori.includes(m[chiave])) valori.push(m[chiave]);
    if (attuale && !valori.includes(attuale)) valori.push(attuale);
    return valori;
  }

  function apriEditor(originale) {
    if (!store.get().admin) return;
    const nuova = !originale;
    const m = { ...nuovaMaglia(), ...(originale || {}) };
    m.foto = (m.foto || []).map((f) => ({ ...f }));
    const { maglie } = store.get();
    const posizioneIniziale = nuova ? maglie.length + 1 : maglie.findIndex((x) => x.id === m.id) + 1;
    let posizione = posizioneIniziale;
    let modificato = false;

    const squadraOrig = () => store.squadra(m.squadra) || { nome: m.squadra, sigla: null, stemma: null };
    const sponsorOrig = () => store.sponsor(m.sponsor_tecnico) || { nome: m.sponsor_tecnico, logo: null };
    // Immagini scelte ma non ancora salvate: percorso -> Blob (caricate su GitHub al salvataggio).
    const inAttesa = new Map();
    let squadra = { ...squadraOrig() };
    let sponsor = { ...sponsorOrig() };

    // ---------- anteprima ----------
    const anteprima = h('div', { class: 'editor-anteprima slot' });
    function disegnaAnteprima() {
      // L'anteprima usa sigla/stemma/logo in modifica, senza toccare lo store.
      const st = store.get();
      const salvaSq = st.squadre;
      const salvaSp = st.sponsor;
      st.squadre = [squadra, ...salvaSq.filter((s) => s.nome.toLowerCase() !== (squadra.nome || '').toLowerCase())].filter((s) => s.nome);
      st.sponsor = [sponsor, ...salvaSp.filter((s) => s.nome.toLowerCase() !== (sponsor.nome || '').toLowerCase())].filter((s) => s.nome);
      anteprima.replaceChildren(figurina({ ...m, squadra: m.squadra || 'Squadra', tipo: m.tipo || 'Tipo', stagione: m.stagione || 'Stagione' }, { tag: 'div', conPrezzo: false }));
      st.squadre = salvaSq;
      st.sponsor = salvaSp;
      aggiornaControlliImmagine();
    }
    const cambia = () => { modificato = true; disegnaAnteprima(); };

    // Trascinamento per spostare l'immagine, rotella per lo zoom.
    let trascina = null;
    anteprima.addEventListener('pointerdown', (e) => {
      const cornice = e.target.closest('.fig-cornice, .fig-pannello');
      if (!cornice || !m.immagine) return;
      const r = anteprima.querySelector('.fig-cornice').getBoundingClientRect();
      trascina = { x: e.clientX, y: e.clientY, ix: m.img_x, iy: m.img_y, w: r.width, h: r.height };
      anteprima.setPointerCapture(e.pointerId);
      anteprima.classList.add('trascina');
      e.preventDefault();
    });
    anteprima.addEventListener('pointermove', (e) => {
      if (!trascina) return;
      m.img_x = Math.max(-100, Math.min(100, trascina.ix + ((e.clientX - trascina.x) / trascina.w) * 100));
      m.img_y = Math.max(-100, Math.min(100, trascina.iy + ((e.clientY - trascina.y) / trascina.h) * 100));
      const img = anteprima.querySelector('.fig-foto');
      if (img) trasformaImmagine(img, m);
      modificato = true;
      sincronizzaSlider();
    });
    const fine = () => { trascina = null; anteprima.classList.remove('trascina'); };
    anteprima.addEventListener('pointerup', fine);
    anteprima.addEventListener('pointercancel', fine);
    anteprima.addEventListener('wheel', (e) => {
      if (!m.immagine) return;
      e.preventDefault();
      m.img_zoom = Math.max(0.3, Math.min(4, m.img_zoom * (e.deltaY < 0 ? 1.04 : 1 / 1.04)));
      const img = anteprima.querySelector('.fig-foto');
      if (img) trasformaImmagine(img, m);
      modificato = true;
      sincronizzaSlider();
    }, { passive: false });

    // ---------- controlli immagine ----------
    const inputFile = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp,image/gif', hidden: true,
      onchange: (e) => { carica(e.target.files[0]); e.target.value = ''; } });
    const statoCarica = h('span', { class: 'editor-stato', 'aria-live': 'polite' });
    const bottoneCarica = h('button', { class: 'bottone bottone-giallo', type: 'button', onclick: () => inputFile.click() }, 'Carica immagine');
    const bottoneRimuovi = h('button', { class: 'bottone', type: 'button',
      onclick: () => { m.immagine = null; cambia(); } }, 'Rimuovi');

    async function carica(file) {
      if (!file) return;
      statoCarica.textContent = 'Caricamento…';
      try {
        const { percorso, blob } = await preparaImmagine(file, 'img/maglie',
          [m.squadra, m.tipo, m.stagione].filter(Boolean).join(' ') || 'maglia');
        inAttesa.set(percorso, blob);
        m.immagine = percorso;
        Object.assign(m, { img_zoom: 1, img_x: 0, img_y: 0, img_ruota: 0 });
        statoCarica.textContent = '';
        cambia();
      } catch (err) {
        statoCarica.textContent = '';
        avviso(err.message, 'errore');
      }
    }
    anteprima.addEventListener('dragover', (e) => { e.preventDefault(); anteprima.classList.add('rilascia'); });
    anteprima.addEventListener('dragleave', () => anteprima.classList.remove('rilascia'));
    anteprima.addEventListener('drop', (e) => {
      e.preventDefault();
      anteprima.classList.remove('rilascia');
      carica(e.dataTransfer.files[0]);
    });

    const slider = {};
    const controlliVisivi = h('div', { class: 'editor-slider' }, SLIDER.map((s) => {
      const uscita = h('output', { class: 'editor-valore' });
      const input = h('input', { type: 'range', min: s.min, max: s.max, step: s.step, 'aria-label': s.label,
        oninput: (e) => {
          m[s.key] = parseFloat(e.target.value);
          uscita.textContent = s.fmt(m[s.key]);
          const img = anteprima.querySelector('.fig-foto');
          if (img) trasformaImmagine(img, m);
          modificato = true;
        } });
      slider[s.key] = { input, uscita, s };
      return h('label', { class: 'editor-slider-riga' }, h('span', {}, s.label), input, uscita);
    }));
    function sincronizzaSlider() {
      for (const { input, uscita, s } of Object.values(slider)) {
        input.value = m[s.key];
        uscita.textContent = s.fmt(Number(m[s.key]));
      }
    }

    const adatta = h('select', { class: 'campo-input', onchange: (e) => { m.img_adatta = e.target.value; cambia(); } },
      h('option', { value: 'contain' }, 'Intera (contieni)'), h('option', { value: 'cover' }, 'Riempi la cornice'));
    const mostraPrezzo = h('input', { type: 'checkbox', onchange: (e) => { m.mostra_prezzo = e.target.checked ? 1 : 0; cambia(); } });
    const ripristina = h('button', { class: 'bottone', type: 'button',
      onclick: () => { Object.assign(m, { ...VISIVE_PREDEFINITE, mostra_prezzo: m.mostra_prezzo }); cambia(); } }, 'Ripristina');

    function aggiornaControlliImmagine() {
      bottoneCarica.textContent = m.immagine ? 'Sostituisci' : 'Carica immagine';
      bottoneRimuovi.hidden = !m.immagine;
      controlliVisivi.classList.toggle('disattivo', !m.immagine);
      adatta.value = m.img_adatta;
      mostraPrezzo.checked = Boolean(m.mostra_prezzo);
      sincronizzaSlider();
    }

    // ---------- fotografie aggiuntive (non modificano la foto principale) ----------
    const FORMATI_FOTO = 'image/jpeg,image/png,image/webp,image/avif,image/gif';
    const listaFoto = h('ol', { class: 'editor-foto-lista' });
    const statoFoto = h('span', { class: 'editor-stato', 'aria-live': 'polite' });
    const idDidascalie = `ed-didascalie-${++uid}`;
    let indiceDaSostituire = null;

    async function preparaFoto(file) {
      const nome = `${[m.squadra, m.tipo, m.stagione].filter(Boolean).join(' ') || 'maglia'} dettaglio`;
      const { percorso, blob } = await preparaImmagine(file, 'img/maglie', nome);
      inAttesa.set(percorso, blob);
      return percorso;
    }
    const inputFoto = h('input', { type: 'file', accept: FORMATI_FOTO, multiple: true, hidden: true,
      onchange: async (e) => {
        const files = [...e.target.files].slice(0, Math.max(0, AP.MAX_FOTO - m.foto.length));
        e.target.value = '';
        statoFoto.textContent = files.length ? 'Caricamento…' : '';
        for (const f of files) {
          try {
            m.foto.push({ percorso: await preparaFoto(f), didascalia: null });
            modificato = true;
          } catch (err) { avviso(err.message, 'errore'); }
        }
        statoFoto.textContent = '';
        disegnaFoto();
      } });
    const inputSostituisci = h('input', { type: 'file', accept: FORMATI_FOTO, hidden: true,
      onchange: async (e) => {
        const f = e.target.files[0];
        e.target.value = '';
        if (!f || indiceDaSostituire === null) return;
        try {
          m.foto[indiceDaSostituire].percorso = await preparaFoto(f);
          modificato = true;
          disegnaFoto();
        } catch (err) { avviso(err.message, 'errore'); }
      } });
    const bottoneAggiungiFoto = h('button', { class: 'bottone bottone-giallo', type: 'button', onclick: () => inputFoto.click() }, '+ Aggiungi fotografie');

    function spostaFoto(i, d) {
      const j = i + d;
      if (j < 0 || j >= m.foto.length) return;
      [m.foto[i], m.foto[j]] = [m.foto[j], m.foto[i]];
      modificato = true;
      disegnaFoto();
    }

    function disegnaFoto() {
      const n = m.foto.length;
      listaFoto.replaceChildren(...m.foto.map((f, i) => h('li', { class: 'editor-foto' },
        h('img', { src: store.risolvi(f.percorso), alt: f.didascalia || `Fotografia aggiuntiva ${i + 1}` }),
        h('div', { class: 'editor-foto-campi' },
          h('span', { class: 'campo-etichetta' }, `Foto ${i + 2}`),
          h('input', { class: 'campo-input', value: f.didascalia || '', list: idDidascalie, maxlength: 60,
            placeholder: 'Didascalia (es. Retro)', 'aria-label': `Didascalia della foto ${i + 2}`,
            oninput: (e) => { f.didascalia = e.target.value || null; modificato = true; } }),
          h('div', { class: 'editor-azioni-mini' },
            h('button', { class: 'bottone', type: 'button', disabled: i === 0, 'aria-label': 'Sposta prima', onclick: () => spostaFoto(i, -1) }, '↑'),
            h('button', { class: 'bottone', type: 'button', disabled: i === n - 1, 'aria-label': 'Sposta dopo', onclick: () => spostaFoto(i, 1) }, '↓'),
            h('button', { class: 'bottone', type: 'button', onclick: () => { indiceDaSostituire = i; inputSostituisci.click(); } }, 'Sostituisci'),
            h('button', { class: 'bottone', type: 'button', onclick: () => { m.foto.splice(i, 1); modificato = true; disegnaFoto(); } }, 'Elimina'))))));
      if (!n) listaFoto.append(h('li', { class: 'editor-foto-vuoto' }, 'Nessuna fotografia aggiuntiva.'));
      bottoneAggiungiFoto.disabled = n >= AP.MAX_FOTO;
    }

    // ---------- campi dati ----------
    const errori = h('p', { class: 'editor-errore', role: 'alert' });
    const inputs = {};
    const campiDati = CAMPI.map((c) => {
      const id = `ed-${c.key}-${++uid}`;
      let input;
      const comune = { id, class: 'campo-input', name: c.key, required: c.obbligatorio || null };
      const aggiornaValore = (v) => { m[c.key] = v === '' ? null : v; cambia(); };
      if (c.tipo === 'selezione') {
        input = h('select', { ...comune, onchange: (e) => aggiornaValore(e.target.value) },
          h('option', { value: '' }, c.obbligatorio ? 'Seleziona…' : 'Non indicato'),
          opzioniSelezione(c.opzioni, m[c.key]).map((v) => h('option', { value: v, selected: m[c.key] === v }, v)));
      } else if (c.tipo === 'area') {
        input = h('textarea', { ...comune, rows: 3, oninput: (e) => aggiornaValore(e.target.value) }, m[c.key] || '');
      } else {
        const tipo = { anno: 'number', euro: 'number', data: 'date' }[c.tipo] || 'text';
        const lista = c.suggerimenti ? `${id}-lista` : null;
        input = h('input', {
          ...comune, type: tipo, list: lista, placeholder: c.placeholder || null, value: m[c.key] ?? '',
          min: c.tipo === 'anno' ? 1900 : c.tipo === 'euro' ? 0 : null,
          max: c.tipo === 'anno' ? 2100 : null,
          step: c.tipo === 'euro' ? '0.01' : c.tipo === 'anno' ? '1' : null,
          inputmode: c.tipo === 'euro' ? 'decimal' : c.tipo === 'anno' ? 'numeric' : null,
          autocomplete: 'off',
          oninput: (e) => {
            let v = e.target.value;
            if (c.tipo === 'euro' || c.tipo === 'anno') v = v === '' ? '' : Number(v);
            aggiornaValore(v);
            if (c.key === 'data_acquisto' && v) {
              m.anno_acquisto = Number(v.slice(0, 4));
              inputs.anno_acquisto.value = m.anno_acquisto;
            }
            if (c.key === 'squadra') { squadra = { ...squadraOrig(), nome: v }; aggiornaGruppi(); disegnaAnteprima(); }
            if (c.key === 'sponsor_tecnico') { sponsor = { ...sponsorOrig(), nome: v }; aggiornaGruppi(); disegnaAnteprima(); }
          },
        });
        if (lista) input = [input, h('datalist', { id: lista }, suggerimenti(c.suggerimenti).map((v) => h('option', { value: v })))];
      }
      inputs[c.key] = Array.isArray(input) ? input[0] : input;
      return h('div', { class: `campo${c.tipo === 'area' ? ' campo-largo' : ''}` },
        h('label', { class: 'campo-etichetta', for: id }, c.label, c.obbligatorio ? ' *' : ''), input);
    });

    // ---------- squadra e sponsor (valgono per tutte le maglie collegate) ----------
    const siglaInput = h('input', { class: 'campo-input', maxlength: 6, autocomplete: 'off',
      oninput: (e) => { squadra.sigla = e.target.value.toUpperCase() || null; cambia(); } });
    const caricaLogo = (destinazione, chiave) => h('input', { type: 'file', accept: 'image/svg+xml,image/png,image/jpeg,image/webp', hidden: true,
      onchange: async (e) => {
        const f = e.target.files[0];
        e.target.value = '';
        try {
          const { percorso, blob } = await preparaImmagine(f, 'img/loghi/caricati', destinazione().nome || chiave);
          inAttesa.set(percorso, blob);
          destinazione()[chiave] = percorso;
          cambia();
          aggiornaGruppi();
        } catch (err) { avviso(err.message, 'errore'); }
      } });
    const fileStemma = caricaLogo(() => squadra, 'stemma');
    const fileLogo = caricaLogo(() => sponsor, 'logo');
    const stemmaAzioni = h('div', { class: 'editor-azioni-mini' });
    const logoAzioni = h('div', { class: 'editor-azioni-mini' });
    const titoloSquadra = h('span');
    const titoloSponsor = h('span');

    function aggiornaGruppi() {
      titoloSquadra.textContent = squadra.nome || 'la squadra';
      titoloSponsor.textContent = sponsor.nome || 'lo sponsor';
      siglaInput.value = squadra.sigla || '';
      stemmaAzioni.replaceChildren(...[
        h('button', { class: 'bottone', type: 'button', disabled: !squadra.nome, onclick: () => fileStemma.click() }, squadra.stemma ? 'Sostituisci stemma' : 'Carica stemma'),
        squadra.stemma ? h('button', { class: 'bottone', type: 'button', onclick: () => { squadra.stemma = null; cambia(); aggiornaGruppi(); } }, 'Usa la sigla') : null,
        fileStemma].filter(Boolean));
      logoAzioni.replaceChildren(...[
        h('button', { class: 'bottone', type: 'button', disabled: !sponsor.nome, onclick: () => fileLogo.click() }, sponsor.logo ? 'Sostituisci logo' : 'Carica logo'),
        sponsor.logo ? h('button', { class: 'bottone', type: 'button', onclick: () => { sponsor.logo = null; cambia(); aggiornaGruppi(); } }, 'Rimuovi logo') : null,
        fileLogo].filter(Boolean));
    }

    const posizioneInput = h('input', { class: 'campo-input', type: 'number', min: 1, max: nuova ? maglie.length + 1 : maglie.length, value: posizione,
      oninput: (e) => { posizione = Number(e.target.value) || posizione; modificato = true; } });

    // ---------- salvataggio ----------
    const bottoneSalva = h('button', { class: 'bottone bottone-giallo', type: 'submit' }, nuova ? 'Attacca figurina' : 'Salva');

    async function salva(e) {
      e.preventDefault();
      errori.textContent = '';
      const mancanti = CAMPI.filter((c) => c.obbligatorio && !m[c.key]);
      if (mancanti.length) {
        errori.textContent = `Compila: ${mancanti.map((c) => c.label).join(', ')}`;
        inputs[mancanti[0].key].focus();
        return;
      }
      let dati;
      try {
        const grezzi = {};
        for (const c of CAMPI) grezzi[c.key] = m[c.key];
        for (const k of Object.keys(VISIVE_PREDEFINITE)) grezzi[k] = m[k];
        grezzi.immagine = m.immagine;
        grezzi.foto = m.foto;
        dati = validaMaglia(grezzi);
      } catch (err) {
        errori.textContent = err.message;
        return;
      }
      bottoneSalva.disabled = true;
      bottoneSalva.textContent = 'Salvataggio…';
      const id = m.id || nuovoId();
      const usati = [dati.immagine, ...dati.foto.map((f) => f.percorso), squadra.stemma, dati.sponsor_tecnico ? sponsor.logo : null];
      const file = [...inAttesa].filter(([p]) => usati.includes(p)).map(([percorso, contenuto]) => ({ percorso, contenuto }));
      const descrizione = `${dati.squadra} ${dati.tipo} ${dati.stagione}`;
      try {
        await store.salva(`${nuova ? 'Aggiunge' : 'Modifica'} ${descrizione}`, (d) => {
          const ora = new Date().toISOString().slice(0, 19) + 'Z';
          const idx = d.maglie.findIndex((x) => x.id === id);
          if (idx < 0 && !nuova) throw new Error('Questa maglia è stata eliminata nel frattempo.');
          const record = idx >= 0
            ? { ...d.maglie.splice(idx, 1)[0], ...dati, modificato: ora }
            : { id, ...dati, creato: ora, modificato: ora };
          const dove = nuova || posizione !== posizioneIniziale ? posizione - 1 : idx;
          d.maglie.splice(Math.max(0, Math.min(d.maglie.length, dove)), 0, record);

          // sigla e stemma della squadra, logo dello sponsor (condivisi tra le maglie)
          const sq = d.squadre.find((x) => x.nome.toLowerCase() === dati.squadra.toLowerCase());
          if (sq) Object.assign(sq, { sigla: squadra.sigla || null, stemma: squadra.stemma || null });
          else d.squadre.push({ nome: dati.squadra, sigla: squadra.sigla || null, stemma: squadra.stemma || null });
          if (dati.sponsor_tecnico) {
            const sp = d.sponsor.find((x) => x.nome.toLowerCase() === dati.sponsor_tecnico.toLowerCase());
            if (sp) sp.logo = sponsor.logo || null;
            else d.sponsor.push({ nome: dati.sponsor_tecnico, logo: sponsor.logo || null });
          }
          d.squadre.sort((x, y) => x.nome.localeCompare(y.nome, 'it'));
          d.sponsor.sort((x, y) => x.nome.localeCompare(y.nome, 'it'));
          return file;
        });
        modificato = false;
        chiudi();
        avviso(nuova ? 'Figurina attaccata e salvata su GitHub' : 'Modifiche salvate su GitHub');
      } catch (err) {
        errori.textContent = err.status === 401 ? 'Token non valido o scaduto: esci e accedi di nuovo.' : err.message;
      } finally {
        bottoneSalva.disabled = false;
        bottoneSalva.textContent = nuova ? 'Attacca figurina' : 'Salva';
      }
    }

    async function elimina() {
      const ok = await conferma({
        titolo: 'Staccare la figurina?',
        testo: `${m.squadra} ${m.tipo} ${m.stagione} verrà eliminata dall’archivio, insieme alla sua immagine.`,
        ok: 'Elimina', pericolo: true,
      });
      if (!ok) return;
      try {
        await store.salva(`Elimina ${m.squadra} ${m.tipo} ${m.stagione}`, (d) => {
          d.maglie = d.maglie.filter((x) => x.id !== m.id);
          return [];
        });
        modificato = false;
        chiudi();
        avviso('Figurina eliminata');
      } catch (err) {
        errori.textContent = err.message;
      }
    }

    // ---------- struttura ----------
    const pannello = h('form', { class: 'editor', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'editor-titolo', onsubmit: salva, novalidate: true },
      h('header', { class: 'editor-testa' },
        h('h2', { class: 'scritta-populista', id: 'editor-titolo' }, nuova ? 'Nuova figurina' : 'Modifica figurina'),
        h('button', { class: 'bottone', type: 'button', onclick: () => richiediChiusura(), 'aria-label': 'Chiudi editor' }, '✕')),
      h('div', { class: 'editor-corpo' },
        h('div', { class: 'editor-colonna-visiva' },
          anteprima,
          h('p', { class: 'editor-aiuto' }, 'Trascina la foto per spostarla, usa la rotella per lo zoom. Puoi anche rilasciare qui un file.'),
          h('div', { class: 'editor-azioni-mini' }, bottoneCarica, bottoneRimuovi, inputFile, statoCarica),
          h('fieldset', { class: 'editor-gruppo' },
            h('legend', {}, 'Impostazioni della figurina'),
            controlliVisivi,
            h('label', { class: 'campo' }, h('span', { class: 'campo-etichetta' }, 'Adattamento'), adatta),
            h('label', { class: 'editor-spunta' }, mostraPrezzo, h('span', {}, 'Mostra il prezzo sulla figurina')),
            h('div', { class: 'editor-azioni-mini' }, ripristina)),
          h('fieldset', { class: 'editor-gruppo' },
            h('legend', {}, 'Fotografie aggiuntive'),
            h('p', { class: 'editor-aiuto' }, 'Retro, stemma, sponsor, etichette, dettagli: compaiono solo nel dettaglio della figurina. La foto principale resta quella dell’album.'),
            listaFoto,
            h('div', { class: 'editor-azioni-mini' }, bottoneAggiungiFoto, statoFoto, inputFoto, inputSostituisci),
            h('datalist', { id: idDidascalie }, OPZIONI.didascalie.map((v) => h('option', { value: v }))))),
        h('div', { class: 'editor-colonna-dati' },
          h('fieldset', { class: 'editor-gruppo' },
            h('legend', {}, 'Dati della maglia'),
            h('div', { class: 'editor-griglia' }, campiDati)),
          h('fieldset', { class: 'editor-gruppo' },
            h('legend', {}, 'Squadra e sponsor'),
            h('p', { class: 'editor-aiuto' }, 'Sigla, stemma e logo valgono per tutte le maglie di ', titoloSquadra, ' / ', titoloSponsor, '.'),
            h('div', { class: 'editor-griglia' },
              h('label', { class: 'campo' }, h('span', { class: 'campo-etichetta' }, 'Sigla squadra'), siglaInput),
              h('div', { class: 'campo' }, h('span', { class: 'campo-etichetta' }, 'Stemma squadra'), stemmaAzioni),
              h('div', { class: 'campo' }, h('span', { class: 'campo-etichetta' }, 'Logo sponsor tecnico'), logoAzioni),
              h('label', { class: 'campo' }, h('span', { class: 'campo-etichetta' }, 'Posizione a parità di data di acquisto'), posizioneInput))),
          errori)),
      h('footer', { class: 'editor-piede' },
        nuova ? null : h('button', { class: 'bottone bottone-pericolo', type: 'button', onclick: elimina }, 'Elimina'),
        h('span', { class: 'spazio' }),
        h('button', { class: 'bottone', type: 'button', onclick: () => richiediChiusura() }, 'Annulla'),
        bottoneSalva));

    async function richiediChiusura() {
      if (modificato && !(await conferma({ titolo: 'Modifiche non salvate', testo: 'Chiudere senza salvare?', ok: 'Chiudi', pericolo: true }))) return;
      modificato = false;
      chiudi();
    }

    aggiornaGruppi();
    disegnaFoto();
    disegnaAnteprima();
    modificato = false;
    const chiudiModale = apriModale(pannello, { classe: 'modale-laterale' });
    // Esc o clic fuori passano dalla conferma se ci sono modifiche.
    const sfondo = pannello.parentElement;
    let chiusa = false;
    const chiudi = () => { if (!chiusa) { chiusa = true; chiudiModale(); } };
    sfondo.addEventListener('mousedown', (e) => {
      if (e.target === sfondo && modificato) { e.stopImmediatePropagation(); richiediChiusura(); }
    }, { capture: true });
    pannello.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modificato) { e.stopPropagation(); e.preventDefault(); richiediChiusura(); }
    });
  }

  Object.assign(AP, { apriEditor });
})(window.AP = window.AP || {});
