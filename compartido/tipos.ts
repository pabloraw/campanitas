import type { Config, Equipo, Ronda } from './constantes.ts';
import type { Palabra } from './baraja-tipos.ts';

export type { Config, Equipo, Ronda, Palabra };

export interface Jugador { id: number; nombre: string }

export type Fase =
  | 'bienvenida' // QR; se puede «Apuntar jugadores» con los dos móviles
  | 'apuntando'
  | 'reparto'
  | 'explicacion'
  | 'preparado'
  | 'cuenta'
  | 'turno'
  | 'pausa'
  | 'resumen'
  | 'final';

export type MotivoResumen = 'tiempo' | 'mazo' | 'meta';
export type Ganador = Equipo | 'empate';

export interface Turno {
  equipo: Equipo;
  /** Secuencia de la palabra en pantalla. Cambia con cada acierto, pase o deshacer. */
  seq: number;
  /** Tiempo que queda cuando el reloj NO corre (cuenta, pausa) o última instantánea guardada. */
  restanteMs: number;
  aciertos: { id: number; anulado: boolean }[];
  pases: number;
  ultima: { tipo: 'acierto' | 'pase'; id: number } | null;
  ultimaPulsacion: number;
}

/** Estado completo y secreto. Vive en el servidor y en DIR_ESTADO; NUNCA viaja a una pantalla. */
export interface Estado {
  version: 1;
  revision: number;
  fase: Fase;
  config: Config;
  anfitrion: Equipo | null;
  /** En línea, sin tele: todo se ve en los dos móviles. Se elige al crear la sala y no cambia. */
  sinTablero: boolean;
  jugadores: Jugador[];
  siguienteJugador: number;
  equipos: Record<Equipo, number[]>;
  /** Índice (sin reducir) de la persona que da pistas en cada equipo. */
  rotacion: Record<Equipo, number>;
  palabras: Palabra[];
  /** Textos ya sorteados en esta sala, del más antiguo al más reciente: la siguiente partida saca antes los demás. */
  usadas: string[];
  /** Ids por jugar en la ronda; mazo[0] es la palabra en pantalla. */
  mazo: number[];
  acertadasRonda: number[];
  puntos: Record<Equipo, number>;
  ronda: Ronda;
  turno: Turno | null;
  /** Instante (ms de reloj) en que acaba la cuenta atrás o el turno; null si no corre. */
  finEn: number | null;
  motivoResumen: MotivoResumen | null;
  ganador: Ganador | null;
  siguienteEvento: number;
}

/** Efímeros, solo para animar y sonar. No se repiten al reconectar. Nunca llevan una palabra oculta. */
export type Evento = { id: number } & (
  | { tipo: 'equipos' }
  | { tipo: 'ronda'; ronda: Ronda }
  | { tipo: 'cuenta'; equipo: Equipo }
  | { tipo: 'inicioTurno'; equipo: Equipo }
  | { tipo: 'acierto'; equipo: Equipo; palabra: string; puntos: number }
  | { tipo: 'pase'; equipo: Equipo }
  | { tipo: 'deshecho'; equipo: Equipo; deshace: 'acierto' | 'pase'; puntos: number }
  | { tipo: 'finTiempo'; equipo: Equipo }
  | { tipo: 'mazoAgotado'; equipo: Equipo }
  | { tipo: 'metaAlcanzada'; equipo: Equipo }
  | { tipo: 'correccion'; equipo: Equipo; puntos: number }
  | { tipo: 'pausa'; equipo: Equipo }
  | { tipo: 'llegada'; ganador: Ganador }
);

export type Accion =
  // Solo anfitrión, salvo apuntar.reclamar y anfitrion.tomar
  | { tipo: 'apuntar.reclamar' }
  | { tipo: 'anfitrion.tomar' }
  | { tipo: 'config'; cartas?: number; segundos?: Config['segundos'] }
  | { tipo: 'jugador.anadir'; nombre: string }
  | { tipo: 'jugador.corregir'; id: number; nombre: string }
  | { tipo: 'jugador.borrar'; id: number }
  | { tipo: 'jugadores.listo' }
  | { tipo: 'reparto.rebarajar' }
  | { tipo: 'reparto.volver' }
  | { tipo: 'partida.empezar' }
  | { tipo: 'partida.otra' }
  | { tipo: 'partida.reiniciar' }
  // Móvil del equipo que juega
  | { tipo: 'ronda.entendido' }
  | { tipo: 'turno.saltarPersona' }
  | { tipo: 'turno.empezar' }
  | { tipo: 'turno.acertar'; seq: number }
  | { tipo: 'turno.pasar'; seq: number }
  | { tipo: 'turno.deshacer'; seq: number }
  | { tipo: 'turno.pausar' } // también el anfitrión
  | { tipo: 'turno.reanudar' }
  | { tipo: 'resumen.alternar'; palabraId: number }
  | { tipo: 'resumen.confirmar' };
