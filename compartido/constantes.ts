export const PROTOCOLO = 1;
export const PUERTO_POR_DEFECTO = 2412;
export const EQUIPOS = ['estrella', 'hoguera'] as const;
export type Equipo = (typeof EQUIPOS)[number];
export const otroEquipo = (e: Equipo): Equipo => (e === 'estrella' ? 'hoguera' : 'estrella');

export const OPCIONES_SEGUNDOS = [30, 40, 60] as const;
export const SEGUNDOS_RECOMENDADOS = 40;

/** Tamaño de la baraja: de MIN_CARTAS a MAX_CARTAS (o menos, si baraja.json no da para tanto), de PASO_CARTAS en PASO_CARTAS. */
export const MIN_CARTAS = 20;
export const MAX_CARTAS = 60;
export const PASO_CARTAS = 4;
export interface Config {
  cartas: number;
  /** true si el anfitrión ha elegido un número distinto del recomendado: ya no se recalcula solo. */
  cartasManual: boolean;
  segundos: (typeof OPCIONES_SEGUNDOS)[number];
}

export const cartasValidas = (n: unknown, max: number): n is number =>
  Number.isInteger(n) && (n as number) >= MIN_CARTAS && (n as number) <= max && (n as number) % PASO_CARTAS === 0;

/** 2 palabras por jugador, al múltiplo de 4 más cercano (los empates hacia arriba), entre 24 y 60. */
export const cartasRecomendadas = (jugadores: number, max: number): number =>
  Math.min(max, MAX_CARTAS, Math.max(24, Math.round((jugadores * 2) / PASO_CARTAS) * PASO_CARTAS));

/**
 * Duración orientativa, redondeada a 5 minutos: cada palabra se juega 3 veces, se aciertan unas
 * 5 cada 40 segundos y entre turno y turno se van unos 30 segundos.
 */
export function minutosAprox(cartas: number, segundos: number): number {
  const turnos = (cartas * 3 * 8) / segundos;
  return Math.round((turnos * (segundos + 30)) / 60 / 5) * 5;
}

export const CONFIG_INICIAL: Config = { cartas: cartasRecomendadas(0, 60), cartasManual: false, segundos: SEGUNDOS_RECOMENDADOS };

export type Ronda = 1 | 2 | 3;
export const MIN_JUGADORES = 4;
export const MAX_JUGADORES = 40;
export const MAX_NOMBRE = 20;

export const CUENTA_ATRAS_MS = 3000;
export const BLOQUEO_SERVIDOR_MS = 300;
export const BLOQUEO_MOVIL_MS = 400;
/** Toques ignorados en el móvil al cambiar de pantalla. */
export const BLOQUEO_PANTALLA_MS = 700;
/** En el resumen, «Confirmar» y «Quitar» tardan más en activarse: decide quién gana. */
export const BLOQUEO_RESUMEN_MS = 1500;
export const PAUSA_POR_DESCONEXION_MS = 5000;
export const LATIDO_MS = 2000;
export const SIN_SENAL_MS = 6000;

export const metaPara = (totalPalabras: number): number => Math.floor((totalPalabras * 3) / 2) + 1;

/** Salas del modo en línea. El código no lleva 0/O ni 1/I/L, que se confunden al leerlos. */
export const ALFABETO_SALA = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const LARGO_SALA = 6;
export const esCodigoSala = (x: unknown): x is string => typeof x === 'string' && /^[2-9A-HJKMNP-Z]{6}$/.test(x);
/** Una sala sin nadie conectado, y su copia cifrada, caducan a las 24 h. */
export const CADUCIDAD_SALA_MS = 24 * 60 * 60 * 1000;
/** Tamaño máximo de un mensaje de un navegador; la copia cifrada de la tele es la única excepción. */
export const MAX_MENSAJE = 4096;
export const MAX_MENSAJE_COPIA = 32_768;
