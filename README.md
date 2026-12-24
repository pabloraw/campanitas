# Campanitas

Juego navideño de papelitos para dos equipos: una tele (el portátil) y un móvil por equipo.

## Arrancar

Hace falta Node 24.

```
npm start
```

La primera vez instala y prepara todo (necesita internet). Después ya no hace falta internet.
Se abre el navegador con la tele; si no, entrad en `http://localhost:2412/tele`. Para salir, Ctrl+C.

**Probadlo una vez antes de la cena**, en el mismo portátil, para que quede instalado.

## Conectar tele y móviles

1. Portátil y móviles en la misma wifi. Sacad la imagen del portátil a la tele.
2. En el portátil, pulsad «Empezar» (activa el sonido y la pantalla completa) y subid el volumen.
3. Cada equipo escanea su QR con la cámara de un móvil.
4. Desde uno de los móviles: «Apuntar jugadores».

En los móviles, **poned el bloqueo automático de pantalla en 5 minutos o más** (Ajustes, Pantalla)
y dejadlos con batería. Activad «no molestar» para que no salten avisos.

## Si algo falla

- **Los móviles no cargan la página.** Comprobad que están en la misma wifi y no en los datos móviles.
  Algunas wifis (de invitados, sobre todo) no dejan que los aparatos se vean: cread un **punto de acceso
  en un móvil** y conectad a él el portátil y los dos móviles. Ese móvil puede ser uno de los de jugar.
- **El portátil tiene varias redes.** En la pantalla de los QR pulsad la tecla **I** para cambiar de IP,
  o arrancad con `npm start -- --ip 192.168.1.50`.
- **Cortafuegos.** Si el portátil pregunta si permite las conexiones de Node, decid que sí (puerto 2412).
- **Puerto ocupado.** Puede haber otra Campanitas abierta. Cerradla o usad `PUERTO=2500 npm start`.
- **Túnel propio (opcional).** `npm start -- --url https://vuestra-direccion` pone esa dirección en los QR.
  El juego no abre ningún túnel.
- **Un móvil se queda sin batería o cierra la página.** La tele vuelve a enseñar su QR: escaneadlo con
  cualquier móvil y la partida sigue. Si es el que jugaba, el turno queda en pausa; pulsad «Reanudar».
- **La tele no suena.** Pulsad el botón pequeño de abajo a la derecha.
- **La música molesta.** Tecla **M** en el portátil (o moved el ratón y pulsad «Quitar música»). Se recuerda al
  recargar y no afecta a la campana ni al resto de sonidos.

## Continuar o empezar de cero

La partida se guarda sola. Se puede recargar cualquier pantalla o cerrar el juego:

- `npm start` continúa donde estaba.
- `npm run nueva` empieza de cero (la partida anterior queda apartada en `estado/`).
- En el móvil que apuntó los nombres, «Menú» permite volver a la lista de nombres y borrar los puntos.
- Al acabar, «Otra partida» repite con las mismas personas.

Con tablero, suenan villancicos solo por la tele: durante cada turno (bajitos), en la portada y el reparto, y «Adeste fideles»
al final. Entre turnos y en el resumen, silencio.

## Las reglas

Los equipos se turnan y rota quien da las pistas. Las mismas palabras se juegan tres veces:
describir, una sola palabra y mímica. Cada acierto es una campanita y un paso hacia el belén.

Antes de empezar, en el móvil, se elige cuántas palabras (de 20 a 60, con los botones − y +) y los segundos
por turno (30, 40 o 60). Viene puesto lo recomendado, 2 palabras por jugador entre 24 y 60, y la pantalla
dice con cuántas campanitas se gana y cuánto durará más o menos.

## En internet, varias familias a la vez

Es opcional: en casa basta con `npm start`. Con `MODO=online`, cada tele crea su propia **sala** y los QR
llevan su código; los móviles pueden usar wifi o datos.

**Publicarlo en Render** (gratis, `render.yaml` ya está preparado):

1. Subid este proyecto a un repositorio vuestro en GitHub o GitLab.
2. En Render: «New», «Blueprint», elegid el repositorio y aceptad. Instala, compila y arranca solo.
3. Abrid la dirección que os dé (`https://….onrender.com`) **en el ordenador de la tele** y pulsad «Empezar».
   Sin ordenador: abridla en un tercer móvil, pulsad «Usar este móvil para la tele», ponedlo en horizontal
   y duplicad su pantalla en la tele (Smart View, «Enviar pantalla», AirPlay o cable). Dejadlo enchufado,
   en «no molestar» y con el juego siempre delante.
4. Escanead los dos QR. La dirección de la tele lleva ya el código: si se recarga, vuelve a la misma sala.

**Sin tablero** (solo en internet): si no queréis usar la tele, bastan dos móviles, uno por equipo.

1. En un móvil, abrid la dirección y pulsad «Sin tablero». Ese móvil es de los de la estrella.
2. El otro escanea el código que sale en él, o recibe el enlace con «Enviar el enlace».

La carrera y el final se ven en los móviles, y suena solo el del equipo que juega. Si un móvil se pierde,
el otro enseña su código para volver a entrar. Si el servidor se reinicia, los móviles le devuelven la
partida: no cerréis las dos pestañas ni uséis una ventana privada.

Conviene saber:

- El plan gratuito se duerme cuando nadie lo usa y tarda alrededor de un minuto en despertar. Abrid la web
  unos minutos antes.
- Si el servidor se reinicia, la tele le devuelve una copia cifrada y la partida vuelve en pausa. No
  cerréis la pestaña de la tele ni uséis una ventana privada.
- Una sala sin nadie conectado se borra a las 24 horas.

Para probarlo en el ordenador: `MODO=online CLAVE_RESPALDO=prueba npm start -- --sin-navegador` y abrid
`http://localhost:2412` (los QR solo sirven para móviles si entráis por la IP de la red).

| Variable | Para qué |
|---|---|
| `MODO=online` | una sala por tele en vez de la partida única de casa |
| `PORT` o `PUERTO` | puerto (lo pone el hosting) |
| `CLAVE_RESPALDO` | cifra la copia de la tele; sin ella no hay copia |
| `URL_PUBLICA` o `--url` | dirección de los QR; en Render se toma sola |

## Para quien toque el código

`npm test`, `npm run typecheck`, `npm run e2e` (partida completa automática con Chrome, unos 2 minutos y
medio) y `npm run e2e:enlinea` (tres familias a la vez en modo en línea, una sin tablero). En los dos,
`E2E_CAPTURAS=carpeta` guarda imágenes y `E2E_VER=1` las enseña. Las decisiones están en
`DECISIONES.md` y el reparto técnico en `docs/CONTRATO.md`.
