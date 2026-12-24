// La pantalla de juego: arriba los dos tanteos y el reloj; abajo, un único cartel con quién juega.
import { EQUIPOS, type Equipo } from '../compartido/constantes.ts';
import { REGLAS } from '../compartido/textos.ts';
import type { VistaTele } from '../compartido/vistas.ts';
import { ajustar, arte, h, texto } from './dom.ts';

export type ClaseAviso = 'bien' | 'paso' | 'atras';

export function crearHud() {
  const lados = {} as Record<Equipo, { el: HTMLElement; num: HTMLElement; meta: HTMLElement }>;
  for (const e of EQUIPOS) {
    const num = h('b', 'num', '0');
    const meta = h('span', 'meta');
    const el = h('div', `lado ${e}`, arte(`emblema-${e}`, 'emblema'), h('div', 'tanteo', num, meta));
    lados[e] = { el, num, meta };
  }

  const tiempo = h('b');
  const reloj = h('div', 'reloj', tiempo);

  const emblemas = [arte('emblema-estrella', 'escudo'), arte('emblema-estrella', 'escudo')] as const;
  const quien = h('div', 'quien');
  const detalle = h('div', 'detalle');
  const aviso = h('div', 'aviso');
  aviso.hidden = true;
  const cartel = h('div', 'cartel-turno panel-madera', emblemas[0], h('div', 'textos', quien, h('div', 'linea', detalle, aviso)), emblemas[1]);

  const raiz = h('div', 'hud', h('div', 'velo-cielo'), lados.estrella.el, reloj, lados.hoguera.el, cartel);

  let segundos = -1;
  let espera = 0;

  function quitarAviso() {
    clearTimeout(espera);
    aviso.hidden = true;
    detalle.hidden = false;
  }

  function pintarTiempo(s: number) {
    if (s === segundos) return;
    segundos = s;
    texto(tiempo, s);
  }

  return {
    raiz,
    /** Adonde vuelan las campanitas. */
    destino: (e: Equipo) => lados[e].num,
    /** El número sube cuando llega la campanita. */
    puntos(e: Equipo, n: number, meta: number) {
      const l = lados[e];
      if (l.num.textContent !== String(n)) {
        texto(l.num, n);
        l.num.animate([{ transform: 'scale(1.45)' }, { transform: 'scale(1)' }], { duration: 450, easing: 'ease-out' });
      }
      texto(l.meta, meta ? `de ${meta}` : '');
    },
    actualizar(v: VistaTele) {
      const activo = v.turno?.equipo ?? null;
      for (const e of EQUIPOS) lados[e].el.classList.toggle('activo', activo === e);
      const conCartel = v.turno !== null && (v.fase === 'preparado' || v.fase === 'cuenta' || v.fase === 'turno');
      cartel.hidden = !conCartel;
      if (v.fase !== 'turno') quitarAviso();
      if (!v.turno) return;
      cartel.dataset.equipo = v.turno.equipo;
      const src = `/arte/emblema-${v.turno.equipo}.webp`;
      for (const img of emblemas) if (img.getAttribute('src') !== src) img.setAttribute('src', src);
      texto(quien, `Le toca a ${v.turno.persona}`);
      const quedan = v.restantes === 1 ? 'queda 1 palabra' : `quedan ${v.restantes} palabras`;
      texto(detalle, `${REGLAS[v.ronda].titulo}, ${quedan}`);
      if (conCartel) ajustar(quien, 80, 34);
    },
    /** Acierto, pase o deshacer: un momento en la segunda línea del cartel, nunca sobre el cielo. */
    avisar(mensaje: string, clase: ClaseAviso, ms: number) {
      clearTimeout(espera);
      texto(aviso, mensaje);
      aviso.className = `aviso ${clase}`;
      aviso.hidden = false;
      detalle.hidden = true;
      ajustar(aviso, 46, 30);
      aviso.animate(
        [{ transform: 'translateY(16px) scale(.7)', opacity: 0 }, { transform: 'translateY(-10px) scale(1.08)', opacity: 1, offset: 0.55 }, { transform: 'none', opacity: 1 }],
        { duration: 380, easing: 'ease-out' });
      espera = window.setTimeout(quitarAviso, ms);
    },
    tiempo(ms: number, corriendo: boolean) {
      const s = Math.ceil(ms / 1000);
      reloj.classList.toggle('apurado', corriendo && s <= 10);
      pintarTiempo(s);
    },
    /** Fin del tiempo: el reloj a cero y un destello, sin rótulos. */
    finTiempo() {
      reloj.classList.remove('apurado');
      pintarTiempo(0);
      tiempo.animate(
        [
          { transform: 'scale(1)', color: '#fff' },
          { transform: 'scale(1.22)', color: '#ffd35a', textShadow: '0 0 60px #ffae2e, 0 0 24px #ffae2e', offset: 0.3 },
          { transform: 'scale(1)', color: '#fff' },
        ],
        { duration: 650, iterations: 3, easing: 'ease-out' });
    },
  };
}
