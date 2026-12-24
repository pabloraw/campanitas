// Tamaño de la baraja: todos los tamaños, recomendado, elección a mano, valores no válidos y partidas guardadas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { maxCartas, validarBaraja, type Baraja } from './baraja-tipos.ts';
import { cartasRecomendadas, minutosAprox, type Equipo } from './constantes.ts';
import { ajustarConfig, aplicar, estadoInicial } from './maquina.ts';
import { vistaMovil } from './vistas.ts';
import type { Accion, Estado } from './tipos.ts';

const baraja = validarBaraja(JSON.parse(readFileSync(new URL('../baraja.json', import.meta.url), 'utf8')));
const conectados = { estrella: true, hoguera: true };
const TAMANOS = [20, 24, 28, 32, 36, 40, 44, 48, 52, 56, 60];
const barajaDe = (...porCategoria: number[]): Baraja => ({
  categorias: porCategoria.map((n, c) => ({ nombre: `C${c}`, palabras: Array.from({ length: n }, (_, i) => `p${c}-${i}`) })),
});

function mesa(jugadores = 0, deck = baraja) {
  let ahora = 1000;
  const m = {
    estado: estadoInicial(),
    hacer(accion: Accion, equipo: Equipo = 'estrella') {
      const r = aplicar(m.estado, accion, equipo, { ahora: (ahora += 500), azar: Math.random, conectados, baraja: deck });
      m.estado = r.estado;
      return r;
    },
    anadir(n: number) {
      for (let i = 0; i < n; i++) m.hacer({ tipo: 'jugador.anadir', nombre: `Persona ${m.estado.siguienteJugador}` });
    },
    quitar(n: number) {
      for (let i = 0; i < n; i++) m.hacer({ tipo: 'jugador.borrar', id: m.estado.jugadores.at(-1)!.id });
    },
    get cartas() { return m.estado.config.cartas; },
    ajuste: () => vistaMovil(m.estado, 'estrella', { ahora, conectados, maxCartas: maxCartas(deck) }).ajuste,
  };
  m.hacer({ tipo: 'apuntar.reclamar' });
  m.anadir(jugadores);
  return m;
}

test('de 20 a 60 de 4 en 4: mismas palabras por categoría, meta y duración', () => {
  assert.equal(maxCartas(baraja), 60);
  for (const cartas of TAMANOS) {
    const m = mesa(8);
    m.hacer({ tipo: 'config', cartas });
    assert.equal(m.cartas, cartas);
    assert.equal(m.ajuste().meta, (cartas * 3) / 2 + 1);
    assert.ok(m.ajuste().minutos > 0 && m.ajuste().minutos % 5 === 0);
    m.hacer({ tipo: 'jugadores.listo' });
    m.hacer({ tipo: 'partida.empezar' });
    assert.equal(m.estado.palabras.length, cartas);
    assert.equal(new Set(m.estado.palabras.map((p) => p.texto)).size, cartas);
    assert.equal(new Set(m.estado.palabras.map((p) => p.id)).size, cartas);
    for (const c of baraja.categorias)
      assert.equal(m.estado.palabras.filter((p) => p.categoria === c.nombre).length, cartas / 4);
  }
  assert.deepEqual([minutosAprox(20, 40), minutosAprox(40, 40), minutosAprox(60, 40)], [15, 30, 40]);
});

test('recomendado de 4 a 40 jugadores', () => {
  const tabla: Record<number, number> = { 4: 24, 10: 24, 12: 24, 13: 28, 16: 32, 20: 40, 24: 48, 29: 60, 30: 60, 40: 60 };
  const m = mesa(3);
  for (let n = 4; n <= 40; n++) {
    m.anadir(1);
    const r = m.ajuste().recomendado;
    assert.equal(m.cartas, r, `${n} jugadores`);
    assert.equal(r % 4, 0);
    assert.ok(r >= 24 && r <= 60 && (r === 24 || r === 60 || Math.abs(r - 2 * n) <= 2));
    if (tabla[n]) assert.equal(r, tabla[n], `${n} jugadores`);
  }
});

test('al cambiar los jugadores se recalcula, salvo que se haya elegido a mano', () => {
  const m = mesa(20);
  assert.equal(m.cartas, 40);
  m.quitar(8);
  assert.equal(m.cartas, 24);
  m.hacer({ tipo: 'config', cartas: 36 });
  assert.ok(m.estado.config.cartasManual);
  m.anadir(12);
  assert.equal(m.cartas, 36);
  assert.equal(m.ajuste().recomendado, 48);
  m.hacer({ tipo: 'jugadores.listo' });
  m.hacer({ tipo: 'partida.empezar' });
  assert.equal(m.estado.palabras.length, 36);
  m.hacer({ tipo: 'partida.reiniciar' });
  m.hacer({ tipo: 'config', cartas: 48 }); // volver al recomendado
  assert.ok(!m.estado.config.cartasManual);
  m.quitar(4);
  assert.equal(m.cartas, 40);
  m.hacer({ tipo: 'config', segundos: 30 });
  assert.ok(!m.estado.config.cartasManual);
});

test('valores no válidos: ni se aplican ni rompen nada', () => {
  const m = mesa(12);
  m.hacer({ tipo: 'config', cartas: 44 });
  for (const malo of [0, 16, 19, 21, 42, 61, 64, -20, 40.5, NaN, Infinity, '40', null, {}]) {
    const r = m.hacer({ tipo: 'config', cartas: malo as number });
    assert.ok(r.error, String(malo));
    assert.equal(m.cartas, 44);
  }
  m.hacer({ tipo: 'config', segundos: 45 as 40 });
  assert.equal(m.estado.config.segundos, 40);
  m.hacer({ tipo: 'config', cartas: 20 }, 'hoguera'); // no es el anfitrión
  assert.equal(m.cartas, 44);
});

test('el máximo sale de la categoría más corta de baraja.json', () => {
  assert.equal(maxCartas(barajaDe(13, 12, 12, 14)), 48);
  assert.equal(maxCartas(barajaDe(40, 40, 40, 40)), 60); // más palabras no alargan la partida
  assert.equal(maxCartas(barajaDe(15, 15, 15, 9)), 36);
  assert.throws(() => validarBaraja(barajaDe(15, 15, 15, 4)), /al menos 5/);
  const corta = mesa(30, barajaDe(15, 15, 15, 9));
  assert.equal(corta.cartas, 36);
  assert.ok(corta.hacer({ tipo: 'config', cartas: 40 }).error);
  const larga = mesa(8, barajaDe(20, 20, 20, 20));
  assert.ok(larga.hacer({ tipo: 'config', cartas: 64 }).error);
});

test('otra partida saca primero las palabras que no han salido, y después las más antiguas', () => {
  const m = mesa(20, barajaDe(25, 25, 25, 25)); // 10 por categoría y partida
  const jugar = () => {
    m.hacer({ tipo: 'jugadores.listo' });
    m.hacer({ tipo: 'partida.empezar' });
    const textos = m.estado.palabras.map((p) => p.texto);
    m.hacer({ tipo: 'partida.reiniciar' });
    return textos;
  };
  const [a, b, c] = [jugar(), jugar(), jugar()];
  assert.equal(new Set([...a, ...b]).size, 80);
  assert.equal(new Set([...a, ...b, ...c]).size, 100); // las 20 que faltaban
  assert.ok(c.every((t) => !b.includes(t))); // y las repetidas, de la primera
  assert.equal(m.estado.usadas.length, 100);
  const { usadas: _, ...vieja } = m.estado;
  assert.deepEqual(ajustarConfig(vieja as Estado, 60).usadas, []);
});

test('partida guardada con el formato anterior (cartas 40 o 60, sin cartasManual)', () => {
  const vieja = (cartas: number, fase: Estado['fase']): Estado => ({
    ...mesa(12).estado, fase, config: { cartas, segundos: 40 } as Estado['config'],
  });
  // 40 era lo de serie: pasa al recomendado. 60 se había elegido: se respeta.
  assert.deepEqual(ajustarConfig(vieja(40, 'apuntando'), 60).config, { cartas: 24, cartasManual: false, segundos: 40 });
  assert.deepEqual(ajustarConfig(vieja(60, 'reparto'), 60).config, { cartas: 60, cartasManual: true, segundos: 40 });
  assert.equal(ajustarConfig(vieja(40, 'preparado'), 60).config.cartas, 40);
  assert.equal(cartasRecomendadas(12, 60), 24);
});
