/* Návrhy lekárov: Google Formulár (zápis) + publikovaná Google Tabuľka vo formáte CSV (zobrazenie a stav „Hotovo“). */
(function () {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

  function parseCSV(text) {
    const rows = []; let row = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
        else cell += c;
      } else if (c === '"') q = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(cell); rows.push(row); row = []; cell = '';
      } else cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(r => r.some(x => x.trim()));
  }
  const isDone = v => /^(true|ano|áno|hotovo|x|1|yes|✓|✔)$/i.test(String(v || '').trim());

  window.KALKULACKY = window.KALKULACKY || {};
  window.KALKULACKY.navrhy = function (root) {
    const cfg = (window.PRIRUCKA && window.PRIRUCKA.navrhy) || {};
    const form = cfg.formular || '', csv = cfg.tabulka_csv || '';
    root.innerHTML = `
      <p>Máte návrh na doplnenie alebo opravu príručky? Napíšte ho cez formulár. Prihlásenie nie je potrebné.</p>
      ${form ? `<div class="nv-form"><iframe src="${esc(form + (form.includes('?') ? '&' : '?') + 'embedded=true')}" title="Formulár na návrh" loading="lazy">Načítavam…</iframe></div>
      <p class="hint">Formulár sa nezobrazuje? <a href="${esc(form)}" target="_blank" rel="noopener">Otvoriť v novom okne</a> (vyžaduje internet). Po odoslaní sa návrh v zozname nižšie objaví do pár minút.</p>` : '<p class="hint">Formulár zatiaľ nie je prepojený.</p>'}
      <div class="calc" id="nv-out"><p class="hint">${csv ? 'Načítavam návrhy…' : 'Zoznam návrhov sa zobrazí po prepojení s Google Tabuľkou.'}</p></div>`;
    if (!csv) return;
    const out = root.querySelector('#nv-out');
    const show = (text, cached) => {
      const rows = parseCSV(text);
      if (rows.length < 2) { out.innerHTML = '<p class="hint">Zatiaľ žiadne návrhy.</p>'; return; }
      const head = rows[0].map(norm);
      const col = re => head.findIndex(h => re.test(h));
      const cT = col(/navrh|text|popis/) >= 0 ? col(/navrh|text|popis/) : 1;
      const cD = col(/hotov|stav|done/), cK = col(/kapitol|tema|sekci/), cM = col(/meno|autor/), c0 = 0;
      const items = rows.slice(1).map(r => ({ t: r[cT] || '', done: cD >= 0 && isDone(r[cD]), k: cK >= 0 ? r[cK] : '', m: cM >= 0 ? r[cM] : '', d: r[c0] || '' })).filter(x => x.t.trim());
      const open = items.filter(x => !x.done), done = items.filter(x => x.done);
      const li = x => '<li' + (x.done ? ' class="nv-done"' : '') + '>' + (x.done ? '✓ ' : '') + esc(x.t) +
        ((x.k || x.m || x.d) ? ' <span class="hint">(' + [x.k, x.m, x.d.split(' ')[0]].filter(Boolean).map(esc).join(' · ') + ')</span>' : '') + '</li>';
      let h = '<h2>Otvorené návrhy (' + open.length + ')</h2>' + (open.length ? '<ul class="nv-list">' + open.map(li).join('') + '</ul>' : '<p class="hint">Žiadne otvorené návrhy.</p>');
      if (done.length) h += '<details><summary>Hotové (' + done.length + ')</summary><ul class="nv-list">' + done.map(li).join('') + '</ul></details>';
      if (cached) h += '<p class="hint">Bez pripojenia – zobrazený posledný načítaný zoznam.</p>';
      out.innerHTML = h;
    };
    fetch(csv + (csv.includes('?') ? '&' : '?') + 't=' + Date.now(), { cache: 'no-store' })
      .then(r => { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(t => { try { localStorage.setItem('oapim-navrhy', t); } catch (e) { /* bez úložiska */ } show(t, false); })
      .catch(() => {
        let t = null; try { t = localStorage.getItem('oapim-navrhy'); } catch (e) { /* bez úložiska */ }
        if (t) show(t, true); else out.innerHTML = '<p class="hint">Zoznam návrhov sa nepodarilo načítať (ste offline?).</p>';
      });
  };
})();
