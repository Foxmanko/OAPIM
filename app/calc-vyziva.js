/* Kalkulačka výživy – hodnoty výhradne z dokumentu „Výživa na OAPIM“ */
(function () {
  'use strict';
  // Enterálne prípravky (obsah na 100 ml) – tabuľka z dokumentu
  const ENTERAL = [
    { n: 'Fresubin Intensive', kcal: 122, p: 10, s: 12.9, t: 3.2 },
    { n: 'Diben 1,5 kCal', kcal: 150, p: 7.5, s: 13, t: 7 },
    { n: 'Survimed OPD neutral', kcal: 101, p: 4.5, s: 14.3, t: 2.8 },
    { n: 'Intestamin', kcal: 60, p: 6, s: 0, t: 0 },
    { n: 'Nutrison Protein Intense', kcal: 126, p: 10, s: 10, t: 4.9 },
    { n: 'Fresubin 2 kCal HP Fibre', kcal: 200, p: 10, s: 17, t: 10 },
    { n: 'Nutrison Energy Multi Fibre', kcal: 153, p: 6, s: 18.4, t: 5.8 },
    { n: 'Nutrison', kcal: 100, p: 4, s: 12.3, t: 3.9 },
    { n: 'Nutrison Advanced Diason Energy HP', kcal: 150, p: 7.7, s: 11.7, t: 7.7 },
    { n: 'Nutrison Advanced Peptisorb', kcal: 100, p: 4, s: 17.7, t: 1.7 }
  ];
  // Parenterálne prípravky (obsah na 100 ml)
  const PARENTERAL = [
    { n: 'Aminomix I Novum', kcal: 100, p: 5, s: 20, t: 0 },
    { n: 'Aminomix II Novum', kcal: 68, p: 5, s: 12, t: 0 },
    { n: 'Olimel N12E', kcal: 95, p: 7.6, s: 7.33, t: 3.5 },
    { n: 'Periolimel N4E', kcal: 70, p: 2.53, s: 7.5, t: 3 },
    { n: 'SmofKabiven', kcal: 110, p: 5.1, s: 12.7, t: 3.8 },
    { n: 'SmofKabiven Extra Nitrogen', kcal: 88.9, p: 6.55, s: 8.47, t: 2.89 },
    { n: 'SmofKabiven Electrolyte Free', kcal: 110, p: 5.1, s: 12.7, t: 3.8 },
    { n: 'SmofKabiven Low Osmo Peripheral', kcal: 72, p: 2.5, s: 6.8, t: 3.5 },
    { n: 'SmofKabiven Peripheral', kcal: 70, p: 3.2, s: 7.1, t: 2.8 },
    { n: 'Nutriflex Omega Special 56/144', kcal: 118, p: 5.6, s: 14.4, t: 4 },
    { n: 'Nutriflex Omega Peri', kcal: 76.5, p: 3.2, s: 6.4, t: 4 },
    { n: 'Nutriflex Peripheral', kcal: 48, p: 4, s: 8, t: 0 }
  ];
  // Schéma „Progresívny energeticko-proteínový príjem“
  const PHASES = {
    '1-4': { e: [5, 10], p: [0.2, 0.6], pct: [25, 50], label: '1. – 4. deň' },
    '5-7': { e: [15, 20], p: [0.8, 1], pct: [50, 70], label: '5. – 7. deň' },
    '>7': { e: [20, 25], p: [1, 1.2], pct: [100, 100], label: '> 7 dní' },
    'hypo': { e: [5, 10], p: [0.2, 0.6], pct: null, label: 'Hypokalorická udržovacia' }
  };
  const PROPOFOL_KCAL = 1.1; // kCal/ml
  const PROPOFOL_LIPID = 0.1; // g/ml

  const f0 = x => Math.round(x).toLocaleString('sk-SK');
  const f1 = x => (Math.round(x * 10) / 10).toLocaleString('sk-SK');
  const rng = (a, b, f) => (f || f0)(a) + (Math.abs(a - b) > 1e-9 ? ' – ' + (f || f0)(b) : '');
  const num = v => { const x = parseFloat(String(v).replace(',', '.')); return isFinite(x) && x > 0 ? x : null; };
  const opt = list => list.map((x, i) => '<option value="' + i + '">' + x.n + ' (' + String(x.kcal).replace('.', ',') + ' kcal/100 ml)</option>').join('');

  window.KALKULACKY = window.KALKULACKY || {};
  window.KALKULACKY.vyziva = function (root) {
    root.innerHTML = `
    <p class="hint">Výpočet podľa kapitoly <a href="#/vyziva">Výživa na OAPIM</a> (schéma Progresívny energeticko-proteínový príjem, Intensive Care Med 2025). Výsledok je orientačný, rozhoduje klinický stav pacienta.</p>
    <div class="calc">
      <h2>1. Pacient</h2>
      <div class="grid">
        <div class="field"><label for="cv-w">Aktuálna hmotnosť (kg)</label><input id="cv-w" inputmode="decimal" autocomplete="off" placeholder="napr. 80"></div>
        <div class="field"><label for="cv-h">Výška (cm)</label><input id="cv-h" inputmode="decimal" autocomplete="off" placeholder="napr. 175"></div>
        <div class="field" id="cv-ibw-f" hidden><label for="cv-ibw">Ideálna hmotnosť IBW (kg)</label><input id="cv-ibw" inputmode="decimal" autocomplete="off" placeholder="zadajte IBW"></div>
      </div>
      <div class="out" id="cv-bmi"></div>
    </div>
    <div class="calc">
      <h2>2. Fáza</h2>
      <div class="field"><label>Kriticky chorý pacient (vysoké dávky vasoinopodpory, multiorgánová podpora) alebo sa dnes zhoršil stav?</label>
        <div class="seg" id="cv-crit"><button type="button" data-v="0" class="on">Nie</button><button type="button" data-v="1">Áno – hypokalorická udržovacia</button></div></div>
      <div class="field" id="cv-day-f" style="margin-top:12px"><label>Dni v intenzívnej starostlivosti</label>
        <div class="seg" id="cv-day"><button type="button" data-v="1-4" class="on">1 – 4</button><button type="button" data-v="5-7">5 – 7</button><button type="button" data-v=">7">&gt; 7</button></div></div>
    </div>
    <div class="calc">
      <h2>3. Propofol a prípravok</h2>
      <div class="grid">
        <div class="field"><label for="cv-prop">Propofol 1 % / 2 % (ml/h)</label><input id="cv-prop" inputmode="decimal" autocomplete="off" placeholder="0"></div>
        <div class="field" style="grid-column: span 2"><label for="cv-prod">Prípravok</label>
          <select id="cv-prod"><optgroup label="Enterálne">${opt(ENTERAL).replace(/value="/g, 'value="e')}</optgroup><optgroup label="Parenterálne">${opt(PARENTERAL).replace(/value="/g, 'value="p')}</optgroup></select></div>
      </div>
    </div>
    <div class="calc" id="cv-out"><p class="hint">Zadajte hmotnosť a výšku.</p></div>`;

    const $ = s => root.querySelector(s);
    const state = { crit: '0', day: '1-4' };
    root.querySelectorAll('.seg').forEach(seg => seg.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      seg.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
      state[seg.id === 'cv-crit' ? 'crit' : 'day'] = b.dataset.v;
      calc();
    }));
    root.addEventListener('input', calc);
    root.addEventListener('change', calc);

    function calc() {
      const w = num($('#cv-w').value), h = num($('#cv-h').value), ibw = num($('#cv-ibw').value);
      const prop = num($('#cv-prop').value) || 0;
      $('#cv-day-f').style.opacity = state.crit === '1' ? .45 : 1;
      const out = $('#cv-out'), bmiEl = $('#cv-bmi');
      if (!w || !h) { bmiEl.innerHTML = ''; $('#cv-ibw-f').hidden = true; out.innerHTML = '<p class="hint">Zadajte hmotnosť a výšku.</p>'; return; }
      const bmi = w / Math.pow(h / 100, 2);
      const obese = bmi > 30;
      $('#cv-ibw-f').hidden = !obese;
      let dw = w, dwNote = 'aktuálna hmotnosť';
      let warn = '';
      if (obese) {
        if (!ibw) {
          bmiEl.innerHTML = '<p>BMI <b>' + f1(bmi) + '</b></p><p class="warn">BMI je nad 30: zadajte ideálnu hmotnosť (IBW), výpočet použije upravenú hmotnosť.</p>';
          out.innerHTML = '<p class="hint">Čaká sa na IBW.</p>'; return;
        }
        dw = ibw + (w - ibw) / 3; dwNote = 'upravená hmotnosť = IBW + 1/3 × (aktuálna − IBW)';
      } else if (bmi < 18) {
        warn = '<p class="warn">BMI pod 18: dokument pre túto skupinu neuvádza vzorec, výpočet používa aktuálnu hmotnosť. Zvážte riziko refeeding syndrómu.</p>';
      }
      bmiEl.innerHTML = '<p>BMI <b>' + f1(bmi) + '</b> · dávkovacia hmotnosť <b>' + f1(dw) + ' kg</b> <span class="hint">(' + dwNote + ')</span></p>' + warn;

      const ph = PHASES[state.crit === '1' ? 'hypo' : state.day];
      const eMin = ph.e[0] * dw, eMax = ph.e[1] * dw;
      const pMin = ph.p[0] * dw, pMax = ph.p[1] * dw;
      const propK = prop * 24 * PROPOFOL_KCAL, propL = prop * 24 * PROPOFOL_LIPID;
      const nMin = Math.max(0, eMin - propK), nMax = Math.max(0, eMax - propK);

      const key = $('#cv-prod').value; const prod = (key[0] === 'e' ? ENTERAL : PARENTERAL)[+key.slice(1)];
      const mlMin = nMin / prod.kcal * 100, mlMax = nMax / prod.kcal * 100;
      const prMin = mlMin * prod.p / 100, prMax = mlMax * prod.p / 100;
      const sMax = mlMax * prod.s / 100;

      let h2 = '<h2>Výsledok – ' + ph.label + '</h2><div class="kv">' +
        '<div><small>Cieľ energie (' + rng(ph.e[0], ph.e[1]) + ' kcal/kg)</small><b>' + rng(eMin, eMax) + ' kcal/deň</b></div>' +
        '<div><small>Cieľ bielkovín (' + rng(ph.p[0], ph.p[1], f1) + ' g/kg)</small><b>' + rng(pMin, pMax) + ' g/deň</b></div>';
      if (prop) h2 += '<div><small>Propofol ' + f1(prop) + ' ml/h × 24 h</small><b>' + f0(propK) + ' kcal · ' + f1(propL) + ' g tuku</b></div>' +
        '<div><small>Zostáva pokryť výživou</small><b>' + rng(nMin, nMax) + ' kcal/deň</b></div>';
      h2 += '</div>';
      if (prop && propK >= eMax) h2 += '<p class="warn">Propofol sám pokrýva alebo prekračuje horný cieľ energie.</p>';
      h2 += '<h2 style="margin-top:14px">' + prod.n + '</h2><div class="kv">' +
        '<div><small>Rýchlosť (kontinuálne 24 h)</small><b>' + rng(mlMin / 24, mlMax / 24, f1) + ' ml/h</b></div>' +
        '<div><small>Objem za deň</small><b>' + rng(mlMin, mlMax) + ' ml</b></div>' +
        '<div><small>Dodané bielkoviny</small><b>' + rng(prMin, prMax) + ' g/deň</b></div>' +
        '<div><small>Sacharidy / glukóza z prípravku</small><b>' + rng(mlMin * prod.s / 100, sMax) + ' g/deň</b></div></div>';
      if (prMax + 1e-9 < pMin) h2 += '<p class="warn">Prípravok pri tejto rýchlosti nepokryje cieľ bielkovín (' + rng(pMin, pMax) + ' g).</p>';
      if (sMax > 150) h2 += '<p class="warn">Sacharidy nad 150 g/deň (dokument: neprekračovať 150 g/deň).</p>';
      if (ph.pct && state.crit !== '1') {
        const full = 25 * dw;
        h2 += '<p class="hint">Pre porovnanie, text kapitoly: ' + ph.pct[0] + (ph.pct[0] !== ph.pct[1] ? ' – ' + ph.pct[1] : '') + ' % z 25 kcal/kg = ' + rng(full * ph.pct[0] / 100, full * ph.pct[1] / 100) + ' kcal/deň (plná potreba ' + f0(full) + ' kcal/deň).</p>';
      }
      h2 += '<p class="hint">Mikronutrienty: ' + (ph.label.startsWith('>') ? 'udržovacia dávka / podľa kliniky' : 'udržovacia dávka') + '. Pri plnej enterálnej výžive suplementovať parenterálne (Soluvit, Vitalipid, Tracutil, Addaven).</p>';
      out.innerHTML = h2;
    }
    calc();
  };
})();
