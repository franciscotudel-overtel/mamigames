#!/usr/bin/env python3
"""Actualiza la lista de juegos y la lista de archivos para uso sin conexión.

Uso:  python build.py      (o doble clic en actualizar.bat en Windows)

Busca cada carpeta  games/<nombre>/game.json  y genera:
  - games.json   -> lo que muestra la pantalla de inicio
  - precache.js  -> lista de archivos que se guardan en el dispositivo
Ejecútalo cada vez que añadas, quites o cambies un juego.
"""
import fnmatch, hashlib, json, os, sys
from urllib.parse import quote

ROOT = os.path.dirname(os.path.abspath(__file__))
GAMES_DIR = os.path.join(ROOT, "games")
SHELL = ["./", "index.html", "app.css", "app.js", "manifest.webmanifest", "games.json",
         "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png",
         "icons/apple-touch-icon.png", "icons/favicon-32.png"]
DEFAULT_EXCLUDE = ["*.md", "LICENSE*", "game.json", ".DS_Store", "Thumbs.db"]


def rel(p):
    return os.path.relpath(p, ROOT).replace(os.sep, "/")


def main():
    games, files = [], list(SHELL)
    if not os.path.isdir(GAMES_DIR):
        sys.exit("No existe la carpeta games/")
    for name in sorted(os.listdir(GAMES_DIR)):
        gdir = os.path.join(GAMES_DIR, name)
        cfg_path = os.path.join(gdir, "game.json")
        if name.startswith("_"):      # carpetas compartidas (p. ej. _shared): se guardan sin ser juegos
            for dp, _, fns in os.walk(gdir):
                files += [rel(os.path.join(dp, fn)) for fn in fns]
            continue
        if not os.path.isdir(gdir) or not os.path.isfile(cfg_path):
            if os.path.isdir(gdir):
                print(f"  (se ignora games/{name}: falta game.json)")
            continue
        with open(cfg_path, encoding="utf-8") as f:
            cfg = json.load(f)
        external = cfg.get("url")
        entry = cfg.get("entry", "index.html")
        if not external and not os.path.isfile(os.path.join(gdir, entry)):
            print(f"  ! games/{name}: no existe {entry}, se ignora")
            continue
        fdir = os.path.join(gdir, "fotos")          # si el juego tiene carpeta fotos/, genera fotos.json
        if os.path.isdir(fdir) and not external:
            imgs = sorted("fotos/" + fn for fn in os.listdir(fdir)
                          if fn.lower().endswith((".jpg", ".jpeg", ".png", ".webp", ".avif", ".gif")))
            with open(os.path.join(gdir, "fotos.json"), "w", encoding="utf-8") as f:
                json.dump({"fotos": imgs}, f, ensure_ascii=False, indent=1)
        cdir = os.path.join(gdir, "cartas")         # barajas (tileset) opcionales: cartas/*.png|jpg|webp
        if os.path.isdir(cdir) and not external:
            bar = sorted("cartas/" + fn for fn in os.listdir(cdir) if fn.lower().endswith((".png", ".jpg", ".jpeg", ".webp", ".avif")))
            with open(os.path.join(gdir, "cartas.json"), "w", encoding="utf-8") as f:
                json.dump({"barajas": bar}, f, ensure_ascii=False, indent=1)
        excl = DEFAULT_EXCLUDE + cfg.get("exclude", [])
        for dp, _, fns in ([] if external else os.walk(gdir)):
            for fn in fns:
                full = os.path.join(dp, fn)
                inner = os.path.relpath(full, gdir).replace(os.sep, "/")
                if any(fnmatch.fnmatch(inner, e) or fnmatch.fnmatch(fn, e) for e in excl):
                    continue
                files.append(rel(full))
        icon = cfg.get("icon")
        games.append({
            "id": cfg.get("id", name),
            "title": cfg.get("title", name),
            "description": cfg.get("description", ""),
            "emoji": cfg.get("emoji", "🎮"),
            "color": cfg.get("color", "#6366f1"),
            "icon": f"games/{name}/{icon}" if icon else None,
            "path": external or f"games/{name}/{entry}",
            "external": bool(external),
            "order": cfg.get("order", 100),
        })
    games.sort(key=lambda g: (g["order"], g["title"].lower()))
    for g in games:
        g.pop("order")

    with open(os.path.join(ROOT, "games.json"), "w", encoding="utf-8") as f:
        json.dump(games, f, ensure_ascii=False, indent=2)

    files = sorted(set(files))
    h = hashlib.sha1()
    for p in files:
        h.update(p.encode())
        fp = os.path.join(ROOT, p) if p != "./" else None
        if fp and os.path.isfile(fp):
            with open(fp, "rb") as f:
                h.update(f.read())
        elif fp:
            print(f"  ! falta el archivo {p}")
    version = h.hexdigest()[:10]
    urls = [quote(p, safe="/.") if p != "./" else "./" for p in files]
    with open(os.path.join(ROOT, "precache.js"), "w", encoding="utf-8") as f:
        f.write("self.PRECACHE = " + json.dumps({"version": version, "files": urls}, indent=1) + ";\n")
    print(f"OK: {len(games)} juego(s), {len(files)} archivos, versión {version}")
    for g in games:
        print(f"  - {g['title']}  ({g['path']})")


if __name__ == "__main__":
    main()
