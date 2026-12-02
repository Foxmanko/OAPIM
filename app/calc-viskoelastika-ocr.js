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
  const PAR = { CT: 'CT', A5: 'A5', AS: 'A5', 'A-5': 'A5', ML: 'ML', MLI: 'ML', CFT: 'X', CFI: 'X', A10: 'X', A20: 'X', A30: 'X', MCF: 'X', LOT: 'X', MAXV: 'X', MAXVT: 'X', MINVT: 'X', AUC: 'X', CLI30: 'X', CLI45: 'X', LI30: 'X', LI45: 'X' };
  // pole kalkulačky: [kanál, parameter]
  const FIELDS = { fib: ['fib', 'A5'], exa5: ['ex', 'A5'], exct: ['ex', 'CT'], exml: ['ex', 'ML'], apml: ['ap', 'ML'], inct: ['in', 'CT'], hict: ['hi', 'CT'] };
  const RANGE = { CT: [5, 3000], A5: [0, 90], ML: [0, 100] };

  const norm = t => String(t || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  function lev(a, b) {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }
  const LONG = ['EXTEM', 'INTEM', 'FIBTEM', 'HEPTEM', 'APTEM', 'EXTEST', 'INTEST', 'FIBTEST', 'HITEST', 'APTEST'];
  function chanOf(t) {
    const n = norm(t).replace(/5/g, 'S').replace(/0/g, 'O');
    if (n.length < 5) return null;
    if (CH[n]) return CH[n];
    const m = n.match(/^(EX|IN|FIB|HI|AP)TEST/); if (m) return CH[m[1]];
    const r = n.match(/^(EX|IN|FIB|HEP|AP)TEM/); if (r) return CH[r[1] + 'TEM'];
    // preklepy OCR (napr. IRTEM → INTEM); len jednoznačná zhoda
    const cand = n.length > 7 && /C$/.test(n) ? [n, n.slice(0, -1)] : [n, n.replace(/C$/, '')];
    let best = null, bd = 9, tie = false;
    LONG.forEach(L => cand.forEach(c => { const d = lev(c, L); if (d < bd) { bd = d; best = L; tie = false; } else if (d === bd && best !== L) tie = true; }));
    return bd <= 1 && !tie ? CH[best] : null;
  }
  function parOf(t) {
    const raw = String(t || '').toUpperCase();
    const n = norm(raw).replace(/^A[S5]$/, 'A5').replace(/^[CE€]T$|^CI$|^C1$/, 'CT').replace(/^M[LI1]$/, 'ML');
    return PAR[n] || null;
  }
  function numOf(t) {
    if (/^[\[(]|^0\d{3}|[\])]$/.test(String(t || '').trim())) return null; // referenčný rozsah [0046 -- 0084]
    const s = String(t || '').replace(/[Oo](?=\d)|(?<=\d)[Oo]/g, '0').replace(',', '.');
    const m = s.match(/^[<>≤≥]?(\d{1,4}(?:\.\d{1,2})?)(?:s|mm|%)?$/i);
    return m ? parseFloat(m[1]) : null;
  }
  const cy = w => (w.y0 + w.y1) / 2, cx = w => (w.x0 + w.x1) / 2, hh = w => Math.max(4, w.y1 - w.y0);
  const sameLine = (a, b) => Math.abs(cy(a) - cy(b)) < 0.6 * Math.max(hh(a), hh(b));

  // jednotka pripojená k číslu („29s“, „45mm“, „3%“) alebo nasledujúce slovo na riadku („111 s“, „27 mm“)
  function unitOf(t) {
    const u = String(t || '').trim().toLowerCase();
    if (/^(s|\$|§)[.,:;]?$/.test(u)) return 's';
    if (/^(mm|rnm|nm|mn|rm|mrn|m)[.,:;]?$/.test(u)) return 'mm';
    if (/^%$/.test(u)) return '%';
    return null;
  }
  const P_BY_UNIT = { s: 'CT', mm: 'A5', '%': 'ML' };

  /* words: [{text, x0, y0, x1, y1}] → { dev, values: {fib: 9, ...} } */
  function parse(words) {
    const W = [];
    words.forEach(w => {
      const t = String(w.text || '').trim(); if (!t) return;
      const m = t.match(/^(CT|A[S5]|ML)[:=]?(\d.*)$/i);
      if (m) { const k = m[1].length / t.length, xm = w.x0 + (w.x1 - w.x0) * k; W.push({ ...w, text: m[1], x1: xm }); W.push({ ...w, text: m[2], x0: xm }); }
      else W.push({ ...w, text: t });
    });
    // farebný pruh s referenčným rozsahom [0050 -- 0080] tesne pod ním je bunka s hodnotou mimo normy, nie hlavička
    const isCell = b => W.some(q => /^[\[{(]?0\d{3}/.test(q.text) && cx(q) > b.x0 && cx(q) < b.x1 && cy(q) > b.y0 && cy(q) < b.y1 + 1.2 * (b.y1 - b.y0));
    const chans = W.filter(w => chanOf(w.text) && !(w.bar && isCell(w))).map(w => ({ w, c: chanOf(w.text) }));
    const pars = W.filter(w => parOf(w.text)).map(w => ({ w, p: parOf(w.text) }));
    const nums = W.filter(w => numOf(w.text) !== null && !chanOf(w.text) && !parOf(w.text));
    const votes = { rotem: 0, clotpro: 0 };
    chans.forEach(c => { if (!c.w.bar) votes[c.c[0]]++; });
    W.forEach(w => { const n = norm(w.text); if (/^(ROTEM|MEASUREMENT|MULTITEM|HEPTEM)/.test(n)) votes.rotem += 2; if (/^(CLI30|CLI45|MAXVT|MINVT|MAXV|DOKON|SPUST|KANAL|CLOTPRO)/.test(n) || /TEST$/.test(n)) votes.clotpro += 2; });
    const items = [];
    nums.forEach(n => {
      const v = numOf(n.text);
      // jednotka
      let u = null; const suf = String(n.text).replace(/^[<>≤≥]?[\d.,Oo]+/, '');
      if (suf) u = unitOf(suf);
      else {
        let bd = 1e9;
        W.forEach(q => { if (q !== n && sameLine(q, n) && q.x0 >= n.x1 - 2) { const d = q.x0 - n.x1; if (d < bd && d < 2.5 * hh(n)) { bd = d; u = unitOf(q.text); } } });
      }
      // parameter podľa štítku vľavo na riadku, inak hlavička stĺpca nad číslom
      let p = null, best = 1e9;
      pars.forEach(q => { if (sameLine(q.w, n) && q.w.x1 <= n.x0 + 2) { const d = n.x0 - q.w.x1; if (d < best && d < 12 * hh(n)) { best = d; p = q.p; } } });
      if (!p) { best = 1e9; pars.forEach(q => { if (q.w.y1 <= n.y0 + 2 && Math.abs(cx(q.w) - cx(n)) < Math.max(q.w.x1 - q.w.x0, n.x1 - n.x0)) { const d = n.y0 - q.w.y1; if (d < best && d < 10 * hh(n)) { best = d; p = q.p; } } }); }
      // štítok musí sedieť s jednotkou (CT = s, A5 = mm, ML = %)
      if (p && p !== 'X' && u && P_BY_UNIT[u] !== p) p = null;
      // kanál: názov vľavo na riadku (tabuľka), inak najbližší názov nad (dlaždica), inak najbližší vôbec
      let c = null; best = 1e9;
      chans.forEach(q => { if (sameLine(q.w, n) && q.w.x1 <= n.x0) { const d = n.x0 - q.w.x1; if (d < best) { best = d; c = q.c; } } });
      if (!c) chans.forEach(q => {
        if (q.w.y1 > n.y0 + 2) return;
        const d = (n.y0 - q.w.y1) + 1.5 * Math.abs(cx(q.w) - cx(n));
        if (d < best) { best = d; c = q.c; }
      });
      if (!c) chans.forEach(q => { const d = 1e5 + Math.hypot(cx(q.w) - cx(n), cy(q.w) - cy(n)); if (d < best) { best = d; c = q.c; } });
      if (!c || (!p && !u)) return;
      items.push({ n, v, u, p, c, d: best });
    });
    const found = {};
    // čísla z rôznych prechodov na tom istom mieste: ak sa líšia, hodnota je neistá
    const same = (a, b) => cx(b) > a.x0 - 4 && cx(b) < a.x1 + 4 && cy(b) > a.y0 - 4 && cy(b) < a.y1 + 4;
    // väčšina čítaní (aspoň 2 a viac ako polovica) rozhodne; inak je hodnota neistá
    const check = (n, v) => {
      const vs = nums.filter(m => same(n, m) && same(m, n)).map(m => numOf(m.text)), cnt = {};
      vs.forEach(x => { cnt[x] = (cnt[x] || 0) + 1; });
      const top = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0];
      if (Object.keys(cnt).length <= 1) return { v, bad: false, sup: vs.length };
      return cnt[top] >= 2 && cnt[top] > vs.length / 2 ? { v: +top, bad: false, sup: cnt[top] } : { v, bad: true, sup: vs.length };
    };
    const put = (key, v, prio, n) => { if (!(key in found) || prio < found[key].prio) found[key] = { prio, ...check(n, v) }; };
    // 1) hodnoty so štítkom
    items.forEach(it => { if (it.p && it.p !== 'X' && it.v >= RANGE[it.p][0] && it.v <= RANGE[it.p][1]) put(it.c[1] + '|' + it.p, it.v, it.d, it.n); });
    // 2) bez štítku: prvá hodnota danej jednotky v kanáli zhora (CT je prvá v s, A5 prvá v mm, ML prvá v %)
    const byChan = {};
    items.forEach(it => { if (it.u && it.p !== 'X') { const k = it.c[1] + '|' + it.u; (byChan[k] = byChan[k] || []).push(it); } });
    Object.keys(byChan).forEach(k => {
      const L = byChan[k].sort((a, b) => a.n.y0 - b.n.y0 || a.n.x0 - b.n.x0);
      const first = L[0], p = P_BY_UNIT[first.u], key = first.c[1] + '|' + p;
      if (first.p && first.p !== p) return;
      if (first.v >= RANGE[p][0] && first.v <= RANGE[p][1]) put(key, first.v, 1e7 + first.d, first.n);
    });
    const values = {}, conflict = [], minSup = window.VE_OCR.minSupport || 1;
    Object.keys(FIELDS).forEach(f => { const k = FIELDS[f][0] + '|' + FIELDS[f][1]; const x = found[k]; if (!x) return; if (x.bad || x.sup < minSup) conflict.push(f); else values[f] = x.v; });
    const dev = votes.rotem === votes.clotpro ? null : (votes.rotem > votes.clotpro ? 'rotem' : 'clotpro');
    if (dev === 'rotem') delete values.apml; // AP-test ML sa používa len pri ClotPro
    return { dev, values, conflict: conflict.filter(f => !(dev === 'rotem' && f === 'apml')) };
  }

  // úprava fotky: odtiene sivej, natiahnutie kontrastu, pri tmavom pozadí inverzia, max. 2000 px
  // úprava fotky: odtiene sivej, rozmazanie (moaré z obrazovky), lokálne prahovanie podľa okolia
  function loadImg(file) {
    return new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => res(img);
      img.onerror = () => rej(new Error('Fotku sa nepodarilo načítať.'));
      img.src = URL.createObjectURL(file);
    });
  }
  function prepare(img, o) {
    const sc = o.size / Math.max(img.width, img.height);
    const W = Math.round(img.width * sc), H = Math.round(img.height * sc);
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    if (o.blur) g.filter = 'blur(' + o.blur + 'px)';
    g.drawImage(img, 0, 0, W, H); g.filter = 'none';
    const d = g.getImageData(0, 0, W, H), a = d.data, n = W * H;
    const y = new Float32Array(n);
    for (let i = 0, k = 0; k < n; i += 4, k++) y[k] = o.chan === 'invmin' ? 255 - Math.min(a[i], a[i + 1], a[i + 2]) : o.chan === 'max' ? Math.max(a[i], a[i + 1], a[i + 2]) : 0.299 * a[i] + 0.587 * a[i + 1] + 0.114 * a[i + 2];
    if (o.mode === 'adapt') {
      // integrálny obraz → priemer v okne r × r
      const I = new Float64Array((W + 1) * (H + 1));
      for (let yy = 0; yy < H; yy++) { let row = 0; for (let xx = 0; xx < W; xx++) { row += y[yy * W + xx]; I[(yy + 1) * (W + 1) + xx + 1] = I[yy * (W + 1) + xx + 1] + row; } }
      const r = Math.max(4, Math.round(o.win * W / 1000));
      for (let yy = 0; yy < H; yy++) {
        const y0 = Math.max(0, yy - r), y1 = Math.min(H, yy + r + 1);
        for (let xx = 0; xx < W; xx++) {
          const x0 = Math.max(0, xx - r), x1 = Math.min(W, xx + r + 1);
          const m = (I[y1 * (W + 1) + x1] - I[y0 * (W + 1) + x1] - I[y1 * (W + 1) + x0] + I[y0 * (W + 1) + x0]) / ((x1 - x0) * (y1 - y0));
          const v = y[yy * W + xx] < m * (1 - o.k) ? 0 : 255, i = (yy * W + xx) * 4;
          a[i] = a[i + 1] = a[i + 2] = v;
        }
      }
    } else {
      let lo = 255, hi = 0; for (let k = 0; k < n; k++) { if (y[k] < lo) lo = y[k]; if (y[k] > hi) hi = y[k]; }
      const span = Math.max(1, hi - lo);
      for (let k = 0, i = 0; k < n; k++, i += 4) { const v = (y[k] - lo) * 255 / span; a[i] = a[i + 1] = a[i + 2] = v; }
    }
    g.putImageData(d, 0, 0);
    return c;
  }

  // farebné hlavičky kanálov (biely text na farebnom pruhu OCR často neprečíta):
  // tmavočervená/hnedá = FIB, červená = EX, modrá = IN, fialová = AP (rovnaké farby na ROTEM aj ClotPro)
  function colorBars(img) {
    const W = 1000, H = Math.round(img.height * W / img.width);
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0, W, H);
    const a = g.getImageData(0, 0, W, H).data, cls = new Int8Array(W * H), hue = new Float32Array(W * H);
    for (let k = 0, i = 0; k < W * H; k++, i += 4) {
      const r = a[i] / 255, gg = a[i + 1] / 255, bb = a[i + 2] / 255, mx = Math.max(r, gg, bb), mn = Math.min(r, gg, bb), dl = mx - mn;
      if (!dl) continue;
      let h = mx === r ? 60 * (((gg - bb) / dl) % 6) : mx === gg ? 60 * ((bb - r) / dl + 2) : 60 * ((r - gg) / dl + 4); if (h < 0) h += 360;
      const sa = dl / mx, v = mx; hue[k] = h;
      if ((h < 30 || h > 340) && sa > 0.3 && v > 0.2) cls[k] = 1;
      else if (h >= 195 && h <= 235 && sa > 0.45 && v > 0.4 && v <= 0.86) cls[k] = 3;
      else if (h >= 260 && h <= 300 && sa > 0.45 && v > 0.25 && v < 0.6) cls[k] = 4;
    }
    const NAME = { 1: 'EXTEM', 2: 'FIBTEM', 3: 'INTEM', 4: 'APTEM' }, seen = new Uint8Array(W * H), out = [], f = img.width / W;
    for (let k = 0; k < W * H; k++) {
      if (!cls[k] || seen[k]) continue;
      let t = cls[k]; const st = [k]; seen[k] = 1; let x0 = W, x1 = 0, y0 = H, y1 = 0, cnt = 0, vs = 0, hc = 0, hs = 0;
      while (st.length) {
        const q = st.pop(), x = q % W, y = (q - x) / W; cnt++; vs += Math.max(a[q * 4], a[q * 4 + 1], a[q * 4 + 2]); hc += Math.cos(hue[q] * Math.PI / 180); hs += Math.sin(hue[q] * Math.PI / 180);
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        [q - 1, q + 1, q - W, q + W].forEach(z => { if (z >= 0 && z < W * H && !seen[z] && cls[z] === t && Math.abs((z % W) - x) <= 1) { seen[z] = 1; st.push(z); } });
      }
      const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
      // tmavočervená / hnedá = FIB, jasnočervená = EX
      if (t === 1) { const mv = vs / cnt / 255; let mh = Math.atan2(hs, hc) * 180 / Math.PI; if (mh < 0) mh += 360; if (mv < 0.46 || (mh >= 4 && mh <= 30 && mv < 0.6)) t = 2; else if (mh > 12 && mh < 340) continue; }
      if (!(bw >= 0.08 * W && bh >= 4 && bh <= 0.07 * H && bw / bh >= 4.5 && cnt / (bw * bh) > 0.45)) continue;
      // hlavička má biely text; bunky s hodnotou mimo normy (ružové/červené) majú tmavý text
      let wh = 0, dk = 0;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = (y * W + x) * 4, mx = Math.max(a[i], a[i + 1], a[i + 2]), mn = Math.min(a[i], a[i + 1], a[i + 2]); if (mx > 170 && mx - mn < 70) wh++; if (mx < 50) dk++; }
      if (wh / (bw * bh) >= 0.004 && dk / (bw * bh) < 0.05)
        out.push({ text: NAME[t], x0: x0 * f, x1: (x1 + 1) * f, y0: y0 * f, y1: (y1 + 1) * f, bar: true });
    }
    return out;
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
  // viac prechodov s rôznou úpravou obrazu; slová zo všetkých prechodov sa spoja (súradnice originálu)
  const PASSES = [{ size: 3000, mode: 'gray', psm: '11' }, { size: 3000, mode: 'adapt', win: 30, k: 0.25, blur: 1, psm: '11' }, { size: 3000, mode: 'gray', chan: 'invmin', psm: '11' }];
  async function recognize(file, onStatus) {
    const w = await getWorker(onStatus);
    const img = await loadImg(file);
    const passes = window.VE_OCR.passes || PASSES, all = [], per = [];
    for (let pi = 0; pi < passes.length; pi++) {
      const o = passes[pi];
      if (onStatus) onStatus('pass', pi / passes.length);
      await w.setParameters({ tessedit_pageseg_mode: o.psm || '11' });
      const cv = prepare(img, o), f = img.width / cv.width;
      const r = await w.recognize(cv, {}, { blocks: true });
      const wd = words(r.data).map(q => ({ ...q, x0: q.x0 * f, x1: q.x1 * f, y0: q.y0 * f, y1: q.y1 * f }));
      per.push(wd); all.push(...wd);
    }
    all.push(...colorBars(img));
    URL.revokeObjectURL(img.src);
    const res = parse(all);
    return { ...res, words: all, passes: per.map(parse) };
  }
  const available = () => /^https?:$/.test(location.protocol) && typeof Worker !== 'undefined' && typeof WebAssembly !== 'undefined';

  window.VE_OCR = { parse, recognize, available, FIELDS, prepare, loadImg, colorBars };
})();
