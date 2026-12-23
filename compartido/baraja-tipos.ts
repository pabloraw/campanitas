// Formato de baraja.json. El archivo lo lee SOLO el servidor: no importarlo desde tele/ ni movil/.
export interface Baraja { categorias: { nombre: string; palabras: string[] }[] }
export interface Palabra { id: number; texto: string; categoria: string }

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
  if (vistas.size < 20) throw new Error('baraja.json: hacen falta al menos 20 palabras distintas.');
  return { categorias };
}
