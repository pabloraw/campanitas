// Tele: solo muestra. El único botón activa sonido y pantalla completa.
import '../compartido/tema.css';
import './estilo.css';
import { conectar, restanteAhora, salaDeRuta, type Cliente, type EstadoConexion } from '../compartido/cliente.ts';
import { ASSETS, urlAsset, type NombreAsset } from '../compartido/assets.ts';
import { EQUIPOS, type Equipo } from '../compartido/constantes.ts';
import type { MotivoSinSala } from '../compartido/mensajes.ts';
import { NOMBRE_EQUIPO } from '../compartido/textos.ts';
import type { Evento } from '../compartido/tipos.ts';
import type { VistaTele } from '../compartido/vistas.ts';
import { arte, h } from './dom.ts';
import { crearEscena } from './escena-tele.ts';
import { crearHud } from './hud.ts';
import * as musica from './musica.ts';
import { montar, type Pantalla, type PantallaCuenta } from './pantallas.ts';
import { crearParticulas } from './particulas.ts';
import * as son from './sonido.ts';

// Precarga: que ninguna pose ni panel aparezca a medias.
for (const n of Object.keys(ASSETS) as NombreAsset[])
  if (!n.startsWith('fondo-movil') && !n.startsWith('icono-a') && !n.startsWith('icono-d') && !n.startsWith('icono-p'))
    new Image().src = urlAsset(n);

const escena = crearEscena();
const hud = crearHud();
const lienzo = h('canvas', 'particulas') as HTMLCanvasElement;
const particulas = crearParticulas(lienzo);
const fondoPortada = arte('portada-tele', 'fondo-portada');
const paneles = h('div', 'paneles');
const vuelos = h('div', 'vuelos');
const rotulos = h('div', 'rotulos');
const conexion = h('div', 'conexion', 'Reconectando');
conexion.hidden = true;

const botonGrande = h('button', 'empezar', 'Empezar') as HTMLButtonElement;
/** En línea: por qué no se ha podido crear la sala. */
const fallo = h('p', 'fallo');
fallo.hidden = true;
const inicio = h('div', 'inicio',
  arte('portada-tele', 'fondo-portada'),
  arte('emblema-estrella', 'adorno izq'),
  arte('emblema-hoguera', 'adorno der'),
  h('h1', 'logo', 'Campanitas'),
  h('p', '', 'La carrera de los pastores hasta el belén'),
  botonGrande,
  fallo);
const botonChico = h('button', 'reactivar', 'Activar sonido');
botonChico.hidden = true;
// La música se quita con la tecla M o con este botón, que solo asoma al mover el ratón.
const botonMusica = h('button', 'boton-musica') as HTMLButtonElement;
const rotularMusica = () => { botonMusica.textContent = musica.musicaApagada() ? 'Poner música' : 'Quitar música'; };
const cambiarMusica = () => { musica.alternarMusica(); rotularMusica(); };
rotularMusica();
botonMusica.addEventListener('click', () => { cambiarMusica(); botonMusica.blur(); });
let esconderMusica = 0;
addEventListener('mousemove', () => {
  botonMusica.classList.add('a-la-vista');
  clearTimeout(esconderMusica);
  esconderMusica = window.setTimeout(() => botonMusica.classList.remove('a-la-vista'), 3000);
});
addEventListener('keydown', (ev) => {
  if (ev.key.toLowerCase() === 'm' && !ev.ctrlKey && !ev.metaKey) cambiarMusica();
});

// Si un móvil se pierde a mitad de partida, su QR vuelve a la tele para escanearlo de nuevo.
const rescates = EQUIPOS.map((e) => {
  const qr = h('img') as HTMLImageElement;
  qr.alt = `Código del equipo ${NOMBRE_EQUIPO[e]}`;
  const el = h('div', `rescate ${e}`, h('b', '', `Móvil ${e === 'estrella' ? 'de la estrella' : 'de la hoguera'}`), qr, h('span', '', 'Escanead para volver'));
  el.hidden = true;
  return { e, el, qr, espera: 0 };
});

function revisarRescates(v: VistaTele) {
  for (const r of rescates) {
    if (r.qr.getAttribute('src') !== v.conexion.enlaces[r.e].qr) r.qr.src = v.conexion.enlaces[r.e].qr;
    if (v.fase === 'bienvenida' || v.conectados[r.e]) {
      clearTimeout(r.espera);
      r.espera = 0;
      r.el.hidden = true;
    } else if (!r.espera && r.el.hidden) {
      // Un margen para que una simple recarga no lo saque.
      r.espera = window.setTimeout(() => { r.espera = 0; r.el.hidden = false; }, 4000);
    }
  }
}

const juego = h('div', 'juego', escena.raiz, fondoPortada, lienzo, hud.raiz, paneles, ...rescates.map((r) => r.el), vuelos, rotulos, inicio, botonMusica, botonChico, conexion);
// Si la tele es un móvil con la pantalla duplicada, el CSS lo enseña solo en vertical.
const girar = h('div', 'girar', h('b', '', 'Poned el móvil en horizontal'), h('span', '', 'Si no gira, quitad el bloqueo de giro'));
// Móvil haciendo de tele: mientras no entre nadie, se puede volver a «¿Cómo vais a jugar?».
const volver = h('button', 'volver-eleccion', 'Volver');
volver.hidden = true;
volver.addEventListener('click', () => location.assign('/'));
const app = document.getElementById('app')!;
app.replaceChildren(juego, girar, volver);

const escalar = () => {
  const k = Math.min(innerWidth / 1920, innerHeight / 1080);
  juego.style.transform = `translate(${(innerWidth - 1920 * k) / 2}px, ${(innerHeight - 1080 * k) / 2}px) scale(${k})`;
};
addEventListener('resize', escalar);
escalar();

// ---------- Botón inicial, pantalla completa y pantalla encendida ----------
let activado = false;

async function mantenerEncendida() {
  try { await navigator.wakeLock?.request('screen'); } catch { /* el portátil decide */ }
}
function quitarInicio() {
  inicio.classList.add('fuera');
  setTimeout(() => { inicio.hidden = true; revisarBoton(); }, 700);
}
function activar(quitar = true) {
  activado = true;
  son.activarSonido();
  if (!document.fullscreenElement) {
    void document.documentElement.requestFullscreen?.()
      // Android deja fijar el giro a pantalla completa; el iPhone no, y allí se pide girarlo.
      .then(() => (esMovil ? (screen.orientation as { lock?: (o: string) => Promise<void> }).lock?.('landscape') : undefined))
      .catch(() => {});
  }
  void mantenerEncendida();
  if (quitar) quitarInicio();
  setTimeout(() => son.suave(), 120);
}
botonGrande.addEventListener('click', () => {
  if (sinSala !== 'falta') return activar();
  // En línea, el mismo botón crea la sala; la portada se quita cuando llega.
  activar(false);
  crearSala();
});
botonChico.addEventListener('click', () => { activar(); botonChico.blur(); });

// ---------- Salas (solo en línea) ----------
let cliente: Cliente | null = null;
let sinSala: MotivoSinSala | null = null;
const esMovil = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600;
/** Aviso a pantalla completa, fuera del lienzo escalado para que también se lea en un móvil. */
const avisoSala = h('div', 'aviso-sala');
avisoSala.hidden = true;

function avisar(titulo: string, detalle: string, accion?: { texto: string; hacer: () => void }) {
  const boton = accion ? h('button', '', accion.texto) : null;
  boton?.addEventListener('click', accion!.hacer);
  avisoSala.replaceChildren(h('div', 'carta panel-pergamino', h('h1', '', titulo), h('p', '', detalle), boton));
  avisoSala.hidden = false;
  // El lienzo mide 1920 px: en un móvil ensancharía la página y el aviso quedaría fuera de la vista.
  juego.hidden = true;
}
function quitarAviso() {
  avisoSala.hidden = true;
  juego.hidden = false;
}

function crearSala() {
  fallo.hidden = true;
  botonGrande.disabled = true;
  cliente?.crearSala();
}

function alSala(motivo: MotivoSinSala) {
  sinSala = motivo;
  conexion.hidden = true;
  volver.hidden = true;
  quitarAviso();
  if (motivo === 'falta') {
    if (activado) crearSala();
    else if (esMovil) elegirModo();
  } else if (motivo === 'desconocida') {
    avisar('Esta sala ya no existe', 'Ha caducado o el juego se ha reiniciado.', {
      texto: 'Crear una sala nueva',
      hacer: () => {
        history.replaceState(null, '', '/');
        sinSala = 'falta';
        quitarAviso();
        activar();
        crearSala();
      },
    });
  } else {
    avisar('Esta sala está llena', 'Hay demasiadas pantallas conectadas. Cerrad las que sobren.', {
      texto: 'Volver a intentarlo',
      hacer: () => cliente?.reintentar(),
    });
  }
}

/** Portada en un móvil: se elige entre poner la tele o jugar solo con dos móviles. */
function elegirModo(mensaje = '') {
  const opcion = (clase: string, texto: string, detalle: string, hacer: () => void) => {
    const b = h('button', clase, texto);
    b.addEventListener('click', hacer);
    return h('div', 'opcion', b, h('p', '', detalle));
  };
  avisar('¿Cómo vais a jugar?', '');
  avisoSala.firstElementChild!.replaceChildren(
    h('h1', '', '¿Cómo vais a jugar?'),
    h('div', 'opciones',
      opcion('', 'Con tablero en la tele', 'Duplicad la pantalla de este móvil en la tele. Se juega con otros dos.',
        () => { quitarAviso(); activar(false); crearSala(); }),
      opcion('secundario', 'Sin tablero', 'Bastan dos móviles, uno por equipo.', () => {
        // Sin pantalla completa ni sonido de tele: al llegar la sala, este móvil pasa a jugar.
        for (const b of avisoSala.querySelectorAll('button')) b.disabled = true;
        cliente?.crearSala({ sinTablero: true });
      })),
    ...(mensaje ? [h('p', 'error', mensaje)] : []));
}
// Al volver atrás desde la partida, el navegador puede recuperar la portada con los botones apagados.
addEventListener('pageshow', (ev) => { if (ev.persisted) location.reload(); });

/** En línea: no hay sitio para crear o recuperar la sala. Se dice el motivo y se puede repetir. */
function alError(mensaje: string) {
  // Con código en la dirección se estaba recuperando: al recargar se vuelve a probar con la copia.
  if (salaDeRuta()) {
    return avisar('No se puede abrir la sala', mensaje, { texto: 'Volver a intentarlo', hacer: () => location.reload() });
  }
  // En el móvil se vuelve a la elección: la portada de la tele no se ve en vertical.
  if (esMovil) return elegirModo(mensaje);
  quitarAviso();
  inicio.hidden = false;
  inicio.classList.remove('fuera');
  botonGrande.disabled = false;
  fallo.textContent = mensaje;
  fallo.hidden = false;
}

function revisarBoton() {
  botonChico.hidden = !inicio.hidden || (activado && son.sonidoActivo() && (!!document.fullscreenElement || !document.fullscreenEnabled));
}
document.addEventListener('fullscreenchange', revisarBoton);
document.addEventListener('visibilitychange', () => {
  if (activado && document.visibilityState === 'visible') void mantenerEncendida();
});

// ---------- Vistas ----------
let vista: VistaTele | null = null;
let recibidaEn = 0;
let pantalla: Pantalla | null = null;
let clave = '';
/** Campanitas en vuelo por equipo: el marcador espera a que lleguen. */
const enVuelo: Record<Equipo, number> = { estrella: 0, hoguera: 0 };

function marcar() {
  if (!vista) return;
  for (const e of EQUIPOS) hud.puntos(e, Math.max(0, vista.puntos[e] - enVuelo[e]), vista.meta);
}

function volar(e: Equipo) {
  const desde = escena.cabeza(e);
  const icono = hud.destino(e).getBoundingClientRect();
  const marco = juego.getBoundingClientRect();
  const k = marco.width / 1920;
  const hasta = { x: (icono.x + icono.width / 2 - marco.x) / k, y: (icono.y + icono.height / 2 - marco.y) / k };
  const img = arte('campanita', 'volando');
  vuelos.append(img);
  enVuelo[e]++;
  particulas.destello(desde.x, desde.y, 34);
  const en = (x: number, y: number, s: number, giro: number) =>
    `translate(${x - 100}px, ${y - 110}px) scale(${s}) rotate(${giro}deg)`;
  const a = img.animate(
    [
      { transform: en(desde.x, desde.y, 0.3, -30), opacity: 0 },
      { transform: en(desde.x, desde.y - 110, 1.15, 22), opacity: 1, offset: 0.25 },
      { transform: en((desde.x + hasta.x) / 2, Math.min(desde.y, hasta.y) - 30, 0.95, -18), offset: 0.65 },
      { transform: en(hasta.x, hasta.y, 0.34, 0), opacity: 1 },
    ],
    { duration: 1250, easing: 'cubic-bezier(.45,.05,.4,1)' });
  const llegar = () => {
    img.remove();
    enVuelo[e] = Math.max(0, enVuelo[e] - 1);
    particulas.destello(hasta.x, hasta.y, 16, undefined, 0.6);
    marcar();
  };
  a.onfinish = llegar;
  a.oncancel = llegar;
}

function rotulo(mensaje: string, clase: string, ms: number) {
  const el = h('div', `rotulo-grande ${clase}`, mensaje);
  rotulos.replaceChildren(el);
  el.animate(
    [
      { transform: 'scale(.6)', opacity: 0 },
      { transform: 'scale(1.05)', opacity: 1, offset: 0.12 },
      { transform: 'scale(1)', opacity: 1, offset: 0.8 },
      { transform: 'scale(1)', opacity: 0 },
    ],
    { duration: ms, fill: 'forwards' }).onfinish = () => el.remove();
}

/** Cuándo suena la música: en el turno, bajita en la portada y el reparto, y «Adeste» al final. */
const AMBIENTE: Record<VistaTele['fase'], musica.Ambiente> = {
  bienvenida: 'fondo', apuntando: 'fondo', reparto: 'fondo', explicacion: 'silencio', preparado: 'silencio',
  cuenta: 'silencio', turno: 'turno', pausa: 'pausa', resumen: 'silencio', final: 'final',
};
let agachada = 0;

function atender(ev: Evento) {
  switch (ev.tipo) {
    case 'acierto':
      musica.agachar(true);
      clearTimeout(agachada);
      agachada = window.setTimeout(() => musica.agachar(false), 1200);
      son.campanita();
      volar(ev.equipo);
      escena.celebrar(ev.equipo);
      hud.avisar(ev.palabra, 'bien', 2200);
      break;
    case 'pase':
      son.pase();
      hud.avisar('Pasa', 'paso', 900);
      break;
    case 'deshecho':
      son.retroceso();
      hud.avisar('Deshecho', 'atras', 900);
      break;
    case 'correccion':
      son.retroceso();
      break;
    case 'finTiempo':
      son.campanaFin();
      hud.finTiempo();
      break;
    case 'mazoAgotado':
    case 'metaAlcanzada':
      son.campanaFin();
      break;
    case 'inicioTurno':
      son.tic(true);
      rotulo('¡Ya!', 'ya', 900);
      break;
    case 'ronda':
    case 'equipos':
      son.suave();
      break;
    case 'llegada':
      rotulos.replaceChildren();
      son.repique();
      break;
  }
}

export function alVista(v: VistaTele, eventos: Evento[], cuando: number) {
  const primera = vista === null;
  const antes = vista;
  vista = v;
  recibidaEn = cuando;
  sinSala = null;
  quitarAviso();
  if (activado && !inicio.hidden && !inicio.classList.contains('fuera')) quitarInicio();

  if (primera && v.fase !== 'bienvenida' && !activado) inicio.hidden = true;
  // Si la partida avanza sin haber pulsado el botón, que no tape el juego.
  if (!primera && v.fase !== 'bienvenida' && !activado) inicio.hidden = true;
  if (primera) revisarBoton();
  else if (!activado) revisarBoton();

  const nuevaClave = v.fase === 'explicacion' ? `${v.fase}${v.ronda}` : v.fase;
  if (nuevaClave !== clave) {
    clave = nuevaClave;
    pantalla?.el.remove();
    pantalla = montar(v);
    paneles.append(pantalla.el);
  }

  // Al recargar o al empezar otra partida, los pastores aparecen en su sitio sin caminar.
  const saltar = primera || (antes !== null && (antes.fase === 'reparto' || antes.fase === 'apuntando'));
  // Antes de pintar textos: con la HUD oculta no se podrían medir.
  const fondo = pantalla!.fondo;
  juego.classList.toggle('en-lamina', fondo === 'lamina');
  juego.dataset.fase = v.fase;
  escena.escaparate(fondo === 'belen');

  escena.actualizar(v.puntos, v.meta, v.fase === 'final' ? v.ganador : null, saltar);
  if (antes && antes.fase !== v.fase && v.fase !== 'turno') rotulos.replaceChildren();
  // Antes de los sonidos: la campana del final del tiempo suena sola, con la música cortada en seco.
  // La cuenta atrás tras una pausa sigue siendo pausa: la melodía continúa donde iba.
  const sigueEnPausa = v.fase === 'cuenta' && musica.ambienteActual() === 'pausa';
  if (!sigueEnPausa) musica.ambientar(AMBIENTE[v.fase], eventos.some((e) => e.tipo === 'finTiempo'));
  eventos.forEach(atender);
  marcar();
  hud.actualizar(v);
  pantalla!.actualizar(v);
  revisarRescates(v);
  // Solo en línea (hay código en la dirección): en casa no hay elección a la que volver.
  volver.hidden = !(esMovil && salaDeRuta() && v.fase === 'bienvenida' && !v.conectados.estrella && !v.conectados.hoguera);
}

export function alConexion(estado: EstadoConexion) {
  conexion.hidden = estado === 'conectado';
}

// Si las letras llegan tarde, se vuelve a medir todo.
void Promise.all(['400 40px "Lilita One"', '700 40px "Baloo 2"', '800 40px "Baloo 2"'].map((f) => document.fonts.load(f)))
  .then(() => {
    if (!vista) return;
    clave = '';
    alVista(vista, [], recibidaEn);
  });

// ---------- Bucle ----------
let anterior = performance.now();
let ultimoTic = 0;

function bucle(ahora: number) {
  requestAnimationFrame(bucle);
  const dt = Math.min(0.05, Math.max(0, (ahora - anterior) / 1000));
  anterior = ahora;
  const t = ahora / 1000;
  const v = vista;
  const enLamina = !v || pantalla?.fondo === 'lamina';
  if (!enLamina) escena.frame(t, dt, v && v.fase !== 'final' ? v.turno?.equipo ?? null : null);
  particulas.frame(t, dt, {
    escena: !enLamina,
    escaparate: pantalla?.fondo === 'belen',
    hayEstrellaGrande: v?.fase === 'final',
    final: v?.fase === 'final',
    mundo: escena.mundo,
  });
  if (!v) return;
  const ms = restanteAhora(v.reloj, recibidaEn);
  // En el resumen el reloj está parado como acabó el turno, también si la tele se acaba de recargar.
  hud.tiempo(v.reloj ? ms : v.config.segundos * 1000, !!v.reloj?.corriendo);
  if (v.fase === 'cuenta' && v.cuentaMs !== null) {
    const n = Math.max(1, Math.ceil((v.cuentaMs - (performance.now() - recibidaEn)) / 1000));
    (pantalla as PantallaCuenta).numero(n);
    if (n !== ultimoTic) { ultimoTic = n; son.tic(); }
  } else if (v.fase === 'turno') {
    const s = Math.ceil(ms / 1000);
    if (s <= 5 && s > 0 && s !== ultimoTic) { ultimoTic = s; musica.agachar(true); son.aviso(); }
  } else ultimoTic = 0;
}
requestAnimationFrame(bucle);

// ---------- Origen de las vistas ----------
const demo = new URLSearchParams(location.search).get('demo');
if (demo !== null) {
  void import('./demo.ts').then((m) => m.arrancarDemo(demo, alVista, alConexion));
} else {
  app.append(avisoSala);
  cliente = conectar<VistaTele>({ rol: 'tele', alVista, alConexion, alSala, alError });
  addEventListener('keydown', (ev) => {
    if (ev.key.toLowerCase() === 'i' && !ev.ctrlKey && !ev.metaKey) cliente?.cambiarIp();
  });
}
