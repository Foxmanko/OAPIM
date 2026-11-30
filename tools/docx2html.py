#!/usr/bin/env python3
"""Prevedie .docx na HTML fragment pre príručku.

Použitie: python3 tools/docx2html.py zdroje/Dokument.docx obsah/kapitola.html

- odstráni obrázky (logá) a automatický obsah z Wordu
- odstráni úvodný nadpis dokumentu (názov kapitoly sa berie z obsah/kapitoly.json)
- nadpisy posunie o úroveň nižšie (h1 -> h2 ...)
- jednobunkové tabuľky (rámčeky) zmení na <div class="box">
Výsledok je potrebné skontrolovať a prípadne upraviť ručne.
"""
import html as htmlmod
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from bs4 import BeautifulSoup


MIN_IMG = 30_000  # menšie obrázky (logá) sa vynechajú


def convert(src, dst):
    tmp = tempfile.mkdtemp()
    html = subprocess.run(
        ["pandoc", src, "-f", "docx", "-t", "html5", "--wrap=none", f"--extract-media={tmp}"],
        check=True, capture_output=True, text=True,
    ).stdout
    soup = BeautifulSoup(html, "html.parser")
    name = Path(dst).stem
    imgdir = Path(dst).parent / "img"
    n = 0
    for img in soup.find_all("img"):
        path = Path(img.get("src", ""))
        if not path.exists() or path.stat().st_size < MIN_IMG:
            img.decompose()
            continue
        n += 1
        imgdir.mkdir(exist_ok=True)
        target = imgdir / f"{name}-{n}{path.suffix.lower()}"
        shutil.copy(path, target)
        fig = soup.new_tag("figure", attrs={"class": "schema"})
        new = soup.new_tag("img", src=f"img/{target.name}", alt=img.get("alt", ""), loading="lazy")
        fig.append(new)
        img.replace_with(fig)
    shutil.rmtree(tmp, ignore_errors=True)

    # Hlavička štandardného postupu (tabuľka s logom, revíziou, platnosťou)
    first_table = soup.find("table")
    if first_table is not None and "Štandardný postup" in first_table.get_text() and "Platné od" in first_table.get_text():
        def parts(c):
            ps = [p.get_text(" ", strip=True) for p in c.find_all("p")]
            return [x for x in (ps or [c.get_text(" ", strip=True)]) if x]
        cells = [parts(c) for c in first_table.find_all(["th", "td"])]
        items, i = [], 0
        while i < len(cells):
            lab = cells[i]
            if lab and lab[0].endswith(":") and i + 1 < len(cells):
                for l, v in zip(lab, cells[i + 1]):
                    items.append(f"<b>{htmlmod.escape(l)}</b> {htmlmod.escape(v)}")
                i += 2
                continue
            i += 1
        meta = soup.new_tag("div", attrs={"class": "box meta"})
        meta.append(BeautifulSoup("<p>" + " · ".join(items) + "</p>", "html.parser"))
        first_table.replace_with(meta)

    # Automatický obsah z Wordu: nadpis "Obsah" a odstavce s odkazmi na kotvy
    for h in soup.find_all(["h1", "h2"]):
        if h.get_text(strip=True).lower() == "obsah":
            sib = h.find_next_sibling()
            while sib is not None and sib.name == "p" and sib.find("a", href=True) \
                    and sib.get_text(strip=True) and sib.find("a")["href"].startswith("#"):
                nxt = sib.find_next_sibling()
                sib.decompose()
                sib = nxt
            h.decompose()

    # Úvodný nadpis dokumentu (prvý odstavec pred prvým nadpisom)
    first = soup.find(True)
    if first is not None and first.name == "p" and len(first.get_text(strip=True)) < 120 and not first.find("img"):
        first.decompose()

    # Rámčeky
    for table in soup.find_all("table"):
        cells = table.find_all(["td", "th"])
        if len(cells) == 1:
            box = soup.new_tag("div", attrs={"class": "box"})
            for child in list(cells[0].children):
                box.append(child.extract())
            table.replace_with(box)
        else:
            for tag in table.find_all(["colgroup"]):
                tag.decompose()
            wrap = soup.new_tag("div", attrs={"class": "table-wrap"})
            table.wrap(wrap)

    # Nadpisy o úroveň nižšie
    for level in (5, 4, 3, 2, 1):
        for h in soup.find_all(f"h{level}"):
            h.name = f"h{level + 1}"

    # Tučné krátke odstavce ako nadpisy (podčiarknuté = h2, ostatné = h3)
    if not soup.find(["h1", "h2", "h3"]):
        for para in soup.find_all("p"):
            if para.find_parent(["table", "li", "div"]) or para.find("img"):
                continue
            text = para.get_text(" ", strip=True)
            strong = " ".join(t.get_text(" ", strip=True) for t in para.find_all("strong", recursive=True))
            if not text or len(text) > 80 or len(strong) < len(text.rstrip(":").strip()) - 1:
                continue
            level = "h2" if para.find("u") else "h3"
            h = soup.new_tag(level)
            h.string = text.rstrip(":").strip()
            para.replace_with(h)
    for tag in soup.find_all(["u"]):
        tag.unwrap()
    for tag in soup.find_all(True):
        for attr in ("style", "class", "id"):
            if attr in tag.attrs and not (tag.name in ("div", "figure") and attr == "class"):
                del tag.attrs[attr]

    out = soup.decode(formatter="minimal").strip() + "\n"
    with open(dst, "w", encoding="utf-8") as f:
        f.write(out)


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    convert(sys.argv[1], sys.argv[2])
