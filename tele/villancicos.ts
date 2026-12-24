// Melodías tradicionales de dominio público, contrastadas con partitura:
//  - «Noche de paz» (F. X. Gruber): LilyPond del artículo «Silent Night» de Wikipedia (versión actual), en re.
//  - «Adeste fideles»: LilyPond del artículo «O Come, All Ye Faithful» de Wikipedia, con su línea de bajo, en sol.
//  - «Campana sobre campana»: partitura y MIDI de flutetunes.com («Campanas de Belén»), que coinciden, en sol.
//  - «Los peces en el río»: partitura publicada en portal.edu.gva.es (CEIP, arreglo para trompeta), en la menor.
// Los acordes de acompañamiento de las tres sin bajo escrito son un arreglo nuestro y discreto.
// Formato: «NOTA:duración» en tiempos; R es silencio; «|» separa compases.

export interface Villancico {
  nombre: string;
  /** Segundos que dura un tiempo. */
  tiempo: number;
  /** Tiempos de cada compás (el primero puede ser anacrusa). */
  compas: number;
  anacrusa?: number;
  melodia: string;
  /** Línea de bajo: notas sueltas, o acordes (La2+Do3+Mi3 como A2+C3+E3). */
  bajo: string;
}

const G = 'G2+B3+D4', D = 'D3+F#3+A3', C = 'C3+E3+G3';
const acordes = (lista: [string, number][]) => lista.map(([a, d]) => `${a}:${d}`).join(' ');

const NOCHE_D = 'D3+F#3+A3', NOCHE_A = 'A2+C#3+G3', NOCHE_G = 'G2+B2+D3';
const PECES_AM = 'A2+C3+E3', PECES_E = 'E2+G#2+D3', PECES_DM = 'D3+F3+A3';

const PECES_ESTROFA: [string, number][] = [
  [PECES_AM, 2], [PECES_AM, 2], [PECES_E, 2], [PECES_E, 2], [PECES_DM, 2], [PECES_DM, 2], [PECES_AM, 2], [PECES_AM, 2],
];
const PECES_ESTRIBILLO: [string, number][] = [
  [PECES_AM, 2], [PECES_AM, 2], [PECES_DM, 2], [PECES_E, 2], [PECES_DM, 2], [PECES_E, 2], [PECES_E, 2], [PECES_AM, 2],
];

export const VILLANCICOS: Villancico[] = [
  {
    nombre: 'Campana sobre campana',
    tiempo: 60 / 112,
    compas: 4,
    melodia: `
      G4:1 G4:.5 G4:.5 G4:1 F#4:.5 G4:.5 | A4:1.5 F#4:.5 D4:2 | A4:1 A4:.5 B4:.5 C5:1 B4:.5 A4:.5 | B4:1.5 A4:.5 G4:2 |
      G4:1 G4:.5 G4:.5 G4:1 F#4:.5 G4:.5 | A4:1.5 F#4:.5 D4:2 | A4:1 A4:.5 B4:.5 C5:1 B4:.5 A4:.5 | G4:1 R:.5 B4:.5 D5:1 R:.5 D5:.5 |
      E5:.5 D5:.5 C5:.5 E5:.5 D5:1 R:.5 D5:.5 | E5:.5 D5:.5 E5:.5 F#5:.5 G5:.5 D5:.5 B4:.5 E5:.5 | D5:.5 C5:.5 B4:.5 A4:.5 G4:1 R:1 |
      B4:1.5 C5:.5 B4:.5 A4:.5 G4:1 | D5:1.5 E5:.5 D5:.5 C5:.5 B4:1 | D5:1.5 D5:.5 C#5:1.5 A4:.5 | D5:1.5 C5:.5 B4:.5 A4:.5 G4:1 |
      B4:1.5 C5:.5 B4:.5 A4:.5 G4:1 | D5:1.5 E5:.5 D5:.5 C5:.5 B4:1 | D5:1.5 D5:.5 C#5:1.5 A4:.5 | D5:1.5 C5:.5 B4:.5 A4:.5 G4:.5 B4:.5 |
      D5:1 R:.5 D5:.5 E5:.5 D5:.5 C5:.5 E5:.5 | D5:1 R:.5 D5:.5 E5:.5 D5:.5 E5:.5 F#5:.5 | G5:.5 D5:.5 B4:.5 E5:.5 D5:.5 C5:.5 B4:.5 A4:.5 | G4:1 R:1`,
    bajo: acordes([
      [G, 4], [D, 4], [D, 4], [G, 4], [G, 4], [D, 4], [D, 4], [G, 4],
      [C, 2], [G, 2], [C, 2], [G, 2], [D, 2], [G, 2],
      [G, 4], [G, 4], [D, 4], [D, 2], [G, 2], [G, 4], [G, 4], [D, 4], [D, 2], [G, 2],
      [G, 2], [C, 2], [G, 2], [C, 2], [G, 2], [D, 2], [G, 2],
    ]),
  },
  {
    nombre: 'Noche de paz',
    tiempo: 0.4,
    compas: 6,
    melodia: `
      A4:1.5 B4:.5 A4:1 F#4:3 | A4:1.5 B4:.5 A4:1 F#4:3 | E5:2 E5:1 C#5:3 | D5:2 D5:1 A4:3 |
      B4:2 B4:1 D5:1.5 C#5:.5 B4:1 | A4:1.5 B4:.5 A4:1 F#4:3 | B4:2 B4:1 D5:1.5 C#5:.5 B4:1 | A4:1.5 B4:.5 A4:1 F#4:3 |
      E5:2 E5:1 G5:1.5 E5:.5 C#5:1 | D5:3 F#5:2 R:1 | D5:1.5 A4:.5 F#4:1 A4:1.5 G4:.5 E4:1 | D4:5 R:1`,
    bajo: acordes([
      [NOCHE_D, 6], [NOCHE_D, 6], [NOCHE_A, 6], [NOCHE_D, 6], [NOCHE_G, 6], [NOCHE_D, 6], [NOCHE_G, 6], [NOCHE_D, 6],
      [NOCHE_A, 6], [NOCHE_D, 6], [NOCHE_D, 3], [NOCHE_A, 3], [NOCHE_D, 6],
    ]),
  },
  {
    nombre: 'Los peces en el río',
    tiempo: 60 / 100,
    compas: 2,
    melodia: `
      C5:1 C5:.5 C5:.5 | C5:1 B4:.5 A4:.5 | B4:.5 A4:.5 B4:.5 G#4:.5 | E4:1 R:1 |
      D5:1 D5:.5 D5:.5 | D5:1 C5:.5 B4:.5 | C5:.5 B4:.5 C5:.5 B4:.5 | A4:1 R:1 |
      C5:1 C5:.5 C5:.5 | C5:1 B4:.5 A4:.5 | B4:.5 A4:.5 B4:.5 G#4:.5 | E4:1 R:1 |
      D5:1 D5:.5 D5:.5 | D5:1 C5:.5 B4:.5 | C5:.5 B4:.5 C5:.5 B4:.5 | A4:1 R:.5 A4:.25 B4:.25 |
      C5:.5 B4:.5 C5:.5 B4:.5 | C5:.5 C5:.5 R:.5 C5:.5 | D5:.5 C5:.5 D5:.5 C5:.5 | B4:.5 B4:.5 R:.5 B4:.25 C5:.25 |
      D5:.5 C5:.5 D5:.5 C5:.5 | B4:.5 B4:.5 R:.5 A4:.5 | G#4:.5 A4:.5 B4:.5 C5:.5 | A4:.5 A4:.5 R:1 |
      C5:1 C5:.5 B4:.5 | C5:.5 C5:.5 R:.5 C5:.5 | D5:.5 C5:.5 D5:.5 C5:.5 | B4:1 R:.5 B4:.25 C5:.25 |
      D5:.5 C5:.5 D5:.5 C5:.5 | B4:.5 B4:.5 R:.5 A4:.5 | G#4:.5 A4:.5 B4:.5 C5:.5 | A4:1.5 R:.5`,
    bajo: acordes([...PECES_ESTROFA, ...PECES_ESTROFA, ...PECES_ESTRIBILLO, ...PECES_ESTRIBILLO]),
  },
  {
    nombre: 'Adeste fideles',
    tiempo: 60 / 90,
    compas: 4,
    anacrusa: 1,
    melodia: `
      G4:1 | G4:2 D4:1 G4:1 | A4:2 D4:2 | B4:1 A4:1 B4:1 C5:1 | B4:2 A4:1 G4:1 |
      G4:2 F#4:1 E4:1 | F#4:1 G4:1 A4:1 B4:1 | F#4:2 E4:1.5 D4:.5 | D4:4 |
      D5:2 C5:1 B4:1 | C5:2 B4:2 | A4:1 B4:1 G4:1 A4:1 | F#4:2 D4:1 G4:1 |
      G4:1 F#4:1 G4:1 A4:1 | G4:2 D4:1 B4:1 | B4:1 A4:1 B4:1 C5:1 | B4:2 A4:1 B4:1 |
      C5:1 B4:1 A4:1 G4:1 | F#4:2 G4:1 C5:1 | B4:2 A4:1.5 G4:.5 | G4:4`,
    // Voz de bajo de la misma partitura.
    bajo: `
      G3:1 | G3:2 G3:1 G3:1 | G3:2 F#3:2 | G3:1 F#3:1 G3:1 C3:1 | D3:2 D3:1 E3:1 |
      E3:2 D3:1 A2:1 | D3:1 B2:1 F#2:1 G2:1 | A2:3.5 D3:.5 | D3:4 |
      B3:2 A3:1 G3:1 | A3:2 G3:2 | F#3:1 G3:1 E3:1 C3:1 | D3:2 D3:1 R:1 |
      R:4 | R:4 | R:4 | R:3 G3:1 |
      A3:1 G3:1 F#3:1 E3:1 | D3:1 C3:1 B2:1 C3:1 | D3:3.5 G2:.5 | G2:4`,
  },
];

export interface Nota { en: number; dura: number; midi: number[] }

const SEMITONO: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export function midiDe(nota: string): number {
  const m = /^([A-G])(#?)(\d)$/.exec(nota);
  if (!m) throw new Error(`Nota ilegible: ${nota}`);
  return 12 * (Number(m[3]) + 1) + SEMITONO[m[1]!]! + (m[2] ? 1 : 0);
}

/** Notas con su comienzo en tiempos; los silencios solo avanzan. */
export function leer(partitura: string): { notas: Nota[]; total: number } {
  let en = 0;
  const notas: Nota[] = [];
  for (const trozo of partitura.split(/\s+/)) {
    if (!trozo || trozo === '|') continue;
    const [alturas, d] = trozo.split(':');
    const dura = Number(d);
    if (alturas !== 'R') notas.push({ en, dura, midi: alturas!.split('+').map(midiDe) });
    en += dura;
  }
  return { notas, total: en };
}
