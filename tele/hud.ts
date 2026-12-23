// Marcadores de cada equipo y placa central: persona, ronda, tiempo y palabras restantes.
import { EQUIPOS, type Equipo } from '../compartido/constantes.ts';
import { NOMBRE_EQUIPO, REGLAS } from '../compartido/textos.ts';
import type { VistaTele } from '../compartido/vistas.ts';
import { ajustar, arte, h, texto } from './dom.ts';

export function crearHud() {
  const marcadores = {} as Record<Equipo, {
    el: HTMLElement; num: HTMLElement; icono: HTMLElement; barra: HTMLElement; meta: HTMLElement; sin: HTMLElement;
  }>;
  const raiz = h('div', 'hud');
  for (const e of EQUIPOS) {
    const num = h('b', 'num', '0');
    const icono = arte('campanita', 'icono');
    const barra = h('i');
    const meta = h('span', 'meta');
    const sin = h('div', 'sin-movil', 'Móvil sin conexión');
    const el = h('div', `marcador placa-marcador ${e}`,
      arte(`emblema-${e}`, 'emblema'),
      h('div', 'datos',
        h('div', 'equipo', NOMBRE_EQUIPO[e]),
        h('div', 'tanteo', icono, num, meta),
        h('div', 'barra', barra)),
      sin);
    marcadores[e] = { el, num, icono, barra, meta, sin };
  }

  const persona = h('div', 'persona');
  const ronda = h('div', 'ronda');
  const restantes = h('div', 'restantes');
  const tiempo = h('b', '', '40');
  const reloj = h('div', 'reloj', arte('icono-tiempo'), tiempo);
  const titular = h('div', 'titular');
  const sub = h('div', 'subtitulo');
  const turno = h('div', 'turno', reloj, h('div', 'textos', persona, ronda, restantes));
  const remate = h('div', 'remate', titular, sub);
  const centro = h('div', 'centro placa-marcador', turno, remate);
  raiz.append(marcadores.estrella.el, centro, marcadores.hoguera.el);

  let segundos = -1;

  return {
    raiz,
    iconoMarcador: (e: Equipo) => marcadores[e].icono,
    /** El número sube cuando llega la campanita. */
    puntos(e: Equipo, n: number, meta: number) {
      const m = marcadores[e];
      if (m.num.textContent !== String(n)) {
        texto(m.num, n);
        m.num.animate([{ transform: 'scale(1.6)' }, { transform: 'scale(1)' }], { duration: 450, easing: 'ease-out' });
      }
      texto(m.meta, meta ? `de ${meta}` : '');
      m.barra.style.transform = `scaleX(${meta ? Math.min(1, n / meta) : 0})`;
    },
    actualizar(v: VistaTele) {
      const final = v.fase === 'final';
      const activo = final ? null : v.turno?.equipo ?? null;
      for (const e of EQUIPOS) {
        const m = marcadores[e];
        m.el.classList.toggle('activo', activo === e || (final && (v.ganador === e || v.ganador === 'empate')));
        m.sin.hidden = v.conectados[e];
      }
      turno.hidden = final;
      remate.hidden = !final;
      centro.dataset.equipo = activo ?? '';
      if (final) {
        texto(titular, v.ganador === 'empate' ? '¡Empate!' : '¡Victoria!');
        texto(sub, v.ganador === 'empate' || !v.ganador ? 'Llegan juntos al portal' : `Ganan los ${NOMBRE_EQUIPO[v.ganador].replace('Pastores', 'pastores')}`);
        ajustar(sub, 46);
        return;
      }
      if (v.turno) {
        texto(persona, v.turno.persona);
        ajustar(persona, 62);
      }
      texto(ronda, `Ronda ${v.ronda}: ${REGLAS[v.ronda].titulo.toLocaleLowerCase('es')}`);
      texto(restantes, v.restantes === 1 ? 'Queda 1 palabra' : `Quedan ${v.restantes} palabras`);
    },
    tiempo(ms: number, corriendo: boolean) {
      const s = Math.ceil(ms / 1000);
      reloj.classList.toggle('apurado', corriendo && s <= 10);
      if (s === segundos) return;
      segundos = s;
      texto(tiempo, s);
    },
  };
}
