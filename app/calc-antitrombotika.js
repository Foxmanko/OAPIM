/* Antitrombotiká pred výkonom – pravidlá výhradne zo ŠP „Antikoagulanciá a antiagreganciá v perioperačnom období“ (rozšírená verzia, tab. 5 a 6) */
(function () {
  'use strict';
  const H = 1, D = 24; // hodiny
  const PROC = [
    ['min', 'Výkon s minimálnym rizikom krvácania (krvácanie dobre kontrolovateľné)'],
    ['low', 'Výkon s nízkym až stredným rizikom krvácania'],
    ['high', 'Výkon s vysokým rizikom krvácania'],
    ['vhigh', 'Výkon s veľmi vysokým rizikom (intrakraniálny / spinálny neurochirurgický, vitreoretinálny, niektoré urologické)'],
    ['neur', 'Neuraxiálna blokáda (SAB / EA / epidurálny katéter) alebo hlboká nervová blokáda'],
    ['sup', 'Povrchová periférna nervová blokáda']
  ];
  const DRUGS = [
    ['asa', 'ASA (kyselina acetylsalicylová)', ['≤ 200 mg/deň', '> 200 mg/deň']],
    ['clop', 'Klopidogrel'], ['tica', 'Tikagrelor'], ['pras', 'Prasugrel'], ['cang', 'Kangrelor i.v.'], ['cilo', 'Cilostazol'],
    ['warf', 'Warfarín'],
    ['apix', 'Apixaban', ['nízka dávka', 'vysoká dávka']], ['riva', 'Rivaroxaban', ['nízka dávka', 'vysoká dávka']],
    ['edox', 'Edoxaban', ['nízka dávka', 'vysoká dávka']], ['dabi', 'Dabigatran', ['nízka dávka', 'vysoká dávka']],
    ['lmwh', 'LMWH (enoxaparín, nadroparín, dalteparín)', ['nízka (profylaktická)', 'vysoká (terapeutická)']],
    ['fonda', 'Fondaparinux', ['≤ 2,5 mg/deň', '> 2,5 mg/deň']],
    ['ufhiv', 'UFH i.v.', ['nízka (< 100 IU/kg/deň)', 'vysoká']], ['ufhsc', 'UFH s.c.', ['nízka (< 200 IU/kg/deň)', 'vysoká (> 200 IU/kg/deň)']]
  ];
  const NOAC_DOSE_HELP = 'Nízka vs. vysoká dávka NOAC: pozri tab. 4 v kapitole <a href="#/antitrombotika-rozsirena">Antitrombotiká – rozšírená verzia</a> (vysoká = napr. prevencia CMP pri NVAF, liečba DVT/PE).';

  // r = {h: [min, max] hodín pred výkonom | none: true | contra: text, after: text, note: text}
  function rule(drug, hi, proc, crcl) {
    const ncs = ['min', 'low', 'high', 'vhigh'].includes(proc);
    const bleedHigh = proc === 'high' || proc === 'vhigh';
    const c = crcl;
    if (proc === 'sup') return { none: true, note: 'Povrchové periférne blokády môžu byť vykonávané bez vysadenia antikoagulancií / antiagregancií po zvážení všetkých rizík; vysadenie nie je povinné.' };
    if (ncs) {
      switch (drug) {
        case 'asa':
          if (proc === 'vhigh') return { h: [7 * D, 7 * D], after: 'Obnoviť do 48 hodín po výkone.', note: 'Pri DAPT vysadiť ASA len ako poslednú možnosť pri veľmi vysokom riziku, a to najmenej 3 dni pred NCS.' };
          return { none: true, note: 'ASA zvyčajne neprerušujeme.' };
        case 'clop': return { h: [5 * D, 5 * D], after: 'Obnoviť do 48 hodín po výkone.' };
        case 'tica': return { h: [3 * D, 5 * D], after: 'Obnoviť do 48 hodín po výkone.' };
        case 'pras': return { h: [7 * D, 7 * D], after: 'Obnoviť do 48 hodín po výkone.' };
        case 'cang': return { h: [3, 3] };
        case 'cilo': return { missing: true };
        case 'warf':
          if (proc === 'min') return { none: true, note: 'Zákroky s nízkym rizikom krvácania nevyžadujú prerušenie, INR na dolnej terapeutickej hranici.' };
          return { h: [5 * D, 5 * D], note: 'INR perioperačne pod 1,5. Pri poklese INR pod 2 zvážiť bridging LMWH pri vysokom trombotickom riziku: mechanická chlopňa, TIA/iCMP v anamnéze, FiP s CHA₂DS₂-VASc ≥ 7, HŽT/embólia počas posledných 3 mesiacov. Posledná terapeutická dávka LMWH 24 h pred výkonom.' };
        case 'apix': case 'riva': case 'edox': {
          if (proc === 'min') return { h: [12, 24], note: 'Malé riziko krvácania: prerušenie nie dlhšie ako 12 – 24 h.', after: 'NOAC znovu 6 – 8 h po výkone s rýchlou úplnou hemostázou, 48 – 72 h ak riziko krvácania prevažuje.' };
          if (c !== null && c < 15) return { contra: 'CrCl < 15 ml/min: bez schválenej indikácie.' };
          let h = bleedHigh ? [48, 48] : [24, 24];
          let note = '';
          if (c !== null && c < 30 && !bleedHigh) { h = [36, 36]; note = 'CrCl 15 – 30 ml/min (tabuľka v skrátenej verzii). '; }
          if (drug === 'edox' && c !== null && c < 30) note += 'Edoxaban: pri CrCl < 30 ml/min sa intervaly predlžujú (presný interval nie je stanovený) – pri neistote zmerať hladinu NOAC. ';
          return { h, note: note + 'Bridging LMWH sa neodporúča. Pri neistote zmerať hladinu NOAC (bezpečné < 30 ng/ml).', after: 'NOAC znovu 6 – 8 h po výkone s rýchlou úplnou hemostázou, 48 – 72 h ak riziko krvácania prevažuje.' };
        }
        case 'dabi': {
          if (proc === 'min') return { h: [12, 24], note: 'Malé riziko krvácania: prerušenie nie dlhšie ako 12 – 24 h.', after: 'NOAC znovu 6 – 8 h po výkone s rýchlou úplnou hemostázou, 48 – 72 h ak riziko krvácania prevažuje.' };
          if (c === null) return { needCrcl: true };
          if (c < 30) return { contra: 'CrCl < 30 ml/min: neindikované.' };
          const t = c >= 80 ? [24, 48] : c >= 50 ? [36, 72] : [48, 96];
          const v = bleedHigh ? t[1] : t[0];
          return { h: [v, v], note: 'Bridging LMWH sa neodporúča. Pri neistote zmerať hladinu NOAC (bezpečné < 30 ng/ml).', after: 'NOAC znovu 6 – 8 h po výkone s rýchlou úplnou hemostázou, 48 – 72 h ak riziko krvácania prevažuje.' };
        }
        case 'lmwh': return hi ? { h: [24, 24], note: 'Posledná terapeutická dávka 24 h pred výkonom (polovičná denná dávka), prípadne deň pred výkonom len večerná profylaktická dávka. CAVE prípravky Forte (1× denne).' } : { h: [12, 12], note: 'Pri renálnej insuficiencii interval predĺžiť.' };
        case 'fonda': return { h: [36, 48] };
        case 'ufhiv': return { h: [4, 6], after: 'Znovu najskôr 24 hodín po výkone.' };
        case 'ufhsc': return { h: bleedHigh ? [12, 24] : [4, 6] };
      }
    }
    // neuraxiálna / hlboká blokáda
    switch (drug) {
      case 'asa': return hi ? { h: [3 * D, 7 * D], after: 'Obnoviť 6 hodín po výkone.' } : { none: true, after: 'Pokračovať.', note: 'ASA do 200 mg/deň nevysadzujeme.' };
      case 'clop': return { h: [5 * D, 7 * D], after: 'Klopidogrel 75 mg ihneď, 300 mg o 48 h. Pri zavedenom katétri až po jeho extrakcii.' };
      case 'tica': return { h: [5 * D, 5 * D], after: 'Po 24 hodinách. Pri zavedenom katétri až po jeho extrakcii.' };
      case 'pras': return { h: [7 * D, 7 * D], after: 'Po 24 hodinách. Pri zavedenom katétri až po jeho extrakcii.' };
      case 'cang': return { h: [3, 3], after: 'Po 8 hodinách.' };
      case 'cilo': return { h: [2 * D, 2 * D], after: 'Najskôr 6 hodín po výkone.' };
      case 'warf': return { h: [5 * D, 5 * D], note: 'Podmienka: INR v normálnom rozmedzí.', after: 'Ďalšia dávka warfarínu až po extrakcii epidurálneho katétra, dovtedy nízke dávky LMWH.' };
      case 'apix': case 'riva': case 'edox': {
        const after = 'NOAC znovu 24 h od punkcie; pri katétri 24 h po jeho extrakcii. Na premostenie možné nízke dávky LMWH.';
        if (hi) {
          if (c !== null && c < 30) return { level: true, note: 'CrCl < 30 ml/min: riadiť sa hladinou NOAC v plazme (bezpečné < 30 ng/ml).', after };
          return { h: [72, 72], after, note: c === null ? 'Pri CrCl < 30 ml/min riadiť sa hladinou NOAC. ' : '' };
        }
        if (drug === 'apix') return { h: [36, 36], after };
        if (c !== null && c < 30) return { h: [30, 30], after };
        return { h: [24, 24], after, note: c === null ? 'Pri CrCl < 30 ml/min aspoň 30 h.' : '' };
      }
      case 'dabi': {
        const after = 'NOAC znovu 24 h od punkcie; pri katétri 24 h po jeho extrakcii.';
        if (c === null) return { needCrcl: true };
        if (!hi) {
          if (c < 30) return { contra: 'CrCl < 30 ml/min: liečba dabigatranom je kontraindikovaná.' };
          return { h: c < 50 ? [72, 72] : [48, 48], after };
        }
        if (c < 50) return { h: [96, 120], level: true, note: 'Riadiť sa hladinou v plazme (bezpečné < 30 ng/ml).', after };
        return { h: [72, 72], after };
      }
      case 'lmwh':
        if (hi) return { h: c !== null && c < 30 ? [48, 48] : [24, 24], note: (c !== null && c < 30 ? 'CrCl < 30: vynechať 48 h alebo znížiť dávku na polovicu. ' : '') + 'Ak je odstup < 24 h, vyšetriť anti-Xa (bezpečné ≤ 0,1 IU/ml). Pri zavedenom katétri vysokú dávku nepodávať. Extrakcia katétra najskôr 24 h po vysokej dávke.', after: 'Podľa indikácie a rizika krvácania vs. trombózy (najskôr po 6 h). Po extrakcii katétra ďalšia nízka dávka najskôr o 4 h.' };
        return { h: c !== null && c < 30 ? [24, 24] : [12, 12], note: (c !== null && c < 30 ? 'CrCl < 30: vynechať 24 h alebo znížiť dávku na polovicu. ' : '') + 'Extrakcia katétra najskôr 12 h po nízkej dávke. Pri krvavej punkcii predĺžiť interval podania LMWH na 24 h.', after: '6 – 12 h po výkone podľa pooperačnej tromboprofylaxie. Po extrakcii katétra najskôr o 4 h.' };
      case 'fonda':
        if (hi) return { contra: 'Vysoké dávky (> 2,5 mg/deň): neuraxiálna blokáda sa neodporúča.' };
        return { h: c !== null && c < 50 ? [72, 72] : [36, 36], note: c !== null && c < 50 ? 'CrCl < 50 ml/min: 72 h, alebo znížiť dávku aspoň na 1,5 mg/deň.' : '', after: '6 – 12 h podľa pooperačnej tromboprofylaxie.' };
      case 'ufhiv': return hi ? { h: [6, 6], note: 'Vysoká dávka i.v.: odstup minimálne 6 h, APTT musí byť v norme.', after: 'Podľa indikácie; vysoká dávka až po extrakcii katétra.' } : { h: [4, 6], note: 'Nízka dávka (< 100 IU/kg/deň i.v.).', after: 'Podľa indikácie; vysoká dávka až po extrakcii katétra.' };
      case 'ufhsc': return hi ? { h: [12, 12], note: 'Vysoká dávka s.c. (> 200 IU/kg/deň): odstup minimálne 12 h, APTT musí byť v norme. Pri UFH > 4 dni vyšetriť trombocyty.', after: 'Vysoká dávka až po extrakcii katétra, dovtedy nízke dávky.' } : { h: [4, 6], note: 'Nízka dávka (< 200 IU/kg/deň s.c.).', after: 'Podľa pooperačnej tromboprofylaxie.' };
    }
    return { missing: true };
  }

  const fmtH = h => h % 24 === 0 && h >= 48 ? (h / 24) + ' dní' : h + ' h';
  const fmtRange = r => r[0] === r[1] ? fmtH(r[0]) : (r[0] % 24 === 0 && r[1] % 24 === 0 && r[0] >= 48 ? (r[0] / 24) + ' – ' + (r[1] / 24) + ' dní' : r[0] + ' – ' + r[1] + ' h');
  const fmtDT = d => d.toLocaleString('sk-SK', { weekday: 'short', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });
  const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

  window.KALKULACKY = window.KALKULACKY || {};
  window.KALKULACKY.antitrombotika = function (root) {
    root.innerHTML = `
    <p class="hint">Pravidlá podľa ŠP <a href="#/antitrombotika-rozsirena">Antikoagulanciá a antiagreganciá v perioperačnom období</a> (tab. 5 a 6). Pri rozhodovacej neistote konzultovať kardiológa, hematológa alebo neurológa. Štandard nenahrádza SPC lieku.</p>
    <div class="calc">
      <h2>1. Výkon</h2>
      <div class="field"><label for="at-proc">Typ výkonu</label><select id="at-proc">${PROC.map(p => `<option value="${p[0]}">${p[1]}</option>`).join('')}</select></div>
      <p class="hint">Riziko krvácania podľa výkonu: tab. 1 v kapitole <a href="#/antitrombotika-rozsirena">Antitrombotiká – rozšírená verzia</a>. Hlboké vs. povrchové blokády: tab. 7.</p>
      <div class="grid" style="margin-top:10px">
        <div class="field"><label for="at-crcl">Klírens kreatinínu (ml/min)</label><input id="at-crcl" inputmode="decimal" autocomplete="off" placeholder="nepovinné"></div>
        <div class="field"><label for="at-when">Plánovaný výkon (dátum a čas)</label><input id="at-when" type="datetime-local"></div>
      </div>
      <details class="at-cc" style="margin-top:10px"><summary>Vypočítať CrCl z kreatinínu (Cockcroft–Gault)</summary>
        <div style="margin-top:10px">${window.CRCL ? window.CRCL.form('atc') : ''}</div>
        <div class="field" style="margin-top:10px"><label>Do intervalov použiť</label><div class="seg" id="atc-use"><button type="button" data-v="rec" class="on">CrCl s odporúčanou hmotnosťou</button><button type="button" data-v="act">CrCl so skutočnou hmotnosťou (SPC)</button></div></div>
        <div id="atc-out"></div>
      </details>
    </div>
    <div class="calc">
      <h2>2. Lieky pacienta</h2>
      <p class="hint">Zaškrtnite liek, zvoľte dávku a voliteľne čas poslednej dávky.</p>
      <div id="at-drugs">${DRUGS.map(d => `
        <div class="at-row" data-id="${d[0]}">
          <label class="at-check"><input type="checkbox"> <span>${d[1]}</span></label>
          <div class="at-opts" hidden>
            ${d[2] ? `<div class="seg">${d[2].map((o, i) => `<button type="button" data-v="${i}" class="${i === 0 ? 'on' : ''}">${o}</button>`).join('')}</div>` : ''}
            <div class="field"><label>Posledná dávka (nepovinné)</label><input type="datetime-local" class="at-last"></div>
          </div>
        </div>`).join('')}
      </div>
      <p class="hint">${NOAC_DOSE_HELP}</p>
    </div>
    <div class="calc" id="at-out"><p class="hint">Zaškrtnite aspoň jeden liek.</p></div>`;
    const $ = s => root.querySelector(s);
    root.querySelectorAll('.at-row').forEach(row => {
      row.querySelector('input[type=checkbox]').addEventListener('change', e => { row.querySelector('.at-opts').hidden = !e.target.checked; calc(); });
      const seg = row.querySelector('.seg');
      if (seg) seg.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; seg.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); calc(); });
    });
    // výpočet CrCl → vyplní pole klírensu
    const ccCalc = () => {
      if (!window.CRCL) return;
      const r = window.CRCL.compute(window.CRCL.read(root, 'atc'));
      $('#atc-out').innerHTML = window.CRCL.result(r);
      if (r) { const use = root.querySelector('#atc-use button.on').dataset.v; $('#at-crcl').value = Math.round(use === 'act' ? r.actual : r.crcl); }
    };
    if (window.CRCL) {
      window.CRCL.wireSex(root, 'atc', () => { ccCalc(); calc(); });
      const useSeg = $('#atc-use');
      useSeg.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; useSeg.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); ccCalc(); calc(); });
      root.querySelector('.at-cc').addEventListener('input', ccCalc, true);
    }
    root.addEventListener('input', calc);
    root.addEventListener('change', calc);

    function calc() {
      const proc = $('#at-proc').value;
      const cv = parseFloat(String($('#at-crcl').value).replace(',', '.'));
      const crcl = isFinite(cv) && cv > 0 ? cv : null;
      const when = $('#at-when').value ? new Date($('#at-when').value) : null;
      const rows = [...root.querySelectorAll('.at-row')].filter(r => r.querySelector('input[type=checkbox]').checked);
      const out = $('#at-out');
      if (!rows.length) { out.innerHTML = '<p class="hint">Zaškrtnite aspoň jeden liek.</p>'; return; }
      let h = '<h2>Odporúčanie</h2>';
      let latest = null;
      const ids = rows.map(r => r.dataset.id);
      rows.forEach(row => {
        const id = row.dataset.id; const d = DRUGS.find(x => x[0] === id);
        const on = row.querySelector('.seg button.on');
        const hi = on ? on.dataset.v === '1' : false;
        const last = row.querySelector('.at-last').value ? new Date(row.querySelector('.at-last').value) : null;
        const r = rule(id, hi, proc, crcl);
        let body = '';
        if (r.missing) body = '<p class="warn">Dokument pre tento liek a typ výkonu interval neuvádza.</p>';
        else if (r.needCrcl) body = '<p class="warn">Zadajte klírens kreatinínu – interval závisí od CrCl.</p>';
        else if (r.contra) body = '<p class="warn">' + r.contra + '</p>';
        else if (r.none) body = '<p><b>Nevysadzovať.</b></p>';
        else if (r.h) {
          body = '<p>Posledná dávka najmenej <b>' + fmtRange(r.h) + '</b> pred výkonom' + (r.level ? ' (riadiť sa hladinou)' : '') + '.</p>';
          if (last) {
            const e1 = new Date(last.getTime() + r.h[0] * 3600e3), e2 = new Date(last.getTime() + r.h[1] * 3600e3);
            body += '<p>Výkon najskôr: <b>' + fmtDT(e1) + '</b>' + (r.h[0] !== r.h[1] ? ' – <b>' + fmtDT(e2) + '</b>' : '') + '</p>';
            if (!latest || e2 > latest) latest = e2;
            if (when) body += when >= e2 ? '<p style="color:var(--ok)">✓ Plánovaný termín vyhovuje.</p>' : when >= e1 ? '<p class="warn">Plánovaný termín je v rozmedzí odporúčaného intervalu.</p>' : '<p class="warn">✗ Plánovaný termín je skôr, ako dovoľuje interval.</p>';
          } else if (when) {
            const l1 = new Date(when.getTime() - r.h[1] * 3600e3), l2 = new Date(when.getTime() - r.h[0] * 3600e3);
            body += '<p>Poslednú dávku podať najneskôr: <b>' + fmtDT(r.h[0] !== r.h[1] ? l1 : l2) + '</b>' + (r.h[0] !== r.h[1] ? ' (pri kratšom intervale ' + fmtDT(l2) + ')' : '') + '</p>';
          }
        }
        if (r.note) body += '<p class="hint">' + r.note + '</p>';
        if (r.after) body += '<p class="hint"><b>Po výkone:</b> ' + r.after + '</p>';
        h += '<div class="box"><h3>' + esc(d[1]) + (d[2] ? ' – ' + esc(d[2][hi ? 1 : 0]) : '') + '</h3>' + body + '</div>';
      });
      if (latest) h += '<p><b>Výkon najskôr (všetky lieky): ' + fmtDT(latest) + '</b></p>';
      if (ids.includes('asa') && ids.some(x => ['clop', 'tica', 'pras'].includes(x)) && proc !== 'neur')
        h += '<p class="hint">DAPT: operáciu vykonať bez prerušenia ASA. U vysoko rizikových pacientov s nedávnou PCI (STEMI, vysoko rizikový NSTEMI) ponechať DAPT aspoň 3 mesiace pred NCS. Bridging antiagregačnej liečby sa neodporúča.</p>';
      if (proc === 'neur' && ['apix', 'riva', 'edox', 'dabi'].some(x => ids.includes(x)) && crcl !== null && crcl < 30)
        h += '<p class="warn">Skrátená verzia ŠP: pri CrCl < 30 ml/min sa neuroaxiálna blokáda neodporúča.</p>';
      out.innerHTML = h;
    }
    calc();
  };
})();
