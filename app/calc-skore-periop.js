/* RCRI, STOP-Bang, HAS-BLED (doplnené na žiadosť Michala 25. 12. 2026).
   Nepochádzajú z dokumentov OAPIM – kritériá a riziká sú z publikovaných zdrojov uvedených pri každej kalkulačke. */
(function () {
  'use strict';
  window.KALKULACKY = window.KALKULACKY || {};
  const item = c => `<li><label class="at-check"><input type="checkbox" data-k="${c[0]}"> <span>${c[1]} <b>+1</b>${c[2] ? `<small class="sk-def">${c[2]}</small>` : ''}</span></label></li>`;
  const kv = (label, val) => `<div><small>${label}</small><b>${val}</b></div>`;

  /* Spoločný formulár: každé zaškrtnuté kritérium = 1 bod; vyhodnot(počet, zaškrtnuté) vráti HTML výsledku */
  function skore(root, uvod, kriteria, vyhodnot, zdroj) {
    root.innerHTML = `<p class="hint">${uvod}</p>
      <div class="calc"><ul class="cha-list">${kriteria.map(item).join('')}</ul></div>
      <div class="calc" id="sk-out" aria-live="polite"></div>
      <p class="hint">${zdroj} Skóre nepochádza z dokumentov OAPIM a nenahrádza klinické zhodnotenie.</p>`;
    const go = () => {
      const on = new Set(Array.from(root.querySelectorAll('input:checked')).map(x => x.dataset.k));
      root.querySelector('#sk-out').innerHTML = vyhodnot(on.size, on);
    };
    root.addEventListener('change', go); go();
  }

  /* RCRI (Leeho index) – definície a riziko podľa CCS 2017, tab. 1 a 2 */
  const RCRI_RIZIKO = [['3,9 %', '2,8 – 5,4 %'], ['6,0 %', '4,9 – 7,4 %'], ['10,1 %', '8,1 – 12,6 %'], ['15,0 %', '11,1 – 20,0 %']];
  window.KALKULACKY.rcri = root => skore(root,
    'Revised Cardiac Risk Index (Leeho index) – kardiálne riziko pri nekardiálnej operácii.',
    [
      ['op', 'Vysokorizikový výkon', 'intraperitoneálny, intratorakálny alebo suprainguinálny cievny'],
      ['ichs', 'Ischemická choroba srdca', 'IM v anamnéze, pozitívny záťažový test, súčasná ischemická bolesť na hrudníku, liečba nitrátmi alebo patologické Q na EKG; po PCI/CABG len ak tieto nálezy pretrvávajú po výkone'],
      ['sz', 'Srdcové zlyhávanie v anamnéze', 'aj pľúcny edém, paroxyzmálna nočná dýchavica, obojstranné chrôpky, S3 cval alebo redistribúcia pľúcnej cirkulácie na RTG'],
      ['cmp', 'Cerebrovaskulárne ochorenie', 'NCMP alebo TIA v anamnéze'],
      ['inz', 'Diabetes liečený inzulínom'],
      ['kr', 'Predoperačný kreatinín &gt; 177 µmol/l']
    ],
    n => {
      const r = RCRI_RIZIKO[Math.min(n, 3)];
      return `<div class="kv">${kv('RCRI', n + ' / 6')}${kv('IM, zastavenie obehu alebo úmrtie do 30 dní', r[0])}${kv('95 % interval spoľahlivosti', r[1])}</div>` +
        (n >= 3 ? '<p class="hint">Odhad platí spoločne pre skóre ≥ 3.</p>' : '');
    },
    'Zdroj: Lee a kol., Circulation 1999; definície a percentá rizika podľa Canadian Cardiovascular Society 2017 (Duceppe a kol., Can J Cardiol 2017). Iné publikácie uvádzajú iné percentá.');

  /* STOP-Bang – aktualizovaná verzia UHN (obvod krku podľa pohlavia, dvojkrokové hodnotenie) */
  window.KALKULACKY.stopbang = root => skore(root,
    'Skríning obštrukčného spánkového apnoe (OSA) u dospelých.',
    [
      ['S', 'S – hlasné chrápanie', 'počuť ho cez zatvorené dvere alebo ruší partnera'],
      ['T', 'T – častá únava alebo ospalosť cez deň', 'napr. zaspávanie pri šoférovaní'],
      ['O', 'O – pozorované zástavy dychu, dusenie alebo lapanie po dychu v spánku'],
      ['P', 'P – artériová hypertenzia', 'aj liečená'],
      ['B', 'B – BMI &gt; 35 kg/m²'],
      ['A', 'A – vek &gt; 50 rokov'],
      ['N', 'N – obvod krku: muž ≥ 43 cm, žena ≥ 41 cm', 'meraný v úrovni ohryzka'],
      ['G', 'G – mužské pohlavie']
    ],
    (n, on) => {
      const stop = ['S', 'T', 'O', 'P'].filter(k => on.has(k)).length;
      const plus = [['G', 'mužské pohlavie'], ['B', 'BMI > 35'], ['N', 'obvod krku']].filter(x => on.has(x[0])).map(x => x[1].replace('>', '&gt;'));
      const komb = stop >= 2 && plus.length > 0;
      const riziko = n >= 5 || komb ? 'vysoké' : n >= 3 ? 'stredné' : 'nízke';
      return `<div class="kv">${kv('STOP-Bang', n + ' / 8')}${kv('Riziko OSA', riziko)}</div>` +
        (komb && n < 5 ? `<p>Vysoké riziko aj pri skóre ${n}: STOP ${stop} / 4 a zároveň ${plus.join(', ')}.</p>` : '') +
        '<p class="hint">0 – 2 nízke, 3 – 4 stredné, 5 – 8 vysoké. Vysoké je aj pri ≥ 2 bodoch zo STOP v kombinácii s mužským pohlavím, BMI &gt; 35 alebo obvodom krku nad hranicou.</p>';
    },
    'Zdroj: Chung a kol., Anesthesiology 2008, Br J Anaesth 2012, J Clin Sleep Med 2014; aktualizovaný dotazník University Health Network (stopbang.ca). Pôvodná verzia používala obvod krku &gt; 40 cm pre obe pohlavia. Slovenské znenie je pracovný preklad, nie validovaná verzia.');

  /* HAS-BLED – Pisters 2010 */
  const HB = ['1,13', '1,02', '1,88', '3,74', '8,70', '12,50'];
  window.KALKULACKY.hasbled = root => skore(root,
    'Riziko závažného krvácania pri antikoagulačnej liečbe fibrilácie predsiení.',
    [
      ['H', 'H – nekontrolovaná hypertenzia', 'systolický TK &gt; 160 mmHg'],
      ['A1', 'A – porucha funkcie obličiek', 'dialýza, transplantácia obličky alebo kreatinín &gt; 200 µmol/l'],
      ['A2', 'A – porucha funkcie pečene', 'cirhóza alebo bilirubín &gt; 2× norma spolu s AST/ALT/ALP &gt; 3× norma'],
      ['S', 'S – NCMP v anamnéze'],
      ['B', 'B – závažné krvácanie v anamnéze alebo predispozícia', 'napr. anémia'],
      ['L', 'L – labilné INR', 'čas v terapeutickom rozmedzí &lt; 60 %; hodnotí sa pri liečbe warfarínom'],
      ['E', 'E – vek &gt; 65 rokov'],
      ['D1', 'D – lieky zvyšujúce riziko krvácania', 'antiagreganciá, NSA'],
      ['D2', 'D – alkohol', '≥ 8 pohárikov týždenne']
    ],
    n => `<div class="kv">${kv('HAS-BLED', n + ' / 9')}${kv('Riziko krvácania', n >= 3 ? 'vysoké (≥ 3)' : 'nie je vysoké (&lt; 3)')}${HB[n] ? kv('Závažné krvácania na 100 pacientorokov', HB[n]) : ''}</div>` +
      (HB[n] ? '' : '<p class="hint">Pre skóre ≥ 6 sa číselný odhad neuvádza.</p>') +
      '<p><b>Skóre samo osebe nie je dôvod nepodať antikoagulanciá</b> (ESC 2024, trieda III). Slúži na vyhľadanie ovplyvniteľných rizikových faktorov.</p>',
    'Zdroj: Pisters a kol., Chest 2010 (Euro Heart Survey); ESC 2024 pre fibriláciu predsiení. Skóre nehodnotí perioperačné krvácanie.');
})();
