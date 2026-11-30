#!/usr/bin/env python3
"""Zostaví príručku do jedného súboru index.html (+ offline service worker).

Použitie: python3 tools/build.py
Vstupy:  obsah/kapitoly.json, obsah/*.html, app/*
Výstupy: index.html, sw.js, manifest.webmanifest, ikony (v koreni repozitára)
index.html je samostatný – dá sa poslať aj ako súbor a otvoriť bez internetu.
"""
import base64
import datetime
import hashlib
import json
import re
import shutil
import unicodedata
from pathlib import Path

from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parent.parent
APP = ROOT / "app"
OBSAH = ROOT / "obsah"


def slug(text):
    t = unicodedata.normalize("NFD", text.lower())
    t = "".join(c for c in t if unicodedata.category(c) != "Mn")
    t = re.sub(r"[^a-z0-9]+", "-", t).strip("-")
    return t[:60] or "sekcia"


def inline_images(soup):
    for img in soup.find_all("img"):
        src = img.get("src", "")
        p = OBSAH / src if (OBSAH / src).exists() else APP / src
        if src and not src.startswith("data:") and p.exists():
            mime = {".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp"}.get(p.suffix.lower(), "image/png")
            img["src"] = f"data:{mime};base64," + base64.b64encode(p.read_bytes()).decode()


def load_chapter(k):
    if "subor" not in k:
        return
    soup = BeautifulSoup((OBSAH / k["subor"]).read_text(encoding="utf-8"), "html.parser")
    used, sekcie = set(), []
    for h in soup.find_all(["h2", "h3", "h4"]):
        base = k["id"] + "--" + slug(h.get_text())
        sid, i = base, 2
        while sid in used:
            sid, i = f"{base}-{i}", i + 1
        used.add(sid)
        h["id"] = sid
        if h.name == "h2":
            sekcie.append({"id": sid, "nazov": h.get_text(" ", strip=True)})
    if len(sekcie) < 3:  # málo h2 – použijú sa aj h3
        sekcie = [{"id": h["id"], "nazov": h.get_text(" ", strip=True)} for h in soup.find_all(["h2", "h3"])]
    k["html"] = soup.decode(formatter="minimal")
    inline_images(soup)
    k["html_inline"] = soup.decode(formatter="minimal")
    k["sekcie"] = sekcie


def main():
    data = json.loads((OBSAH / "kapitoly.json").read_text(encoding="utf-8"))
    for g in data["skupiny"]:
        for k in g["kapitoly"]:
            load_chapter(k)
    data["verzia"] = datetime.date.today().strftime("%d.%m.%Y")

    tpl = (APP / "index.template.html").read_text(encoding="utf-8")
    calc = "\n".join(p.read_text(encoding="utf-8") for p in sorted(APP.glob("calc-*.js")))

    def render(inline):
        d = json.loads(json.dumps(data))
        for g in d["skupiny"]:
            for k in g["kapitoly"]:
                if "html" in k:
                    k["html"] = k.pop("html_inline") if inline else k["html"]
                    k.pop("html_inline", None)
        js_data = "window.PRIRUCKA = " + json.dumps(d, ensure_ascii=False).replace("</", "<\\/") + ";"
        return (tpl.replace("/*CSS*/", (APP / "style.css").read_text(encoding="utf-8"))
                   .replace("/*DATA*/", js_data)
                   .replace("/*CALC*/", calc)
                   .replace("/*APP*/", (APP / "app.js").read_text(encoding="utf-8")))

    html = render(False)
    (ROOT / "index.html").write_text(html, encoding="utf-8")
    single = render(True)
    (ROOT / "prirucka-oapim.html").write_text(single, encoding="utf-8")
    shutil.copytree(OBSAH / "img", ROOT / "img", dirs_exist_ok=True)
    images = sorted("img/" + p.name for p in (OBSAH / "img").iterdir())

    for name in ("icon.svg", "icon-192.png", "icon-512.png"):
        shutil.copy(APP / name, ROOT / name)

    manifest = {
        "name": data["nazov"], "short_name": "OAPIM Pocket", "lang": "sk",
        "description": data["podnazov"], "start_url": "./", "scope": "./",
        "display": "standalone", "background_color": "#f6f7f9", "theme_color": "#175e8c",
        "icons": [
            {"src": "icon-192.png", "sizes": "192x192", "type": "image/png"},
            {"src": "icon-512.png", "sizes": "512x512", "type": "image/png"},
            {"src": "icon.svg", "sizes": "any", "type": "image/svg+xml"},
        ],
    }
    (ROOT / "manifest.webmanifest").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")

    version = hashlib.sha1(html.encode()).hexdigest()[:10]
    sw = (APP / "sw.template.js").read_text(encoding="utf-8").replace("__VERSION__", version).replace("/*IMAGES*/", json.dumps(images)[1:-1])
    (ROOT / "sw.js").write_text(sw, encoding="utf-8")
    print(f"index.html: {len(html) // 1024} kB, prirucka-oapim.html: {len(single) // 1024} kB, verzia cache {version}")


if __name__ == "__main__":
    main()
