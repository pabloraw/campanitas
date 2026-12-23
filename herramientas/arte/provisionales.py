#!/usr/bin/env python3
"""Imágenes provisionales en assets/web/ con los nombres y medidas de compartido/assets.json.
No pisa las que ya existen (el arte definitivo); con --forzar sí."""
import json, random, sys
from pathlib import Path
from PIL import Image, ImageDraw

RAIZ = Path(__file__).resolve().parents[2]
fichas = json.loads((RAIZ / "compartido/assets.json").read_text())
escena = json.loads((RAIZ / "compartido/escena.json").read_text())
destino = RAIZ / "assets/web"
destino.mkdir(parents=True, exist_ok=True)

AZUL, ROJO, ORO, MARFIL = (60, 120, 200), (190, 65, 35), (242, 193, 78), (248, 238, 216)

def color(n):
    return AZUL if "estrella" in n else ROJO if "hoguera" in n else (150, 110, 70)

def dibuja(n, f):
    w, h = f["ancho"], f["alto"]
    px, py = f["pivote"]
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0) if f["alfa"] else (10, 20, 56, 255))
    d = ImageDraw.Draw(im)
    r = random.Random(n)
    if n == "fondo-cielo":
        for _ in range(250):
            x, y = r.randrange(w), r.randrange(600)
            d.ellipse((x, y, x + 3, y + 3), fill=MARFIL)
    elif n == "fondo-montanas":
        d.polygon([(0, 560), (300, 420), (640, 540), (1000, 400), (1400, 530), (1700, 430), (w, 500), (w, h), (0, h)], fill=(30, 48, 105))
    elif n == "fondo-belen-lejos":
        for x in list(range(260, 620, 70)) + list(range(1320, 1700, 70)):
            d.rectangle((x, 500, x + 50, 560), fill=(55, 62, 110))
            d.rectangle((x + 18, 520, x + 30, 535), fill=ORO)
    elif n == "fondo-terreno":
        d.polygon([(0, 640), (500, 560), (960, 600), (1420, 560), (w, 640), (w, h), (0, h)], fill=(38, 62, 70))
        for c in escena["caminos"].values():
            d.line([(p["x"], p["y"]) for p in c], fill=(160, 130, 95), width=60, joint="curve")
    elif n == "fondo-frente":
        for cx in (0, w):
            d.ellipse((cx - 260, h - 130, cx + 260, h + 130), fill=(22, 32, 45))
    elif n.startswith("portada") or n.startswith("fondo-movil"):
        base = color(n) if "movil" in n else (30, 45, 100)
        for y in range(h):
            k = 0.2 + 0.5 * y / h
            d.line([(0, y), (w, y)], fill=tuple(int(c * k) for c in base))
        for _ in range(150):
            x, y = r.randrange(w), r.randrange(h // 2)
            d.ellipse((x, y, x + 3, y + 3), fill=MARFIL)
    elif n.startswith("portal"):
        luz = n.endswith("encendido")
        d.rectangle((120, 260, 680, 680), fill=(200, 140, 60) if luz else (30, 24, 30))
        d.polygon([(60, 280), (400, 40), (740, 280)], fill=(190, 150, 70) if luz else (80, 65, 45))
        d.rectangle((110, 270, 150, 680), fill=(100, 65, 40))
        d.rectangle((650, 270, 690, 680), fill=(100, 65, 40))
    elif n.startswith("pastor") or n.startswith("oveja"):
        der = 1 if "estrella" in n else -1
        paso = int(n[-1]) if n[-1].isdigit() else 0
        sep = {0: 30, 1: 70, 2: 15, 3: -50}[paso]
        baja = 60 if n.endswith("adorando") else 0
        oveja = n.startswith("oveja")
        cuerpo, cabeza = (MARFIL, (225, 205, 175)) if oveja else (color(n), (220, 170, 130))
        for s in (-1, 1):
            d.line([(px + s * 20, py - 90 + baja // 2), (px + s * sep, py)], fill=(80, 55, 40), width=18 if oveja else 30)
        if oveja:
            d.ellipse((px - 100, 70 + baja, px + 100, 190 + baja // 2), fill=cuerpo)
            cx = px + der * 100
            d.ellipse((cx - 40, 50 + baja, cx + 40, 125 + baja), fill=cabeza)
            d.ellipse((cx - 12, 130 + baja, cx + 12, 154 + baja), fill=color(n))
        else:
            d.polygon([(px, 130 + baja), (px - 100, py - 60), (px + 100, py - 60)], fill=cuerpo)
            d.ellipse((px - 55, 50 + baja, px + 55, 165 + baja), fill=cabeza)
            d.ellipse((px + der * 20 - 6, 95 + baja, px + der * 20 + 6, 107 + baja), fill=(30, 20, 10))
            d.line([(px + der * 130, 60), (px + der * 130, py)], fill=(120, 80, 45), width=14)
        if n.endswith("celebrando") or n.endswith("celebrando"):
            d.line([(px - 80, 120), (px - 150, 30)], fill=ORO, width=20)
            d.line([(px + 80, 120), (px + 150, 30)], fill=ORO, width=20)
    elif n in ("maria", "jose", "angel"):
        c = {"maria": AZUL, "jose": (150, 100, 45), "angel": MARFIL}[n]
        if n == "angel":
            d.ellipse((10, 90, 190, 270), fill=(255, 225, 150))
            d.ellipse((210, 90, 390, 270), fill=(255, 225, 150))
        d.polygon([(w // 2, h * 0.2), (w * 0.15, h - 10), (w * 0.85, h - 10)], fill=c)
        d.ellipse((w // 2 - 55, 30, w // 2 + 55, 140), fill=(225, 175, 135))
    elif n == "nino":
        d.polygon([(30, 100), (230, 100), (190, 190), (70, 190)], fill=(120, 80, 45))
        d.ellipse((40, 60, 220, 120), fill=MARFIL)
        d.ellipse((60, 35, 120, 95), fill=(235, 185, 145))
    elif n in ("mula", "buey"):
        c = (105, 90, 85) if n == "mula" else (165, 110, 60)
        for x in (90, 140, w - 140, w - 90):
            d.rectangle((x - 15, h // 2, x + 15, py), fill=c)
        d.ellipse((50, h * 0.3, w - 50, h * 0.75), fill=c)
        cx = w - 80 if n == "mula" else 80
        d.ellipse((cx - 65, 50, cx + 65, 180), fill=c)
    elif n == "estrella" or n.startswith("emblema-estrella"):
        k = w / 500
        pts = [(250, 20), (280, 215), (440, 250), (280, 285), (250, 480), (220, 285), (60, 250), (220, 215)]
        if n != "estrella":
            d.ellipse((10, 10, w - 10, h - 10), fill=AZUL)
        d.polygon([(x * k, y * k) for x, y in pts], fill=ORO)
    elif n == "hoguera" or n == "emblema-hoguera":
        if n != "hoguera":
            d.ellipse((10, 10, w - 10, h - 10), fill=ROJO)
        d.polygon([(w * .5, h * .08), (w * .8, h * .65), (w * .5, h * .8), (w * .2, h * .65)], fill=(245, 130, 30))
        d.polygon([(w * .5, h * .4), (w * .65, h * .7), (w * .35, h * .7)], fill=ORO)
        d.line([(w * .18, h * .72), (w * .82, h * .9)], fill=(100, 60, 35), width=w // 14)
        d.line([(w * .82, h * .72), (w * .18, h * .9)], fill=(100, 60, 35), width=w // 14)
    elif n == "campanita":
        d.pieslice((35, 30, 165, 190), 180, 360, fill=ORO)
        d.polygon([(35, 110), (165, 110), (190, 180), (10, 180)], fill=ORO)
        d.ellipse((80, 175, 120, 215), fill=(190, 140, 40))
    elif n.startswith("ronda"):
        d.ellipse((150, 50, 650, 550), fill=(40, 60, 120))
        for i in range(int(n[-1])):
            x = 400 + (i - (int(n[-1]) - 1) / 2) * 140
            d.ellipse((x - 55, 245, x + 55, 355), fill=ORO)
    elif n.startswith("icono"):
        d.ellipse((8, 8, 248, 248), fill={"acertar": (47, 125, 58), "pasar": (238, 122, 27)}.get(n[6:], (40, 60, 120)))
        l = {"acertar": [(60, 135), (110, 185), (200, 80)], "pasar": [(70, 60), (180, 128), (70, 196)],
             "deshacer": [(190, 180), (190, 100), (70, 100), (110, 60), (70, 100), (110, 140)],
             "tiempo": [(128, 60), (128, 128), (180, 150)]}[n[6:]]
        d.line(l, fill=MARFIL, width=24, joint="curve")
    elif n.startswith("panel") or n.startswith("placa"):
        c, b = {"panel-pergamino": ((244, 228, 190), (160, 120, 70)), "panel-madera": ((92, 58, 34), (170, 120, 60)),
                "placa-marcador": ((40, 30, 60), ORO)}[n]
        d.rounded_rectangle((4, 4, w - 5, h - 5), radius=f["corte"] // 2, fill=c, outline=b, width=f["corte"] // 5)
    elif n == "textura-papel":
        im.paste((244, 228, 190, 255), (0, 0, w, h))
        for _ in range(3000):
            x, y = r.randrange(w - 2), r.randrange(h - 2)
            d.rectangle((x, y, x + 1, y + 1), fill=(225, 205, 165))
    return im if f["alfa"] else im.convert("RGB")

hechas = 0
for nombre, ficha in fichas.items():
    ruta = destino / f"{nombre}.webp"
    if ruta.exists() and "--forzar" not in sys.argv:
        continue
    dibuja(nombre, ficha).save(ruta, "WEBP", quality=85)
    hechas += 1
print(f"{hechas} provisionales creadas en {destino}")
