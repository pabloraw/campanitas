// Salas del modo en línea, con reloj y sockets de mentira: aislamiento, límites y reinicios.
import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EQUIPOS, esCodigoSala, otroEquipo, type Equipo } from '../compartido/constantes.ts';
import type { MensajeServidor } from '../compartido/mensajes.ts';
import type { Accion } from '../compartido/tipos.ts';
import type { VistaMovil, VistaTele } from '../compartido/vistas.ts';
import { baraja, invariantes, semilla } from './pruebas.ts';
import { crearSalas, type DependenciasSalas, type Puerta } from './salas.ts';

const HORA = 60 * 60 * 1000;

function mundo(t: TestContext, extra: Partial<DependenciasSalas> = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'campanitas-salas-'));
  let ahora = Date.now();
  let citas: { en: number; fn: () => void }[] = [];
  const crear = (mas: Partial<DependenciasSalas> = {}) => crearSalas({
    dirEstado: dir, baraja, compilacion: 'p', clave: 'clave de prueba',
    ahora: () => ahora,
    azar: semilla(7),
    programar: (fn, ms) => {
      const cita = { en: ahora + ms, fn };
      citas.push(cita);
      return () => { citas = citas.filter((c) => c !== cita); };
    },
    ...extra, ...mas,
  });
  let salas = crear();
  t.after(() => {
    salas.parar();
    rmSync(dir, { recursive: true, force: true });
  });

  function navegador(ip = '1.1.1.1') {
    const recibidos: MensajeServidor[] = [];
    const n = {
      recibidos,
      cerrado: false,
      /** Se llama con cada mensaje al enviarlo: para vigilar fugas con el estado de ese momento. */
      vigilar: (_m: MensajeServidor) => {},
      puerta: null as unknown as Puerta,
      decir: (m: unknown) => n.puerta.recibir(typeof m === 'string' ? m : JSON.stringify(m)),
      hola: (rol: 'tele' | Equipo, sala?: string, clienteId: string = rol, mas: object = {}) => n.decir({
        t: 'hola', protocolo: 1, rol: rol === 'tele' ? 'tele' : 'movil', equipo: rol === 'tele' ? undefined : rol, clienteId, sala, ...mas,
      }),
      ultimo<K extends MensajeServidor['t']>(tipo: K) {
        return recibidos.findLast((m) => m.t === tipo) as Extract<MensajeServidor, { t: K }> | undefined;
      },
      vista<V = VistaMovil>(): V {
        const m = n.ultimo('vista');
        assert.ok(m, 'no ha llegado ninguna vista');
        return m.vista as V;
      },
    };
    n.puerta = salas.entrar(
      { enviar: (m) => { n.vigilar(m); recibidos.push(structuredClone(m)); }, cerrar: () => { n.cerrado = true; } },
      { ip, base: 'https://campanitas.test' },
    );
    return n;
  }
  type Navegador = ReturnType<typeof navegador>;

  function pasar(ms: number) {
    const fin = ahora + ms;
    for (;;) {
      const c = citas.filter((x) => x.en <= fin).sort((a, b) => a.en - b.en)[0];
      if (!c) break;
      citas = citas.filter((x) => x !== c);
      ahora = Math.max(ahora, c.en);
      c.fn();
    }
    ahora = fin;
  }

  async function crearSala(ip?: string) {
    const tele = navegador(ip);
    await tele.hola('tele');
    assert.deepEqual(tele.ultimo('sinSala'), { t: 'sinSala', motivo: 'falta' });
    await tele.decir({ t: 'sala.crear' });
    return { tele, codigo: tele.ultimo('sala')?.sala, error: tele.ultimo('error')?.mensaje };
  }

  return {
    dir,
    navegador,
    pasar,
    crearSala,
    get salas() { return salas; },
    get ahora() { return ahora; },
    /** Para el servidor y arranca otro sobre el mismo disco (o sin él). */
    reiniciar({ sinDisco = false, ...mas }: Partial<DependenciasSalas> & { sinDisco?: boolean } = {}) {
      salas.parar();
      citas = [];
      if (sinDisco) rmSync(join(dir, 'salas'), { recursive: true, force: true });
      salas = crear(mas);
    },
    /** Tele y dos móviles en una sala nueva. */
    async familia(nombre: string) {
      const { tele, codigo } = await crearSala();
      assert.ok(codigo && esCodigoSala(codigo));
      await tele.hola('tele', codigo);
      const moviles = {} as Record<Equipo, Navegador>;
      for (const e of EQUIPOS) {
        moviles[e] = navegador();
        await moviles[e].hola(e, codigo);
      }
      const f = {
        nombre, codigo, tele, moviles,
        get estado() { return salas.partida(codigo)!.estado(); },
        get juega(): Equipo { return f.estado.turno!.equipo; },
        todos: () => [f.tele, ...EQUIPOS.map((e) => f.moviles[e])],
        /** La tele y quien no juega no reciben ni una palabra sin acertar. */
        vigilar() {
          for (const [quien, n] of [['tele', f.tele], ...EQUIPOS.map((e) => [e, f.moviles[e]] as const)] as const)
            n.vigilar = (m) => {
              const s = salas.partida(codigo)?.estado();
              if (!s || (s.turno?.equipo === quien && s.fase !== 'final')) return;
              const json = JSON.stringify(m);
              for (const p of s.palabras)
                if (!s.acertadasRonda.includes(p.id)) assert.ok(!json.includes(JSON.stringify(p.texto)), `fuga a ${quien}: ${p.texto}`);
            };
        },
        async hacer(accion: Accion, equipo: Equipo) {
          pasar(400);
          await f.moviles[equipo].decir({ t: 'accion', accion });
          invariantes(f.estado);
        },
        async empezar(anfitrion: Equipo = 'estrella', cartas = 20, segundos: 30 | 40 | 60 = 40) {
          await f.hacer({ tipo: 'apuntar.reclamar' }, anfitrion);
          for (let i = 0; i < 6; i++) await f.hacer({ tipo: 'jugador.anadir', nombre: `${nombre} ${i}` }, anfitrion);
          await f.hacer({ tipo: 'config', cartas, segundos }, anfitrion);
          await f.hacer({ tipo: 'jugadores.listo' }, anfitrion);
          await f.hacer({ tipo: 'partida.empezar' }, anfitrion);
        },
        async arrancarTurno() {
          if (f.estado.fase === 'explicacion') await f.hacer({ tipo: 'ronda.entendido' }, f.juega);
          await f.hacer({ tipo: 'turno.empezar' }, f.juega);
          pasar(3000);
          assert.equal(f.estado.fase, 'turno');
        },
        tocar: (tipo: 'turno.acertar' | 'turno.pasar') => f.hacer({ tipo, seq: f.estado.turno!.seq }, f.juega),
        recibidos: () => f.todos().map((n) => n.recibidos.length),
      };
      f.vigilar();
      return f;
    },
  };
}

/** Ningún mensaje de una sala lleva el código ni los nombres de la otra. */
function sinCruces(a: { nombre: string; codigo: string; todos: () => { recibidos: MensajeServidor[] }[] }, b: typeof a) {
  for (const [de, a_] of [[a, b], [b, a]] as const) {
    const json = JSON.stringify(a_.todos().map((n) => n.recibidos));
    assert.ok(!json.includes(de.codigo), `el código de ${de.nombre} ha salido de su sala`);
    for (let i = 0; i < 6; i++) assert.ok(!json.includes(`${de.nombre} ${i}`), `un nombre de ${de.nombre} ha salido de su sala`);
  }
}

test('dos salas a la vez: reloj, anfitrión, relevo y otra partida sin cruces', async (t) => {
  const m = mundo(t);
  const a = await m.familia('Alfa');
  const b = await m.familia('Beta');
  assert.notEqual(a.codigo, b.codigo);
  assert.equal(a.tele.vista<VistaTele>().conexion.enlaces.estrella.url, `https://campanitas.test/s/${a.codigo}/m/estrella`);

  await a.empezar('estrella', 20, 30);
  const quietos = a.recibidos();
  await b.empezar('hoguera', 40, 60);
  assert.deepEqual(a.recibidos(), quietos, 'lo que pasa en una sala no manda nada a la otra');
  assert.deepEqual([a.estado.anfitrion, b.estado.anfitrion], ['estrella', 'hoguera']);
  assert.deepEqual([a.estado.palabras.length, b.estado.palabras.length], [20, 40]);
  await a.hacer({ tipo: 'partida.reiniciar' }, 'hoguera'); // en Alfa, la hoguera no es anfitriona
  assert.equal(a.estado.fase, 'explicacion');

  // Relojes propios: vence el turno de Alfa mientras Beta sigue en el suyo.
  await a.arrancarTurno();
  await b.arrancarTurno();
  await a.tocar('turno.acertar');
  m.pasar(30_000);
  assert.equal(a.estado.fase, 'resumen');
  assert.equal(b.estado.fase, 'turno');
  assert.ok(b.estado.finEn! - m.ahora > 20_000);

  // Relevo en Alfa con el mismo identificador que un móvil de Beta: Beta ni se entera.
  const antes = b.recibidos();
  const viejo = a.moviles.estrella;
  const relevo = m.navegador();
  await relevo.hola('estrella', a.codigo, 'estrella-nuevo');
  assert.equal(viejo.ultimo('relevado')?.t, 'relevado');
  assert.equal(relevo.vista().equipo, 'estrella');
  assert.equal(b.moviles.estrella.ultimo('relevado'), undefined);
  assert.deepEqual(b.recibidos(), antes);
  a.moviles.estrella = relevo;
  a.vigilar();

  // Alfa hasta el final y otra partida, con Beta a medias (en pausa: su reloj no corre).
  await a.hacer({ tipo: 'resumen.confirmar' }, a.juega);
  await b.hacer({ tipo: 'turno.pausar' }, b.juega);
  const revision = b.estado.revision;
  const hasta = b.recibidos();
  while (a.estado.fase !== 'final') {
    if (a.estado.fase === 'resumen') await a.hacer({ tipo: 'resumen.confirmar' }, a.juega);
    else if (a.estado.fase !== 'turno') await a.arrancarTurno();
    else await a.tocar('turno.acertar');
  }
  await a.hacer({ tipo: 'partida.otra' }, 'estrella');
  assert.equal(a.estado.fase, 'reparto');
  assert.equal(b.estado.fase, 'pausa');
  assert.equal(b.estado.revision, revision);
  assert.deepEqual(b.recibidos(), hasta);
  sinCruces(a, b);

  // Un navegador que cambia de sala deja de recibir lo de la anterior.
  const curioso = m.navegador();
  await curioso.hola('tele', a.codigo, 'curioso');
  await curioso.hola('tele', b.codigo, 'curioso');
  const n = curioso.recibidos.length;
  await a.hacer({ tipo: 'partida.empezar' }, 'estrella');
  assert.equal(curioso.recibidos.length, n);
});

test('sin código, sala inventada y sala caducada', async (t) => {
  const m = mundo(t);
  const x = m.navegador();
  await x.hola('estrella');
  assert.equal(x.ultimo('sinSala')?.motivo, 'falta');
  for (const mala of ['ZZZZZZ', '../../..', 'abc', 'O0O0O0']) {
    await x.hola('estrella', mala);
    assert.equal(x.ultimo('sinSala')?.motivo, 'desconocida', mala);
  }
  await x.decir({ t: 'accion', accion: { tipo: 'apuntar.reclamar' } });
  await x.decir({ t: 'ping' });
  assert.equal(x.ultimo('pong')?.t, 'pong');
  assert.equal(x.ultimo('vista'), undefined);
  assert.equal(m.salas.total(), 0);

  const usada = await m.familia('Alfa');
  const vacia = await m.crearSala();
  m.pasar(48 * HORA);
  m.salas.limpiar();
  assert.equal(m.salas.total(), 1, 'con gente conectada no caduca; vacía, sí');
  assert.ok(!existsSync(join(m.dir, 'salas', vacia.codigo!)));
  for (const n of usada.todos()) n.puerta.cerrar();
  m.pasar(23 * HORA);
  m.salas.limpiar();
  assert.equal(m.salas.total(), 1);
  m.pasar(2 * HORA);
  m.salas.limpiar();
  assert.equal(m.salas.total(), 0);
  const tarde = m.navegador();
  await tarde.hola('tele', usada.codigo);
  assert.equal(tarde.ultimo('sinSala')?.motivo, 'desconocida');
});

test('límites: creación por IP, cupo de salas, conexiones por sala, tamaño y silencio', async (t) => {
  const m = mundo(t, { limites: { salas: 2, porSala: 3, creacionesPorIp: 3 } });
  const uno = await m.crearSala('9.9.9.9');
  await uno.tele.hola('tele', uno.codigo);
  const dos = await m.crearSala('9.9.9.9');
  assert.ok(uno.codigo && dos.codigo);
  // Cupo lleno: la segunda está vacía y sin empezar, pero hace menos de un minuto.
  assert.match((await m.crearSala('8.8.8.8')).error!, /demasiadas salas/);
  m.pasar(61_000);
  const tres = await m.crearSala('9.9.9.9');
  assert.ok(tres.codigo, 'se descarta la sala vacía más antigua');
  assert.equal(m.salas.partida(dos.codigo), undefined);
  assert.ok(m.salas.partida(uno.codigo), 'la que tiene gente se queda');
  assert.match((await m.crearSala('9.9.9.9')).error!, /muchas salas seguidas/);
  m.pasar(HORA);
  assert.ok((await m.crearSala('9.9.9.9')).codigo);

  const estrella = m.navegador();
  await estrella.hola('estrella', uno.codigo);
  const hoguera = m.navegador();
  await hoguera.hola('hoguera', uno.codigo);
  const sobra = m.navegador();
  await sobra.hola('tele', uno.codigo, 'sobra');
  assert.equal(sobra.ultimo('sinSala')?.motivo, 'llena');
  hoguera.puerta.cerrar();
  await sobra.hola('tele', uno.codigo, 'sobra');
  assert.equal(sobra.vista<VistaTele>().tipo, 'tele');

  await estrella.decir(JSON.stringify({ t: 'ping', relleno: 'x'.repeat(5000) }));
  assert.ok(estrella.cerrado);
  assert.ok(!sobra.cerrado);

  const mudo = m.navegador();
  m.pasar(7000);
  await sobra.decir({ t: 'ping' });
  m.salas.revisarSenal();
  assert.ok(mudo.cerrado);
  assert.ok(!sobra.cerrado);
});

test('reinicio con disco: cada sala vuelve como estaba, en pausa', async (t) => {
  const m = mundo(t);
  const a = await m.familia('Alfa');
  const b = await m.familia('Beta');
  for (const f of [a, b]) {
    await f.empezar();
    await f.arrancarTurno();
  }
  await a.tocar('turno.acertar');
  await a.tocar('turno.acertar');
  await b.tocar('turno.acertar');
  const antes = [a, b].map((f) => ({ puntos: f.estado.puntos, mazo: f.estado.mazo, juega: f.juega }));
  m.reiniciar();
  assert.equal(m.salas.total(), 2);
  for (const [i, f] of [a, b].entries()) {
    const movil = m.navegador();
    await movil.hola(antes[i]!.juega, f.codigo);
    const s = m.salas.partida(f.codigo)!.estado();
    assert.equal(s.fase, 'pausa');
    assert.deepEqual([s.puntos, s.mazo], [antes[i]!.puntos, antes[i]!.mazo]);
    await movil.decir({ t: 'accion', accion: { tipo: 'turno.reanudar' } });
    m.pasar(3000);
    assert.equal(m.salas.partida(f.codigo)!.estado().fase, 'turno');
  }
});

test('reinicio sin disco: la copia cifrada de la tele recupera la sala; una manipulada, no', async (t) => {
  const m = mundo(t);
  const a = await m.familia('Alfa');
  const b = await m.familia('Beta');
  for (const f of [a, b]) {
    await f.empezar();
    await f.arrancarTurno();
    await f.tocar('turno.acertar');
    await f.tocar('turno.pasar');
  }
  m.pasar(5000); // la copia se renueva cada segundo con el reloj en marcha
  const copia = a.tele.ultimo('copia')!.datos;
  const ajena = b.tele.ultimo('copia')!.datos;
  for (const n of [a.moviles.estrella, a.moviles.hoguera]) assert.equal(n.ultimo('copia'), undefined, 'solo la tele');
  const claro = Buffer.from(copia, 'base64').toString('latin1');
  assert.ok(!claro.includes('palabras') && !claro.includes('Alfa'), 'la copia va cifrada');
  for (const p of a.estado.palabras) assert.ok(!claro.includes(Buffer.from(p.texto).toString('latin1')));
  const antes = { puntos: a.estado.puntos, mazo: a.estado.mazo, juega: a.juega, restanteMs: a.estado.finEn! - m.ahora };

  const intentar = async (datos: string, sala = a.codigo) => {
    const tele = m.navegador();
    await tele.hola('tele', sala);
    assert.equal(tele.ultimo('sinSala')?.motivo, 'desconocida');
    await tele.decir({ t: 'sala.restaurar', sala, copia: datos });
    return tele;
  };
  const rechazada = async (datos: string, sala?: string) => {
    const tele = await intentar(datos, sala);
    assert.equal(tele.ultimo('sala'), undefined);
    assert.equal(tele.ultimo('sinSala')?.motivo, 'desconocida');
    assert.equal(m.salas.total(), 0);
  };

  m.reiniciar({ sinDisco: true, clave: 'otra clave' });
  await rechazada(copia);
  m.reiniciar({ sinDisco: true });
  const tocada = Buffer.from(copia, 'base64');
  tocada[tocada.length - 5]! ^= 1;
  await rechazada(tocada.toString('base64'));
  await rechazada(Buffer.from(copia, 'base64').subarray(0, 40).toString('base64'));
  await rechazada('');
  await rechazada(ajena); // la de Beta con el código de Alfa
  await rechazada(copia, b.codigo);

  const movil = m.navegador();
  await movil.hola(antes.juega, a.codigo);
  assert.equal(movil.ultimo('sinSala')?.motivo, 'desconocida');

  const tele = await intentar(copia);
  assert.equal(tele.ultimo('sala')?.sala, a.codigo);
  await tele.hola('tele', a.codigo);
  await movil.hola(antes.juega, a.codigo);
  const rival = m.navegador();
  await rival.hola(otroEquipo(antes.juega), a.codigo);
  const s = m.salas.partida(a.codigo)!.estado();
  assert.equal(s.fase, 'pausa');
  assert.deepEqual([s.puntos, s.mazo], [antes.puntos, antes.mazo]);
  assert.ok(Math.abs(s.turno!.restanteMs - antes.restanteMs) <= 1000);
  assert.equal(tele.vista<VistaTele>().fase, 'pausa');
  await movil.decir({ t: 'accion', accion: { tipo: 'turno.reanudar' } });
  m.pasar(3000);
  assert.equal(movil.vista().pantalla, 'turno-juega');
  assert.equal(rival.vista().pantalla, 'turno-rival');
  assert.equal(m.salas.partida(b.codigo), undefined, 'Beta no vuelve hasta que lo pida su tele');

  // Pasadas 24 h la copia ya no vale.
  m.reiniciar({ sinDisco: true });
  m.pasar(25 * HORA);
  await rechazada(copia);
});

test('sin CLAVE_RESPALDO no hay copia', async (t) => {
  const m = mundo(t, { clave: undefined });
  const a = await m.familia('Alfa');
  await a.empezar();
  assert.equal(a.tele.ultimo('copia'), undefined);
});

test('una sala rota no arrastra a las demás', async (t) => {
  const m = mundo(t);
  const a = await m.familia('Alfa');
  const b = await m.familia('Beta');
  for (const f of [a, b]) await f.empezar();
  a.tele.vigilar = () => { throw new Error('socket roto'); };
  await a.arrancarTurno();
  await b.arrancarTurno();
  assert.equal(b.tele.vista<VistaTele>().fase, 'turno');

  m.salas.parar();
  for (const f of ['partida.json', 'partida.anterior.json']) writeFileSync(join(m.dir, 'salas', a.codigo, f), '{"version":1');
  m.reiniciar();
  writeFileSync(join(m.dir, 'salas', a.codigo, 'partida.json'), '{"version":1');
  const rota = m.navegador();
  await rota.hola('tele', a.codigo);
  assert.equal(rota.ultimo('sinSala')?.motivo, 'desconocida');
  const sana = m.navegador();
  await sana.hola('tele', b.codigo);
  assert.equal(sana.vista<VistaTele>().fase, 'pausa');
  assert.ok(readFileSync(join(m.dir, 'salas', b.codigo, 'partida.json'), 'utf8').includes('Beta'));
});

test('ir probando códigos corta el socket y veta la IP; insistir en el mismo no', async (t) => {
  const m = mundo(t, { limites: { fallosPorSocket: 3, fallosPorIp: 5 } });
  const real = await m.familia('Alfa');
  const movil = m.navegador('2.2.2.2');
  for (let i = 0; i < 20; i++) await movil.hola('estrella', 'ZZZZZZ');
  assert.equal(movil.cerrado, false, 'un móvil que reintenta su sala caducada no molesta');
  const curioso = m.navegador('3.3.3.3');
  for (const c of ['AAAAAA', 'BBBBBB', 'CCCCCC', 'DDDDDD']) await curioso.hola('estrella', c);
  assert.equal(curioso.cerrado, true);
  const otro = m.navegador('3.3.3.3');
  await otro.hola('estrella', 'EEEEEE');
  await otro.hola('estrella', real.codigo);
  assert.equal(otro.cerrado, true, 'vetada: ni siquiera un acierto');
  assert.equal(otro.ultimo('vista'), undefined);
});

// ---------- Sin tablero: dos móviles y ninguna tele ----------

type Mundo = ReturnType<typeof mundo>;

/** Como la portada de un móvil: crea la sala y entran los dos. */
async function pareja(m: Mundo) {
  const portada = m.navegador();
  await portada.hola('tele');
  await portada.decir({ t: 'sala.crear', sinTablero: true });
  const codigo = portada.ultimo('sala')!.sala;
  portada.puerta.cerrar();
  const moviles = {} as Record<Equipo, ReturnType<Mundo['navegador']>>;
  /** El rival no recibe ni una palabra sin acertar (la copia va cifrada). */
  const vigilar = (e: Equipo) => {
    moviles[e].vigilar = (msg) => {
      const s = m.salas.partida(codigo)?.estado();
      if (!s || (s.turno?.equipo === e && s.fase !== 'final')) return;
      const json = JSON.stringify(msg);
      for (const p of s.palabras)
        if (!s.acertadasRonda.includes(p.id)) assert.ok(!json.includes(JSON.stringify(p.texto)), `fuga a ${e}: ${p.texto}`);
    };
  };
  for (const e of EQUIPOS) {
    moviles[e] = m.navegador();
    vigilar(e);
    await moviles[e].hola(e, codigo);
  }
  const p = {
    codigo, moviles,
    get estado() { return m.salas.partida(codigo)!.estado(); },
    get juega(): Equipo { return p.estado.turno!.equipo; },
    async hacer(accion: Accion, equipo: Equipo) {
      m.pasar(400);
      await moviles[equipo].decir({ t: 'accion', accion });
      invariantes(p.estado);
    },
    async empezar() {
      await p.hacer({ tipo: 'apuntar.reclamar' }, 'estrella');
      for (let i = 0; i < 6; i++) await p.hacer({ tipo: 'jugador.anadir', nombre: `Persona ${i}` }, 'estrella');
      await p.hacer({ tipo: 'config', cartas: 20 }, 'estrella');
      await p.hacer({ tipo: 'jugadores.listo' }, 'estrella');
      await p.hacer({ tipo: 'partida.empezar' }, 'estrella');
    },
    async arrancarTurno() {
      if (p.estado.fase === 'explicacion') await p.hacer({ tipo: 'ronda.entendido' }, p.juega);
      await p.hacer({ tipo: 'turno.empezar' }, p.juega);
      m.pasar(3000);
      assert.equal(p.estado.fase, 'turno');
    },
    acertar: () => p.hacer({ tipo: 'turno.acertar', seq: p.estado.turno!.seq }, p.juega),
  };
  return p;
}

test('sin tablero: enlaces y copia en los dos móviles, partida entera y el dato se conserva', async (t) => {
  const m = mundo(t);
  const p = await pareja(m);
  assert.equal(p.estado.sinTablero, true);
  for (const e of EQUIPOS) {
    const v = p.moviles[e].vista();
    assert.equal(v.sinTablero, true);
    for (const otro of EQUIPOS) {
      assert.equal(v.enlaces![otro].url, `https://campanitas.test/s/${p.codigo}/m/${otro}?sinTablero`);
      assert.match(v.enlaces![otro].qr, /^data:image\/png/);
    }
    assert.ok(p.moviles[e].ultimo('copia'), `copia a ${e}`);
  }

  // El relevado deja de recibir copia; quien toma el puesto, la recibe.
  const viejo = p.moviles.hoguera;
  const nuevo = m.navegador();
  await nuevo.hola('hoguera', p.codigo, 'hoguera-2');
  assert.ok(nuevo.ultimo('copia'));
  p.moviles.hoguera = nuevo;
  const recibidos = viejo.recibidos.length;

  await p.empezar();
  await p.arrancarTurno();
  await p.acertar();
  assert.equal(viejo.recibidos.length, recibidos);
  while (p.estado.fase !== 'final') {
    if (p.estado.fase === 'resumen') await p.hacer({ tipo: 'resumen.confirmar' }, p.juega);
    else if (p.estado.fase !== 'turno') await p.arrancarTurno();
    else await p.acertar();
  }
  assert.equal(p.moviles.estrella.vista().pantalla, 'final');
  await p.hacer({ tipo: 'partida.otra' }, 'estrella');
  assert.equal(p.estado.sinTablero, true);
  await p.hacer({ tipo: 'partida.reiniciar' }, 'estrella');
  assert.equal(p.estado.sinTablero, true);

  m.reiniciar();
  const vuelve = m.navegador();
  await vuelve.hola('estrella', p.codigo);
  assert.equal(vuelve.vista().sinTablero, true);
  assert.ok(vuelve.vista().enlaces);
});

test('con tablero: los móviles no reciben enlaces ni copia, aunque haya copia en la sala', async (t) => {
  const m = mundo(t);
  const a = await m.familia('Alfa');
  await a.empezar();
  await a.arrancarTurno();
  assert.ok(a.tele.ultimo('copia'));
  for (const e of EQUIPOS) {
    const v = a.moviles[e].vista();
    assert.equal(v.sinTablero, false);
    assert.equal(v.enlaces, undefined);
    assert.equal(a.moviles[e].ultimo('copia'), undefined);
  }
  const x = m.navegador();
  await x.hola('tele');
  await x.decir({ t: 'sala.crear', sinTablero: 'sí' });
  assert.equal(x.ultimo('sala'), undefined, 'un dato raro no crea nada');
});

test('sin tablero: un móvil restaura la sala tras reiniciar sin disco, también los dos a la vez', async (t) => {
  const m = mundo(t);
  const p = await pareja(m);
  await p.empezar();
  await p.arrancarTurno();
  await p.acertar();
  const vieja = p.moviles.estrella.ultimo('copia')!.datos;
  await p.acertar();
  const nueva = p.moviles.hoguera.ultimo('copia')!.datos;
  const antes = { puntos: p.estado.puntos, mazo: p.estado.mazo, juega: p.juega };

  /** Los dos piden la sala antes de que el otro haya terminado. */
  async function volver(copias: string[]) {
    m.reiniciar({ sinDisco: true });
    const nav = [m.navegador(), m.navegador()];
    for (const [i, e] of EQUIPOS.entries()) {
      await nav[i]!.hola(e, p.codigo);
      assert.equal(nav[i]!.ultimo('sinSala')?.motivo, 'desconocida');
    }
    await Promise.all(copias.map((copia, i) => nav[i]!.decir({ t: 'sala.restaurar', sala: p.codigo, copia })));
    for (const [i] of copias.entries()) assert.equal(nav[i]!.ultimo('sala')?.sala, p.codigo);
    for (const [i, e] of EQUIPOS.entries()) await nav[i]!.hola(e, p.codigo);
    assert.equal(m.salas.total(), 1);
    return nav;
  }

  // Uno solo.
  let nav = await volver([nueva]);
  assert.equal(p.estado.fase, 'pausa');
  assert.equal(p.estado.sinTablero, true);
  assert.deepEqual([p.estado.puntos, p.estado.mazo], [antes.puntos, antes.mazo]);
  assert.deepEqual(nav.map((n) => n.vista().pantalla), ['pausa', 'pausa']);

  // Los dos, con la vieja delante y detrás: gana la nueva.
  for (const copias of [[vieja, nueva], [nueva, vieja], [nueva, nueva]]) {
    nav = await volver(copias);
    assert.deepEqual([p.estado.puntos, p.estado.mazo], [antes.puntos, antes.mazo]);
    assert.deepEqual(nav.map((n) => n.vista().revision), [p.estado.revision, p.estado.revision]);
  }

  // Ya se está jugando: una copia que llega tarde no pisa nada.
  nav = await volver([vieja]);
  p.moviles.estrella = nav[0]!;
  p.moviles.hoguera = nav[1]!;
  await p.hacer({ tipo: 'turno.reanudar' }, p.juega);
  const revision = p.estado.revision;
  const tarde = m.navegador();
  await tarde.decir({ t: 'sala.restaurar', sala: p.codigo, copia: nueva });
  assert.equal(tarde.ultimo('sala')?.sala, p.codigo);
  assert.equal(p.estado.revision, revision);
});

test('una partida guardada sin el dato es con tablero', async (t) => {
  const m = mundo(t);
  const a = await m.familia('Alfa');
  await a.empezar();
  m.salas.parar();
  for (const f of ['partida.json', 'partida.anterior.json']) {
    const ruta = join(m.dir, 'salas', a.codigo, f);
    const { sinTablero, ...viejo } = JSON.parse(readFileSync(ruta, 'utf8'));
    assert.equal(sinTablero, false);
    writeFileSync(ruta, JSON.stringify(viejo));
  }
  m.reiniciar();
  const movil = m.navegador();
  await movil.hola('estrella', a.codigo);
  assert.equal(movil.vista().sinTablero, false);
  assert.equal(movil.vista().enlaces, undefined);
  assert.equal(movil.ultimo('copia'), undefined);
  assert.equal(m.salas.partida(a.codigo)!.estado().sinTablero, false);
});
