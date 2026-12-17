// Collegamento a GitHub: il repository è il "backend" dell'archivio.
// Ogni salvataggio del CMS diventa un commit. GitHub accetta solo token con
// permesso di scrittura sul repository: chi visita il sito non può modificare nulla.
(function (AP) {
  'use strict';

  const API = 'https://api.github.com';
  const CHIAVE = 'ap_github';

  // ---------- sessione (token salvato solo su questo dispositivo) ----------
  function leggiSessione() {
    try {
      return JSON.parse(sessionStorage.getItem(CHIAVE) || localStorage.getItem(CHIAVE) || 'null');
    } catch {
      return null;
    }
  }

  function salvaSessione(s, ricorda) {
    esci();
    (ricorda ? localStorage : sessionStorage).setItem(CHIAVE, JSON.stringify(s));
  }

  function esci() {
    sessionStorage.removeItem(CHIAVE);
    localStorage.removeItem(CHIAVE);
  }

  // Repository proposto nel modulo di accesso: da config.js o dall'indirizzo *.github.io.
  function repoPredefinito() {
    const cfg = window.ARCHIVIO_CONFIG || {};
    if (cfg.repo) return { repo: cfg.repo, branch: cfg.branch || 'main' };
    const host = location.hostname;
    if (host.endsWith('.github.io')) {
      const owner = host.split('.')[0];
      const primo = location.pathname.split('/').filter(Boolean)[0];
      return { repo: `${owner}/${primo || host}`, branch: cfg.branch || 'main' };
    }
    return { repo: '', branch: cfg.branch || 'main' };
  }

  // ---------- chiamate API ----------
  async function chiama(sessione, metodo, percorso, corpo) {
    const res = await fetch(API + percorso, {
      method: metodo,
      cache: 'no-store',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${sessione.token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(corpo ? { 'Content-Type': 'application/json' } : {}),
      },
      body: corpo ? JSON.stringify(corpo) : undefined,
    });
    if (res.ok) return res.status === 204 ? null : res.json();
    let msg = '';
    try { msg = (await res.json()).message || ''; } catch { /* nessun corpo */ }
    const err = new Error(
      res.status === 401 ? 'Token non valido o scaduto.'
        : res.status === 403 ? 'Il token non ha i permessi necessari (serve «Contents: Read and write»).'
          : res.status === 404 ? 'Repository o branch non trovato, oppure il token non vi ha accesso.'
            : res.status === 409 || res.status === 422 ? 'Il repository è cambiato nel frattempo.'
              : `Errore GitHub ${res.status}${msg ? `: ${msg}` : ''}`);
    err.status = res.status;
    throw err;
  }

  const repoPath = (s) => `/repos/${s.repo.split('/').map(encodeURIComponent).join('/')}`;

  async function verifica(sessione) {
    if (!/^[\w.-]+\/[\w.-]+$/.test(sessione.repo)) throw new Error('Scrivi il repository nella forma utente/nome-repository.');
    const repo = await chiama(sessione, 'GET', repoPath(sessione));
    if (!repo.permissions?.push) {
      const e = new Error('Questo token può leggere il repository ma non modificarlo.');
      e.status = 403;
      throw e;
    }
    await chiama(sessione, 'GET', `${repoPath(sessione)}/git/ref/heads/${encodeURIComponent(sessione.branch)}`);
    return true;
  }

  // ---------- codifica ----------
  function base64DaByte(bytes) {
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  }
  async function base64(contenuto) {
    if (typeof contenuto === 'string') return base64DaByte(new TextEncoder().encode(contenuto));
    return base64DaByte(new Uint8Array(await contenuto.arrayBuffer()));
  }
  function testoDaBase64(b64) {
    const bin = atob(b64.replace(/\s/g, ''));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  }

  // ---------- lettura e scrittura ----------
  async function leggiFile(sessione, percorso) {
    const r = await chiama(sessione, 'GET',
      `${repoPath(sessione)}/contents/${percorso.split('/').map(encodeURIComponent).join('/')}?ref=${encodeURIComponent(sessione.branch)}`);
    if (r.content) return testoDaBase64(r.content);
    // file oltre 1 MB: si legge tramite blob
    const blob = await chiama(sessione, 'GET', `${repoPath(sessione)}/git/blobs/${r.sha}`);
    return testoDaBase64(blob.content);
  }

  async function esiste(sessione, percorso) {
    try {
      await chiama(sessione, 'GET', `${repoPath(sessione)}/contents/${percorso.split('/').map(encodeURIComponent).join('/')}?ref=${encodeURIComponent(sessione.branch)}`);
      return true;
    } catch (e) {
      if (e.status === 404) return false;
      throw e;
    }
  }

  /**
   * Un unico commit con tutti i file modificati: o va tutto a buon fine o non cambia nulla.
   * scrivi: [{ percorso, contenuto: string|Blob }], elimina: [percorso]
   */
  async function commit(sessione, messaggio, { scrivi = [], elimina = [] }) {
    const base = repoPath(sessione);
    const ref = await chiama(sessione, 'GET', `${base}/git/ref/heads/${encodeURIComponent(sessione.branch)}`);
    const padre = ref.object.sha;
    const commitPadre = await chiama(sessione, 'GET', `${base}/git/commits/${padre}`);

    const voci = [];
    for (const f of scrivi) {
      const blob = await chiama(sessione, 'POST', `${base}/git/blobs`, { content: await base64(f.contenuto), encoding: 'base64' });
      voci.push({ path: f.percorso, mode: '100644', type: 'blob', sha: blob.sha });
    }
    for (const p of elimina) {
      if (await esiste(sessione, p)) voci.push({ path: p, mode: '100644', type: 'blob', sha: null });
    }
    const albero = await chiama(sessione, 'POST', `${base}/git/trees`, { base_tree: commitPadre.tree.sha, tree: voci });
    const nuovo = await chiama(sessione, 'POST', `${base}/git/commits`, { message: messaggio, tree: albero.sha, parents: [padre] });
    await chiama(sessione, 'PATCH', `${base}/git/refs/heads/${encodeURIComponent(sessione.branch)}`, { sha: nuovo.sha, force: false });
    return nuovo.sha;
  }

  AP.github = { leggiSessione, salvaSessione, esci, repoPredefinito, verifica, leggiFile, commit };
})(window.AP = window.AP || {});
