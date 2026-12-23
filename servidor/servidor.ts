// Monta HTTP, WebSocket, persistencia y QR alrededor de la partida.
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import QRCode from 'qrcode';
import { WebSocketServer, WebSocket } from 'ws';
import type { Baraja } from '../compartido/baraja-tipos.ts';
import { estadoInicial, restaurar } from '../compartido/maquina.ts';
import type { Estado } from '../compartido/tipos.ts';
import type { ConexionTele } from '../compartido/vistas.ts';
import { atender } from './http.ts';
import { crearPartida, type Enlace, type Partida } from './partida.ts';
import { cargar, descartar, guardar } from './persistencia.ts';
import { ipsLocales } from './red.ts';

export interface Opciones {
  /** Carpeta que contiene dist/ y assets/web/. */
  raiz: string;
  dirEstado: string;
  puerto: number;
  baraja: Baraja;
  compilacion: string;
  ip?: string;
  url?: string;
  nueva?: boolean;
  listarIps?: () => string[];
}

export interface Servidor {
  puerto: number;
  conexion: () => ConexionTele;
  partida: Partida;
  recuperada: Estado | null;
  avisos: string[];
  cerrar: () => Promise<void>;
}

/** Reloj en ms que no salta aunque se cambie la hora del portátil. */
const ahora = () => Math.round(performance.timeOrigin + performance.now());

export async function arrancarServidor(op: Opciones): Promise<Servidor> {
  const listarIps = op.listarIps ?? (() => ipsLocales());
  const http = createServer((req, res) => {
    try { atender(op.raiz, req, res); } catch { res.destroy(); }
  });
  // Primero el puerto: si está ocupado, no se toca la partida guardada.
  await new Promise<void>((bien, mal) => {
    http.once('error', mal);
    http.listen(op.puerto, '0.0.0.0', () => { http.off('error', mal); bien(); });
  });
  const puerto = (http.address() as AddressInfo).port;

  const candidatas = () => {
    const ips = listarIps();
    if (op.ip && !ips.includes(op.ip)) ips.unshift(op.ip);
    return ips;
  };
  async function crearConexion(ips: string[], ip: string): Promise<ConexionTele> {
    const base = op.url?.replace(/\/+$/, '') ?? `http://${ip}:${puerto}`;
    const enlace = async (equipo: string) => {
      const url = `${base}/m/${equipo}`;
      return { url, qr: await QRCode.toDataURL(url, { margin: 2, width: 600, errorCorrectionLevel: 'M' }) };
    };
    return {
      enlaces: { estrella: await enlace('estrella'), hoguera: await enlace('hoguera') },
      ips, ip, publica: op.url !== undefined,
    };
  }
  let elegida: string | undefined = op.ip;
  const inicial = candidatas();
  let conexion = await crearConexion(inicial, elegida ?? inicial[0] ?? 'localhost');

  const avisos: string[] = [];
  if (op.nueva) descartar(op.dirEstado);
  const leido = cargar(op.dirEstado);
  avisos.push(...leido.avisos);
  let estado = leido.estado ? restaurar(leido.estado) : estadoInicial();
  // El bloqueo de doble toque no debe sobrevivir a un reinicio.
  if (estado.turno) estado = { ...estado, turno: { ...estado.turno, ultimaPulsacion: 0 } };
  const recuperada = leido.estado && (estado.fase !== 'bienvenida') ? estado : null;

  let cola: Promise<void> = Promise.resolve();
  let cerrado = false;
  /** Relee las redes y, si `siguiente`, pasa a la siguiente IP. */
  function actualizarRed(siguiente: boolean) {
    cola = cola.then(async () => {
      const ips = candidatas();
      let ip = elegida && (ips.includes(elegida) || !siguiente) ? elegida : ips[0] ?? 'localhost';
      if (siguiente && ips.length) {
        ip = ips[(ips.indexOf(conexion.ip) + 1) % ips.length]!;
        elegida = ip;
      }
      if (ip === conexion.ip && ips.join() === conexion.ips.join()) return;
      const nueva = await crearConexion(ips, ip);
      if (cerrado) return;
      conexion = nueva;
      partida.difundir();
      console.log(`Red: los QR usan ahora ${conexion.enlaces.estrella.url.replace(/\/m\/estrella$/, '')}`);
    }).catch((e: Error) => console.error(`No se ha podido actualizar la red: ${e.message}`));
  }

  const partida = crearPartida({
    estado,
    baraja: op.baraja,
    compilacion: op.compilacion,
    ahora,
    azar: Math.random,
    programar: (fn, ms) => {
      const t = setTimeout(fn, ms);
      return () => clearTimeout(t);
    },
    guardar: (s) => guardar(op.dirEstado, s),
    conexion: () => conexion,
    cambiarIp: () => actualizarRed(true),
  });
  if (leido.estado) {
    try { guardar(op.dirEstado, estado); } catch (e) { avisos.push(`No se puede guardar la partida: ${(e as Error).message}`); }
  }

  const wss = new WebSocketServer({ noServer: true, maxPayload: 4096 });
  http.on('upgrade', (req, socket, cabeza) => {
    socket.on('error', () => socket.destroy());
    if ((req.url ?? '').split('?')[0] !== '/ws') return void socket.destroy();
    wss.handleUpgrade(req, socket, cabeza, (ws) => {
      const enlace: Enlace = {
        enviar: (m) => { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(m)); },
        cerrar: () => ws.terminate(),
      };
      ws.on('message', (datos) => {
        try { partida.recibir(enlace, String(datos)); }
        catch (e) { console.error(`Mensaje ignorado: ${(e as Error).message}`); }
      });
      ws.on('error', () => ws.terminate());
      ws.on('close', () => partida.desconectar(enlace));
    });
  });

  const senal = setInterval(() => partida.revisarSenal(), 1000);
  const red = setInterval(() => actualizarRed(false), 5000);

  return {
    puerto,
    conexion: () => conexion,
    partida,
    recuperada,
    avisos,
    async cerrar() {
      cerrado = true;
      clearInterval(senal);
      clearInterval(red);
      partida.parar();
      for (const ws of wss.clients) ws.terminate();
      await new Promise<void>((bien) => { http.close(() => bien()); http.closeAllConnections(); });
    },
  };
}
