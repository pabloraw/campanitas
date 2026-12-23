#!/usr/bin/env python3
"""Trocea las hojas de personajes e iconos, quita el croma y normaliza escala y pies.
Uso: python3 herramientas/arte/recortar_personajes.py [grupo...]   (sin argumentos, todos)"""
import json, sys
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

RAIZ = Path(__file__).resolve().parents[2]
ORIG, WEB = RAIZ / "assets/originales", RAIZ / "assets/web"
ASSETS = json.loads((RAIZ / "compartido/assets.json").read_text())


def quitar_croma(img):
    a = np.asarray(img.convert("RGB")).astype(np.float32)
    borde = np.concatenate([a[:8].reshape(-1, 3), a[-8:].reshape(-1, 3), a[:, :8].reshape(-1, 3), a[:, -8:].reshape(-1, 3)])
    fondo = np.median(borde, axis=0)
    verde = fondo[1] > fondo[0]
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    k = (g - np.maximum(r, b)) if verde else (np.minimum(r, b) - g)
    kf = (fondo[1] - max(fondo[0], fondo[2])) if verde else (min(fondo[0], fondo[2]) - fondo[1])
    alfa = np.clip(1 - (k / kf - 0.08) / 0.80, 0, 1)
    # deshacer la mezcla con el fondo en los bordes
    seguro = np.maximum(alfa, 0.25)[..., None]
    c = np.where((alfa < 1)[..., None], np.clip((a - (1 - alfa[..., None]) * fondo) / seguro, 0, 255), a)
    # quitar el tinte en una franja junto al borde
    franja = np.asarray(Image.fromarray(((alfa < 0.98) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(9))) > 0
    r, g, b = c[..., 0].copy(), c[..., 1].copy(), c[..., 2].copy()
    if verde:
        g = np.minimum(g, np.where(franja, np.maximum(r, b) * 0.6 + np.minimum(r, b) * 0.4, np.maximum(r, b)))
    else:
        sobra = np.where(franja, np.clip(np.minimum(r, b) - g, 0, None), 0)
        r, b = r - sobra, b - sobra
    # comer medio píxel de borde, donde quedan restos del color de fondo
    erosion = np.asarray(Image.fromarray((alfa * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)), np.float32) / 255
    alfa = (alfa + erosion) / 2
    rgba = np.dstack([r, g, b, alfa * 255]).round().clip(0, 255).astype(np.uint8)
    rgba[alfa == 0] = 0
    return rgba


def componentes(mask):
    h, w = mask.shape
    pend = bytearray(mask.astype(np.uint8).tobytes())
    for i in np.flatnonzero(mask.ravel()).tolist():
        if not pend[i]:
            continue
        pend[i] = 0
        cola, comp = deque([i]), []
        while cola:
            p = cola.popleft()
            comp.append(p)
            x = p % w
            for q, ok in ((p - 1, x > 0), (p + 1, x < w - 1), (p - w, p >= w), (p + w, p < w * (h - 1))):
                if ok and pend[q]:
                    pend[q] = 0
                    cola.append(q)
        yield np.array(comp)


def trocear(rgba, cols, filas):
    """Una imagen RGBA por celda; cada mancha va a la celda de su centro."""
    h, w = rgba.shape[:2]
    celdas = [np.zeros(h * w, bool) for _ in range(cols * filas)]
    for comp in componentes(rgba[..., 3] > 20):
        if len(comp) < 60:
            continue
        cx, cy = (comp % w).mean(), (comp // w).mean()
        celdas[int(cy * filas / h) * cols + int(cx * cols / w)][comp] = True
    out = []
    for m in celdas:
        m = m.reshape(h, w)
        if not m.any():
            out.append(None)
            continue
        ancho = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5))) > 0
        f = rgba.copy()
        f[~ancho] = 0
        ys, xs = np.nonzero(m)
        out.append((Image.fromarray(f), (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)))
    return out


def guardar(img, nombre):
    img.save(WEB / f"{nombre}.webp", "WEBP", quality=88, alpha_quality=100, method=6)
    print(nombre, img.size, (WEB / f"{nombre}.webp").stat().st_size // 1024, "KB")


def figuras(hoja, poses):
    """poses: nombre -> (celda, x del eje del cuerpo en la hoja, celda que marca el suelo)."""
    trozos = trocear(quitar_croma(Image.open(ORIG / f"{hoja}.png")), 3, 2)
    datos = ASSETS[next(iter(poses))]
    W, H, (px, py) = datos["ancho"], datos["alto"], datos["pivote"]
    escalas = []
    for celda, eje, suelo in poses.values():
        x0, y0, x1, _ = trozos[celda][1]
        base = trozos[suelo][1][3]
        escalas += [(py - 8) / (base - y0), (px - 3) / (eje - x0), (W - px - 3) / (x1 - eje)]
    s = min(escalas)
    print(hoja, "escala", round(s, 3))
    for nombre, (celda, eje, suelo) in poses.items():
        img, _ = trozos[celda]
        base = trozos[suelo][1][3]
        # premultiplicado para que el reescalado no arrastre color de lo transparente
        g = img.convert("RGBa").resize((round(img.width * s), round(img.height * s)), Image.LANCZOS)
        lienzo = Image.new("RGBa", (W, H))
        lienzo.paste(g, (round(px - eje * s), round(py - base * s)))
        guardar(lienzo.convert("RGBA"), nombre)


def centrado(recorte, nombre, margen):
    img, caja = recorte
    d = ASSETS[nombre]
    W, H = d["ancho"], d["alto"]
    f = img.crop(caja).convert("RGBa")
    s = min((W - 2 * margen) / f.width, (H - 2 * margen) / f.height)
    f = f.resize((round(f.width * s), round(f.height * s)), Image.LANCZOS)
    lienzo = Image.new("RGBa", (W, H))
    lienzo.paste(f, ((W - f.width) // 2, (H - f.height) // 2))
    guardar(lienzo.convert("RGBA"), nombre)


def pastor(equipo, ejes):
    nombres = ["andando1", "andando2", "andando3", "quieto", "celebrando", "adorando"]
    figuras(f"pastor-{equipo}-hoja", {f"pastor-{equipo}-{n}": (i, ejes[i], i) for i, n in enumerate(nombres)})


def oveja(equipo, ejes):
    # celda 2 (tercera zancada) no se usa; celebrando salta sobre el suelo de la quieta
    celdas = {"andando1": (0, 0), "andando2": (1, 1), "quieta": (3, 3), "celebrando": (4, 3), "adorando": (5, 5)}
    figuras(f"oveja-{equipo}-hoja", {f"oveja-{equipo}-{n}": (c, ejes[c], s) for n, (c, s) in celdas.items()})


GRUPOS = {
    "pastor-estrella": lambda: pastor("estrella", [265, 778, 1262, 255, 750, 1245]),
    "pastor-hoguera": lambda: pastor("hoguera", [304, 762, 1262, 279, 739, 1246]),
    "oveja-estrella": lambda: oveja("estrella", [272, 742, 1262, 270, 735, 1242]),
    "oveja-hoguera": lambda: oveja("hoguera", [262, 770, 1270, 260, 765, 1260]),
}
for nombre, margen in (("campanita", 4), ("emblema-estrella", 8), ("emblema-hoguera", 8)):
    GRUPOS[nombre] = lambda n=nombre, m=margen: centrado(trocear(quitar_croma(Image.open(ORIG / f"{n}.png")), 1, 1)[0], n, m)


def iconos():
    t = trocear(quitar_croma(Image.open(ORIG / "iconos-hoja.png")), 2, 2)
    for r, n in zip(t, ["acertar", "pasar", "deshacer", "tiempo"]):
        centrado(r, f"icono-{n}", 4)


GRUPOS["iconos"] = iconos


def panel(nombre, s):
    """9 partes exactas: el margen `s` de la hoja (marco y esquina) pasa a medir `corte`."""
    img, caja = trocear(quitar_croma(Image.open(ORIG / f"{nombre}.png")), 1, 1)[0]
    img = img.crop(caja).convert("RGBa")
    d = ASSETS[nombre]
    W, H, c = d["ancho"], d["alto"], d["corte"]
    xs, xd = [0, s, img.width - s, img.width], [0, c, W - c, W]
    ys, yd = [0, s, img.height - s, img.height], [0, c, H - c, H]
    lienzo = Image.new("RGBa", (W, H))
    for i in range(3):
        for j in range(3):
            tam = (xd[i + 1] - xd[i], yd[j + 1] - yd[j])
            lienzo.paste(img.resize(tam, Image.LANCZOS, box=(xs[i], ys[j], xs[i + 1], ys[j + 1])), (xd[i], yd[j]))
    guardar(lienzo.convert("RGBA"), nombre)


def textura():
    """Iguala la luz y funde con una copia desplazada media vuelta: se repite sin costuras."""
    img = Image.open(ORIG / "textura-papel.png").convert("RGB").resize((512, 512), Image.LANCZOS)
    a = np.asarray(img, np.float32)
    a = a - np.asarray(img.filter(ImageFilter.GaussianBlur(40)), np.float32) + a.mean((0, 1))
    t = np.clip(np.minimum(np.arange(512), 511 - np.arange(512)) / 96, 0, 1)
    w = np.minimum(t[None, :], t[:, None])[..., None]
    out = a * w + np.roll(a, (256, 256), (0, 1)) * (1 - w)
    guardar(Image.fromarray(out.round().clip(0, 255).astype(np.uint8)), "textura-papel")


for nombre, s in (("panel-pergamino", 170), ("panel-madera", 174), ("placa-marcador", 100)):
    GRUPOS[nombre] = lambda n=nombre, m=s: panel(n, m)
GRUPOS["textura-papel"] = textura
if __name__ == "__main__":
    for g in sys.argv[1:] or GRUPOS:
        GRUPOS[g]()
