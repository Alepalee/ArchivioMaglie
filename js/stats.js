// Calcolo delle statistiche a partire dai soli dati delle maglie.
// I valori mancanti vengono esclusi dai calcoli in cui non hanno senso e conteggiati a parte.
(function (AP) {
  'use strict';

  const presente = (v) => v !== null && v !== undefined && v !== '';

  function distribuzione(maglie, chiave) {
    const conteggi = new Map();
    let mancanti = 0;
    for (const m of maglie) {
      const v = m[chiave];
      if (!presente(v)) { mancanti++; continue; }
      conteggi.set(v, (conteggi.get(v) || 0) + 1);
    }
    const base = maglie.length - mancanti;
    const voci = [...conteggi].map(([nome, n]) => ({ nome, n, quota: base ? n / base : 0 }))
      .sort((a, b) => b.n - a.n || String(a.nome).localeCompare(String(b.nome), 'it'));
    return { voci, base, mancanti, totale: maglie.length };
  }

  function prezzi(maglie) {
    const conPrezzo = maglie.filter((m) => presente(m.costo));
    const valori = conPrezzo.map((m) => m.costo).sort((a, b) => a - b);
    if (!valori.length) return { n: 0, mancanti: maglie.length };
    const somma = valori.reduce((a, b) => a + b, 0);
    const meta = Math.floor(valori.length / 2);
    const mediana = valori.length % 2 ? valori[meta] : (valori[meta - 1] + valori[meta]) / 2;
    const max = valori[valori.length - 1];
    const min = valori[0];
    return {
      n: valori.length,
      mancanti: maglie.length - valori.length,
      media: somma / valori.length,
      mediana,
      max,
      min,
      totale: somma,
      piuCare: conPrezzo.filter((m) => m.costo === max),
      menoCare: conPrezzo.filter((m) => m.costo === min),
    };
  }

  function panoramica(maglie) {
    const p = prezzi(maglie);
    return {
      totale: maglie.length,
      squadre: new Set(maglie.map((m) => m.squadra?.toLowerCase()).filter(Boolean)).size,
      sponsor: new Set(maglie.map((m) => m.sponsor_tecnico?.toLowerCase()).filter(Boolean)).size,
      prezzi: p,
    };
  }

  // Fasce di prezzo di 25€, con lo 0 separato (maglie ricevute in regalo o senza costo).
  function fascePrezzo(maglie, ampiezza = 25) {
    const valori = maglie.map((m) => m.costo).filter(presente);
    if (!valori.length) return [];
    const max = Math.max(...valori);
    const fasce = [];
    if (valori.some((v) => v === 0)) fasce.push({ nome: '0€', da: 0, a: 0, n: 0 });
    for (let da = 0; da < Math.max(max, 1); da += ampiezza) {
      fasce.push({ nome: `${da + 1}–${da + ampiezza}€`, da, a: da + ampiezza, n: 0 });
    }
    for (const v of valori) {
      const f = v === 0 ? fasce[0] : fasce.find((x) => x.a > 0 && v > x.da && v <= x.a);
      if (f) f.n++;
    }
    // La prima fascia "1–25€" accoglie anche valori decimali tra 0 e 1.
    return fasce.map((f) => ({ ...f, quota: f.n / valori.length }));
  }

  // Punti per il grafico temporale: servono costo e data (o almeno anno) di acquisto.
  function andamentoPrezzi(maglie) {
    return maglie
      .filter((m) => presente(m.costo) && (m.data_acquisto || m.anno_acquisto))
      .map((m) => ({
        maglia: m,
        costo: m.costo,
        data: m.data_acquisto ? new Date(m.data_acquisto + 'T00:00:00') : new Date(m.anno_acquisto, 6, 1),
        approssimata: !m.data_acquisto,
      }))
      .sort((a, b) => a.data - b.data);
  }

  function acquistiPerAnno(maglie) {
    const anni = new Map();
    let senzaAnno = 0;
    for (const m of maglie) {
      if (!m.anno_acquisto) { senzaAnno++; continue; }
      const a = anni.get(m.anno_acquisto) || { anno: m.anno_acquisto, n: 0, spesa: 0, senzaPrezzo: 0 };
      a.n++;
      if (presente(m.costo)) a.spesa += m.costo; else a.senzaPrezzo++;
      anni.set(m.anno_acquisto, a);
    }
    const elenco = [...anni.values()].sort((a, b) => a.anno - b.anno);
    // Gli anni senza acquisti tra il primo e l'ultimo restano visibili come zero.
    const completo = [];
    if (elenco.length) {
      for (let y = elenco[0].anno; y <= elenco[elenco.length - 1].anno; y++) {
        completo.push(anni.get(y) || { anno: y, n: 0, spesa: 0, senzaPrezzo: 0 });
      }
    }
    return { anni: completo, senzaAnno };
  }

  Object.assign(AP, { distribuzione, prezzi, panoramica, fascePrezzo, andamentoPrezzi, acquistiPerAnno });
})(window.AP = window.AP || {});
