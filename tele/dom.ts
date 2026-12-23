import { urlAsset, type NombreAsset } from '../compartido/assets.ts';

/** Crea un elemento. Los textos entran siempre como texto, nunca como HTML. */
export function h(etiqueta: string, clase = '', ...hijos: (Node | string | null | false)[]): HTMLElement {
  const el = document.createElement(etiqueta);
  if (clase) el.className = clase;
  for (const hijo of hijos) if (hijo !== null && hijo !== false) el.append(hijo);
  return el;
}

export function arte(nombre: NombreAsset, clase = ''): HTMLImageElement {
  const img = new Image();
  img.src = urlAsset(nombre);
  img.alt = '';
  img.draggable = false;
  if (clase) img.className = clase;
  return img;
}

export function texto(el: HTMLElement, valor: string | number) {
  const t = String(valor);
  if (el.textContent !== t) el.textContent = t;
}

/** Reduce la letra hasta que el texto quepa en una línea. */
export function ajustar(el: HTMLElement, maximo: number, minimo = 32) {
  let px = maximo;
  el.style.fontSize = `${px}px`;
  while (px > minimo && el.scrollWidth > el.clientWidth) el.style.fontSize = `${(px -= 2)}px`;
}
