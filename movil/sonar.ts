// Sin tablero no hay tele: suena un móvil cada vez (el del equipo que juega; en el final, el del
// anfitrión), con los mismos sonidos y villancicos que la tele. Con tablero, los móviles no suenan.
import { restanteAhora } from '../compartido/cliente.ts';
import type { Evento } from '../compartido/tipos.ts';
import type { VistaMovil } from '../compartido/vistas.ts';
import * as musica from '../tele/musica.ts';
import * as son from '../tele/sonido.ts';

let vista: VistaMovil | null = null;
let recibidaEn = 0;
let ultimoTic = 0;
let agachada = 0;

const juega = (v: VistaMovil) => v.turno?.equipo === v.equipo;

/** El navegador solo deja sonar tras un toque, y puede suspender el audio: cada toque lo recupera. */
export function escucharToques(sinTablero: () => boolean) {
  const despertar = () => { if (sinTablero()) son.activarSonido(); };
  // En `window`, para que llegue también mientras `bloqueo.ts` se traga los toques.
  addEventListener('click', despertar, true);
  addEventListener('touchend', despertar, true);
}

function atender(v: VistaMovil, ev: Evento) {
  if (ev.tipo === 'llegada') { if (v.esAnfitrion) son.repique(); return; }
  if (!('equipo' in ev) || ev.equipo !== v.equipo) return;
  switch (ev.tipo) {
    case 'inicioTurno': son.tic(true); break;
    case 'acierto':
      musica.agachar(true);
      clearTimeout(agachada);
      agachada = window.setTimeout(() => musica.agachar(false), 1200);
      son.campanita();
      break;
    case 'pase': son.pase(); break;
    case 'deshecho':
    case 'correccion': son.retroceso(); break;
    case 'finTiempo':
    case 'mazoAgotado':
    case 'metaAlcanzada': son.campanaFin(); break;
  }
}

export function sonar(v: VistaMovil, eventos: Evento[], cuando: number) {
  vista = v;
  recibidaEn = cuando;
  const ambiente: musica.Ambiente = v.fase === 'final'
    ? (v.esAnfitrion ? 'final' : 'silencio')
    : juega(v) && (v.fase === 'turno' || v.fase === 'pausa') ? (v.fase === 'turno' ? 'turno' : 'pausa') : 'silencio';
  // La cuenta atrás tras una pausa sigue siendo pausa: la melodía continúa donde iba.
  const sigueEnPausa = v.fase === 'cuenta' && juega(v) && musica.ambienteActual() === 'pausa';
  if (!sigueEnPausa) musica.ambientar(ambiente, eventos.some((e) => e.tipo === 'finTiempo'));
  eventos.forEach((e) => atender(v, e));
}

/** Sin conexión o relevado: este móvil se calla hasta la siguiente vista. */
export function callar() {
  vista = null;
  musica.ambientar(musica.ambienteActual() === 'turno' ? 'pausa' : 'silencio');
}

// Cuenta atrás y últimos 5 segundos.
setInterval(() => {
  const v = vista;
  if (!v || !juega(v)) return;
  if (v.fase === 'cuenta' && v.cuentaMs !== null) {
    const n = Math.max(1, Math.ceil((v.cuentaMs - (performance.now() - recibidaEn)) / 1000));
    if (n !== ultimoTic) { ultimoTic = n; son.tic(); }
  } else if (v.fase === 'turno') {
    const s = Math.ceil(restanteAhora(v.reloj, recibidaEn) / 1000);
    if (s <= 5 && s > 0 && s !== ultimoTic) { ultimoTic = s; musica.agachar(true); son.aviso(); }
  } else ultimoTic = 0;
}, 100);
