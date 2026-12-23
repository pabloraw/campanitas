// Sirve las pantallas compiladas y el arte, y NADA más: ni baraja, ni estado, ni rutas con «..».
import { createReadStream, statSync, type Stats } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extname, join } from 'node:path';

const TIPOS: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.woff2': 'font/woff2', '.woff': 'font/woff', '.webp': 'image/webp',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.webm': 'video/webm',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav',
};
const PAGINAS: Record<string, string> = {
  '/': 'tele', '/tele': 'tele', '/tele/': 'tele',
  '/m/estrella': 'movil', '/m/estrella/': 'movil', '/m/hoguera': 'movil', '/m/hoguera/': 'movil',
};

/** En línea, además: `/s/CÓDIGO` (tele) y `/s/CÓDIGO/m/equipo` (móvil). La sala la comprueba el WebSocket. */
const SALA = /^\/s\/[A-Za-z0-9]{1,12}(\/m\/(?:estrella|hoguera))?\/?$/;

function resolver(raiz: string, ruta: string, enLinea: boolean): { archivo: string; cache: string } | null {
  const sala = enLinea ? SALA.exec(ruta) : null;
  const pagina = sala ? (sala[1] ? 'movil' : 'tele') : Object.hasOwn(PAGINAS, ruta) ? PAGINAS[ruta]! : null;
  if (pagina) return { archivo: join(raiz, 'dist', pagina, 'index.html'), cache: 'no-cache' };
  const app = /^\/_app\/([A-Za-z0-9_-][A-Za-z0-9_.-]*)$/.exec(ruta);
  if (app) return { archivo: join(raiz, 'dist', '_app', app[1]!), cache: 'public, max-age=31536000, immutable' };
  const arte = /^\/arte\/([A-Za-z0-9_-]+\.webp)$/.exec(ruta);
  if (arte) return { archivo: join(raiz, 'assets', 'web', arte[1]!), cache: 'no-cache' };
  return null;
}

export function atender(raiz: string, req: IncomingMessage, res: ServerResponse, enLinea = false): void {
  const fallo = (codigo: number, texto: string) => {
    res.writeHead(codigo, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(texto);
  };
  if (req.method !== 'GET' && req.method !== 'HEAD') return fallo(405, 'Método no permitido.');
  const destino = resolver(raiz, (req.url ?? '').split('?')[0]!, enLinea);
  let info: Stats | null = null;
  try { if (destino) info = statSync(destino.archivo); } catch { /* no existe */ }
  if (!destino || !info?.isFile()) return fallo(404, 'No encontrado.');

  const etag = `"${info.size.toString(16)}-${Math.floor(info.mtimeMs).toString(16)}"`;
  const cabeceras: Record<string, string | number> = {
    'Content-Type': TIPOS[extname(destino.archivo)] ?? 'application/octet-stream',
    'Cache-Control': destino.cache, ETag: etag, 'Accept-Ranges': 'bytes', 'X-Content-Type-Options': 'nosniff',
  };
  if (req.headers['if-none-match'] === etag) {
    res.writeHead(304, cabeceras);
    return void res.end();
  }
  // Safari pide los vídeos por trozos.
  let codigo = 200;
  let [desde, hasta] = [0, info.size - 1];
  const rango = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
  if (rango && (rango[1] || rango[2])) {
    if (rango[1]) {
      desde = Number(rango[1]);
      if (rango[2]) hasta = Math.min(hasta, Number(rango[2]));
    } else desde = Math.max(0, info.size - Number(rango[2]));
    if (desde > hasta) {
      res.writeHead(416, { 'Content-Range': `bytes */${info.size}` });
      return void res.end();
    }
    codigo = 206;
    cabeceras['Content-Range'] = `bytes ${desde}-${hasta}/${info.size}`;
  }
  cabeceras['Content-Length'] = info.size === 0 ? 0 : hasta - desde + 1;
  res.writeHead(codigo, cabeceras);
  if (req.method === 'HEAD' || info.size === 0) return void res.end();
  createReadStream(destino.archivo, { start: desde, end: hasta }).on('error', () => res.destroy()).pipe(res);
}
