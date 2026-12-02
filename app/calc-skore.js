/* Menšie kalkulačky (vzorce odsúhlasil Michal 2. 12. 2026):
   Horowitzov index, NLR, CHA2DS2-VA (ESC 2024, bez bodu za pohlavie), očakávané PCO2 (Winters / metabolická alkalóza). */
(function () {
  'use strict';
  const num = v => { const x = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(x) ? x : null; };
  const fx = (x, d) => (Math.round(x * Math.pow(10, d)) / Math.pow(10, d)).toLocaleString('sk-SK', { minimumFractionDigits: d, maximumFractionDigits: d });
  const KPA = 7.5; // 1 kPa = 7,5 mmHg
  const field = (id, label, ph) => `<div class="field"><label for="${id}">${label}</label><input id="${id}" inputmode="decimal" autocomplete="off"${ph ? ` placeholder="${ph}"` : ''}></div>`;
  window.KALKULACKY = window.KALKULACKY || {};

  /* Horowitzov index (PaO2/FiO2) */
  window.KALKULACKY.horowitz = function (root) {
    root.innerHTML = `<p class="hint">Horowitzov index = PaO₂ / FiO₂.</p>
      <div class="calc"><div class="grid">${field('hz-pao2', 'PaO₂ (kPa)')}${field('hz-fio2', 'FiO₂', 'napr. 0,4 alebo 40 %')}</div></div>
      <div class="calc" id="hz-out"></div>`;
    const go = () => {
      const pao2 = num(root.querySelector('#hz-pao2').value); let fio2 = num(root.querySelector('#hz-fio2').value);
      const out = root.querySelector('#hz-out');
      if (fio2 !== null && fio2 > 1) fio2 = fio2 / 100; // zadané v %
      if (!pao2 || !fio2 || fio2 < 0.21 || fio2 > 1) { out.innerHTML = '<p class="hint">Zadajte PaO₂ v kPa a FiO₂ (0,21 – 1,0 alebo 21 – 100 %).</p>'; return; }
      const kpa = pao2 / fio2, mm = kpa * KPA;
      let cls = 'nad hranicou ARDS (> 300 mmHg / 40 kPa)';
      if (mm <= 100) cls = '<b>ťažký ARDS</b> (≤ 100 mmHg / 13,3 kPa)';
      else if (mm <= 200) cls = '<b>stredne ťažký ARDS</b> (≤ 200 mmHg / 26,7 kPa)';
      else if (mm <= 300) cls = '<b>ľahký ARDS</b> (≤ 300 mmHg / 40 kPa)';
      out.innerHTML = '<div class="kv"><div><small>PaO₂/FiO₂</small><b>' + fx(kpa, 1) + ' kPa</b></div><div><small>PaO₂/FiO₂</small><b>' + fx(mm, 0) + ' mmHg</b></div><div><small>FiO₂</small><b>' + fx(fio2, 2) + '</b></div></div>' +
        '<p>Berlínska klasifikácia ARDS: ' + cls + '.</p><p class="hint">Klasifikácia platí pri PEEP ≥ 5 cmH₂O.</p>';
    };
    root.addEventListener('input', go); go();
  };

  /* NLR */
  window.KALKULACKY.nlr = function (root) {
    root.innerHTML = `<p class="hint">NLR = absolútny počet neutrofilov / absolútny počet lymfocytov.</p>
      <div class="calc"><div class="grid">${field('nl-n', 'Neutrofily (×10⁹/l)')}${field('nl-l', 'Lymfocyty (×10⁹/l)')}</div></div>
      <div class="calc" id="nl-out"></div>`;
    const go = () => {
      const n = num(root.querySelector('#nl-n').value), l = num(root.querySelector('#nl-l').value);
      root.querySelector('#nl-out').innerHTML = (n !== null && l) ? '<div class="kv"><div><small>NLR</small><b>' + fx(n / l, 1) + '</b></div></div>' : '<p class="hint">Zadajte absolútny počet neutrofilov a lymfocytov.</p>';
    };
    root.addEventListener('input', go); go();
  };

  /* CHA2DS2-VA (ESC 2024) */
  const CHA = [
    ['C', 'Srdcové zlyhanie', 1], ['H', 'Hypertenzia', 1], ['A2', 'Vek ≥ 75 rokov', 2], ['D', 'Diabetes mellitus', 1],
    ['S2', 'NCMP / TIA / tromboembólia v anamnéze', 2], ['V', 'Cievne ochorenie (IM, PAD, plak v aorte)', 1],
    ['A', 'Vek 65 – 74 rokov', 1]
  ];
  window.KALKULACKY.chadsvasc = function (root) {
    root.innerHTML = `<div class="calc"><ul class="cha-list">${CHA.map(c => `<li><label class="at-check"><input type="checkbox" data-k="${c[0]}" data-p="${c[2]}"> <span>${c[1]} <b>+${c[2]}</b></span></label></li>`).join('')}</ul></div>
      <div class="calc" id="ch-out"></div>`;
    const go = e => {
      if (e && e.target && e.target.checked && (e.target.dataset.k === 'A2' || e.target.dataset.k === 'A')) {
        const other = root.querySelector('input[data-k="' + (e.target.dataset.k === 'A2' ? 'A' : 'A2') + '"]'); other.checked = false; // vekové kategórie sa vylučujú
      }
      const s = Array.from(root.querySelectorAll('input:checked')).reduce((a, x) => a + +x.dataset.p, 0);
      root.querySelector('#ch-out').innerHTML = '<div class="kv"><div><small>CHA₂DS₂-VA</small><b>' + s + ' / 8</b></div></div><p class="hint">CHA₂DS₂-VA (ESC 2024) – bez bodu za ženské pohlavie.</p>';
    };
    root.addEventListener('change', go); go();
  };

  /* Očakávané PCO2 pri metabolickej poruche */
  window.KALKULACKY.pco2 = function (root) {
    root.innerHTML = `<p class="hint">Metabolická acidóza (Winters): očakávané PCO₂ = 1,5 × HCO₃⁻ + 8 ± 2 mmHg. Metabolická alkalóza: očakávané PCO₂ = 0,7 × HCO₃⁻ + 21 ± 2 mmHg. 1 mmHg = 0,133 kPa.</p>
      <div class="calc"><div class="grid">${field('pc-ph', 'pH')}${field('pc-hco3', 'HCO₃⁻ (mmol/l)')}${field('pc-pco2', 'Namerané PCO₂ (kPa)')}</div>
      <div class="field" style="margin-top:10px"><label>Vzorec</label><div class="seg" id="pc-mode"><button type="button" data-v="auto" class="on">podľa pH</button><button type="button" data-v="acid">acidóza (Winters)</button><button type="button" data-v="alk">alkalóza</button></div></div></div>
      <div class="calc" id="pc-out"></div>`;
    const seg = root.querySelector('#pc-mode');
    seg.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; seg.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); go(); });
    const go = () => {
      const ph = num(root.querySelector('#pc-ph').value), hco3 = num(root.querySelector('#pc-hco3').value), pco2 = num(root.querySelector('#pc-pco2').value);
      const out = root.querySelector('#pc-out');
      let mode = seg.querySelector('button.on').dataset.v;
      if (!hco3) { out.innerHTML = '<p class="hint">Zadajte pH, HCO₃⁻ a namerané PCO₂.</p>'; return; }
      if (mode === 'auto') {
        if (ph === null) { out.innerHTML = '<p class="hint">Zadajte pH (alebo zvoľte vzorec ručne).</p>'; return; }
        if (ph < 7.35) mode = 'acid'; else if (ph > 7.45) mode = 'alk';
        else { out.innerHTML = '<p>pH ' + fx(ph, 2) + ' je v rozmedzí 7,35 – 7,45 – zvoľte vzorec ručne podľa predpokladanej primárnej metabolickej poruchy.</p>'; return; }
      }
      const mid = mode === 'acid' ? 1.5 * hco3 + 8 : 0.7 * hco3 + 21;
      const lo = mid - 2, hi = mid + 2, k = 0.133;
      let h = '<p>' + (mode === 'acid' ? 'Metabolická acidóza – Wintersov vzorec' : 'Metabolická alkalóza') + (ph !== null ? ' (pH ' + fx(ph, 2) + ')' : '') + '</p>' +
        '<div class="kv"><div><small>Očakávané PCO₂</small><b>' + fx(lo * k, 1) + ' – ' + fx(hi * k, 1) + ' kPa</b></div><div><small>Očakávané PCO₂</small><b>' + fx(lo, 0) + ' – ' + fx(hi, 0) + ' mmHg</b></div>' +
        (pco2 ? '<div><small>Namerané PCO₂</small><b>' + fx(pco2, 1) + ' kPa</b> (' + fx(pco2 * KPA, 0) + ' mmHg)</div>' : '') + '</div>';
      if (pco2) {
        const m = pco2 * KPA;
        if (m < lo) h += '<p><b>Namerané PCO₂ je nižšie ako očakávané</b> → pridružená respiračná alkalóza.</p>';
        else if (m > hi) h += '<p><b>Namerané PCO₂ je vyššie ako očakávané</b> → pridružená respiračná acidóza.</p>';
        else h += '<p><b>Respiračná kompenzácia je primeraná.</b></p>';
      }
      h += '<p class="hint">Vzorce platia pre primárnu metabolickú poruchu.</p>';
      out.innerHTML = h;
    };
    root.addEventListener('input', go); go();
  };
})();
