// Menu di selezione nello stile del sito.
// Il menu nativo dei <select> è disegnato dal sistema e non si può personalizzare
// (soprattutto su Safari). Ogni <select> del sito viene quindi affiancato da un
// bottone con un elenco proprio; il <select> resta nel DOM, nascosto, e continua
// a custodire il valore e a lanciare l'evento "change": il resto del codice non cambia.
(function (AP) {
  'use strict';

  const { h } = AP;
  const descrittoreValore = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
  const descrittoreIndice = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'selectedIndex');
  let aperto = null; // { select, bottone, elenco, chiudi }
  let uid = 0;

  const testoScelto = (select) => select.options[select.selectedIndex]?.textContent || '';

  function chiudiAperto(rimettiFuoco) {
    if (aperto) aperto.chiudi(rimettiFuoco);
  }

  function apri(select, bottone) {
    if (aperto?.select === select) { chiudiAperto(true); return; }
    chiudiAperto(false);

    const opzioni = [...select.options];
    let attivo = Math.max(0, select.selectedIndex);
    const idBase = `selezione-${++uid}`;

    const voci = opzioni.map((o, i) => h('li', {
      id: `${idBase}-${i}`,
      class: 'selezione-voce',
      role: 'option',
      'aria-selected': String(i === select.selectedIndex),
      'aria-disabled': o.disabled ? 'true' : null,
      onpointermove: () => evidenzia(i),
      onclick: (e) => { e.preventDefault(); scegli(i); },
    }, o.textContent));

    const elenco = h('ul', {
      class: 'selezione-elenco', role: 'listbox', tabindex: '-1',
      'aria-label': bottone.getAttribute('aria-label') || null,
      onkeydown: tastiera,
    }, voci);
    document.body.append(elenco);

    function posiziona() {
      const r = bottone.getBoundingClientRect();
      elenco.style.minWidth = `${r.width}px`;
      elenco.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - elenco.offsetWidth - 8))}px`;
      const sotto = window.innerHeight - r.bottom;
      // si apre verso l'alto se sotto non c'è spazio
      if (sotto < Math.min(elenco.scrollHeight, 280) + 12 && r.top > sotto) {
        elenco.style.top = '';
        elenco.style.bottom = `${window.innerHeight - r.top + 6}px`;
        elenco.style.maxHeight = `${r.top - 16}px`;
      } else {
        elenco.style.bottom = '';
        elenco.style.top = `${r.bottom + 6}px`;
        elenco.style.maxHeight = `${sotto - 16}px`;
      }
    }

    function evidenzia(i, scorri) {
      if (opzioni[i]?.disabled) return;
      voci[attivo]?.classList.remove('attiva');
      attivo = i;
      voci[i].classList.add('attiva');
      elenco.setAttribute('aria-activedescendant', voci[i].id);
      if (scorri) voci[i].scrollIntoView({ block: 'nearest' });
    }

    function scegli(i) {
      if (opzioni[i]?.disabled) return;
      const cambiato = select.selectedIndex !== i;
      descrittoreIndice.set.call(select, i);
      aggiornaBottone(select);
      chiudi(true);
      if (cambiato) select.dispatchEvent(new Event('change', { bubbles: true }));
    }

    function sposta(da, passo) {
      let i = da;
      do { i += passo; } while (opzioni[i]?.disabled);
      return opzioni[i] ? i : da;
    }

    let cercato = '';
    let azzeraCerca = null;
    function tastiera(e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); evidenzia(sposta(attivo, 1), true); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); evidenzia(sposta(attivo, -1), true); }
      else if (e.key === 'Home') { e.preventDefault(); evidenzia(sposta(-1, 1), true); }
      else if (e.key === 'End') { e.preventDefault(); evidenzia(sposta(opzioni.length, -1), true); }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); scegli(attivo); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); chiudi(true); }
      else if (e.key === 'Tab') { chiudi(false); }
      else if (e.key.length === 1) {
        // digitando si salta alla voce che inizia con quelle lettere
        cercato += e.key.toLowerCase();
        clearTimeout(azzeraCerca);
        azzeraCerca = setTimeout(() => { cercato = ''; }, 600);
        const i = opzioni.findIndex((o) => !o.disabled && o.textContent.toLowerCase().startsWith(cercato));
        if (i >= 0) evidenzia(i, true);
      }
    }

    function fuori(e) {
      if (!elenco.contains(e.target) && !bottone.contains(e.target)) chiudi(false);
    }
    function suScorrimento(e) {
      if (!elenco.contains(e.target)) chiudi(false);
    }

    function chiudi(rimettiFuoco) {
      if (aperto?.elenco !== elenco) return;
      aperto = null;
      elenco.remove();
      bottone.setAttribute('aria-expanded', 'false');
      document.removeEventListener('pointerdown', fuori, true);
      window.removeEventListener('resize', posiziona);
      document.removeEventListener('scroll', suScorrimento, true);
      if (rimettiFuoco) bottone.focus({ preventScroll: true });
    }

    aperto = { select, bottone, elenco, chiudi };
    bottone.setAttribute('aria-expanded', 'true');
    posiziona();
    evidenzia(attivo, true);
    elenco.focus({ preventScroll: true });
    document.addEventListener('pointerdown', fuori, true);
    window.addEventListener('resize', posiziona);
    document.addEventListener('scroll', suScorrimento, true);
  }

  function aggiornaBottone(select) {
    const b = select._bottoneSelezione;
    if (b) b.querySelector('.selezione-testo').textContent = testoScelto(select);
  }

  function potenzia(select) {
    if (select._bottoneSelezione || select.multiple || select.size > 1) return;
    const bottone = h('button', {
      type: 'button',
      class: `${select.className} selezione-bottone`.trim(),
      'aria-haspopup': 'listbox',
      'aria-expanded': 'false',
      'aria-label': select.getAttribute('aria-label'),
      disabled: select.disabled || null,
      onclick: () => apri(select, bottone),
      onkeydown: (e) => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); apri(select, bottone); }
      },
    }, h('span', { class: 'selezione-testo' }));

    // l'etichetta <label for="…"> deve puntare al bottone, non al select nascosto
    if (select.id) {
      bottone.id = select.id;
      select.id = `${select.id}-nativo`;
    }
    select._bottoneSelezione = bottone;
    select.classList.add('selezione-nativa');
    select.tabIndex = -1;
    select.setAttribute('aria-hidden', 'true');
    select.before(bottone);

    // se il codice cambia il valore (es. l'editor che si riempie), il bottone si aggiorna
    Object.defineProperty(select, 'value', {
      configurable: true,
      get() { return descrittoreValore.get.call(this); },
      set(v) { descrittoreValore.set.call(this, v); aggiornaBottone(this); },
    });
    Object.defineProperty(select, 'selectedIndex', {
      configurable: true,
      get() { return descrittoreIndice.get.call(this); },
      set(v) { descrittoreIndice.set.call(this, v); aggiornaBottone(this); },
    });
    select.addEventListener('change', () => aggiornaBottone(select));
    aggiornaBottone(select);
  }

  let richiesto = false;
  function potenziaTutti() {
    if (richiesto) return;
    richiesto = true;
    queueMicrotask(() => {
      richiesto = false;
      document.querySelectorAll('select:not(.selezione-nativa)').forEach(potenzia);
      // un menu aperto il cui select è stato tolto dalla pagina si chiude
      if (aperto && !aperto.select.isConnected) chiudiAperto(false);
    });
  }

  function avvia() {
    potenziaTutti();
    new MutationObserver(potenziaTutti).observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', avvia);
  else avvia();
})(window.AP = window.AP || {});
