export const PROTOCOLO = 1;
export const PUERTO_POR_DEFECTO = 2412;
export const EQUIPOS = ['estrella', 'hoguera'] as const;
export type Equipo = (typeof EQUIPOS)[number];
export const otroEquipo = (e: Equipo): Equipo => (e === 'estrella' ? 'hoguera' : 'estrella');

export const OPCIONES_CARTAS = [40, 60] as const;
export const OPCIONES_SEGUNDOS = [30, 40, 60] as const;
export interface Config { cartas: (typeof OPCIONES_CARTAS)[number]; segundos: (typeof OPCIONES_SEGUNDOS)[number] }
export const CONFIG_INICIAL: Config = { cartas: 40, segundos: 40 };

export type Ronda = 1 | 2 | 3;
export const MIN_JUGADORES = 4;
export const MAX_JUGADORES = 40;
export const MAX_NOMBRE = 20;

export const CUENTA_ATRAS_MS = 3000;
export const BLOQUEO_SERVIDOR_MS = 300;
export const BLOQUEO_MOVIL_MS = 400;
export const PAUSA_POR_DESCONEXION_MS = 5000;
export const LATIDO_MS = 2000;
export const SIN_SENAL_MS = 6000;

export const metaPara = (totalPalabras: number): number => Math.floor((totalPalabras * 3) / 2) + 1;
