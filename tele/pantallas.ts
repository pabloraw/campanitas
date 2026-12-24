// Los paneles de cada fase. `montar` crea el panel y devuelve cómo actualizarlo sin volver a animarlo.
import { EQUIPOS, MIN_JUGADORES, otroEquipo, type Equipo } from '../compartido/constantes.ts';
import { motivoVigente, NOMBRE_EQUIPO, REGLAS } from '../compartido/textos.ts';
import type { VistaTele } from '../compartido/vistas.ts';
import { ajustar, arte, h, texto } from './dom.ts';

export interface Pantalla {
  el: HTMLElement;
  /** 'lamina': el fondo pintado de registro y reparto. 'belen': la escena con el portal grande. */
  fondo?: 'lamina' | 'belen';
  actualizar: (v: VistaTele) => void;
}

const elEquipo = (e: Equipo) => NOMBRE_EQUIPO[e].replace('Pastores', 'pastores');
/** Margen antes de sospechar de la red si un móvil no aparece. */
const ESPERA_RED_MS = 30_000;

function portada(): Pantalla {
  const tarjetas = EQUIPOS.map((e) => {
    const qr = h('img', 'qr') as HTMLImageElement;
    qr.alt = `Código del equipo ${NOMBRE_EQUIPO[e]}`;
    const estado = h('div', 'estado');
    const url = h('div', 'url');
    const el = h('div', `tarjeta ${e}`,
      h('div', 'cabecera', arte(`emblema-${e}`), h('h2', '', NOMBRE_EQUIPO[e])),
      qr, estado, url);
    return { e, el, qr, estado, url };
  });
  const pie = h('div', 'pie');
  const red = h('div', 'red');
  const el = h('section', 'pantalla portada',
    h('h1', 'logo', 'Campanitas'),
    tarjetas[0]!.el, tarjetas[1]!.el, pie, red);
  // La red solo se menciona si algo falla: sin red, móviles que no llegan o recién cambiada con la tecla I.
  const desde = performance.now();
  let ipPrevia = '';
  let cambiada = -Infinity;
  let ultima: VistaTele | null = null;
  const pintarRed = () => {
    const v = ultima;
    if (!v || v.conexion.publica) return texto(red, '');
    const { ip, ips } = v.conexion;
    const faltan = !v.conectados.estrella || !v.conectados.hoguera;
    const ahora = performance.now();
    texto(red,
      ip === 'localhost' ? 'El portátil no está en ninguna red wifi'
      : ips.length > 1 && (ahora - cambiada < 8000 || (faltan && ahora - desde > ESPERA_RED_MS))
        ? `Si el móvil no carga, pulsad la tecla I (red ${ip})`
        : '');
  };
  const reloj = window.setInterval(() => { if (el.isConnected) pintarRed(); else clearInterval(reloj); }, 1000);
  return {
    el,
    fondo: 'belen',
    actualizar(v) {
      for (const t of tarjetas) {
        const enlace = v.conexion.enlaces[t.e];
        if (t.qr.getAttribute('src') !== enlace.qr) t.qr.src = enlace.qr;
        texto(t.url, enlace.url.replace(/^https?:\/\//, ''));
        ajustar(t.url, 32, 18);
        texto(t.estado, v.conectados[t.e] ? 'Móvil conectado' : 'Esperando el móvil');
        t.el.classList.toggle('conectado', v.conectados[t.e]);
      }
      texto(pie, v.conectados.estrella && v.conectados.hoguera
        ? 'Pulsad «Apuntar jugadores» en uno de los móviles'
        : 'Escanead cada código con un móvil');
      if (ipPrevia && ipPrevia !== v.conexion.ip) cambiada = performance.now();
      ipPrevia = v.conexion.ip;
      ultima = v;
      pintarRed();
    },
  };
}

function registro(): Pantalla {
  const lista = h('div', 'nombres');
  const cuenta = h('div', 'pie');
  const fichas = new Map<number, HTMLElement>();
  const el = h('section', 'pantalla registro',
    h('h1', '', '¿Quién juega?'),
    h('div', 'marco', lista), cuenta);
  return {
    el,
    fondo: 'lamina',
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
      lista.classList.toggle('pocos', n <= 21);
      for (const f of fichas.values()) ajustar(f, n <= 21 ? 62 : 46, 26);
      texto(cuenta, n === 0 ? 'Escribid los nombres en el móvil'
        : n < MIN_JUGADORES ? `${n} de ${MIN_JUGADORES} como mínimo`
        : `${n} personas apuntadas, ${v.config.cartas} palabras y turnos de ${v.config.segundos} segundos`);
    },
  };
}

function reparto(): Pantalla {
  const columnas = EQUIPOS.map((e) => {
    const lista = h('ol', 'miembros');
    const el = h('div', `columna ${e}`,
      h('div', 'cabecera', arte(`emblema-${e}`), h('h2', '', NOMBRE_EQUIPO[e])), lista);
    return { e, el, lista };
  });
  const pie = h('div', 'pie');
  const el = h('section', 'pantalla reparto',
    h('h1', '', 'Los equipos'), columnas[0]!.el, columnas[1]!.el, pie);
  let firma = '';
  return {
    el,
    fondo: 'lamina',
    actualizar(v) {
      texto(pie, `${v.config.cartas} palabras, ${v.ajuste.meta} campanitas para ganar y turnos de ${v.config.segundos} segundos`);
      const nueva = JSON.stringify(v.equipos);
      if (nueva === firma) return;
      firma = nueva;
      // Una o dos columnas, igual para los dos equipos: con 10 y 11 no quedan desparejos.
      const dos = Math.max(...EQUIPOS.map((e) => v.equipos[e].length)) > 10;
      for (const c of columnas) {
        const n = v.equipos[c.e].length;
        c.lista.className = `miembros ${dos ? 'dos' : 'una'}`;
        c.lista.style.gridTemplateRows = `repeat(${dos ? Math.ceil(n / 2) : n || 1}, 1fr)`;
        c.lista.replaceChildren(...v.equipos[c.e].map((j, i) => {
          const li = h('li', '', j.nombre);
          li.style.animationDelay = `${i * 45}ms`;
          return li;
        }));
        for (const li of c.lista.children) ajustar(li as HTMLElement, dos ? 52 : n > 8 ? 58 : 66, 28);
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
      if (!v.turno) return;
      texto(empieza, `Empiezan los ${elEquipo(v.turno.equipo)}`);
      empieza.dataset.equipo = v.turno.equipo;
    },
  };
}

/** La carrera sola: quién juega lo dice el cartel del marcador. */
function carrera(clase: string): Pantalla {
  return { el: h('section', `pantalla ${clase}`), actualizar() {} };
}
const preparado = () => carrera('preparado');
const turno = () => carrera('en-turno');

function cuenta(): Pantalla & { numero: (n: number) => void } {
  const numero = h('b');
  const el = h('section', 'pantalla cuenta', numero);
  let actual = 0;
  return {
    el,
    actualizar() {},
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

const MOTIVO = { tiempo: 'Se acabó el tiempo', mazo: 'No quedan palabras', meta: '¡Han llegado al portal!' };

function resumen(): Pantalla {
  const motivo = h('div', 'motivo');
  const titulo = h('h1');
  const lista = h('div', 'palabras');
  const pases = h('div', 'pases');
  const pie = h('div', 'nota');
  const el = h('section', 'pantalla resumen', h('div', 'panel panel-pergamino', motivo, titulo, lista, pases, pie));
  let firma = '';
  return {
    el,
    actualizar(v) {
      const m = v.motivo && v.turno ? motivoVigente(v.motivo, v.puntos[v.turno.equipo], v.meta, v.restantes) : null;
      texto(motivo, m ? MOTIVO[m] : 'Turno terminado');
      const a = v.aciertosTurno;
      texto(titulo, a.length === 0 ? 'Turno sin aciertos' : a.length === 1 ? '1 campanita' : `${a.length} campanitas`);
      const n = v.turno?.pases ?? 0;
      texto(pases, n === 0 ? 'Sin pases' : n === 1 ? '1 pase' : `${n} pases`);
      if (v.turno) texto(pie, `Revisad la lista y confirmad en el móvil de los ${elEquipo(v.turno.equipo)}`);
      const nueva = a.map((p) => p.id).join();
      if (nueva === firma) return;
      firma = nueva;
      lista.replaceChildren(...a.map((p) => h('span', '', p.texto)));
      // Todas a la vista: la letra más grande con la que caben.
      let px = 58;
      lista.style.fontSize = `${px}px`;
      while (px > 22 && lista.scrollHeight > lista.clientHeight) lista.style.fontSize = `${(px -= 2)}px`;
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
  const titular = h('h1');
  const quien = h('div', 'quien');
  const el = h('section', 'pantalla en-final',
    h('div', 'cartel panel-madera', titular, quien, h('p', '', 'Para jugar otra, pulsad «Otra partida» en el móvil')));
  return {
    el,
    actualizar(v) {
      const g = v.ganador;
      const empate = g === 'empate' || !g;
      texto(titular, empate ? '¡Empate!' : '¡Victoria!');
      texto(quien, empate
        ? `Llegan juntos al portal, ${v.puntos.estrella} campanitas cada equipo`
        : `Ganan los ${elEquipo(g)}, ${v.puntos[g]} a ${v.puntos[otroEquipo(g)]}`);
      quien.dataset.equipo = empate ? '' : g;
      ajustar(quien, 56, 36);
    },
  };
}

const FABRICAS = { bienvenida: portada, apuntando: registro, reparto, explicacion, preparado, cuenta, turno, resumen, pausa, final };

export function montar(v: VistaTele): Pantalla {
  return FABRICAS[v.fase](v);
}
export type PantallaCuenta = ReturnType<typeof cuenta>;
