// Máquina de estados pura. Solo la usa el servidor. No muta el estado recibido.
import { maxCartas, type Baraja } from './baraja-tipos.ts';
import {
  BLOQUEO_SERVIDOR_MS, CONFIG_INICIAL, CUENTA_ATRAS_MS, EQUIPOS, MAX_JUGADORES, MAX_NOMBRE,
  MIN_JUGADORES, OPCIONES_SEGUNDOS, cartasRecomendadas, cartasValidas, metaPara, otroEquipo,
} from './constantes.ts';
import type { Accion, Equipo, Estado, Evento, Ronda, Turno } from './tipos.ts';

export interface Contexto {
  ahora: number;
  /** Devuelve [0,1). */
  azar: () => number;
  conectados: Record<Equipo, boolean>;
  baraja: Baraja;
}
export interface Resultado {
  estado: Estado;
  eventos: Evento[];
  /** Mensaje para quien envió la acción. Las pulsaciones repetidas o tardías se ignoran sin error. */
  error?: string;
}

export function estadoInicial(): Estado {
  return {
    version: 1, revision: 0, fase: 'bienvenida', config: { ...CONFIG_INICIAL }, anfitrion: null,
    sinTablero: false, jugadores: [], siguienteJugador: 1, equipos: { estrella: [], hoguera: [] },
    rotacion: { estrella: 0, hoguera: 0 }, palabras: [], usadas: [], mazo: [], acertadasRonda: [],
    puntos: { estrella: 0, hoguera: 0 }, ronda: 1, turno: null, finEn: null,
    motivoResumen: null, ganador: null, siguienteEvento: 1,
  };
}

type SinId<T> = T extends unknown ? Omit<T, 'id'> : never;
type Emitir = (e: SinId<Evento>) => void;

function mezclar<T>(lista: T[], azar: () => number): T[] {
  const r = [...lista];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [r[i], r[j]] = [r[j]!, r[i]!];
  }
  return r;
}
const insertarAlAzar = (mazo: number[], id: number, azar: () => number) =>
  mazo.splice(Math.floor(azar() * (mazo.length + 1)), 0, id);

export function personaDeTurno(estado: Estado, equipo: Equipo): number | null {
  const miembros = estado.equipos[equipo];
  return miembros.length ? miembros[estado.rotacion[equipo] % miembros.length]! : null;
}

function transaccion(previo: Estado, fn: (s: Estado, emitir: Emitir) => string | void | false): Resultado {
  const s = structuredClone(previo);
  const eventos: Evento[] = [];
  const r = fn(s, (e) => eventos.push({ ...e, id: s.siguienteEvento++ } as Evento));
  if (r === false) return { estado: previo, eventos: [] };
  if (typeof r === 'string') return { estado: previo, eventos: [], error: r };
  s.revision++;
  return { estado: s, eventos };
}

function turnoNuevo(s: Estado, equipo: Equipo): Turno {
  return {
    equipo, seq: (s.turno?.seq ?? 0) + 1, restanteMs: s.config.segundos * 1000,
    aciertos: [], pases: 0, ultima: null, ultimaPulsacion: 0,
  };
}

function abrirResumen(s: Estado, motivo: 'tiempo' | 'mazo' | 'meta') {
  s.fase = 'resumen';
  s.motivoResumen = motivo;
  s.finEn = null;
  s.turno!.ultima = null;
}

function pausar(s: Estado, restanteMs: number, emitir: Emitir) {
  const t = s.turno!;
  t.restanteMs = Math.max(1000, Math.min(restanteMs, s.config.segundos * 1000));
  t.ultima = null;
  s.fase = 'pausa';
  s.finEn = null;
  emitir({ tipo: 'pausa', equipo: t.equipo });
}

/** Aplica lo que el reloj haya vencido. Llamar al vencer `finEn` (y lo hace `aplicar` antes de cada acción). */
export function avanzar(previo: Estado, ctx: Pick<Contexto, 'ahora' | 'azar'>): Resultado {
  return transaccion(previo, (s, emitir) => {
    if (s.finEn === null || ctx.ahora < s.finEn || !s.turno) return false;
    const t = s.turno;
    if (s.fase === 'cuenta') {
      s.fase = 'turno';
      s.finEn += t.restanteMs;
      emitir({ tipo: 'inicioTurno', equipo: t.equipo });
      if (ctx.ahora < s.finEn) return;
    }
    if (s.fase !== 'turno') return false;
    t.restanteMs = 0;
    const enPantalla = s.mazo.shift();
    if (enPantalla !== undefined) insertarAlAzar(s.mazo, enPantalla, ctx.azar);
    abrirResumen(s, 'tiempo');
    emitir({ tipo: 'finTiempo', equipo: t.equipo });
  });
}

/** El móvil que juega lleva más de PAUSA_POR_DESCONEXION_MS sin conexión. `restanteMs`: al desconectarse. */
export function pausarPorDesconexion(previo: Estado, restanteMs: number): Resultado {
  return transaccion(previo, (s, emitir) => {
    if (s.fase !== 'turno' && s.fase !== 'cuenta') return false;
    pausar(s, s.fase === 'cuenta' ? s.turno!.restanteMs : restanteMs, emitir);
  });
}

export const restanteTurno = (s: Estado, ahora: number): number =>
  !s.turno ? 0 : s.fase === 'turno' && s.finEn !== null ? Math.max(0, s.finEn - ahora) : s.turno.restanteMs;

/** Copia para guardar en disco (guardar en cada cambio y una vez por segundo si el reloj corre). */
export function instantanea(s: Estado, ahora: number): Estado {
  return s.turno ? { ...s, turno: { ...s.turno, restanteMs: restanteTurno(s, ahora) } } : s;
}

/** Sigue al recomendado salvo elección a mano; una elección que ya no quepa también vuelve a él. */
function ajustarCartas(s: Estado, max: number) {
  if (s.config.cartasManual && cartasValidas(s.config.cartas, max)) return;
  s.config.cartas = cartasRecomendadas(s.jugadores.length, max);
  s.config.cartasManual = false;
}

/**
 * Pone al día la configuración de una partida guardada (también con el formato anterior, sin
 * `cartasManual`, en el que 40 era lo de serie). Con las palabras ya repartidas no toca nada.
 */
export function ajustarConfig(guardado: Estado, max: number): Estado {
  const s = structuredClone(guardado);
  s.config.cartasManual ??= s.config.cartas !== 40;
  s.sinTablero = s.sinTablero === true; // las partidas anteriores no lo llevan
  s.usadas ??= s.palabras.map((p) => p.texto);
  if (['bienvenida', 'apuntando', 'reparto'].includes(s.fase)) ajustarCartas(s, max);
  return s;
}

/** Al arrancar con una partida guardada: un turno en marcha vuelve en pausa. */
export function restaurar(guardado: Estado): Estado {
  if (guardado.fase !== 'turno' && guardado.fase !== 'cuenta') return guardado;
  return { ...guardado, fase: 'pausa', finEn: null, revision: guardado.revision + 1 };
}

export function aplicar(previo: Estado, accion: Accion, equipo: Equipo, ctx: Contexto): Resultado {
  const reloj = avanzar(previo, ctx);
  const r = aplicarAccion(reloj.estado, accion, equipo, ctx);
  return { estado: r.estado, eventos: [...reloj.eventos, ...r.eventos], error: r.error };
}

function aplicarAccion(previo: Estado, a: Accion, equipo: Equipo, ctx: Contexto): Resultado {
  return transaccion(previo, (s, emitir) => {
    const esAnfitrion = s.anfitrion === equipo;
    const t = s.turno;
    const juega = t?.equipo === equipo;

    const nombreValido = (nombre: string, propio?: number): string | { nombre: string } => {
      const n = String(nombre).replace(/\s+/g, ' ').trim();
      if (!n) return 'Escribe un nombre.';
      if (n.length > MAX_NOMBRE) return `El nombre puede tener ${MAX_NOMBRE} letras como mucho.`;
      const igual = (x: string) => x.localeCompare(n, 'es', { sensitivity: 'base' }) === 0;
      if (s.jugadores.some((j) => j.id !== propio && igual(j.nombre)))
        return `Ya hay alguien llamado ${n}. Añade algo para distinguirlos.`;
      return { nombre: n };
    };
    const repartir = () => {
      const ids = mezclar(s.jugadores.map((j) => j.id), ctx.azar);
      const primero: Equipo = ctx.azar() < 0.5 ? 'estrella' : 'hoguera';
      s.equipos = { estrella: [], hoguera: [] };
      ids.forEach((id, i) => s.equipos[i % 2 === 0 ? primero : otroEquipo(primero)].push(id));
      s.rotacion = { estrella: 0, hoguera: 0 };
      s.fase = 'reparto';
      emitir({ tipo: 'equipos' });
    };
    const limpiarPartida = () => {
      s.palabras = []; s.mazo = []; s.acertadasRonda = []; s.puntos = { estrella: 0, hoguera: 0 };
      s.ronda = 1; s.turno = null; s.finEn = null; s.motivoResumen = null; s.ganador = null;
    };
    const nuevaRonda = (ronda: Ronda, empieza: Equipo) => {
      s.ronda = ronda;
      s.mazo = mezclar(s.palabras.map((p) => p.id), ctx.azar);
      s.acertadasRonda = [];
      s.turno = turnoNuevo(s, empieza);
      s.fase = 'explicacion';
      emitir({ tipo: 'ronda', ronda });
    };

    switch (a.tipo) {
      case 'apuntar.reclamar':
        if (s.fase !== 'bienvenida') return false;
        if (!ctx.conectados.estrella || !ctx.conectados.hoguera) return 'Faltan móviles por conectar.';
        s.anfitrion = equipo;
        s.fase = 'apuntando';
        return;
      case 'anfitrion.tomar':
        if (!s.anfitrion || esAnfitrion) return false;
        if (ctx.conectados[s.anfitrion]) return 'El otro móvil sigue conectado.';
        s.anfitrion = equipo;
        return;
      case 'config':
        if (!esAnfitrion || (s.fase !== 'apuntando' && s.fase !== 'reparto')) return false;
        if (a.cartas !== undefined) {
          const max = maxCartas(ctx.baraja);
          if (!cartasValidas(a.cartas, max)) return 'Ese número de palabras no vale.';
          s.config.cartas = a.cartas;
          s.config.cartasManual = a.cartas !== cartasRecomendadas(s.jugadores.length, max);
        }
        if (a.segundos !== undefined && OPCIONES_SEGUNDOS.includes(a.segundos)) s.config.segundos = a.segundos;
        return;
      case 'jugador.anadir': {
        if (!esAnfitrion || s.fase !== 'apuntando') return false;
        if (s.jugadores.length >= MAX_JUGADORES) return `Caben ${MAX_JUGADORES} personas como mucho.`;
        const v = nombreValido(a.nombre);
        if (typeof v === 'string') return v;
        s.jugadores.push({ id: s.siguienteJugador++, nombre: v.nombre });
        ajustarCartas(s, maxCartas(ctx.baraja));
        return;
      }
      case 'jugador.corregir': {
        if (!esAnfitrion || s.fase !== 'apuntando') return false;
        const j = s.jugadores.find((x) => x.id === a.id);
        if (!j) return false;
        const v = nombreValido(a.nombre, a.id);
        if (typeof v === 'string') return v;
        j.nombre = v.nombre;
        return;
      }
      case 'jugador.borrar':
        if (!esAnfitrion || s.fase !== 'apuntando') return false;
        s.jugadores = s.jugadores.filter((j) => j.id !== a.id);
        ajustarCartas(s, maxCartas(ctx.baraja));
        return;
      case 'jugadores.listo':
        if (!esAnfitrion || s.fase !== 'apuntando') return false;
        if (s.jugadores.length < MIN_JUGADORES) return `Hacen falta al menos ${MIN_JUGADORES} personas.`;
        repartir();
        return;
      case 'reparto.rebarajar':
        if (!esAnfitrion || s.fase !== 'reparto') return false;
        repartir();
        return;
      case 'reparto.volver':
        if (!esAnfitrion || s.fase !== 'reparto') return false;
        s.fase = 'apuntando';
        return;
      case 'partida.empezar': {
        if (!esAnfitrion || s.fase !== 'reparto') return false;
        limpiarPartida();
        ajustarCartas(s, maxCartas(ctx.baraja));
        // Primero las que no han salido (-1) y después las que hace más que salieron.
        const montones = ctx.baraja.categorias.map((c) => ({
          nombre: c.nombre,
          palabras: mezclar(c.palabras, ctx.azar).sort((x, y) => s.usadas.indexOf(x) - s.usadas.indexOf(y)),
        }));
        // Una de cada categoría por turno: siempre las mismas de cada una.
        s.palabras = Array.from({ length: s.config.cartas }, (_, i) => {
          const c = montones[i % montones.length]!;
          return { id: i + 1, texto: c.palabras[Math.floor(i / montones.length)]!, categoria: c.nombre };
        });
        const sorteadas = s.palabras.map((p) => p.texto);
        s.usadas = [...s.usadas.filter((x) => !sorteadas.includes(x)), ...sorteadas];
        s.rotacion = { estrella: 0, hoguera: 0 };
        nuevaRonda(1, ctx.azar() < 0.5 ? 'estrella' : 'hoguera');
        return;
      }
      case 'partida.otra':
        if (!esAnfitrion || s.fase !== 'final') return false;
        limpiarPartida();
        repartir();
        return;
      case 'partida.reiniciar':
        if (!esAnfitrion || s.fase === 'bienvenida') return false;
        limpiarPartida();
        s.fase = 'apuntando';
        return;
      case 'ronda.entendido':
        if (s.fase !== 'explicacion' || !juega) return false;
        s.fase = 'preparado';
        return;
      case 'turno.saltarPersona':
        if (s.fase !== 'preparado' || !juega) return false;
        s.rotacion[equipo]++;
        return;
      case 'turno.empezar':
        if (s.fase !== 'preparado' || !juega) return false;
        s.fase = 'cuenta';
        s.finEn = ctx.ahora + CUENTA_ATRAS_MS;
        emitir({ tipo: 'cuenta', equipo });
        return;
      case 'turno.acertar':
      case 'turno.pasar':
      case 'turno.deshacer': {
        if (s.fase !== 'turno' || !juega || !t || a.seq !== t.seq) return false;
        if (ctx.ahora - t.ultimaPulsacion < BLOQUEO_SERVIDOR_MS) return false;
        if (a.tipo === 'turno.deshacer') {
          const u = t.ultima;
          if (!u) return false;
          if (u.tipo === 'acierto') {
            s.acertadasRonda = s.acertadasRonda.filter((id) => id !== u.id);
            t.aciertos = t.aciertos.filter((x) => x.id !== u.id);
            s.puntos[equipo]--;
            s.mazo.unshift(u.id);
          } else {
            s.mazo.splice(s.mazo.lastIndexOf(u.id), 1);
            s.mazo.unshift(u.id);
            t.pases--;
          }
          t.ultima = null;
          emitir({ tipo: 'deshecho', equipo, deshace: u.tipo, puntos: s.puntos[equipo] });
        } else {
          const id = s.mazo.shift();
          if (id === undefined) return false;
          if (a.tipo === 'turno.acertar') {
            s.acertadasRonda.push(id);
            t.aciertos.push({ id, anulado: false });
            s.puntos[equipo]++;
            t.ultima = { tipo: 'acierto', id };
            const palabra = s.palabras.find((p) => p.id === id)!.texto;
            emitir({ tipo: 'acierto', equipo, palabra, puntos: s.puntos[equipo] });
          } else {
            s.mazo.push(id);
            t.pases++;
            t.ultima = { tipo: 'pase', id };
            emitir({ tipo: 'pase', equipo });
          }
        }
        t.seq++;
        t.ultimaPulsacion = ctx.ahora;
        const meta = metaPara(s.palabras.length);
        if (s.puntos[equipo] >= meta) {
          // La palabra siguiente no ha llegado a jugarse; se queda en el mazo.
          t.restanteMs = restanteTurno(s, ctx.ahora);
          abrirResumen(s, 'meta');
          emitir({ tipo: 'metaAlcanzada', equipo });
        } else if (s.mazo.length === 0) {
          abrirResumen(s, 'mazo');
          emitir({ tipo: 'mazoAgotado', equipo });
        }
        return;
      }
      case 'turno.pausar':
        if ((s.fase !== 'turno' && s.fase !== 'cuenta') || !(juega || esAnfitrion) || !t) return false;
        pausar(s, restanteTurno(s, ctx.ahora), emitir);
        return;
      case 'turno.reanudar':
        if (s.fase !== 'pausa' || !juega || !t) return false;
        t.seq++;
        s.fase = 'cuenta';
        s.finEn = ctx.ahora + CUENTA_ATRAS_MS;
        emitir({ tipo: 'cuenta', equipo });
        return;
      case 'resumen.alternar': {
        if (s.fase !== 'resumen' || !juega || !t) return false;
        const x = t.aciertos.find((y) => y.id === a.palabraId);
        if (!x) return false;
        x.anulado = !x.anulado;
        if (x.anulado) {
          s.acertadasRonda = s.acertadasRonda.filter((id) => id !== x.id);
          insertarAlAzar(s.mazo, x.id, ctx.azar);
          s.puntos[equipo]--;
        } else {
          s.mazo = s.mazo.filter((id) => id !== x.id);
          s.acertadasRonda.push(x.id);
          s.puntos[equipo]++;
        }
        emitir({ tipo: 'correccion', equipo, puntos: s.puntos[equipo] });
        return;
      }
      case 'resumen.confirmar': {
        if (s.fase !== 'resumen' || !juega || !t) return false;
        const meta = metaPara(s.palabras.length);
        s.rotacion[equipo]++;
        s.motivoResumen = null;
        const terminar = (ganador: Equipo | 'empate') => {
          s.fase = 'final';
          s.ganador = ganador;
          s.turno = null;
          emitir({ tipo: 'llegada', ganador });
        };
        const ganadorPorMeta = EQUIPOS.find((e) => s.puntos[e] >= meta);
        if (ganadorPorMeta) return terminar(ganadorPorMeta);
        const siguiente = otroEquipo(equipo);
        if (s.mazo.length === 0) {
          if (s.ronda === 3) {
            const { estrella, hoguera } = s.puntos;
            return terminar(estrella === hoguera ? 'empate' : estrella > hoguera ? 'estrella' : 'hoguera');
          }
          nuevaRonda((s.ronda + 1) as Ronda, siguiente);
          return;
        }
        s.turno = turnoNuevo(s, siguiente);
        s.fase = 'preparado';
        return;
      }
      default:
        return false;
    }
  });
}
