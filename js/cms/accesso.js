// Accesso al CMS (#/accesso): non collegato dalla navigazione pubblica.
// Ci si autentica con un token GitHub che abbia permesso di scrittura sul repository.
(function (AP) {
  'use strict';
  const { h, store } = AP;

  function vistaAccesso(radice, { naviga }) {
    const { admin, sessione } = store.get();
    const pred = AP.github.repoPredefinito();
    const errore = h('p', { class: 'accesso-errore', role: 'alert' });
    const repo = h('input', { class: 'campo-input', name: 'repo', value: pred.repo, placeholder: 'utente/nome-repository', autocomplete: 'off', spellcheck: 'false', required: true });
    const branch = h('input', { class: 'campo-input', name: 'branch', value: pred.branch, autocomplete: 'off', spellcheck: 'false', required: true });
    const token = h('input', { class: 'campo-input', type: 'password', name: 'token', autocomplete: 'current-password', spellcheck: 'false', required: true, autofocus: true });
    const ricorda = h('input', { type: 'checkbox', name: 'ricorda' });
    const invia = h('button', { class: 'bottone bottone-giallo', type: 'submit' }, 'Entra');

    const modulo = h('form', {
      class: 'accesso',
      onsubmit: async (e) => {
        e.preventDefault();
        errore.textContent = '';
        invia.disabled = true;
        invia.textContent = 'Verifica…';
        try {
          await store.accedi({ repo: repo.value.trim(), branch: branch.value.trim() || 'main', token: token.value.trim() }, ricorda.checked);
          naviga('/');
        } catch (err) {
          errore.textContent = err.message;
        } finally {
          invia.disabled = false;
          invia.textContent = 'Entra';
        }
      },
    },
      h('h2', { class: 'scritta-populista' }, 'Area riservata'),
      admin
        ? [h('p', {}, `Sei collegato a ${sessione.repo} (${sessione.branch}).`),
          h('div', { class: 'accesso-azioni' }, h('a', { class: 'bottone bottone-giallo', href: '#/' }, 'Torna all’album'))]
        : [
          h('p', {}, 'Le modifiche vengono salvate nel repository GitHub del sito. Serve un token con permesso di scrittura.'),
          h('label', { class: 'campo' }, h('span', { class: 'campo-etichetta' }, 'Repository'), repo),
          h('label', { class: 'campo' }, h('span', { class: 'campo-etichetta' }, 'Branch'), branch),
          h('label', { class: 'campo' }, h('span', { class: 'campo-etichetta' }, 'Token GitHub'), token),
          h('label', { class: 'editor-spunta' }, ricorda, h('span', {}, 'Ricorda su questo dispositivo')),
          errore,
          h('div', { class: 'accesso-azioni' }, invia),
          h('details', { class: 'accesso-aiuto' },
            h('summary', {}, 'Come creo il token?'),
            h('ol', {},
              h('li', {}, 'GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token.'),
              h('li', {}, 'Repository access: «Only select repositories» e scegli solo il repository del sito.'),
              h('li', {}, 'Permissions → Repository permissions → Contents: «Read and write».'),
              h('li', {}, 'Copia il token e incollalo qui. Non condividerlo con nessuno.'))),
        ]);

    radice.replaceChildren(h('div', { class: 'pagina-accesso' }, h('div', { class: 'slot accesso-slot' }, modulo)));
    setTimeout(() => token.focus(), 0);
  }

  Object.assign(AP, { vistaAccesso });
})(window.AP = window.AP || {});
