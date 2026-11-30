# Príručka OAPIM

Prevádzkový poriadok a štandardné postupy OAPIM ako webová aplikácia (PWA) pre PC aj mobil:
obsah, fulltextové vyhľadávanie bez diakritiky, kalkulačky a offline režim.

## Štruktúra
- `zdroje/` – pôvodné dokumenty (.docx, .pdf)
- `obsah/` – kapitoly ako HTML fragmenty, poradie a skupiny v `obsah/kapitoly.json`
- `app/` – vzhľad (`style.css`), aplikácia (`app.js`), kalkulačky (`calc-*.js`)
- `tools/docx2html.py` – prevod nového .docx na kapitolu
- `tools/build.py` – zostaví `index.html` (samostatný súbor, funguje aj offline) a `sw.js`

## Pridanie nového postupu
1. Uložiť dokument do `zdroje/`
2. `python3 tools/docx2html.py "zdroje/Nový postup.docx" obsah/novy-postup.html` a skontrolovať výsledok
3. Doplniť kapitolu do `obsah/kapitoly.json`
4. `python3 tools/build.py`, commit a push – GitHub Pages zverejní novú verziu

Požiadavky na build: Python 3, `beautifulsoup4`, `pandoc`.
