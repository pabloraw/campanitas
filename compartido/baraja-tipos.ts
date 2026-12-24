// Formato de baraja.json. El archivo lo lee SOLO el servidor: no importarlo desde tele/ ni movil/.
import { MAX_CARTAS, MIN_CARTAS, PASO_CARTAS } from './constantes.ts';

export interface Baraja { categorias: { nombre: string; palabras: string[] }[] }
export interface Palabra { id: number; texto: string; categoria: string }

/** Mayor tamaño de partida posible: el mismo número de cada categoría, en múltiplos de 4 y sin pasar de MAX_CARTAS. */
export function maxCartas(b: Baraja): number {
  const menor = Math.min(...b.categorias.map((c) => c.palabras.length));
  return Math.min(MAX_CARTAS, Math.floor((menor * b.categorias.length) / PASO_CARTAS) * PASO_CARTAS);
}

/** Valida el JSON y devuelve la baraja limpia. Lanza un Error con un mensaje para una persona. */
export function validarBaraja(datos: unknown): Baraja {
  const cats = (datos as Baraja | null)?.categorias;
  if (!Array.isArray(cats) || cats.length === 0) throw new Error('baraja.json: falta la lista "categorias".');
  const vistas = new Set<string>();
  const categorias = cats.map((c) => {
    if (typeof c?.nombre !== 'string' || !Array.isArray(c.palabras))
      throw new Error('baraja.json: cada categoría necesita "nombre" y "palabras".');
    const palabras: string[] = [];
    for (const p of c.palabras) {
      if (typeof p !== 'string') throw new Error(`baraja.json: en «${c.nombre}» hay algo que no es un texto.`);
      const t = p.trim();
      if (!t || vistas.has(t.toLocaleLowerCase('es'))) continue;
      vistas.add(t.toLocaleLowerCase('es'));
      palabras.push(t);
    }
    return { nombre: c.nombre, palabras };
  });
  const baraja = { categorias };
  if (maxCartas(baraja) < MIN_CARTAS)
    throw new Error(`baraja.json: con ${categorias.length} categorías hacen falta al menos ${Math.ceil(MIN_CARTAS / categorias.length)} palabras distintas en cada una.`);
  return baraja;
}
