// Preparazione delle immagini: le foto molto grandi vengono ridimensionate nel
// browser (lato lungo max 2000 px). Il file viene caricato su GitHub solo al salvataggio.
(function (AP) {
  'use strict';

  const LATO_MAX = 2000;
  const ESTENSIONI = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/svg+xml': 'svg', 'image/avif': 'avif' };

  function caricaBitmap(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => resolve({ img, url });
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Immagine non leggibile')); };
      img.src = url;
    });
  }

  async function riduci(file) {
    if (['image/svg+xml', 'image/gif', 'image/avif'].includes(file.type)) return file;
    const { img, url } = await caricaBitmap(file);
    try {
      const lato = Math.max(img.naturalWidth, img.naturalHeight);
      if (lato <= LATO_MAX && file.size < 3 * 1024 * 1024) return file;
      const k = Math.min(1, LATO_MAX / lato);
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k);
      c.height = Math.round(img.naturalHeight * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      const tipo = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
      return await new Promise((resolve) => c.toBlob(resolve, tipo, 0.9));
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  // Gli SVG caricati vengono ripuliti da script e gestori di eventi.
  async function ripulisciSvg(file) {
    const doc = new DOMParser().parseFromString(await file.text(), 'image/svg+xml');
    if (doc.querySelector('parsererror') || doc.documentElement.nodeName.toLowerCase() !== 'svg') throw new Error('SVG non valido');
    doc.querySelectorAll('script, foreignObject').forEach((n) => n.remove());
    doc.querySelectorAll('*').forEach((el) => {
      for (const a of [...el.attributes]) {
        if (/^on/i.test(a.name) || (/href$/i.test(a.name) && /^\s*(javascript|data|https?):/i.test(a.value))) el.removeAttribute(a.name);
      }
    });
    return new Blob([new XMLSerializer().serializeToString(doc)], { type: 'image/svg+xml' });
  }

  /**
   * Prepara un file scelto dall'utente.
   * cartella: 'img/maglie' o 'img/loghi/caricati'; nome: base leggibile del file.
   * Restituisce { percorso, blob } e registra l'anteprima locale.
   */
  async function preparaImmagine(file, cartella, nome) {
    if (!file) throw new Error('Nessun file selezionato');
    const ext = ESTENSIONI[file.type];
    if (!ext) throw new Error('Formato non supportato: usa JPG, PNG, WEBP, AVIF, GIF o SVG');
    if (file.size > 25 * 1024 * 1024) throw new Error('Immagine troppo grande (max 25 MB)');
    let blob = ext === 'svg' ? await ripulisciSvg(file) : await riduci(file);
    const estensione = blob.type === 'image/jpeg' ? 'jpg' : ext;
    const percorso = `${cartella}/${AP.slug(nome)}-${AP.nuovoId().slice(0, 6)}.${estensione}`;
    AP.store.registraAnteprima(percorso, blob);
    return { percorso, blob };
  }

  Object.assign(AP, { preparaImmagine });
})(window.AP = window.AP || {});
