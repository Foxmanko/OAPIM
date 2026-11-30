/* Kalkulačka vazoaktívnych liekov – riedenia a dávky výhradne zo ŠP „Základy vazoaktívnej podpory na OAPIM“ */
(function () {
  'use strict';
  // c = koncentrácia v µg/ml (argipressín v IU/ml); unit: jednotka dávky
  // perKg: dávka na kg; f: prepočet jednotky dávky na µg (alebo IU) za minútu
  const DRUGS = {
    na: {
      n: 'Noradrenalín', unit: 'µg/kg/min', perKg: true, f: 1,
      conc: [['1 mg / 50 ml (20 µg/ml) – periférne', 20], ['5 mg / 50 ml (100 µg/ml)', 100], ['10 mg / 50 ml (200 µg/ml)', 200], ['20 mg / 50 ml (400 µg/ml)', 400], ['50 mg / 50 ml (1000 µg/ml)', 1000]],
      range: [0.01, 2], note: '0,01 – 2 µg/kg/min. Platí premisa, že nemá maximálnu dávku (podmienkou je, že na navyšovanie dávky pacient reaguje). Argipressín pridávame najmä pri septickom šoku, keď dávka noradrenalínu ≥ 0,2 µg/kg/min.',
      ng: true
    },
    adr: {
      n: 'Adrenalín – vazopresorická podpora', unit: 'µg/kg/min', perKg: true, f: 1,
      conc: [['5 mg / 50 ml (100 µg/ml)', 100], ['10 mg / 50 ml (200 µg/ml)', 200], ['20 mg / 50 ml (400 µg/ml)', 400], ['50 mg / 50 ml (1000 µg/ml)', 1000]],
      range: [0.01, 2], note: 'Dávkovanie na vazopresorickú podporu rovnako ako noradrenalín.', ng: true
    },
    adrch: {
      n: 'Adrenalín – chronotropná podpora', unit: 'µg/min', perKg: false, f: 1,
      conc: [['1 mg / 50 ml (20 µg/ml)', 20]],
      range: [2, 10], note: '2 – 10 µg/min (6 – 30 ml/hod). Push-dose: 1 mg / 20 ml (50 µg/ml), 50 – 100 µg (1 – 2 ml).'
    },
    avp: {
      n: 'Argipressín (Embessin)', unit: 'IU/min', perKg: false, f: 1,
      conc: [['40 IU / 50 ml (0,8 IU/ml)', 0.8]],
      range: [0.01, 0.03], note: '0,01 – 0,03 IU/min (0,75 – 1,5 – 2,25 ml/hod), supramaximálna dávka 3 ml/hod. Znižujeme až keď dávka noradrenalínu klesne na 0,2 – 0,25 µg/kg/min.'
    },
    ang: {
      n: 'Angiotenzín II (Giapreza)', unit: 'ng/kg/min', perKg: true, f: 0.001,
      conc: [['2,5 mg / 250 ml (10 µg/ml)', 10], ['2,5 mg / 500 ml (5 µg/ml)', 5]],
      range: [20, 40], note: 'Úvod 20 ng/kg/min (v prvých 3 hod. max. 80 ng/kg/min), udržiavacia dávka max. 40 ng/kg/min. Len ako ultimum refugium – konsenzus aspoň 2 atestovaných lekárov.'
    },
    dob: {
      n: 'Dobutamín', unit: 'µg/kg/min', perKg: true, f: 1,
      conc: [['250 mg / 50 ml (5000 µg/ml)', 5000]],
      range: [2, 20], note: '2 – 20 µg/kg/min.'
    },
    mil: {
      n: 'Milrinon', unit: 'µg/kg/min', perKg: true, f: 1,
      conc: [['10 mg / 50 ml (200 µg/ml)', 200], ['20 mg / 50 ml (400 µg/ml)', 400]],
      range: [0.375, 0.75], note: 'Udržiavacia dávka 0,375 – 0,50 – 0,75 µg/kg/min na max. 5 dní (ideálne 48 – 72 hod). Nasadeniu má predchádzať konzultácia kardiológa.',
      load: { label: 'Nasycovacia dávka 50 µg/kg za 10 minút, neriedený 10 mg / 10 ml (1000 µg/ml)', dose: [50], c: 1000, min: 10, bolusMl: true }
    },
    levo: {
      n: 'Levosimendan', unit: 'µg/kg/min', perKg: true, f: 1,
      conc: [['12,5 mg / 250 ml (50 µg/ml)', 50], ['12,5 mg / 500 ml (25 µg/ml)', 25]],
      range: [0.05, 0.2], note: 'Udržiavacia dávka 0,05 / 0,1 / 0,2 µg/kg/min. Nasadeniu má predchádzať konzultácia kardiológa.',
      load: { label: 'Úvodná dávka 6 alebo 12 µg/kg ako 10-minútová infúzia', dose: [6, 12], min: 10 }
    },
    land: {
      n: 'Landiolol (Rapiblok)', unit: 'µg/kg/min', perKg: true, f: 1,
      conc: [['300 mg / 50 ml (6 mg/ml)', 6000]],
      range: [1, 80], note: 'Nasycovacia dávka 10 – 100 µg/kg/min na 2 – 10 minút, následne 1 – 80 µg/kg/min na 24 – 48 hod. Pri poruche funkcie ĽK (EF < 40 %) 1 – 10 µg/kg/min. Rýchle spomalenie: 100 µg/kg/min (ml/h = hmotnosť), udržiavacia ml/h = hmotnosť / 10.'
    }
  };
  const f2 = x => {
    const a = Math.abs(x);
    const d = a >= 100 ? 0 : a >= 10 ? 1 : a >= 1 ? 2 : 3;
    return (Math.round(x * 10 ** d) / 10 ** d).toLocaleString('sk-SK', { maximumFractionDigits: d });
  };
  const num = v => { const x = parseFloat(String(v).replace(',', '.')); return isFinite(x) && x >= 0 ? x : null; };

  window.KALKULACKY = window.KALKULACKY || {};
  window.KALKULACKY.vazopresory = function (root) {
    root.innerHTML = `
    <p class="hint">Riedenia a rozsahy dávok podľa ŠP <a href="#/vazopresory">Základy vazoaktívnej podpory na OAPIM</a>. Výpočet: ml/h = dávka × hmotnosť × 60 / koncentrácia.</p>
    <div class="calc">
      <div class="grid">
        <div class="field" style="grid-column: span 2"><label for="vz-drug">Liek</label><select id="vz-drug">${Object.entries(DRUGS).map(([k, d]) => `<option value="${k}">${d.n}</option>`).join('')}</select></div>
        <div class="field" style="grid-column: span 2"><label for="vz-conc">Riedenie</label><select id="vz-conc"></select></div>
        <div class="field" id="vz-w-f"><label for="vz-w">Hmotnosť (kg)</label><input id="vz-w" inputmode="decimal" autocomplete="off" placeholder="napr. 80"></div>
      </div>
      <div class="field" style="margin-top:12px"><label>Smer výpočtu</label>
        <div class="seg" id="vz-mode"><button type="button" data-v="d2r" class="on">Dávka → ml/h</button><button type="button" data-v="r2d">ml/h → dávka</button></div></div>
      <div class="grid" style="margin-top:12px">
        <div class="field"><label for="vz-in" id="vz-in-l">Dávka</label><input id="vz-in" inputmode="decimal" autocomplete="off"></div>
      </div>
      <div class="out" id="vz-out"></div>
    </div>
    <div class="calc" id="vz-load" hidden></div>
    <div class="calc"><h2>Prehľad pre zadanú hmotnosť</h2><div id="vz-tab"><p class="hint">Zadajte hmotnosť.</p></div></div>`;
    const $ = s => root.querySelector(s);
    let mode = 'd2r';
    const fillConc = () => {
      const d = DRUGS[$('#vz-drug').value];
      $('#vz-conc').innerHTML = d.conc.map((c, i) => `<option value="${i}">${c[0]}</option>`).join('');
      $('#vz-w-f').style.opacity = d.perKg || d.load ? 1 : .45;
    };
    $('#vz-drug').addEventListener('change', () => { fillConc(); $('#vz-in').value = ''; calc(); });
    $('#vz-mode').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      $('#vz-mode').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
      mode = b.dataset.v; $('#vz-in').value = ''; calc();
    });
    root.addEventListener('input', calc);
    $('#vz-conc').addEventListener('change', calc);
    fillConc();

    // ml/h pre danú dávku
    const rate = (d, dose, w, c) => dose * d.f * (d.perKg ? w : 1) * 60 / c;
    const doseOf = (d, r, w, c) => r * c / 60 / d.f / (d.perKg ? w : 1);

    function calc() {
      const d = DRUGS[$('#vz-drug').value];
      if (!d.conc[+$('#vz-conc').value] || $('#vz-conc').options.length !== d.conc.length) fillConc();
      const c = d.conc[+$('#vz-conc').value][1];
      const w = num($('#vz-w').value);
      const x = num($('#vz-in').value);
      $('#vz-in-l').textContent = mode === 'd2r' ? 'Dávka (' + d.unit + ')' : 'Rýchlosť (ml/h)';
      $('#vz-in').placeholder = mode === 'd2r' ? 'napr. ' + f2(d.range[0] * 10 > d.range[1] ? d.range[0] : d.range[0] * 10) : 'napr. 5';
      const out = $('#vz-out');
      const needW = d.perKg && !w;
      let h = '';
      if (needW) h = '<p class="hint">Zadajte hmotnosť.</p>';
      else if (x === null) h = '<p class="hint">Zadajte ' + (mode === 'd2r' ? 'dávku' : 'rýchlosť') + '.</p>';
      else if (mode === 'd2r') {
        const r = rate(d, x, w, c);
        h = '<div class="kv"><div><small>Rýchlosť pumpy</small><b>' + f2(r) + ' ml/h</b></div>' +
          (d.ng ? '<div><small>To isté v ng/kg/min</small><b>' + f2(x * 1000) + ' ng/kg/min</b></div>' : '') + '</div>';
        if (x < d.range[0] || x > d.range[1]) h += '<p class="warn">Mimo rozsahu uvedeného v ŠP (' + f2(d.range[0]) + ' – ' + f2(d.range[1]) + ' ' + d.unit + ').</p>';
      } else {
        const ds = doseOf(d, x, w, c);
        h = '<div class="kv"><div><small>Dávka</small><b>' + f2(ds) + ' ' + d.unit + '</b></div>' +
          (d.ng ? '<div><small>V ng/kg/min</small><b>' + f2(ds * 1000) + ' ng/kg/min</b></div>' : '') + '</div>';
        if (ds < d.range[0] || ds > d.range[1]) h += '<p class="warn">Mimo rozsahu uvedeného v ŠP (' + f2(d.range[0]) + ' – ' + f2(d.range[1]) + ' ' + d.unit + ').</p>';
      }
      out.innerHTML = h + '<p class="hint">' + d.note + '</p>';

      // nasycovacia dávka
      const L = $('#vz-load');
      if (d.load) {
        L.hidden = false;
        let lh = '<h2>Nasycovacia / úvodná dávka</h2><p class="hint">' + d.load.label + '</p>';
        if (!w) lh += '<p class="hint">Zadajte hmotnosť.</p>';
        else {
          const lc = d.load.c || c;
          lh += '<div class="kv">' + d.load.dose.map(ld => {
            const ml = ld * w / lc;
            return '<div><small>' + f2(ld) + ' µg/kg = ' + f2(ld * w) + ' µg</small><b>' + f2(ml) + ' ml</b>' +
              (d.load.bolusMl ? ' <small>za ' + d.load.min + ' min</small>' : ' <small>= ' + f2(ml * 60 / d.load.min) + ' ml/h počas ' + d.load.min + ' min</small>') + '</div>';
          }).join('') + '</div>';
        }
        L.innerHTML = lh;
      } else L.hidden = true;

      // tabuľka
      const T = $('#vz-tab');
      if (d.perKg && !w) { T.innerHTML = '<p class="hint">Zadajte hmotnosť.</p>'; return; }
      const steps = [];
      const [a, b] = d.range;
      const presets = {
        na: [0.01, 0.05, 0.1, 0.2, 0.3, 0.5, 0.75, 1, 1.5, 2], adr: [0.01, 0.05, 0.1, 0.2, 0.3, 0.5, 0.75, 1, 1.5, 2],
        adrch: [2, 4, 6, 8, 10], avp: [0.01, 0.02, 0.03, 0.04], ang: [20, 40, 60, 80], dob: [2, 5, 7.5, 10, 15, 20],
        mil: [0.375, 0.5, 0.75], levo: [0.05, 0.1, 0.2], land: [1, 2, 5, 10, 20, 40, 60, 80, 100]
      }[$('#vz-drug').value];
      (presets || [a, b]).forEach(v => steps.push(v));
      T.innerHTML = '<div class="table-wrap"><table class="num"><thead><tr><th>Dávka (' + d.unit + ')</th><th>ml/h</th></tr></thead><tbody>' +
        steps.map(v => '<tr><td>' + f2(v) + (d.ng ? ' <span class="hint">(' + f2(v * 1000) + ' ng)</span>' : '') + '</td><td>' + f2(rate(d, v, w || 1, c)) + '</td></tr>').join('') +
        '</tbody></table></div>' + (!d.perKg ? '' : '<p class="hint">Pre ' + f2(w) + ' kg, riedenie ' + d.conc[+$('#vz-conc').value][0] + '.</p>');
    }
    calc();
  };
})();
