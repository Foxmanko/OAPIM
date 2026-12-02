/* Klírens kreatinínu podľa Cockcrofta–Gaulta (kreatinín v µmol/l).
   CrCl = (140 − vek) × hmotnosť × 1,23 / kreatinín (muž), × 1,04 (žena).
   Hmotnosť (schválené Michalom 2. 12. 2026): TBW < IBW → TBW; IBW ≤ TBW ≤ 120 % IBW → IBW;
   TBW > 120 % IBW → upravená hmotnosť IBW + 0,4 × (TBW − IBW). IBW podľa Devineho. */
(function () {
  'use strict';
  const num = v => { const x = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(x) ? x : null; };
  const f0 = x => Math.round(x).toLocaleString('sk-SK');
  const f1 = x => (Math.round(x * 10) / 10).toLocaleString('sk-SK');

  function compute(o) {
    const age = num(o.age), kg = num(o.kg), cm = num(o.cm), cr = num(o.cr), male = o.sex !== 'f';
    if (!age || !kg || !cr || age <= 0 || kg <= 0 || cr <= 0) return null;
    const k = male ? 1.23 : 1.04;
    const cg = w => (140 - age) * w * k / cr;
    const r = { actual: cg(kg), tbw: kg, k };
    if (cm && cm > 100) {
      const ibw = (male ? 50 : 45.5) + 0.91 * (cm - 152.4);
      r.ibw = ibw;
      if (kg < ibw) { r.w = kg; r.wName = 'skutočná hmotnosť (TBW < IBW)'; }
      else if (kg <= 1.2 * ibw) { r.w = ibw; r.wName = 'ideálna hmotnosť (TBW do 120 % IBW)'; }
      else { r.w = ibw + 0.4 * (kg - ibw); r.wName = 'upravená hmotnosť IBW + 0,4 × (TBW − IBW) (TBW > 120 % IBW)'; }
      r.crcl = cg(r.w);
    } else { r.w = kg; r.wName = 'skutočná hmotnosť (výška nezadaná)'; r.crcl = r.actual; r.noHeight = true; }
    return r;
  }

  function form(prefix) {
    return `<div class="grid">
      <div class="field"><label>Pohlavie</label><div class="seg" id="${prefix}-sex"><button type="button" data-v="m" class="on">muž</button><button type="button" data-v="f">žena</button></div></div>
      <div class="field"><label for="${prefix}-age">Vek (roky)</label><input id="${prefix}-age" inputmode="decimal" autocomplete="off"></div>
      <div class="field"><label for="${prefix}-kg">Hmotnosť (kg)</label><input id="${prefix}-kg" inputmode="decimal" autocomplete="off"></div>
      <div class="field"><label for="${prefix}-cm">Výška (cm)</label><input id="${prefix}-cm" inputmode="decimal" autocomplete="off"></div>
      <div class="field"><label for="${prefix}-cr">Kreatinín (µmol/l)</label><input id="${prefix}-cr" inputmode="decimal" autocomplete="off"></div>
    </div>`;
  }
  function read(root, prefix) {
    const q = s => root.querySelector('#' + prefix + '-' + s);
    const on = root.querySelector('#' + prefix + '-sex button.on');
    return { sex: on ? on.dataset.v : 'm', age: q('age').value, kg: q('kg').value, cm: q('cm').value, cr: q('cr').value };
  }
  function wireSex(root, prefix, cb) {
    const seg = root.querySelector('#' + prefix + '-sex');
    seg.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; seg.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); cb(); });
  }
  function result(r) {
    if (!r) return '<p class="hint">Zadajte vek, hmotnosť a kreatinín (výška je potrebná na ideálnu / upravenú hmotnosť).</p>';
    let h = '<div class="kv"><div><small>CrCl (Cockcroft–Gault)</small><b>' + f0(r.crcl) + ' ml/min</b></div>' +
      '<div><small>Použitá hmotnosť</small><b>' + f1(r.w) + ' kg</b></div>' +
      (r.ibw ? '<div><small>IBW (Devine)</small><b>' + f1(r.ibw) + ' kg</b></div>' : '') +
      '<div><small>CrCl so skutočnou hmotnosťou</small><b>' + f0(r.actual) + ' ml/min</b></div></div>';
    h += '<p class="hint">Hmotnosť: ' + r.wName + '. SPC pre DOAC počítajú CrCl so skutočnou hmotnosťou.</p>';
    if (r.noHeight) h += '<p class="hint">Zadajte výšku na výpočet ideálnej / upravenej hmotnosti.</p>';
    return h;
  }

  window.CRCL = { compute, form, read, wireSex, result };

  window.KALKULACKY = window.KALKULACKY || {};
  window.KALKULACKY.crcl = function (root) {
    root.innerHTML = `<p class="hint">Cockcroft–Gault, kreatinín v µmol/l: CrCl = (140 − vek) × hmotnosť × 1,23 / kreatinín (muž), × 1,04 (žena).</p>
      <div class="calc">${form('cc')}</div><div class="calc" id="cc-out"></div>
      <p class="hint">Hmotnosť: ak skutočná hmotnosť (TBW) &lt; IBW → TBW; ak je TBW do 120 % IBW → IBW; ak TBW &gt; 120 % IBW → upravená hmotnosť IBW + 0,4 × (TBW − IBW). IBW podľa Devineho: muž 50 kg, žena 45,5 kg + 0,91 kg na každý cm nad 152,4 cm.</p>`;
    const go = () => { root.querySelector('#cc-out').innerHTML = result(compute(read(root, 'cc'))); };
    wireSex(root, 'cc', go);
    root.addEventListener('input', go);
    go();
  };
})();
