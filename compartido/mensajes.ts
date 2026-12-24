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
      /** Modo en línea: código de la sala, sacado de la dirección. En casa no va. */
      sala?: string;
    }
  | { t: 'sala.crear'; sinTablero?: boolean } // desde la portada, en línea
  /** En línea, el servidor perdió la sala: la manda la tele o, sin tablero, un móvil. */
  | { t: 'sala.restaurar'; sala: string; copia: string }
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
  | { t: 'pong' }
  /** En línea: sala creada o recuperada. La tele pone el código en la dirección y manda `hola`. */
  | { t: 'sala'; sala: string }
  | { t: 'sinSala'; motivo: MotivoSinSala }
  /** En línea, a la tele (y sin tablero, a los dos móviles): copia cifrada, ilegible para el navegador. */
  | { t: 'copia'; datos: string };

/** `falta`: la dirección no lleva código. `desconocida`: no existe o ha caducado. */
export type MotivoSinSala = 'falta' | 'desconocida' | 'llena';

/** Validación de lo que llega al servidor. Devuelve null si no es un mensaje válido. */
export function leerMensajeCliente(crudo: string): MensajeCliente | null {
  let m: any;
  try { m = JSON.parse(crudo); } catch { return null; }
  const equipo = m?.equipo === 'estrella' || m?.equipo === 'hoguera';
  switch (m?.t) {
    case 'ping':
    case 'tele.ip':
      return m;
    case 'sala.crear':
      return m.sinTablero === undefined || typeof m.sinTablero === 'boolean' ? m : null;
    case 'sala.restaurar':
      return typeof m.sala === 'string' && typeof m.copia === 'string' ? m : null;
    case 'hola':
      if (m.sala !== undefined && typeof m.sala !== 'string') return null;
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
