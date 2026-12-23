// Los paneles de cada fase. `montar` crea el panel y devuelve cómo actualizarlo sin volver a animarlo.
import { EQUIPOS, MIN_JUGADORES, otroEquipo, type Equipo } from '../compartido/constantes.ts';
import { NOMBRE_EQUIPO, REGLAS } from '../compartido/textos.ts';
import type { VistaTele } from '../compartido/vistas.ts';
import { ajustar, arte, h, texto } from './dom.ts';

export interface Pantalla {
  el: HTMLElement;
  /** Fondo de portada en lugar de la escena. */
  portada?: boolean;
  actualizar: (v: VistaTele) => void;
}

const elEquipo = (e: Equipo) => NOMBRE_EQUIPO[e].replace('Pastores', 'pastores');

function portada(): Pantalla {
  const tarjetas = EQUIPOS.map((e) => {
    const qr = h('img', 'qr') as HTMLImageElement;
    qr.alt = `Código del equipo ${NOMBRE_EQUIPO[e]}`;
    const estado = h('div', 'estado');
    const url = h('div', 'url');
    const el = h('div', `tarjeta panel-pergamino ${e}`,
      h('div', 'cabecera', arte(`emblema-${e}`), h('h2', '', NOMBRE_EQUIPO[e])),
      qr, estado, url);
    return { e, el, qr, estado, url };
  });
  const pie = h('div', 'pie');
  const red = h('div', 'red');
  const el = h('section', 'pantalla portada',
    h('h1', 'logo', 'Campanitas'),
    tarjetas[0]!.el, tarjetas[1]!.el, pie, red);
  return {
    el,
    portada: true,
    actualizar(v) {
      for (const t of tarjetas) {
        const enlace = v.conexion.enlaces[t.e];
        if (t.qr.getAttribute('src') !== enlace.qr) t.qr.src = enlace.qr;
        texto(t.url, enlace.url.replace(/^https?:\/\//, ''));
        ajustar(t.url, 30, 18);
        texto(t.estado, v.conectados[t.e] ? 'Móvil conectado' : 'Esperando el móvil');
        t.el.classList.toggle('conectado', v.conectados[t.e]);
      }
      texto(pie, v.conectados.estrella && v.conectados.hoguera
        ? 'Pulsad «Apuntar jugadores» en uno de los móviles'
        : 'Cada equipo, un móvil: escanead vuestro código con la cámara');
      texto(red, !v.conexion.publica && v.conexion.ips.length > 1 ? `Red ${v.conexion.ip} (tecla I para cambiar)` : '');
    },
  };
}

function registro(): Pantalla {
  const lista = h('div', 'nombres');
  const cuenta = h('div', 'pie');
  const fichas = new Map<number, HTMLElement>();
  const el = h('section', 'pantalla registro',
    h('h1', '', '¿Quién juega?'),
    h('div', 'marco panel-pergamino', lista), cuenta);
  return {
    el,
    portada: true,
    actualizar(v) {
      const ids = new Set(v.jugadores.map((j) => j.id));
      for (const [id, ficha] of fichas) if (!ids.has(id)) { ficha.remove(); fichas.delete(id); }
      for (const j of v.jugadores) {
        let f = fichas.get(j.id);
        if (!f) {
          f = h('div', 'ficha');
          fichas.set(j.id, f);
          lista.append(f);
        }
        texto(f, j.nombre);
      }
      const n = v.jugadores.length;
      lista.classList.toggle('pocos', n <= 18);
      for (const f of fichas.values()) ajustar(f, n <= 18 ? 56 : 40, 24);
      texto(cuenta, n === 0 ? 'Escribid los nombres en el móvil'
        : n < MIN_JUGADORES ? `${n} de ${MIN_JUGADORES} como mínimo`
        : `${n} personas apuntadas, ${v.config.cartas} palabras y turnos de ${v.config.segundos} segundos`);
    },
  };
}

function reparto(): Pantalla {
  const columnas = EQUIPOS.map((e) => {
    const lista = h('ol', 'miembros');
    const el = h('div', `columna panel-pergamino ${e}`,
      h('div', 'cabecera', arte(`emblema-${e}`), h('h2', '', NOMBRE_EQUIPO[e])), lista);
    return { e, el, lista };
  });
  const pie = h('div', 'pie');
  const el = h('section', 'pantalla reparto',
    h('h1', '', 'Los equipos'), columnas[0]!.el, columnas[1]!.el, pie);
  let firma = '';
  return {
    el,
    portada: true,
    actualizar(v) {
      texto(pie, `${v.config.cartas} palabras, ${v.ajuste.meta} campanitas para ganar y turnos de ${v.config.segundos} segundos`);
      const nueva = JSON.stringify(v.equipos);
      if (nueva === firma) return;
      firma = nueva;
      for (const c of columnas) {
        const n = v.equipos[c.e].length;
        c.lista.className = `miembros ${n > 10 ? 'dos' : 'una'}`;
        c.lista.style.gridTemplateRows = `repeat(${n > 10 ? Math.ceil(n / 2) : n || 1}, 1fr)`;
        c.lista.replaceChildren(...v.equipos[c.e].map((j, i) => {
          const li = h('li', '', j.nombre);
          li.style.animationDelay = `${i * 45}ms`;
          return li;
        }));
        for (const li of c.lista.children) ajustar(li as HTMLElement, n > 14 ? 40 : 52, 28);
      }
    },
  };
}

function explicacion(v: VistaTele): Pantalla {
  const { titulo, regla } = REGLAS[v.ronda];
  const empieza = h('div', 'empieza');
  const el = h('section', 'pantalla explicacion',
    h('div', 'panel panel-pergamino',
      arte(`ronda-${v.ronda}`, 'ilustracion'),
      h('div', 'texto',
        h('div', 'antetitulo', `Ronda ${v.ronda} de 3`),
        h('h1', '', titulo),
        h('p', '', regla),
        empieza)));
  return {
    el,
    actualizar(v) {
      if (v.turno) texto(empieza, `Empiezan los ${elEquipo(v.turno.equipo)}`);
    },
  };
}

function preparado(): Pantalla {
  const nombre = h('h1');
  const sub = h('p');
  const el = h('section', 'pantalla preparado', h('div', 'cartel panel-madera', nombre, sub));
  return {
    el,
    actualizar(v) {
      if (!v.turno) return;
      texto(nombre, `Le toca a ${v.turno.persona}`);
      ajustar(nombre, 76, 44);
      el.dataset.equipo = v.turno.equipo;
      texto(sub, v.conectados[v.turno.equipo]
        ? 'Coge el móvil de tu equipo y pulsa «Empezar turno»'
        : `El móvil de los ${elEquipo(v.turno.equipo)} no tiene conexión`);
    },
  };
}

function cuenta(): Pantalla & { numero: (n: number) => void } {
  const numero = h('b');
  const nombre = h('p');
  const el = h('section', 'pantalla cuenta', numero, nombre);
  let actual = 0;
  return {
    el,
    actualizar(v) {
      if (v.turno) texto(nombre, `Atentos a ${v.turno.persona}`);
    },
    numero(n) {
      if (n === actual) return;
      actual = n;
      texto(numero, n);
      numero.animate(
        [{ transform: 'scale(1.7)', opacity: 0 }, { transform: 'scale(1)', opacity: 1, offset: 0.3 }, { transform: 'scale(0.92)', opacity: 1 }],
        { duration: 900, easing: 'ease-out', fill: 'forwards' });
    },
  };
}

function turno(): Pantalla {
  const rotulo = h('div', 'rotulo');
  const lista = h('div', 'palabras');
  const tira = h('div', 'tira panel-madera', rotulo, lista);
  const el = h('section', 'pantalla en-turno', tira);
  let firma = '';
  return {
    el,
    actualizar(v) {
      const a = v.aciertosTurno;
      const pases = v.turno?.pases ?? 0;
      const nueva = `${a.map((p) => p.id).join()}|${pases}`;
      if (nueva === firma) return;
      firma = nueva;
      tira.hidden = a.length === 0 && pases === 0;
      texto(rotulo, `${a.length === 1 ? '1 acierto' : `${a.length} aciertos`} en este turno${pases ? (pases === 1 ? ', 1 pase' : `, ${pases} pases`) : ''}`);
      // Solo las últimas: la lista entera sale en el resumen.
      lista.replaceChildren(...a.slice(-4).map((p) => h('span', '', p.texto)));
    },
  };
}

function resumen(): Pantalla {
  const titulo = h('h1');
  const lista = h('div', 'palabras');
  const pases = h('div', 'pases');
  const pie = h('div', 'nota');
  const el = h('section', 'pantalla resumen', h('div', 'panel panel-pergamino', titulo, lista, pases, pie));
  let firma = '';
  return {
    el,
    actualizar(v) {
      const a = v.aciertosTurno;
      texto(titulo, a.length === 0 ? 'Turno sin aciertos' : a.length === 1 ? '1 campanita' : `${a.length} campanitas`);
      const n = v.turno?.pases ?? 0;
      texto(pases, n === 0 ? 'Sin pases' : n === 1 ? '1 pase' : `${n} pases`);
      if (v.turno) texto(pie, `Revisad la lista y confirmad en el móvil de los ${elEquipo(v.turno.equipo)}`);
      const nueva = a.map((p) => p.id).join();
      if (nueva === firma) return;
      firma = nueva;
      lista.className = `palabras ${a.length > 18 ? 'muchas' : ''} ${a.length > 30 ? 'muchisimas' : ''}`;
      lista.replaceChildren(...a.map((p) => h('span', '', p.texto)));
    },
  };
}

function pausa(): Pantalla {
  const sub = h('p');
  const el = h('section', 'pantalla pausa', h('div', 'cartel panel-madera', h('h1', '', 'En pausa'), sub));
  return {
    el,
    actualizar(v) {
      if (!v.turno) return;
      const e = v.turno.equipo;
      texto(sub, v.conectados[e]
        ? `Pulsad «Reanudar» en el móvil de los ${elEquipo(e)}`
        : `Esperando al móvil de los ${elEquipo(e)}`);
    },
  };
}

function final(): Pantalla {
  const tanteo = h('div', 'tanteo');
  const el = h('section', 'pantalla en-final', h('div', 'cartel panel-madera', tanteo, h('p', '', 'Para jugar otra, pulsad «Otra partida» en el móvil')));
  return {
    el,
    actualizar(v) {
      const g = v.ganador;
      texto(tanteo, g === 'empate' || !g
        ? `${v.puntos.estrella} campanitas cada equipo`
        : `${v.puntos[g]} campanitas a ${v.puntos[otroEquipo(g)]}`);
    },
  };
}

const FABRICAS = { bienvenida: portada, apuntando: registro, reparto, explicacion, preparado, cuenta, turno, resumen, pausa, final };

export function montar(v: VistaTele): Pantalla {
  return FABRICAS[v.fase](v);
}
export type PantallaCuenta = ReturnType<typeof cuenta>;
