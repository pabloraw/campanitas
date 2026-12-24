# Decisiones

Ante cada duda se ha elegido lo más sencillo y fiable. Lo escrito aquí es vinculante para todo el código.

## Reglas
- **Meta**: `total × 3 / 2 + 1` aciertos, según el tamaño elegido. Como el total de aciertos es par, si nadie llega el resultado solo puede ser empate exacto: llegan los dos juntos.
- **Llegar a la meta a mitad de turno** acaba el turno y abre el resumen. La victoria solo es firme al confirmar el resumen: si se corrige un acierto y ya no se llega, la partida sigue.
- **Fin de ronda**: igual. Si se agota la baraja, acaba el turno y se abre el resumen. Si al corregir vuelve alguna palabra, la ronda no ha terminado y sigue el otro equipo con ella.
- **Corregir** en el resumen: solo se quitan (o se vuelven a poner) aciertos. Lo hace el móvil que ha jugado; el rival y la tele ven la lista de aciertos actualizada. Cada palabra quitada vuelve a la baraja.
- **Pasar**: al final de la baraja. Si es la única palabra que queda, vuelve a salir.
- **Palabra en pantalla al acabar el tiempo**: vuelve a la baraja en una posición al azar.
- **Deshacer**: solo la última pulsación, una vez, y durante el turno. Deshacer un acierto devuelve esa palabra a la pantalla.
- **Las palabras pasadas y la que quedó en pantalla no se envían nunca** al rival ni a la tele, tampoco en el resumen. Sí se envía el número de pases.
- **Quién empieza**: equipo al azar en la primera ronda; después siempre se alternan, también entre rondas. Al acabarse una ronda, el tiempo sobrante se pierde.
- **Turnos de personas**: cada equipo rota en su propio orden, sin reiniciarse entre rondas.
- **Mínimo 4 jugadores**, máximo 40. Los equipos difieren como mucho en una persona. No se admiten nombres repetidos (se pide distinguirlos).
- **Baraja**: el mismo número de palabras de cada categoría, al azar (ver «Tamaño de la baraja configurable»).
- **Dobles toques**: cada acción lleva el número de secuencia de la palabra, así un mensaje repetido no cuenta dos veces. Además, 400 ms de bloqueo en el móvil y 300 ms en el servidor.

- **Cambio de pantalla en el móvil**: 0,7 s sin atender toques (salvo al abrir o recargar), para que un doble toque o quien venía pulsando deprisa no se salte nada. En el resumen, «Confirmar» y «Quitar» salen desactivados 1,5 s.
- **Resumen corregido**: si al quitar un acierto ya no se llega a la meta (o vuelve una palabra al mazo agotado), el título pasa a «Turno terminado».
- **Camino en la tele**: quien no ha llegado recorre como mucho el 75 % del dibujo (`pastor.tramo` en `escena.json`); el último trecho es solo de quien llega.
- **En línea, frenos por IP**: 40 conexiones; tras 10 códigos inexistentes distintos se corta el socket, y con 30 en una hora la IP no puede entrar en salas. Con el servidor lleno se cierra la conexión sin sala más antigua. La IP es `cf-connecting-ip` o, si falta, el último valor de `x-forwarded-for` (sin confirmar en la documentación de Render; sin proxy delante, las cabeceras se pueden falsear).

## Conexión y pausas
- **Un móvil por equipo**: si otro escanea el mismo QR, toma el relevo y el anterior ve un aviso con el botón «Usar este móvil». Así se puede cambiar de móvil si uno se queda sin batería, y un espía se delata.
- **Anfitrión**: el móvil que pulsa «Apuntar jugadores» lleva también la configuración, el reparto y «Empezar». Si se desconecta, el otro puede tomar el control.
- **Si el móvil que juega se desconecta más de 5 s** durante el turno, el turno queda en pausa con el tiempo que quedaba al desconectarse. Al volver, pulsa «Reanudar» y hay otra cuenta atrás de 3 s.
- **Si se reinicia el servidor** durante un turno, igual: vuelve en pausa con el tiempo guardado (precisión de 1 s).
- La explicación de cada ronda la cierra el móvil del equipo que va a jugar.
- **Al arrancar se recupera la partida guardada.** Para empezar de cero: `npm run nueva`. Al final de la partida, el móvil ofrece «Otra partida» con los mismos jugadores.

## Red
- Puerto 2412. Se descartan interfaces de Docker, VPN y puentes. La IP se elige con `npm start -- --ip X`, y en la pantalla de los QR con la tecla «I» del portátil (la tele no tiene más botones que el inicial).
- **Túnel opcional**: `npm start -- --url https://…`. El juego no abre ningún túnel por su cuenta.
- **Pantalla encendida**: Wake Lock exige HTTPS. Con HTTP local se reproduce un vídeo mínimo en bucle tras el primer toque; no es infalible, así que las instrucciones piden ampliar el bloqueo automático del móvil. No se usan certificados propios: el aviso de seguridad del navegador asustaría y complicaría el arranque.

## Servidor
- `partida.ts` es el orquestador sin red ni disco (reloj y azar inyectables); las reglas siguen en `compartido/maquina.ts`.
- La partida se guarda en `estado/partida.json` (copia en `partida.anterior.json`). `npm run nueva` la aparta como `partida.descartada.json`, no la borra. Si el puerto está ocupado no se toca.
- La lista de IP se relee cada 5 s: si el portátil entra en la wifi después de arrancar, los QR se actualizan solos.

## Técnica
- Vite y TypeScript, sin framework en la tele. Móviles con Preact. Servidor Node con `ws`.
- Escena de la tele: capas DOM con transformaciones, y un único canvas para partículas (nieve, brasas, humo, destellos). Las partículas son efectos por código; todas las ilustraciones son de Codex.
- Los dos caminos salen de los lados y convergen en el portal, en el centro: cada equipo tiene su lado y el empate se ve natural.
- Tipografías libres incluidas en el proyecto: Lilita One (nombres, números, títulos y botones) y Baloo 2 (texto pequeño).

## Arte
- El sandbox de Codex no puede escribir en esta carpeta desde este equipo. `herramientas/arte/generar.sh` copia cada resultado desde `~/.codex/generated_images/`.
- Arte de escena: `herramientas/arte/recortar_escena.py` recorta y coloca; sube montañas (150 px) y Belén lejano (130 px) y baja el primer plano (60 px). `escena.json` está calibrado sobre el arte final (detalle en `assets/prompts/_escena.md`).

## Móviles
- No suenan: solo vibran (Android; iOS no vibra). La campana sale por la tele.
- Al borrar un nombre se confirma en la propia fila. Los ajustes (palabras y segundos) están bajo la lista de nombres y en el reparto.
- Durante el turno propio no hay cabecera ni menú, para dejar todo el sitio a la palabra; «Pausa» está arriba a la derecha.

## Contrato (detalle en docs/CONTRATO.md)
- El servidor corre con el TypeScript nativo de Node 24, sin compilar; solo se compilan las pantallas con Vite.
- El arte se sirve en `/arte/<nombre>.webp` desde `assets/web/`, fuera del empaquetado: sustituirlo no exige compilar.
- El anfitrión es el equipo, no el aparato. El móvil que juega puede pausar, y saltar a una persona ausente antes de empezar; el anfitrión puede volver a la lista de nombres (reiniciar).
- El identificador de cada móvil vive en la pestaña (`sessionStorage`): recargar conserva el puesto, escanear de nuevo el QR toma el relevo.
- La campana y el resto de sonidos salen solo por la tele.
- Si alguien cambia `baraja.json`, el tamaño máximo es 60 o lo que dé la categoría más corta (con menos de 20 en total, no arranca).

## Tele
- El botón grande «Empezar» solo tapa la portada. Si la partida avanza o se recarga a mitad, se ve el juego y queda un botón pequeño abajo a la derecha para recuperar sonido y pantalla completa.
- La palabra acertada aparece un momento en grande y en la tira inferior (ya es pública). Las pasadas, nunca.
- Modo de prueba sin servidor: `/tele?demo=turno` (también `portada`, `reparto40`, `resumen`, `final`, `empate`…; teclas A, P, D y F).

## Pendiente de pulir (visto en la vista previa; obligatorio en la integración del arte y en la revisión)
- **Fin de tiempo**: el encargo dice «suena una campana, sin frases ni gritos». Fuera el «¡Tiempo!» gigante de la tele, que además tapa el portal. Basta la campana, el reloj a cero y un gesto visual discreto (destello del reloj).
- **Palabra acertada en la tele**: no debe tapar la estrella ni competir con el portal. Más pequeña, en una placa con fondo.
- **Marcador de la tele**: letra más grande para verse desde el sofá. El nombre de quien juega, el tiempo y las campanitas mandan. El reloj de arena de fondo queda como una mancha oscura: que se vea bien o fuera.
- **Explicación de ronda**: «Empiezan los pastores de la hoguera» sale en azul; cada equipo, siempre en su color.
- **Pastor de la hoguera**: al salir se solapa con la hoguera y parece pisarla. Separarlos.
- **Móvil rival**: «Pausa» no debe parecer la acción principal; el protagonismo es para tiempo y aciertos. Basta con un sitio para pausar.
- **Móvil, título sobre la estrella del fondo**: el brillo ensucia «20 personas apuntadas» y «Juega Marta, vigilad».

### Rediseño de la pantalla de juego de la tele (aprobado por el usuario; manda sobre lo anterior y sobre el contrato visual)
- **Letra, en tele y móviles**: fuera Almendra y Alegreya Sans. Lilita One (`@fontsource/lilita-one`) para nombres, números, títulos y botones; Baloo 2 (`@fontsource/baloo-2`) para el texto pequeño. Comprobado: tienen tildes, ñ, ¡ y ¿, y cifras alineadas. Lilita One solo tiene peso 400: nada de negrita falsa.
- **Franja superior sin marcos dorados ni paneles cerrados**: a cada lado, el escudo y un número enorme en el color del equipo, con «de 37» pegado; en el centro, solo el reloj, muy grande y sin reloj de arena detrás. Los dos lados, simétricos y alineados, también cuando uno está activo. Contraste asegurado sobre el cielo. La estrella no se corta.
- **Un único cartel, abajo, y el único con marco**: «Le toca a Teresa» y debajo «Describir, quedan 18 palabras». El nombre no se repite arriba.
- **Carrera**: sin barras de progreso. Camino con pasos bien visibles que se iluminan en el color del equipo al avanzar. Los pastores nunca quedan tapados.
- **Móvil caído**: un solo aviso por equipo (QR más pequeño con su texto), sin píldora ni frase en el cartel, y sin tapar al pastor.

### Rediseño del resto de pantallas (aprobado por el usuario)
Idea común: menos marcos y una sola cosa principal por pantalla.
- **Tele, portada (lo más urgente)**: el portal grande y despejado en el centro, un QR a cada lado y «Campanitas» arriba. Los QR, grandes para escanearse desde lejos. La red y la tecla I, ocultas salvo problema de red; la dirección escrita bajo cada QR se mantiene por si la cámara falla. En modo en línea, el código de sala debe caber sin tapar el portal.
- **Tele, equipos**: sin rayas de tabla; nombres más grandes, cada lista sobre el color de su equipo. Debe aguantar 20 jugadores y nombres largos.
- **Tele, explicación de ronda**: sin marcador mientras se explica; ilustración más grande.
- **Tele, palabra acertada**: solo en el cartel de abajo, con un pequeño salto al entrar. Nada sobre el cielo.
- **Tele, final y empate**: sin marcador; la escena y un único cartel con el resultado.
- **Móvil, turno propio**: la palabra sin marco de madera y aún más grande; «Pausa» más discreta, pero fácil de tocar.
- **Móvil, te toca**: «No está, siguiente persona» como texto pulsable (mínimo 44 px de alto); fuera los dos marcadores.
- **Móvil, lista de nombres**: se corrige tocando el nombre (con una pista que lo diga); las equis, más suaves, sin perder zona de toque ni la confirmación al borrar.
- **Móvil, equipo rival**: tiempo y aciertos, grandes; la última palabra acertada solo en la lista, resaltada.
- **Móvil, resumen**: un botón «Quitar» visible en cada fila, que pasa a «Devolver» si se ha quitado.

### Villancicos de fondo (petición posterior)
- Suenan **solo por la tele**, generados por código como el resto de sonidos (Web Audio, timbre de caja de música o campanillas con acompañamiento suave). Sin archivos de audio de terceros.
- Solo melodías tradicionales de dominio público: «Noche de paz», «Adeste fideles», «Campana sobre campana» y «Los peces en el río». Nada de «El tamborilero» (tiene derechos) ni de villancicos con Papá Noel. Contrastar las notas y el ritmo con una partitura, no escribirlas de memoria; si una no se puede contrastar, se deja fuera.
- **Cuándo** (decidido por el usuario): **durante el turno**, como acompañamiento, a volumen bajo para que se oigan las pistas. Al acabar el tiempo se corta en seco y suena la campana sola; si el turno acaba por otra causa, fundido corto. **Entre turnos y en el resumen, silencio.** También bajita en portada y reparto. En pausa se detiene y al reanudar sigue donde iba. Cada turno continúa la melodía o pasa a la siguiente, para no oír siempre el mismo comienzo. Los sonidos de acierto y los últimos segundos deben oírse por encima. En el final, «Adeste fideles» algo más presente, sin pisar los demás sonidos.
- La tecla M de la tele la quita y la pone, y se recuerda al recargar; también un botón pequeño con el ratón. No afecta a la campana ni a los demás sonidos.
- Arranca con el botón «Empezar» (el navegador exige un gesto). Tras recargar, sigue la misma regla que el resto del sonido. No debe acumular nodos ni afectar a la fluidez en una partida larga.
- Quien lo implemente no puede oírlo: comprobar notas y duraciones por análisis del audio renderizado y decir claramente que falta escucharlo.

### Cómo quedó (integración del arte)
- **Portada**: la escena viva con el portal encendido y ampliado, sin pastores ni hoguera; `portada-tele` queda para «Empezar», nombres y equipos. La red solo se menciona sin wifi, al pulsar I o si a los 30 s falta un móvil.
- **Camino**: losas de luz en un canvas propio debajo de los pastores (`tele/camino.ts`); la oveja va siempre detrás de su pastor. `escena.json`: pastores y ovejas más grandes, hoguera más arriba y a la derecha, estrella un poco más baja, ángel más grande.
- **Fin de tiempo**: el reloj queda en 0 con un destello; el motivo del corte sale dentro del resumen.
- **Móviles**: se dice «palabras», no «cartas».
- **Villancicos**: partituras contrastadas y fuentes en `tele/villancicos.ts`; el acompañamiento de tres de ellas es un arreglo propio. Cada turno empieza la melodía siguiente; tras una pausa sigue donde iba. **Falta escucharlos.**

## Tamaño de la baraja configurable (petición posterior; sustituye a «40 o 60»)
Lo implementa el paso «baraja configurable», después de la integración 1.
- **De 20 a 60 palabras, de 4 en 4**, siempre las mismas por categoría (total / 4). Así el total de aciertos es par y la meta `total × 3 / 2 + 1` y el empate exacto siguen valiendo. El máximo es 60, o menos si la categoría más corta de `baraja.json` no da para tanto: añadir palabras da variedad, no partidas más largas.
- **Sin repetir entre partidas**: cada sala recuerda las palabras sorteadas (`Estado.usadas`); la siguiente partida saca primero las que no han salido y después las más antiguas. Una sala nueva empieza sin memoria.
- **Recomendado = 2 palabras por jugador**, redondeado al múltiplo de 4 más cercano, entre 24 y 60 (12 jugadores, 24; 16, 32; 20, 40; 24, 48; 30 o más, 60). Con unos 5 aciertos por turno, todos dan pistas al menos una vez.
- Viene ya elegido el recomendado según los apuntados. Si cambian los jugadores se recalcula, salvo que el anfitrión lo haya cambiado a mano; siempre puede volver al recomendado.
- **Turnos**: 30, 40 o 60 s, recomendado 40.
- La pantalla de configuración muestra, y el servidor calcula: palabras, campanitas para ganar y duración aproximada, dicha como aproximada.
- Al implementarlo: con un número impar de jugadores el empate de redondeo va hacia arriba (13 jugadores, 28). Elegir justo el recomendado cuenta como no haber elegido a mano, y vuelve a recalcularse solo.
- Duración: cada palabra 3 veces, 5 aciertos cada 40 s y 30 s entre turnos, redondeado a 5 minutos (40 palabras y 40 s, unos 30 minutos). No está medida con gente.
- Partida guardada con el formato anterior: un 40 pasa al recomendado (era lo de serie) y un 60 se respeta.

## Integración
- Si un móvil lleva 4 s desconectado fuera de la portada, la tele enseña su QR en una esquina para volver a escanearlo.
- `npm run e2e` juega una partida completa contra `npm start`, con estado temporal. Va rápido acertando seguido, sin variables de tiempo en el servidor; solo un turno de 30 s se deja vencer.

## Salas y modo en línea (petición posterior; amplía el encargo)
Varias familias deben poder jugar a la vez, cada una desde su casa, con una web pública. Lo implementa el paso «salas». Nadie despliega nada sin permiso expreso del usuario.
- **Una sala por tele.** Cada sala tiene su partida, jugadores, baraja, reloj, estado y móviles, totalmente aislados. En el servidor, todo mensaje y evento queda dentro de su sala.
- **Dos modos, el mismo código.** Casa (`npm start`, sin cambios para el usuario): una sala fija, mismas direcciones y sin código. En línea (`MODO=online`): al abrir la web en el ordenador de la tele, el único botón inicial crea la sala; la dirección pasa a llevar el código y recargar vuelve a la misma sala.
- **Código de sala**: 6 caracteres sin los que se confunden (0/O, 1/I/L), al azar con `crypto`. Los QR ya lo llevan, nadie lo teclea. Si la sala no existe o ha caducado, pantalla clara con una sola acción. Abrir la portada en un móvil ofrece «Usar este móvil para la tele» (petición del usuario del 24-12): se duplica su pantalla en la tele, el juego va en horizontal y se juega con otros dos móviles.
- **Límites**: salas sin nadie conectado caducan a las 24 h; tope de salas y de conexiones por sala; límite de creación por IP; tamaño máximo de mensaje. Que una sala falle no afecta a las demás.
- **Hosting**: un único proceso Node siempre encendido (previsto Render, plan gratuito). Nada de Vercel: sus conexiones pueden caer en instancias distintas y el estado necesitaría una base de datos externa. Se respetan `PORT` y la URL pública (`RENDER_EXTERNAL_URL` o cabeceras del proxy), hay `/salud`, y el servidor no abre navegador.
- **Reinicio del hosting con disco efímero**: la tele guarda una copia de la partida CIFRADA y autenticada (AES-256-GCM, clave `CLAVE_RESPALDO` del servidor), ilegible para el navegador. Si al reconectar el servidor no conoce la sala, la restaura desde esa copia y queda en pausa. Es opcional: si se complica, fuera y se dice.
- En línea hay HTTPS, así que funciona Wake Lock de verdad.
- Al implementarlo (copia cifrada incluida): el modo casa sigue en `servidor/servidor.ts` sin cambios; las salas van aparte. Límites de serie: 100 salas, 12 conexiones por sala y 20 salas nuevas por IP y hora; con el cupo lleno se descarta la sala vacía sin empezar más antigua. La copia caduca a las 24 h, como la sala. La IP sale de las cabeceras del proxy y se puede falsear: el tope de salas es la defensa real. Para la portada, «móvil» es pantalla táctil de menos de 600 px de lado corto.

## Jugar sin tablero (petición del usuario del 24-12; solo en línea)
El modo casa no cambia. En un móvil, la portada pasa a preguntar «¿Cómo vais a jugar?»: «Con tablero en la tele» (lo de siempre) o «Sin tablero», con un móvil por equipo. En ordenador no cambia.
- Quien elige «Con tablero en la tele» por error tiene un botón «Volver» mientras no haya entrado ningún móvil.
- El móvil que crea la sala es el de la estrella (la portada no queda en el historial: «atrás» no saca de la partida hacia la elección); enseña el QR y «Enviar el enlace» para el de la hoguera.
- `sinTablero` se guarda con la partida: sobrevive a «Otra partida», a reiniciar y a los reinicios del servidor. No se deduce de si hay una tele conectada. Las partidas anteriores son con tablero.
- La copia cifrada la guardan también los dos móviles, que restauran la sala si el servidor la pierde. Si llegan dos copias, gana la más nueva mientras nadie haya jugado sobre la otra. Límite conocido: si un móvil que llevaba rato apagado devuelve su copia antes de que el otro llegue a pedir la sala, la partida se recupera como él la tenía.
- Los enlaces acaban en `?sinTablero`, para que el móvil no hable de la tele ni cuando la sala ya no existe.
- Las pantallas: lo que solo se veía en la tele (carrera, tanteo, final con el Belén) pasa a los móviles. Si se pierde un móvil, el otro ofrece su QR. El sonido sale por un solo móvil (el del equipo que juega; en el final, el del anfitrión), con «Quitar música» y «Poner música», que no quita la campana. Esto sustituye, solo sin tablero, a «los móviles no suenan».
