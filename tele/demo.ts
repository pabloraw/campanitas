// ?demo=<estado> para ver la tele sin servidor. Usa la máquina real con palabras de pega.
// Teclas: A acierto, P pase, D deshacer, F fin del tiempo. Con &auto=1 acierta solo.
import QRCode from 'qrcode';
import { aplicar, avanzar, estadoInicial } from '../compartido/maquina.ts';
import { vistaTele, type ConexionTele, type VistaTele } from '../compartido/vistas.ts';
import { metaPara, otroEquipo, type Equipo } from '../compartido/constantes.ts';
import { maxCartas } from '../compartido/baraja-tipos.ts';
import type { Accion, Estado, Evento } from '../compartido/tipos.ts';
import type { EstadoConexion } from '../compartido/cliente.ts';

const NOMBRES = [
  'Abuela Carmen', 'Abuelo José Manuel', 'Pablo', 'Lucía', 'Marta', 'Javier', 'Tía Inmaculada', 'Álvaro', 'Nieves', 'Gonzalo',
  'María del Carmen', 'Rafa', 'Belén', 'Tío Francisco', 'Rocío', 'Santiago', 'Teresa', 'Ignacio', 'Paloma', 'Jaime',
  'Cristina', 'Manolo', 'Elena', 'Juan Pablo', 'Sofía', 'Andrés', 'Pilar', 'Diego', 'Inés', 'Fernando',
  'Almudena', 'Quique', 'Begoña', 'Nacho', 'Clara', 'Luis Miguel', 'Macarena', 'Tomás', 'Victoria', 'Guillermo',
];
const BARAJA = {
  categorias: ['Belén', 'Comida', 'Objetos', 'Casa'].map((nombre, c) => ({
    nombre,
    palabras: ['Zambomba', 'Turrón de Jijona', 'Pesebre', 'Pandereta', 'Mazapán', 'La mula', 'Villancico', 'Brasero', 'Uvas', 'Roscón', 'Candela', 'Posada', 'Incienso', 'Rebaño', 'Polvorón']
      .map((p) => (c ? `${p} ${c + 1}` : p)),
  })),
};

export async function arrancarDemo(
  estado: string,
  alVista: (v: VistaTele, e: Evento[], en: number) => void,
  alConexion: (e: EstadoConexion) => void,
) {
  const q = new URLSearchParams(location.search);
  const enlace = async (e: Equipo) => {
    const url = `http://192.168.1.34:2412/m/${e}`;
    return { url, qr: await QRCode.toDataURL(url, { margin: 1, width: 600 }) };
  };
  const conexion: ConexionTele = {
    enlaces: { estrella: await enlace('estrella'), hoguera: await enlace('hoguera') },
    ips: ['192.168.1.34', '10.0.0.5'], ip: '192.168.1.34', publica: false,
  };
  const conectados = { estrella: true, hoguera: true };
  let s: Estado = estadoInicial();
  let reloj = Date.now();
  let pendientes: Evento[] = [];

  const accion = (a: Accion, e: Equipo = 'estrella') => {
    reloj += 500;
    const r = aplicar(s, a, e, { ahora: reloj, azar: Math.random, conectados, baraja: BARAJA });
    if (r.error) console.warn(r.error);
    s = r.estado;
    pendientes.push(...r.eventos);
  };
  const pasarTiempo = (ms: number) => {
    reloj += ms;
    const r = avanzar(s, { ahora: reloj, azar: Math.random });
    s = r.estado;
    pendientes.push(...r.eventos);
  };
  const emitir = () => {
    alVista(vistaTele(s, { ahora: reloj, conectados: { ...conectados }, maxCartas: maxCartas(BARAJA) }, conexion), pendientes, performance.now());
    pendientes = [];
  };
  const juega = () => s.turno!.equipo;
  const acertar = () => accion({ tipo: 'turno.acertar', seq: s.turno!.seq }, juega());
  const pasar = () => accion({ tipo: 'turno.pasar', seq: s.turno!.seq }, juega());

  alConexion('conectado');

  const preparar = () => {
    if (estado === 'inicio') return;
    if (estado === 'portada') { conectados.estrella = conectados.hoguera = false; return; }
    if (estado === 'conectado') { conectados.hoguera = false; return; }
    if (estado === 'conectados') return;
    accion({ tipo: 'apuntar.reclamar' });
    const n = Number(q.get('n') ?? (estado.endsWith('40') ? 40 : 20));
    for (const nombre of NOMBRES.slice(0, n)) accion({ tipo: 'jugador.anadir', nombre });
    if (estado.startsWith('apuntando')) return;
    accion({ tipo: 'jugadores.listo' });
    if (estado.startsWith('reparto')) return;
    accion({ tipo: 'partida.empezar' });
    s.ronda = Number(q.get('ronda') ?? 1) as 1 | 2 | 3;
    if (estado === 'explicacion') return;
    const e = juega(), o = otroEquipo(e);
    s.puntos[e] = Number(q.get('a') ?? 23);
    s.puntos[o] = Number(q.get('b') ?? 31);
    accion({ tipo: 'ronda.entendido' }, e);
    if (estado === 'preparado') return;
    accion({ tipo: 'turno.empezar' }, e);
    if (estado === 'cuenta') return;
    pasarTiempo(3000);
    if (estado === 'final' || estado === 'empate') {
      const meta = metaPara(s.palabras.length);
      s.puntos[e] = meta - (estado === 'empate' ? 2 : 1);
      s.puntos[o] = estado === 'empate' ? meta - 1 : Math.round(meta * 0.75);
      if (estado === 'empate') {
        acertar();
        s.mazo = [];
        s.ronda = 3;
        s.fase = 'resumen';
      } else acertar();
      accion({ tipo: 'resumen.confirmar' }, e);
      return;
    }
    for (let i = 0; i < Number(q.get('n') ?? 5); i++) acertar();
    pasar();
    pasar();
    if (estado === 'turno') { reloj += Number(q.get('t') ?? 9000); return; }
    if (estado === 'pausa') { accion({ tipo: 'turno.pausar' }, e); return; }
    pasarTiempo(60000);
  };
  preparar();
  // Primera vista sin eventos, como al conectar de verdad.
  pendientes = [];
  emitir();

  const vivo = () => {
    reloj = Math.max(reloj, s.finEn && s.fase === 'turno' ? s.finEn - 25000 : reloj);
    emitir();
  };
  addEventListener('keydown', (ev) => {
    const k = ev.key.toLowerCase();
    if (!s.turno) return;
    if (k === 'a') acertar();
    else if (k === 'p') pasar();
    else if (k === 'd') accion({ tipo: 'turno.deshacer', seq: s.turno.seq }, juega());
    else if (k === 'f') pasarTiempo(120000);
    else return;
    vivo();
  });
  if (q.get('auto')) setInterval(() => { if (s.fase === 'turno') { acertar(); vivo(); } }, 2500);
}
