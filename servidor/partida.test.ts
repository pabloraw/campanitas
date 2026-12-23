import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EQUIPOS, metaPara, type Equipo } from '../compartido/constantes.ts';
import { personaDeTurno } from '../compartido/maquina.ts';
import { banco } from './pruebas.ts';

/** Partida entera pulsando al azar, con cortes de móvil, pausas, correcciones y reinicios. */
function jugar(n: number, cartas: number) {
  const b = banco(n);
  const dado = () => b.azar();
  const segundos = ([30, 40, 60] as const)[n % 3]!;
  b.empezar(4 + (n % 17), cartas, segundos);
  const habilidad: Record<Equipo, number> = { estrella: 0.3 + dado() * 0.65, hoguera: 0.3 + dado() * 0.65 };
  const visto = { reinicios: 0, cortes: 0, correcciones: 0 };
  for (let pasos = 0; b.estado.fase !== 'final'; pasos++) {
    assert.ok(pasos < 20_000, `partida atascada en ${b.estado.fase}`);
    const s = b.estado;
    const e = b.juega;
    if (dado() < 0.004) { b.reiniciar(); visto.reinicios++; continue; }
    switch (s.fase) {
      case 'explicacion': b.hacer({ tipo: 'ronda.entendido' }, e); break;
      case 'preparado':
        if (dado() < 0.05) b.hacer({ tipo: 'turno.saltarPersona' }, e);
        b.hacer({ tipo: 'turno.empezar' }, e);
        break;
      case 'cuenta': b.pasar(3000); break;
      case 'pausa': b.hacer({ tipo: 'turno.reanudar' }, e); break;
      case 'turno': {
        const r = dado();
        const espera = 100 + Math.floor(dado() * 2500);
        if (r < 0.02) {
          b.partida.desconectar(b.moviles[e]);
          b.pasar(dado() < 0.5 ? 2000 : 7000);
          b.moviles[e] = b.movil(e);
          visto.cortes++;
        } else if (r < 0.04) b.hacer({ tipo: 'turno.pausar' }, e);
        else if (r < 0.12) b.tocar('turno.deshacer', espera);
        else if (dado() < habilidad[e]) {
          const seq = s.turno!.seq;
          b.tocar('turno.acertar', espera);
          if (dado() < 0.15) b.hacer({ tipo: 'turno.acertar', seq }, e, 20); // doble toque
        } else b.tocar('turno.pasar', espera);
        break;
      }
      case 'resumen': {
        for (const a of s.turno!.aciertos)
          if (dado() < 0.05) {
            b.hacer({ tipo: 'resumen.alternar', palabraId: a.id }, e);
            visto.correcciones++;
            if (dado() < 0.2) b.hacer({ tipo: 'resumen.alternar', palabraId: a.id }, e);
          }
        b.confirmar();
        break;
      }
      default: assert.fail(`fase inesperada: ${s.fase}`);
    }
  }
  const s = b.estado;
  const meta = metaPara(cartas);
  assert.equal(s.palabras.length, cartas);
  if (s.ganador === 'empate') assert.deepEqual(s.puntos, { estrella: meta - 1, hoguera: meta - 1 });
  else {
    assert.ok(s.puntos[s.ganador!] >= meta);
    assert.ok(s.puntos[b.otro(s.ganador!)] < meta);
  }
  assert.ok(b.revisados.total > 100);
  return visto;
}

const TAMANOS = Array.from({ length: 11 }, (_, i) => 20 + i * 4);

for (const cartas of TAMANOS)
  test(`partidas completas de ${cartas} con semillas aleatorias, sin pérdidas ni fugas`, () => {
    const base = Number(process.env.SEMILLA ?? Math.floor(Math.random() * 1e9));
    const total = { reinicios: 0, cortes: 0, correcciones: 0 };
    // Las dos medidas grandes llevan más partidas; el resto basta con unas pocas.
    for (let i = 0; i < (cartas === 40 || cartas === 60 ? 40 : 12); i++) {
      try {
        const v = jugar(base + i, cartas);
        for (const k of Object.keys(total) as (keyof typeof total)[]) total[k] += v[k];
      } catch (e) {
        console.error(`Repetir con SEMILLA=${base + i}`);
        throw e;
      }
    }
    if (cartas === 40 || cartas === 60)
      assert.ok(total.reinicios && total.cortes && total.correcciones, JSON.stringify(total));
  });

test('empate exacto: llegan los dos', () => {
  for (const cartas of TAMANOS) {
    const b = banco(cartas);
    b.empezar(6, cartas, 60);
    while (b.estado.fase !== 'final') {
      b.arrancarTurno();
      for (let i = 0; i < cartas / 2; i++) b.tocar('turno.acertar');
      if (b.estado.fase === 'turno') b.pasar(61_000);
      b.confirmar();
    }
    assert.equal(b.estado.ganador, 'empate');
    assert.deepEqual(b.estado.puntos, { estrella: cartas * 1.5, hoguera: cartas * 1.5 });
  }
});

/** Un equipo acierta casi todo y el otro nada, hasta el turno en que se alcanza la meta. */
function hastaLaMeta(cartas = 40) {
  const b = banco(3);
  b.empezar(6, cartas);
  const lider = b.estado.turno!.equipo;
  for (let i = 0; i < 100 && !(b.estado.fase === 'resumen' && b.estado.motivoResumen === 'meta'); i++) {
    if (b.estado.fase === 'resumen') b.confirmar();
    const e = b.arrancarTurno();
    if (e === lider) while (b.estado.fase === 'turno') b.tocar('turno.acertar', 310);
    else b.pasar(41_000);
  }
  assert.equal(b.estado.motivoResumen, 'meta');
  return { b, lider };
}

test('llegar a la meta acaba el turno y se gana al confirmar', () => {
  for (const [cartas, meta] of [[20, 31], [32, 49], [40, 61], [52, 79], [60, 91]] as const) {
    const { b, lider } = hastaLaMeta(cartas);
    assert.equal(b.estado.puntos[lider], meta);
    b.confirmar();
    assert.equal(b.estado.fase, 'final');
    assert.equal(b.estado.ganador, lider);
    b.hacer({ tipo: 'partida.otra' }, 'estrella');
    assert.equal(b.estado.fase, 'reparto');
    assert.equal(b.estado.config.cartas, cartas);
  }
});

test('una corrección revierte la llegada a la meta', () => {
  const { b, lider } = hastaLaMeta();
  b.hacer({ tipo: 'resumen.alternar', palabraId: b.estado.turno!.aciertos[0]!.id }, lider);
  b.confirmar();
  assert.equal(b.estado.fase, 'preparado');
  assert.equal(b.juega, b.otro(lider));
});

test('una corrección revierte el fin de ronda', () => {
  const b = banco(4);
  b.empezar();
  const e = b.arrancarTurno();
  while (b.estado.fase === 'turno') b.tocar('turno.acertar');
  assert.equal(b.estado.motivoResumen, 'mazo');
  const id = b.estado.turno!.aciertos[5]!.id;
  b.hacer({ tipo: 'resumen.alternar', palabraId: id }, e);
  b.confirmar();
  assert.equal(b.estado.ronda, 1);
  assert.equal(b.estado.fase, 'preparado');
  assert.deepEqual(b.estado.mazo, [id]);
});

test('deshacer acierto y pase, solo una vez; el doble toque no cuenta', () => {
  const b = banco(5);
  b.empezar();
  b.arrancarTurno();
  const e = b.juega;
  const primera = b.estado.mazo[0]!;
  const seq = b.estado.turno!.seq;
  b.tocar('turno.acertar');
  b.hacer({ tipo: 'turno.acertar', seq }, e, 10); // mensaje repetido
  b.tocar('turno.acertar', 10); // demasiado seguido
  assert.equal(b.estado.puntos[e], 1);
  b.tocar('turno.deshacer');
  assert.equal(b.estado.puntos[e], 0);
  assert.equal(b.estado.mazo[0], primera);
  b.tocar('turno.pasar');
  assert.equal(b.estado.mazo.at(-1), primera);
  b.tocar('turno.deshacer');
  assert.equal(b.estado.mazo[0], primera);
  b.tocar('turno.deshacer');
  assert.equal(b.estado.turno!.pases, 0);
  assert.equal(b.estado.mazo.length, 40);
});

test('pase con una sola palabra: vuelve a salir', () => {
  const b = banco(6);
  b.empezar();
  b.arrancarTurno();
  for (let i = 0; i < 39; i++) b.tocar('turno.acertar', 310);
  const [unica] = b.estado.mazo;
  b.tocar('turno.pasar');
  assert.equal(b.estado.fase, 'turno');
  assert.deepEqual(b.estado.mazo, [unica]);
  b.tocar('turno.deshacer');
  assert.deepEqual(b.estado.mazo, [unica]);
});

test('fin de tiempo: la palabra vuelve a la baraja y suena una sola vez', () => {
  const b = banco(7);
  b.empezar(6, 40, 30);
  b.arrancarTurno();
  b.pasar(29_000);
  assert.equal(b.estado.fase, 'turno');
  b.pasar(1001);
  assert.equal(b.estado.fase, 'resumen');
  assert.equal(b.estado.mazo.length, 40);
  const campanas = b.tele.recibidos.filter((m) => m.t === 'vista' && m.eventos.some((x) => x.tipo === 'finTiempo'));
  assert.equal(campanas.length, 1);
});

test('rotación: equipos alternos y todos los miembros dan pistas en orden', () => {
  const b = banco(8);
  b.empezar(7);
  const turnos: Record<Equipo, number[]> = { estrella: [], hoguera: [] };
  let anterior: Equipo | null = null;
  for (let i = 0; i < 16; i++) {
    const e = b.juega;
    assert.notEqual(e, anterior);
    anterior = e;
    turnos[e].push(personaDeTurno(b.estado, e)!);
    b.arrancarTurno();
    b.pasar(41_000);
    b.confirmar();
  }
  for (const e of EQUIPOS) {
    const m = b.estado.equipos[e];
    assert.deepEqual(turnos[e], turnos[e].map((_, i) => m[i % m.length]));
  }
});

test('reinicio del servidor en cada estado', () => {
  const b = banco(9);
  const comprobar = () => {
    const antes = b.disco;
    b.reiniciar();
    const enMarcha = antes.fase === 'cuenta' || antes.fase === 'turno';
    assert.equal(b.estado.fase, enMarcha ? 'pausa' : antes.fase);
    assert.deepEqual(b.estado.mazo, antes.mazo);
    assert.deepEqual(b.estado.puntos, antes.puntos);
    assert.deepEqual(b.estado.jugadores, antes.jugadores);
  };
  comprobar(); // bienvenida
  b.conectar();
  b.hacer({ tipo: 'apuntar.reclamar' }, 'estrella');
  for (let i = 0; i < 4; i++) b.hacer({ tipo: 'jugador.anadir', nombre: `Persona ${i}` }, 'estrella');
  comprobar(); // apuntando
  b.hacer({ tipo: 'jugadores.listo' }, 'estrella');
  comprobar(); // reparto
  b.hacer({ tipo: 'partida.empezar' }, 'estrella');
  comprobar(); // explicacion
  b.hacer({ tipo: 'ronda.entendido' }, b.juega);
  comprobar(); // preparado
  b.hacer({ tipo: 'turno.empezar' }, b.juega);
  comprobar(); // cuenta
  b.hacer({ tipo: 'turno.reanudar' }, b.juega);
  b.pasar(3000);
  b.tocar('turno.acertar');
  b.pasar(12_000);
  comprobar(); // turno: el reloj se guarda cada segundo
  const restante = b.estado.turno!.restanteMs;
  assert.ok(restante > 26_000 && restante <= 29_000, String(restante));
  comprobar(); // pausa
  b.hacer({ tipo: 'turno.reanudar' }, b.juega);
  b.pasar(3000);
  b.tocar('turno.pasar', 10); // el bloqueo anterior al reinicio no estorba
  assert.equal(b.estado.turno!.pases, 1);
  b.pasar(41_000);
  comprobar(); // resumen
  while (b.estado.fase !== 'final') {
    if (b.estado.fase !== 'resumen') {
      b.arrancarTurno();
      while (b.estado.fase === 'turno') b.tocar('turno.acertar');
    }
    b.confirmar();
  }
  comprobar(); // final
});

test('móvil desconectado más de 5 s: pausa con el tiempo que quedaba', () => {
  const b = banco(10);
  b.empezar();
  const e = b.arrancarTurno();
  b.pasar(10_000);
  b.partida.desconectar(b.moviles[e]);
  b.pasar(4000);
  assert.equal(b.estado.fase, 'turno');
  b.pasar(1500);
  assert.equal(b.estado.fase, 'pausa');
  assert.equal(b.estado.turno!.restanteMs, 30_000);
  b.moviles[e] = b.movil(e);
  assert.equal(b.vista(e).pantalla, 'pausa');
  b.hacer({ tipo: 'turno.reanudar' }, e);
  b.pasar(3000);
  assert.equal(b.estado.fase, 'turno');
  // Un corte corto no pausa.
  b.partida.desconectar(b.moviles[e]);
  b.pasar(3000);
  b.moviles[e] = b.movil(e);
  b.pasar(5000);
  assert.equal(b.estado.fase, 'turno');
  assert.equal(b.vista(e).pantalla, 'turno-juega');
});

test('móvil mudo (bloqueado) se da por desconectado desde su última señal', () => {
  const b = banco(11);
  b.empezar();
  const e = b.arrancarTurno();
  b.tocar('turno.acertar');
  for (let i = 0; i < 8; i++) {
    b.pasar(1000);
    b.mandar(b.tele, { t: 'ping' });
    b.mandar(b.moviles[b.otro(e)], { t: 'ping' });
    b.partida.revisarSenal();
  }
  assert.ok(b.moviles[e].cerrado);
  assert.ok(!b.tele.cerrado);
  assert.equal(b.estado.fase, 'pausa');
  assert.equal(b.estado.turno!.restanteMs, 39_600); // la última señal fue el acierto
});

test('relevo: el móvil nuevo toma el puesto y el anterior no recibe ni manda nada', () => {
  const b = banco(12);
  b.empezar();
  const e = b.arrancarTurno();
  const viejo = b.moviles[e];
  const nuevo = b.movil(e, 'nuevo');
  assert.equal(viejo.recibidos.at(-1)!.t, 'relevado');
  const recibidos = viejo.recibidos.length;
  b.mandar(viejo, { t: 'accion', accion: { tipo: 'turno.acertar', seq: b.estado.turno!.seq } });
  assert.equal(b.estado.puntos[e], 0);
  b.moviles[e] = nuevo;
  b.tocar('turno.acertar');
  assert.equal(b.estado.puntos[e], 1);
  assert.equal(viejo.recibidos.length, recibidos);
  // Reconecta sin reclamar: sigue relevado. Con «Usar este móvil», recupera el puesto.
  const otraVez = b.movil(e, viejo.nombre, { fueRelevado: true });
  assert.equal(otraVez.recibidos.at(-1)!.t, 'relevado');
  const reclama = b.movil(e, viejo.nombre, { fueRelevado: true, reclamar: true });
  assert.equal(reclama.recibidos.at(-1)!.t, 'vista');
  assert.equal(nuevo.recibidos.at(-1)!.t, 'relevado');
  assert.equal(b.estado.fase, 'turno');
});

test('anfitrión, errores solo a quien envía y mensajes basura sin caídas', () => {
  const b = banco(13);
  b.conectar();
  b.hacer({ tipo: 'apuntar.reclamar' }, 'hoguera');
  b.hacer({ tipo: 'jugador.anadir', nombre: 'Ana' }, 'hoguera');
  b.hacer({ tipo: 'jugador.anadir', nombre: 'ana' }, 'hoguera');
  assert.equal(b.moviles.hoguera.recibidos.at(-1)!.t, 'error');
  assert.ok(!b.moviles.estrella.recibidos.some((m) => m.t === 'error'));
  const basura = [
    '', 'no es json', 'null', '7', '[]', '{}', '{"t":"accion"}', '{"t":"accion","accion":null}',
    '{"t":"accion","accion":{"tipo":7}}', '{"t":"accion","accion":{"tipo":"jugador.anadir"}}',
    '{"t":"accion","accion":{"tipo":"jugador.borrar","id":{}}}', '{"t":"accion","accion":{"tipo":"resumen.alternar"}}',
    '{"t":"accion","accion":{"tipo":"config","cartas":"mil","segundos":-1}}', '{"t":"hola","rol":"movil","equipo":"x"}',
  ];
  for (const crudo of basura)
    for (const e of [b.tele, b.moviles.hoguera]) b.partida.recibir(e, crudo);
  assert.equal(b.estado.fase, 'apuntando');
  assert.equal(b.estado.jugadores.length, 1);
  assert.deepEqual(b.estado.config, { cartas: 24, cartasManual: false, segundos: 40 });
  b.partida.desconectar(b.moviles.hoguera);
  assert.ok(b.vista('estrella').puedeTomarAnfitrion);
  b.hacer({ tipo: 'anfitrion.tomar' }, 'estrella');
  assert.equal(b.vista('estrella').pantalla, 'apuntar');
});
