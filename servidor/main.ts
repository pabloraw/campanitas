// Arranque: opciones, baraja, servidor, mensajes de consola y navegador.
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { isIPv4 } from 'node:net';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validarBaraja, type Baraja } from '../compartido/baraja-tipos.ts';
import { PUERTO_POR_DEFECTO } from '../compartido/constantes.ts';
import { NOMBRE_EQUIPO } from '../compartido/textos.ts';
import { arrancarEnLinea } from './enlinea.ts';
import { arrancarServidor } from './servidor.ts';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2);

function salir(mensaje: string): never {
  console.error(`\n${mensaje}\n`);
  process.exit(1);
}

/** Acepta `--nombre valor` y `--nombre=valor`. */
function opcion(nombre: string): string | undefined {
  for (let i = 0; i < args.length; i++) {
    if (args[i] === nombre) return args[i + 1];
    if (args[i]!.startsWith(`${nombre}=`)) return args[i]!.slice(nombre.length + 1);
  }
  return undefined;
}

const enLinea = process.env.MODO === 'online';
// El hosting dice el puerto con PORT; en casa no se mira, para no cambiar nada.
const pedido = process.env.PUERTO || (enLinea ? process.env.PORT : undefined);
const puerto = Number(pedido || PUERTO_POR_DEFECTO);
if (!Number.isInteger(puerto) || puerto < 0 || puerto > 65535) salir(`PUERTO no es un número de puerto: ${pedido}`);

let ip = opcion('--ip');
if (ip !== undefined && !isIPv4(ip)) {
  console.warn(`Aviso: --ip «${ip}» no es una dirección IPv4; se ignora.`);
  ip = undefined;
}
let url = opcion('--url');
if (url !== undefined && !/^https?:\/\/[^\s/]+/.test(url)) {
  console.warn(`Aviso: --url «${url}» no empieza por http:// o https://; se ignora.`);
  url = undefined;
}

let baraja: Baraja;
try {
  baraja = validarBaraja(JSON.parse(readFileSync(join(raiz, 'baraja.json'), 'utf8')));
} catch (e) {
  const m = (e as Error).message;
  salir(m.startsWith('baraja.json') ? m : `No se puede leer baraja.json: ${m}`);
}

process.on('uncaughtException', (e) => console.error('Error inesperado, la partida sigue:', e));
process.on('unhandledRejection', (e) => console.error('Error inesperado, la partida sigue:', e));

const dirEstado = resolve(raiz, process.env.DIR_ESTADO || 'estado');
const compilacion = process.env.HUELLA || process.env.RENDER_GIT_COMMIT?.slice(0, 12) || 'dev';
const noArranca = (e: NodeJS.ErrnoException) => salir(
  e.code === 'EADDRINUSE'
    ? `El puerto ${puerto} está ocupado. ¿Hay otra Campanitas abierta? Ciérrala, o usa otro puerto: PUERTO=${puerto + 1} npm start`
    : `No se ha podido arrancar: ${e.message}`,
);
/** Guarda antes de salir. */
const alSalir = (parar: () => void) => {
  for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const)
    process.once(s, () => {
      parar();
      process.exit(0);
    });
};

if (enLinea) await arrancarEnModoEnLinea();
else await arrancarEnCasa();

/** Una sala por tele, sin abrir navegador ni mirar las redes. */
async function arrancarEnModoEnLinea() {
  // Con `||`: una variable definida pero vacía no cuenta.
  const publica = url || process.env.URL_PUBLICA || process.env.RENDER_EXTERNAL_URL || undefined;
  const clave = process.env.CLAVE_RESPALDO || undefined;
  const s = await arrancarEnLinea({ raiz, dirEstado, puerto, baraja, compilacion, url: publica, clave }).catch(noArranca);
  console.log([
    '', '=== CAMPANITAS, modo en línea ===', '',
    `Escuchando en el puerto ${s.puerto}.`,
    publica ? `Dirección pública: ${publica}` : 'La dirección de los QR será la de cada visita.',
    ...(clave ? [] : ['Aviso: sin CLAVE_RESPALDO las teles no guardan copia de la partida.']),
    ...(existsSync(join(raiz, 'dist', 'tele', 'index.html')) ? [] : ['Aviso: faltan las pantallas compiladas (npm run build).']),
    '', 'Para salir: Ctrl+C', '',
  ].join('\n'));
  alSalir(s.parar);
}

async function arrancarEnCasa() {
  const servidor = await arrancarServidor({
    raiz, dirEstado, puerto, baraja, ip, url,
    compilacion,
    nueva: args.includes('--nueva'),
  }).catch(noArranca);

  const tele = `http://localhost:${servidor.puerto}/tele`;
  const conexion = servidor.conexion();
  const lineas = ['', '=== CAMPANITAS ===', '', `Tele (en este portátil):  ${tele}`];
  for (const equipo of ['estrella', 'hoguera'] as const)
    lineas.push(`Móvil, ${NOMBRE_EQUIPO[equipo]}:  ${conexion.enlaces[equipo].url}`);
  lineas.push('');
  const otras = conexion.ips.filter((x) => x !== conexion.ip);
  if (conexion.publica) lineas.push('Los QR usan la URL pública de --url.');
  if (conexion.ip === 'localhost')
    lineas.push('AVISO: no hay red local. Conecta el portátil a la wifi; los móviles no pueden entrar con localhost.');
  else {
    lineas.push(`IP elegida: ${conexion.ip}`);
    if (ip === conexion.ip) lineas.push('(indicada con --ip)');
    lineas.push(otras.length
      ? `Otras IP: ${otras.join(', ')} (se cambia con la tecla I en la tele, o con npm start -- --ip X)`
      : 'No hay más direcciones de red.');
  }
  lineas.push('');
  for (const aviso of servidor.avisos) lineas.push(`Aviso: ${aviso}`);
  const r = servidor.recuperada;
  lineas.push(r
    ? `Partida recuperada: ${r.jugadores.length} personas, fase «${r.fase}», estrella ${r.puntos.estrella}, hoguera ${r.puntos.hoguera}. Para empezar de cero: npm run nueva`
    : 'Partida nueva.');
  if (!existsSync(join(raiz, 'dist', 'tele', 'index.html')) && process.env.HUELLA)
    lineas.push('Aviso: faltan las pantallas compiladas (npm run build).');
  lineas.push('', 'Para salir: Ctrl+C', '');
  console.log(lineas.join('\n'));

  if (!args.includes('--sin-navegador')) {
    const [orden, ...resto] =
      process.platform === 'win32' ? ['cmd', '/c', 'start', '', tele]
      : process.platform === 'darwin' ? ['open', tele]
      : ['xdg-open', tele];
    const hijo = spawn(orden!, resto, { stdio: 'ignore', detached: true });
    hijo.on('error', () => console.log(`Abre tú el navegador en ${tele}`));
    hijo.unref();
  }

  alSalir(() => servidor.partida.parar());
}
