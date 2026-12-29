/* Príručka OAPIM – aplikácia (obsah, vyhľadávanie, navigácia) */
(function () {
  'use strict';
  const DATA = window.PRIRUCKA;
  const CALCS = window.KALKULACKY || {};
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const chapters = [];
  DATA.skupiny.forEach(g => g.kapitoly.forEach(k => { k.skupina = g.nazov; chapters.push(k); }));
  const byId = Object.fromEntries(chapters.map(k => [k.id, k]));

  const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---------- Index pre vyhľadávanie ---------- */
  // Odseky, ktoré sa indexujú – rovnaký výber pri indexovaní aj pri skoku na odsek
  function indexables(root) {
    return Array.from(root.querySelectorAll('h2, h3, h4, h5, p, li, tr, figcaption')).filter(el => {
      if (el.tagName === 'LI' && el.querySelector('li')) return false; // vnorené zoznamy – indexujú sa deti
      if (el.tagName === 'P' && el.closest('li')) return false;
      return true;
    });
  }
  const cellText = el => el.tagName === 'TR'
    ? Array.from(el.children).map(c => c.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean).join(' | ')
    : el.textContent.replace(/\s+/g, ' ').trim();
  const index = [];
  (function buildIndex() {
    const tmp = document.createElement('div');
    chapters.forEach(k => {
      const base = k.nazov;
      index.push({ ch: k, sec: null, secTitle: '', text: k.nazov, kind: 'title', n: norm(k.nazov + ' ' + (k.kluce || '')), ctx: '' });
      if (!k.html) return;
      tmp.innerHTML = k.html;
      let sec = null, h2 = '', h3 = '', secTitle = '';
      indexables(tmp).forEach((el, pi) => {
        if (/^H[2-5]$/.test(el.tagName)) {
          const t = el.textContent.replace(/\s+/g, ' ').trim();
          if (el.tagName === 'H2') { h2 = t; h3 = ''; } else h3 = t;
          sec = el.id || sec; secTitle = t;
          index.push({ ch: k, sec, secTitle, text: t, kind: 'head', pi, n: norm(t), ctx: norm(base + ' ' + (el.tagName === 'H2' ? '' : h2)) });
          return;
        }
        const t = cellText(el);
        if (!t) return;
        let thead = '';
        if (el.tagName === 'TR') { const tb = el.closest('table'); const th = tb && (tb.querySelector('thead') || tb.querySelector('tr')); if (th && th !== el && !th.contains(el)) thead = Array.from(th.querySelectorAll('th, td')).map(c => c.textContent).join(' '); }
        index.push({ ch: k, sec, secTitle, text: t, kind: 'text', pi, n: norm(t), ctx: norm(base + ' ' + h2 + ' ' + h3 + ' ' + thead) });
      });
    });
  })();

  /* Spracovanie dotazu: stop-slová, koreň slova, skratky a synonymá */
  const STOP = new Set('a aj ak ako aky aka ake akych ale alebo by co ci do k ku na nad o od po pod pre pri s so sa si u v vo z zo za ze je su ma mam treba ked kedy kde kolko ktory ktora ktore the of and jak pro pred cez podla pocas bez medzi robit urobit spravit podat podavat davat pouzit pouzivat mat byt potrebne nutne'.split(' '));
  const PHRASES = [
    [/\bstredn\S* arterialn\S* tlak\S*/g, 'map'], [/\bpriemern\S* arterialn\S* tlak\S*/g, 'map'],
    [/\bsystolick\S* tlak\S*/g, 'tks'], [/\bkrvn\S* tlak\S*/g, 'tk'],
    [/\btraumatick\S* poranen\S* mozg\S*/g, 'tbi'], [/\bporanen\S* mozg\S*/g, 'tbi'], [/\bporanen\S* hlav\S*/g, 'tbi'],
    [/\bspinaln\S* anestez\S*/g, 'sab'], [/\bepiduraln\S* anestez\S*/g, 'ea'],
    [/\bnahrad\S* funkci\S* oblicie\S*/g, 'cvvhd'], [/\bacidobazick\S* rovnovah\S*/g, 'ph'],
    [/\bz?mrazen\S* plazm\S*/g, 'ffp'], [/\bprotrombinov\S* komplex\S*/g, 'pcc'],
    [/\bhlbok\S* zil\S* tromboz\S*/g, 'hzt'], [/\bplucn\S* embol\S*/g, 'pe'],
    [/\bcievn\S* mozgov\S* prihod\S*/g, 'ncmp'], [/\bakutn\S* koronarn\S* syndrom\S*/g, 'aks'],
    [/\bfibrilac\S* predsien\S*/g, 'fip'], [/\bklirens\S* kreatinin\S*/g, 'crcl'],
    [/\bumel\S* plucn\S* ventil\S*/g, 'upv'], [/\bneinvaziv\S* ventil\S*/g, 'niv'],
    [/\b(intubac\S*|oti|intubov\S*) (pacient\S* )?pri vedomi\b|\bawake intub\S*|\bfibroopt\S* intubac\S*/g, 'ati'],
    [/\b(?:obtiazn|stazen)\S* (intubac\S*|zaisten\S* dychac\S* ciest\S*)/g, 'das'], [/\bdychac\S* cest\S*/g, 'airway'],
    [/\bglasgow\S*( coma)?( scale| skore| skal\S*)?/g, 'gcs'], [/\bintrakranialn\S* tlak\S*/g, 'icp'],
    [/\bdualn\S* antiagreg\S*|\bdualn\S* antitrombocyt\S*/g, 'dapt'],
    [/\bnemocnicn\S* informacn\S* system\S*/g, 'nis'], [/\bindex\S* telesn\S* hmotn\S*/g, 'bmi'],
    [/\bidealn\S* (telesn\S* )?hmotn\S*/g, 'ibw'], [/\bnekardialn\S* (chirurg\S*|operac\S*|vykon\S*)/g, 'ncs']
  ];
  // Skupiny rovnocenných výrazov (normalizované koreňe; ≤ 3 znaky = celé slovo)
  const SYN = [
    ['map', 'stredn arterialn'], ['tbi', 'kraniotraum', 'kraniocerebr'], ['tk', 'tks', 'tlak'],
    ['icp', 'intrakranial', 'vnutrolebk'], ['cpp', 'cerebraln perfuz', 'perfuzn tlak'], ['gcs', 'glasgow'],
    ['cvvhd', 'crrt', 'cvvh', 'cvvhdf', 'dialyz', 'hemofiltr', 'hemodiafiltr', 'eliminacn'], ['tpe', 'plazmafer', 'vymenn plazm'],
    ['ph', 'acidobaz', 'acidoz', 'alkaloz', 'hco3', 'bikarbon'], ['uprav', 'riesen', 'resen', 'korekc', 'opatren'],
    ['noradrenalin', 'norepinefrin'], ['adrenalin', 'epinefrin', 'adr'], ['vazopresin', 'vasopresin', 'argipresin', 'avp'],
    ['>vazopres', 'vasopres', 'vazoaktiv', 'katecholamin'], ['landiolol', 'betablok', 'rapibloc'], ['levosimendan', 'simdax'],
    ['heparin', 'ufh', 'nefrakcion'], ['>lmwh', 'enoxaparin', 'nizkomolekul', 'nadroparin', 'fraxiparin', 'dalteparin', 'clexane'],
    ['>noac', 'doac', 'noak', 'dabigatran', 'apixaban', 'rivaroxaban', 'edoxaban', 'xaban'], ['vka', 'warfarin', 'antagonist vitamin'],
    ['asa', 'aspirin', 'acetylsalicyl', 'anopyrin'], ['dapt', 'dualn'], ['>p2y12', 'klopidogrel', 'tikagrelor', 'ticagrelor', 'prasugrel'],
    ['antiagreg', 'antitrombocyt'], ['antikoagul', 'antitrombot'], ['krvacan', 'hemorag', 'krvaca'], ['koagulopat', 'hemostaz', 'zrazanliv'],
    ['fibrinogen', 'fibtem'], ['ffp', 'mrazen plazm', 'zmrazen plazm'], ['pcc', 'protrombin', 'prothromplex', 'ocplex'], ['txa', 'tranexam', 'exacyl'],
    ['fxiii', 'xiii', 'fibrogammin'], ['>rotem', 'viskoelast', 'tromboelast', 'extem', 'intem', 'heptem', 'aptem'],
    ['fibtem', 'fib-test'], ['extem', 'ex-test'], ['intem', 'in-test'], ['heptem', 'hi-test'], ['aptem', 'ap-test'], ['clotpro', 'clot pro'],
    ['horowitz', 'pao2/fio2', 'p/f', 'oxygenacn index'], ['ards', 'distres'], ['nlr', 'neutrofil lymfocyt'], ['winters', 'ocakavan pco2', 'kompenzac'],
    ['cha2ds2-va', 'cha2ds2-vasc', 'chadsva', 'chadvas', 'chadsvasc', 'cha2ds2va', 'cha2ds2vasc', 'chads', 'chads2'],
    ['sofa-2', 'sofa2', 'sofa', 'organov zlyhan', 'organov dysfunkc'], ['apache', 'apache2'],
    ['rcri', 'leeho index', 'revised cardiac', 'kardialn rizik'], ['stop-bang', 'stopbang', 'stop bang', 'osa', 'spankov apno', 'chrapan'], ['has-bled', 'hasbled', 'has bled'], ['pco2', 'paco2', 'kapnia'], ['hco3', 'bikarbon'],
    ['inr', 'quick'], ['aptt', 'apt'], ['trombocyt', 'plt', 'dostick', 'trombocytopen'], ['hit', 'heparinom indukovan'],
    ['transfuz', 'krvn deriv', 'erytrocyt'],
    ['>vte', 'tromboemb', 'hzt', 'dvt', 'tromboz'], ['pe', 'embol'], ['tia', 'tranzitorn ischem'],
    ['ncmp', 'cmp', 'cievn mozg', 'iktus', 'stroke'], ['>aks', 'akutn koronarn', 'stemi', 'nstemi', 'infarkt'],
    ['pci', 'koronarn intervenc', 'stent'], ['cabg', 'bypass', 'aortokoronarn'], ['ichs', 'ischemick chorob srdc'],
    ['ichdk', 'ischemick chorob dolnych'], ['fip', 'fibrilac', 'nvaf'], ['crcl', 'clcr', 'klirens', 'cockcroft', 'gfr', 'renaln insuf', 'obliciek'],
    ['ncs', 'nekardialn', 'non cardiac'], ['spc', 'suhrn charakteristik'],
    ['upv', 'uvp', 'ventilac', 'ventilator'], ['niv', 'neinvaziv'], ['hfno', 'hfnc', 'high flow', 'vysokoprietok'],
    ['oti', 'intubac', 'intubov', 'orotrache'], ['sbt', 'spontann dychan'], ['weaning', 'odpajan', 'odvykan'],
    ['rsi', 'rapid sequence', 'crash', 'dsi'], ['ileus', 'ilezn', 'obstrukc crev'], ['ngs', 'nazogastr', 'sond'], ['koniotomi', 'cricothyr', 'fona'],
    ['das', 'szdc', 'obtiazn', 'stazen', 'difficult airway'], ['ati', 'awake', 'intubac vedom'], ['lidokain', 'lidocain', 'mesokain'], ['max', 'maximaln'], ['efona', 'cico'], ['airway', 'dychac cest'], ['ecmo', 'mimotelov'],
    ['atb', 'antibiot'], ['ngs', 'nazogastr', 'sond'], ['ekg', 'elektrokardiogr'],
    ['>usg', 'ultrazvuk', 'uzv', 'sono', 'pocus', 'echokardiogr', 'tte', 'tee', 'echo'], ['rtg', 'rontgen'],
    ['ct', 'pocitacov tomograf'], ['mr', 'mri', 'magnetick rezonanc'], ['rush', 'rapid ultrasound'],
    ['sepsa', 'septick', 'sepse'], ['crt', 'kapilarn navrat'], ['hr', 'srdcov frekvenc', 'pulz'],
    ['svv', 'variabil tepov'], ['ppv', 'variabil pulzov'], ['svri', 'systemov cievn odpor'],
    ['kpr', 'resuscitac', 'rkp'], ['dnr', 'neresuscit'], ['tiss', 'saps', 'skore'],
    ['vas', 'nrs', 'vizualn analog', 'skal bolest'], ['analgez', 'analget', 'tisen bolest'],
    ['>nsa', 'nsaid', 'nesteroidn', 'ibuprofen', 'diklofenak', 'ketoprofen'],
    ['peda', 'porodn epidural', 'epiduraln analgez'], ['ea', 'epiduraln anest'], ['sab', 'spinaln', 'subarachnoid'],
    ['neuraxial', 'neuroaxial', 'centraln blokad'], ['ek', 'epiduraln katet'],
    ['tap', 'transverz abdomin'], ['esp', 'erector spinae'], ['hellp', 'preeklamp', 'eklamp'],
    ['>glp', 'glp-1ra', 'glp-1', 'semaglutid', 'liraglutid', 'tirzepatid', 'dulaglutid', 'ozempic', 'wegovy', 'mounjaro', 'saxenda', 'rybelsus'],
    ['nalacno', 'lacnost', 'hladovan'], ['aspirac', 'regurgit'],
    ['bmi', 'obezit'], ['ibw', 'idealn hmotn'], ['vyziv', 'nutric', 'enteraln', 'parenteraln'], ['kalor', 'kcal', 'energet'],
    ['protein', 'bielkovin', 'aminokysel'],
    ['k+', 'kali', 'draslik', 'hyperkaliem', 'hypokaliem', 'kcl'], ['ca', 'kalci', 'vapnik', 'ica', 'cacl'],
    ['mg2+', 'horcik', 'magnez', 'mgso4'], ['na+', 'natri', 'sodik', 'hyponatrem', 'hypernatrem'], ['fosfat', 'fosfor', 'hypofosfat'],
    ['citrat', 'citrasol', 'rca'],
    ['umrt', 'exitus', 'smrt', 'zomr', 'umrel'], ['pitv', 'obduk'], ['prijem', 'prijat', 'prijm'], ['prepust', 'dimis'],
    ['vizit'], ['vysad', 'preru', 'vynech', 'odstup'], ['dekurz', 'zapis'], ['nis', 'nemocnicn system'], ['drg', 'kodovan'], ['konzil', 'konzult']
  ];
  const ENDINGS = ['ujeme', 'avame', 'ovanie', 'ovania', 'ovaniu', 'ovanim', 'eniach', 'eniami', 'ania', 'anie', 'eniu', 'enia', 'enie', 'ovat', 'avat', 'ujem', 'ame', 'ime', 'eme', 'at', 'it', 'et', 'ami', 'ach', 'ich', 'ych', 'ymi', 'imi', 'ovi', 'eho', 'emu', 'ymu', 'ov', 'om', 'ou', 'ej', 'ia', 'ie', 'iu', 'ii', 'ym', 'im', 'a', 'e', 'i', 'o', 'u', 'y'];
  function stem(w) {
    if (w.length <= 4 || /[0-9+\-]/.test(w)) return w;
    let s = w;
    for (const e of ENDINGS) if (s.endsWith(e) && s.length - e.length >= 4) { s = s.slice(0, -e.length); break; }
    if (s.length > 6) s = s.slice(0, Math.max(6, s.length - 2));
    return s;
  }
  // Alternatíva = jedno alebo viac slov (všetky musia byť v odseku)
  const mkAlt = str => str.split(' ').map(w => ({ w, short: w.length <= 3, re: w.length <= 3 ? new RegExp('(^|[^a-z0-9])' + w.replace(/[+\-]/g, '\\$&') + (w.length === 3 && /^[a-z]+$/.test(w) ? '[a-z]{0,2}' : '') + '(?![a-z])', 'g') : null }));
  function parseQuery(q) {
    let n = norm(q).replace(/[,;:!?()„“"]/g, ' ');
    for (const [re, rep] of PHRASES) n = n.replace(re, rep);
    const words = n.split(/\s+/).map(w => w.replace(/^[.\-]+|[.]+$/g, '')).filter(w => w && !STOP.has(w));
    const terms = [];
    words.forEach(w => {
      const s = stem(w);
      if (terms.some(t => t.stem === s)) return;
      const alts = [s];
      const hit = x => x === s || x === w || (!x.includes(' ') && x.length >= 5 && s.length >= 4 && (s.startsWith(x) || x.startsWith(s)));
      const add = x => { if (!alts.includes(x)) alts.push(x); };
      SYN.forEach(g => {
        const dir = g[0][0] === '>'; const head = dir ? g[0].slice(1) : g[0];
        const grp = [head].concat(g.slice(1));
        if (dir && !hit(head) && grp.slice(0, 1).every(x => !hit(x))) {
          // konkrétny liek/metóda: pridá len nadradený pojem a synonymá písané inak (nie súrodencov)
          const m = grp.filter(hit); if (m.length) { add(head); m.forEach(add); }
        } else if (grp.some(hit)) grp.forEach(add);
      });
      terms.push({ word: w, stem: s, alts: alts.map(mkAlt) });
    });
    return terms;
  }
  // nájde výskyty slova (koreňa) v normalizovanom texte; vracia [začiatok, koniec, váha]
  function findWord(n, a) {
    const out = [];
    if (a.short) { a.re.lastIndex = 0; let m; while ((m = a.re.exec(n))) { const i = m.index + m[1].length; out.push([i, i + a.w.length, 3]); } return out; }
    let i = n.indexOf(a.w);
    while (i >= 0) {
      const start = i === 0 || !/[a-z0-9]/.test(n[i - 1]);
      if (start || a.w.length >= 5) out.push([i, i + a.w.length, start ? 3 : 1]);
      i = n.indexOf(a.w, i + a.w.length);
    }
    return out;
  }
  function matchAlt(n, alt) {
    let best = 0; const pos = [];
    for (const a of alt) { const f = findWord(n, a); if (!f.length) return null; best += Math.max(...f.map(x => x[2])); pos.push(f[0][0]); }
    return { w: best / alt.length, pos };
  }
  function matchTerm(n, t) {
    let r = null;
    t.alts.forEach((alt, ai) => { const m = matchAlt(n, alt); if (m) { m.w -= ai ? 0.3 : 0; if (!r || m.w > r.w) r = m; } });
    return r;
  }

  function search(q) {
    const terms = parseQuery(q);
    if (!terms.length) return { terms, full: [], partial: [] };
    // váha slova podľa vzácnosti (zriedkavé slová rozhodujú viac)
    const N = index.length;
    const hits = index.map(e => terms.map(t => matchTerm(e.n, t)));
    terms.forEach((t, ti) => { const df = hits.filter(h => h[ti]).length; t.df = df; t.idf = Math.log(1 + N / (1 + df)); });
    // slová, ktoré v príručke nie sú vôbec, sa do prahu nezapočítavajú (zobrazia sa ako „Chýba“)
    terms.forEach(t => { t.known = t.df > 0 || index.some(e => e.ctx && matchTerm(e.ctx, t)); });
    const total = terms.reduce((a, t) => a + (t.known ? t.idf : 0), 0);
    const full = [], partial = [];
    index.forEach((e, ei) => {
      let score = 0, inText = 0, got = 0; const miss = [], pos = [];
      terms.forEach((t, ti) => {
        const m = hits[ei][ti];
        if (m) { inText++; got += t.idf; score += t.idf * m.w; pos.push(...m.pos); return; }
        if (e.ctx && matchTerm(e.ctx, t)) { got += t.idf * 0.8; score += t.idf * 1.2; return; }
        miss.push(t.word);
      });
      if (!inText) return;
      if (miss.length && (miss.length >= terms.length || got < total * 0.5)) return;
      if (e.kind === 'title') score += miss.length ? 0 : 30;
      else if (e.kind === 'head') score += 4;
      if (pos.length > 1 && Math.max(...pos) - Math.min(...pos) < 120) score += 3; // slová blízko seba
      if (e.kind === 'text' && pos.some(x => x < 30)) score += 1.5; // výraz na začiatku odseku / v 1. stĺpci
      score -= Math.min(e.text.length / 400, 3);
      (miss.length ? partial : full).push({ e, score: miss.length ? score * Math.pow(got / total, 2) : score, miss });
    });
    const dedupe = arr => { const seen = new Set(); return arr.sort((a, b) => b.score - a.score).filter(r => { const key = r.e.ch.id + '|' + r.e.text; if (seen.has(key)) return false; seen.add(key); return true; }); };
    return { terms, full: dedupe(full).slice(0, 60), partial: dedupe(partial).slice(0, full.length >= 5 ? 0 : 20) };
  }

  // Úseky na zvýraznenie (celé slová) v pôvodnom texte
  function ranges(text, terms) {
    const n = norm(text); const r = [];
    terms.forEach(t => t.alts.forEach(alt => alt.forEach(a => findWord(n, a).forEach(([s, e]) => { while (e < n.length && /[a-z0-9]/.test(n[e])) e++; r.push([s, e]); }))));
    return r.sort((a, b) => a[0] - b[0]);
  }
  function highlightHTML(text, terms) {
    const marks = ranges(text, terms);
    if (!marks.length) return esc(text);
    let out = '', pos = 0;
    for (const [a, b] of marks) { if (a < pos) continue; out += esc(text.slice(pos, a)) + '<mark>' + esc(text.slice(a, b)) + '</mark>'; pos = b; }
    return out + esc(text.slice(pos));
  }
  function snippet(text, terms, len) {
    len = len || 200;
    if (text.length <= len) return text;
    const r = ranges(text, terms); const i = Math.max(0, (r.length ? r[0][0] : 0) - 60);
    const s = text.slice(i, i + len);
    return (i > 0 ? '… ' : '') + s + (i + len < text.length ? ' …' : '');
  }
  function markInDom(root, terms) {
    if (!terms.length) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: n => n.parentElement.closest('script, style, mark, input, select, .calc') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
    });
    const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(node => {
      if (!ranges(node.nodeValue, terms).length) return;
      const span = document.createElement('span');
      span.innerHTML = highlightHTML(node.nodeValue, terms);
      node.replaceWith(span);
    });
  }

  /* ---------- Bočné menu ---------- */
  function renderSide(activeId) {
    const side = $('#side');
    let h = '<a href="#/" class="' + (activeId ? '' : 'active') + '">🏠 Úvod</a>';
    DATA.skupiny.forEach(g => {
      h += '<h4>' + esc(g.nazov) + '</h4>';
      g.kapitoly.forEach(k => {
        h += '<a href="#/' + k.id + '" class="' + (k.id === activeId ? 'active' : '') + '">' + (k.ikona || '') + ' ' + esc(k.nazov) + '</a>';
        if (k.id === activeId && k.sekcie && k.sekcie.length) {
          h += '<div class="sub">' + k.sekcie.map(s => '<a href="#/' + k.id + '/' + s.id + '">' + esc(s.nazov) + '</a>').join('') + '</div>';
        }
      });
    });
    side.innerHTML = h;
  }

  /* ---------- Stránky ---------- */
  // Upozornenie na každej stránke: úvod (hore), kapitoly, kalkulačky a výsledky vyhľadávania (dole)
  const disclaimer = co => '<p class="disclaimer" role="note"><strong>⚠️ Upozornenie:</strong> ' + co + ' je len pomôcka a nedá sa ňou riadiť ako záväzným návodom. Zodpovednosť za rozhodnutie a liečbu pacienta nesie lekár.</p>';
  function renderHome() {
    let h = '<div class="hero"><h1>' + esc(DATA.nazov) + '</h1><p>' + esc(DATA.podnazov) + '</p></div>' + disclaimer('Pocket-OAPIM');
    let open = [];
    try { open = JSON.parse(localStorage.getItem('oapim-open') || '[]'); } catch (e) { /* bez úložiska */ }
    DATA.skupiny.forEach((g, gi) => {
      h += '<details class="grp" data-g="' + gi + '"' + (open.includes(gi) ? ' open' : '') + '><summary><span class="grp-name">' + esc(g.nazov) + '</span><span class="grp-n">' + g.kapitoly.length + '</span></summary><div class="tiles">';
      g.kapitoly.forEach(k => { h += '<a class="tile" href="#/' + k.id + '"><span class="ico">' + (k.ikona || '📄') + '</span>' + esc(k.nazov) + '</a>'; });
      h += '</div></details>';
    });
    h += '<p class="install-hint">💡 Tip: na mobile si príručku pridajte na plochu (Chrome: ⋮ → <em>Pridať na plochu</em>, Safari: Zdieľať → <em>Pridať na plochu</em>). Po prvom otvorení funguje aj bez internetu.<br>Vyhľadávanie: stlačte <span class="kbd">/</span> a napíšte otázku vlastnými slovami, napr. <em>úprava pH pri CVVHD</em> alebo <em>MAP pri TBI</em>. Diakritika ani presný tvar slova nie sú potrebné, skratky (MAP, TBI, UFH…) sa rozpoznajú. Klik na výsledok otvorí priamo ten odsek.</p>';
    h += '<p class="src">Verzia obsahu: ' + esc(DATA.verzia) + '</p>';
    return h;
  }

  function renderChapter(k) {
    let h = '<div class="crumbs">' + esc(k.skupina) + '</div><h1>' + (k.ikona ? k.ikona + ' ' : '') + esc(k.nazov) + '</h1>';
    if (k.kalkulacka) {
      return h + '<div id="calcRoot"></div>' + disclaimer(k.kalkulacka === 'navrhy' ? 'Pocket-OAPIM' : 'Kalkulačka');
    }
    if (k.sekcie && k.sekcie.length > 2) {
      h += '<details class="chapter-toc"' + (window.innerWidth > 900 ? '' : '') + '><summary>Obsah kapitoly</summary><ol>' +
        k.sekcie.map(s => '<li><a href="#/' + k.id + '/' + s.id + '">' + esc(s.nazov) + '</a></li>').join('') + '</ol></details>';
    }
    h += '<div class="chapter-body">' + k.html + '</div>';
    if (k.zdroj) h += '<p class="src">Zdroj: ' + esc(k.zdroj) + '</p>';
    return h + disclaimer('Pocket-OAPIM');
  }

  function resultLink(r, i, q, terms) {
    const e = r.e;
    const href = '#/' + e.ch.id + (e.sec ? '/' + e.sec : '') + '?q=' + encodeURIComponent(q) + (e.pi !== undefined ? '&p=' + e.pi : '');
    const path = esc(e.ch.nazov) + (e.secTitle && e.kind !== 'head' ? ' › ' + esc(e.secTitle) : '');
    const snip = e.kind === 'title' ? '' : highlightHTML(snippet(e.text, terms, i === 0 && !r.miss.length ? 420 : 200), terms);
    const miss = r.miss.length ? '<div class="r-miss">Chýba: ' + r.miss.map(esc).join(', ') + '</div>' : '';
    return '<a class="result' + (i === 0 ? ' sel best' : '') + '" href="' + href + '"><div class="r-path">' + (e.ch.ikona || '') + ' ' + path + '</div>' +
      (snip ? '<div class="r-snip">' + snip + '</div>' : '') + miss + '</a>';
  }
  function renderResults(q) {
    const { terms, full, partial } = search(q);
    let h = '<div class="results"><h1>Výsledky pre „' + esc(q) + '“</h1>';
    const syn = terms.filter(t => t.alts.length > 1).map(t => esc(t.word) + ' = ' + t.alts.slice(1, 5).map(a => esc(a.map(x => x.w).join(' ') + '…')).join(', ') + (t.alts.length > 5 ? '…' : ''));
    if (syn.length) h += '<p class="r-note">Hľadám aj: ' + syn.join('; ') + '</p>';
    if (!full.length && !partial.length) h += '<p class="empty">V príručke sa to nenašlo. Skúste iné alebo kratšie slovo.</p>';
    if (!full.length && partial.length) h += '<p class="empty">Odsek so všetkými slovami sa nenašiel. Najbližšie zhody:</p>';
    let i = 0;
    full.forEach(r => { h += resultLink(r, i++, q, terms); });
    if (full.length && partial.length) h += '<h2 class="r-part">Čiastočná zhoda</h2>';
    partial.forEach(r => { h += resultLink(r, i++, q, terms); });
    return h + disclaimer('Pocket-OAPIM') + '</div>';
  }

  /* ---------- Checklist ---------- */
  function enhanceChecklist(root) {
    $$('ul.checklist', root).forEach(ul => {
      $$('li', ul).forEach((li, i) => {
        const inner = li.innerHTML.replace(/<\/?p>/g, '');
        li.innerHTML = '<label><input type="checkbox" data-i="' + i + '"><span>' + inner + '</span></label>';
      });
      const bar = document.createElement('div');
      bar.className = 'cl-bar';
      bar.innerHTML = '<span class="cl-count hint"></span><button class="btn" type="button">Vymazať zaškrtnutia</button>';
      ul.before(bar);
      const update = () => {
        const boxes = $$('input', ul); const n = boxes.filter(b => b.checked).length;
        boxes.forEach(b => b.closest('li').classList.toggle('done', b.checked));
        $('.cl-count', bar).textContent = n + ' / ' + boxes.length + ' skontrolované';
      };
      ul.addEventListener('change', update);
      $('button', bar).addEventListener('click', () => { $$('input', ul).forEach(b => { b.checked = false; }); update(); });
      update();
    });
  }

  function enhanceImages(root) {
    $$('figure.schema img', root).forEach(img => img.addEventListener('click', () => {
      const lb = document.createElement('div'); lb.className = 'lightbox';
      lb.innerHTML = '<img alt="" src="' + img.src + '">';
      lb.addEventListener('click', () => lb.remove());
      document.body.appendChild(lb);
    }));
  }

  /* ---------- Router ---------- */
  const main = $('#content');
  const input = $('#q');
  let lastChapter = null;

  function route() {
    const hash = decodeURIComponent(location.hash.slice(1) || '/');
    const [pathPart, qs] = hash.split('?');
    const params = new URLSearchParams(qs || '');
    const parts = pathPart.split('/').filter(Boolean);
    document.body.classList.remove('nav-open');
    if (parts[0] !== 'hladat' && !params.get('q') && input.value) { input.value = ''; $('.search').classList.remove('has-q'); }

    if (parts[0] === 'hladat') {
      const q = params.get('q') || '';
      main.innerHTML = renderResults(q);
      renderSide(null);
      if (input.value.trim() !== q.trim()) input.value = q;
      $('.search').classList.toggle('has-q', !!q);
      document.title = 'Hľadať: ' + q + ' – ' + DATA.nazov;
      return;
    }
    const k = byId[parts[0]];
    if (!k) {
      main.innerHTML = renderHome(); renderSide(null); lastChapter = null;
      $$('details.grp', main).forEach(d => d.addEventListener('toggle', () => {
        const o = $$('details.grp', main).filter(x => x.open).map(x => +x.dataset.g);
        try { localStorage.setItem('oapim-open', JSON.stringify(o)); } catch (e) { /* bez úložiska */ }
      }));
      document.title = DATA.nazov; window.scrollTo(0, 0); return;
    }
    const sameChapter = lastChapter === k.id && !params.get('q');
    if (!sameChapter) {
      main.innerHTML = renderChapter(k);
      if (k.kalkulacka && CALCS[k.kalkulacka]) CALCS[k.kalkulacka]($('#calcRoot'));
      enhanceChecklist(main); enhanceImages(main);
      renderSide(k.id);
      lastChapter = k.id;
    }
    document.title = k.nazov + ' – ' + DATA.nazov;
    const q = params.get('q');
    let target = parts[1] ? document.getElementById(parts[1]) : null;
    if (q) {
      const body = $('.chapter-body', main) || main;
      markInDom(body, parseQuery(q));
      const p = params.get('p');
      const para = p !== null ? indexables(body)[+p] : null;
      if (para) target = para;
      else if (!target) target = $('mark', body);
      else target = $$('mark', body).find(m => target.compareDocumentPosition(m) & Node.DOCUMENT_POSITION_FOLLOWING) || target;
      if (target) { let d = target.closest('details'); while (d) { d.open = true; d = d.parentElement.closest('details'); } }
    }
    if (target) {
      requestAnimationFrame(() => {
        target.scrollIntoView({ block: q ? 'center' : 'start' });
        const fl = target.tagName === 'MARK' ? target.closest('p, li, tr, h2, h3, h4, h5') || target : target;
        fl.classList.remove('flash'); void fl.offsetWidth; fl.classList.add('flash');
      });
    } else if (!sameChapter) window.scrollTo(0, 0);
  }
  /* ---------- Späť ---------- */
  const navStack = [location.hash || '#/'];
  const backBtn = $('#backBtn');
  const isHome = h => !h || h === '#' || h === '#/';
  function updateBack() { backBtn.hidden = isHome(location.hash); document.body.classList.toggle('has-back', !backBtn.hidden); }
  window.addEventListener('hashchange', () => {
    const h = location.hash || '#/';
    if (navStack.length > 1 && navStack[navStack.length - 2] === h) navStack.pop();
    else if (navStack[navStack.length - 1] !== h) navStack.push(h);
    route(); updateBack();
  });
  backBtn.addEventListener('click', () => {
    if (navStack.length > 1) history.back();
    else { location.hash = '#/'; }
  });
  updateBack();

  /* ---------- Vyhľadávanie ---------- */
  let tId = null;
  input.addEventListener('input', () => {
    const q = input.value.trim();
    $('.search').classList.toggle('has-q', !!input.value);
    clearTimeout(tId);
    tId = setTimeout(() => {
      if (q.length >= 2) {
        const url = '#/hladat?q=' + encodeURIComponent(q);
        // prvé písmeno z kapitoly/domova = nový záznam v histórii (Späť sa vráti tam), ďalšie písanie ho len prepisuje
        if (location.hash.startsWith('#/hladat')) { history.replaceState(null, '', url); navStack[navStack.length - 1] = url; }
        else { history.pushState(null, '', url); navStack.push(url); }
        route(); updateBack();
      }
      else if (!q && location.hash.startsWith('#/hladat')) location.hash = '#/';
    }, 120);
  });
  input.addEventListener('keydown', e => {
    const items = $$('.result');
    let i = items.findIndex(x => x.classList.contains('sel'));
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!items.length) return;
      e.preventDefault();
      items[i] && items[i].classList.remove('sel');
      i = e.key === 'ArrowDown' ? Math.min(items.length - 1, i + 1) : Math.max(0, i - 1);
      items[i].classList.add('sel'); items[i].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      const q = input.value.trim();
      if (items[i]) { location.hash = items[i].getAttribute('href'); input.blur(); }
      else if (q) location.hash = '#/hladat?q=' + encodeURIComponent(q);
    } else if (e.key === 'Escape') {
      input.value = ''; $('.search').classList.remove('has-q'); input.blur();
      if (location.hash.startsWith('#/hladat')) location.hash = '#/';
    }
  });
  $('.s-clear').addEventListener('click', () => { input.value = ''; $('.search').classList.remove('has-q'); input.focus(); if (location.hash.startsWith('#/hladat')) location.hash = '#/'; });
  document.addEventListener('keydown', e => {
    if (e.key === '/' && document.activeElement !== input && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); input.focus(); input.select(); }
  });
  $('#menuBtn').addEventListener('click', () => document.body.classList.toggle('nav-open'));
  $('.scrim').addEventListener('click', () => document.body.classList.remove('nav-open'));

  /* ---------- Téma ---------- */
  const themeBtn = $('#themeBtn');
  const applyTheme = t => { if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; };
  try { applyTheme(localStorage.getItem('oapim-theme')); } catch (e) { /* bez úložiska */ }
  themeBtn.addEventListener('click', () => {
    const dark = document.documentElement.dataset.theme ? document.documentElement.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    const t = dark ? 'light' : 'dark'; applyTheme(t);
    try { localStorage.setItem('oapim-theme', t); } catch (e) { /* bez úložiska */ }
  });

  route();

  /* ---------- Offline (service worker) ---------- */
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').then(reg => {
      // pri návrate do aplikácie (napr. z plochy mobilu) skontrolovať novú verziu
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
    }).catch(() => {});
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || $('.update-bar')) return;
      const bar = document.createElement('div');
      bar.className = 'update-bar';
      bar.innerHTML = 'Je k dispozícii nová verzia príručky. <button type="button">Obnoviť</button>';
      bar.querySelector('button').addEventListener('click', () => location.reload());
      document.body.appendChild(bar);
    });
  }
})();
