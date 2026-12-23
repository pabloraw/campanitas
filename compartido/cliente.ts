// Conexión de tele y móviles: reconexión, latidos, relevo, recarga y eventos sin repetir.
import { LATIDO_MS, PROTOCOLO, SIN_SENAL_MS, type Equipo } from './constantes.ts';
import type { MensajeCliente, MensajeServidor } from './mensajes.ts';
import type { Accion, Evento } from './tipos.ts';
import type { Vista, VistaBase } from './vistas.ts';

export type EstadoConexion = 'conectando' | 'conectado' | 'relevado';

export interface OpcionesCliente<V extends Vista> {
  rol: 'tele' | 'movil';
  equipo?: Equipo;
  alVista: (vista: V, eventos: Evento[], recibidaEn: number) => void;
  alConexion: (estado: EstadoConexion) => void;
  alError?: (mensaje: string) => void;
}

export interface Cliente {
  enviar: (accion: Accion) => void;
  /** Botón «Usar este móvil». */
  usarEsteMovil: () => void;
  /** Tele, tecla I. */
  cambiarIp: () => void;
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

  const mandar = (m: MensajeCliente) => { if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(m)); };
  const hola = (reclamar = false): MensajeCliente => ({
    t: 'hola', protocolo: PROTOCOLO, rol: op.rol, equipo: op.equipo, clienteId: idDeCliente(),
    fueRelevado: sessionStorage.getItem('relevado') === '1', reclamar,
  });

  const abrir = () => {
    clearTimeout(reintento);
    if (ws) { ws.onclose = null; ws.onmessage = null; ws.close(); }
    op.alConexion('conectando');
    ultimaSenal = Date.now();
    ultimoEvento = null;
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
        sessionStorage.removeItem('relevado');
        const desde: number = ultimoEvento ?? m.vista.ultimoEvento;
        const nuevos = m.eventos.filter((e) => e.id > desde);
        ultimoEvento = Math.max(desde, m.vista.ultimoEvento);
        op.alConexion('conectado');
        op.alVista(m.vista as V, nuevos, performance.now());
      } else if (m.t === 'relevado') {
        sessionStorage.setItem('relevado', '1');
        op.alConexion('relevado');
      } else if (m.t === 'error') {
        op.alError?.(m.mensaje);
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
    usarEsteMovil: () => { sessionStorage.removeItem('relevado'); mandar(hola(true)); },
    cambiarIp: () => mandar({ t: 'tele.ip' }),
  };
}
