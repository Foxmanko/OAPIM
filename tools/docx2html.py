#!/usr/bin/env python3
"""Prevedie .docx na HTML fragment pre príručku.

Použitie: python3 tools/docx2html.py zdroje/Dokument.docx obsah/kapitola.html

- odstráni obrázky (logá) a automatický obsah z Wordu
- odstráni úvodný nadpis dokumentu (názov kapitoly sa berie z obsah/kapitoly.json)
- nadpisy posunie o úroveň nižšie (h1 -> h2 ...)
- jednobunkové tabuľky (rámčeky) zmení na <div class="box">
Výsledok je potrebné skontrolovať a prípadne upraviť ručne.
"""
import subprocess
import sys

from bs4 import BeautifulSoup


def convert(src, dst):
    html = subprocess.run(
        ["pandoc", src, "-f", "docx", "-t", "html5", "--wrap=none"],
        check=True, capture_output=True, text=True,
    ).stdout
    soup = BeautifulSoup(html, "html.parser")

    for img in soup.find_all("img"):
        img.decompose()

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
    if first is not None and first.name == "p" and len(first.get_text(strip=True)) < 120:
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

    for tag in soup.find_all(["u"]):
        tag.unwrap()
    for tag in soup.find_all(True):
        for attr in ("style", "class", "id"):
            if attr in tag.attrs and not (tag.name == "div" and attr == "class"):
                del tag.attrs[attr]

    # Nadpisy o úroveň nižšie
    for level in (5, 4, 3, 2, 1):
        for h in soup.find_all(f"h{level}"):
            h.name = f"h{level + 1}"

    out = soup.decode(formatter="minimal").strip() + "\n"
    with open(dst, "w", encoding="utf-8") as f:
        f.write(out)


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    convert(sys.argv[1], sys.argv[2])
