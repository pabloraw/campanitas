// Modo en línea de punta a punta: TRES familias a la vez (dos con tablero, 2 teles y 4 móviles, y una sin
// tablero, solo 2 móviles) en Chrome headless contra el servidor de producción, con un reinicio sin disco
// a mitad de partida.
//   npm run e2e:enlinea
// E2E_PUERTO (24961), E2E_CAPTURAS=carpeta (guarda imágenes), E2E_VER=1 (ventanas visibles).
// Usa una carpeta de estado temporal. No sale a internet ni despliega nada.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const PUERTO = Number(process.env.E2E_PUERTO || 24961);
const BASE = `http://localhost:${PUERTO}`;
const CAPTURAS = process.env.E2E_CAPTURAS;
const estado = mkdtempSync(join(tmpdir(), 'campanitas-e2e-enlinea-'));
if (CAPTURAS) mkdirSync(CAPTURAS, { recursive: true });

const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const paso = (t) => console.log(`- ${t}`);
async function hasta(que, fn, ms = 20000) {
  const fin = Date.now() + ms;
  for (;;) {
    const r = await fn();
    if (r) return r;
    if (Date.now() > fin) throw new Error(`No ha llegado a pasar: ${que}`);
    await dormir(50);
  }
}

// ---------- Servidor, arrancado como en el hosting ----------
let servidor = null;
let salida = '';
async function arrancar() {
  salida = '';
  servidor = spawn('npm', ['run', 'produccion'], {
    cwd: raiz, detached: true,
    env: { ...process.env, MODO: 'online', PORT: String(PUERTO), PUERTO: '', DIR_ESTADO: estado, CLAVE_RESPALDO: 'clave del e2e', URL_PUBLICA: '', RENDER_EXTERNAL_URL: '' },
  });
  servidor.stdout.on('data', (d) => { salida += d; });
  servidor.stderr.on('data', (d) => { salida += d; });
  await hasta('arranca el servidor', () => {
    if (servidor.exitCode !== null) throw new Error(`El servidor ha salido:\n${salida}`);
    return salida.includes('Para salir');
  }, 60000);
}
async function parar() {
  if (!servidor || servidor.exitCode !== null) return;
  const fin = new Promise((r) => servidor.once('exit', r));
  try { process.kill(-servidor.pid, 'SIGTERM'); } catch { /* ya no está */ }
  await fin;
  await hasta('se libera el puerto', () => fetch(`${BASE}/salud`).then(() => false, () => true));
}

// ---------- Pantallas ----------
const errores = [];
async function abrir(navegador, nombre, movil) {
  const contexto = await navegador.newContext(movil
    ? { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true }
    : { viewport: { width: 1920, height: 1080 } });
  const page = await contexto.newPage();
  const p = { nombre, page, vista: null, tramas: [] };
  page.on('pageerror', (e) => errores.push(`${nombre}: ${e.message}`));
  page.on('console', (m) => {
    // Los avisos de conexión son normales al reiniciar el servidor.
    if (m.type() === 'error' && !/WebSocket|ERR_CONNECTION|Failed to load resource/.test(m.text())) errores.push(`${nombre}: ${m.text()}`);
  });
  page.on('response', (r) => { if (r.status() >= 400) errores.push(`${nombre}: ${r.status()} ${r.url()}`); });
  page.on('websocket', (ws) => ws.on('framereceived', ({ payload }) => {
    p.tramas.push(String(payload));
    const m = JSON.parse(String(payload));
    if (m.t === 'vista') p.vista = m.vista;
  }));
  return p;
}
const foto = async (p, nombre) => {
  if (!CAPTURAS) return;
  await dormir(900);
  await p.page.screenshot({ path: join(CAPTURAS, `${nombre}-${p.nombre}.png`) });
};
const fase = (p, f, ms) => hasta(`${p.nombre} en «${f}»`, () => p.vista?.fase === f, ms);
const boton = (p, texto) => p.page.getByRole('button', { name: texto, exact: true });
/** Al cambiar de pantalla el móvil ignora los toques un momento. */
const libre = (p) => p.page.waitForFunction(() => !document.documentElement.hasAttribute('data-recien'));
/** Toca cuando el botón ya está y el móvil atiende, como haría una persona. */
const clic = async (p, elemento) => { await elemento.waitFor(); await libre(p); await elemento.click(); };
const pulsar = (p, texto) => clic(p, boton(p, texto));
/** El título se ve entero dentro de la pantalla, no solo existe. */
async function titulo(p, texto) {
  const h = p.page.getByRole('heading', { name: texto });
  await h.waitFor();
  const { x, y, width, height } = await h.boundingBox();
  const v = p.page.viewportSize();
  assert.ok(x >= 0 && y >= 0 && x + width <= v.width && y + height <= v.height, `«${texto}» queda fuera de la pantalla de ${p.nombre}`);
}
const codigoDe = (p) => /\/s\/([2-9A-HJKMNP-Z]{6})$/.exec(new URL(p.page.url()).pathname)?.[1];

// ---------- Familias ----------
/** La pantalla por la que se sigue la partida: la tele; sin tablero, el móvil de la estrella. */
const mesa = (f) => f.tele ?? f.moviles.estrella;
const juega = (f) => f.moviles[mesa(f).vista.turno.equipo];
const rival = (f) => f.moviles[mesa(f).vista.turno.equipo === 'estrella' ? 'hoguera' : 'estrella'];
const todos = (f) => [...(f.tele ? [f.tele] : []), f.moviles.estrella, f.moviles.hoguera];

async function crearFamilia(navegador, n, nombres, teleMovil = false) {
  const tele = await abrir(navegador, `tele-${n}`, teleMovil);
  await tele.page.goto(`${BASE}/`);
  if (teleMovil) {
    await boton(tele, 'Con tablero en la tele').click();
    const girar = tele.page.getByText('Poned el móvil en horizontal');
    await girar.waitFor();
    // Quien se equivoca puede volver a la elección mientras no haya entrado nadie.
    await pulsar(tele, 'Volver');
    await pulsar(tele, 'Con tablero en la tele');
    await girar.waitFor();
    await foto(tele, '02-girar');
    await tele.page.setViewportSize({ width: 812, height: 375 });
    await girar.waitFor({ state: 'hidden' });
  } else {
    await boton(tele, 'Empezar').waitFor();
    await foto(tele, '02-inicio');
    await tele.page.locator('button.empezar').click({ force: true }); // late sin parar
  }
  const codigo = await hasta('la dirección lleva el código', () => codigoDe(tele));
  await fase(tele, 'bienvenida');
  if (teleMovil) {
    await hasta('el juego cabe entero y llena el alto del móvil', async () => {
      const m = await tele.page.locator('.juego').boundingBox();
      return m.x >= -1 && m.y >= -1 && m.x + m.width <= 813 && m.y + m.height <= 376 && m.height > 370;
    });
  }
  const moviles = {};
  for (const e of ['estrella', 'hoguera']) {
    const { url, qr } = tele.vista.conexion.enlaces[e];
    assert.equal(url, `${BASE}/s/${codigo}/m/${e}`);
    assert.ok(qr.startsWith('data:image/'));
    moviles[e] = await abrir(navegador, `${e}-${n}`, true);
  }
  await foto(tele, '03-portada');
  for (const e of ['estrella', 'hoguera']) await moviles[e].page.goto(tele.vista.conexion.enlaces[e].url);
  await hasta('entran los dos', () => tele.vista.conectados.estrella && tele.vista.conectados.hoguera);
  assert.equal(await boton(tele, 'Volver').count(), 0, 'con los móviles dentro ya no se vuelve');
  return { n, codigo, nombres, tele, moviles };
}

const sinMencionarLaTele = async (p) =>
  assert.doesNotMatch(await p.page.locator('body').innerText(), /\btele\b/i, `${p.nombre} habla de la tele`);

async function crearSinTablero(navegador, nombres) {
  const moviles = {};
  for (const e of ['estrella', 'hoguera']) moviles[e] = await abrir(navegador, `${e}-c`, true);
  const { estrella, hoguera } = moviles;
  await estrella.page.goto(`${BASE}/`);
  await pulsar(estrella, 'Sin tablero');
  const codigo = await hasta('este móvil pasa a jugar', () => {
    const url = new URL(estrella.page.url());
    return url.searchParams.has('sinTablero') && /^\/s\/([2-9A-HJKMNP-Z]{6})\/m\/estrella$/.exec(url.pathname)?.[1];
  });
  await hasta('bienvenida sin tablero', () => estrella.vista?.pantalla === 'bienvenida');
  // La portada no queda en el historial (about:blank y la partida): «atrás» no vuelve a la elección.
  assert.equal(await estrella.page.evaluate(() => history.length), 2);
  assert.equal(estrella.vista.sinTablero, true);
  const { url, qr } = estrella.vista.enlaces.hoguera;
  assert.equal(url, `${BASE}/s/${codigo}/m/hoguera?sinTablero`);
  assert.ok(qr.startsWith('data:image/'));
  await sinMencionarLaTele(estrella);
  await foto(estrella, '03-falta-el-otro');
  await hoguera.page.goto(url);
  await hasta('entran los dos', () => hoguera.vista && estrella.vista.conectados.hoguera);
  await sinMencionarLaTele(hoguera);
  return { n: 'c', codigo, nombres, tele: null, moviles };
}

/** Recargar el móvil que juega, a mitad de turno: vuelve a su sala y sigue. */
async function recargarMovil(f) {
  const m = juega(f);
  const { puntos, restantes } = m.vista;
  m.vista = null;
  await m.page.reload();
  await hasta('el móvil recargado vuelve', () => ['turno', 'pausa'].includes(m.vista?.fase));
  assert.deepEqual(m.vista.puntos, puntos);
  assert.equal(m.vista.restantes, restantes);
  if (m.vista.fase === 'pausa') await pulsar(m, 'Reanudar');
  await hasta('sigue el turno', () => m.vista.pantalla === 'turno-juega' && mesa(f).vista.fase === 'turno');
}

async function preparar(f, anfitrion) {
  const a = f.moviles[anfitrion];
  await boton(a, 'Apuntar jugadores').waitFor();
  if (f.n === 'a') await foto(a, '04-bienvenida');
  await pulsar(a, 'Apuntar jugadores');
  const casilla = a.page.locator('#nombre');
  await casilla.waitFor();
  await libre(a);
  for (const n of f.nombres) { await casilla.fill(n); await casilla.press('Enter'); }
  await hasta('los nombres', () => mesa(f).vista.jugadores.length === f.nombres.length);
  await a.page.locator('.ajustes').getByRole('button', { name: 'Menos palabras' }).click();
  await hasta('20 palabras', () => mesa(f).vista.config.cartas === 20);
  await pulsar(a, 'Formar los equipos');
  await fase(mesa(f), 'reparto');
  await dormir(500);
  await pulsar(a, 'Empezar');
  await fase(mesa(f), 'explicacion');
}

/** Pulsa un botón del turno y espera a que el servidor lo cuente. */
async function jugada(f, clase) {
  const m = juega(f);
  const seq = m.vista.seq;
  const cambiado = () => m.vista.pantalla !== 'turno-juega' || m.vista.seq !== seq;
  await hasta(`${f.n}: cuenta la pulsación «${clase}»`, async () => {
    if (cambiado()) return true;
    await m.page.locator(`.pantalla.turno:not(.bloqueado) ${clase}`).click({ timeout: 500 }).catch(() => {});
    await dormir(150);
    return cambiado();
  });
  const { revision } = m.vista;
  await hasta(`${f.n}: la partida se entera`, () => mesa(f).vista.revision >= revision);
}

async function empezarTurno(f) {
  if (mesa(f).vista.fase === 'explicacion') await pulsar(juega(f), 'Entendido');
  await fase(mesa(f), 'preparado');
  const m = juega(f);
  await pulsar(m, 'Empezar turno');
  await fase(mesa(f), 'turno', 10000);
  await hasta('palabra en el móvil', () => m.vista.pantalla === 'turno-juega');
  return m;
}

/** La palabra en pantalla y las pasadas no llegan a la tele ni al rival de esa sala. */
function sinFugas(f, palabras) {
  for (const p of [...(f.tele ? [f.tele] : []), rival(f)])
    for (const palabra of palabras)
      assert.ok(!p.tramas.some((t) => t.includes(JSON.stringify(palabra))), `«${palabra}» ha llegado a ${p.nombre}`);
}

/** Primer turno: un pase y dos aciertos, y se queda a medias. */
async function medioTurno(f) {
  const m = await empezarTurno(f);
  const pasada = m.vista.palabra.texto;
  await jugada(f, '.pasar');
  await jugada(f, '.acertar');
  await jugada(f, '.acertar');
  sinFugas(f, [pasada, m.vista.palabra.texto]);
}

async function hastaElFinal(f) {
  const rondas = new Set([mesa(f).vista.ronda]);
  for (let turnos = 0; mesa(f).vista.fase !== 'final'; turnos++) {
    assert.ok(turnos < 20, 'la partida no acaba');
    rondas.add(mesa(f).vista.ronda);
    if (mesa(f).vista.fase !== 'turno') await empezarTurno(f);
    while (mesa(f).vista.fase === 'turno') await jugada(f, '.acertar');
    await fase(mesa(f), 'resumen');
    if (f.n === 'c' && turnos === 0) {
      await foto(juega(f), '07-resumen');
      await foto(rival(f), '07-resumen-rival');
    }
    await clic(juega(f), juega(f).page.locator('.pantalla:has(.boton.principal) .pie button', { hasText: /^Confirmar/ }));
    await hasta('resumen confirmado', () => mesa(f).vista.fase !== 'resumen');
  }
  const { puntos, ganador, meta } = mesa(f).vista;
  console.log(`  Familia ${f.n}: estrella ${puntos.estrella}, hoguera ${puntos.hoguera}, meta ${meta}, gana ${ganador}, rondas ${[...rondas].join(', ')}`);
  assert.deepEqual([...rondas], [1, 2, 3]);
  assert.ok(ganador === 'empate' ? puntos.estrella === puntos.hoguera : puntos[ganador] >= meta);
}

const compilar = spawnSync('npm', ['run', 'build'], { cwd: raiz, stdio: 'inherit' });
if (compilar.status !== 0) process.exit(1);
await arrancar();
const navegador = await chromium.launch({ channel: 'chrome', headless: !process.env.E2E_VER });
try {
  paso('La portada en un móvil pregunta cómo se va a jugar');
  const curioso = await abrir(navegador, 'curioso', true);
  await curioso.page.goto(`${BASE}/`);
  await titulo(curioso, '¿Cómo vais a jugar?');
  await boton(curioso, 'Con tablero en la tele').waitFor();
  await boton(curioso, 'Sin tablero').waitFor();
  await foto(curioso, '01-portada-en-movil');

  paso('Dos teles (un ordenador y un móvil) crean su sala y entran cuatro móviles');
  const a = await crearFamilia(navegador, 'a', ['Anselmo', 'Brígida', 'Casilda', 'Dimas']);
  const b = await crearFamilia(navegador, 'b', ['Eufrasio', 'Fuencisla', 'Gervasio', 'Hermelinda'], true);
  paso('Una tercera familia juega sin tablero, con dos móviles');
  const c = await crearSinTablero(navegador, ['Indalecio', 'Jacinta', 'Leocadio', 'Macaria']);
  const familias = [a, b, c];
  assert.equal(new Set(familias.map((f) => f.codigo)).size, 3);

  paso('Sala inventada: aviso en el móvil y en la tele, con una sola acción');
  await curioso.page.goto(`${BASE}/s/ZZZZZZ/m/estrella`);
  await titulo(curioso, 'Esta sala no existe o ha caducado');
  assert.equal(await curioso.page.getByRole('button').count(), 1);
  await foto(curioso, '05-sala-inexistente');
  const otra = await abrir(navegador, 'tele-caducada', false);
  await otra.page.goto(`${BASE}/s/ZZZZZZ`);
  await titulo(otra, 'Esta sala ya no existe');
  await foto(otra, '05-sala-inexistente');
  await pulsar(otra, 'Crear una sala nueva');
  await hasta('sala nueva', () => codigoDe(otra) && codigoDe(otra) !== 'ZZZZZZ');
  await fase(otra, 'bienvenida');
  await otra.page.context().close();

  paso('Sala sin tablero que no existe: el móvil no habla de la tele');
  await curioso.page.goto(`${BASE}/s/ZZZZZZ/m/hoguera?sinTablero`);
  await titulo(curioso, 'Esta sala no existe o ha caducado');
  await sinMencionarLaTele(curioso);

  paso('Las tres preparan y empiezan a la vez');
  await Promise.all([preparar(a, 'estrella'), preparar(b, 'hoguera'), preparar(c, 'estrella')]);
  await Promise.all(familias.map(medioTurno));
  await foto(juega(c), '07-turno');

  paso('Sin tablero: recargar el móvil que juega a mitad de turno');
  await recargarMovil(c);

  paso('Recargar la tele vuelve a la misma sala');
  a.tele.vista = null;
  await a.tele.page.reload();
  await fase(a.tele, 'turno');
  assert.equal(codigoDe(a.tele), a.codigo);
  assert.equal(a.tele.vista.puntos[a.tele.vista.turno.equipo], 2);

  paso('El servidor se reinicia y pierde el disco: las teles y, sin tablero, los móviles devuelven su copia cifrada');
  const antes = familias.map((f) => ({ puntos: mesa(f).vista.puntos, restantes: mesa(f).vista.restantes, palabra: juega(f).vista.palabra.texto }));
  for (const [i, f] of familias.entries()) {
    for (const p of f.tele ? [f.tele] : todos(f)) {
      const copia = await p.page.evaluate((c) => JSON.parse(localStorage.getItem(`campanitas.copia.${c}`)).datos, f.codigo);
      const claro = Buffer.from(copia, 'base64').toString('utf8');
      assert.ok(copia.length > 500 && !claro.includes(antes[i].palabra) && !claro.includes(f.nombres[0]), 'la copia va cifrada');
    }
  }
  await parar();
  rmSync(join(estado, 'salas'), { recursive: true, force: true });
  for (const f of familias) for (const p of todos(f)) p.vista = null;
  await dormir(1500);
  await foto(a.moviles.estrella, '06-sin-conexion');
  await arrancar();
  for (const [i, f] of familias.entries()) {
    for (const p of todos(f)) await fase(p, 'pausa', 30000);
    assert.deepEqual(mesa(f).vista.puntos, antes[i].puntos);
    assert.equal(mesa(f).vista.restantes, antes[i].restantes);
    if (f.tele) assert.equal(codigoDe(f.tele), f.codigo);
  }
  assert.ok(todos(c).every((p) => p.vista.sinTablero), 'sigue siendo sin tablero');
  await foto(a.tele, '07-recuperada');
  await foto(juega(a), '07-recuperada');
  await foto(rival(c), '07-recuperada');
  for (const [i, f] of familias.entries()) {
    const m = juega(f);
    await pulsar(m, 'Reanudar');
    await fase(mesa(f), 'turno', 10000);
    await hasta('la misma palabra', () => m.vista.pantalla === 'turno-juega' && m.vista.palabra.texto === antes[i].palabra);
  }
  await foto(rival(c), '07-turno-del-otro');

  paso('Las tres partidas hasta el portal, a la vez');
  await Promise.all(familias.map(hastaElFinal));
  await dormir(5000);
  for (const f of [a, b]) await foto(f.tele, '08-final');
  for (const p of [a.moviles.estrella, ...todos(c)]) await foto(p, '08-final');
  for (const p of todos(c)) assert.equal(p.vista.ganador, mesa(c).vista.ganador);
  // Sin tablero, a ningún móvil le ha llegado la palabra de un turno que no era suyo.
  for (const [e, p] of Object.entries(c.moviles)) {
    const ajenas = p.tramas.map((t) => JSON.parse(t))
      .filter((m) => m.t === 'vista' && m.vista.palabra && (m.vista.pantalla !== 'turno-juega' || m.vista.turno.equipo !== e));
    assert.equal(ajenas.length, 0, `${p.nombre} ha recibido palabras del otro`);
  }

  paso('Otra partida en una sala no toca las otras, y sin tablero sigue sin tablero');
  const revision = b.tele.vista.revision;
  await pulsar(a.moviles.estrella, 'Otra partida');
  await fase(a.tele, 'reparto');
  await pulsar(c.moviles.estrella, 'Otra partida');
  await fase(c.moviles.estrella, 'reparto');
  assert.equal(c.moviles.estrella.vista.sinTablero, true);
  await dormir(500);
  assert.equal(b.tele.vista.fase, 'final');
  assert.equal(b.tele.vista.revision, revision);

  paso('Ningún mensaje de una sala ha llegado a otra');
  for (const de of familias) {
    for (const ajena of familias.filter((f) => f !== de)) {
      const recibido = todos(ajena).flatMap((p) => p.tramas).filter((t) => !t.startsWith('{"t":"copia"')).join('\n');
      assert.ok(recibido.length > 1000);
      for (const x of [de.codigo, ...de.nombres]) assert.ok(!recibido.includes(x), `«${x}» ha llegado a la familia ${ajena.n}`);
    }
  }

  paso('Demasiadas salas desde el mismo sitio: la tele lo dice');
  const ws = new WebSocket(`ws://localhost:${PUERTO}/ws`);
  await new Promise((r) => ws.addEventListener('open', r));
  let negada = false;
  ws.addEventListener('message', (ev) => { if (JSON.parse(ev.data).t === 'error') negada = true; });
  for (let i = 0; i < 25; i++) ws.send(JSON.stringify({ t: 'sala.crear' }));
  await hasta('el límite', () => negada);
  ws.close();
  const tarde = await abrir(navegador, 'tele-limite', false);
  await tarde.page.goto(`${BASE}/`);
  await boton(tarde, 'Empezar').waitFor();
  await dormir(500);
  await tarde.page.locator('button.empezar').click({ force: true });
  await tarde.page.getByText('Se han creado muchas salas seguidas').waitFor();
  await foto(tarde, '09-demasiadas-salas');

  assert.deepEqual(errores, [], 'errores en las pantallas');
  console.log('\nTres partidas en línea correctas.');
} catch (e) {
  console.error(`\nFALLO: ${e.stack}\n\nErrores de las pantallas:\n${errores.join('\n')}\n\nServidor:\n${salida}`);
  process.exitCode = 1;
} finally {
  await navegador.close();
  await parar();
  rmSync(estado, { recursive: true, force: true });
}
