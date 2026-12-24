// Geometría de la tele en 1920x1080 (escena.json). Cada figura se coloca con su pivote en (x, y).
import escena from './escena.json' with { type: 'json' };
import type { Equipo } from './constantes.ts';

export const ESCENA = escena;
export interface Punto { x: number; y: number; escala: number }

/**
 * Posición en el camino para `puntos` de `meta`; al llegar a la meta, junto al Niño. Quien no ha
 * llegado solo recorre `pastor.tramo` del camino: se tiene que ver que aún le falta.
 */
export function posicionPastor(equipo: Equipo, puntos: number, meta: number): Punto {
  if (meta > 0 && puntos >= meta) return escena.llegada[equipo];
  const c = escena.caminos[equipo];
  const largos = c.slice(1).map((p, i) => Math.hypot(p.x - c[i]!.x, p.y - c[i]!.y));
  let d = (meta > 0 ? Math.max(0, puntos) / meta : 0) * escena.pastor.tramo * largos.reduce((a, b) => a + b, 0);
  let i = 0;
  while (i < largos.length - 1 && d > largos[i]!) d -= largos[i++]!;
  const a = c[i]!, b = c[i + 1]!, f = Math.min(1, d / largos[i]!);
  return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, escala: a.escala + (b.escala - a.escala) * f };
}
