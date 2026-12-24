// Partida completa de principio a fin contra `npm start` real: tele y dos móviles en Chrome headless.
//   npm run e2e
// E2E_PUERTO (24950), E2E_CAPTURAS=carpeta (guarda imágenes), E2E_PAUSA_MS (ir más despacio),
// E2E_VER=1 (ventanas visibles). Usa una carpeta de estado temporal: no toca la partida de estado/.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { networkInterfaces, tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const PUERTO = Number(process.env.E2E_PUERTO || 24950);
const PAUSA = Number(process.env.E2E_PAUSA_MS || 0);
const CAPTURAS = process.env.E2E_CAPTURAS;
const estado = mkdtempSync(join(tmpdir(), 'campanitas-e2e-'));
if (CAPTURAS) mkdirSync(CAPTURAS, { recursive: true });

const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const paso = (t) => console.log(`- ${t}`);
async function hasta(que, fn, ms = 15000) {
  const fin = Date.now() + ms;
  for (;;) {
    const r = await fn();
    if (r) return r;
    if (Date.now() > fin) throw new Error(`No ha llegado a pasar: ${que}`);
    await dormir(50);
  }
}

// ---------- Servidor ----------
let servidor = null;
let salida = '';
async function arrancar(guion = 'start') {
  salida = '';
  servidor = spawn('npm', ['run', guion, '--', '--sin-navegador'], {
    cwd: raiz, detached: true, env: { ...process.env, PUERTO: String(PUERTO), DIR_ESTADO: estado },
  });
  servidor.stdout.on('data', (d) => { salida += d; });
  servidor.stderr.on('data', (d) => { salida += d; });
  await hasta('arranca el servidor', () => {
    if (servidor.exitCode !== null) throw new Error(`El servidor ha salido:\n${salida}`);
    return salida.includes('Para salir');
  }, 180000);
}
async function parar() {
  if (!servidor || servidor.exitCode !== null) return;
  const fin = new Promise((r) => servidor.once('exit', r));
  try { process.kill(-servidor.pid, 'SIGTERM'); } catch { /* ya no está */ }
  await fin;
  await hasta('se libera el puerto', () => fetch(`http://localhost:${PUERTO}/tele`).then(() => false, () => true));
}

// ---------- Pantallas ----------
const errores = [];
async function abrir(navegador, nombre, viewport, movil) {
  const contexto = await navegador.newContext({ viewport, isMobile: movil, hasTouch: movil });
  const page = await contexto.newPage();
  const p = { nombre, page, vista: null, tramas: [] };
  page.on('pageerror', (e) => errores.push(`${nombre}: ${e.message}`));
  page.on('console', (m) => {
    // Los avisos de conexión son normales al reiniciar el servidor.
    if (m.type() === 'error' && !/WebSocket|ERR_CONNECTION|Failed to load resource/.test(m.text())) errores.push(`${nombre}: ${m.text()}`);
  });
  page.on('response', (r) => { if (r.status() >= 400) errores.push(`${nombre}: ${r.status()} ${r.url()}`); });
  page.on('websocket', (ws) => ws.on('framereceived', ({ payload }) => {
    const m = JSON.parse(String(payload));
    if (m.t !== 'vista') return;
    p.vista = m.vista;
    p.tramas.push(String(payload));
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
const pulsar = async (p, texto) => { await clic(p, boton(p, texto)); await dormir(PAUSA); };
/** Toque sin miramientos en el punto donde esté, aunque el botón esté desactivado. */
const toqueEn = async (p, elemento) => {
  const c = await elemento.boundingBox();
  await p.page.touchscreen.tap(c.x + c.width / 2, c.y + c.height / 2);
};

await arrancar();
const navegador = await chromium.launch({ channel: 'chrome', headless: !process.env.E2E_VER });
try {
  const tele = await abrir(navegador, 'tele', { width: 1920, height: 1080 }, false);
  const estrella = await abrir(navegador, 'estrella', { width: 375, height: 812 }, true);
  const hoguera = await abrir(navegador, 'hoguera', { width: 375, height: 812 }, true);
  const moviles = { estrella, hoguera };
  const todos = [tele, estrella, hoguera];
  const juega = () => moviles[tele.vista.turno.equipo];
  const rival = () => moviles[tele.vista.turno.equipo === 'estrella' ? 'hoguera' : 'estrella'];

  paso('Portada y códigos QR');
  await tele.page.goto(`http://localhost:${PUERTO}/tele`);
  await tele.page.locator('button.empezar').click({ force: true }); // late sin parar
  await fase(tele, 'bienvenida');
  const hayRed = Object.values(networkInterfaces()).flat().some((d) => d.family === 'IPv4' && !d.internal);
  for (const e of ['estrella', 'hoguera']) {
    const { url, qr } = tele.vista.conexion.enlaces[e];
    assert.ok(qr.startsWith('data:image/'), 'el QR es una imagen');
    if (hayRed) assert.ok(!url.includes('localhost'), `el QR no puede llevar localhost: ${url}`);
    await tele.page.getByText(url.replace(/^https?:\/\//, '')).waitFor();
  }
  await foto(tele, '01-portada');
  const { ip, ips } = tele.vista.conexion;
  if (ips.length > 1) {
    for (let i = 0; i < ips.length; i++) {
      const previa = tele.vista.conexion.ip;
      await tele.page.keyboard.press('i');
      await hasta('la tecla I cambia la IP', () => tele.vista.conexion.ip !== previa);
    }
    assert.equal(tele.vista.conexion.ip, ip);
  }
  await estrella.page.goto(tele.vista.conexion.enlaces.estrella.url);
  await hasta('botón deshabilitado sin el segundo móvil', () => boton(estrella, 'Falta el otro móvil').isDisabled());
  await hoguera.page.goto(tele.vista.conexion.enlaces.hoguera.url);
  await boton(estrella, 'Apuntar jugadores').waitFor();
  await foto(estrella, '02-bienvenida');

  paso('Apuntar 20 nombres, corregir y borrar');
  await pulsar(estrella, 'Apuntar jugadores');
  await hoguera.page.getByRole('heading', { name: 'Esperando' }).waitFor();
  const nombres = ['Abuela Carmen', 'Abuelo José', 'María del Carmen', 'Pablo', 'Lucía', 'Javier', 'Ana', 'Manuel',
    'Rocío', 'Antonio', 'Inmaculada', 'Francisco Javier', 'Elena', 'Álvaro', 'Teresa', 'Miguel', 'Sofía', 'Juan', 'Marta', 'Pedro'];
  const casilla = estrella.page.locator('#nombre');
  await casilla.waitFor();
  await libre(estrella);
  for (const n of nombres) { await casilla.fill(n); await casilla.press('Enter'); }
  await hasta('20 nombres', () => tele.vista.jugadores.length === 20);
  await estrella.page.locator('button.quien', { hasText: 'Pedro' }).click();
  await estrella.page.getByLabel('Corregir nombre').fill('Perico');
  await pulsar(estrella, 'Guardar');
  await hasta('corregido', () => tele.vista.jugadores.some((j) => j.nombre === 'Perico'));
  await pulsar(estrella, 'Borrar a Perico');
  await pulsar(estrella, 'Sí');
  await hasta('borrado', () => tele.vista.jugadores.length === 19);
  await casilla.fill('Pedro');
  await casilla.press('Enter');
  await hasta('20 otra vez', () => tele.vista.jugadores.length === 20);
  await foto(tele, '03-nombres');
  await foto(estrella, '03-nombres');

  paso('Tamaño de la baraja: recomendado, elegir a mano y volver');
  const ajustes = estrella.page.locator('.ajustes');
  await ajustes.getByText('Recomendado para 20 jugadores: 40').waitFor();
  await ajustes.getByText('61 campanitas para ganar').waitFor();
  await ajustes.getByText('Duración aproximada: 30 minutos').waitFor();
  await pulsar(estrella, 'Más palabras');
  await hasta('44 palabras', () => tele.vista.config.cartas === 44);
  await ajustes.getByText('67 campanitas para ganar').waitFor();
  await ajustes.getByRole('button', { name: 'Usar 40' }).waitFor();
  /** Captura de la configuración a los dos anchos, sin que nada se salga de lado. */
  const configuracion = async (nombre) => {
    for (const [ancho, alto] of [[375, 812], [320, 568]]) {
      await estrella.page.setViewportSize({ width: ancho, height: alto });
      await ajustes.locator('.tamano').scrollIntoViewIfNeeded();
      const fuera = await estrella.page.locator('.cuerpo').evaluate((c) => c.scrollWidth - c.clientWidth);
      assert.ok(fuera <= 0, `la configuración se sale ${fuera}px a ${ancho}`);
      await foto(estrella, `${nombre}-${ancho}`);
      if (CAPTURAS) {
        await ajustes.screenshot({ path: join(CAPTURAS, `${nombre}-panel-${ancho}.png`) });
      }
    }
    await estrella.page.setViewportSize({ width: 375, height: 812 });
  };
  await configuracion('03-ajuste-a-mano');
  await ajustes.getByRole('button', { name: 'Usar 40' }).click();
  await hasta('de vuelta al recomendado', () => tele.vista.config.cartas === 40 && !tele.vista.config.cartasManual);
  await configuracion('03-ajuste-recomendado');
  await estrella.page.locator('.ajustes button', { hasText: /^30$/ }).click();
  await hasta('turnos de 30', () => tele.vista.config.segundos === 30);

  paso('Reparto, con recarga de la tele');
  // Doble toque: el segundo cae sobre «Empezar», recién aparecido, y no debe contar.
  await libre(estrella);
  const formar = await boton(estrella, 'Formar los equipos').boundingBox();
  await estrella.page.touchscreen.tap(formar.x + formar.width / 2, formar.y + formar.height / 2);
  await boton(estrella, 'Empezar').waitFor();
  await toqueEn(estrella, boton(estrella, 'Empezar'));
  await fase(tele, 'reparto');
  await dormir(400);
  assert.equal(tele.vista.fase, 'reparto', 'un doble toque se ha saltado el reparto');
  await dormir(500);
  await pulsar(estrella, 'Volver a barajar');
  await hasta('equipos equilibrados', () => tele.vista.equipos.estrella.length === 10 && tele.vista.equipos.hoguera.length === 10);
  await foto(tele, '04-reparto');
  await foto(estrella, '04-reparto');
  await tele.page.reload();
  await tele.page.locator('.pantalla.reparto').waitFor();
  await tele.page.locator('button.reactivar').click();
  await pulsar(estrella, 'Empezar');

  // ---------- Juego ----------
  /** Pulsa un botón del turno y espera a que el servidor lo cuente. */
  async function jugada(clase) {
    const m = juega();
    const seq = m.vista.seq;
    await hasta(`cuenta la pulsación «${clase}»`, async () => {
      if (m.vista.pantalla !== 'turno-juega' || m.vista.seq !== seq) return true;
      await m.page.locator(`.pantalla.turno:not(.bloqueado) ${clase}`).click({ timeout: 500 }).catch(() => {});
      await dormir(150);
      return m.vista.pantalla !== 'turno-juega' || m.vista.seq !== seq;
    });
    await dormir(PAUSA);
  }
  /** La palabra en pantalla y las pasadas no llegan a la tele ni al rival. */
  function sinFugas(palabras) {
    for (const p of [tele, rival()]) {
      const tramas = p.tramas.join('\n');
      const html = JSON.stringify(p.vista);
      for (const palabra of palabras)
        assert.ok(!tramas.includes(JSON.stringify(palabra)) && !html.includes(JSON.stringify(palabra)), `«${palabra}» ha llegado a ${p.nombre}`);
    }
  }
  async function empezarTurno() {
    await fase(tele, 'preparado');
    const m = juega();
    await clic(m, boton(m, 'Empezar turno'));
    await fase(tele, 'turno', 8000);
    await hasta('palabra en el móvil', () => m.vista.pantalla === 'turno-juega');
    return m;
  }
  async function confirmar() {
    await fase(tele, 'resumen');
    const m = juega();
    await clic(m, m.page.locator('.pantalla:has(.boton.principal) .pie button', { hasText: /^Confirmar/ }));
    await hasta('resumen confirmado', () => tele.vista.fase !== 'resumen');
  }
  const acertarHastaElFinDelTurno = async () => {
    while (tele.vista.fase === 'turno') {
      await jugada('.acertar');
      await hasta('la tele se entera', () => tele.vista.revision >= juega()?.vista.revision || tele.vista.fase === 'final');
    }
  };

  paso('Ronda 1: aciertos, pase, deshacer y fin por tiempo');
  await fase(tele, 'explicacion');
  await foto(tele, '05-regla');
  await foto(juega(), '05-regla');
  await pulsar(juega(), 'Entendido');
  await fase(tele, 'preparado');
  await foto(tele, '06-preparado');
  await foto(juega(), '06-preparado');
  await foto(rival(), '06-preparado-rival');
  let m = await empezarTurno();
  await foto(m, '07-turno-juega');
  const pasada = m.vista.palabra.texto;
  sinFugas([pasada]);
  await jugada('.pasar');
  await jugada('.acertar');
  if (CAPTURAS) {
    // Sin esperar: los avisos duran poco.
    await rival().page.locator('.destello.bien').waitFor({ timeout: 2000 });
    await dormir(400);
    await rival().page.screenshot({ path: join(CAPTURAS, `08-acierto-rival-${rival().nombre}.png`) });
    await tele.page.screenshot({ path: join(CAPTURAS, '08-acierto-tele.png') });
  }
  await jugada('.acertar');
  await jugada('.deshacer');
  await hasta('un acierto tras deshacer', () => tele.vista.aciertosTurno.length === 1);
  await jugada('.acertar');
  await jugada('.acertar');
  await hasta('tres aciertos', () => tele.vista.aciertosTurno.length === 3);
  sinFugas([pasada, m.vista.palabra.texto]);
  await foto(tele, '08-turno');
  await foto(rival(), '08-turno-rival');
  const enPantalla = m.vista.palabra.texto;
  await fase(tele, 'resumen', 40000);
  sinFugas([pasada, enPantalla]);
  // Quien venía pulsando «Acertada» no confirma el resumen que acaba de salir.
  const confirmarYa = m.page.locator('.pie .boton.principal');
  await confirmarYa.waitFor();
  await toqueEn(m, confirmarYa);
  await toqueEn(m, m.page.locator('.correccion button').first());
  assert.ok(await confirmarYa.isDisabled(), '«Confirmar» sale ya activo');
  await dormir(300);
  assert.equal(tele.vista.fase, 'resumen', 'un toque tardío ha confirmado el resumen');
  assert.equal(tele.vista.aciertosTurno.length, 3, 'un toque tardío ha quitado un acierto');
  await foto(tele, '09-resumen');
  await foto(m, '09-resumen-juega');
  await foto(rival(), '09-resumen-rival');
  await clic(m, m.page.locator('.correccion button').first());
  await hasta('corrección', () => tele.vista.aciertosTurno.length === 2);
  await foto(m, '09-resumen-corregido');
  await confirmar();

  paso('Recarga de las tres pantallas a mitad de turno');
  m = await empezarTurno();
  await jugada('.acertar');
  await jugada('.acertar');
  await hasta('la tele al día', () => tele.vista.aciertosTurno.length === 2);
  const antes = { palabra: m.vista.palabra.texto, puntos: { ...tele.vista.puntos }, restantes: tele.vista.restantes };
  for (const p of [tele, m, rival()]) {
    p.vista = null;
    await p.page.reload();
    await hasta(`${p.nombre} vuelve al turno`, () => p.vista?.fase === 'turno');
  }
  assert.equal(m.vista.palabra.texto, antes.palabra);
  assert.deepEqual(tele.vista.puntos, antes.puntos);
  assert.equal(tele.vista.restantes, antes.restantes);
  await foto(tele, '10-tras-recargar');
  await jugada('.acertar');
  await pulsar(m, 'Pausa');
  await fase(tele, 'pausa');

  paso('Reinicio del servidor a mitad de turno');
  await pulsar(m, 'Reanudar');
  await fase(tele, 'turno', 8000);
  await hasta('palabra', () => m.vista.pantalla === 'turno-juega');
  const corte = { palabra: m.vista.palabra.texto, puntos: { ...tele.vista.puntos }, restantes: tele.vista.restantes };
  await parar();
  for (const p of todos) p.vista = null;
  await dormir(1500);
  await arrancar();
  assert.match(salida, /Partida recuperada/);
  for (const p of todos) await fase(p, 'pausa', 20000);
  assert.deepEqual(tele.vista.puntos, corte.puntos);
  assert.equal(tele.vista.restantes, corte.restantes);
  await foto(tele, '11-pausa-tras-reinicio');
  await foto(m, '11-pausa');
  await pulsar(m, 'Reanudar');
  await fase(tele, 'turno', 8000);
  await hasta('la misma palabra', () => m.vista.pantalla === 'turno-juega' && m.vista.palabra.texto === corte.palabra);

  paso('Móvil perdido: la tele vuelve a enseñar su QR y se recupera escaneando');
  const perdido = rival();
  const enlace = tele.vista.conexion.enlaces[perdido.vista.equipo].url;
  await perdido.page.goto('about:blank');
  await tele.page.locator(`.rescate.${perdido.vista.equipo}`).waitFor({ state: 'visible', timeout: 8000 });
  await foto(tele, '12-movil-perdido');
  perdido.vista = null;
  await perdido.page.evaluate(() => {});
  await perdido.page.goto(enlace);
  await hasta('vuelve el móvil', () => perdido.vista?.pantalla === 'turno-rival');
  await tele.page.locator(`.rescate.${perdido.vista.equipo}`).waitFor({ state: 'hidden' });

  paso('Resto de la partida hasta el portal');
  await acertarHastaElFinDelTurno();
  await confirmar();
  const rondas = new Set([1]);
  for (let turnos = 0; tele.vista.fase !== 'final'; turnos++) {
    assert.ok(turnos < 40, 'la partida no acaba');
    if (tele.vista.fase === 'explicacion') {
      rondas.add(tele.vista.ronda);
      await foto(tele, `13-regla-ronda${tele.vista.ronda}`);
      await pulsar(juega(), 'Entendido');
    }
    await empezarTurno();
    // Unos pocos por turno para alternar; luego, de corrido.
    for (let i = 0; i < 17 && tele.vista.fase === 'turno'; i++) {
      await jugada('.acertar');
      await hasta('la tele al día', () => tele.vista.fase !== 'turno' || tele.vista.revision >= juega().vista.revision);
    }
    if (tele.vista.fase === 'turno') {
      await pulsar(juega(), 'Pausa');
      await fase(tele, 'pausa');
      await pulsar(juega(), 'Reanudar');
      await fase(tele, 'turno', 8000);
      await acertarHastaElFinDelTurno();
    }
    await hasta('fin del turno', () => tele.vista.fase === 'resumen');
    await confirmar();
    await dormir(200);
  }
  const { puntos, ganador, meta } = tele.vista;
  console.log(`  Final: estrella ${puntos.estrella}, hoguera ${puntos.hoguera}, meta ${meta}, gana ${ganador}, rondas jugadas ${[...rondas].join(', ')}`);
  assert.ok(ganador === 'empate' ? puntos.estrella === puntos.hoguera : puntos[ganador] >= meta);
  await dormir(6000);
  await foto(tele, '14-final');
  await foto(estrella, '14-final');
  await foto(hoguera, '14-final');

  paso('Otra partida, y npm run nueva empieza de cero');
  await tele.page.reload();
  await tele.page.locator('.pantalla.en-final').waitFor();
  await pulsar(estrella, 'Otra partida');
  await fase(tele, 'reparto');
  await parar();
  for (const p of todos) p.vista = null;
  await arrancar('nueva');
  for (const p of todos) await fase(p, 'bienvenida', 20000);

  assert.deepEqual(errores, [], 'errores en las pantallas');
  console.log('\nPartida completa correcta.');
} catch (e) {
  console.error(`\nFALLO: ${e.stack}\n\nErrores de las pantallas:\n${errores.join('\n')}\n\nServidor:\n${salida}`);
  process.exitCode = 1;
} finally {
  await navegador.close();
  await parar();
  rmSync(estado, { recursive: true, force: true });
}
