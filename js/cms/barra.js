// Barra della modalità modifica: visibile solo dopo l'accesso.
// Include esportazione e importazione di un backup completo (dati, impostazioni, immagini).
(function (AP) {
  'use strict';
  const { h, avviso, conferma, store } = AP;

  function blobADataUrl(blob) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = reject;
      r.readAsDataURL(blob);
    });
  }
  async function dataUrlABlob(url) {
    return (await fetch(url)).blob();
  }

  async function esporta() {
    const { maglie, squadre, sponsor } = store.get();
    const dati = { formato: 'ap-football-archive', versione: 2, maglie, squadre, sponsor };
    const percorsi = new Set([...maglie.map((m) => m.immagine), ...maglie.flatMap((m) => (m.foto || []).map((f) => f.percorso)), ...squadre.map((s) => s.stemma), ...sponsor.map((s) => s.logo)].filter(Boolean));
    const immagini = {};
    let mancanti = 0;
    for (const p of percorsi) {
      try {
        const res = await fetch(store.risolvi(p));
        if (!res.ok) throw new Error();
        immagini[p] = await blobADataUrl(await res.blob());
      } catch {
        mancanti++;
      }
    }
    const backup = { ...dati, esportato: new Date().toISOString(), immagini };
    const url = URL.createObjectURL(new Blob([JSON.stringify(backup)], { type: 'application/json' }));
    const a = h('a', { href: url, download: `ap-football-archive-${new Date().toISOString().slice(0, 10)}.json` });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    avviso(mancanti ? `Backup esportato (${mancanti} immagini non incluse: aprendo il sito dal disco il browser non le può leggere)` : 'Backup esportato');
  }

  async function importa(file) {
    let backup;
    try {
      backup = JSON.parse(await file.text());
      if (backup.formato !== 'ap-football-archive' || !Array.isArray(backup.maglie)) throw new Error();
    } catch {
      avviso('File di backup non riconosciuto', 'errore');
      return;
    }
    const ok = await conferma({
      titolo: 'Importa backup',
      testo: `«${file.name}» (${backup.maglie.length} maglie) sostituirà l’intera collezione attuale. Continuare?`,
      ok: 'Importa',
      pericolo: true,
    });
    if (!ok) return;
    try {
      const maglie = backup.maglie.map((m) => ({ ...m, ...AP.validaMaglia(m), id: /^[a-f0-9]{8,64}$/.test(m.id || '') ? m.id : AP.nuovoId() }));
      const sicuro = (p) => typeof p === 'string' && AP.PERCORSO_IMMAGINE.test(p);
      const file = [];
      for (const [p, url] of Object.entries(backup.immagini || {})) {
        if (sicuro(p) && /^data:image\//.test(url)) file.push({ percorso: p, contenuto: await dataUrlABlob(url) });
      }
      const pulisci = (x, k) => ({ ...x, [k]: sicuro(x[k]) ? x[k] : null });
      await store.salva(`Importa backup (${maglie.length} maglie)`, (d) => {
        d.maglie = maglie.map((m) => (sicuro(m.immagine) ? m : { ...m, immagine: null }));
        d.squadre = (backup.squadre || []).map((s) => pulisci(s, 'stemma'));
        d.sponsor = (backup.sponsor || []).map((s) => pulisci(s, 'logo'));
        return file;
      });
      for (const f of file) store.registraAnteprima(f.percorso, f.contenuto);
      avviso(`Importate ${maglie.length} maglie`);
    } catch (err) {
      avviso(err.message, 'errore');
    }
  }

  function barraCms({ naviga }) {
    const fileImport = h('input', {
      type: 'file', accept: '.json,application/json', hidden: true,
      onchange: (e) => {
        const f = e.target.files[0];
        e.target.value = '';
        if (f) importa(f);
      },
    });
    const { sessione } = store.get();
    return h('div', { class: 'barra-cms', role: 'region', 'aria-label': 'Modalità modifica' },
      h('span', { class: 'barra-cms-titolo' }, 'Modalità modifica'),
      h('span', { class: 'barra-cms-aiuto' }, `${sessione.repo} · clicca una figurina per modificarla`),
      h('div', { class: 'barra-cms-azioni' },
        h('button', { class: 'bottone bottone-giallo', type: 'button', onclick: () => AP.apriEditor(null) }, '+ Nuova figurina'),
        h('button', { class: 'bottone', type: 'button', onclick: () => esporta().catch((e) => avviso(e.message, 'errore')) }, 'Esporta'),
        h('button', { class: 'bottone', type: 'button', onclick: () => fileImport.click() }, 'Importa'),
        h('button', { class: 'bottone', type: 'button', onclick: () => { store.esci(); naviga('/'); } }, 'Esci'),
        fileImport));
  }

  Object.assign(AP, { barraCms });
})(window.AP = window.AP || {});
