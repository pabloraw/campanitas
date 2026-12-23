// Modo en línea con servidor de verdad: rutas, proxy, tamaño de mensaje y reinicio.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { WebSocket } from 'ws';
import type { MensajeServidor } from '../compartido/mensajes.ts';
import { arrancarEnLinea, type OpcionesEnLinea, type ServidorEnLinea } from './enlinea.ts';
import { baraja } from './pruebas.ts';

function carpeta() {
  const raiz = mkdtempSync(join(tmpdir(), 'campanitas-enlinea-'));
  for (const [ruta, texto] of [
    ['dist/tele/index.html', 'TELE'], ['dist/movil/index.html', 'MOVIL'], ['baraja.json', 'SECRETO'],
  ] as const) {
    mkdirSync(join(raiz, ruta, '..'), { recursive: true });
    writeFileSync(join(raiz, ruta), texto);
  }
  return raiz;
}

const arrancar = (raiz: string, extra: Partial<OpcionesEnLinea> = {}) => arrancarEnLinea({
  raiz, dirEstado: join(raiz, 'estado'), puerto: 0, baraja, compilacion: 'p', clave: 'c', ...extra,
});

function pedir(s: ServidorEnLinea, ruta: string) {
  return new Promise<{ codigo: number; cuerpo: string }>((bien, mal) => {
    request({ host: '127.0.0.1', port: s.puerto, path: ruta }, (res) => {
      let cuerpo = '';
      res.on('data', (d) => (cuerpo += d));
      res.on('end', () => bien({ codigo: res.statusCode!, cuerpo }));
    }).on('error', mal).end();
  });
}

async function cliente(s: ServidorEnLinea, headers: Record<string, string> = {}) {
  const ws = new WebSocket(`ws://127.0.0.1:${s.puerto}/ws`, { headers });
  const cola: MensajeServidor[] = [];
  let avisar = () => {};
  ws.on('message', (d) => { cola.push(JSON.parse(String(d))); avisar(); });
  ws.on('error', () => {});
  await new Promise((r) => ws.once('open', r));
  const esperar = async (cumple: (m: MensajeServidor) => boolean): Promise<any> => {
    for (;;) {
      const i = cola.findIndex(cumple);
      if (i >= 0) return cola.splice(0, i + 1).at(-1);
      await new Promise<void>((r) => (avisar = r));
    }
  };
  const enviar = (m: unknown) => ws.send(JSON.stringify(m));
  return { ws, cola, esperar, enviar, hola: (extra: object) => enviar({ t: 'hola', protocolo: 1, clienteId: 'x', ...extra }) };
}

test('rutas de sala y salud, y nada más', async (t) => {
  const raiz = carpeta();
  const s = await arrancar(raiz);
  t.after(async () => { await s.cerrar(); rmSync(raiz, { recursive: true }); });
  for (const [ruta, texto] of [['/', 'TELE'], ['/s/ABC234', 'TELE'], ['/s/ABC234/m/estrella', 'MOVIL'], ['/s/ABC234/m/hoguera', 'MOVIL'], ['/salud', 'bien']] as const)
    assert.deepEqual(await pedir(s, ruta), { codigo: 200, cuerpo: texto }, ruta);
  for (const ruta of ['/baraja.json', '/estado/salas', '/s/ABC234/partida.json', '/s/../baraja.json', '/s/ABC234/m/otra', '/s/']) {
    const r = await pedir(s, ruta);
    assert.equal(r.codigo, 404, ruta);
    assert.ok(!r.cuerpo.includes('SECRETO'));
  }
});

test('dos salas por WebSocket: QR según el proxy, tamaño máximo y reinicio', async (t) => {
  const raiz = carpeta();
  let s = await arrancar(raiz);
  t.after(async () => { await s.cerrar(); rmSync(raiz, { recursive: true }); });
  const proxy = { 'x-forwarded-proto': 'https', 'x-forwarded-host': 'campanitas.example', 'x-forwarded-for': '203.0.113.7, 10.0.0.1' };
  const salaNueva = async () => {
    const tele = await cliente(s, proxy);
    tele.enviar({ t: 'sala.crear' });
    const { sala } = await tele.esperar((m) => m.t === 'sala');
    tele.hola({ rol: 'tele', sala });
    const { vista } = await tele.esperar((m) => m.t === 'vista');
    return { tele, sala: sala as string, vista };
  };
  const a = await salaNueva();
  const b = await salaNueva();
  assert.notEqual(a.sala, b.sala);
  assert.equal(a.vista.conexion.enlaces.hoguera.url, `https://campanitas.example/s/${a.sala}/m/hoguera`);
  assert.match(a.vista.conexion.enlaces.hoguera.qr, /^data:image\/png/);
  assert.equal(a.vista.conexion.publica, true);
  assert.match((await a.tele.esperar((m) => m.t === 'copia')).datos, /^[A-Za-z0-9+/=]+$/);

  const movil = await cliente(s);
  movil.hola({ rol: 'movil', equipo: 'estrella', sala: a.sala });
  await a.tele.esperar((m) => m.t === 'vista' && m.vista.conectados.estrella);
  assert.ok(!b.tele.cola.some((m) => m.t === 'vista'), 'la otra sala no se entera');

  const enorme = await cliente(s);
  enorme.ws.send('x'.repeat(100_000));
  await new Promise((r) => enorme.ws.once('close', r));
  movil.enviar({ t: 'ping' });
  await movil.esperar((m) => m.t === 'pong');

  await s.cerrar();
  s = await arrancar(raiz, { url: 'https://otra.example/' });
  const vuelve = await cliente(s);
  vuelve.hola({ rol: 'tele', sala: b.sala });
  const { vista } = await vuelve.esperar((m) => m.t === 'vista');
  assert.equal(vista.conexion.enlaces.estrella.url, `https://otra.example/s/${b.sala}/m/estrella`);
});
