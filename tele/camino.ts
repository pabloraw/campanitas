// Las losas de luz de cada camino. Se pintan en un canvas DEBAJO de los pastores, para no taparlos nunca.
import { ESCENA, posicionPastor } from '../compartido/escena.ts';
import { EQUIPOS, type Equipo } from '../compartido/constantes.ts';
import { h } from './dom.ts';

const PASOS = 15;
const TINTE: Record<Equipo, { losa: string; borde: string; brillo: string }> = {
  estrella: { losa: '#2f8cff', borde: '#e8f5ff', brillo: '40,140,255' },
  hoguera: { losa: '#f2571a', borde: '#fff0d6', brillo: '255,90,20' },
};

export function crearCamino() {
  const el = h('canvas', 'camino') as HTMLCanvasElement;
  el.width = 1920;
  el.height = 1080;
  const g = el.getContext('2d')!;
  let firma = '';

  function ovalo(x: number, y: number, rx: number, ry: number) {
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  }

  function halo(x: number, y: number, r: number, color: string, fuerza: number) {
    g.save();
    g.translate(x, y);
    g.scale(1, 0.42);
    const d = g.createRadialGradient(0, 0, 0, 0, 0, r);
    d.addColorStop(0, `rgba(${color},${fuerza})`);
    d.addColorStop(0.55, `rgba(${color},${fuerza * 0.6})`);
    d.addColorStop(1, `rgba(${color},0)`);
    g.fillStyle = d;
    g.fillRect(-r, -r, r * 2, r * 2);
    g.restore();
  }

  return {
    el,
    pintar(meta: number, avance: Record<Equipo, number>, activo: Equipo | null) {
      const nueva = `${meta}|${avance.estrella.toFixed(2)}|${avance.hoguera.toFixed(2)}|${activo}`;
      if (nueva === firma) return;
      firma = nueva;
      g.clearRect(0, 0, 1920, 1080);
      for (const e of EQUIPOS) {
        const t = TINTE[e];
        if (activo === e) {
          const p = posicionPastor(e, avance[e], meta);
          halo(p.x, p.y, 190 * p.escala, t.brillo, 0.95);
        }
        for (let i = 1; i <= PASOS; i++) {
          const en = (i / (PASOS + 1)) * meta;
          const p = posicionPastor(e, meta > 0 ? en : i / (PASOS + 1), meta > 0 ? meta : 1);
          const hecho = meta > 0 && avance[e] >= en;
          const rx = 32 * p.escala, ry = 14 * p.escala, y = p.y + 4;
          if (hecho) {
            halo(p.x, y, rx * 2.2, t.brillo, 0.85);
            ovalo(p.x, y, rx, ry);
            g.fillStyle = t.losa;
            g.fill();
            g.lineWidth = 4 * p.escala;
            g.strokeStyle = t.borde;
            g.stroke();
          } else {
            // Sobre el camino claro, la losa pendiente es una piedra oscura bien marcada.
            ovalo(p.x, y + 2, rx * 0.86, ry * 0.86);
            g.fillStyle = 'rgba(96,58,22,0.5)';
            g.fill();
            g.lineWidth = 3.5 * p.escala;
            g.strokeStyle = 'rgba(255,240,200,0.9)';
            g.stroke();
          }
        }
      }
    },
  };
}
