// Conexión de tele y móviles: reconexión, latidos, relevo, recarga y eventos sin repetir.
import { CADUCIDAD_SALA_MS, LATIDO_MS, PROTOCOLO, SIN_SENAL_MS, type Equipo } from './constantes.ts';
import type { MensajeCliente, MensajeServidor, MotivoSinSala } from './mensajes.ts';
import type { Accion, Evento } from './tipos.ts';
import type { Vista, VistaBase } from './vistas.ts';

export type EstadoConexion = 'conectando' | 'conectado' | 'relevado';

export interface OpcionesCliente<V extends Vista> {
  rol: 'tele' | 'movil';
  equipo?: Equipo;
  alVista: (vista: V, eventos: Evento[], recibidaEn: number) => void;
  alConexion: (estado: EstadoConexion) => void;
  alError?: (mensaje: string) => void;
  /** Solo en línea: esta dirección no lleva a ninguna sala (de momento). Se sigue con la siguiente vista. */
  alSala?: (motivo: MotivoSinSala) => void;
}

export interface Cliente {
  enviar: (accion: Accion) => void;
  /** Botón «Usar este móvil». */
  usarEsteMovil: () => void;
  /** Tele, tecla I. */
  cambiarIp: () => void;
  /**
   * Portada, en línea: crea una sala y pasa la dirección a `/s/CÓDIGO`. Con `sinTablero`, este móvil
   * carga `/s/CÓDIGO/m/estrella` y juega.
   */
  crearSala: (opciones?: { sinTablero?: boolean }) => void;
  /** En línea: volver a pedir la sala de la dirección. */
  reintentar: () => void;
}

/** Código de sala de la dirección `/s/CÓDIGO`; en casa no hay. */
export const salaDeRuta = (ruta: string = location.pathname): string | null => /^\/s\/([^/]+)/.exec(ruta)?.[1] ?? null;

/** La dirección es de una partida sin tablero. Sirve aunque aún no haya vista (sala caducada, sin red). */
export const rutaSinTablero = (busqueda: string = location.search): boolean =>
  new URLSearchParams(busqueda).has('sinTablero');

/** Copia cifrada de la partida que guarda la tele (sin tablero, los móviles). El navegador no puede leerla. */
const COPIA = 'campanitas.copia.';
function guardarCopia(sala: string, datos: string) {
  try {
    // De paso se tiran las de salas que ya habrán caducado.
    for (const k of Object.keys(localStorage)) {
      if (!k.startsWith(COPIA) || k === COPIA + sala) continue;
      if (Date.now() - JSON.parse(localStorage.getItem(k)!).en > CADUCIDAD_SALA_MS) localStorage.removeItem(k);
    }
    localStorage.setItem(COPIA + sala, JSON.stringify({ en: Date.now(), datos }));
  } catch { /* sin sitio o en privado: no hay copia */ }
}
function leerCopia(sala: string): string | null {
  try { return JSON.parse(localStorage.getItem(COPIA + sala) ?? 'null')?.datos ?? null; } catch { return null; }
}

/** Ms que quedan ahora, a partir de una vista recibida en `recibidaEn` (performance.now()). */
export function restanteAhora(reloj: VistaBase['reloj'], recibidaEn: number): number {
  if (!reloj) return 0;
  return reloj.corriendo ? Math.max(0, reloj.restanteMs - (performance.now() - recibidaEn)) : reloj.restanteMs;
}

function idDeCliente(): string {
  let id = sessionStorage.getItem('clienteId');
  if (!id) {
    // crypto.randomUUID no existe en HTTP sin certificado
    id = Math.random().toString(36).slice(2) + Date.now().toString(36);
    sessionStorage.setItem('clienteId', id);
  }
  return id;
}

export function conectar<V extends Vista>(op: OpcionesCliente<V>): Cliente {
  let ws: WebSocket | null = null;
  let ultimaSenal = 0;
  let reintento: ReturnType<typeof setTimeout> | undefined;
  let compilacion: string | null = null;
  let ultimoEvento: number | null = null;
  let restaurando = false;
  /** Copia mandada y aún sin respuesta. */
  let esperandoSala = false;
  /** Se ha pedido una sala sin tablero: al llegar, este móvil pasa a jugar. */
  let creandoSinTablero = false;
  let otraVez: ReturnType<typeof setTimeout> | undefined;

  const mandar = (m: MensajeCliente) => { if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(m)); };
  /** El relevo es de una sala: en otra, el mismo móvil empieza limpio. */
  const relevado = () => (salaDeRuta() ? `relevado.${salaDeRuta()}` : 'relevado');
  const hola = (reclamar = false): MensajeCliente => ({
    t: 'hola', protocolo: PROTOCOLO, rol: op.rol, equipo: op.equipo, clienteId: idDeCliente(),
    fueRelevado: sessionStorage.getItem(relevado()) === '1', reclamar, sala: salaDeRuta() ?? undefined,
  });

  /** El servidor no tiene la sala: quien guarde copia se la devuelve; si no puede ser, se avisa. */
  const sinSala = (motivo: MotivoSinSala) => {
    const sala = salaDeRuta();
    esperandoSala = false;
    // Un móvil relevado no restaura: su copia se quedó vieja.
    const puede = op.rol === 'tele' || sessionStorage.getItem(relevado()) !== '1';
    const copia = puede && motivo === 'desconocida' && sala && !restaurando ? leerCopia(sala) : null;
    if (copia) {
      restaurando = true;
      esperandoSala = true;
      return mandar({ t: 'sala.restaurar', sala: sala!, copia });
    }
    op.alSala?.(motivo);
    clearTimeout(otraVez);
    // El móvil insiste: la sala puede volver en cuanto se reconecte la tele.
    if (motivo === 'llena' || (motivo === 'desconocida' && op.rol === 'movil'))
      otraVez = setTimeout(() => mandar(hola()), 3000);
  };

  const abrir = () => {
    clearTimeout(reintento);
    if (ws) { ws.onclose = null; ws.onmessage = null; ws.close(); }
    op.alConexion('conectando');
    ultimaSenal = Date.now();
    ultimoEvento = null;
    restaurando = false;
    esperandoSala = false;
    creandoSinTablero = false;
    clearTimeout(otraVez);
    const s = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
    ws = s;
    s.onopen = () => mandar(hola());
    s.onclose = () => { op.alConexion('conectando'); reintento = setTimeout(abrir, 1000); };
    s.onmessage = (ev) => {
      ultimaSenal = Date.now();
      const m = JSON.parse(ev.data) as MensajeServidor;
      if (m.t === 'hola') {
        if (m.protocolo !== PROTOCOLO || (compilacion !== null && compilacion !== m.compilacion)) location.reload();
        compilacion = m.compilacion;
      } else if (m.t === 'vista') {
        clearTimeout(otraVez);
        sessionStorage.removeItem(relevado());
        const desde: number = ultimoEvento ?? m.vista.ultimoEvento;
        const nuevos = m.eventos.filter((e) => e.id > desde);
        ultimoEvento = Math.max(desde, m.vista.ultimoEvento);
        op.alConexion('conectado');
        op.alVista(m.vista as V, nuevos, performance.now());
      } else if (m.t === 'relevado') {
        sessionStorage.setItem(relevado(), '1');
        op.alConexion('relevado');
      } else if (m.t === 'error') {
        creandoSinTablero = false;
        op.alError?.(m.mensaje);
        // Sin sitio para restaurar (servidor lleno): el móvil vuelve a probar, con su copia.
        if (esperandoSala && op.rol === 'movil') {
          esperandoSala = restaurando = false;
          clearTimeout(otraVez);
          otraVez = setTimeout(() => mandar(hola()), 3000);
        }
      } else if (m.t === 'sala') {
        esperandoSala = false;
        // La portada es la página de la tele: para jugar hay que cargar la del móvil. Sin dejarla en el
        // historial: «atrás» en plena partida volvería a ella y se crearía otra sala.
        if (creandoSinTablero) return location.replace(`/s/${m.sala}/m/estrella?sinTablero`);
        // El móvil ya está en su dirección; la tele pone el código en la suya.
        if (op.rol === 'tele') history.replaceState(null, '', `/s/${m.sala}`);
        mandar(hola());
      } else if (m.t === 'sinSala') {
        sinSala(m.motivo);
      } else if (m.t === 'copia') {
        const sala = salaDeRuta();
        if (sala) guardarCopia(sala, m.datos);
      }
    };
  };

  setInterval(() => {
    if (ws?.readyState === WebSocket.CLOSED) return;
    if (Date.now() - ultimaSenal > SIN_SENAL_MS) abrir();
    else mandar({ t: 'ping' });
  }, LATIDO_MS);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && (ws?.readyState !== WebSocket.OPEN || Date.now() - ultimaSenal > LATIDO_MS * 2)) abrir();
  });
  abrir();

  return {
    enviar: (accion) => mandar({ t: 'accion', accion }),
    usarEsteMovil: () => { sessionStorage.removeItem(relevado()); mandar(hola(true)); },
    cambiarIp: () => mandar({ t: 'tele.ip' }),
    crearSala: ({ sinTablero = false } = {}) => {
      clearTimeout(otraVez);
      creandoSinTablero = sinTablero;
      mandar(sinTablero ? { t: 'sala.crear', sinTablero } : { t: 'sala.crear' });
    },
    reintentar: () => mandar(hola()),
  };
}
