// Banco de pruebas: la partida real con reloj, azar, disco y enlaces de mentira.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validarBaraja } from '../compartido/baraja-tipos.ts';
import { EQUIPOS, otroEquipo, type Equipo } from '../compartido/constantes.ts';
import { estadoInicial, restaurar } from '../compartido/maquina.ts';
import type { MensajeServidor } from '../compartido/mensajes.ts';
import type { Accion, Estado } from '../compartido/tipos.ts';
import type { ConexionTele, VistaMovil } from '../compartido/vistas.ts';
import { crearPartida, type Enlace, type Partida } from './partida.ts';

export const baraja = validarBaraja(JSON.parse(readFileSync(new URL('../baraja.json', import.meta.url), 'utf8')));
const conexion: ConexionTele = {
  enlaces: { estrella: { url: 'e', qr: 'qe' }, hoguera: { url: 'h', qr: 'qh' } },
  ips: ['10.0.0.1'], ip: '10.0.0.1', publica: false,
};

export function semilla(n: number) {
  let x = (n % 2147483646) + 1;
  return () => ((x = (x * 48271) % 2147483647) - 1) / 2147483646;
}

export interface Falso extends Enlace {
  nombre: string;
  recibidos: MensajeServidor[];
  cerrado: boolean;
}

export function banco(n = 1) {
  const azar = semilla(n);
  let ahora = 1_000_000;
  let citas: { en: number; fn: () => void }[] = [];
  let disco = JSON.stringify(estadoInicial());
  /** Mensajes a la tele y al móvil que no juega ya comprobados. */
  const revisados = { total: 0 };
  let partida: Partida;

  /** Ni la tele ni el rival reciben una palabra que no esté acertada en esta ronda. */
  function vigilar(quien: Equipo | 'tele', m: MensajeServidor) {
    const s = partida.estado();
    if (quien !== 'tele' && s.turno?.equipo === quien && s.fase !== 'final') return;
    revisados.total++;
    const json = JSON.stringify(m);
    const acertadas = new Set(s.acertadasRonda);
    for (const p of s.palabras)
      if (!acertadas.has(p.id)) assert.ok(!json.includes(JSON.stringify(p.texto)), `fuga a ${quien} en ${s.fase}: ${p.texto}`);
  }

  function crear(estado: Estado) {
    partida = crearPartida({
      estado, baraja, compilacion: 'prueba',
      ahora: () => ahora,
      azar,
      programar: (fn, ms) => {
        const cita = { en: ahora + ms, fn };
        citas.push(cita);
        return () => { citas = citas.filter((c) => c !== cita); };
      },
      guardar: (s) => { disco = JSON.stringify(s); },
      conexion: () => conexion,
      cambiarIp: () => {},
    });
  }
  crear(estadoInicial());

  function enlace(nombre: string, quien: Equipo | 'tele'): Falso {
    const e: Falso = {
      nombre, recibidos: [], cerrado: false,
      enviar: (m) => { vigilar(quien, m); e.recibidos.push(structuredClone(m)); if (e.recibidos.length > 40) e.recibidos.shift(); },
      cerrar: () => { e.cerrado = true; },
    };
    return e;
  }
  const mandar = (e: Enlace, m: unknown) => partida.recibir(e, JSON.stringify(m));

  let numero = 0;
  function movil(equipo: Equipo, clienteId = `${equipo}-${++numero}`, extra: object = {}): Falso {
    const e = enlace(clienteId, equipo);
    mandar(e, { t: 'hola', protocolo: 1, rol: 'movil', equipo, clienteId, ...extra });
    return e;
  }
  function tele(): Falso {
    const e = enlace('tele', 'tele');
    mandar(e, { t: 'hola', protocolo: 1, rol: 'tele', clienteId: `tele-${++numero}` });
    return e;
  }

  const b = {
    azar,
    revisados,
    moviles: {} as Record<Equipo, Falso>,
    tele: null as unknown as Falso,
    get partida() { return partida; },
    get estado() { return partida.estado(); },
    get ahora() { return ahora; },
    get disco(): Estado { return JSON.parse(disco); },
    movil,
    nuevaTele: tele,
    mandar,
    pasar(ms: number) {
      const fin = ahora + ms;
      for (;;) {
        const c = citas.filter((x) => x.en <= fin).sort((x, y) => x.en - y.en)[0];
        if (!c) break;
        citas = citas.filter((x) => x !== c);
        ahora = Math.max(ahora, c.en);
        c.fn();
      }
      ahora = fin;
    },
    conectar() {
      b.tele = tele();
      for (const e of EQUIPOS) b.moviles[e] = movil(e);
    },
    hacer(accion: Accion, equipo: Equipo, espera = 400) {
      b.pasar(espera);
      mandar(b.moviles[equipo], { t: 'accion', accion });
      invariantes(partida.estado());
    },
    /** Apaga el servidor sin avisar y arranca otro con lo que hubiera en disco. */
    reiniciar() {
      citas = [];
      const s = restaurar(JSON.parse(disco));
      crear(s.turno ? { ...s, turno: { ...s.turno, ultimaPulsacion: 0 } } : s);
      b.conectar();
    },
    empezar(jugadores = 6, cartas: 40 | 60 = 40, segundos: 30 | 40 | 60 = 40) {
      b.conectar();
      b.hacer({ tipo: 'apuntar.reclamar' }, 'estrella');
      for (let i = 0; i < jugadores; i++) b.hacer({ tipo: 'jugador.anadir', nombre: `Persona ${i}` }, 'estrella');
      b.hacer({ tipo: 'config', cartas, segundos }, 'estrella');
      b.hacer({ tipo: 'jugadores.listo' }, 'estrella');
      b.hacer({ tipo: 'partida.empezar' }, 'estrella');
    },
    get juega(): Equipo { return partida.estado().turno!.equipo; },
    arrancarTurno(): Equipo {
      const e = b.juega;
      if (b.estado.fase === 'explicacion') b.hacer({ tipo: 'ronda.entendido' }, e);
      b.hacer({ tipo: 'turno.empezar' }, e);
      b.pasar(3000);
      assert.equal(b.estado.fase, 'turno');
      return e;
    },
    tocar(tipo: 'turno.acertar' | 'turno.pasar' | 'turno.deshacer', espera = 400) {
      b.hacer({ tipo, seq: b.estado.turno!.seq }, b.juega, espera);
    },
    confirmar() { b.hacer({ tipo: 'resumen.confirmar' }, b.juega); },
    vista(equipo: Equipo): VistaMovil {
      const m = b.moviles[equipo].recibidos.findLast((x) => x.t === 'vista');
      assert.ok(m?.t === 'vista' && m.vista.tipo === 'movil');
      return m.vista;
    },
    otro: otroEquipo,
  };
  return b;
}

/** Ninguna palabra se pierde ni se duplica y el marcador cuadra con las rondas jugadas. */
export function invariantes(s: Estado) {
  assert.ok(s.puntos.estrella >= 0 && s.puntos.hoguera >= 0);
  if (!s.palabras.length) return;
  const todas = [...s.mazo, ...s.acertadasRonda].sort((a, b) => a - b);
  assert.deepEqual(todas, s.palabras.map((p) => p.id), 'palabras perdidas o duplicadas');
  assert.equal(s.puntos.estrella + s.puntos.hoguera, (s.ronda - 1) * s.palabras.length + s.acertadasRonda.length, 'marcador');
}
