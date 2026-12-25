/* SOFA-2, APACHE II, Clinical Frailty Scale (doplnené na žiadosť Michala 25. 12. 2026).
   Nepochádzajú z dokumentov OAPIM – bodovanie je z publikovaných zdrojov uvedených pri každej kalkulačke.
   Vstupy v jednotkách SI: krvné plyny v kPa, kreatinín a bilirubín v µmol/l. */
(function () {
  'use strict';
  window.KALKULACKY = window.KALKULACKY || {};
  const num = v => { const x = parseFloat(String(v == null ? '' : v).trim().replace(',', '.')); return isFinite(x) && x >= 0 ? x : null; };
  const fx = (x, d) => x.toLocaleString('sk-SK', { minimumFractionDigits: 0, maximumFractionDigits: d });
  const round = (x, d) => { const k = Math.pow(10, d); return Math.round(x * k + 1e-9) / k; };
  const KPA = 7.5; // 1 kPa = 7,5 mmHg (rovnako ako Horowitzov index)

  const field = (id, label, ph) => `<div class="field"><label for="${id}">${label}</label><input id="${id}" inputmode="decimal" autocomplete="off"${ph ? ` placeholder="${ph}"` : ''}></div>`;
  const select = (id, label, opts) => `<div class="field"><label for="${id}">${label}</label><select id="${id}">${opts.map(o => `<option value="${o[0]}">${o[1]}</option>`).join('')}</select></div>`;
  const check = (id, label, def) => `<label class="at-check"><input type="checkbox" id="${id}"> <span>${label}${def ? `<small class="sk-def">${def}</small>` : ''}</span></label>`;
  const box = (title, html) => `<div class="calc"><h2>${title}</h2>${html}</div>`;
  const kv = (label, val) => `<div><small>${label}</small><b>${val}</b></div>`;
  const NIE_Z_OAPIM = ' Skóre nepochádza z dokumentov OAPIM a nenahrádza klinické zhodnotenie.';

  function wire(root, vyhodnot) {
    const v = id => num(root.querySelector('#' + id).value);
    const s = id => root.querySelector('#' + id).value;
    const c = id => root.querySelector('#' + id).checked;
    const go = () => { root.querySelector('#js-out').innerHTML = vyhodnot(v, s, c); };
    root.addEventListener('input', go); root.addEventListener('change', go); go();
  }
  // FiO2 ako podiel; hodnoty nad 1 sú percentá. Mimo 21 – 100 % = null
  function fio2(x) { if (x !== null && x > 1) x = x / 100; return x !== null && x >= 0.21 && x <= 1 ? x : null; }

  // riadky: [názov, body alebo null, poznámka]
  function vysledok(nazov, max, riadky, upozornenia, pata) {
    const chyba = riadky.filter(r => r[1] === null).map(r => r[0]);
    const spolu = riadky.reduce((a, r) => a + (r[1] || 0), 0);
    return `<div class="kv">${kv(nazov + (chyba.length ? ' (neúplné)' : ''), spolu + ' / ' + max)}</div>` +
      (chyba.length ? `<p class="warn">Nezadané, počítané ako 0 bodov: ${chyba.join(', ')}.</p>` : '') +
      upozornenia.map(u => `<p class="warn">${u}</p>`).join('') +
      `<table><thead><tr><th>Položka</th><th>Body</th></tr></thead><tbody>${riadky.map(r => `<tr><td>${r[0]}${r[2] ? `<small class="sk-def">${r[2]}</small>` : ''}</td><td><b>${r[1] === null ? '–' : r[1]}</b></td></tr>`).join('')}</tbody></table>` + pata;
  }

  /* ---------- SOFA-2 (Ranzani a kol., JAMA 2025, tab. 2 vrátane poznámok) ---------- */
  function sofa2(d) {
    const w = [];
    // CNS
    let cns = d.gcs === '' ? null : +d.gcs;
    if (d.delir) cns = Math.max(cns || 0, 1);

    // Dýchanie
    let resp = null, respNote = '';
    const podpora = d.vent === 'adv' || d.vent === 'limit';
    if (d.vent === 'ecmo') { resp = 4; respNote = 'ECMO pre respiračné zlyhanie'; }
    else if (d.fio2 && d.pao2) {
      const r = round(d.pao2 / d.fio2, 1);
      respNote = 'PaO₂/FiO₂ ' + fx(r, 1) + ' kPa';
      resp = r > 40 ? 0 : r > 30 ? 1 : r > 20 ? 2 : r > 10 ? 3 : 4;
    } else if (d.fio2 && d.spo2) {
      if (d.spo2 >= 98) respNote = 'SpO₂/FiO₂ sa použije len pri SpO₂ &lt; 98 %';
      else {
        const r = round(d.spo2 / d.fio2, 0);
        respNote = 'SpO₂/FiO₂ ' + fx(r, 0) + ' (PaO₂ nezadané)';
        resp = r > 300 ? 0 : r > 250 ? 1 : r > 200 ? 2 : r > 120 ? 3 : 4;
      }
    }
    if (resp > 2 && !podpora && d.vent !== 'ecmo') { resp = 2; respNote += '; bez pokročilej ventilačnej podpory najviac 2 body'; }

    // Obeh
    let kvs = null, kvsNote = '';
    const na = d.na || 0, dopa = d.dopa || 0;
    if (d.mech) { kvs = 4; kvsNote = 'mechanická podpora obehu'; }
    else if (na > 0) {
      const ine = d.ine || dopa > 0;
      kvs = (na <= 0.2 ? 2 : na <= 0.4 ? 3 : 4);
      if (ine) kvs = Math.min(4, kvs + 1);
      kvsNote = 'noradrenalín + adrenalín ' + fx(na, 3) + ' µg/kg/min' + (ine ? ' + iné vazoaktívum' : '');
    } else if (dopa > 0 && !d.ine) { kvs = dopa <= 20 ? 2 : dopa <= 40 ? 3 : 4; kvsNote = 'samotný dopamín'; }
    else if (d.ine) { kvs = 2; kvsNote = 'iné vazopresorikum alebo inotropikum'; }
    else if (d.map !== null) {
      kvsNote = 'MAP ' + fx(d.map, 0) + ' mmHg bez vazoaktív';
      if (d.kvslimit) { kvs = d.map >= 70 ? 0 : d.map >= 60 ? 1 : d.map >= 50 ? 2 : d.map >= 40 ? 3 : 4; kvsNote += ' (nedostupné / limitácia liečby)'; }
      else kvs = d.map >= 70 ? 0 : 1;
    }

    // Pečeň
    const bil = d.bil === null ? null : d.bil <= 20.6 ? 0 : d.bil <= 51.3 ? 1 : d.bil <= 102.6 ? 2 : d.bil <= 205 ? 3 : 4;

    // Obličky – najhoršie z kreatinínu, diurézy a RRT
    let ren = d.krea === null ? null : d.krea <= 110 ? 0 : d.krea <= 170 ? 1 : d.krea <= 300 ? 2 : 3;
    if (+d.diureza > 0) ren = Math.max(ren || 0, +d.diureza);
    if (d.rrt) ren = 4;

    // Hemostáza
    const plt = d.plt === null ? null : d.plt > 150 ? 0 : d.plt > 100 ? 1 : d.plt > 80 ? 2 : d.plt > 50 ? 3 : 4;

    if (d.krea !== null && d.krea > 0 && d.krea < 15) w.push('Kreatinín je nezvyčajne nízky – zadáva sa v µmol/l, nie v mg/dl.');
    if (d.pao2 !== null && d.pao2 > 90) w.push('PaO₂ je nezvyčajne vysoké – zadáva sa v kPa, nie v mmHg.');
    if (d.plt !== null && d.plt > 2000) w.push('Trombocyty sa zadávajú v ×10⁹/l.');
    if (na > 5) w.push('Dávka sa zadáva v µg/kg/min, nie v ml/h.');
    return { w, r: [['CNS', cns], ['Dýchanie', resp, respNote], ['Obeh', kvs, kvsNote], ['Pečeň (bilirubín)', bil], ['Obličky', ren], ['Hemostáza (trombocyty)', plt]] };
  }

  window.KALKULACKY.sofa2 = function (root) {
    root.innerHTML = `<p class="hint">Hodnotí sa najhoršia hodnota každého systému za 24 hodín.</p>` +
      box('CNS', `<div class="grid" style="grid-template-columns: minmax(0, 480px)">${select('s2-gcs', 'GCS (pri sedácii posledné pred sedáciou; ak nie je známe, 0 bodov)', [
        ['', 'vyberte'], ['0', '15'], ['1', '13 – 14 (alebo lokalizuje bolesť)'], ['2', '9 – 12 (alebo uhýba na bolesť)'],
        ['3', '6 – 8 (alebo flexia na bolesť)'], ['4', '3 – 5 (alebo extenzia, bez reakcie, generalizovaný myoklonus)']])}</div>` +
        check('s2-delir', 'Medikamentózna liečba delíria', 'najmenej 1 bod aj pri GCS 15')) +
      box('Dýchanie', `<div class="grid">${field('s2-pao2', 'PaO₂ (kPa)')}${field('s2-fio2', 'FiO₂', 'napr. 0,4 alebo 40 %')}${field('s2-spo2', 'SpO₂ (%), len ak nie je PaO₂')}${select('s2-vent', 'Ventilačná podpora', [
        ['0', 'žiadna pokročilá'], ['adv', 'pokročilá: HFNO, CPAP, BiPAP, NIV, UPV'], ['limit', 'potrebná, ale nedostupná / limitácia liečby'], ['ecmo', 'ECMO pre respiračné zlyhanie']])}</div>`) +
      box('Obeh', `<div class="grid">${field('s2-map', 'MAP (mmHg)')}${field('s2-na', 'Noradrenalín + adrenalín spolu (µg/kg/min)')}${field('s2-dopa', 'Dopamín (µg/kg/min)')}</div>` +
        check('s2-ine', 'Iné vazopresorikum alebo inotropikum', 'v akejkoľvek dávke, napr. vazopresín, dobutamín, milrinon, levosimendan') +
        check('s2-mech', 'Mechanická podpora obehu', 'VA-ECMO, IABP, LVAD, mikroaxiálna pumpa') +
        check('s2-kvslimit', 'Vazoaktíva nedostupné alebo limitácia liečby', 'boduje sa podľa samotného MAP') +
        '<p class="hint">Vazoaktíva sa rátajú len pri kontinuálnej i.v. infúzii ≥ 1 h. Dávka noradrenalínu je v báze (1 mg bázy = 2 mg bitartrátu monohydrátu).</p>') +
      box('Pečeň, obličky, hemostáza', `<div class="grid">${field('s2-bil', 'Bilirubín celkový (µmol/l)')}${field('s2-krea', 'Kreatinín (µmol/l)')}${field('s2-plt', 'Trombocyty (×10⁹/l)')}${select('s2-diureza', 'Diuréza', [
        ['0', 'bez kritéria'], ['1', '&lt; 0,5 ml/kg/h počas 6 – 12 h'], ['2', '&lt; 0,5 ml/kg/h počas ≥ 12 h'], ['3', '&lt; 0,3 ml/kg/h ≥ 24 h alebo anúria ≥ 12 h']])}</div>` +
        check('s2-rrt', 'Náhrada funkcie obličiek (RRT) alebo splnené kritériá', 'aj chronická dialýza a dni medzi intermitentnými dialýzami; nie RRT len z nerenálnej indikácie. Kritériá bez RRT: kreatinín &gt; 110 µmol/l alebo oligúria &lt; 0,3 ml/kg/h &gt; 6 h, a k tomu aspoň jedno: K⁺ ≥ 6,0 mmol/l, alebo pH ≤ 7,20 spolu s HCO₃⁻ ≤ 12 mmol/l')) +
      `<div class="calc" id="js-out" aria-live="polite"></div>
      <p class="hint">Zdroj: Ranzani a kol., JAMA 2025; 334: 2090 – 2103 (SOFA-2). Hranice sa líšia od pôvodného SOFA z roku 1996, skóre nie sú zameniteľné.${NIE_Z_OAPIM}</p>`;
    wire(root, (v, s, c) => {
      const o = sofa2({
        gcs: s('s2-gcs'), delir: c('s2-delir'), pao2: v('s2-pao2'), fio2: fio2(v('s2-fio2')), spo2: v('s2-spo2'), vent: s('s2-vent'),
        map: v('s2-map'), na: v('s2-na'), dopa: v('s2-dopa'), ine: c('s2-ine'), mech: c('s2-mech'), kvslimit: c('s2-kvslimit'),
        bil: v('s2-bil'), krea: v('s2-krea'), plt: v('s2-plt'), diureza: s('s2-diureza'), rrt: c('s2-rrt')
      });
      return vysledok('SOFA-2', 24, o.r, o.w, '');
    });
  };

  /* ---------- APACHE II (Knaus a kol., Crit Care Med 1985) ---------- */
  // pásma: [dolná hranica vrátane, body] zostupne; hodnota sa najprv zaokrúhli na presnosť pôvodnej tabuľky
  const PASMA = {
    tt: [[41, 4], [39, 3], [38.5, 1], [36, 0], [34, 1], [32, 2], [30, 3], [0, 4]],
    map: [[160, 4], [130, 3], [110, 2], [70, 0], [50, 2], [0, 4]],
    hr: [[180, 4], [140, 3], [110, 2], [70, 0], [55, 2], [40, 3], [0, 4]],
    rr: [[50, 4], [35, 3], [25, 1], [12, 0], [10, 1], [6, 2], [0, 4]],
    aado2: [[500, 4], [350, 3], [200, 2], [-9999, 0]],
    pao2: [[71, 0], [61, 1], [55, 3], [0, 4]],
    ph: [[7.7, 4], [7.6, 3], [7.5, 1], [7.33, 0], [7.25, 2], [7.15, 3], [0, 4]],
    hco3: [[52, 4], [41, 3], [32, 1], [22, 0], [18, 2], [15, 3], [0, 4]],
    na: [[180, 4], [160, 3], [155, 2], [150, 1], [130, 0], [120, 2], [111, 3], [0, 4]],
    k: [[7, 4], [6, 3], [5.5, 1], [3.5, 0], [3, 1], [2.5, 2], [0, 4]],
    krea: [[309, 4], [177, 3], [133, 2], [53, 0], [0, 2]], // 3,5 / 2,0 / 1,5 / 0,6 mg/dl × 88,4
    hct: [[60, 4], [50, 2], [46, 1], [30, 0], [20, 2], [0, 4]],
    leu: [[40, 4], [20, 2], [15, 1], [3, 0], [1, 2], [0, 4]],
    vek: [[75, 6], [65, 5], [55, 3], [45, 2], [0, 0]]
  };
  const body = (k, x, d) => { if (x === null) return null; const y = round(x, d); return PASMA[k].find(p => y >= p[0])[1]; };

  function apache2(d) {
    const w = [], r = [];
    r.push(['Teplota', body('tt', d.tt, 1)], ['MAP', body('map', d.map, 0)], ['Srdcová frekvencia', body('hr', d.hr, 0)], ['Dychová frekvencia', body('rr', d.rr, 0)]);
    let ox = null, oxNote = '';
    if (d.fio2 === null) oxNote = 'zadajte FiO₂ a PaO₂';
    else if (d.fio2 < 0.5) {
      if (d.pao2 !== null) { ox = body('pao2', d.pao2 * KPA, 0); oxNote = 'FiO₂ &lt; 0,5 → PaO₂ ' + fx(d.pao2, 1) + ' kPa (' + fx(d.pao2 * KPA, 0) + ' mmHg)'; }
      else oxNote = 'zadajte PaO₂';
    } else if (d.pao2 !== null && d.paco2 !== null) {
      const aa = 713 * d.fio2 - d.paco2 * KPA / 0.8 - d.pao2 * KPA;
      ox = body('aado2', aa, 0); oxNote = 'FiO₂ ≥ 0,5 → A-aDO₂ ' + fx(aa / KPA, 1) + ' kPa (' + fx(aa, 0) + ' mmHg)';
      if (aa < 0) w.push('A-aDO₂ vychádza záporne – skontrolujte PaO₂, PaCO₂ a FiO₂.');
    } else oxNote = 'pri FiO₂ ≥ 0,5 zadajte PaO₂ aj PaCO₂';
    r.push(['Oxygenácia', ox, oxNote]);
    r.push(d.ph === null && d.hco3 !== null ? ['HCO₃⁻ (namiesto pH)', body('hco3', d.hco3, 1)] : ['Arteriálne pH', body('ph', d.ph, 2)]);
    r.push(['Na⁺', body('na', d.na, 0)], ['K⁺', body('k', d.k, 1)]);
    let kr = body('krea', d.krea, 0), krNote = '';
    if (kr && d.aki && round(d.krea, 0) >= 133) { kr *= 2; krNote = 'akútne zlyhanie obličiek → body × 2'; }
    r.push(['Kreatinín', kr, krNote]);
    const hct = d.hct !== null && d.hct <= 1 ? d.hct * 100 : d.hct;
    r.push(['Hematokrit', body('hct', hct, 1)], ['Leukocyty', body('leu', d.leu, 1)]);
    r.push(['GCS', d.gcs === '' ? null : 15 - d.gcs, '15 − GCS']);
    const aps = r.reduce((a, x) => a + (x[1] || 0), 0);
    r.push(['Vek', body('vek', d.vek === null ? null : Math.floor(d.vek), 0)], ['Chronické ochorenie', +d.chron]);

    if (d.krea !== null && d.krea > 0 && d.krea < 15) w.push('Kreatinín je nezvyčajne nízky – zadáva sa v µmol/l, nie v mg/dl.');
    if ((d.pao2 !== null && d.pao2 > 90) || (d.paco2 !== null && d.paco2 > 25)) w.push('Krvné plyny sa zadávajú v kPa, nie v mmHg.');
    if (d.ph !== null && (d.ph < 6.5 || d.ph > 8)) w.push('Skontrolujte pH.');
    if (d.tt !== null && (d.tt < 20 || d.tt > 45)) w.push('Skontrolujte teplotu (°C).');
    if (hct !== null && hct > 80) w.push('Skontrolujte hematokrit (napr. 0,35 alebo 35 %).');
    if (d.leu !== null && d.leu > 1000) w.push('Leukocyty sa zadávajú v ×10⁹/l.');
    return { w, r, aps };
  }

  window.KALKULACKY.apache2 = function (root) {
    const gcs = [['', 'vyberte']]; for (let i = 15; i >= 3; i--) gcs.push([String(i), String(i)]);
    root.innerHTML = `<p class="hint">Zadáva sa najhoršia hodnota (s najvyšším počtom bodov) za prvých 24 hodín na JIS.</p>` +
      box('Vitálne funkcie', `<div class="grid">${field('a2-tt', 'Teplota jadra (°C)')}${field('a2-map', 'MAP (mmHg)')}${field('a2-hr', 'Srdcová (komorová) frekvencia (/min)')}${field('a2-rr', 'Dychová frekvencia (/min)')}${select('a2-gcs', 'GCS (pri sedácii pred sedáciou)', gcs)}</div>`) +
      box('Krvné plyny', `<div class="grid">${field('a2-fio2', 'FiO₂', 'napr. 0,4 alebo 40 %')}${field('a2-pao2', 'PaO₂ (kPa)')}${field('a2-paco2', 'PaCO₂ (kPa), pri FiO₂ ≥ 0,5')}${field('a2-ph', 'Arteriálne pH')}${field('a2-hco3', 'HCO₃⁻ (mmol/l), len ak nie je pH')}</div>`) +
      box('Laboratórium', `<div class="grid">${field('a2-na', 'Na⁺ (mmol/l)')}${field('a2-k', 'K⁺ (mmol/l)')}${field('a2-krea', 'Kreatinín (µmol/l)')}${field('a2-hct', 'Hematokrit', 'napr. 0,35 alebo 35 %')}${field('a2-leu', 'Leukocyty (×10⁹/l)')}</div>` +
        check('a2-aki', 'Akútne zlyhanie obličiek', 'body za zvýšený kreatinín sa zdvojnásobia')) +
      box('Vek a chronické ochorenie', `<div class="grid">${field('a2-vek', 'Vek (roky)')}${select('a2-chron', 'Ťažká orgánová nedostatočnosť alebo imunodeficit', [
        ['0', 'nie (0)'], ['5', 'áno – neoperovaný pacient (5)'], ['5b', 'áno – po akútnej operácii (5)'], ['2', 'áno – po elektívnej operácii (2)']])}</div>
        <p class="hint">Musí byť prítomné pred prijatím: cirhóza s portálnou hypertenziou, krvácanie z nej alebo zlyhanie pečene / encefalopatia; NYHA IV; chronické pľúcne ochorenie s ťažkým obmedzením, chronická hypoxia, hyperkapnia, pľúcna hypertenzia &gt; 40 mmHg alebo závislosť od ventilácie; chronická dialýza; imunosupresia, chemoterapia, rádioterapia, dlhodobé alebo nedávne vysoké dávky steroidov, leukémia, lymfóm, AIDS.</p>`) +
      `<div class="calc" id="js-out" aria-live="polite"></div>
      <p class="hint">Zdroj: Knaus a kol., Crit Care Med 1985; 13: 818 – 829. Hranice kreatinínu sú prepočítané z mg/dl (× 88,4): 53 / 133 / 177 / 309 µmol/l. A-aDO₂ = 713 × FiO₂ − PaCO₂ / 0,8 − PaO₂ (v mmHg, na úrovni mora). Odhad mortality sa nezobrazuje, vyžaduje váhu diagnostickej kategórie.${NIE_Z_OAPIM}</p>`;
    wire(root, (v, s, c) => {
      const o = apache2({
        tt: v('a2-tt'), map: v('a2-map'), hr: v('a2-hr'), rr: v('a2-rr'), gcs: s('a2-gcs'), fio2: fio2(v('a2-fio2')), pao2: v('a2-pao2'), paco2: v('a2-paco2'),
        ph: v('a2-ph'), hco3: v('a2-hco3'), na: v('a2-na'), k: v('a2-k'), krea: v('a2-krea'), aki: c('a2-aki'), hct: v('a2-hct'), leu: v('a2-leu'),
        vek: v('a2-vek'), chron: parseInt(s('a2-chron'), 10)
      });
      return vysledok('APACHE II', 71, o.r, o.w, `<p class="hint">Z toho akútne fyziologické skóre (APS): ${o.aps}.</p>`);
    });
  };

  /* ---------- Clinical Frailty Scale 2.0 (Rockwood, Dalhousie University) – skrátený pracovný preklad ---------- */
  const CFS = [
    ['Veľmi zdatný', 'aktívny, plný energie, pravidelne cvičí'],
    ['Zdatný', 'bez príznakov aktívneho ochorenia, aktívny príležitostne'],
    ['Dobre zvláda', 'ochorenia sú pod kontrolou, okrem bežnej chôdze nie je pravidelne aktívny'],
    ['Veľmi mierna krehkosť', 'nezávislý od pomoci, ale príznaky ho obmedzujú; spomalený, cez deň unavený'],
    ['Mierna krehkosť', 'zjavne spomalený, potrebuje pomoc s financiami, dopravou, ťažšími domácimi prácami, liekmi'],
    ['Stredná krehkosť', 'potrebuje pomoc so všetkým mimo domu a s domácnosťou, často so schodmi a kúpaním'],
    ['Ťažká krehkosť', 'úplne závislý v osobnej starostlivosti, ale stabilný, bez vysokého rizika úmrtia do 6 mesiacov'],
    ['Veľmi ťažká krehkosť', 'úplne závislý, blíži sa koniec života; nezotavil by sa ani z ľahkého ochorenia'],
    ['Terminálne chorý', 'očakávané prežívanie &lt; 6 mesiacov, inak bez ťažkej krehkosti']
  ];
  window.KALKULACKY.cfs = function (root) {
    root.innerHTML = `<p class="hint">Hodnotí sa stav približne 2 týždne pred akútnym ochorením, nie aktuálny stav.</p>
      <div class="calc" id="js-out" aria-live="polite"></div>
      <div class="calc"><ul class="cha-list">${CFS.map((c, i) => `<li><label class="at-check"><input type="radio" name="cfs" value="${i + 1}"> <span>${i + 1} – ${c[0]}<small class="sk-def">${c[1]}</small></span></label></li>`).join('')}</ul></div>
      <p class="hint">Pri demencii stupeň krehkosti zvyčajne zodpovedá stupňu demencie: ľahká 5, stredná 6, ťažká 7. Škála nie je validovaná pre pacientov do 65 rokov ani pri stabilnom postihnutí jedného systému.</p>
      <p class="hint">Zdroj: Clinical Frailty Scale 2.0, Rockwood a kol., Dalhousie University; Rockwood a Theou, Can Geriatr J 2020. Slovenské znenie je skrátený pracovný preklad, nie validovaná verzia.${NIE_Z_OAPIM}</p>`;
    const go = () => {
      const x = root.querySelector('input:checked');
      root.querySelector('#js-out').innerHTML = x ? `<div class="kv">${kv('Clinical Frailty Scale', x.value + ' / 9')}${kv('Stupeň', CFS[x.value - 1][0])}</div>` : '<p class="hint">Vyberte stupeň, ktorý pacienta najlepšie vystihuje.</p>';
    };
    root.addEventListener('change', go); go();
  };

  window.SKORE_JIS = { sofa2, apache2 }; // pre testy
})();
