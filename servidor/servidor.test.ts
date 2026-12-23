// Servidor de verdad en un puerto libre: HTTP, WebSocket, disco y red.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { WebSocket } from 'ws';
import type { MensajeServidor } from '../compartido/mensajes.ts';
import { estadoInicial } from '../compartido/maquina.ts';
import { cargar } from './persistencia.ts';
import { baraja } from './pruebas.ts';
import { ipsLocales } from './red.ts';
import { arrancarServidor, type Opciones, type Servidor } from './servidor.ts';

function carpeta() {
  const raiz = mkdtempSync(join(tmpdir(), 'campanitas-'));
  for (const [ruta, texto] of [
    ['dist/tele/index.html', 'TELE'], ['dist/movil/index.html', 'MOVIL'], ['dist/_app/a.js', '0123456789'],
    ['assets/web/x.webp', 'ARTE'], ['baraja.json', 'SECRETO'], ['dist/.huella', 'SECRETO'],
  ] as const) {
    mkdirSync(join(raiz, ruta, '..'), { recursive: true });
    writeFileSync(join(raiz, ruta), texto);
  }
  return raiz;
}

const arrancar = (raiz: string, extra: Partial<Opciones> = {}) => arrancarServidor({
  raiz, dirEstado: join(raiz, 'estado'), puerto: 0, baraja, compilacion: 'p',
  listarIps: () => ['192.168.1.5', '10.0.0.2'], ...extra,
});

function pedir(s: Servidor, ruta: string, headers: Record<string, string> = {}) {
  return new Promise<{ codigo: number; cuerpo: string; etag: string }>((bien, mal) => {
    request({ host: '127.0.0.1', port: s.puerto, path: ruta, headers }, (res) => {
      let cuerpo = '';
      res.on('data', (d) => (cuerpo += d));
      res.on('end', () => bien({ codigo: res.statusCode!, cuerpo, etag: String(res.headers.etag) }));
    }).on('error', mal).end();
  });
}

async function cliente(s: Servidor, saludo: object) {
  const ws = new WebSocket(`ws://127.0.0.1:${s.puerto}/ws`);
  const cola: MensajeServidor[] = [];
  let avisar = () => {};
  ws.on('message', (d) => { cola.push(JSON.parse(String(d))); avisar(); });
  ws.on('error', () => {});
  await new Promise((r) => ws.once('open', r));
  ws.send(JSON.stringify({ t: 'hola', protocolo: 1, ...saludo }));
  const esperar = async (cumple: (m: MensajeServidor) => boolean): Promise<any> => {
    for (;;) {
      const i = cola.findIndex(cumple);
      if (i >= 0) return cola.splice(0, i + 1).at(-1);
      await new Promise<void>((r) => (avisar = r));
    }
  };
  return { ws, esperar, enviar: (m: unknown) => ws.send(typeof m === 'string' ? m : JSON.stringify(m)) };
}

test('HTTP sirve las pantallas y el arte, y nada más', async (t) => {
  const raiz = carpeta();
  const s = await arrancar(raiz);
  t.after(async () => { await s.cerrar(); rmSync(raiz, { recursive: true }); });
  for (const [ruta, texto] of [['/', 'TELE'], ['/tele', 'TELE'], ['/m/estrella', 'MOVIL'], ['/m/hoguera?x=1', 'MOVIL'], ['/_app/a.js', '0123456789'], ['/arte/x.webp', 'ARTE']] as const)
    assert.equal((await pedir(s, ruta)).cuerpo, texto, ruta);
  for (const ruta of [
    '/baraja.json', '/estado/partida.json', '/dist/.huella', '/_app/../.huella', '/_app/..', '/_app/.huella', '/_app/%2e%2e%2f.huella',
    '/arte/../../baraja.json', '/arte/..%2f..%2fbaraja.json', '/_app//etc/passwd', '/m/otra', '/servidor/main.ts', '//baraja.json', '/constructor',
  ]) {
    const r = await pedir(s, ruta);
    assert.equal(r.codigo, 404, ruta);
    assert.ok(!r.cuerpo.includes('SECRETO'));
  }
  const { etag } = await pedir(s, '/arte/x.webp');
  assert.equal((await pedir(s, '/arte/x.webp', { 'if-none-match': etag })).codigo, 304);
  const trozo = await pedir(s, '/_app/a.js', { range: 'bytes=2-4' });
  assert.deepEqual([trozo.codigo, trozo.cuerpo], [206, '234']);
  assert.equal((await pedir(s, '/_app/a.js', { range: 'bytes=50-' })).codigo, 416);
});

test('WebSocket, QR, cambio de IP, basura y recuperación tras reiniciar', async (t) => {
  const raiz = carpeta();
  let s = await arrancar(raiz);
  t.after(async () => { await s.cerrar(); rmSync(raiz, { recursive: true }); });
  assert.equal(s.recuperada, null);
  const tele = await cliente(s, { rol: 'tele', clienteId: 't' });
  const v = await tele.esperar((m) => m.t === 'vista');
  assert.match(v.vista.conexion.enlaces.estrella.qr, /^data:image\/png/);
  assert.equal(v.vista.conexion.enlaces.estrella.url, `http://192.168.1.5:${s.puerto}/m/estrella`);
  tele.enviar({ t: 'tele.ip' });
  await tele.esperar((m) => m.t === 'vista' && m.vista.tipo === 'tele' && m.vista.conexion.ip === '10.0.0.2');

  const a = await cliente(s, { rol: 'movil', equipo: 'estrella', clienteId: 'a' });
  const b = await cliente(s, { rol: 'movil', equipo: 'hoguera', clienteId: 'b' });
  await a.esperar((m) => m.t === 'vista' && m.vista.conectados.hoguera);
  a.enviar('}{');
  a.enviar({ t: 'accion', accion: { tipo: 'jugador.anadir', nombre: 5 } });
  a.enviar({ t: 'accion', accion: { tipo: 'apuntar.reclamar' } });
  a.enviar({ t: 'accion', accion: { tipo: 'jugador.anadir', nombre: 'Abuela' } });
  await a.esperar((m) => m.t === 'vista' && m.vista.tipo === 'movil' && m.vista.pantalla === 'apuntar' && m.vista.jugadores.length === 1);
  b.enviar('x'.repeat(10_000)); // demasiado grande: se corta ese socket y nada más
  await new Promise((r) => b.ws.once('close', r));
  a.enviar({ t: 'ping' });
  await a.esperar((m) => m.t === 'pong');

  await s.cerrar();
  s = await arrancar(raiz);
  assert.equal(s.recuperada?.jugadores[0]?.nombre, 'Abuela');
  await s.cerrar();
  s = await arrancar(raiz, { url: 'https://ejemplo.test/' });
  assert.equal(s.conexion().enlaces.hoguera.url, 'https://ejemplo.test/m/hoguera');
  await s.cerrar();
  s = await arrancar(raiz, { nueva: true, ip: '172.16.0.9' });
  assert.equal(s.recuperada, null);
  assert.equal(s.conexion().ip, '172.16.0.9');
  assert.ok(readdirSync(join(raiz, 'estado')).includes('partida.descartada.json'));
});

test('puerto ocupado: falla sin tocar la partida guardada', async (t) => {
  const raiz = carpeta();
  const s = await arrancar(raiz);
  t.after(async () => { await s.cerrar(); rmSync(raiz, { recursive: true }); });
  mkdirSync(join(raiz, 'estado'), { recursive: true });
  writeFileSync(join(raiz, 'estado/partida.json'), 'intacta');
  await assert.rejects(arrancar(raiz, { puerto: s.puerto, nueva: true }), { code: 'EADDRINUSE' });
  assert.equal(readFileSync(join(raiz, 'estado/partida.json'), 'utf8'), 'intacta');
});

test('archivo corrupto: se aparta y se usa la copia anterior o se empieza de cero', async (t) => {
  const raiz = carpeta();
  t.after(() => rmSync(raiz, { recursive: true }));
  const dir = join(raiz, 'estado');
  let s = await arrancar(raiz);
  const a = await cliente(s, { rol: 'movil', equipo: 'estrella', clienteId: 'a' });
  const b = await cliente(s, { rol: 'movil', equipo: 'hoguera', clienteId: 'b' });
  await b.esperar((m) => m.t === 'vista');
  await a.esperar((m) => m.t === 'vista' && m.vista.conectados.hoguera);
  for (const accion of [{ tipo: 'apuntar.reclamar' }, { tipo: 'jugador.anadir', nombre: 'Uno' }, { tipo: 'jugador.anadir', nombre: 'Dos' }])
    a.enviar({ t: 'accion', accion });
  await a.esperar((m) => m.t === 'vista' && m.vista.tipo === 'movil' && m.vista.pantalla === 'apuntar' && m.vista.jugadores.length === 2);
  await s.cerrar();
  writeFileSync(join(dir, 'partida.json'), '{"version":1,"fase":"turno"');
  s = await arrancar(raiz);
  assert.ok(s.recuperada && s.recuperada.jugadores.length >= 1);
  assert.equal(s.avisos.length, 2);
  await s.cerrar();
  for (const malo of ['{"version":1,"fase":"turno"}', 'null']) {
    writeFileSync(join(dir, 'partida.json'), malo);
    writeFileSync(join(dir, 'partida.anterior.json'), '');
    assert.equal(cargar(dir).estado, null);
  }
});

test('una partida guardada con el formato anterior arranca y enseña el ajuste', async (t) => {
  const raiz = carpeta();
  t.after(() => rmSync(raiz, { recursive: true }));
  mkdirSync(join(raiz, 'estado'));
  const jugadores = Array.from({ length: 12 }, (_, i) => ({ id: i + 1, nombre: `P${i}` }));
  writeFileSync(join(raiz, 'estado/partida.json'), JSON.stringify({
    ...estadoInicial(), fase: 'apuntando', anfitrion: 'estrella', config: { cartas: 40, segundos: 40 }, jugadores, siguienteJugador: 13,
  }));
  const s = await arrancar(raiz);
  t.after(() => s.cerrar());
  const a = await cliente(s, { rol: 'movil', equipo: 'estrella', clienteId: 'a' });
  const m = await a.esperar((x) => x.t === 'vista');
  assert.deepEqual(m.vista.config, { cartas: 24, cartasManual: false, segundos: 40 });
  assert.equal(m.vista.ajuste.meta, 37);
  assert.deepEqual(s.avisos, []);
});

test('IPs: fuera Docker, VPN y puentes; primero la wifi', () => {
  const d = (address: string, internal = false) => [{ address, internal, family: 'IPv4' }] as any;
  assert.deepEqual(ipsLocales({
    lo: d('127.0.0.1', true), docker0: d('172.17.0.1'), 'br-1a2b': d('172.20.0.1'), tailscale0: d('100.66.0.1'),
    wg0: d('10.8.0.1'), veth12: d('172.18.0.2'), eno1: d('192.168.18.145'), wlp3s0: d('192.168.18.202'), usb0: d('169.254.1.1'),
  }), ['192.168.18.202', '192.168.18.145']);
});
