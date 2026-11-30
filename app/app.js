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
  const index = [];
  (function buildIndex() {
    const tmp = document.createElement('div');
    chapters.forEach(k => {
      index.push({ ch: k, sec: null, secTitle: '', text: k.nazov, kind: 'title', n: norm(k.nazov + ' ' + (k.kluce || '')) });
      if (!k.html) return;
      tmp.innerHTML = k.html;
      let sec = null, secTitle = '';
      tmp.querySelectorAll('h2, h3, h4, p, li, tr, figcaption').forEach(el => {
        if (/^H[2-4]$/.test(el.tagName)) {
          sec = el.id || sec; secTitle = el.textContent.trim();
          index.push({ ch: k, sec, secTitle, text: secTitle, kind: 'head', n: norm(secTitle), ctx: norm(k.nazov) });
          return;
        }
        if (el.tagName === 'LI' && el.querySelector('li')) return; // vnorené zoznamy – indexujú sa deti
        if (el.tagName === 'P' && el.closest('li')) return;
        const t = el.textContent.replace(/\s+/g, ' ').trim();
        if (!t) return;
        index.push({ ch: k, sec, secTitle, text: t, kind: 'text', n: norm(t), ctx: norm(k.nazov + ' ' + secTitle) });
      });
    });
  })();

  function search(q) {
    const terms = norm(q).split(/\s+/).filter(Boolean);
    if (!terms.length) return [];
    const res = [];
    for (const e of index) {
      let ok = true, score = 0, inText = 0;
      for (const t of terms) {
        const i = e.n.indexOf(t);
        if (i >= 0) { inText++; score += (i === 0 || /\W/.test(e.n[i - 1])) ? 3 : 1; continue; } // začiatok slova
        if (e.ctx && e.ctx.includes(t)) { score += 0.5; continue; } // výraz v názve kapitoly/sekcie
        ok = false; break;
      }
      if (!ok || !inText) continue;
      score += e.kind === 'title' ? 30 : e.kind === 'head' ? 15 : 0;
      if (e.secTitle && terms.every(t => norm(e.secTitle).includes(t))) score += 5;
      score -= Math.min(e.text.length / 400, 3);
      res.push({ e, score });
    }
    res.sort((a, b) => b.score - a.score);
    // odstrániť duplicity (rovnaký text v rovnakej kapitole)
    const seen = new Set();
    return res.filter(r => { const key = r.e.ch.id + '|' + r.e.text; if (seen.has(key)) return false; seen.add(key); return true; }).slice(0, 60);
  }

  // Zvýraznenie výrazov v texte (ignoruje diakritiku)
  function highlightHTML(text, terms) {
    const n = norm(text);
    const marks = [];
    terms.forEach(t => { let i = n.indexOf(t); while (i >= 0 && t) { marks.push([i, i + t.length]); i = n.indexOf(t, i + t.length); } });
    if (!marks.length) return esc(text);
    marks.sort((a, b) => a[0] - b[0]);
    let out = '', pos = 0;
    for (const [a, b] of marks) { if (a < pos) continue; out += esc(text.slice(pos, a)) + '<mark>' + esc(text.slice(a, b)) + '</mark>'; pos = b; }
    return out + esc(text.slice(pos));
  }
  function snippet(text, terms, len) {
    len = len || 180;
    if (text.length <= len) return text;
    const n = norm(text); const i = Math.max(0, n.indexOf(terms[0]) - 50);
    let s = text.slice(i, i + len);
    return (i > 0 ? '… ' : '') + s + (i + len < text.length ? ' …' : '');
  }
  function markInDom(root, terms) {
    if (!terms.length) return null;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: n => n.parentElement.closest('script, style, mark, input, select, .calc') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
    });
    const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    let first = null;
    nodes.forEach(node => {
      const text = node.nodeValue; const n = norm(text);
      if (!terms.some(t => n.includes(t))) return;
      const span = document.createElement('span');
      span.innerHTML = highlightHTML(text, terms);
      node.replaceWith(span);
      if (!first) first = span.querySelector('mark');
    });
    return first;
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
  function renderHome() {
    let h = '<div class="hero"><h1>' + esc(DATA.nazov) + '</h1><p>' + esc(DATA.podnazov) + '</p></div>';
    DATA.skupiny.forEach(g => {
      h += '<div class="group-title">' + esc(g.nazov) + '</div><div class="tiles">';
      g.kapitoly.forEach(k => { h += '<a class="tile" href="#/' + k.id + '"><span class="ico">' + (k.ikona || '📄') + '</span>' + esc(k.nazov) + '</a>'; });
      h += '</div>';
    });
    h += '<p class="install-hint">💡 Tip: na mobile si príručku pridajte na plochu (Chrome: ⋮ → <em>Pridať na plochu</em>, Safari: Zdieľať → <em>Pridať na plochu</em>). Po prvom otvorení funguje aj bez internetu.<br>Vyhľadávanie: stlačte <span class="kbd">/</span> a píšte, diakritika nie je potrebná.</p>';
    h += '<p class="src">Verzia obsahu: ' + esc(DATA.verzia) + '</p>';
    return h;
  }

  function renderChapter(k) {
    let h = '<div class="crumbs">' + esc(k.skupina) + '</div><h1>' + (k.ikona ? k.ikona + ' ' : '') + esc(k.nazov) + '</h1>';
    if (k.kalkulacka) {
      return h + '<div id="calcRoot"></div>';
    }
    if (k.sekcie && k.sekcie.length > 2) {
      h += '<details class="chapter-toc"' + (window.innerWidth > 900 ? '' : '') + '><summary>Obsah kapitoly</summary><ol>' +
        k.sekcie.map(s => '<li><a href="#/' + k.id + '/' + s.id + '">' + esc(s.nazov) + '</a></li>').join('') + '</ol></details>';
    }
    h += '<div class="chapter-body">' + k.html + '</div>';
    if (k.zdroj) h += '<p class="src">Zdroj: ' + esc(k.zdroj) + '</p>';
    return h;
  }

  function renderResults(q) {
    const terms = norm(q).split(/\s+/).filter(Boolean);
    const res = search(q);
    let h = '<div class="results"><h1>Výsledky pre „' + esc(q) + '“</h1>';
    if (!res.length) h += '<p class="empty">Nič sa nenašlo. Skúste iné alebo kratšie slovo.</p>';
    res.forEach((r, i) => {
      const e = r.e;
      const href = '#/' + e.ch.id + (e.sec ? '/' + e.sec : '') + '?q=' + encodeURIComponent(q);
      const path = esc(e.ch.nazov) + (e.secTitle && e.kind !== 'head' ? ' › ' + esc(e.secTitle) : '');
      const snip = e.kind === 'title' ? '' : highlightHTML(snippet(e.text, terms), terms);
      h += '<a class="result' + (i === 0 ? ' sel' : '') + '" href="' + href + '"><div class="r-path">' + (e.ch.ikona || '') + ' ' + path + '</div>' +
        (snip ? '<div class="r-snip">' + snip + '</div>' : '') + '</a>';
    });
    return h + '</div>';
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
      if (input.value !== q) input.value = q;
      $('.search').classList.toggle('has-q', !!q);
      document.title = 'Hľadať: ' + q + ' – ' + DATA.nazov;
      return;
    }
    const k = byId[parts[0]];
    if (!k) {
      main.innerHTML = renderHome(); renderSide(null); lastChapter = null;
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
      const first = markInDom($('.chapter-body', main) || main, norm(q).split(/\s+/).filter(Boolean));
      $$('details', main).forEach(d => { if (d.querySelector('mark')) d.open = true; });
      if (first) {
        // nájdi prvý výskyt v cieľovej sekcii
        if (target) {
          const marks = $$('mark', main);
          const inSec = marks.find(m => target.compareDocumentPosition(m) & Node.DOCUMENT_POSITION_FOLLOWING);
          target = inSec || target;
        } else target = first;
      }
    }
    if (target) {
      requestAnimationFrame(() => {
        target.scrollIntoView({ block: q ? 'center' : 'start' });
        const fl = target.tagName === 'MARK' ? target.closest('p, li, tr, h2, h3, h4') || target : target;
        fl.classList.remove('flash'); void fl.offsetWidth; fl.classList.add('flash');
      });
    } else if (!sameChapter) window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);

  /* ---------- Vyhľadávanie ---------- */
  let tId = null;
  input.addEventListener('input', () => {
    const q = input.value.trim();
    $('.search').classList.toggle('has-q', !!input.value);
    clearTimeout(tId);
    tId = setTimeout(() => {
      if (q.length >= 2) history.replaceState(null, '', '#/hladat?q=' + encodeURIComponent(q)), route();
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
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
