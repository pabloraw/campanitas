# Contrato de Campanitas

Vinculan `DECISIONES.md` y este archivo. Los tipos de `compartido/` mandan sobre cualquier resumen de aquí.

## Carpetas y dueños

| Ruta | Dueño | Contenido |
|---|---|---|
| `servidor/` | servidor | `main.ts` (hoy provisional), HTTP, WebSocket, persistencia, red, QR |
| `tele/` | tele | escena, HUD, partículas, sonidos (`tele/sonido.ts`) |
| `movil/` | móviles | Preact |
| `compartido/` | contrato | tipos, máquina, vistas, mensajes, cliente, tema, escena, assets |
| `herramientas/arte/`, `assets/` | arte | originales en `assets/originales/`, definitivos en `assets/web/` |
| `herramientas/arrancar.mjs`, `dev.mjs`, `package.json`, `vite.config.ts`, `tsconfig*.json`, `docs/`, `baraja.json` | contrato | |

`compartido/` se cambia solo si hay un fallo real, con Edit puntual y avisando en la respuesta final. La única excepción prevista es recalibrar `escena.json` (arte o tele). Nadie toca `package.json` salvo necesidad real.

## Ejecución

- El servidor es TypeScript ejecutado por Node 24 sin compilar (tipos borrables): los imports relativos llevan `.ts`, los de solo tipos usan `import type`, los JSON `with { type: 'json' }`, y no hay `enum` ni propiedades en el constructor.
- `npm start`: `herramientas/arrancar.mjs` hace `npm ci` si faltan dependencias, `vite build` si cambiaron las fuentes y después importa `servidor/main.ts` en el mismo proceso. Deja la huella de la compilación en `process.env.HUELLA` (en desarrollo no existe: usar `'dev'`).
- `npm run nueva`: lo mismo con `--nueva`. `npm run dev`: servidor con `--watch` y Vite (abrir el puerto 5173; `/ws` y `/arte` van por proxy).
- `npm run typecheck`, `npm test` (`compartido/**` y `servidor/**`, `*.test.ts`), `npm run build`.

| Variable u opción | Por defecto | Efecto |
|---|---|---|
| `PUERTO` | 2412 | puerto HTTP y WebSocket, escuchando en `0.0.0.0` |
| `DIR_ESTADO` | `./estado` | carpeta de la partida guardada (`partida.json`) |
| `--ip X` | la primera de la red local | IP de los QR |
| `--url https://…` | ninguna | los QR usan esa URL; la tele local sigue funcionando |
| `--sin-navegador` | abre `http://localhost:PUERTO/tele` | no abrir el navegador (usarlo en pruebas) |
| `--nueva` | recupera la guardada | empieza de cero |

## Lo que debe hacer el servidor

**HTTP.** `/` y `/tele` sirven `dist/tele/index.html`; `/m/estrella` y `/m/hoguera`, `dist/movil/index.html`; `/_app/*` sale de `dist/_app/`; `/arte/<nombre>.webp` de `assets/web/`, con `Cache-Control: no-cache` (ETag o Last-Modified). Nada más: ni `baraja.json`, ni el estado, ni rutas con `..`.

**Baraja.** Leer `baraja.json` al arrancar con `validarBaraja`; si falla, mensaje claro y salir. La partida guardada lleva sus propias palabras.

**Tamaño.** De `MIN_CARTAS` (20) a `maxCartas(baraja)` (la categoría más corta por el número de categorías, con tope `MAX_CARTAS`, 60), de 4 en 4. `config` lleva `{cartas, cartasManual, segundos}`. La acción `config` con un número no válido devuelve error y no cambia nada. Mientras `cartasManual` es false, la máquina pone el recomendado (`cartasRecomendadas`) al cambiar los jugadores. Al crear la partida, `ajustarConfig` pone al día lo guardado, también el formato sin `cartasManual`.

**Estado.** Única copia en memoria, modificada solo con `compartido/maquina.ts`:
- `aplicar(estado, accion, equipoDelSocket, {ahora: Date.now(), azar: Math.random, conectados, baraja})` devuelve `{estado, eventos, error?}`. El `error` va solo a quien lo envió.
- Un temporizador en `estado.finEn` llama a `avanzar(estado, {ahora, azar})`.
- Si el móvil del equipo de `estado.turno` lleva 5 s sin conexión en `cuenta` o `turno`: `pausarPorDesconexion(estado, restanteTurno(estado, instanteDeLaDesconexion))`.
- Guardar `instantanea(estado, ahora)` en cada cambio y cada segundo con el reloj en marcha, de forma atómica (archivo temporal y `rename`). Al arrancar, `restaurar(leido)`. Un archivo corrupto se aparta y se empieza de cero.
- Al conectar o desconectar un móvil, reenviar las vistas (cambian `conectados`).

**WebSocket** en `/ws` (`compartido/mensajes.ts`, validar con `leerMensajeCliente`):
- A `hola` responder `{t:'hola', protocolo: PROTOCOLO, compilacion}` y la vista con `eventos: []`.
- Tras cada cambio, a cada socket su vista (`vistaTele` o `vistaMovil`) con los eventos de ese cambio. **Nunca enviar `Estado`.**
- `ping` se contesta con `pong`. Un socket sin mensajes durante `SIN_SENAL_MS` se cierra y cuenta como desconectado.
- Varias teles a la vez son válidas. Solo los móviles envían `accion`; solo la tele, `tele.ip`.
- **Relevo**, un móvil por equipo, identificado por `clienteId`: un `hola` toma el puesto (también si es el mismo `clienteId`, sustituyendo al socket viejo), salvo que traiga `fueRelevado` sin `reclamar` y el puesto lo ocupe otro. Quien lo pierde o no lo obtiene recibe `{t:'relevado'}`, ninguna vista más y sus acciones se ignoran.

**Red.** IPv4 no internas, descartando interfaces Docker, VPN y puentes (`docker*`, `br-*`, `veth*`, `virbr*`, `tun*`, `tap*`, `wg*`, `tailscale*`, `zt*`). `tele.ip` pasa a la siguiente y regenera los QR (data URL con `qrcode`). La vista de tele recibe `ConexionTele`. Sin ninguna red, usar `localhost` y avisar en consola.

## Cliente (tele y móviles)

Usar `conectar()` de `compartido/cliente.ts`: ya resuelve reconexión, latidos, relevo, recarga por versión nueva y eventos sin repetir. El tiempo se pinta con `restanteAhora(vista.reloj, recibidaEn)` en cada fotograma; la cuenta atrás, igual con `vista.cuentaMs`. El cliente no decide nunca que se acabó el tiempo: espera la vista o el evento `finTiempo`.

## Estados

```
bienvenida --apuntar.reclamar (dos móviles)--> apuntando <--reparto.volver-- reparto
apuntando --jugadores.listo (4 o más)--> reparto --partida.empezar--> explicacion
explicacion --ronda.entendido--> preparado --turno.empezar--> cuenta --3 s--> turno
turno --tiempo, mazo vacío o meta--> resumen
cuenta, turno --turno.pausar o desconexión o reinicio--> pausa --turno.reanudar--> cuenta
resumen --resumen.confirmar--> preparado (otro equipo)
                             | explicacion (mazo vacío, ronda 1 o 2; empieza el otro)
                             | final (meta, o mazo vacío en ronda 3)
final --partida.otra--> reparto
cualquiera salvo bienvenida --partida.reiniciar (anfitrión)--> apuntando (conserva nombres)
```

## Qué recibe cada pantalla

Todas reciben `VistaBase`: fase, config, meta, palabras totales y restantes, ronda, puntos, equipos, turno (equipo, persona, número de pases), reloj, cuenta atrás, conectados, ganador y `ajuste` (`minCartas`, `maxCartas`, `paso`, `recomendado`, `jugadores`, `meta` y `minutos` para la configuración actual; `meta` de la vista sigue siendo 0 antes de empezar). Las pantallas pintan `ajuste`, no lo calculan. La tele añade `aciertosTurno` y `conexion`. El móvil añade `equipo`, `esAnfitrion`, `puedeTomarAnfitrion` y `pantalla`.

| Fase | Tele | Móvil que juega (o anfitrión) | El otro móvil |
|---|---|---|---|
| bienvenida | portada y 2 QR | `bienvenida`: «Apuntar jugadores» | `bienvenida` |
| apuntando | portada | `apuntar`: nombres, corregir, borrar, palabras (− y +) y segundos, «Listo» | `esperar` |
| reparto | dos equipos | `reparto`: «Volver a barajar», «Empezar», volver, configuración | `esperar` |
| explicacion | regla e ilustración | `explicacion` (`juega: true`): regla y «Entendido» | `explicacion`: regla |
| preparado | carrera, quién da pistas | `preparado`: «Empezar turno», «No está, siguiente persona» | `preparado`: quién juega |
| cuenta | 3, 2, 1 | `cuenta` | `cuenta` |
| turno | carrera, tiempo, aciertos | `turno-juega`: palabra, «Acertada», «Pasar», «Deshacer», «Pausa» | `turno-rival`: tiempo, avisos, contador, aciertos del turno y de la ronda |
| pausa | aviso de pausa | `pausa`: «Reanudar», sin palabra | `pausa` |
| resumen | aciertos del turno, pases | `resumen-juega`: quitar o poner aciertos, «Confirmar» | `resumen-rival` |
| final | portal encendido, llegada | `final`: «Otra partida» si es anfitrión | `final` |

- `anfitrion` es un equipo. El anfitrión puede pausar aunque no juegue. Si `puedeTomarAnfitrion`, mostrar «Tomar el control». `partida.reiniciar` pide confirmación en el móvil.
- `turno.acertar`, `pasar` y `deshacer` llevan el `seq` de la vista; bloquear los botones `BLOQUEO_MOVIL_MS` tras pulsar.
- Las palabras pasadas y la que quedó en pantalla no salen del servidor hacia rival ni tele; `compartido/maquina.test.ts` lo comprueba.

## Eventos

Ver `Evento` en `tipos.ts`. Sugerencia para la tele: `acierto` campanita que vuela y paso del pastor; `pase` aviso breve; `deshecho` y `correccion` retroceso sin fanfarria; `finTiempo` una campana (sin voces); `llegada` portal encendido y campanas. Los sonidos se generan con Web Audio tras el botón inicial de la tele. Los móviles no necesitan sonar.

## Textos

`compartido/textos.ts`: nombres de equipo y reglas. Español de España, mayúscula solo inicial, sin el separador « · ».

| Ronda | Título | Regla |
|---|---|---|
| 1 | Describir | Describe lo que pone sin decir ninguna de sus palabras. |
| 2 | Una sola palabra | Da como pista una sola palabra, y nada más. |
| 3 | Mímica | Solo gestos: sin hablar, sin hacer ruidos y sin señalar cosas. |

## Escena y estilo

- Lienzo de la tele 1920x1080, escalado a la ventana. `compartido/escena.json` y `escena.ts` (`posicionPastor`): cada figura se dibuja con su pivote (`assets.json`) en `(x, y)` a la `escala` indicada; en pastores y ovejas, escala final = `escalaBase × escala del punto`. La oveja va en `x + oveja.dx[equipo]`, `y + oveja.dy`.
- Orden: cielo, estrella, montañas, Belén lejos, terreno, portal, figuras del portal (en el orden del JSON), hoguera, ovejas y pastores, frente, partículas, HUD. La estrella debe verse sobre las montañas: el arte no las sube por encima de y=380 en el centro.
- Parallax: cada capa se escala 1,04 y se desplaza hasta `parallaxMaximo × parallax` px. Caminos, portal y figuras se mueven con el factor del terreno.
- `zonas` son las reservadas para marcadores y tiempo; el arte importante no entra ahí.
- `compartido/tema.css`: colores, tipografías (Lilita One para nombres, números, títulos y botones, solo peso 400; Baloo 2 para el texto pequeño), sombras y las clases `.panel-pergamino`, `.panel-madera`, `.placa-marcador`.

## Assets (lista definitiva)

`assets/web/<nombre>.webp`, servidos en `/arte/<nombre>.webp` (en código, `urlAsset()`). Se sustituye el archivo con el mismo nombre y medidas y no se toca código. No importarlos desde el código ni ponerlos en `dist`. Medidas, pivote, transparencia y corte en `compartido/assets.json` (fuente única). `python3 herramientas/arte/provisionales.py` crea los que falten sin pisar los existentes.

Ninguna imagen lleva texto. El pivote es el punto de apoyo en píxeles: pies en el suelo para figuras (misma línea en todas las poses), centro para iconos y astros. Los de la estrella (azul y plata) miran a la derecha; los de la hoguera (rojo y naranja), a la izquierda. `fondo-frente` solo ocupa esquinas y borde inferior (no tapar a los pastores en la salida, x=220 y x=1700). `fondo-terreno` pinta los caminos de `escena.json`. En los de 9 partes, `corte` es el margen en píxeles: el centro y los bordes deben poder estirarse.

| Archivo (.webp) | Medidas | Alfa | Pivote | Uso |
|---|---|---|---|---|
| `fondo-cielo` | 1920x1080 | no | 0, 0 | tele: capa 0, cielo nocturno sin astros grandes |
| `fondo-montanas` | 1920x1080 | sí | 0, 0 | tele: capa 1, montañas |
| `fondo-belen-lejos` | 1920x1080 | sí | 0, 0 | tele: capa 2, pueblo de Belén a lo lejos |
| `fondo-terreno` | 1920x1080 | sí | 0, 0 | tele: capa 3, suelo con los dos caminos de escena.json |
| `fondo-frente` | 1920x1080 | sí | 0, 0 | tele: capa 5, rocas y plantas solo en esquinas y borde inferior |
| `portada-tele` | 1920x1080 | no | 0, 0 | tele: fondo de QR y reparto, centro tranquilo, sin texto |
| `fondo-movil-estrella` | 1080x1920 | no | 0, 0 | móvil del equipo estrella, centro tranquilo |
| `fondo-movil-hoguera` | 1080x1920 | no | 0, 0 | móvil del equipo hoguera, centro tranquilo |
| `portal-apagado` | 800x700 | sí | 400, 680 | tele: portal vacío a oscuras |
| `portal-encendido` | 800x700 | sí | 400, 680 | tele: portal vacío iluminado, misma composición |
| `maria` | 300x380 | sí | 150, 370 | tele: dentro del portal; móviles si quieren |
| `jose` | 300x440 | sí | 150, 430 | tele: dentro del portal |
| `nino` | 260x200 | sí | 130, 190 | tele: Niño en el pesebre |
| `mula` | 380x340 | sí | 190, 330 | tele: dentro del portal |
| `buey` | 400x320 | sí | 200, 310 | tele: dentro del portal |
| `estrella` | 500x500 | sí | 250, 250 | tele: estrella sobre el portal, pivote en su núcleo |
| `hoguera` | 300x320 | sí | 150, 300 | tele: hoguera junto al camino de la derecha |
| `angel` | 400x420 | sí | 200, 210 | tele: ángel (final y adornos) |
| `campanita` | 200x220 | sí | 100, 110 | tele: vuela al marcador; móviles: contador |
| `pastor-estrella-quieto` | 420x520 | sí | 210, 500 | tele: pastor estrella, pose quieto |
| `pastor-estrella-andando1` | 420x520 | sí | 210, 500 | tele: pastor estrella, pose andando1 |
| `pastor-estrella-andando2` | 420x520 | sí | 210, 500 | tele: pastor estrella, pose andando2 |
| `pastor-estrella-andando3` | 420x520 | sí | 210, 500 | tele: pastor estrella, pose andando3 |
| `pastor-estrella-celebrando` | 420x520 | sí | 210, 500 | tele: pastor estrella, pose celebrando |
| `pastor-estrella-adorando` | 420x520 | sí | 210, 500 | tele: pastor estrella, pose adorando |
| `oveja-estrella-quieta` | 300x260 | sí | 150, 245 | tele: oveja estrella, pose quieta |
| `oveja-estrella-andando1` | 300x260 | sí | 150, 245 | tele: oveja estrella, pose andando1 |
| `oveja-estrella-andando2` | 300x260 | sí | 150, 245 | tele: oveja estrella, pose andando2 |
| `oveja-estrella-celebrando` | 300x260 | sí | 150, 245 | tele: oveja estrella, pose celebrando |
| `oveja-estrella-adorando` | 300x260 | sí | 150, 245 | tele: oveja estrella, pose adorando |
| `emblema-estrella` | 512x512 | sí | 256, 256 | tele y móvil: emblema del equipo estrella |
| `pastor-hoguera-quieto` | 420x520 | sí | 210, 500 | tele: pastor hoguera, pose quieto |
| `pastor-hoguera-andando1` | 420x520 | sí | 210, 500 | tele: pastor hoguera, pose andando1 |
| `pastor-hoguera-andando2` | 420x520 | sí | 210, 500 | tele: pastor hoguera, pose andando2 |
| `pastor-hoguera-andando3` | 420x520 | sí | 210, 500 | tele: pastor hoguera, pose andando3 |
| `pastor-hoguera-celebrando` | 420x520 | sí | 210, 500 | tele: pastor hoguera, pose celebrando |
| `pastor-hoguera-adorando` | 420x520 | sí | 210, 500 | tele: pastor hoguera, pose adorando |
| `oveja-hoguera-quieta` | 300x260 | sí | 150, 245 | tele: oveja hoguera, pose quieta |
| `oveja-hoguera-andando1` | 300x260 | sí | 150, 245 | tele: oveja hoguera, pose andando1 |
| `oveja-hoguera-andando2` | 300x260 | sí | 150, 245 | tele: oveja hoguera, pose andando2 |
| `oveja-hoguera-celebrando` | 300x260 | sí | 150, 245 | tele: oveja hoguera, pose celebrando |
| `oveja-hoguera-adorando` | 300x260 | sí | 150, 245 | tele: oveja hoguera, pose adorando |
| `emblema-hoguera` | 512x512 | sí | 256, 256 | tele y móvil: emblema del equipo hoguera |
| `ronda-1` | 800x600 | sí | 400, 300 | tele y móvil: ilustración de la ronda 1, describir |
| `ronda-2` | 800x600 | sí | 400, 300 | tele y móvil: ilustración de la ronda 2, una sola palabra |
| `ronda-3` | 800x600 | sí | 400, 300 | tele y móvil: ilustración de la ronda 3, mímica |
| `icono-acertar` | 256x256 | sí | 128, 128 | móvil: icono acertar |
| `icono-pasar` | 256x256 | sí | 128, 128 | móvil: icono pasar |
| `icono-deshacer` | 256x256 | sí | 128, 128 | móvil: icono deshacer |
| `icono-tiempo` | 256x256 | sí | 128, 128 | móvil: icono tiempo y tele |
| `panel-pergamino` | 768x768 | sí | corte 128 | border-image 9 partes: paneles y tarjetas |
| `panel-madera` | 768x768 | sí | corte 128 | border-image 9 partes: marcos y botones secundarios |
| `placa-marcador` | 768x384 | sí | corte 96 | border-image 9 partes: marcadores |
| `textura-papel` | 512x512 | no | 0, 0 | textura repetible sin costuras |

## Modo en línea (salas)

Solo con `MODO=online`. Sin él todo lo anterior queda igual: una partida, sin código y sin copia.

| Archivo | Contenido |
|---|---|
| `servidor/salas.ts` | una `crearPartida` por sala: visitantes, límites, caducidad y disco (sin red) |
| `servidor/enlinea.ts` | HTTP, `/salud`, WebSocket y cabeceras del proxy |
| `servidor/respaldo.ts` | copia cifrada (AES-256-GCM, clave SHA-256 de `CLAVE_RESPALDO`, atada al código) |

**Rutas.** `/` (tele sin sala), `/s/CÓDIGO` (tele), `/s/CÓDIGO/m/estrella` y `/s/CÓDIGO/m/hoguera` (móviles), `/salud`. `/_app/*` y `/arte/*` como en casa. El HTTP no comprueba la sala; lo hace el WebSocket.

**Código de sala.** 6 caracteres de `ALFABETO_SALA` (sin 0, O, 1, I, L), con `crypto.randomInt`.

**Mensajes** (`compartido/mensajes.ts`), además de los de casa:

| Mensaje | Sentido | Cuándo |
|---|---|---|
| `hola` con `sala` | navegador | el cliente la saca de la dirección |
| `sala.crear {sinTablero?}` | portada | «Empezar» o «Con tablero en la tele»; con `sinTablero: true`, «Sin tablero» |
| `sala {sala}` | servidor | creada o recuperada; la tele cambia la dirección sin recargar y manda `hola` (el móvil solo manda `hola`) |
| `sinSala {motivo}` | servidor | `falta` (sin código), `desconocida` (no existe o caducó), `llena` |
| `copia {datos}` | servidor, a las teles (sin tablero, también a los dos móviles con puesto) | al decir `hola`, en cada cambio y cada segundo con el reloj en marcha |
| `sala.restaurar {sala, copia}` | tele o móvil | tras `desconocida`, si tiene copia en `localStorage` |

**Sin tablero.** `Estado.sinTablero` (ausente en partidas guardadas antes: `false`) se fija al crear la sala. `VistaMovil` añade `sinTablero` y, solo si es `true`, `enlaces: {estrella, hoguera}` con `{url, qr}`; las direcciones acaban en `?sinTablero`. En `compartido/cliente.ts`, `crearSala({sinTablero: true})` carga `/s/CÓDIGO/m/estrella?sinTablero` al llegar `sala`, y `rutaSinTablero()` dice si la dirección es de esas, aun sin vista. Un móvil relevado no restaura. Si llegan dos copias, `salas.ts` deja la de mayor revisión mientras nadie haya actuado sobre la restaurada (`Partida.sustituir`).

**Aislamiento.** Un socket está como mucho en una sala y sus mensajes solo llegan a la `Partida` de esa sala. Cada sala guarda en `DIR_ESTADO/salas/CÓDIGO/` (sin `fsync`) y se lee del disco cuando alguien la pide; un turno en marcha vuelve en pausa.

**Límites** (`LIMITES` en `salas.ts`): 100 salas, 12 conexiones por sala, 20 salas nuevas por IP y hora, mensajes de 4 KB (32 KB solo `sala.restaurar`), 24 h sin nadie conectado. Con el cupo lleno se descarta la sala sin empezar que lleve más tiempo vacía.

**Servidor.** `PORT` (o `PUERTO`), dirección de los QR de `--url`, `URL_PUBLICA`, `RENDER_EXTERNAL_URL` o las cabeceras `x-forwarded-*`; no abre navegador. En producción, `npm run build` y `npm run produccion` (`render.yaml`).

## Cambios

- tele: `VistaTele` añade `jugadores` (la tele necesita los nombres durante el registro; `equipos` va vacío hasta el reparto). El servidor no cambia: usa `vistaTele`.
- salas: mensajes nuevos (ver «Modo en línea»); `Dependencias` de `partida.ts` admite `sellar`; `Cliente` añade `crearSala` y `reintentar`, y `OpcionesCliente`, `alSala`. `PROTOCOLO` sigue en 1: todo es añadido.
- arte definitivo: cambian las tipografías, `escena.json` (escalas, hoguera, estrella, ángel y separación de la oveja) y el orden de dibujo (terreno, losas del camino, portal y figuras, hoguera, ovejas, pastores, ángel). Nuevos `tele/camino.ts`, `tele/musica.ts`, `tele/villancicos.ts` y `assets/PROMPTS.md`. Sin cambios de mensajes ni de vistas.
- baraja configurable: `config.cartas` pasa a número y se añade `config.cartasManual`; desaparece `OPCIONES_CARTAS`; `VistaBase` añade `ajuste`; `EntornoVista` pide `maxCartas`.
- sin tablero: `Estado.sinTablero`, `sala.crear` con `sinTablero`, `VistaMovil` con `sinTablero` y `enlaces`, copia y restauración también en los móviles, `rutaSinTablero`. `PROTOCOLO` sigue en 1.
- corrección 1: `VistaTele` añade `motivo` (solo en `resumen`); `textos.ts` exporta `motivoVigente`; `escena.json` añade `pastor.tramo`; constantes `BLOQUEO_PANTALLA_MS` y `BLOQUEO_RESUMEN_MS`; `Limites` añade `conexionesPorIp`, `fallosPorSocket` y `fallosPorIp`, y `Puerta`, `enSala`.
