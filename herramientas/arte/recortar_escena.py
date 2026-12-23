#!/usr/bin/env python3
"""Arte de escena: assets/originales/<n>.png -> assets/web/<n>.webp (recorte, medidas, peso).
Uso: python3 herramientas/arte/recortar_escena.py [nombre ...]   (sin nombres: todos los que haya)"""
import io, json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

RAIZ = Path(__file__).resolve().parents[2]
ORIG, WEB = RAIZ / "assets/originales", RAIZ / "assets/web"
FICHAS = json.loads((RAIZ / "compartido/assets.json").read_text())

# nombre: clave de recorte (m = magenta, g = verde, n = negro, None = opaco)
CAPAS = {"fondo-cielo": None, "fondo-montanas": "m", "fondo-belen-lejos": "m", "fondo-terreno": "m",
         "fondo-frente": "m", "portada-tele": None, "fondo-movil-estrella": None, "fondo-movil-hoguera": None}
# desplazamiento vertical: lo lejano asoma sobre el terreno; el primer plano baja para no tapar a las ovejas
SUBIR = {"fondo-montanas": 150, "fondo-belen-lejos": 130, "fondo-frente": -60}
# recortes: (clave, ancho máximo, alto máximo) dentro del lienzo, apoyados en el pivote
SUELTOS = {"maria": ("g", 290, 340), "jose": ("g", 290, 420), "nino": ("g", 256, 185), "mula": ("g", 370, 320),
           "buey": ("g", 390, 300), "hoguera": ("g", 290, 295), "angel": ("m", 390, 400),
           "ronda-1": ("g", 780, 580), "ronda-2": ("g", 780, 580), "ronda-3": ("g", 780, 580)}


def recorta(im, clave):
    a = np.asarray(im.convert("RGB"), dtype=np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    exceso = np.minimum(r, b) - g if clave == "m" else g - np.maximum(r, b)
    fondo = float(np.median(exceso[exceso > 120])) if (exceso > 120).any() else 220.0
    bajo, alto = 35.0, fondo * 0.82
    alfa = np.clip((alto - exceso) / (alto - bajo), 0, 1)
    # contraer 1 px y suavizar el borde
    m = Image.fromarray((alfa * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.7))
    alfa = np.asarray(m, dtype=np.float32) / 255
    # quitar el tinte solo junto al borde
    borde = np.asarray(Image.fromarray(((alfa < 0.95) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(9))) > 0
    sobra = np.where(borde, np.clip(exceso, 0, None), 0)
    a = a.copy()
    for c in ((0, 2) if clave == "m" else (1,)):
        a[..., c] -= sobra
    return Image.fromarray(np.dstack([np.clip(a, 0, 255), alfa * 255]).astype(np.uint8), "RGBA")


def luz(im):
    """Resplandor sobre negro -> alfa."""
    a = np.asarray(im.convert("RGB"), dtype=np.float32)
    alfa = np.clip((a.max(axis=2) - 6) / 235, 0, 1)
    color = np.clip(a / np.maximum(a.max(axis=2, keepdims=True), 1) * 255, 0, 255)
    h, w = alfa.shape
    y, x = np.mgrid[0:h, 0:w]
    d = np.hypot((x - w / 2) / (w / 2), (y - h / 2) / (h / 2))
    alfa *= np.clip((1.0 - d) / 0.25, 0, 1)
    return Image.fromarray(np.dstack([color, alfa * 255]).astype(np.uint8), "RGBA")


def cubre(im, w, h):
    k = max(w / im.width, h / im.height)
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    x, y = (im.width - w) // 2, (im.height - h) // 2
    return im.crop((x, y, x + w, y + h))


def caja(im):
    return im.getchannel("A").point(lambda v: 255 if v > 24 else 0).getbbox()


def coloca(im, bbox, ficha, amax, hmax):
    im = im.crop(bbox)
    k = min(amax / im.width, hmax / im.height)
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    lienzo = Image.new("RGBA", (ficha["ancho"], ficha["alto"]), (0, 0, 0, 0))
    px, py = ficha["pivote"]
    # pivote en el centro (ángel, rondas): centrado; si no, apoyado en él
    y = py - im.height // 2 if py * 2 == ficha["alto"] else py - im.height
    lienzo.alpha_composite(im, (px - im.width // 2, y))
    return lienzo


def guarda(im, nombre):
    tope = (400 if nombre.startswith(("fondo", "portada")) else 150) * 1000
    for q in range(86, 40, -4):
        b = io.BytesIO()
        im.save(b, "WEBP", quality=q, method=6, alpha_quality=90)
        if b.tell() <= tope:
            break
    (WEB / f"{nombre}.webp").write_bytes(b.getvalue())
    print(f"{nombre}: {im.size} {b.tell() // 1000} KB q{q}")


def hace(nombre):
    ficha = FICHAS[nombre]
    w, h = ficha["ancho"], ficha["alto"]
    im = Image.open(ORIG / f"{nombre}.png")
    if nombre in CAPAS:
        clave = CAPAS[nombre]
        if clave is None:
            guarda(cubre(im.convert("RGB"), w, h), nombre)
        else:
            capa = cubre(recorta(im, clave), w, h)
            if nombre in SUBIR:  # que asomen por encima del terreno
                alzada = Image.new("RGBA", (w, h), (0, 0, 0, 0))
                alzada.paste(capa, (0, -SUBIR[nombre]))
                capa = alzada
            guarda(capa, nombre)
    elif nombre == "estrella":
        guarda(cubre(luz(im), w, h), nombre)
    elif nombre.startswith("portal"):
        # las dos versiones usan el encuadre de la encendida para superponerse
        ref = recorta(Image.open(ORIG / "portal-encendido.png"), "g")
        este = recorta(im, "g")
        if este.size != ref.size:
            este = este.resize(ref.size, Image.LANCZOS)
        guarda(coloca(este, caja(ref), ficha, 780, 670), nombre)
    else:
        clave, amax, hmax = SUELTOS[nombre]
        r = recorta(im, clave)
        guarda(coloca(r, caja(r), ficha, amax, hmax), nombre)


todos = [*CAPAS, *SUELTOS, "estrella", "portal-encendido", "portal-apagado"]
for n in sys.argv[1:] or [n for n in todos if (ORIG / f"{n}.png").exists()]:
    hace(n)
