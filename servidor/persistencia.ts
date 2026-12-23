// Partida en disco: escritura atómica (temporal + rename), copia anterior y archivos dañados apartados.
import { closeSync, copyFileSync, existsSync, fsyncSync, mkdirSync, openSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { EQUIPOS } from '../compartido/constantes.ts';
import type { Estado } from '../compartido/tipos.ts';
import { vistaMovil, vistaTele } from '../compartido/vistas.ts';

const PRINCIPAL = 'partida.json';
const ANTERIOR = 'partida.anterior.json';
const FASES = ['bienvenida', 'apuntando', 'reparto', 'explicacion', 'preparado', 'cuenta', 'turno', 'pausa', 'resumen', 'final'];

export function esEstadoValido(x: unknown): x is Estado {
  try {
    const s = x as Estado;
    if (s?.version !== 1 || !FASES.includes(s.fase)) return false;
    if (![s.revision, s.siguienteJugador, s.siguienteEvento, s.ronda].every(Number.isFinite)) return false;
    if (![s.jugadores, s.palabras, s.mazo, s.acertadasRonda].every(Array.isArray)) return false;
    if (!EQUIPOS.every((e) => Array.isArray(s.equipos[e]) && Number.isFinite(s.puntos[e]) && Number.isFinite(s.rotacion[e]))) return false;
    const ids = new Set(s.palabras.map((p) => p.id));
    if (![...s.mazo, ...s.acertadasRonda].every((id) => ids.has(id))) return false;
    if (['explicacion', 'preparado', 'cuenta', 'turno', 'pausa', 'resumen'].includes(s.fase) && !s.turno) return false;
    if (s.turno && !Array.isArray(s.turno.aciertos)) return false;
    if (s.fase === 'turno' && !s.mazo.length) return false;
    // Si las vistas no se pueden construir, el estado no sirve.
    const env = { ahora: 0, conectados: { estrella: false, hoguera: false }, maxCartas: 60 };
    vistaTele(s, env, { enlaces: { estrella: { url: '', qr: '' }, hoguera: { url: '', qr: '' } }, ips: [], ip: '', publica: false });
    for (const e of EQUIPOS) vistaMovil(s, e, env);
    return true;
  } catch {
    return false;
  }
}

export function cargar(dir: string): { estado: Estado | null; avisos: string[] } {
  const avisos: string[] = [];
  for (const nombre of [PRINCIPAL, ANTERIOR]) {
    const ruta = join(dir, nombre);
    if (!existsSync(ruta)) continue;
    try {
      const datos: unknown = JSON.parse(readFileSync(ruta, 'utf8'));
      if (!esEstadoValido(datos)) throw new Error('contenido no válido');
      if (nombre === ANTERIOR) avisos.push('Se usa la copia anterior de la partida.');
      return { estado: datos, avisos };
    } catch {
      const apartado = `${ruta}.corrupto-${Date.now()}`;
      try { renameSync(ruta, apartado); } catch { /* se sobrescribirá */ }
      avisos.push(`Archivo de partida dañado, apartado en ${apartado}`);
    }
  }
  return { estado: null, avisos };
}

/** `sincronizar: false` (en línea): sin `fsync`, que con muchas salas frenaría a todas. */
export function guardar(dir: string, estado: Estado, sincronizar = true): void {
  mkdirSync(dir, { recursive: true });
  const ruta = join(dir, PRINCIPAL);
  const temporal = `${ruta}.tmp`;
  const fd = openSync(temporal, 'w');
  try {
    writeFileSync(fd, JSON.stringify(estado));
    if (sincronizar) fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
  if (existsSync(ruta)) {
    const copia = join(dir, `${ANTERIOR}.tmp`);
    copyFileSync(ruta, copia);
    renameSync(copia, join(dir, ANTERIOR));
  }
  renameSync(temporal, ruta);
}

/** `--nueva`: la partida guardada no se borra, queda apartada. */
export function descartar(dir: string): void {
  for (const nombre of [PRINCIPAL, ANTERIOR]) {
    const ruta = join(dir, nombre);
    if (existsSync(ruta)) renameSync(ruta, join(dir, nombre.replace('.json', '.descartada.json')));
  }
}
