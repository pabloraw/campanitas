// Modo en línea (MODO=online): HTTP y WebSocket alrededor de las salas, detrás del proxy del hosting.
import { createServer, type IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';
import { WebSocketServer, WebSocket } from 'ws';
import type { Baraja } from '../compartido/baraja-tipos.ts';
import { MAX_MENSAJE_COPIA } from '../compartido/constantes.ts';
import { atender } from './http.ts';
import type { Enlace } from './partida.ts';
import { LIMITES, crearSalas, type Limites, type Salas } from './salas.ts';

export interface OpcionesEnLinea {
  raiz: string;
  dirEstado: string;
  puerto: number;
  baraja: Baraja;
  compilacion: string;
  url?: string;
  clave?: string;
  limites?: Partial<Limites>;
}

export interface ServidorEnLinea {
  puerto: number;
  salas: Salas;
  /** Guarda todas las salas; antes de salir. */
  parar: () => void;
  cerrar: () => Promise<void>;
}

/** Reloj en ms que no salta aunque se cambie la hora de la máquina. */
const ahora = () => Math.round(performance.timeOrigin + performance.now());

const primera = (cabecera: string | string[] | undefined) =>
  String((Array.isArray(cabecera) ? cabecera[0] : cabecera) ?? '').split(',')[0]!.trim();

/** IP del visitante según el proxy. Solo sirve para frenar la creación de salas. */
const ipDe = (req: IncomingMessage) =>
  primera(req.headers['cf-connecting-ip']) || primera(req.headers['true-client-ip'])
  || primera(req.headers['x-forwarded-for']) || req.socket.remoteAddress || '?';

export function baseDe(req: IncomingMessage): string {
  const host = primera(req.headers['x-forwarded-host']) || primera(req.headers.host);
  const proto = primera(req.headers['x-forwarded-proto'])
    || (primera(req.headers.origin).startsWith('https:') ? 'https' : 'http');
  return `${proto === 'https' ? 'https' : 'http'}://${/^[\w.\-:[\]]+$/.test(host) ? host : 'localhost'}`;
}

export async function arrancarEnLinea(op: OpcionesEnLinea): Promise<ServidorEnLinea> {
  const http = createServer((req, res) => {
    try {
      if ((req.url ?? '').split('?')[0] === '/salud') {
        res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
        return void res.end('bien');
      }
      atender(op.raiz, req, res, true);
    } catch { res.destroy(); }
  });
  await new Promise<void>((bien, mal) => {
    http.once('error', mal);
    http.listen(op.puerto, '0.0.0.0', () => { http.off('error', mal); bien(); });
  });

  const salas = crearSalas({
    dirEstado: op.dirEstado,
    baraja: op.baraja,
    compilacion: op.compilacion,
    url: op.url,
    clave: op.clave,
    limites: op.limites,
    ahora,
    azar: Math.random,
    programar: (fn, ms) => {
      const t = setTimeout(fn, ms);
      return () => clearTimeout(t);
    },
  });
  const limites = { ...LIMITES, ...op.limites };
  const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_MENSAJE_COPIA });
  http.on('upgrade', (req, socket, cabeza) => {
    socket.on('error', () => socket.destroy());
    if ((req.url ?? '').split('?')[0] !== '/ws' || wss.clients.size >= limites.salas * limites.porSala)
      return void socket.destroy();
    wss.handleUpgrade(req, socket, cabeza, (ws) => {
      const enlace: Enlace = {
        enviar: (m) => { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(m)); },
        cerrar: () => ws.terminate(),
      };
      const puerta = salas.entrar(enlace, { ip: ipDe(req), base: baseDe(req) });
      ws.on('message', (datos) => void puerta.recibir(String(datos)));
      ws.on('error', () => ws.terminate());
      ws.on('close', () => puerta.cerrar());
    });
  });

  const senal = setInterval(() => salas.revisarSenal(), 1000);
  const limpieza = setInterval(() => salas.limpiar(), 60_000);
  salas.limpiar();

  return {
    puerto: (http.address() as AddressInfo).port,
    salas,
    parar: () => salas.parar(),
    async cerrar() {
      clearInterval(senal);
      clearInterval(limpieza);
      salas.parar();
      for (const ws of wss.clients) ws.terminate();
      await new Promise<void>((bien) => { http.close(() => bien()); http.closeAllConnections(); });
    },
  };
}
