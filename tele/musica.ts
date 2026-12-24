// Villancicos de fondo, sintetizados como una caja de música. Sin archivos de audio.
// Se programan con un segundo de margen: no se acumulan nodos por larga que sea la partida.
import { contextoSonido } from './sonido.ts';
import { leer, VILLANCICOS } from './villancicos.ts';

export type Ambiente = 'turno' | 'fondo' | 'final' | 'pausa' | 'silencio';

/** Volumen de cada ambiente. Un acierto suena unas diez veces más fuerte que la melodía del turno. */
const NIVEL = { turno: 0.5, fondo: 0.55, final: 1.2 } as const;
const MARGEN = 1;
const CLAVE = 'campanitas.musica';

const PIEZAS = VILLANCICOS.map((v) => ({ ...v, voz: leer(v.melodia), acompana: leer(v.bajo) }));
const ADESTE = PIEZAS.findIndex((p) => p.nombre === 'Adeste fideles');

let apagada = false;
try { apagada = localStorage.getItem(CLAVE) === 'no'; } catch { /* sin almacenamiento */ }

let ambiente: Ambiente = 'silencio';
/** Todo lo programado cuelga de aquí: al cortar, se calla de golpe. */
let bus: GainNode | null = null;
let pieza = 0;
/** Tiempo (en tiempos de la pieza) en el que va la música. */
let posicion = 0;
/** Instante del reloj de audio que corresponde a `posicion` = 0. */
let origen = 0;
let programado = 0;
let enMarcha = false;
let flojo = false;
let turnos = 0;
/** Antes de este instante (performance.now) no empieza nada: en el final, primero el repique. */
let noAntesDe = 0;

const frecuencia = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** Una lámina de caja de música: fundamental, un armónico y el brillo del golpe. */
export function tocarNota(ctx: BaseAudioContext, destino: AudioNode, midi: number, t: number, dura: number, vol: number): void {
  const f = frecuencia(midi);
  const cola = Math.min(2.2, Math.max(0.5, dura + 0.6));
  for (const [razon, v, d] of [[1, 1, 1], [2, 0.22, 0.6], [5.4, 0.05, 0.15]] as const) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.frequency.value = f * razon;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol * v, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + cola * d);
    osc.connect(g).connect(destino);
    osc.onended = () => g.disconnect();
    osc.start(t);
    osc.stop(t + cola * d + 0.05);
  }
}

function programar() {
  const son = contextoSonido();
  if (!son || !bus || !enMarcha) return;
  const hasta = son.ctx.currentTime + MARGEN;
  for (;;) {
    const p = PIEZAS[pieza]!;
    const fin = Math.min(p.voz.total, (hasta - origen) / p.tiempo);
    for (const [voz, vol] of [[p.voz, 0.11], [p.acompana, 0.04]] as const)
      for (const n of voz.notas) {
        if (n.en < programado || n.en >= fin) continue;
        const t = Math.max(son.ctx.currentTime, origen + n.en * p.tiempo);
        for (const midi of n.midi) tocarNota(son.ctx, bus, midi, t, n.dura * p.tiempo, vol / Math.sqrt(n.midi.length));
      }
    programado = Math.max(programado, fin);
    if (fin < p.voz.total) return;
    // Se acaba la pieza: la siguiente entra tras una respiración (en el final se repite «Adeste»).
    origen += p.voz.total * p.tiempo + 1.2;
    if (ambiente !== 'final') pieza = (pieza + 1) % PIEZAS.length;
    programado = 0;
  }
}

/** Calla lo que suena. `fundido` en segundos; 0 es un corte en seco. */
function parar(fundido: number) {
  const son = contextoSonido();
  if (son && enMarcha) posicion = Math.max(0, (son.ctx.currentTime - origen) / PIEZAS[pieza]!.tiempo);
  enMarcha = false;
  if (!bus || !son) return;
  const viejo = bus;
  bus = null;
  const t = son.ctx.currentTime;
  viejo.gain.cancelScheduledValues(t);
  if (fundido > 0) {
    viejo.gain.setValueAtTime(viejo.gain.value, t);
    viejo.gain.linearRampToValueAtTime(0, t + fundido);
  } else viejo.gain.value = 0;
  setTimeout(() => viejo.disconnect(), (fundido + MARGEN) * 1000 + 100);
}

function arrancar(espera = 0.15) {
  const son = contextoSonido();
  if (!son || enMarcha || apagada || ambiente === 'silencio' || ambiente === 'pausa' || performance.now() < noAntesDe) return;
  bus = son.ctx.createGain();
  bus.gain.value = NIVEL[ambiente] * (flojo ? 0.4 : 1);
  bus.connect(son.salida);
  origen = son.ctx.currentTime + espera - posicion * PIEZAS[pieza]!.tiempo;
  programado = posicion;
  enMarcha = true;
  programar();
}

setInterval(() => (enMarcha ? programar() : arrancar()), 200);

/** `seco` corta sin fundido (la campana del final del tiempo suena sola). */
export function ambientar(nuevo: Ambiente, seco = false): void {
  if (nuevo === ambiente) return;
  const antes = ambiente;
  ambiente = nuevo;
  flojo = false;
  noAntesDe = 0;
  parar(seco ? 0 : nuevo === 'pausa' ? 0.15 : 0.6);
  if (nuevo === 'turno' && antes !== 'pausa') {
    // Cada turno, una melodía distinta desde el principio. Tras la pausa sigue donde iba.
    pieza = turnos++ % PIEZAS.length;
    posicion = 0;
  } else if (nuevo === 'final') {
    pieza = ADESTE;
    posicion = 0;
    noAntesDe = performance.now() + 9000;
  } else if (nuevo === 'fondo') posicion = 0;
  // En pausa el reloj está parado: al volver, la cuenta atrás va en silencio.
  if (nuevo !== 'silencio' && nuevo !== 'pausa') arrancar(0.3);
}

/** Últimos segundos y aciertos: la música se agacha para que se oigan. */
export function agachar(si: boolean): void {
  const son = contextoSonido();
  if (si === flojo) return;
  flojo = si;
  if (!son || !bus || ambiente === 'silencio' || ambiente === 'pausa') return;
  bus.gain.setTargetAtTime(NIVEL[ambiente] * (si ? 0.4 : 1), son.ctx.currentTime, 0.08);
}

export const musicaApagada = (): boolean => apagada;
export const ambienteActual = (): Ambiente => ambiente;

export function alternarMusica(): void {
  apagada = !apagada;
  try { localStorage.setItem(CLAVE, apagada ? 'no' : 'si'); } catch { /* da igual */ }
  if (apagada) parar(0.3);
  else arrancar();
}
