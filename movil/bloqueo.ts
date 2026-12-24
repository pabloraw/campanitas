// Al cambiar de pantalla, el móvil ignora los toques un momento: quien venía pulsando deprisa (o da
// un doble toque) no acciona el botón que acaba de aparecer bajo el dedo.
import { BLOQUEO_PANTALLA_MS } from '../compartido/constantes.ts';

let libreEn = 0;
let espera: ReturnType<typeof setTimeout> | undefined;

/** `data-recien` en la raíz mientras dura: las pruebas esperan a que se quite. */
export function bloquearToques() {
  libreEn = performance.now() + BLOQUEO_PANTALLA_MS;
  document.documentElement.dataset.recien = '';
  clearTimeout(espera);
  espera = setTimeout(() => delete document.documentElement.dataset.recien, BLOQUEO_PANTALLA_MS);
}

// En captura y sobre window: llega antes que cualquier botón, y también frena el envío de formularios.
addEventListener('click', (e) => {
  if (performance.now() >= libreEn) return;
  e.preventDefault();
  e.stopPropagation();
}, true);
