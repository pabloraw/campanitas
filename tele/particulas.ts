// Un único canvas para nieve, brasas, humo, estrellas y destellos.
import { ESCENA } from '../compartido/escena.ts';

/** Sprite de luz redonda, dibujado una vez. */
function luz(color: string, nucleo = 0.15): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const d = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  d.addColorStop(0, `rgba(${color},1)`);
  d.addColorStop(nucleo, `rgba(${color},0.8)`);
  d.addColorStop(1, `rgba(${color},0)`);
  g.fillStyle = d;
  g.fillRect(0, 0, 64, 64);
  return c;
}

const azar = (a: number, b: number) => a + Math.random() * (b - a);

interface Chispa { x: number; y: number; vx: number; vy: number; vida: number; total: number; r: number; sprite: HTMLCanvasElement; g: number }

export interface EstadoParticulas {
  escena: boolean;
  /** Portada: el Belén solo, sin hoguera. */
  escaparate: boolean;
  hayEstrellaGrande: boolean;
  final: boolean;
  /** Transformación de la capa del terreno. */
  mundo: (x: number, y: number) => [number, number];
}

export function crearParticulas(canvas: HTMLCanvasElement) {
  canvas.width = 1920;
  canvas.height = 1080;
  const g = canvas.getContext('2d')!;
  const blanco = luz('255,255,255', 0.35);
  const brasa = luz('255,150,40', 0.3);
  const calido = luz('255,190,90', 0.05);
  const oro = luz('255,225,140', 0.2);
  const humo = luz('170,170,200', 0.4);

  const nieve = Array.from({ length: 150 }, () => ({
    x: azar(0, 1920), y: azar(0, 1080), r: azar(2, 5.5), v: azar(14, 38), f: azar(0, 7), a: azar(0.25, 0.75),
  }));
  const estrellas = Array.from({ length: 80 }, () => ({
    x: azar(0, 1920), y: azar(8, 370), r: azar(3, 8), f: azar(0, 7), v: azar(0.6, 2.2),
  }));
  let chispas: Chispa[] = [];
  let tHumo = 0, tBrasa = 0, tFinal = 0;

  const punto = (s: HTMLCanvasElement, x: number, y: number, r: number, a: number) => {
    g.globalAlpha = a;
    g.drawImage(s, x - r, y - r, r * 2, r * 2);
  };

  function destello(x: number, y: number, n = 28, sprite = oro, fuerza = 1) {
    for (let i = 0; i < n; i++) {
      const ang = azar(0, Math.PI * 2), v = azar(60, 320) * fuerza;
      const total = azar(0.5, 1.2);
      chispas.push({ x, y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v - 60, vida: total, total, r: azar(4, 13), sprite, g: 220 });
    }
  }

  return {
    destello,
    frame(t: number, dt: number, e: EstadoParticulas) {
      g.clearRect(0, 0, 1920, 1080);
      g.globalCompositeOperation = 'lighter';
      if (e.escena) {
        for (const s of estrellas) {
          if (Math.abs(s.x - 960) < 240 && s.y > 150) continue;
          const a = 0.2 + 0.8 * Math.max(0, Math.sin(t * s.v + s.f)) ** 3;
          punto(blanco, s.x, s.y, s.r, a);
          g.fillStyle = '#fff';
          g.fillRect(s.x - s.r * 1.6, s.y - 0.6, s.r * 3.2, 1.2);
          g.fillRect(s.x - 0.6, s.y - s.r * 1.6, 1.2, s.r * 3.2);
        }
        // Halo de la estrella de Belén
        const E = ESCENA.estrella;
        punto(oro, E.x, E.y, (e.hayEstrellaGrande ? 300 : 170) * (1 + 0.05 * Math.sin(t * 1.7)), e.hayEstrellaGrande ? 0.45 : 0.25);
        if (!e.escaparate) {
          // Hoguera que respira
          const [hx, hy] = e.mundo(ESCENA.hoguera.x, ESCENA.hoguera.y - 50);
          const respira = 0.22 + 0.06 * Math.sin(t * 2.3) + 0.04 * Math.sin(t * 7.1);
          punto(calido, hx, hy, 240, respira);
          if ((tBrasa -= dt) <= 0) {
            tBrasa = azar(0.05, 0.16);
            const total = azar(1.2, 2.8);
            chispas.push({ x: hx + azar(-30, 30), y: hy + azar(-10, 25), vx: azar(-22, 22), vy: azar(-110, -50), vida: total, total, r: azar(2.5, 6), sprite: brasa, g: -8 });
          }
          if ((tHumo -= dt) <= 0) {
            tHumo = 0.45;
            chispas.push({ x: hx + azar(-12, 12), y: hy - 70, vx: azar(-4, 20), vy: azar(-48, -32), vida: 4.5, total: 4.5, r: 16, sprite: humo, g: 0 });
          }
        }
        if (e.final) {
          const [px, py] = e.mundo(ESCENA.portal.x, ESCENA.portal.y - 180);
          punto(calido, px, py, 460 * (1 + 0.03 * Math.sin(t * 1.3)), 0.3);
          if ((tFinal -= dt) <= 0) {
            tFinal = 0.09;
            const total = azar(2.5, 4.5);
            chispas.push({ x: azar(560, 1360), y: azar(200, 650), vx: azar(-10, 10), vy: azar(10, 45), vida: total, total, r: azar(4, 9), sprite: oro, g: 0 });
          }
        }
      }
      chispas = chispas.filter((c) => (c.vida -= dt) > 0);
      for (const c of chispas) {
        c.vy += c.g * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        const k = c.vida / c.total;
        if (c.sprite === humo) {
          g.globalCompositeOperation = 'source-over';
          punto(humo, c.x, c.y, c.r + (1 - k) * 60, 0.16 * Math.sin(k * Math.PI));
          g.globalCompositeOperation = 'lighter';
        } else punto(c.sprite, c.x, c.y, c.r, Math.min(1, k * 1.6));
      }
      g.globalCompositeOperation = 'source-over';
      for (const n of nieve) {
        n.y += n.v * dt;
        n.x += Math.sin(t * 0.7 + n.f) * 12 * dt;
        if (n.y > 1085) { n.y = -5; n.x = azar(0, 1920); }
        punto(blanco, n.x, n.y, n.r, n.a);
      }
      g.globalAlpha = 1;
    },
  };
}
