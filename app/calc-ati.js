/* Dávky pri tracheálnej intubácii pri vedomí (ATI).
   Všetky hodnoty sú z STP „ATI technika“ (revízia 0, platné od 01.11.2026), kap. 7.1 – 7.3.
   LBW sa zadáva ručne – STP neuvádza vzorec na jej výpočet. */
(function () {
  'use strict';
  const MAX_MGKG = 9, VSTREK = 4.6, ML4 = 40, COPH = 125 / 2.5;
  const num = v => { const x = parseFloat(String(v == null ? '' : v).replace(/\s/g, '').replace(',', '.')); return isFinite(x) && x >= 0 ? x : 0; };
  const f = (x, d) => x.toLocaleString('sk-SK', { maximumFractionDigits: d == null ? 1 : d });
  const down = (x, d) => { const k = Math.pow(10, d); return Math.floor(x * k + 1e-9) / k; };
  const kv = (l, v) => `<div><small>${l}</small><b>${v}</b></div>`;
  const field = (id, label) => `<div class="field"><label for="ati-${id}">${label}</label><input id="ati-${id}" inputmode="decimal" autocomplete="off"></div>`;

  function lidokain(o) {
    const mg = num(o.spr) * VSTREK + num(o.ml4) * ML4 + num(o.coph) * COPH + num(o.ine);
    const lbw = num(o.lbw), max = lbw * MAX_MGKG;
    return { mg, lbw, max, zost: max - mg, mgkg: lbw ? mg / lbw : null };
  }
  function lieky(kg) {
    return { glyko: 4 * kg, atropin: Math.min(20 * kg, 500), atropinMax: 20 * kg > 500, ket1: 0.25 * kg, ket2: 0.5 * kg };
  }
  window.ATI = { lidokain, lieky };

  window.KALKULACKY = window.KALKULACKY || {};
  window.KALKULACKY.ati = function (root) {
    root.innerHTML = `<p class="hint">Hodnoty podľa <a href="#/stp-ati/stp-ati--7-postup-ati">STP ATI technika</a>.</p>
      <div class="calc"><h2>Kumulatívna dávka lidokaínu</h2>
        <div class="grid">${field('lbw', 'LBW – štíhla telesná hmotnosť (kg)')}${field('spr', 'Lidokaín 10 % sprej (počet vstrekov)')}${field('ml4', 'Lidokaín 4 % (ml, vrátane blokád)')}${field('coph', 'Co-phenylcaine (ml)')}${field('ine', 'Iný lidokaín, napr. gél (mg)')}</div>
        <div class="out" id="ati-lido" aria-live="polite"></div>
        <p class="hint">Maximum 9 mg/kg LBW zo všetkých ciest podania. 1 vstrek 10 % = 4,6 mg; 1 ml 4 % = 40 mg; co-phenylcaine 2,5 ml = 125 mg. Vzorec na LBW ani obsah lidokaínu v géli STP neuvádza, preto sa zadávajú ručne.</p></div>
      <div class="calc"><h2>Premedikácia a ketamín</h2>
        <div class="grid">${field('kg', 'Hmotnosť (kg)')}</div>
        <div class="out" id="ati-lieky" aria-live="polite"></div></div>`;
    const v = id => root.querySelector('#ati-' + id).value;
    const go = () => {
      const r = lidokain({ lbw: v('lbw'), spr: v('spr'), ml4: v('ml4'), coph: v('coph'), ine: v('ine') });
      let h = '<div class="kv">' + kv('Podané spolu', f(r.mg) + ' mg') + (r.lbw ? kv('Maximum (9 mg/kg LBW)', f(down(r.max, 1)) + ' mg') + kv('Podané na kg LBW', f(r.mgkg, 2) + ' mg/kg') : '') + '</div>';
      if (!r.lbw) h += '<p class="hint">Zadajte LBW na výpočet maximálnej dávky.</p>';
      else if (r.zost < -1e-9) h += '<p class="warn"><b>Maximálna dávka je prekročená o ' + f(-r.zost) + ' mg.</b> Ďalší lidokaín nepodávať, sledovať príznaky LAST, 20 % lipidová emulzia musí byť dostupná.</p>';
      else h += '<div class="kv">' + kv('Zostáva do maxima', f(down(r.zost, 1)) + ' mg') + kv('to je lidokaín 4 %', f(down(r.zost / ML4, 1)) + ' ml') + kv('alebo lidokaín 10 % sprej', f(down(r.zost / VSTREK, 0)) + ' vstrekov') + '</div>';
      root.querySelector('#ati-lido').innerHTML = h;
      const kg = num(v('kg')), l = lieky(kg);
      root.querySelector('#ati-lieky').innerHTML = !kg ? '<p class="hint">Zadajte hmotnosť.</p>' :
        '<div class="kv">' + kv('Glykopyrolát 4 µg/kg (preferovaný)', f(l.glyko, 0) + ' µg') + kv('Atropín 20 µg/kg (alternatíva)', f(l.atropin, 0) + ' µg' + (l.atropinMax ? ' (max.)' : '')) + kv('Ketamín bolus 0,25–0,5 mg/kg i.v.', f(l.ket1) + ' – ' + f(l.ket2) + ' mg') + '</div>' +
        '<p class="hint">Glykopyrolát s.c./i.m. asi 1 hodinu vopred alebo i.v. pri príchode na sálu. Atropín asi 20 min pred výkonom, max. 500 µg. Ketamín je alternatívny prístup k sedácii.</p>';
    };
    root.addEventListener('input', go); go();
  };
})();
