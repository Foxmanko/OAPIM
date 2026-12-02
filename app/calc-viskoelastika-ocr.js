/* Odfotenie obrazovky ROTEM / ClotPro – rozpoznanie textu priamo v zariadení (Tesseract.js, súbory v ocr/).
   Fotka neopúšťa zariadenie. Rozpoznané hodnoty sa iba predvyplnia, lekár ich musí skontrolovať a potvrdiť. */
(function () {
  'use strict';
  // kanály: normalizovaný text → [prístroj, kanál]
  const CH = {
    EXTEM: ['rotem', 'ex'], INTEM: ['rotem', 'in'], FIBTEM: ['rotem', 'fib'], HEPTEM: ['rotem', 'hi'], APTEM: ['rotem', 'ap'],
    EXTEST: ['clotpro', 'ex'], INTEST: ['clotpro', 'in'], FIBTEST: ['clotpro', 'fib'], HITEST: ['clotpro', 'hi'], APTEST: ['clotpro', 'ap'],
    EX: ['clotpro', 'ex'], IN: ['clotpro', 'in'], FIB: ['clotpro', 'fib'], HI: ['clotpro', 'hi'], AP: ['clotpro', 'ap']
  };
  const PAR = { CT: 'CT', A5: 'A5', AS: 'A5', 'A-5': 'A5', ML: 'ML', MLI: 'ML' };
  // pole kalkulačky: [kanál, parameter]
  const FIELDS = { fib: ['fib', 'A5'], exa5: ['ex', 'A5'], exct: ['ex', 'CT'], exml: ['ex', 'ML'], apml: ['ap', 'ML'], inct: ['in', 'CT'], hict: ['hi', 'CT'] };
  const RANGE = { CT: [5, 3000], A5: [0, 90], ML: [0, 100] };

  const norm = t => String(t || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  function chanOf(t) {
    const n = norm(t);
    if (CH[n] && n.length > 3) return CH[n];
    const m = n.match(/^(EX|IN|FIB|HI|AP)TE[S5]T/); if (m) return CH[m[1]];
    const r = n.match(/^(EX|IN|FIB|HEP|AP)TEM/); if (r) return CH[r[1] + 'TEM'];
    return null;
  }
  function parOf(t) {
    const n = norm(t).replace(/^A[S5]$/, 'A5');
    return PAR[n] || null;
  }
  function numOf(t) {
    const s = String(t || '').replace(/[Oo](?=\d)|(?<=\d)[Oo]/g, '0').replace(',', '.');
    const m = s.match(/^[<>≤≥]?(\d{1,4}(?:\.\d{1,2})?)(?:s|mm|%)?$/i);
    return m ? parseFloat(m[1]) : null;
  }
  const cy = w => (w.y0 + w.y1) / 2, cx = w => (w.x0 + w.x1) / 2, hh = w => Math.max(4, w.y1 - w.y0);
  const sameLine = (a, b) => Math.abs(cy(a) - cy(b)) < 0.6 * Math.max(hh(a), hh(b));

  /* words: [{text, x0, y0, x1, y1}] → { dev, values: {fib: 9, ...} } */
  function parse(words) {
    // rozdeliť slová typu „CT:65“ alebo „EX-test“ ponechať
    const W = [];
    words.forEach(w => {
      const t = String(w.text || '').trim(); if (!t) return;
      const m = t.match(/^(CT|A[S5]|ML)[:=]?(\d.*)$/i);
      if (m) { const k = m[1].length / t.length, xm = w.x0 + (w.x1 - w.x0) * k; W.push({ ...w, text: m[1], x1: xm }); W.push({ ...w, text: m[2], x0: xm }); }
      else W.push({ ...w, text: t });
    });
    const chans = W.filter(w => chanOf(w.text)).map(w => ({ w, c: chanOf(w.text) }));
    const pars = W.filter(w => parOf(w.text)).map(w => ({ w, p: parOf(w.text) }));
    const nums = W.filter(w => numOf(w.text) !== null && !chanOf(w.text) && !parOf(w.text));
    const votes = { rotem: 0, clotpro: 0 };
    chans.forEach(c => { votes[c.c[0]] += norm(c.w.text).length > 3 ? 2 : 1; });
    const found = {};
    nums.forEach(n => {
      // parameter: štítok vľavo na tom istom riadku, inak hlavička stĺpca nad číslom
      let p = null, best = 1e9;
      pars.forEach(q => { if (sameLine(q.w, n) && q.w.x1 <= n.x0 + 2) { const d = n.x0 - q.w.x1; if (d < best && d < 12 * hh(n)) { best = d; p = q.p; } } });
      if (!p) { best = 1e9; pars.forEach(q => { if (q.w.y1 <= n.y0 + 2 && Math.abs(cx(q.w) - cx(n)) < Math.max(q.w.x1 - q.w.x0, n.x1 - n.x0)) { const d = n.y0 - q.w.y1; if (d < best && d < 10 * hh(n)) { best = d; p = q.p; } } }); }
      if (!p) return;
      const v = numOf(n.text); if (v < RANGE[p][0] || v > RANGE[p][1]) return;
      // kanál: názov vľavo na tom istom riadku (tabuľka), inak najbližší názov nad (dlaždica)
      let c = null; best = 1e9;
      chans.forEach(q => { if (sameLine(q.w, n) && q.w.x1 <= n.x0) { const d = n.x0 - q.w.x1; if (d < best) { best = d; c = q.c; } } });
      if (!c) chans.forEach(q => {
        if (q.w.y1 > n.y0 + 2) return;
        const dy = n.y0 - q.w.y1, dx = Math.abs(cx(q.w) - cx(n));
        const d = dy + 1.5 * dx;
        if (d < best) { best = d; c = q.c; }
      });
      if (!c) return;
      const key = c[1] + '|' + p;
      if (!(key in found)) found[key] = { v, d: best };
      else if (best < found[key].d) found[key] = { v, d: best };
    });
    const values = {};
    Object.keys(FIELDS).forEach(f => { const k = FIELDS[f][0] + '|' + FIELDS[f][1]; if (found[k]) values[f] = found[k].v; });
    const dev = votes.rotem === votes.clotpro ? null : (votes.rotem > votes.clotpro ? 'rotem' : 'clotpro');
    return { dev, values };
  }

  // úprava fotky: odtiene sivej, natiahnutie kontrastu, pri tmavom pozadí inverzia, max. 2000 px
  function prepare(file, size) {
    return new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => {
        const sc = size / Math.max(img.width, img.height);
        const c = document.createElement('canvas'); c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
        const g = c.getContext('2d'); g.drawImage(img, 0, 0, c.width, c.height);
        const d = g.getImageData(0, 0, c.width, c.height), a = d.data;
        let lo = 255, hi = 0, sum = 0; const n = a.length / 4;
        for (let i = 0; i < a.length; i += 4) { const y = 0.299 * a[i] + 0.587 * a[i + 1] + 0.114 * a[i + 2]; a[i] = y; sum += y; if (y < lo) lo = y; if (y > hi) hi = y; }
        const inv = sum / n < 110, span = Math.max(1, hi - lo);
        for (let i = 0; i < a.length; i += 4) { let y = (a[i] - lo) * 255 / span; if (inv) y = 255 - y; a[i] = a[i + 1] = a[i + 2] = y; }
        g.putImageData(d, 0, 0);
        URL.revokeObjectURL(img.src);
        res(c);
      };
      img.onerror = () => rej(new Error('Fotku sa nepodarilo načítať.'));
      img.src = URL.createObjectURL(file);
    });
  }

  let workerP = null;
  function base() { return new URL('ocr/', location.href.split('#')[0]).href; }
  function loadScript(src) {
    return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Nepodarilo sa načítať ' + src)); document.head.appendChild(s); });
  }
  function getWorker(onStatus) {
    if (!workerP) {
      workerP = (window.Tesseract ? Promise.resolve() : loadScript(base() + 'tesseract.min.js')).then(() =>
        window.Tesseract.createWorker('eng', 1, {
          workerPath: base() + 'worker.min.js', corePath: base(), langPath: base(), gzip: true, workerBlobURL: false,
          logger: m => { if (onStatus && m && m.status) onStatus(m.status, m.progress); }
        })).then(w => w.setParameters({ tessedit_pageseg_mode: '11', user_defined_dpi: '300' }).then(() => w));
      workerP.catch(() => { workerP = null; });
    }
    return workerP;
  }
  function words(data) {
    const out = [];
    (data.blocks || []).forEach(b => (b.paragraphs || []).forEach(p => (p.lines || []).forEach(l => (l.words || []).forEach(w => out.push({ text: w.text, x0: w.bbox.x0, y0: w.bbox.y0, x1: w.bbox.x1, y1: w.bbox.y1, conf: w.confidence })))));
    return out;
  }
  // dva prechody v rôznej veľkosti; hodnota, ktorá sa v prechodoch líši, sa nevyplní
  async function recognize(file, onStatus) {
    const w = await getWorker(onStatus);
    const sizes = window.VE_OCR.sizes || [1600, 3200], res = [], ws = [];
    for (const sz of sizes) {
      const canvas = await prepare(file, sz);
      const r = await w.recognize(canvas, {}, { blocks: true, text: true });
      const wd = words(r.data); ws.push(wd); res.push(parse(wd));
    }
    const values = {}, conflict = [];
    Object.keys(FIELDS).forEach(k => {
      const v = res.map(r => r.values[k]).filter(x => x !== undefined);
      if (!v.length) return;
      if (v.every(x => x === v[0])) values[k] = v[0]; else conflict.push(k);
    });
    const votes = res.map(r => r.dev).filter(Boolean);
    return { dev: votes[0] || null, values, conflict, words: ws[0] };
  }
  const available = () => /^https?:$/.test(location.protocol) && typeof Worker !== 'undefined' && typeof WebAssembly !== 'undefined';

  window.VE_OCR = { parse, recognize, available, FIELDS };
})();
