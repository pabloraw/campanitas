import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validarBaraja } from './baraja-tipos.ts';
import { aplicar, avanzar, estadoInicial, restaurar, type Contexto, type Resultado } from './maquina.ts';
import { metaPara, otroEquipo, EQUIPOS, type Equipo } from './constantes.ts';
import { vistaMovil, vistaTele, type ConexionTele } from './vistas.ts';
import type { Accion, Estado } from './tipos.ts';

const baraja = validarBaraja(JSON.parse(readFileSync(new URL('../baraja.json', import.meta.url), 'utf8')));
const conectados = { estrella: true, hoguera: true };
const conexion: ConexionTele = { enlaces: { estrella: { url: '', qr: '' }, hoguera: { url: '', qr: '' } }, ips: [], ip: '', publica: false };

function partida(semilla = 7) {
  let n = semilla;
  const azar = () => ((n = (n * 48271) % 2147483647) / 2147483647);
  const p = {
    estado: estadoInicial(),
    ahora: 1000,
    azar,
    hacer(accion: Accion, equipo: Equipo): Resultado {
      const ctx: Contexto = { ahora: (p.ahora += 500), azar, conectados, baraja };
      const r = aplicar(p.estado, accion, equipo, ctx);
      p.estado = r.estado;
      secreto(p.estado, p.ahora);
      return r;
    },
    reloj(ms: number) {
      p.ahora += ms;
      p.estado = avanzar(p.estado, { ahora: p.ahora, azar }).estado;
      secreto(p.estado, p.ahora);
    },
    empezar(jugadores = 19) { // 19 personas: 40 palabras
      p.hacer({ tipo: 'apuntar.reclamar' }, 'estrella');
      for (let i = 0; i < jugadores; i++) p.hacer({ tipo: 'jugador.anadir', nombre: `Persona ${i}` }, 'estrella');
      p.hacer({ tipo: 'jugadores.listo' }, 'estrella');
      p.hacer({ tipo: 'partida.empezar' }, 'estrella');
    },
    arrancarTurno() {
      const e = p.estado.turno!.equipo;
      if (p.estado.fase === 'explicacion') p.hacer({ tipo: 'ronda.entendido' }, e);
      p.hacer({ tipo: 'turno.empezar' }, e);
      p.reloj(3000);
      return e;
    },
  };
  return p;
}

/** Ni la tele ni el rival reciben una palabra que no esté acertada. */
function secreto(s: Estado, ahora: number) {
  const env = { ahora, conectados, maxCartas: 60 };
  const vistas: unknown[] = [vistaTele(s, env, conexion)];
  for (const e of EQUIPOS) if (s.turno?.equipo !== e) vistas.push(vistaMovil(s, e, env));
  const json = JSON.stringify(vistas);
  for (const p of s.palabras)
    if (!s.acertadasRonda.includes(p.id)) assert.ok(!json.includes(JSON.stringify(p.texto)), `fuga: ${p.texto}`);
}

test('baraja: 40 palabras, 10 por categoría, equipos equilibrados', () => {
  const p = partida();
  p.empezar(19);
  assert.equal(p.estado.palabras.length, 40);
  for (const c of baraja.categorias) assert.equal(p.estado.palabras.filter((x) => x.categoria === c.nombre).length, 10);
  assert.equal(Math.abs(p.estado.equipos.estrella.length - p.estado.equipos.hoguera.length), 1);
  assert.equal(metaPara(40), 61);
  assert.equal(metaPara(60), 91);
});

test('acertar, pasar, deshacer, doble toque y fin de tiempo', () => {
  const p = partida();
  p.empezar();
  const e = p.arrancarTurno();
  const primera = p.estado.mazo[0]!;
  const seq = p.estado.turno!.seq;
  p.hacer({ tipo: 'turno.acertar', seq }, e);
  p.hacer({ tipo: 'turno.acertar', seq }, e); // repetido
  assert.equal(p.estado.puntos[e], 1);
  p.hacer({ tipo: 'turno.deshacer', seq: p.estado.turno!.seq }, e);
  assert.equal(p.estado.puntos[e], 0);
  assert.equal(p.estado.mazo[0], primera);
  p.hacer({ tipo: 'turno.pasar', seq: p.estado.turno!.seq }, e);
  assert.equal(p.estado.mazo.at(-1), primera);
  p.hacer({ tipo: 'turno.deshacer', seq: p.estado.turno!.seq }, e);
  assert.equal(p.estado.mazo[0], primera);
  assert.equal(p.estado.mazo.length, 40);
  p.reloj(60_000);
  assert.equal(p.estado.fase, 'resumen');
  p.hacer({ tipo: 'resumen.confirmar' }, e);
  assert.equal(p.estado.turno!.equipo, otroEquipo(e));
});

test('pausa al restaurar y reanudar con el tiempo que quedaba', () => {
  const p = partida();
  p.empezar();
  const e = p.arrancarTurno();
  const enDisco = { ...p.estado, turno: { ...p.estado.turno!, restanteMs: 12_000 } };
  p.estado = restaurar(enDisco);
  assert.equal(p.estado.fase, 'pausa');
  p.hacer({ tipo: 'turno.reanudar' }, e);
  p.reloj(3000);
  assert.equal(p.estado.fase, 'turno');
  assert.ok(p.estado.finEn! - p.ahora <= 12_000);
});

test('partida completa sin llegar a la meta: tres rondas y empate', () => {
  const p = partida();
  p.empezar(8);
  for (let guarda = 0; p.estado.fase !== 'final' && guarda < 100; guarda++) {
    const e = p.arrancarTurno();
    while (p.estado.fase === 'turno') p.hacer({ tipo: 'turno.acertar', seq: p.estado.turno!.seq }, e);
    p.hacer({ tipo: 'resumen.confirmar' }, e);
  }
  // Cada turno vacía el mazo: se alterna E, R, E.
  assert.equal(p.estado.fase, 'final');
  assert.notEqual(p.estado.ganador, null);
});

test('corregir en el resumen devuelve la palabra y la victoria solo es firme al confirmar', () => {
  const p = partida();
  p.empezar();
  const e = p.arrancarTurno();
  p.estado.puntos[e] = 60;
  p.hacer({ tipo: 'turno.acertar', seq: p.estado.turno!.seq }, e);
  assert.equal(p.estado.fase, 'resumen');
  const id = p.estado.turno!.aciertos[0]!.id;
  p.hacer({ tipo: 'resumen.alternar', palabraId: id }, e);
  assert.equal(p.estado.mazo.length, 40);
  p.hacer({ tipo: 'resumen.confirmar' }, e);
  assert.equal(p.estado.fase, 'preparado');
});
