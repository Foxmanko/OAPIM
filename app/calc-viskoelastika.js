/* Kalkulačka ROTEM / ClotPro – hodnoty výhradne zo ŠP „Manažment koagulopatie pri život ohrozujúcom krvácaní“ (ROTEM)
   a z flowchartu „Algoritmus manažmentu koagulopatie ClotPro“ (OAPIM). */
(function () {
  'use strict';
  const DEV = {
    rotem: {
      n: 'ROTEM', src: '#/koagulopatia',
      t: { fib: 'FIBTEM A5', exa5: 'EXTEM A5', exct: 'EXTEM CT', exml: 'EXTEM ML', inct: 'INTEM CT', hict: 'HEPTEM CT' },
      fibOk: 10, fibLow: 5, fibDoseMid: 'podaj 3 – 4 g fibrinogénu', fibDoseLow: 'podaj 6 g fibrinogénu', fibMidLabel: '5 – 9 mm', fibLowLabel: '< 5 mm',
      exA5: 35, exA5post: 25, ctBad: v => v >= 85, ctLabel: '≥ 85 s', ctOkLabel: '< 85 s',
      ml: 15, txa: '1 g i.v. bolus počas 10 min + 1 g infúzne / 8 h, ak kontrolný ROTEM ukazuje pretrvávanie hyperfibrinolýzy',
      txaKg: null, intemBad: 240
    },
    clotpro: {
      n: 'ClotPro', src: '#/clotpro',
      t: { fib: 'FIB-test A5', exa5: 'EX-test A5', exct: 'EX-test CT', exml: 'EX-test ML', inct: 'IN-test CT', hict: 'HI-test CT', apml: 'AP-test ML' },
      fibOk: 10, fibLow: 6, fibDoseMid: 'podaj 3 – 4 g fibrinogénu (25 – 50 mg/kg)', fibDoseLow: 'podaj 6 g fibrinogénu', fibMidLabel: '6 – 9 mm', fibLowLabel: '< 6 mm',
      fibMassive: 12,
      exA5: 38, exA5post: 28, ctBad: v => v > 65, ctLabel: '> 65 s', ctOkLabel: '≤ 65 s',
      ml: 13, txa: '1 – 2 g i.v. bolus počas 10 min (20 mg/kg) + 1 g infúzia / 8 h, ak hyperfibrinolýza pretrváva na kontrolnom ClotPro',
      txaKg: 20, intemBad: 187, hiBad: 185, ratio: 1.25
    }
  };
  const num = v => { const x = parseFloat(String(v || '').replace(',', '.')); return isFinite(x) ? x : null; };
  const f1 = x => (Math.round(x * 10) / 10).toLocaleString('sk-SK');
  const f0 = x => Math.round(x).toLocaleString('sk-SK');

  window.KALKULACKY = window.KALKULACKY || {};
  window.KALKULACKY.viskoelastika = function (root) {
    let dev = 'rotem';
    try { dev = localStorage.getItem('oapim-ve-dev') || 'rotem'; } catch (e) { /* bez úložiska */ }
    root.innerHTML = `
    <p class="hint">Postup podľa <a href="#/koagulopatia">ŠP pre ROTEM</a> alebo <a href="#/clotpro">algoritmu pre ClotPro</a>. Kalkulačka nenahrádza klinické zhodnotenie; viskoelastické metódy nesmú oneskoriť podanie ERD a základné opatrenia (Ca²⁺, teplota, acidóza).</p>
    <div class="calc">
      <h2>Prístroj</h2>
      <div class="seg" id="ve-dev"><button type="button" data-v="rotem">ROTEM</button><button type="button" data-v="clotpro">ClotPro</button></div>
      <p class="hint" id="ve-devnote"></p>
    </div>
    <div class="calc" id="ve-ocr" hidden>
      <h2>Odfotiť obrazovku prístroja</h2>
      <p class="hint">Hodnoty sa rozpoznajú priamo v tomto zariadení, fotka sa nikam neodosiela. Pri prvom použití sa stiahne asi 10 MB, potom to funguje aj offline.</p>
      <label class="btn ocr-btn"><input type="file" accept="image/*" capture="environment" id="ve-photo" hidden>📷 Odfotiť obrazovku</label>
      <label class="btn ocr-btn"><input type="file" accept="image/*" id="ve-photo-gal" hidden>🖼️ Vybrať fotku z galérie</label>
      <div id="ve-ocr-st"></div>
    </div>
    <div class="calc">
      <h2>Hodnoty</h2>
      <div class="grid">
        <div class="field"><label for="ve-fib" data-t="fib"></label><input id="ve-fib" inputmode="decimal" autocomplete="off" placeholder="mm"></div>
        <div class="field"><label for="ve-exa5" data-t="exa5"></label><input id="ve-exa5" inputmode="decimal" autocomplete="off" placeholder="mm"></div>
        <div class="field"><label for="ve-exct" data-t="exct"></label><input id="ve-exct" inputmode="decimal" autocomplete="off" placeholder="s"></div>
        <div class="field"><label for="ve-exml" data-t="exml"></label><input id="ve-exml" inputmode="decimal" autocomplete="off" placeholder="% (nepovinné)"></div>
        <div class="field cp-only"><label for="ve-apml" data-t="apml"></label><input id="ve-apml" inputmode="decimal" autocomplete="off" placeholder="% (nepovinné)"></div>
        <div class="field"><label for="ve-inct" data-t="inct"></label><input id="ve-inct" inputmode="decimal" autocomplete="off" placeholder="s (nepovinné)"></div>
        <div class="field"><label for="ve-hict" data-t="hict"></label><input id="ve-hict" inputmode="decimal" autocomplete="off" placeholder="s (nepovinné)"></div>
        <div class="field"><label for="ve-kg">Hmotnosť (kg)</label><input id="ve-kg" inputmode="decimal" autocomplete="off" placeholder="na prepočet dávok"></div>
      </div>
      <div class="grid" style="margin-top:12px">
        <div class="field"><label for="ve-ac">Perorálne antikoagulanciá</label><select id="ve-ac">
          <option value="">neužíva / neznáme</option><option value="vka">VKA (warfarín)</option><option value="dabi">dabigatran</option><option value="xa">inhibítor FXa (rivaroxaban, apixaban)</option></select></div>
        <div class="field cp-only"><label for="ve-eca">ECA-test CT</label><select id="ve-eca"><option value="">nevyšetrený</option><option value="0">v norme</option><option value="1">predĺžený</option></select></div>
        <div class="field cp-only"><label for="ve-rvv">RVV-test CT</label><select id="ve-rvv"><option value="">nevyšetrený</option><option value="0">v norme</option><option value="1">predĺžený</option></select></div>
      </div>
      <div style="margin-top:10px">
        <label class="at-check"><input type="checkbox" id="ve-tbi"> <span>TBI (kraniotrauma)</span></label>
        <label class="at-check cp-only"><input type="checkbox" id="ve-mass"> <span>Masívne krvácanie</span></label>
        <label class="at-check ro-only"><input type="checkbox" id="ve-poly"> <span>Polytrauma s hemoragickým šokom</span></label>
      </div>
    </div>
    <div class="calc" id="ve-out"></div>`;
    const $ = s => root.querySelector(s);
    const seg = $('#ve-dev');
    seg.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; dev = b.dataset.v; try { localStorage.setItem('oapim-ve-dev', dev); } catch (x) { /* bez úložiska */ } setDev(); calc(); });
    root.addEventListener('input', e => { if (e.target.classList.contains('ocr-filled')) e.target.classList.remove('ocr-filled'); calc(); });
    root.addEventListener('change', e => { if (!/^ve-photo/.test(e.target.id)) calc(); });
    let ocrPending = false;
    if (window.VE_OCR && window.VE_OCR.available()) {
      $('#ve-ocr').hidden = false;
      const st = $('#ve-ocr-st');
      const onPhoto = async e => {
        const file = e.target.files && e.target.files[0]; e.target.value = '';
        if (!file) return;
        st.innerHTML = '<p class="hint" id="ve-ocr-prog">Rozpoznávam text…</p>';
        const labels = { 'loading tesseract core': 'Načítavam rozpoznávanie…', 'initializing tesseract': 'Pripravujem…', 'loading language traineddata': 'Načítavam jazykové dáta…', 'initializing api': 'Pripravujem…', 'recognizing text': 'Rozpoznávam text' };
        try {
          const r = await window.VE_OCR.recognize(file, (stat, pr) => { const el = $('#ve-ocr-prog'); if (!el || stat === 'recognizing text') return; el.textContent = stat === 'pass' ? 'Rozpoznávam text… ' + Math.round(pr * 100) + ' %' : (labels[stat] || 'Pripravujem…'); });
          if (r.dev && r.dev !== dev) { dev = r.dev; try { localStorage.setItem('oapim-ve-dev', dev); } catch (x) { /* bez úložiska */ } setDev(); }
          const F = window.VE_OCR.FIELDS, T = DEV[dev].t, got = [], miss = [], unsure = [];
          Object.keys(F).forEach(k => {
            const el = $('#ve-' + k); if (!el || (k === 'apml' && dev !== 'clotpro')) return;
            el.classList.remove('ocr-filled');
            if (r.values[k] !== undefined) { el.value = String(r.values[k]).replace('.', ','); el.classList.add('ocr-filled'); got.push(T[k] + ' ' + el.value); }
            else { el.value = ''; (r.conflict && r.conflict.includes(k) ? unsure : miss).push(T[k]); }
          });
          const url = URL.createObjectURL(file);
          st.innerHTML = (got.length
            ? '<div class="box take"><p><b>⚠ Skontrolujte každú hodnotu s obrazovkou prístroja.</b> Rozpoznávanie textu sa môže pomýliť (napr. 5 a S, 0 a O, desatinná čiarka). Rozpoznané (' + (r.dev ? DEV[r.dev].n : DEV[dev].n) + '): ' + got.join(' · ') + '.' + (unsure.length ? ' Nejednoznačne prečítané (nevyplnené): ' + unsure.join(', ') + '.' : '') + (miss.length ? ' Nerozpoznané: ' + miss.join(', ') + '.' : '') + (unsure.length || miss.length ? ' Doplňte ručne.' : '') + '</p></div>'
            : '<p class="warn">Hodnoty sa nepodarilo rozpoznať. Skúste fotku zblízka, rovno na obrazovku, bez odleskov, alebo zadajte hodnoty ručne.</p>') +
            '<figure class="schema"><img src="' + url + '" alt="Odfotená obrazovka"><figcaption>Vaša fotka (na porovnanie, nikam sa neodosiela)</figcaption></figure>';
          ocrPending = got.length > 0;
          calc();
        } catch (err) {
          st.innerHTML = '<p class="warn">Rozpoznávanie zlyhalo: ' + (err && err.message ? err.message : err) + '. Zadajte hodnoty ručne.</p>';
        }
      };
      $('#ve-photo').addEventListener('change', onPhoto);
      $('#ve-photo-gal').addEventListener('change', onPhoto);
      root.addEventListener('click', e => { if (e.target.id === 've-ocr-ok') { ocrPending = false; root.querySelectorAll('.ocr-filled').forEach(x => x.classList.remove('ocr-filled')); calc(); } });
    }
    setDev(); calc();

    function setDev() {
      const D = DEV[dev];
      seg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === dev));
      root.querySelectorAll('[data-t]').forEach(l => { l.textContent = D.t[l.dataset.t] || ''; });
      root.querySelectorAll('.cp-only').forEach(el => { el.hidden = dev !== 'clotpro'; });
      root.querySelectorAll('.ro-only').forEach(el => { el.hidden = dev !== 'rotem'; });
      $('#ve-devnote').innerHTML = dev === 'clotpro'
        ? 'ClotPro má iné referenčné hodnoty ako ROTEM – <a href="#/viskoelastika-referencie">porovnanie</a>.'
        : 'Hraničné hodnoty podľa ŠP pre ROTEM – <a href="#/viskoelastika-referencie">referenčné hodnoty</a>.';
    }

    function calc() {
      const D = DEV[dev]; const T = D.t; const cp = dev === 'clotpro';
      const fib = num($('#ve-fib').value), exa5 = num($('#ve-exa5').value), exct = num($('#ve-exct').value);
      const exml = num($('#ve-exml').value), apml = cp ? num($('#ve-apml').value) : null;
      const inct = num($('#ve-inct').value), hict = num($('#ve-hict').value);
      const kg = num($('#ve-kg').value);
      const ac = $('#ve-ac').value, eca = cp ? $('#ve-eca').value : '', rvv = cp ? $('#ve-rvv').value : '';
      const tbi = $('#ve-tbi').checked, mass = cp && $('#ve-mass').checked, poly = !cp && $('#ve-poly').checked;
      const out = $('#ve-out');
      if (ocrPending) {
        out.innerHTML = '<p><b>Hodnoty boli predvyplnené z fotky.</b> Porovnajte ich s obrazovkou prístroja (žlto označené polia), opravte prípadné chyby a potvrďte.</p><button type="button" class="btn" id="ve-ocr-ok">Hodnoty som skontroloval/a – vyhodnotiť</button>';
        return;
      }
      if (fib === null && exa5 === null && exct === null && exml === null && inct === null) {
        out.innerHTML = '<p class="hint">Zadajte aspoň ' + T.fib + ', ' + T.exa5 + ' a ' + T.exct + '.</p>'; return;
      }
      const kgTxt = (lo, hi, unit, per) => kg ? ' = <b>' + (hi && hi !== lo ? f0(lo * kg) + ' – ' + f0(hi * kg) : f0(lo * kg)) + ' ' + unit + '</b> pri ' + f1(kg) + ' kg' : '';
      const steps = [];
      const step = (title, cls, body) => steps.push('<div class="ve-step ' + cls + '"><div class="ve-h">' + title + '</div>' + body + '</div>');
      const todo = [];
      const amb = [];

      // KROK 1
      let fibLow = null;
      if (fib === null) step('KROK 1 · Fibrinogén (' + T.fib + ')', 'na', '<p>Nezadané.</p>');
      else if (fib < D.fibOk) {
        fibLow = true;
        const dose = fib < D.fibLow ? D.fibDoseLow : D.fibDoseMid + (cp ? kgTxt(25, 50, 'mg') : '');
        step('KROK 1 · Fibrinogén (' + T.fib + ' ' + f1(fib) + ' mm)', 'bad', '<p><b>' + T.fib + ' &lt; ' + D.fibOk + ' mm</b> (' + (fib < D.fibLow ? D.fibLowLabel : D.fibMidLabel) + '): ' + dose + '.</p><p>→ po podaní pokračuj na KROK 2.</p>');
        todo.push('Fibrinogén: ' + (fib < D.fibLow ? '6 g' : '3 – 4 g'));
      } else {
        fibLow = false;
        let b = '<p><b>' + T.fib + ' ≥ ' + D.fibOk + ' mm:</b> hladina fibrinogénu je dostatočná. → prejdi na KROK 2.</p>';
        if (cp) b += '<p class="hint">Pri masívnom krvácaní cieľ ' + T.fib + ' ≥ ' + D.fibMassive + ' mm.</p>';
        if (cp && mass && fib < D.fibMassive) {
          b += '<p class="warn">⚠ Masívne krvácanie a ' + T.fib + ' ' + f1(fib) + ' mm je pod cieľom ≥ ' + D.fibMassive + ' mm.</p><p><b>Upresnenie OAPIM (2. 12. 2026):</b> Ak je FIB-test A5 10 – 11 mm a pokračuje masívne krvácanie: <b>1 – 2 g fibrinogénu</b> alebo postup konzultuj s atestovaným lekárom.</p>';
          todo.push('Fibrinogén 1 – 2 g alebo konzultácia s atestovaným lekárom');
        }
        step('KROK 1 · Fibrinogén (' + T.fib + ' ' + f1(fib) + ' mm)', mass && cp && fib < D.fibMassive ? 'bad' : 'ok', b);
      }

      // KROK 2
      if (exa5 === null) step('KROK 2 · Pevnosť zrazeniny (' + T.exa5 + ')', 'na', '<p>Nezadané.</p>');
      else if (exa5 < D.exA5) {
        let b = '<p><b>' + T.exa5 + ' &lt; ' + D.exA5 + ' mm</b></p>';
        const target = 'cieľ trombocyty &gt; 50 × 10⁹/l' + (tbi ? ', <b>pri TBI &gt; 100 × 10⁹/l</b>' : ' (pri TBI &gt; 100 × 10⁹/l)');
        if (fibLow === false) { b += '<p>' + T.fib + ' ≥ ' + D.fibOk + ' mm → <b>podaj 1 TU trombocytov</b>, ' + target + '.</p>'; todo.push('Trombocyty 1 TU'); }
        else if (fibLow === true) b += '<p>' + T.fib + ' &lt; ' + D.fibOk + ' mm → najprv skoriguj fibrinogén (KROK 1). Ak po korekcii ' + T.exa5 + ' &lt; ' + D.exA5post + ' mm → ' + (cp ? 'podaj trombocyty' : 'zváž aj podanie trombocytov') + ' (' + target + ').</p>';
        else b += '<p>Zadajte ' + T.fib + ' – postup závisí od fibrinogénu.</p>';
        b += '<p>→ pokračuj na KROK 3.</p>';
        step('KROK 2 · Pevnosť zrazeniny (' + T.exa5 + ' ' + f1(exa5) + ' mm)', 'bad', b);
      } else step('KROK 2 · Pevnosť zrazeniny (' + T.exa5 + ' ' + f1(exa5) + ' mm)', 'ok', '<p><b>' + T.exa5 + ' ≥ ' + D.exA5 + ' mm:</b> pevnosť zrazeniny je dostatočná. → prejdi na KROK 3.</p>');

      // KROK 3
      if (exct === null) step('KROK 3 · Koagulačné faktory (' + T.exct + ')', 'na', '<p>Nezadané.</p>');
      else if (D.ctBad(exct)) {
        let b = '<p><b>' + T.exct + ' ' + D.ctLabel + '</b> – terapeutické možnosti:</p><ul>' +
          '<li><b>PCC 25 IU/kg</b>' + kgTxt(25, null, 'IU') + (cp ? '' : ' (vyhnúť sa zbytočne liberálnemu podaniu)') + '</li>' +
          '<li>FFP 20 ml/kg' + kgTxt(20, null, 'ml') + ' (pri PT/APTT &gt; 1,5× normy)</li>' +
          '<li>Reverzia antikoagulácie → vetva C' + (ac ? ' (nižšie)' : '') + '</li></ul>';
        if (fibLow === true && !cp) b += '<p class="hint">Predĺžený CT indikuje antikoagulanciá alebo deficit faktorov za predpokladu, že fibrinogén už bol znormalizovaný.</p>';
        step('KROK 3 · Koagulačné faktory (' + T.exct + ' ' + f0(exct) + ' s)', 'bad', b);
        todo.push('PCC 25 IU/kg alebo FFP 20 ml/kg (alebo reverzia antikoagulácie)');
      } else {
        const allOk = fibLow === false && exa5 !== null && exa5 >= D.exA5;
        step('KROK 3 · Koagulačné faktory (' + T.exct + ' ' + f0(exct) + ' s)', 'ok', '<p><b>' + T.exct + ' ' + D.ctOkLabel + '</b>' +
          (allOk ? ' a zároveň ' + T.exa5 + ' ≥ ' + D.exA5 + ' mm a ' + T.fib + ' ≥ ' + D.fibOk + ' mm: <b>nie sú potrebné ďalšie krvné prípravky.</b> Zopakuj ' + D.n + ' po transfúzii a sleduj známky hyperfibrinolýzy.' : ': faktory sú v poriadku.') + '</p>');
      }

      // A – hyperfibrinolýza
      const txaB = '<p>Terapia – <b>kyselina tranexámová (TXA):</b> ' + D.txa + (cp && kg ? '. 20 mg/kg' + kgTxt(20, null, 'mg') : '') + '.</p>';
      if (exml !== null) {
        if (exml >= D.ml) {
          let b = '<p><b>' + T.exml + ' ' + f1(exml) + ' % ≥ ' + D.ml + ' %</b> → ' + (cp ? 'podozrenie na hyperfibrinolýzu.' : 'hyperfibrinolýza.') + '</p>';
          if (cp) {
            if (apml === null) b += '<p>Konfirmácia: zlepšenie koagula v AP-test (AP-test ML &lt; 13 %). Zadajte AP-test ML.</p>' + txaB;
            else if (apml < 13) b += '<p>AP-test ML ' + f1(apml) + ' % &lt; 13 % → <b>potvrdená hyperfibrinolýza</b>.</p>' + txaB;
            else { b += '<p class="warn">⚠ AP-test ML ' + f1(apml) + ' % ≥ 13 % – zlepšenie v AP-test sa nepotvrdilo. </p><p><b>Upresnenie OAPIM (2. 12. 2026):</b> Mysli na <b>deficit faktora XIII</b>, vyšetri jeho hladinu a <b>TXA zatiaľ nepodávaj</b> – konzultuj atestovaného lekára.</p>'; todo.push('TXA zatiaľ nie – vyšetri FXIII, konzultuj atestovaného lekára'); }
          } else b += txaB;
          step('A · Hyperfibrinolýza', 'bad', b);
          if (!cp || (apml !== null && apml < 13)) todo.push('TXA');
          else if (apml === null) todo.push('TXA po potvrdení v AP-test');
        } else step('A · Hyperfibrinolýza', 'ok', '<p>' + T.exml + ' ' + f1(exml) + ' % &lt; ' + D.ml + ' % – bez známok hyperfibrinolýzy.</p>');
      }
      if (poly) step('A · Polytrauma s hemoragickým šokom', 'bad', '<p>Automaticky TXA 1 g ako bolus i.v. počas 10 minút + 1 g infúzne počas 8 hodín (nezávisle od kontrolného ROTEMu).</p>');

      // B – heparín vs. deficit faktorov
      if (inct !== null) {
        if (inct > D.intemBad) {
          let b = '<p><b>' + T.inct + ' ' + f0(inct) + ' s &gt; ' + D.intemBad + ' s</b> → porovnaj s ' + T.hict + '.</p>';
          const hep = '<p>→ <b>účinok heparínu</b>. Terapia: <b>protamín ' + (cp ? 'sulfát ' : '') + '25 – 50 mg i.v.</b>' + (cp ? '' : ' (2,5 – 5 ml)') + '</p>';
          const def = '<p>→ <b>deficit koagulačných faktorov</b>. Terapia: <b>PCC 15 – 25 IU/kg</b>' + kgTxt(15, 25, 'IU') + ' alebo FFP 10 – 15 ml/kg' + kgTxt(10, 15, 'ml') + '.</p>';
          if (hict === null) b += '<p>Zadajte ' + T.hict + '.</p>';
          else if (cp) {
            const r = inct / hict;
            if (r > D.ratio) b += '<p>IN-test CT / HI-test CT = ' + (Math.round(r * 100) / 100).toLocaleString('sk-SK') + ' &gt; 1,25</p>' + hep;
            else if (hict > D.hiBad) b += '<p>HI-test CT ' + f0(hict) + ' s &gt; 185 s – predĺženie trvá</p>' + def;
            else { b += '<p class="warn">⚠ Pomer IN/HI ' + (Math.round(r * 100) / 100).toLocaleString('sk-SK') + ' ≤ 1,25 a HI-test CT ' + f0(hict) + ' s ≤ 185 s.</p><p><b>Upresnenie OAPIM (2. 12. 2026):</b> Hodnotiť ako <b>účinok heparínu</b>; v prípade masívneho krvácania podať <b>protamín sulfát 25 mg i.v.</b>, ak pacient bral heparín alebo LMWH.</p>'; todo.push('Účinok heparínu – pri masívnom krvácaní protamín sulfát 25 mg i.v. (ak heparín/LMWH)'); }
          } else {
            b += hict < D.intemBad ? '<p>HEPTEM CT ' + f0(hict) + ' s &lt; 240 s – CT sa normalizuje</p>' + hep : '<p>HEPTEM CT ' + f0(hict) + ' s – CT ostáva predĺžený</p>' + def;
          }
          step('B · Heparín vs. deficit faktorov', 'bad', b);
        } else step('B · Heparín vs. deficit faktorov', 'ok', '<p>' + T.inct + ' ' + f0(inct) + ' s ≤ ' + D.intemBad + ' s.</p>');
      }

      // C – perorálne antikoagulanciá
      if (ac) {
        let b = '', bad = false;
        const pcc = 'PCC 25 – 50 IU/kg' + kgTxt(25, 50, 'IU');
        if (cp) {
          if (ac === 'vka') { bad = exct !== null && exct > 65; b = bad ? '<p>VKA a EX-test CT &gt; 65 s → <b>' + pcc + ' + vitamín K1 5 – 10 mg i.v.</b></p>' : '<p>VKA: EX-test CT nie je &gt; 65 s' + (exct === null ? ' (nezadané)' : '') + '.</p>'; }
          if (ac === 'dabi') { bad = eca === '1' || (inct !== null && inct > 187); b = bad ? '<p>Dabigatran a ' + (eca === '1' ? 'ECA-test CT predĺžený' : 'IN-test CT &gt; 187 s') + ' → <b>idarucizumab (Praxbind) 5 g i.v.</b>; ak nie je dostupný → ' + pcc + '.</p>' : '<p>Dabigatran: ECA-test CT predĺžený (alebo IN-test CT &gt; 187 s) nie je prítomný' + (eca === '' && inct === null ? ' (nezadané)' : '') + '.</p>'; }
          if (ac === 'xa') { bad = rvv === '1' || (exct !== null && exct > 65); b = bad ? '<p>Inhibítor FXa a ' + (rvv === '1' ? 'RVV-test CT predĺžený' : 'EX-test CT &gt; 65 s') + ' → <b>andexanet alfa</b>; ak nie je dostupný → ' + pcc + '.</p>' : '<p>Inhibítor FXa: RVV-test CT predĺžený (alebo EX-test CT &gt; 65 s) nie je prítomný' + (rvv === '' && exct === null ? ' (nezadané)' : '') + '.</p>'; }
        } else {
          bad = (exct !== null && exct >= 85) || (inct !== null && inct > 240);
          const tx = { vka: pcc + ' + 5 – 10 mg i.v. vitamínu K', dabi: 'idarucizumab (2 × 2,5 g = 5 g i.v.); ak nie je dostupný → ' + pcc, xa: 'andexanet alfa; ak nie je dostupný → ' + pcc }[ac];
          b = bad ? '<p>ROTEM ukazuje predĺžené CT a pacient užíva antikoagulanciá → <b>' + tx + '</b>.</p>' : '<p>CT nie je predĺžené' + (exct === null && inct === null ? ' (nezadané)' : '') + ' – reverzia podľa ROTEM nie je indikovaná.</p>';
        }
        step('C · Neutralizácia perorálnych antikoagulancií', bad ? 'bad' : 'ok', b);
      }

      let h = '<h2>Postup – ' + D.n + '</h2>';
      if (todo.length) h += '<div class="box"><b>Zhrnutie:</b> ' + todo.join(' · ') + '</div>';
      h += steps.join('');
      if (amb.length) h += '<p class="warn">Sporné situácie, ktoré dokument nerieši: ' + amb.join('; ') + '. Rozhoduje lekár.</p>';
      h += '<p class="hint">Kontrolný odber ' + D.n + ' 10 – 15 minút po ukončení podania jednotlivých terapeutických krokov. Zabezpeč normokalciémiu (iCa 1,1 – 1,3 mmol/l), normotermiu (36 – 37 °C) a korekciu acidózy (pH &lt; 7,2 zásadne znižuje účinnosť koagulácie).' +
        (dev === 'rotem' ? ' Pri pretrvávajúcom krvácaní napriek korekcii myslieť na deficit FXIII (<a href="#/koagulopatia">vetva D</a>).' : '') + '</p>';
      out.innerHTML = h;
    }
  };
})();
