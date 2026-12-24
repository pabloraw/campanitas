// Lo que ve cada pantalla. El servidor envía SOLO estas vistas, nunca `Estado`.
// Las marcas de tipo impiden meter una palabra sin revelar en la vista del rival o de la tele.
import {
  type Equipo, type Config, type Ronda, MIN_CARTAS, PASO_CARTAS, cartasRecomendadas, metaPara, minutosAprox,
} from './constantes.ts';
import { personaDeTurno, restanteTurno } from './maquina.ts';
import type { Estado, Fase, Ganador, Jugador, MotivoResumen } from './tipos.ts';

declare const revelada: unique symbol;
declare const enJuego: unique symbol;
/** Palabra ya acertada: la puede ver cualquiera. Solo se construye en este archivo. */
export interface PalabraRevelada { id: number; texto: string; readonly [revelada]: true }
/** Palabra en pantalla: solo existe en la vista `turno-juega`. */
export interface PalabraEnJuego { texto: string; categoria: string; readonly [enJuego]: true }

export type Enlaces = Record<Equipo, { url: string; qr: string /* data:image/... */ }>;

export interface ConexionTele {
  enlaces: Enlaces;
  ips: string[];
  ip: string;
  /** true si los QR usan la URL pública de --url */
  publica: boolean;
}

/** Lo que necesita la pantalla de configuración. Lo calcula el servidor a partir de `config`. */
export interface Ajuste {
  minCartas: number;
  maxCartas: number;
  paso: number;
  /** Según las personas apuntadas. */
  recomendado: number;
  jugadores: number;
  /** Campanitas para ganar con `config.cartas`. */
  meta: number;
  /** Duración aproximada de la partida. */
  minutos: number;
}

export interface VistaBase {
  revision: number;
  fase: Fase;
  config: Config;
  ajuste: Ajuste;
  /** 0 antes de empezar */
  meta: number;
  palabrasTotal: number;
  restantes: number;
  ronda: Ronda;
  puntos: Record<Equipo, number>;
  /** Vacíos antes del reparto. Orden = orden de turnos. */
  equipos: Record<Equipo, Jugador[]>;
  turno: { equipo: Equipo; persona: string; pases: number } | null;
  /** Reloj del turno. Interpolar con `restanteAhora` de cliente.ts. */
  reloj: { restanteMs: number; totalMs: number; corriendo: boolean } | null;
  /** Ms que quedan de la cuenta atrás (solo fase 'cuenta'). */
  cuentaMs: number | null;
  conectados: Record<Equipo, boolean>;
  ganador: Ganador | null;
  ultimoEvento: number;
}

export type VistaTele = VistaBase & {
  tipo: 'tele';
  /** Lista de inscritos, para que se vean aparecer en la tele durante el registro. */
  jugadores: Jugador[];
  aciertosTurno: PalabraRevelada[];
  /** Solo en fase 'resumen': la tele recargada también sabe por qué acabó el turno. */
  motivo: MotivoResumen | null;
  conexion: ConexionTele;
};

export type PantallaMovil =
  | { pantalla: 'bienvenida'; puedeApuntar: boolean }
  | { pantalla: 'apuntar'; jugadores: Jugador[] } // anfitrión en 'apuntando'
  | { pantalla: 'reparto' } // anfitrión: rebarajar, volver, empezar, configuración
  | { pantalla: 'esperar' } // el otro móvil está apuntando o repartiendo
  | { pantalla: 'explicacion'; juega: boolean }
  | { pantalla: 'preparado'; juega: boolean }
  | { pantalla: 'cuenta'; juega: boolean }
  | {
      pantalla: 'turno-juega';
      palabra: PalabraEnJuego;
      seq: number;
      puedeDeshacer: boolean;
      aciertosTurno: PalabraRevelada[];
    }
  | { pantalla: 'turno-rival'; aciertosTurno: PalabraRevelada[]; acertadasRonda: PalabraRevelada[] }
  | { pantalla: 'pausa'; juega: boolean }
  | {
      pantalla: 'resumen-juega';
      motivo: MotivoResumen;
      /** Incluye los anulados, para poder volver a ponerlos. */
      aciertos: { palabra: PalabraRevelada; anulado: boolean }[];
    }
  | { pantalla: 'resumen-rival'; motivo: MotivoResumen; aciertosTurno: PalabraRevelada[] }
  | { pantalla: 'final' };

export type VistaMovil = VistaBase & {
  tipo: 'movil';
  equipo: Equipo;
  esAnfitrion: boolean;
  puedeTomarAnfitrion: boolean;
  /** Sin tele: el móvil enseña también la carrera, el final y suena. */
  sinTablero: boolean;
  /** Solo si `sinTablero`: para invitar al otro móvil o recuperar uno perdido. */
  enlaces?: Enlaces;
} & PantallaMovil;

export type Vista = VistaTele | VistaMovil;

export interface EntornoVista {
  ahora: number;
  conectados: Record<Equipo, boolean>;
  /** `maxCartas(baraja)`. */
  maxCartas: number;
}

const texto = (s: Estado, id: number) => s.palabras.find((p) => p.id === id)!;

function revelar(s: Estado, id: number): PalabraRevelada {
  return { id, texto: texto(s, id).texto } as PalabraRevelada;
}
const aciertosVisibles = (s: Estado) =>
  (s.turno?.aciertos ?? []).filter((a) => !a.anulado).map((a) => revelar(s, a.id));

function base(s: Estado, env: EntornoVista): VistaBase {
  const equipo = (e: Equipo) => s.equipos[e].map((id) => s.jugadores.find((j) => j.id === id)!);
  const repartidos = !['bienvenida', 'apuntando'].includes(s.fase);
  const t = s.fase === 'final' ? null : s.turno;
  const persona = t ? s.jugadores.find((j) => j.id === personaDeTurno(s, t.equipo))?.nombre ?? '' : '';
  return {
    revision: s.revision,
    fase: s.fase,
    config: s.config,
    ajuste: {
      minCartas: MIN_CARTAS,
      maxCartas: env.maxCartas,
      paso: PASO_CARTAS,
      recomendado: cartasRecomendadas(s.jugadores.length, env.maxCartas),
      jugadores: s.jugadores.length,
      meta: metaPara(s.config.cartas),
      minutos: minutosAprox(s.config.cartas, s.config.segundos),
    },
    meta: s.palabras.length ? metaPara(s.palabras.length) : 0,
    palabrasTotal: s.palabras.length,
    restantes: s.mazo.length,
    ronda: s.ronda,
    puntos: s.puntos,
    equipos: repartidos ? { estrella: equipo('estrella'), hoguera: equipo('hoguera') } : { estrella: [], hoguera: [] },
    turno: t ? { equipo: t.equipo, persona, pases: t.pases } : null,
    reloj: t
      ? { restanteMs: restanteTurno(s, env.ahora), totalMs: s.config.segundos * 1000, corriendo: s.fase === 'turno' }
      : null,
    cuentaMs: s.fase === 'cuenta' && s.finEn !== null ? Math.max(0, s.finEn - env.ahora) : null,
    conectados: env.conectados,
    ganador: s.ganador,
    ultimoEvento: s.siguienteEvento - 1,
  };
}

export function vistaTele(s: Estado, env: EntornoVista, conexion: ConexionTele): VistaTele {
  return {
    ...base(s, env), tipo: 'tele', jugadores: s.jugadores, aciertosTurno: aciertosVisibles(s),
    motivo: s.fase === 'resumen' ? s.motivoResumen : null, conexion,
  };
}

function pantallaMovil(s: Estado, equipo: Equipo, env: EntornoVista): PantallaMovil {
  const juega = s.turno?.equipo === equipo;
  switch (s.fase) {
    case 'bienvenida':
      return { pantalla: 'bienvenida', puedeApuntar: env.conectados.estrella && env.conectados.hoguera };
    case 'apuntando':
      return s.anfitrion === equipo ? { pantalla: 'apuntar', jugadores: s.jugadores } : { pantalla: 'esperar' };
    case 'reparto':
      return { pantalla: s.anfitrion === equipo ? 'reparto' : 'esperar' };
    case 'explicacion':
    case 'preparado':
    case 'cuenta':
    case 'pausa':
      return { pantalla: s.fase, juega };
    case 'turno': {
      if (!juega)
        return {
          pantalla: 'turno-rival',
          aciertosTurno: aciertosVisibles(s),
          acertadasRonda: s.acertadasRonda.map((id) => revelar(s, id)),
        };
      const p = texto(s, s.mazo[0]!);
      return {
        pantalla: 'turno-juega',
        palabra: { texto: p.texto, categoria: p.categoria } as PalabraEnJuego,
        seq: s.turno!.seq,
        puedeDeshacer: s.turno!.ultima !== null,
        aciertosTurno: aciertosVisibles(s),
      };
    }
    case 'resumen':
      return juega
        ? {
            pantalla: 'resumen-juega',
            motivo: s.motivoResumen!,
            aciertos: s.turno!.aciertos.map((a) => ({ palabra: revelar(s, a.id), anulado: a.anulado })),
          }
        : { pantalla: 'resumen-rival', motivo: s.motivoResumen!, aciertosTurno: aciertosVisibles(s) };
    case 'final':
      return { pantalla: 'final' };
  }
}

export function vistaMovil(s: Estado, equipo: Equipo, env: EntornoVista, enlaces?: Enlaces): VistaMovil {
  return {
    ...base(s, env),
    tipo: 'movil',
    equipo,
    sinTablero: s.sinTablero === true,
    ...(s.sinTablero && enlaces ? { enlaces } : {}),
    esAnfitrion: s.anfitrion === equipo,
    puedeTomarAnfitrion: s.anfitrion !== null && s.anfitrion !== equipo && !env.conectados[s.anfitrion],
    ...pantallaMovil(s, equipo, env),
  };
}
