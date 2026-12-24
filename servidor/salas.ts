// Modo en línea: una partida por sala, cada una con sus móviles, su reloj y su carpeta en disco.
// Sin red: cada socket entra como `Enlace`, así las pruebas usan reloj propio.
import { randomInt } from 'node:crypto';
import { existsSync, readdirSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import QRCode from 'qrcode';
import type { Baraja } from '../compartido/baraja-tipos.ts';
import {
  ALFABETO_SALA, CADUCIDAD_SALA_MS, LARGO_SALA, MAX_MENSAJE, SIN_SENAL_MS, esCodigoSala,
} from '../compartido/constantes.ts';
import { estadoInicial, restaurar } from '../compartido/maquina.ts';
import { leerMensajeCliente, type MensajeServidor, type MotivoSinSala } from '../compartido/mensajes.ts';
import type { Estado } from '../compartido/tipos.ts';
import type { ConexionTele } from '../compartido/vistas.ts';
import { crearPartida, type Dependencias, type Enlace, type Partida } from './partida.ts';
import { cargar, guardar } from './persistencia.ts';
import { crearRespaldo } from './respaldo.ts';

export interface Limites {
  salas: number;
  /** Conexiones a la vez en una sala: dos móviles, teles y algún relevado. */
  porSala: number;
  /** Sockets a la vez desde una misma IP (una casa son 3 o 4; con CGNAT, varias casas). */
  conexionesPorIp: number;
  creacionesPorIp: number;
  ventanaMs: number;
  caducaMs: number;
  /** Códigos inexistentes distintos que puede probar un socket, y una IP por ventana, antes de cortarle. */
  fallosPorSocket: number;
  fallosPorIp: number;
}

export const LIMITES: Limites = {
  salas: 100, porSala: 12, conexionesPorIp: 40, creacionesPorIp: 20, ventanaMs: 60 * 60 * 1000, caducaMs: CADUCIDAD_SALA_MS,
  fallosPorSocket: 10, fallosPorIp: 30,
};

export interface DependenciasSalas {
  dirEstado: string;
  baraja: Baraja;
  compilacion: string;
  /** Clave de la copia cifrada. Sin ella no hay copia. */
  clave?: string;
  /** Dirección pública fija; si no, la que traiga cada visita. */
  url?: string;
  ahora: () => number;
  azar: () => number;
  programar: Dependencias['programar'];
  limites?: Partial<Limites>;
}

export interface Visita {
  ip: string;
  /** `https://host` con el que ha entrado, para los QR. */
  base: string;
}

/** El extremo de un socket. */
export interface Puerta {
  /** Los mensajes se atienden en orden; la promesa acaba cuando este ya está atendido. */
  recibir: (crudo: string) => Promise<void>;
  cerrar: () => void;
  enSala: () => boolean;
}

export interface Salas {
  entrar: (enlace: Enlace, visita: Visita) => Puerta;
  revisarSenal: () => void;
  /** Borra las salas caducadas. */
  limpiar: () => void;
  parar: () => void;
  partida: (codigo: string) => Partida | undefined;
  total: () => number;
}

interface Sala {
  codigo: string;
  partida: Partida;
  dentro: Set<Visitante>;
  vaciaDesde: number;
  /** Si se restauró desde una copia: revisión de la copia y la de la partida al montarla. */
  deCopia?: { copia: number; montada: number };
}

interface Visitante extends Visita {
  enlace: Enlace;
  sala: Sala | null;
  senal: number;
  fuera: boolean;
  fallidos: Set<string>;
}

/** Al recuperar, un turno en marcha queda en pausa y no hereda el bloqueo de doble toque. */
function reanudable(estado: Estado): Estado {
  const s = restaurar(estado);
  return s.turno ? { ...s, turno: { ...s.turno, ultimaPulsacion: 0 } } : s;
}

export function crearSalas(dep: DependenciasSalas): Salas {
  const lim: Limites = { ...LIMITES, ...dep.limites };
  const raiz = join(dep.dirEstado, 'salas');
  const dirDe = (codigo: string) => join(raiz, codigo);
  const respaldo = dep.clave ? crearRespaldo(dep.clave) : null;
  const salas = new Map<string, Sala>();
  /** Todas las que existen, en memoria o solo en disco. */
  const existentes = new Set<string>(existsSync(raiz) ? readdirSync(raiz).filter(esCodigoSala) : []);
  const creadas = new Map<string, number[]>();
  /** Por IP: código inexistente probado y cuándo. Cuentan los distintos; insistir en el mismo no. */
  const fallos = new Map<string, Map<string, number>>();
  const visitantes = new Set<Visitante>();

  function enviar(v: Visitante, m: MensajeServidor) {
    try { v.enlace.enviar(m); } catch { /* el cierre ya llegará */ }
  }
  const sinSala = (v: Visitante, motivo: MotivoSinSala) => enviar(v, { t: 'sinSala', motivo });

  function fallosDe(ip: string): Map<string, number> {
    const lista = fallos.get(ip) ?? new Map<string, number>();
    for (const [codigo, t] of lista) if (dep.ahora() - t >= lim.ventanaMs) lista.delete(codigo);
    return lista;
  }

  /** La sala no existe. A quien va probando códigos se le corta. */
  function noExiste(v: Visitante, codigo: string) {
    const lista = fallosDe(v.ip);
    lista.set(codigo, dep.ahora());
    fallos.set(v.ip, lista);
    v.fallidos.add(codigo);
    if (v.fallidos.size > lim.fallosPorSocket) return v.enlace.cerrar();
    sinSala(v, 'desconocida');
  }
  /** Con demasiados fallos, esa IP ya no puede ni preguntar: un acierto tampoco le serviría. */
  const vetada = (v: Visitante) => fallosDe(v.ip).size >= lim.fallosPorIp;

  async function conexionDe(base: string, codigo: string, sinTablero: boolean): Promise<ConexionTele> {
    const publica = (dep.url ?? base).replace(/\/+$/, '');
    // La marca deja saber al móvil que no hay tele incluso cuando la sala ya no existe.
    const marca = sinTablero ? '?sinTablero' : '';
    const enlace = async (equipo: string) => {
      const url = `${publica}/s/${codigo}/m/${equipo}${marca}`;
      return { url, qr: await QRCode.toDataURL(url, { margin: 2, width: 600, errorCorrectionLevel: 'M' }) };
    };
    return { enlaces: { estrella: await enlace('estrella'), hoguera: await enlace('hoguera') }, ips: [], ip: '', publica: true };
  }

  async function montar(codigo: string, estado: Estado, base: string): Promise<Sala> {
    const conexion = await conexionDe(base, codigo, estado.sinTablero === true);
    const ya = salas.get(codigo);
    if (ya) return ya;
    const partida = crearPartida({
      estado,
      baraja: dep.baraja,
      compilacion: dep.compilacion,
      ahora: dep.ahora,
      azar: dep.azar,
      // Un fallo en el reloj de una sala se queda en esa sala.
      programar: (fn, ms) => dep.programar(() => {
        try { fn(); } catch (e) { console.error(`Sala ${codigo}: fallo del reloj`, e); }
      }, ms),
      guardar: (s) => guardar(dirDe(codigo), s, false),
      conexion: () => conexion,
      cambiarIp: () => {},
      sellar: respaldo ? (s) => respaldo.sellar(codigo, s, dep.ahora()) : undefined,
    });
    const sala: Sala = { codigo, partida, dentro: new Set(), vaciaDesde: dep.ahora() };
    salas.set(codigo, sala);
    existentes.add(codigo);
    try { guardar(dirDe(codigo), partida.estado(), false); }
    catch (e) { console.error(`Sala ${codigo}: no se puede guardar: ${(e as Error).message}`); }
    return sala;
  }

  function borrar(codigo: string) {
    salas.get(codigo)?.partida.parar();
    salas.delete(codigo);
    existentes.delete(codigo);
    try { rmSync(dirDe(codigo), { recursive: true, force: true }); }
    catch (e) { console.error(`Sala ${codigo}: no se puede borrar: ${(e as Error).message}`); }
  }

  /** Antigüedad de una sala que solo está en disco. */
  function caducadaEnDisco(codigo: string): boolean {
    for (const ruta of [join(dirDe(codigo), 'partida.json'), dirDe(codigo)]) {
      try { return dep.ahora() - statSync(ruta).mtimeMs > lim.caducaMs; } catch { /* no está */ }
    }
    return false;
  }

  async function abrir(codigo: string, base: string): Promise<Sala | null> {
    const ya = salas.get(codigo);
    if (ya) return ya;
    if (!existentes.has(codigo)) return null;
    if (caducadaEnDisco(codigo)) {
      borrar(codigo);
      return null;
    }
    const { estado, avisos } = cargar(dirDe(codigo));
    for (const a of avisos) console.warn(`Sala ${codigo}: ${a}`);
    return estado ? montar(codigo, reanudable(estado), base) : null;
  }

  function limpiar() {
    const ahora = dep.ahora();
    for (const s of [...salas.values()])
      if (!s.dentro.size && ahora - s.vaciaDesde > lim.caducaMs) borrar(s.codigo);
    for (const codigo of [...existentes]) if (!salas.has(codigo) && caducadaEnDisco(codigo)) borrar(codigo);
    for (const ip of fallos.keys()) if (!fallosDe(ip).size) fallos.delete(ip);
    for (const [ip, veces] of creadas) if (veces.every((t) => ahora - t >= lim.ventanaMs)) creadas.delete(ip);
  }

  /** Con el cupo lleno, sobra la sala sin empezar que lleve más tiempo vacía (un minuto al menos). */
  function hacerSitio(): boolean {
    if (existentes.size < lim.salas) return true;
    limpiar();
    if (existentes.size < lim.salas) return true;
    const sobra = [...salas.values()]
      .filter((s) => !s.dentro.size && dep.ahora() - s.vaciaDesde > 60_000 && s.partida.estado().fase === 'bienvenida')
      .sort((a, b) => a.vaciaDesde - b.vaciaDesde)[0];
    if (sobra) borrar(sobra.codigo);
    return sobra !== undefined;
  }

  const lleno = (v: Visitante) =>
    enviar(v, { t: 'error', mensaje: 'Ahora mismo hay demasiadas salas abiertas. Probad dentro de un rato.' });

  async function crear(v: Visitante, sinTablero: boolean) {
    const ahora = dep.ahora();
    const veces = (creadas.get(v.ip) ?? []).filter((t) => ahora - t < lim.ventanaMs);
    if (veces.length >= lim.creacionesPorIp)
      return enviar(v, { t: 'error', mensaje: 'Se han creado muchas salas seguidas desde aquí. Probad dentro de un rato.' });
    if (!hacerSitio()) return lleno(v);
    let codigo: string;
    do codigo = Array.from({ length: LARGO_SALA }, () => ALFABETO_SALA[randomInt(ALFABETO_SALA.length)]).join('');
    while (existentes.has(codigo));
    existentes.add(codigo);
    creadas.set(v.ip, [...veces, ahora]);
    await montar(codigo, { ...estadoInicial(), sinTablero }, v.base);
    enviar(v, { t: 'sala', sala: codigo });
  }

  /** El servidor se reinició sin disco: la tele (o un móvil sin tablero) devuelve la copia cifrada. */
  async function recuperar(v: Visitante, codigo: string, copia: string) {
    if (vetada(v)) return v.enlace.cerrar();
    if (!esCodigoSala(codigo)) return noExiste(v, codigo);
    const estado = respaldo?.abrir(codigo, copia, dep.ahora(), lim.caducaMs) ?? null;
    let sala = await abrir(codigo, v.base);
    if (!sala) {
      if (!estado) return noExiste(v, codigo);
      if (!hacerSitio()) return lleno(v);
      const vuelta = reanudable(estado);
      // Si la otra copia se ha adelantado mientras tanto, `montar` devuelve su sala.
      sala = await montar(codigo, vuelta, v.base);
      sala.deCopia ??= { copia: estado.revision, montada: vuelta.revision };
    }
    // Dos móviles a la vez: gana la copia más nueva, mientras nadie haya jugado sobre la otra.
    const previa = sala.deCopia;
    if (estado && previa && estado.revision > previa.copia && sala.partida.estado().revision === previa.montada) {
      const vuelta = reanudable(estado);
      sala.deCopia = { copia: estado.revision, montada: vuelta.revision };
      sala.partida.sustituir(vuelta);
    }
    enviar(v, { t: 'sala', sala: codigo });
  }

  function salir(v: Visitante) {
    const sala = v.sala;
    if (!sala) return;
    v.sala = null;
    sala.dentro.delete(v);
    sala.partida.desconectar(v.enlace);
    if (!sala.dentro.size) sala.vaciaDesde = dep.ahora();
  }

  async function hola(v: Visitante, codigo: string | undefined, crudo: string) {
    if (!codigo) {
      salir(v);
      return sinSala(v, 'falta');
    }
    if (v.sala?.codigo !== codigo && vetada(v)) return v.enlace.cerrar();
    const sala = esCodigoSala(codigo) ? await abrir(codigo, v.base) : null;
    if (v.fuera) return;
    if (!sala) {
      salir(v);
      return noExiste(v, codigo);
    }
    if (v.sala !== sala) {
      salir(v);
      if (sala.dentro.size >= lim.porSala) return sinSala(v, 'llena');
      sala.dentro.add(v);
      v.sala = sala;
    }
    sala.partida.recibir(v.enlace, crudo);
  }

  async function procesar(v: Visitante, crudo: string) {
    const m = leerMensajeCliente(crudo);
    if (!m || v.fuera) return;
    v.senal = dep.ahora();
    if (m.t !== 'sala.restaurar' && crudo.length > MAX_MENSAJE) return v.enlace.cerrar();
    if (m.t === 'hola') return hola(v, m.sala, crudo);
    if (m.t === 'sala.crear') return v.sala ? undefined : crear(v, m.sinTablero === true);
    if (m.t === 'sala.restaurar') return v.sala ? undefined : recuperar(v, m.sala, m.copia);
    if (v.sala) v.sala.partida.recibir(v.enlace, crudo);
    else if (m.t === 'ping') enviar(v, { t: 'pong' });
  }

  return {
    entrar(enlace, visita) {
      const v: Visitante = { ...visita, enlace, sala: null, senal: dep.ahora(), fuera: false, fallidos: new Set() };
      visitantes.add(v);
      let cola: Promise<void> = Promise.resolve();
      return {
        recibir(crudo) {
          cola = cola.then(() => procesar(v, crudo)).catch((e: Error) => console.error(`Mensaje ignorado: ${e.message}`));
          return cola;
        },
        enSala: () => v.sala !== null,
        cerrar() {
          v.fuera = true;
          visitantes.delete(v);
          salir(v);
        },
      };
    },
    revisarSenal() {
      // Primero cada partida, que sabe desde cuándo falta cada móvil.
      for (const s of salas.values()) {
        try { s.partida.revisarSenal(); } catch (e) { console.error(`Sala ${s.codigo}:`, e); }
      }
      for (const v of [...visitantes]) {
        if (dep.ahora() - v.senal <= SIN_SENAL_MS) continue;
        visitantes.delete(v);
        salir(v);
        v.enlace.cerrar();
      }
    },
    limpiar,
    parar() {
      for (const s of salas.values()) s.partida.parar();
    },
    partida: (codigo) => salas.get(codigo)?.partida,
    total: () => existentes.size,
  };
}
