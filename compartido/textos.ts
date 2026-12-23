import type { Equipo, Ronda } from './constantes.ts';

export const NOMBRE_EQUIPO: Record<Equipo, string> = {
  estrella: 'Pastores de la estrella',
  hoguera: 'Pastores de la hoguera',
};

export const REGLAS: Record<Ronda, { titulo: string; regla: string }> = {
  1: { titulo: 'Describir', regla: 'Describe lo que pone sin decir ninguna de sus palabras.' },
  2: { titulo: 'Una sola palabra', regla: 'Da como pista una sola palabra, y nada más.' },
  3: { titulo: 'Mímica', regla: 'Solo gestos: sin hablar, sin hacer ruidos y sin señalar cosas.' },
};
