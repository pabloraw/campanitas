// Capas con parallax, portal, figuras del belén y los pastores con sus ovejas.
import { ASSETS, type NombreAsset } from '../compartido/assets.ts';
import { ESCENA, posicionPastor } from '../compartido/escena.ts';
import { EQUIPOS, type Equipo } from '../compartido/constantes.ts';
import { crearCamino } from './camino.ts';
import { arte, h } from './dom.ts';

const POSES = {
  pastor: ['quieto', 'andando1', 'andando2', 'andando3', 'celebrando', 'adorando'],
  oveja: ['quieta', 'andando1', 'andando2', 'celebrando', 'adorando'],
};
const CICLO = { pastor: ['andando1', 'andando2', 'andando3', 'andando2'], oveja: ['andando1', 'andando2'] };

/** Figura con su pivote en (0, 0) del contenedor. */
function figura(nombre: NombreAsset, clase = ''): HTMLImageElement {
  const img = arte(nombre, clase);
  const [px, py] = ASSETS[nombre].pivote as [number, number];
  img.style.left = `${-px}px`;
  img.style.top = `${-py}px`;
  img.style.transformOrigin = `${px}px ${py}px`;
  return img;
}

function colocar(el: HTMLElement, x: number, y: number, escala: number) {
  el.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${escala})`;
}

function puesto(nombre: NombreAsset, en: { x: number; y: number; escala: number }, clase = ''): HTMLElement {
  const el = h('div', `puesto ${clase}`, figura(nombre));
  colocar(el, en.x, en.y, en.escala);
  return el;
}

class Actor {
  el: HTMLElement;
  private cuerpo = h('div', 'cuerpo');
  private imgs = new Map<string, HTMLImageElement>();
  private pose = '';
  /** Puntos recorridos, con decimales mientras camina. */
  p = 0;
  objetivo = 0;
  private festejo = 0;
  private quieto = 0;
  /** Dónde está dibujado; null para colocarse de golpe. */
  private en: { x: number; y: number } | null = null;

  tipo: 'pastor' | 'oveja';
  equipo: Equipo;

  constructor(tipo: 'pastor' | 'oveja', equipo: Equipo) {
    this.tipo = tipo;
    this.equipo = equipo;
    for (const pose of POSES[tipo]) {
      const img = figura(`${tipo}-${equipo}-${pose}` as NombreAsset);
      this.imgs.set(pose, img);
      this.cuerpo.append(img);
    }
    this.el = h('div', `puesto actor ${tipo}`, h('div', 'sombra'), this.cuerpo);
    this.poner(POSES[tipo][0]!);
  }

  private poner(pose: string) {
    if (pose === this.pose) return;
    this.imgs.get(this.pose)?.classList.remove('visible');
    this.imgs.get(pose)!.classList.add('visible');
    this.pose = pose;
  }

  celebrar(segundos: number) {
    this.festejo = segundos;
  }

  /** Aparece ya en su sitio, sin caminar (al recargar o empezar otra partida). */
  saltar() {
    this.p = this.objetivo;
    this.en = null;
  }

  frame(t: number, dt: number, meta: number, final: 'gana' | 'pierde' | null) {
    const falta = this.objetivo - this.p;
    const andando = Math.abs(falta) > 0.001;
    if (andando) {
      // Un paso dura 1,3 s; si van muchos pendientes, acelera sin dar saltos.
      const vel = Math.max(1 / 1.3, Math.abs(falta) * 0.45) * (this.tipo === 'oveja' ? 0.9 : 1);
      this.p += Math.sign(falta) * Math.min(Math.abs(falta), vel * dt);
      this.quieto = 0;
    } else this.quieto += dt;

    const pos = posicionPastor(this.equipo, this.p, meta);
    let { x, y } = pos;
    if (this.tipo === 'oveja') {
      x += ESCENA.oveja.dx[this.equipo] * pos.escala;
      y += ESCENA.oveja.dy;
    }
    const escala = pos.escala * ESCENA[this.tipo].escalaBase;
    // Del final del camino al lado del Niño hay un trecho: se recorre, no se salta.
    const k = this.en ? 1 - Math.exp(-dt * 7) : 1;
    x = this.en ? this.en.x + (x - this.en.x) * k : x;
    y = this.en ? this.en.y + (y - this.en.y) * k : y;
    this.en = { x, y };
    colocar(this.el, x, y, escala);
    // La oveja va siempre por detrás: al pastor no lo tapa nada.
    this.el.style.zIndex = String(Math.round(1000 + y) - (this.tipo === 'oveja' ? 60 : 0));

    const desfase = (this.equipo === 'estrella' ? 0 : 1.7) + (this.tipo === 'oveja' ? 0.9 : 0);
    let salto = 0, inclina = 0, estira = 1;
    const reposo = () => { estira = 1 + 0.012 * Math.sin(t * 1.8 + desfase); };

    if (andando) {
      const ciclo = CICLO[this.tipo];
      const fase = t * 6 + desfase;
      this.poner(ciclo[Math.floor(fase) % ciclo.length]!);
      salto = Math.abs(Math.sin(fase * Math.PI / 2)) * (this.tipo === 'oveja' ? 34 : 24);
      inclina = Math.sin(fase * Math.PI / 2) * 3;
    } else if (final === 'gana') {
      if (this.quieto < 3.2) {
        this.poner('celebrando');
        salto = Math.abs(Math.sin(t * 5 + desfase)) * 40;
      } else {
        this.poner('adorando');
        reposo();
      }
    } else if (this.festejo > 0) {
      this.festejo -= dt;
      this.poner('celebrando');
      salto = Math.abs(Math.sin(t * 6 + desfase)) * 30;
    } else {
      this.poner(POSES[this.tipo][0]!);
      reposo();
    }
    // Mirar hacia atrás solo al retroceder.
    const vuelta = andando && falta < 0 ? -1 : 1;
    this.cuerpo.style.transform = `translate3d(0, ${-salto}px, 0) rotate(${inclina}deg) scale(${vuelta}, ${estira})`;
  }
}

export interface PuntoEscena { x: number; y: number }

export function crearEscena() {
  const raiz = h('div', 'escena');
  const capas: { el: HTMLElement; factor: number }[] = [];
  const capa = (factor: number, ...hijos: Node[]) => {
    const el = h('div', 'capa', ...hijos);
    capas.push({ el, factor });
    raiz.append(el);
    return el;
  };

  const actores = {} as Record<Equipo, { pastor: Actor; oveja: Actor }>;
  for (const e of EQUIPOS) actores[e] = { pastor: new Actor('pastor', e), oveja: new Actor('oveja', e) };

  const encendido = puesto('portal-encendido', ESCENA.portal, 'portal-luz');
  const estrella = puesto('estrella', ESCENA.estrella, 'estrella-belen');
  const angel = puesto('angel', ESCENA.angel, 'angel');
  const belen = h('div', 'belen', puesto('portal-apagado', ESCENA.portal), encendido);
  for (const [nombre, en] of Object.entries(ESCENA.figuras)) belen.append(puesto(nombre as NombreAsset, en, `figura-${nombre}`));
  const camino = crearCamino();
  const terreno: Node[] = [
    camino.el, belen, puesto('hoguera', ESCENA.hoguera, 'fuego'),
    ...EQUIPOS.flatMap((e) => [actores[e].oveja.el, actores[e].pastor.el]), angel,
  ];

  let factorTerreno = 0.6;
  for (const c of ESCENA.capas) {
    const img = arte(c.asset as NombreAsset, 'fondo');
    if (c.asset === 'fondo-terreno') {
      factorTerreno = c.parallax;
      capa(c.parallax, img, ...terreno);
    } else capa(c.parallax, img);
    if (c.asset === 'fondo-cielo') capa(0.1, estrella);
  }

  let meta = 0;
  let desvio: [number, number] = [0, 0];
  let final: string | null = null;
  let luz = -1;
  let escaparate = false;

  return {
    raiz,
    actores,
    /** Coordenadas del lienzo de un punto del terreno. */
    mundo(x: number, y: number): [number, number] {
      return [960 + (x - 960) * 1.04 + desvio[0] * factorTerreno, 540 + (y - 540) * 1.04 + desvio[1] * factorTerreno];
    },
    actualizar(puntos: Record<Equipo, number>, nuevaMeta: number, ganador: string | null, saltar: boolean) {
      meta = nuevaMeta;
      final = ganador;
      let mayor = 0;
      for (const e of EQUIPOS) {
        const llega = ganador === e || ganador === 'empate';
        const objetivo = llega ? Math.max(meta, 1) : puntos[e];
        mayor = Math.max(mayor, puntos[e]);
        for (const a of [actores[e].pastor, actores[e].oveja]) {
          a.objetivo = objetivo;
          if (saltar) a.saltar();
        }
      }
      // El portal se va encendiendo según se acercan.
      const nuevaLuz = ganador || escaparate ? 1 : meta > 0 ? Math.min(0.75, (mayor / meta) * 0.75) : 0;
      if (nuevaLuz !== luz) encendido.style.opacity = String((luz = nuevaLuz));
      raiz.classList.toggle('es-final', !!ganador);
    },
    /** Portada: el Belén grande e iluminado, sin pastores ni caminos. */
    escaparate(si: boolean) {
      escaparate = si;
      raiz.classList.toggle('escaparate', si);
    },
    celebrar(e: Equipo) {
      actores[e].oveja.celebrar(1.2);
    },
    /** Dónde está el pastor, para que salga de él la campanita. */
    cabeza(e: Equipo): PuntoEscena {
      const p = posicionPastor(e, actores[e].pastor.p, meta);
      const [x, y] = this.mundo(p.x, p.y - 270 * p.escala);
      return { x, y };
    },
    frame(t: number, dt: number, activo: Equipo | null) {
      desvio = [Math.sin((t * Math.PI * 2) / 34) * ESCENA.parallaxMaximo, Math.sin((t * Math.PI * 2) / 23) * ESCENA.parallaxMaximo * 0.25];
      for (const c of capas) c.el.style.transform = `translate3d(${desvio[0] * c.factor}px, ${desvio[1] * c.factor}px, 0) scale(1.04)`;
      for (const e of EQUIPOS) {
        const f = final ? (final === e || final === 'empate' ? 'gana' : 'pierde') : null;
        actores[e].pastor.frame(t, dt, meta, f);
        actores[e].oveja.frame(t, dt, meta, f);
      }
      camino.pintar(meta, { estrella: actores.estrella.pastor.p, hoguera: actores.hoguera.pastor.p }, activo);
    },
  };
}
