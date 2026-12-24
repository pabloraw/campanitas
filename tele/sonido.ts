// Todos los sonidos se sintetizan aquí con Web Audio. Sin archivos y sin voces.
let ctx: AudioContext | null = null;
let salida: GainNode;

export function activarSonido(): void {
  // En iPhone, que suene aunque el interruptor de silencio esté puesto.
  const sesion = (navigator as { audioSession?: { type: string } }).audioSession;
  if (sesion) sesion.type = 'playback';
  if (!ctx) {
    ctx = new AudioContext();
    const compresor = ctx.createDynamicsCompressor();
    compresor.connect(ctx.destination);
    salida = ctx.createGain();
    salida.gain.value = 0.8;
    salida.connect(compresor);
  }
  void ctx.resume();
}

export const sonidoActivo = (): boolean => ctx?.state === 'running';

/** Para la música de fondo: comparte contexto, volumen general y compresor. */
export const contextoSonido = (): { ctx: AudioContext; salida: GainNode } | null =>
  ctx && ctx.state === 'running' ? { ctx, salida } : null;

/** Tono con ataque corto y caída exponencial. */
function tono(frec: number, vol: number, dura: number, cuando = 0, tipo: OscillatorType = 'sine', frecFinal?: number) {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime + cuando;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = tipo;
  osc.frequency.setValueAtTime(frec, t);
  if (frecFinal) osc.frequency.exponentialRampToValueAtTime(frecFinal, t + dura);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dura);
  osc.connect(g).connect(salida);
  osc.start(t);
  osc.stop(t + dura + 0.05);
}

/** Campana: parciales inarmónicos, cada uno con su caída. */
function campana(base: number, vol: number, dura: number, parciales: [number, number, number][], cuando = 0) {
  for (const [razon, v, d] of parciales) tono(base * razon, vol * v, dura * d, cuando);
}

const CAMPANITA: [number, number, number][] = [[1, 1, 1], [1.006, 0.5, 0.9], [2.76, 0.42, 0.55], [5.4, 0.2, 0.3], [8.93, 0.07, 0.18]];
const GRAVE: [number, number, number][] = [[0.5, 0.55, 1], [1, 1, 0.8], [1.19, 0.6, 0.65], [1.5, 0.35, 0.5], [2, 0.45, 0.45], [2.67, 0.2, 0.3], [4.1, 0.1, 0.18]];
// Escala pentatónica: cada acierto suena un poco distinto y siempre afinado.
const NOTAS = [1, 1.122, 1.26, 1.498, 1.682];
let ultimaNota = 0;

export function campanita(): void {
  ultimaNota = (ultimaNota + 1 + Math.floor(Math.random() * 3)) % NOTAS.length;
  const f = 1046 * NOTAS[ultimaNota]!;
  campana(f, 0.28, 1.6, CAMPANITA);
  campana(f * 1.5, 0.1, 1, CAMPANITA, 0.09);
}

export function campanaFin(): void {
  campana(294, 0.34, 4.5, GRAVE);
  campana(294, 0.18, 3.5, GRAVE, 1.1);
}

export function pase(): void {
  tono(520, 0.12, 0.22, 0, 'sine', 330);
  tono(390, 0.09, 0.28, 0.08, 'sine', 250);
}

export function retroceso(): void {
  tono(440, 0.1, 0.18, 0, 'triangle', 300);
}

export function tic(fuerte = false): void {
  tono(fuerte ? 880 : 660, fuerte ? 0.2 : 0.14, fuerte ? 0.35 : 0.16, 0, 'triangle');
}

export function aviso(): void {
  tono(700, 0.05, 0.09, 0, 'triangle');
}

export function suave(): void {
  campana(784, 0.12, 1.2, CAMPANITA);
}

export function repique(): void {
  const melodia = [1, 1.26, 1.498, 2, 1.498, 2, 2.52, 2, 1.498, 1.26, 1.498, 2];
  melodia.forEach((n, i) => campana(523 * n, 0.17, 2.2, CAMPANITA, i * 0.27));
  melodia.forEach((n, i) => campana(523 * n, 0.11, 2.2, CAMPANITA, 3.4 + i * 0.3));
  for (const c of [0, 1.6, 3.2, 4.8, 6.6]) campana(262, 0.2, 3.5, GRAVE, c);
  [1, 1.26, 1.498, 2].forEach((n) => campana(523 * n, 0.14, 4, CAMPANITA, 7.1));
}
