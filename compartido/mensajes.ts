// WebSocket en /ws, un JSON por mensaje.
import type { Equipo } from './constantes.ts';
import type { Accion, Evento } from './tipos.ts';
import type { Vista } from './vistas.ts';

export type MensajeCliente =
  | {
      t: 'hola';
      protocolo: number;
      rol: 'tele' | 'movil';
      equipo?: Equipo; // obligatorio si rol = movil
      clienteId: string;
      /** Este móvil ya fue relevado: no recuperar el puesto si lo tiene otro. */
      fueRelevado?: boolean;
      /** Botón «Usar este móvil». */
      reclamar?: boolean;
    }
  | { t: 'accion'; accion: Accion } // solo móviles
  | { t: 'tele.ip' } // solo tele: pasar a la siguiente IP (tecla I)
  | { t: 'ping' };

export type MensajeServidor =
  /** Primer mensaje tras `hola`. Si `compilacion` cambia respecto a la primera recibida, recargar. */
  | { t: 'hola'; protocolo: number; compilacion: string }
  /** Tras cada cambio, a cada pantalla la suya. Al conectar, `eventos` va vacío. */
  | { t: 'vista'; vista: Vista; eventos: Evento[] }
  | { t: 'relevado' }
  | { t: 'error'; mensaje: string }
  | { t: 'pong' };

/** Validación de lo que llega al servidor. Devuelve null si no es un mensaje válido. */
export function leerMensajeCliente(crudo: string): MensajeCliente | null {
  let m: any;
  try { m = JSON.parse(crudo); } catch { return null; }
  const equipo = m?.equipo === 'estrella' || m?.equipo === 'hoguera';
  switch (m?.t) {
    case 'ping':
    case 'tele.ip':
      return m;
    case 'hola':
      return typeof m.clienteId === 'string' && (m.rol === 'tele' || (m.rol === 'movil' && equipo)) ? m : null;
    case 'accion': {
      const a = m.accion;
      if (typeof a?.tipo !== 'string') return null;
      if (a.tipo.startsWith('jugador.') && a.tipo !== 'jugador.borrar' && typeof a.nombre !== 'string') return null;
      return m;
    }
    default:
      return null;
  }
}
