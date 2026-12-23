# Decisiones

Ante cada duda se ha elegido lo más sencillo y fiable. Lo escrito aquí es vinculante para todo el código.

## Reglas
- **Meta**: `total × 3 / 2 + 1` aciertos (61 con 40 palabras, 91 con 60). Como el total de aciertos es par, si nadie llega el resultado solo puede ser empate exacto: llegan los dos juntos.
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
- **Baraja de 40**: 10 al azar por categoría. De 60: todas.
- **Dobles toques**: cada acción lleva el número de secuencia de la palabra, así un mensaje repetido no cuenta dos veces. Además, 400 ms de bloqueo en el móvil y 300 ms en el servidor.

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
- Tipografías libres incluidas en el proyecto: Almendra (títulos) y Alegreya Sans (texto y números).

## Arte
- El sandbox de Codex no puede escribir en esta carpeta desde este equipo. `herramientas/arte/generar.sh` copia cada resultado desde `~/.codex/generated_images/`.
- Arte de escena: `herramientas/arte/recortar_escena.py` recorta y coloca; sube montañas (150 px) y Belén lejano (130 px) y baja el primer plano (60 px). `escena.json` está calibrado sobre el arte final (detalle en `assets/prompts/_escena.md`).

## Móviles
- No suenan: solo vibran (Android; iOS no vibra). La campana sale por la tele.
- Al borrar un nombre se confirma en la propia fila. Los ajustes (cartas y segundos) están bajo la lista de nombres y en el reparto.
- Durante el turno propio no hay cabecera ni menú, para dejar todo el sitio a la palabra; «Pausa» está arriba a la derecha.

## Contrato (detalle en docs/CONTRATO.md)
- El servidor corre con el TypeScript nativo de Node 24, sin compilar; solo se compilan las pantallas con Vite.
- El arte se sirve en `/arte/<nombre>.webp` desde `assets/web/`, fuera del empaquetado: sustituirlo no exige compilar.
- El anfitrión es el equipo, no el aparato. El móvil que juega puede pausar, y saltar a una persona ausente antes de empezar; el anfitrión puede volver a la lista de nombres (reiniciar).
- El identificador de cada móvil vive en la pestaña (`sessionStorage`): recargar conserva el puesto, escanear de nuevo el QR toma el relevo.
- La campana y el resto de sonidos salen solo por la tele.
- Si alguien cambia `baraja.json` y quedan menos palabras, se juega con las que haya; si al final de la ronda 3 nadie llegó, gana quien tenga más aciertos (con 40 o 60 solo puede ser empate).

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

## Tamaño de la baraja configurable (petición posterior; sustituye a «40 o 60»)
Lo implementa el paso «baraja configurable», después de la integración 1.
- **De 20 a 60 palabras, de 4 en 4**, siempre las mismas por categoría (total / 4). Así el total de aciertos es par y la meta `total × 3 / 2 + 1` y el empate exacto siguen valiendo. El máximo sale de la categoría más corta de `baraja.json`: si se añaden palabras, sube solo.
- **Recomendado = 2 palabras por jugador**, redondeado al múltiplo de 4 más cercano, entre 24 y 60 (12 jugadores, 24; 16, 32; 20, 40; 24, 48; 30 o más, 60). Con unos 5 aciertos por turno, todos dan pistas al menos una vez.
- Viene ya elegido el recomendado según los apuntados. Si cambian los jugadores se recalcula, salvo que el anfitrión lo haya cambiado a mano; siempre puede volver al recomendado.
- **Turnos**: 30, 40 o 60 s, recomendado 40.
- La pantalla de configuración muestra, y el servidor calcula: palabras, campanitas para ganar y duración aproximada, dicha como aproximada.

## Integración
- Si un móvil lleva 4 s desconectado fuera de la portada, la tele enseña su QR en una esquina para volver a escanearlo.
- `npm run e2e` juega una partida completa contra `npm start`, con estado temporal. Va rápido acertando seguido, sin variables de tiempo en el servidor; solo un turno de 30 s se deja vencer.
