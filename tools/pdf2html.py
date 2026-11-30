#!/usr/bin/env python3
"""Prevedie PDF na kapitolu: obrázky strán + text strany (pre vyhľadávanie a kopírovanie).

Použitie: python3 tools/pdf2html.py zdroje/Postup.pdf obsah/postup.html
"""
import html
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image

WIDTH = 1400


def convert(src, dst):
    dst = Path(dst)
    name = dst.stem
    imgdir = dst.parent / "img"
    imgdir.mkdir(exist_ok=True)
    pages = int(next(l.split()[-1] for l in subprocess.run(["pdfinfo", src], capture_output=True, text=True).stdout.splitlines() if l.startswith("Pages:")))
    out = []
    with tempfile.TemporaryDirectory() as tmp:
        for p in range(1, pages + 1):
            subprocess.run(["pdftoppm", "-r", "150", "-f", str(p), "-l", str(p), "-png", src, f"{tmp}/p"], check=True)
            png = sorted(Path(tmp).glob("p*.png"))[-1]
            im = Image.open(png).convert("RGB")
            # orezať biele okraje
            bbox = Image.eval(im.convert("L"), lambda v: 255 - v).point(lambda v: 255 if v > 10 else 0).getbbox()
            if bbox is None:
                png.unlink()
                continue  # prázdna strana
            pad = 20
            im = im.crop((max(0, bbox[0] - pad), max(0, bbox[1] - pad), min(im.width, bbox[2] + pad), min(im.height, bbox[3] + pad)))
            if im.width > WIDTH:
                im = im.resize((WIDTH, round(im.height * WIDTH / im.width)), Image.LANCZOS)
            target = imgdir / f"{name}-s{p}.jpg"
            im.save(target, quality=65, optimize=True)
            png.unlink()
            text = subprocess.run(["pdftotext", "-f", str(p), "-l", str(p), src, "-"], capture_output=True, text=True).stdout
            paras = [" ".join(x.split()) for x in text.split("\n\n")]
            paras = [x for x in paras if len(x) > 1]
            out.append(f'<figure class="schema page"><img src="img/{target.name}" alt="Strana {p}" loading="lazy"><figcaption>Strana {p}</figcaption></figure>')
            if paras:
                out.append('<details class="pdf-text"><summary>Text strany ' + str(p) + "</summary>" +
                           "".join(f"<p>{html.escape(x)}</p>" for x in paras) + "</details>")
    dst.write_text("\n".join(out) + "\n", encoding="utf-8")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    convert(sys.argv[1], sys.argv[2])
