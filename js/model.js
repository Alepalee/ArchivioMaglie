// Campi della scheda maglia, nell'ordine della tabella "Collezione" (Screenshot 2),
// seguiti dai campi aggiuntivi usati per filtri e statistiche.
(function (AP) {
  'use strict';

  const CAMPI = [
    { key: 'squadra', label: 'Squadra', tipo: 'testo', obbligatorio: true, suggerimenti: 'squadre' },
    { key: 'tipo', label: 'Tipo di maglia', tipo: 'selezione', obbligatorio: true, opzioni: 'tipi' },
    { key: 'stagione', label: 'Stagione', tipo: 'testo', obbligatorio: true, placeholder: 'es. 2024-25' },
    { key: 'anno_acquisto', label: 'Anno acquisto', tipo: 'anno' },
    { key: 'sponsor_tecnico', label: 'Sponsor tecnico', tipo: 'testo', suggerimenti: 'sponsor' },
    { key: 'versione', label: 'Versione', tipo: 'selezione', opzioni: 'versioni' },
    { key: 'condizione', label: 'Condizione', tipo: 'selezione', opzioni: 'condizioni' },
    { key: 'costo', label: 'Costo di acquisto', tipo: 'euro' },
    { key: 'metodo_acquisto', label: 'Metodo di acquisto', tipo: 'testo', suggerimenti: 'metodi' },
    { key: 'campionato', label: 'Campionato', tipo: 'testo', suggerimenti: 'campionati' },
    { key: 'data_acquisto', label: 'Data di acquisto', tipo: 'data' },
    { key: 'note', label: 'Note', tipo: 'area' },
  ];

  const OPZIONI = {
    tipi: ['Home', 'Away', 'Third', 'Fourth', 'Portiere', 'Speciale', 'Pre-match', 'Training'],
    versioni: ['Authentic', 'Replica'],
    condizioni: ['Nuova con etichetta', 'Nuova', 'Usata', 'Ottima', 'Buona', 'Discreta', 'Usurata'],
    metodi: ['Negozio ufficiale', 'Store online', 'Store fisico', 'Vinted', 'eBay', 'Mercatino', 'Regalo', 'Scambio'],
    didascalie: ['Retro', 'Stemma', 'Sponsor', 'Etichetta interna', 'Colletto', 'Maniche', 'Dettaglio'],
    campionati: ['Serie A', 'Serie B', 'Serie C', 'Serie D', 'Premier League', 'LaLiga', 'Bundesliga', 'Ligue 1', 'Squadre FIFA'],
  };

  const VISIVE_PREDEFINITE = {
    img_zoom: 1, img_x: 0, img_y: 0, img_ruota: 0, img_adatta: 'contain', mostra_prezzo: 1,
  };

  function nuovaMaglia() {
    const m = { id: null, immagine: null, foto: [], ...VISIVE_PREDEFINITE };
    for (const c of CAMPI) m[c.key] = null;
    return m;
  }

  // ---------- validazione e normalizzazione ----------
  const PERCORSO_IMMAGINE = /^img\/[a-z0-9_\-/]+\.(jpg|png|webp|gif|svg|avif)$/;
  const MAX_FOTO = 24;
  const LIMITI_VISIVI = { img_zoom: [0.3, 4, 1], img_x: [-100, 100, 0], img_y: [-100, 100, 0], img_ruota: [-20, 20, 0] };
  const LUNGHEZZE = { squadra: 80, tipo: 40, stagione: 20, sponsor_tecnico: 60, versione: 40, condizione: 60, metodo_acquisto: 80, campionato: 80, note: 2000 };

  // "2024-25", "2024/2025", "2024–25" -> "2024-25"; "2026" -> "2026"
  function normalizzaStagione(v) {
    const m = /^\s*(\d{4})(?:\s*[-–/]\s*(\d{2}|\d{4}))?\s*$/.exec(v || '');
    if (!m) return v;
    return m[2] ? `${m[1]}-${m[2].slice(-2)}` : m[1];
  }

  function validaMaglia(dati) {
    const out = {};
    for (const [k, max] of Object.entries(LUNGHEZZE)) {
      let v = dati[k];
      v = v === null || v === undefined ? '' : String(v).replace(/\s+/g, ' ').trim();
      if (v.length > max) throw new Error(`${k}: massimo ${max} caratteri`);
      out[k] = v || null;
    }
    if (out.note && dati.note) out.note = String(dati.note).trim().slice(0, 2000);
    const mancanti = CAMPI.filter((c) => c.obbligatorio && !out[c.key]);
    if (mancanti.length) throw new Error(`Compila: ${mancanti.map((c) => c.label).join(', ')}`);
    out.stagione = normalizzaStagione(out.stagione);

    if (dati.costo === null || dati.costo === undefined || dati.costo === '') out.costo = null;
    else {
      const c = Math.round(Number(String(dati.costo).replace(',', '.')) * 100) / 100;
      if (!Number.isFinite(c) || c < 0) throw new Error('Costo non valido');
      out.costo = c;
    }
    out.data_acquisto = null;
    if (dati.data_acquisto) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dati.data_acquisto) || Number.isNaN(Date.parse(dati.data_acquisto))) throw new Error('Data di acquisto non valida');
      out.data_acquisto = dati.data_acquisto;
    }
    if (dati.anno_acquisto === null || dati.anno_acquisto === undefined || dati.anno_acquisto === '') out.anno_acquisto = null;
    else {
      const a = Number(dati.anno_acquisto);
      if (!Number.isInteger(a) || a < 1900 || a > 2100) throw new Error('Anno di acquisto non valido');
      out.anno_acquisto = a;
    }
    // La data completa, se presente, determina l'anno: niente valori discordanti.
    if (out.data_acquisto) out.anno_acquisto = Number(out.data_acquisto.slice(0, 4));

    out.immagine = dati.immagine || null;
    // Fotografie aggiuntive (retro, dettagli…): visibili solo nel dettaglio della figurina.
    out.foto = (Array.isArray(dati.foto) ? dati.foto : [])
      .filter((f) => f && PERCORSO_IMMAGINE.test(f.percorso || ''))
      .slice(0, MAX_FOTO)
      .map((f) => ({ percorso: f.percorso, didascalia: String(f.didascalia || '').trim().slice(0, 60) || null }));
    for (const [k, [lo, hi, def]] of Object.entries(LIMITI_VISIVI)) {
      const v = Number(dati[k] ?? def);
      out[k] = Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : def;
    }
    out.img_adatta = dati.img_adatta === 'cover' ? 'cover' : 'contain';
    out.mostra_prezzo = dati.mostra_prezzo === 0 || dati.mostra_prezzo === false ? 0 : 1;
    return out;
  }

  function slug(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'file';
  }

  function nuovoId() {
    const b = new Uint8Array(16);
    crypto.getRandomValues(b);
    return [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  }

  Object.assign(AP, { CAMPI, OPZIONI, VISIVE_PREDEFINITE, PERCORSO_IMMAGINE, MAX_FOTO, nuovaMaglia, validaMaglia, normalizzaStagione, slug, nuovoId });
})(window.AP = window.AP || {});
