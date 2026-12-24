// Orquestador de la partida: estado, reloj, puestos de los móviles y envío de vistas.
// Sin red ni disco: todo entra por `Dependencias`, así las pruebas usan reloj y azar propios.
import { maxCartas, type Baraja } from '../compartido/baraja-tipos.ts';
import { EQUIPOS, PAUSA_POR_DESCONEXION_MS, PROTOCOLO, SIN_SENAL_MS, type Equipo } from '../compartido/constantes.ts';
import { ajustarConfig, aplicar, avanzar, instantanea,pausarPorDesconexion, restanteTurno, type Resultado } from '../compartido/maquina.ts';
import { leerMensajeCliente, type MensajeCliente, type MensajeServidor } from '../compartido/mensajes.ts';
import type { Estado, Evento } from '../compartido/tipos.ts';
import { vistaMovil, vistaTele, type ConexionTele } from '../compartido/vistas.ts';

export interface Enlace {
  enviar: (mensaje: MensajeServidor) => void;
  cerrar: () => void;
}

export interface Dependencias {
  estado: Estado;
  baraja: Baraja;
  compilacion: string;
  ahora: () => number;
  azar: () => number;
  /** Devuelve la función que cancela. */
  programar: (fn: () => void, ms: number) => () => void;
  guardar: (estado: Estado) => void;
  conexion: () => ConexionTele;
  cambiarIp: () => void;
  /** Solo en línea: cifra la partida para que la tele (o sin tablero, los móviles) guarde una copia. */
  sellar?: (estado: Estado) => string;
}

interface Ficha {
  rol: 'tele' | 'movil';
  equipo?: Equipo;
  clienteId: string;
  ultimaSenal: number;
}

export interface Partida {
  estado: () => Estado;
  recibir: (enlace: Enlace, crudo: string) => void;
  desconectar: (enlace: Enlace) => void;
  /** Cierra los enlaces que llevan SIN_SENAL_MS sin decir nada. */
  revisarSenal: () => void;
  /** Reenvía las vistas (cambió la conexión de la tele, por ejemplo). */
  difundir: (eventos?: Evento[]) => void;
  /** Cambia la partida entera: una copia más nueva que la recién restaurada. */
  sustituir: (estado: Estado) => void;
  parar: () => void;
}

export function crearPartida(dep: Dependencias): Partida {
  const max = maxCartas(dep.baraja);
  let estado = ajustarConfig(dep.estado, max);
  const fichas = new Map<Enlace, Ficha>();
  const puestos: Record<Equipo, Enlace | null> = { estrella: null, hoguera: null };
  const sinMovilDesde: Record<Equipo, number> = { estrella: dep.ahora(), hoguera: dep.ahora() };
  let cancelar: (() => void) | null = null;
  let parada = false;

  const conectados = () => ({ estrella: puestos.estrella !== null, hoguera: puestos.hoguera !== null });
  const relojEnMarcha = () => estado.fase === 'cuenta' || estado.fase === 'turno';

  function guardar() {
    const foto = instantanea(estado, dep.ahora());
    try {
      dep.guardar(foto);
    } catch (e) {
      console.error(`No se ha podido guardar la partida: ${(e as Error).message}`);
    }
    enviarCopia([...fichas].filter(([e, f]) => recibeCopia(e, f)).map(([enlace]) => enlace), foto);
  }

  /** La tele siempre; los móviles solo sin tablero, y solo quien tiene el puesto. */
  const recibeCopia = (enlace: Enlace, f: Ficha) =>
    f.rol === 'tele' || (estado.sinTablero && puestos[f.equipo!] === enlace);

  function enviarCopia(destinos: Enlace[], foto: Estado) {
    if (!dep.sellar || !destinos.length) return;
    const datos = dep.sellar(foto);
    for (const enlace of destinos) enviar(enlace, { t: 'copia', datos });
  }

  function enviar(enlace: Enlace, mensaje: MensajeServidor) {
    try { enlace.enviar(mensaje); } catch { /* el cierre ya llegará */ }
  }

  function enviarVista(enlace: Enlace, ficha: Ficha, eventos: Evento[]) {
    const env = { ahora: dep.ahora(), conectados: conectados(), maxCartas: max };
    if (ficha.rol === 'tele') enviar(enlace, { t: 'vista', vista: vistaTele(estado, env, dep.conexion()), eventos });
    else if (puestos[ficha.equipo!] === enlace)
      enviar(enlace, { t: 'vista', vista: vistaMovil(estado, ficha.equipo!, env, estado.sinTablero ? dep.conexion().enlaces : undefined), eventos });
  }

  function difundir(eventos: Evento[] = []) {
    for (const [enlace, ficha] of fichas) enviarVista(enlace, ficha, eventos);
  }

  function reprogramar() {
    cancelar?.();
    cancelar = null;
    if (parada) return;
    const ahora = dep.ahora();
    const citas: number[] = [];
    if (estado.finEn !== null) citas.push(estado.finEn);
    if (relojEnMarcha() && estado.turno) {
      citas.push(ahora + 1000); // guardar una vez por segundo
      const e = estado.turno.equipo;
      if (!puestos[e]) citas.push(sinMovilDesde[e] + PAUSA_POR_DESCONEXION_MS);
    }
    if (citas.length) cancelar = dep.programar(tic, Math.max(0, Math.min(...citas) - ahora));
  }

  /** Adopta el resultado de la máquina; devuelve true si cambió algo. */
  function adoptar(r: Resultado): boolean {
    if (r.estado === estado) return false;
    estado = r.estado;
    guardar();
    difundir(r.eventos);
    return true;
  }

  function tic() {
    let cambio = adoptar(avanzar(estado, { ahora: dep.ahora(), azar: dep.azar }));
    if (relojEnMarcha() && estado.turno) {
      const e = estado.turno.equipo;
      if (!puestos[e] && dep.ahora() - sinMovilDesde[e] >= PAUSA_POR_DESCONEXION_MS)
        cambio = adoptar(pausarPorDesconexion(estado, restanteTurno(estado, sinMovilDesde[e]))) || cambio;
    }
    if (!cambio && relojEnMarcha()) guardar();
    reprogramar();
  }

  function soltarPuesto(enlace: Enlace, desde: number): boolean {
    for (const e of EQUIPOS) {
      if (puestos[e] !== enlace) continue;
      puestos[e] = null;
      sinMovilDesde[e] = desde;
      return true;
    }
    return false;
  }

  function hola(enlace: Enlace, m: Extract<MensajeCliente, { t: 'hola' }>) {
    const anterior = conectados();
    const equipo = m.rol === 'movil' ? m.equipo : undefined;
    if (equipo === undefined || puestos[equipo] !== enlace) soltarPuesto(enlace, dep.ahora());
    const ficha: Ficha = { rol: m.rol, equipo, clienteId: m.clienteId, ultimaSenal: dep.ahora() };
    fichas.set(enlace, ficha);
    enviar(enlace, { t: 'hola', protocolo: PROTOCOLO, compilacion: dep.compilacion });

    if (equipo) {
      const actual = puestos[equipo];
      const otro = actual && actual !== enlace ? actual : null;
      if (otro && m.fueRelevado && !m.reclamar && fichas.get(otro)?.clienteId !== m.clienteId) {
        enviar(enlace, { t: 'relevado' });
        if (anterior.estrella !== conectados().estrella || anterior.hoguera !== conectados().hoguera) difundir();
        reprogramar();
        return;
      }
      puestos[equipo] = enlace;
      if (otro) enviar(otro, { t: 'relevado' });
    }

    const nuevos = conectados();
    if (anterior.estrella !== nuevos.estrella || anterior.hoguera !== nuevos.hoguera) difundir();
    else enviarVista(enlace, ficha, []);
    if (recibeCopia(enlace, ficha)) enviarCopia([enlace], instantanea(estado, dep.ahora()));
    reprogramar();
  }

  function desconectar(enlace: Enlace, desde = dep.ahora()) {
    if (parada || !fichas.delete(enlace)) return;
    if (soltarPuesto(enlace, desde)) {
      difundir();
      reprogramar();
    }
  }

  function recibir(enlace: Enlace, crudo: string) {
    const m = leerMensajeCliente(crudo);
    if (!m || parada) return;
    const ficha = fichas.get(enlace);
    if (ficha) ficha.ultimaSenal = dep.ahora();
    if (m.t === 'ping') return enviar(enlace, { t: 'pong' });
    if (m.t === 'hola') return hola(enlace, m);
    if (!ficha) return;
    if (m.t === 'tele.ip') {
      if (ficha.rol === 'tele') dep.cambiarIp();
      return;
    }
    const equipo = ficha.equipo;
    if (m.t !== 'accion' || !equipo || puestos[equipo] !== enlace) return;
    const r = aplicar(estado, m.accion, equipo, {
      ahora: dep.ahora(), azar: dep.azar, conectados: conectados(), baraja: dep.baraja,
    });
    adoptar(r);
    if (r.error) enviar(enlace, { t: 'error', mensaje: r.error });
    reprogramar();
  }

  reprogramar();

  return {
    estado: () => estado,
    recibir,
    desconectar: (enlace) => desconectar(enlace),
    revisarSenal() {
      for (const [enlace, ficha] of [...fichas]) {
        if (dep.ahora() - ficha.ultimaSenal <= SIN_SENAL_MS) continue;
        // El móvil dejó de estar cuando dijo algo por última vez.
        desconectar(enlace, ficha.ultimaSenal);
        enlace.cerrar();
      }
    },
    difundir,
    sustituir(nuevo) {
      if (parada) return;
      estado = ajustarConfig(nuevo, max);
      guardar();
      difundir();
      reprogramar();
    },
    parar() {
      if (parada) return;
      parada = true;
      cancelar?.();
      cancelar = null;
      guardar();
    },
  };
}
