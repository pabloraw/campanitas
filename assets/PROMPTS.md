# Prompts de las imágenes

Todas las imágenes son de Codex (`herramientas/arte/generar.sh`). Este archivo reúne el prompt completo de cada una tal como está en `assets/prompts/`.
El recorte y las medidas salen de `herramientas/arte/recortar_escena.py` y `recortar_personajes.py`; las notas de cada tanda, en `assets/prompts/_escena.md` y `_personajes.md`.
La excepción es `assets/originales/campanita-prueba.png`, una prueba previa usada como referencia de la campanita, cuyo prompt no se guardó.

## lamina-estilo

Lámina de estilo aprobada, referencia del resto. Original: `assets/originales/lamina-estilo.png`.

```text
Lámina de estilo para un juego navideño: cuento ilustrado premium, pintado al gouache y óleo con textura rica de pincel y papel, volumen, luz cálida de hoguera y de estrella contra una noche azul profunda. Formato apaisado 16:9, 1536x864 o mayor.
Contenido, ordenado y separado sobre fondo de noche azul: (1) arriba izquierda, pastor de la ESTRELLA: joven de barba corta, túnica y manto azul celeste y plata, turbante claro, cayado, con oveja blanca de collar azul con campanita; (2) arriba derecha, pastor de la HOGUERA: hombre robusto de barba castaña, túnica y manto rojo anaranjado y ocre, zurrón de cuero, cayado, con oveja color crema tostado de collar rojo con campanita; (3) abajo en el centro, el portal de Belén, establo humilde de piedra, madera y paja, iluminado por dentro, con la estrella encima; (4) abajo, una franja de muestras de paleta: azul noche, azul celeste, dorado estrella, naranja hoguera, rojo teja, marfil.
Personajes con encanto y dignidad, proporciones de cabeza ligeramente grande (1:5), ojos sencillos y expresivos, manos bien dibujadas de cinco dedos, siluetas claras legibles a distancia. Respetuoso con la tradición católica, sin cursilería. Sin texto, letras, números ni marcas.
```

## fondo-cielo

Original: `assets/originales/fondo-cielo.png`. En `assets/web/`: `fondo-cielo.webp`.

```text
La imagen adjunta (la primera) es SOLO referencia de estilo, técnica, paleta y personajes, NO de composición. Estilo: cuento ilustrado premium pintado al gouache y óleo, textura rica de pincel, volumen, luz cálida de hoguera y estrella contra noche azul profunda. Belén tradicional católico, con respeto. Sin texto, letras ni números, sin marco, sin borde, sin muestras de paleta.
Formato 16:9 apaisado. SOLO el cielo nocturno de Navidad, a sangre: azul noche muy profundo arriba que se aclara suavemente a azul cobalto hacia el horizonte (abajo), pinceladas visibles, nubes muy tenues y muchas estrellas pequeñas y finas. Sin luna, sin estrella grande, sin tierra, sin montañas, sin árboles, sin personas.
```

## fondo-montanas

Original: `assets/originales/fondo-montanas.png`. En `assets/web/`: `fondo-montanas.webp`.

```text
La imagen adjunta (la primera) es SOLO referencia de estilo, técnica, paleta y personajes, NO de composición. Estilo: cuento ilustrado premium pintado al gouache y óleo, textura rica de pincel, volumen, luz cálida de hoguera y estrella contra noche azul profunda. Belén tradicional católico, con respeto. Sin texto, letras ni números, sin marco, sin borde, sin muestras de paleta.
Formato 16:9 apaisado. CAPA RECORTABLE de montañas lejanas de Judea de noche, en tonos azules, dos cordilleras suaves con algo de luz fría en las cumbres. Las montañas ocupan SOLO la mitad inferior: en el centro las cumbres no pasan del 55% de altura contando desde arriba, a los lados suben como mucho hasta el 40% desde arriba. Llegan de borde a borde y rellenan hasta el borde inferior. Toda la parte de arriba (el cielo) es magenta.
Fondo: todo lo que no sea el sujeto es magenta puro #FF00FF, liso, plano y uniforme, sin degradado, sin textura, sin sombras, sin halo ni resplandor. El dibujo no contiene magenta, rosa ni violeta. Sin estrellas, sin nubes, sin cielo pintado, sin pueblos.
```

## fondo-belen-lejos

Original: `assets/originales/fondo-belen-lejos.png`. En `assets/web/`: `fondo-belen-lejos.webp`.

```text
La imagen adjunta (la primera) es SOLO referencia de estilo, técnica, paleta y personajes, NO de composición. Estilo: cuento ilustrado premium pintado al gouache y óleo, textura rica de pincel, volumen, luz cálida de hoguera y estrella contra noche azul profunda. Belén tradicional católico, con respeto. Sin texto, letras ni números, sin marco, sin borde, sin muestras de paleta.
Formato 16:9 apaisado. CAPA RECORTABLE: el pueblo de Belén visto a lo lejos de noche sobre lomas azuladas: casitas de piedra de tejado plano y cúpulas, ventanas con luz cálida, cipreses y olivos pequeños. Dos grupos de casas, uno hacia la izquierda y otro hacia la derecha; en el centro la loma baja y casi sin casas. Los tejados más altos no pasan del 48% de altura desde arriba; la loma ocupa de borde a borde hasta el borde inferior de la imagen. Todo lo de arriba es magenta.
Fondo: todo lo que no sea el sujeto es magenta puro #FF00FF, liso, plano y uniforme, sin degradado, sin textura, sin sombras, sin halo ni resplandor. El dibujo no contiene magenta, rosa ni violeta. Sin cielo, sin estrellas, sin luna.
```

## fondo-terreno

Original: `assets/originales/fondo-terreno.png`. En `assets/web/`: `fondo-terreno.webp`.

```text
La imagen adjunta (la primera) es SOLO referencia de estilo, técnica, paleta y personajes, NO de composición. Estilo: cuento ilustrado premium pintado al gouache y óleo, textura rica de pincel, volumen, luz cálida de hoguera y estrella contra noche azul profunda. Belén tradicional católico, con respeto. Sin texto, letras ni números, sin marco, sin borde, sin muestras de paleta.
Formato 16:9 apaisado. CAPA RECORTABLE de suelo para un juego de carreras hacia el portal: pradera nocturna pedregosa vista desde un punto de vista elevado. La mitad superior de la imagen (hasta el 57% de altura desde arriba) es magenta; debajo, el suelo llega de borde a borde hasta abajo, con horizonte suavemente ondulado. Sobre el suelo, DOS CAMINOS de tierra clara arenosa, anchos, MUY visibles y bien contrastados contra la hierba azul verdosa oscura: uno nace en el borde inferior a la izquierda (al 12% del ancho) y el otro en el borde inferior a la derecha (al 88% del ancho); cada uno sube en una curva suave hacia el centro y ambos terminan en una pequeña explanada de tierra en el centro, al 76% de altura desde arriba, iluminada por luz cálida. Simétricos. Los caminos se estrechan un poco al alejarse. No hay ningún otro camino. Sin edificios, sin portal, sin árboles grandes, sin personas ni animales, sin hoguera; solo matas bajas y piedras pequeñas fuera de los caminos.
Fondo: todo lo que no sea el sujeto es magenta puro #FF00FF, liso, plano y uniforme, sin degradado, sin textura, sin sombras, sin halo ni resplandor. El dibujo no contiene magenta, rosa ni violeta.
```

## fondo-frente

Original: `assets/originales/fondo-frente.png`. En `assets/web/`: `fondo-frente.webp`.

```text
La imagen adjunta (la primera) es SOLO referencia de estilo, técnica, paleta y personajes, NO de composición. Estilo: cuento ilustrado premium pintado al gouache y óleo, textura rica de pincel, volumen, luz cálida de hoguera y estrella contra noche azul profunda. Belén tradicional católico, con respeto. Sin texto, letras ni números, sin marco, sin borde, sin muestras de paleta.
Formato 16:9 apaisado. CAPA RECORTABLE de primer plano: SOLO en las dos esquinas inferiores, rocas, matas de hierba, ramitas de olivo y florecillas blancas, oscuras y en penumbra azul con leve luz cálida. Cada grupo ocupa como mucho el 16% del ancho y el 22% de la altura desde abajo. Entre ambos, una franja finísima y baja de hierba en el borde inferior (menos del 5% de altura). TODO el resto de la imagen (centro y arriba) es magenta.
Fondo: todo lo que no sea el sujeto es magenta puro #FF00FF, liso, plano y uniforme, sin degradado, sin textura, sin sombras, sin halo ni resplandor. El dibujo no contiene magenta, rosa ni violeta.
```

## portada-tele

Original: `assets/originales/portada-tele.png`. En `assets/web/`: `portada-tele.webp`.

```text
La imagen adjunta (la primera) es SOLO referencia de estilo, técnica, paleta y personajes, NO de composición. Estilo: cuento ilustrado premium pintado al gouache y óleo, textura rica de pincel, volumen, luz cálida de hoguera y estrella contra noche azul profunda. Belén tradicional católico, con respeto. Sin texto, letras ni números, sin marco, sin borde, sin muestras de paleta.
Formato 16:9 apaisado, a sangre. Portada de un juego: paisaje nocturno de Belén. MUY IMPORTANTE: los dos tercios superiores y todo el centro son cielo azul profundo tranquilo, casi liso, con estrellas diminutas (ahí irán un título y dos códigos). Solo en el tercio inferior: colinas, el portal de Belén pequeño e iluminado en el centro abajo, el pueblo lejano a un lado, rebaño de ovejas y dos caminos que llegan al portal; en los bordes laterales, un olivo a la izquierda y rocas con una hoguera a la derecha, sin invadir el centro. La estrella de Belén pequeña arriba del todo NO: ponla baja, justo sobre el portal.
```

## fondo-movil-estrella

Original: `assets/originales/fondo-movil-estrella.png`. En `assets/web/`: `fondo-movil-estrella.webp`.

```text
La imagen adjunta (la primera) es SOLO referencia de estilo, técnica, paleta y personajes, NO de composición. Estilo: cuento ilustrado premium pintado al gouache y óleo, textura rica de pincel, volumen, luz cálida de hoguera y estrella contra noche azul profunda. Belén tradicional católico, con respeto. Sin texto, letras ni números, sin marco, sin borde, sin muestras de paleta.
Formato vertical 9:16, a sangre. Fondo de pantalla de móvil del equipo de la estrella: noche azul profunda y azul celeste con plata. Arriba del todo la estrella de Belén y unas ramas de olivo en las esquinas; abajo del todo (último 18%) colinas azules con ovejas y el portal lejano iluminado. TODA la zona central es cielo azul muy oscuro, tranquilo y casi liso, para poner texto blanco encima. Sin personas en primer plano.
```

## fondo-movil-hoguera

Original: `assets/originales/fondo-movil-hoguera.png`. En `assets/web/`: `fondo-movil-hoguera.webp`.

```text
La imagen adjunta (la primera) es SOLO referencia de estilo, técnica, paleta y personajes, NO de composición. Estilo: cuento ilustrado premium pintado al gouache y óleo, textura rica de pincel, volumen, luz cálida de hoguera y estrella contra noche azul profunda. Belén tradicional católico, con respeto. Sin texto, letras ni números, sin marco, sin borde, sin muestras de paleta.
Formato vertical 9:16, a sangre. Fondo de pantalla de móvil del equipo de la hoguera: noche azul muy oscura con resplandor rojo anaranjado cálido abajo. Abajo del todo (último 20%) una hoguera de pastores viva con rocas, mantas rojas y ocres; en las esquinas superiores ramas de olivo doradas por el fuego y algunas estrellas. TODA la zona central es azul noche muy oscuro, tranquilo y casi liso, para poner texto blanco encima. Sin personas.
```

## portal-apagado

Original: `assets/originales/portal-apagado.png`. En `assets/web/`: `portal-apagado.webp`.

```text
Edita la SEGUNDA imagen adjunta (el portal iluminado). La primera es solo referencia de estilo. Devuelve EXACTAMENTE el mismo portal, mismo encuadre, mismo tamaño, misma posición de cada viga, piedra, paja y farol, pero A OSCURAS de noche: farol apagado, ninguna luz cálida, interior en penumbra azul fría, exterior apenas iluminado por luz de luna azulada, aún legible. No añadas ni quites nada.
Fondo: verde croma puro #00FF00 liso, plano y uniforme, sin degradado, sin textura, sin suelo, sin sombra proyectada, sin halo ni resplandor alrededor. El dibujo no contiene verde. Sujeto completo, centrado, sin cortar, con margen.
```

## portal-encendido

Original: `assets/originales/portal-encendido.png`. En `assets/web/`: `portal-encendido.webp`.

```text
La imagen adjunta (la primera) es SOLO referencia de estilo, técnica, paleta y personajes, NO de composición. Estilo: cuento ilustrado premium pintado al gouache y óleo, textura rica de pincel, volumen, luz cálida de hoguera y estrella contra noche azul profunda. Belén tradicional católico, con respeto. Sin texto, letras ni números, sin marco, sin borde, sin muestras de paleta.
Formato apaisado 8:7. El portal de Belén VACÍO, como el establo de la lámina: tejado a dos aguas de paja sobre vigas de madera, muros bajos de piedra a los lados, pared de fondo, farol encendido colgado arriba en el centro, interior MUY ancho, alto y diáfano iluminado con luz dorada cálida, suelo de paja. Vista totalmente frontal y simétrica. El interior está completamente vacío: sin personas, sin animales, sin pesebre, sin cuna, sin estrella, sin vasijas. Base plana abajo.
Fondo: verde croma puro #00FF00 liso, plano y uniforme, sin degradado, sin textura, sin suelo, sin sombra proyectada, sin halo ni resplandor alrededor. El dibujo no contiene verde. Sujeto completo, centrado, sin cortar, con margen.
```

## maria

Original: `assets/originales/maria.png`. En `assets/web/`: `maria.webp`.

```text
La imagen adjunta (la primera) es SOLO referencia de estilo, técnica, paleta y personajes, NO de composición. Estilo: cuento ilustrado premium pintado al gouache y óleo, textura rica de pincel, volumen, luz cálida de hoguera y estrella contra noche azul profunda. Belén tradicional católico, con respeto. Sin texto, letras ni números, sin marco, sin borde, sin muestras de paleta.
Retrato de cuerpo entero de la Virgen María, como en la lámina: túnica rosada teja, manto azul, velo blanco, joven, serena, ARRODILLADA, vista en tres cuartos mirando hacia la DERECHA y hacia abajo (hacia el Niño), manos juntas en oración, cinco dedos. Sin Niño, sin pesebre, sin paja, sin aureola.
Fondo: verde croma puro #00FF00 liso, plano y uniforme, sin degradado, sin textura, sin suelo, sin sombra proyectada, sin halo ni resplandor alrededor. El dibujo no contiene verde. Sujeto completo, centrado, sin cortar, con margen.
```

## jose

Original: `assets/originales/jose.png`. En `assets/web/`: `jose.webp`.

```text
La imagen adjunta (la primera) es SOLO referencia de estilo, técnica, paleta y personajes, NO de composición. Estilo: cuento ilustrado premium pintado al gouache y óleo, textura rica de pincel, volumen, luz cálida de hoguera y estrella contra noche azul profunda. Belén tradicional católico, con respeto. Sin texto, letras ni números, sin marco, sin borde, sin muestras de paleta.
Retrato de cuerpo entero de san José, como en la lámina: barba castaña, túnica ocre y manto granate, DE PIE, ligeramente inclinado con ternura, vista en tres cuartos mirando hacia la IZQUIERDA y hacia abajo, una mano sobre el pecho y la otra sujetando un cayado sencillo, cinco dedos. Sin Niño, sin pesebre, sin aureola.
Fondo: verde croma puro #00FF00 liso, plano y uniforme, sin degradado, sin textura, sin suelo, sin sombra proyectada, sin halo ni resplandor alrededor. El dibujo no contiene verde. Sujeto completo, centrado, sin cortar, con margen.
```

## nino

Original: `assets/originales/nino.png`. En `assets/web/`: `nino.webp`.

```text
La imagen adjunta (la primera) es SOLO referencia de estilo, técnica, paleta y personajes, NO de composición. Estilo: cuento ilustrado premium pintado al gouache y óleo, textura rica de pincel, volumen, luz cálida de hoguera y estrella contra noche azul profunda. Belén tradicional católico, con respeto. Sin texto, letras ni números, sin marco, sin borde, sin muestras de paleta.
El Niño Jesús dormido, envuelto en pañales blancos, acostado en un pesebre de madera con patas en aspa lleno de paja, como en la lámina, visto de frente, cabeza a la izquierda, suave luz dorada sobre él. Solo el pesebre y el Niño. Proporción apaisada.
Fondo: verde croma puro #00FF00 liso, plano y uniforme, sin degradado, sin textura, sin suelo, sin sombra proyectada, sin halo ni resplandor alrededor. El dibujo no contiene verde. Sujeto completo, centrado, sin cortar, con margen.
```

## mula

Original: `assets/originales/mula.png`. En `assets/web/`: `mula.webp`.

```text
La imagen adjunta (la primera) es SOLO referencia de estilo, técnica, paleta y personajes, NO de composición. Estilo: cuento ilustrado premium pintado al gouache y óleo, textura rica de pincel, volumen, luz cálida de hoguera y estrella contra noche azul profunda. Belén tradicional católico, con respeto. Sin texto, letras ni números, sin marco, sin borde, sin muestras de paleta.
Una mula del belén, gris parda, hocico claro, orejas largas, TUMBADA con las patas recogidas, cuerpo entero, vista de perfil tres cuartos mirando hacia la IZQUIERDA, cabeza algo agachada, expresión dulce. Sin arreos, sin suelo ni paja.
Fondo: verde croma puro #00FF00 liso, plano y uniforme, sin degradado, sin textura, sin suelo, sin sombra proyectada, sin halo ni resplandor alrededor. El dibujo no contiene verde. Sujeto completo, centrado, sin cortar, con margen.
```

## buey

Original: `assets/originales/buey.png`. En `assets/web/`: `buey.webp`.

```text
La imagen adjunta (la primera) es SOLO referencia de estilo, técnica, paleta y personajes, NO de composición. Estilo: cuento ilustrado premium pintado al gouache y óleo, textura rica de pincel, volumen, luz cálida de hoguera y estrella contra noche azul profunda. Belén tradicional católico, con respeto. Sin texto, letras ni números, sin marco, sin borde, sin muestras de paleta.
Un buey del belén, castaño rojizo, cuernos cortos, TUMBADO con las patas recogidas, cuerpo entero, vista de perfil tres cuartos mirando hacia la DERECHA, cabeza algo agachada, expresión mansa. Sin yugo, sin suelo ni paja.
Fondo: verde croma puro #00FF00 liso, plano y uniforme, sin degradado, sin textura, sin suelo, sin sombra proyectada, sin halo ni resplandor alrededor. El dibujo no contiene verde. Sujeto completo, centrado, sin cortar, con margen.
```

## estrella

Original: `assets/originales/estrella.png`. En `assets/web/`: `estrella.webp`.

```text
La imagen adjunta (la primera) es SOLO referencia de estilo, técnica, paleta y personajes, NO de composición. Estilo: cuento ilustrado premium pintado al gouache y óleo, textura rica de pincel, volumen, luz cálida de hoguera y estrella contra noche azul profunda. Belén tradicional católico, con respeto. Sin texto, letras ni números, sin marco, sin borde, sin muestras de paleta.
Formato cuadrado. La estrella de Belén de la lámina: ocho puntas, el rayo inferior algo más largo, núcleo blanco dorado, resplandor cálido suave y rayos finos, centrada exactamente. Fondo NEGRO puro #000000 liso, sin otras estrellas, sin cielo, sin nada más; el resplandor se apaga del todo antes de llegar a los bordes.
```

## hoguera

Original: `assets/originales/hoguera.png`. En `assets/web/`: `hoguera.webp`.

```text
La imagen adjunta (la primera) es SOLO referencia de estilo, técnica, paleta y personajes, NO de composición. Estilo: cuento ilustrado premium pintado al gouache y óleo, textura rica de pincel, volumen, luz cálida de hoguera y estrella contra noche azul profunda. Belén tradicional católico, con respeto. Sin texto, letras ni números, sin marco, sin borde, sin muestras de paleta.
Una hoguera de campamento de pastores como la de la lámina: llamas vivas naranjas y amarillas, troncos cruzados y un anillo de piedras, vista frontal ligeramente elevada. Sin humo, sin chispas sueltas.
Fondo: verde croma puro #00FF00 liso, plano y uniforme, sin degradado, sin textura, sin suelo, sin sombra proyectada, sin halo ni resplandor alrededor. El dibujo no contiene verde. Sujeto completo, centrado, sin cortar, con margen.
```

## angel

Original: `assets/originales/angel.png`. En `assets/web/`: `angel.webp`.

```text
La imagen adjunta (la primera) es SOLO referencia de estilo, técnica, paleta y personajes, NO de composición. Estilo: cuento ilustrado premium pintado al gouache y óleo, textura rica de pincel, volumen, luz cálida de hoguera y estrella contra noche azul profunda. Belén tradicional católico, con respeto. Sin texto, letras ni números, sin marco, sin borde, sin muestras de paleta.
Un ángel adorando, pintado al estilo de la lámina: figura joven y digna, túnica blanca marfil con ribetes dorados, grandes alas blancas con sombras azules extendidas, flotando, manos juntas en oración (cinco dedos), mirando hacia abajo, cuerpo entero centrado, aureola fina dorada. Sin nubes.
Fondo: todo lo que no sea el sujeto es magenta puro #FF00FF, liso, plano y uniforme, sin degradado, sin textura, sin sombras, sin halo ni resplandor. El dibujo no contiene magenta, rosa ni violeta.
```

## campanita

Original: `assets/originales/campanita.png`. En `assets/web/`: `campanita.webp`.

```text
Una sola campanita dorada de Navidad, icono protagonista de un videojuego, centrada, formato cuadrado. La imagen adjunta campanita-prueba es un boceto a mejorar: conserva la campana dorada con lazo rojo ribeteado de oro, pero SIN acebo ni hojas ni bayas, con un grabado dorado sencillo (una pequeña estrella de ocho puntas en relieve en el cuerpo y una cenefa fina), ligeramente ladeada como si estuviera sonando, silueta rotunda y legible muy pequeña, brillo cálido. Badajo visible.
FONDO: magenta puro #FF00FF totalmente liso y uniforme, sin sombras, sin destellos sueltos ni resplandor alrededor. Margen alrededor de la campana.
La imagen adjunta lamina-estilo es SOLO referencia de estilo, técnica, paleta y diseño de personajes: no copies su composición ni su fondo. Cuento ilustrado premium pintado al gouache y óleo, textura rica de pincel, volumen, luz cálida. Sin texto, letras ni números. Sin marcos, sin rótulos, sin líneas de separación.
```

## pastor-estrella-hoja

Original: `assets/originales/pastor-estrella-hoja.png`. En `assets/web/`: `pastor-estrella-quieto.webp`, `pastor-estrella-andando1.webp`, `pastor-estrella-andando2.webp`, `pastor-estrella-andando3.webp`, `pastor-estrella-celebrando.webp`, `pastor-estrella-adorando.webp`.

```text
Hoja de poses de UN MISMO personaje (model sheet de animación) para un videojuego 2D. Formato apaisado 1536x1024. Personaje: el pastor de la ESTRELLA de la lámina (arriba izquierda): joven de barba corta castaña, turbante claro, túnica marfil, manto azul celeste con bordados de plata y broche redondo, fajín azul, sandalias, cayado de madera.
Las 6 figuras van en una rejilla de 3 columnas por 2 filas, de cuerpo entero, muy separadas entre sí (amplio margen vacío entre figuras, ninguna toca a otra ni al borde), todas a la MISMA escala, misma cámara lateral de tres cuartos, todas mirando hacia la DERECHA, con los pies apoyados en la misma línea de suelo dentro de cada fila. Exactamente el mismo rostro, barba, ropa, colores, cayado y proporciones en las 6.
Fila de arriba, ciclo de andar de perfil tres cuartos avanzando hacia la DERECHA, cayado en la mano: (1) zancada amplia con la pierna DERECHA adelantada apoyando el talón y la izquierda atrás; (2) paso intermedio, las piernas juntas cruzándose, una ligeramente levantada; (3) zancada amplia contraria, con la pierna IZQUIERDA adelantada y la derecha atrás.
Fila de abajo: (4) quieto, de pie tranquilo con el cayado, mirando hacia la DERECHA; (5) celebrando con alegría, los dos brazos en alto, el cayado en una mano; (6) adorando: arrodillado con una rodilla en tierra, cabeza inclinada con reverencia, mano sobre el pecho, el cayado sujeto en la otra, mirando hacia la DERECHA.
Manos con cinco dedos bien dibujados. Toda la figura y la punta del cayado dentro de su celda, sin recortar.
FONDO: color magenta puro #FF00FF totalmente liso y uniforme en toda la imagen, sin degradado, sin textura, sin suelo dibujado y SIN sombras proyectadas. No uses ese color en el personaje.
La imagen adjunta lamina-estilo es SOLO referencia de estilo, técnica, paleta y diseño de personajes: no copies su composición ni su fondo. Cuento ilustrado premium pintado al gouache y óleo, textura rica de pincel, volumen, luz cálida. Sin texto, letras ni números. Sin marcos, sin rótulos, sin líneas de separación.

La segunda imagen adjunta es la hoja ya aprobada de este mismo pastor: cópiala casi idéntica (mismo personaje, misma rejilla, mismas poses 1, 2, 4, 5 y 6), corrigiendo SOLO la figura 3 (arriba derecha): en las figuras 1, 2 y 3 el cayado se sujeta con la misma mano, delante del pecho, en el MISMO lado del cuerpo que en las figuras 1 y 2 (a la izquierda del cuerpo en la imagen), y la otra mano va libre a la derecha. En la figura 3 las piernas van en zancada amplia con la otra pierna adelantada.
```

## oveja-estrella-hoja

Original: `assets/originales/oveja-estrella-hoja.png`. En `assets/web/`: `oveja-estrella-quieta.webp`, `oveja-estrella-andando1.webp`, `oveja-estrella-andando2.webp`, `oveja-estrella-celebrando.webp`, `oveja-estrella-adorando.webp`.

```text
Hoja de poses de UNA MISMA oveja (model sheet de animación) para un videojuego 2D. Formato apaisado 1536x1024. La oveja del pastor de la estrella de la lámina: lana blanca esponjosa, cara clara, collar AZUL con campanita dorada.
6 figuras en una rejilla de 3 columnas por 2 filas, de cuerpo entero, muy separadas entre sí (amplio margen vacío, ninguna toca a otra ni al borde), todas a la MISMA escala, vistas de perfil tres cuartos, todas mirando hacia la DERECHA, patas apoyadas en la misma línea de suelo dentro de cada fila. Exactamente la misma cara, lana, colores, collar y proporciones en las 6. Cuatro patas bien dibujadas y claramente separadas.
Fila de arriba, ciclo de andar hacia la DERECHA: (1) paso con las patas delanteras y traseras muy abiertas, en zancada; (2) paso intermedio con las patas cruzándose juntas y una pata delantera levantada y doblada; (3) igual que la zancada pero con las patas alternas.
Fila de abajo: (4) quieta de pie, cabeza alta mirando hacia la DERECHA; (5) celebrando: dando un saltito alegre con las patas delanteras en el aire, orejas al vuelo, sonriente; (6) adorando: con las patas delanteras arrodilladas y la cabeza inclinada con dulzura, ojos cerrados.
FONDO: color magenta puro #FF00FF totalmente liso y uniforme, sin degradado, sin suelo dibujado y SIN sombras proyectadas. No uses ese color en la oveja.
La imagen adjunta lamina-estilo es SOLO referencia de estilo, técnica, paleta y diseño de personajes: no copies su composición ni su fondo. Cuento ilustrado premium pintado al gouache y óleo, textura rica de pincel, volumen, luz cálida. Sin texto, letras ni números. Sin marcos, sin rótulos, sin líneas de separación.
```

## emblema-estrella

Original: `assets/originales/emblema-estrella.png`. En `assets/web/`: `emblema-estrella.webp`.

```text
Emblema de equipo para un videojuego, uno solo, centrado, formato cuadrado: medallón redondo con aro grueso de plata labrada, interior azul celeste y azul profundo, con una gran estrella de Belén de ocho puntas dorado claro y un cayado de pastor cruzándola por detrás. Forma simple y rotunda, legible muy pequeña. Sin cintas ni adornos que sobresalgan mucho.
FONDO exterior: magenta puro #FF00FF liso y uniforme, sin sombras ni resplandor fuera del medallón. Margen alrededor.
La imagen adjunta lamina-estilo es SOLO referencia de estilo, técnica y paleta, no de composición. Cuento ilustrado premium pintado al gouache y óleo, textura rica de pincel, volumen, luz cálida. Sin texto, letras ni números. Sin marcos añadidos.
```

## pastor-hoguera-hoja

Original: `assets/originales/pastor-hoguera-hoja.png`. En `assets/web/`: `pastor-hoguera-quieto.webp`, `pastor-hoguera-andando1.webp`, `pastor-hoguera-andando2.webp`, `pastor-hoguera-andando3.webp`, `pastor-hoguera-celebrando.webp`, `pastor-hoguera-adorando.webp`.

```text
Hoja de poses de UN MISMO personaje (model sheet de animación) para un videojuego 2D. Formato apaisado 1536x1024. Personaje: el pastor de la HOGUERA de la lámina (arriba derecha): hombre robusto de barba castaña poblada, tocado rojizo, túnica marfil ocre, manto rojo anaranjado con flecos dorados, fajín rojo, zurrón de cuero en bandolera, sandalias, cayado de madera.
Las 6 figuras van en una rejilla de 3 columnas por 2 filas, de cuerpo entero, muy separadas entre sí (amplio margen vacío entre figuras, ninguna toca a otra ni al borde), todas a la MISMA escala, misma cámara lateral de tres cuartos, todas mirando hacia la IZQUIERDA, con los pies apoyados en la misma línea de suelo dentro de cada fila. Exactamente el mismo rostro, barba, ropa, colores, cayado y proporciones en las 6.
Fila de arriba, ciclo de andar de perfil tres cuartos avanzando hacia la IZQUIERDA, cayado en la mano: (1) zancada amplia con la pierna DERECHA adelantada apoyando el talón y la izquierda atrás; (2) paso intermedio, las piernas juntas cruzándose, una ligeramente levantada; (3) zancada amplia contraria, con la pierna IZQUIERDA adelantada y la derecha atrás.
Fila de abajo: (4) quieto, de pie tranquilo con el cayado, mirando hacia la IZQUIERDA; (5) celebrando con alegría, los dos brazos en alto, el cayado en una mano; (6) adorando: arrodillado con una rodilla en tierra, cabeza inclinada con reverencia, mano sobre el pecho, el cayado sujeto en la otra, mirando hacia la IZQUIERDA.
Manos con cinco dedos bien dibujados. Toda la figura y la punta del cayado dentro de su celda, sin recortar.
FONDO: color verde croma puro #00FF00 totalmente liso y uniforme en toda la imagen, sin degradado, sin textura, sin suelo dibujado y SIN sombras proyectadas. No uses ese color en el personaje.
La imagen adjunta lamina-estilo es SOLO referencia de estilo, técnica, paleta y diseño de personajes: no copies su composición ni su fondo. Cuento ilustrado premium pintado al gouache y óleo, textura rica de pincel, volumen, luz cálida. Sin texto, letras ni números. Sin marcos, sin rótulos, sin líneas de separación.
```

## oveja-hoguera-hoja

Original: `assets/originales/oveja-hoguera-hoja.png`. En `assets/web/`: `oveja-hoguera-quieta.webp`, `oveja-hoguera-andando1.webp`, `oveja-hoguera-andando2.webp`, `oveja-hoguera-celebrando.webp`, `oveja-hoguera-adorando.webp`.

```text
Hoja de poses de UNA MISMA oveja (model sheet de animación) para un videojuego 2D. Formato apaisado 1536x1024. La oveja del pastor de la hoguera de la lámina: lana color crema tostado esponjosa, cara clara, collar ROJO con campanita dorada.
6 figuras en una rejilla de 3 columnas por 2 filas, de cuerpo entero, muy separadas entre sí (amplio margen vacío, ninguna toca a otra ni al borde), todas a la MISMA escala, vistas de perfil tres cuartos, todas mirando hacia la IZQUIERDA, patas apoyadas en la misma línea de suelo dentro de cada fila. Exactamente la misma cara, lana, colores, collar y proporciones en las 6. Cuatro patas bien dibujadas y claramente separadas.
Fila de arriba, ciclo de andar hacia la IZQUIERDA: (1) paso con las patas delanteras y traseras muy abiertas, en zancada; (2) paso intermedio con las patas cruzándose juntas y una pata delantera levantada y doblada; (3) igual que la zancada pero con las patas alternas.
Fila de abajo: (4) quieta de pie, cabeza alta mirando hacia la IZQUIERDA; (5) celebrando: dando un saltito alegre con las patas delanteras en el aire, orejas al vuelo, sonriente; (6) adorando: con las patas delanteras arrodilladas y la cabeza inclinada con dulzura, ojos cerrados.
FONDO: color verde croma puro #00FF00 totalmente liso y uniforme, sin degradado, sin suelo dibujado y SIN sombras proyectadas. No uses ese color en la oveja.
La imagen adjunta lamina-estilo es SOLO referencia de estilo, técnica, paleta y diseño de personajes: no copies su composición ni su fondo. Cuento ilustrado premium pintado al gouache y óleo, textura rica de pincel, volumen, luz cálida. Sin texto, letras ni números. Sin marcos, sin rótulos, sin líneas de separación.
```

## emblema-hoguera

Original: `assets/originales/emblema-hoguera.png`. En `assets/web/`: `emblema-hoguera.webp`.

```text
Emblema de equipo para un videojuego, uno solo, centrado, formato cuadrado: medallón redondo con aro grueso de cobre y bronce labrado, interior rojo teja y carmesí, con una gran hoguera de leños con llamas naranjas y doradas y un cayado de pastor cruzado por detrás. Forma simple y rotunda, legible muy pequeña. Sin cintas ni adornos que sobresalgan mucho.
FONDO exterior: verde croma puro #00FF00 liso y uniforme, sin sombras ni resplandor fuera del medallón. Margen alrededor.
La imagen adjunta lamina-estilo es SOLO referencia de estilo, técnica y paleta, no de composición. Cuento ilustrado premium pintado al gouache y óleo, textura rica de pincel, volumen, luz cálida. Sin texto, letras ni números. Sin marcos añadidos.
```

## ronda-1

Original: `assets/originales/ronda-1.png`. En `assets/web/`: `ronda-1.webp`.

```text
La imagen adjunta (la primera) es SOLO referencia de estilo, técnica, paleta y personajes, NO de composición. Estilo: cuento ilustrado premium pintado al gouache y óleo, textura rica de pincel, volumen, luz cálida de hoguera y estrella contra noche azul profunda. Belén tradicional católico, con respeto. Sin texto, letras ni números, sin marco, sin borde, sin muestras de paleta.
Viñeta apaisada 4:3 para el juego, ronda 'describir': un joven pastor de pie hablando con entusiasmo, gesticulando con las manos abiertas, y delante dos oyentes (una pastora y un niño) sentados en piedras, atentos y sonrientes. Figuras completas, grandes, compactas. Sin bocadillos. Manos de cinco dedos.
Fondo: verde croma puro #00FF00 liso, plano y uniforme, sin degradado, sin textura, sin suelo, sin sombra proyectada, sin halo ni resplandor alrededor. El dibujo no contiene verde. Sujeto completo, centrado, sin cortar, con margen.
```

## ronda-2

Original: `assets/originales/ronda-2.png`. En `assets/web/`: `ronda-2.webp`.

```text
La imagen adjunta (la primera) es SOLO referencia de estilo, técnica, paleta y personajes, NO de composición. Estilo: cuento ilustrado premium pintado al gouache y óleo, textura rica de pincel, volumen, luz cálida de hoguera y estrella contra noche azul profunda. Belén tradicional católico, con respeto. Sin texto, letras ni números, sin marco, sin borde, sin muestras de paleta.
Viñeta apaisada 4:3 para el juego, ronda 'una sola palabra': un anciano pastor de barba blanca, de medio cuerpo para arriba y grande, levantando UN solo dedo índice (los otros cuatro dedos recogidos, mano correcta), mirada pícara, boca abierta diciendo algo; junto a él una niña pastora que piensa con la mano en la barbilla. Sin bocadillos, sin símbolos.
Fondo: verde croma puro #00FF00 liso, plano y uniforme, sin degradado, sin textura, sin suelo, sin sombra proyectada, sin halo ni resplandor alrededor. El dibujo no contiene verde. Sujeto completo, centrado, sin cortar, con margen.
```

## ronda-3

Original: `assets/originales/ronda-3.png`. En `assets/web/`: `ronda-3.webp`.

```text
La imagen adjunta (la primera) es SOLO referencia de estilo, técnica, paleta y personajes, NO de composición. Estilo: cuento ilustrado premium pintado al gouache y óleo, textura rica de pincel, volumen, luz cálida de hoguera y estrella contra noche azul profunda. Belén tradicional católico, con respeto. Sin texto, letras ni números, sin marco, sin borde, sin muestras de paleta.
Viñeta apaisada 4:3 para el juego, ronda 'mímica': una joven pastora haciendo mímica con los labios cerrados, imitando un pájaro que vuela con los dos brazos extendidos, de puntillas; a su lado un pastor y un niño sentados intentando adivinar, divertidos. Figuras completas, compactas. Manos de cinco dedos. Sin bocadillos.
Fondo: verde croma puro #00FF00 liso, plano y uniforme, sin degradado, sin textura, sin suelo, sin sombra proyectada, sin halo ni resplandor alrededor. El dibujo no contiene verde. Sujeto completo, centrado, sin cortar, con margen.
```

## iconos-hoja

Original: `assets/originales/iconos-hoja.png`. En `assets/web/`: `icono-acertar.webp`, `icono-pasar.webp`, `icono-deshacer.webp`, `icono-tiempo.webp`.

```text
Hoja de 4 iconos de botón para un videojuego, formato cuadrado, rejilla 2 por 2, muy separados, todos del mismo tamaño y con el mismo estilo: medallón redondo con aro dorado y un símbolo grande, grueso y muy claro en el centro, legible para una persona mayor.
Arriba izquierda: acertar, medallón verde con una marca de visto (tick) marfil muy gruesa.
Arriba derecha: pasar, medallón naranja ámbar con dos puntas de flecha gruesas marfil apuntando a la derecha.
Abajo izquierda: deshacer, medallón azul con una flecha curva gruesa marfil que gira hacia la izquierda (sentido antihorario).
Abajo derecha: tiempo, medallón azul noche con un reloj de arena dorado de madera y cristal.
FONDO: magenta puro #FF00FF liso y uniforme, sin sombras ni resplandores.
La imagen adjunta lamina-estilo es SOLO referencia de estilo, técnica y paleta, no de composición. Cuento ilustrado premium pintado al gouache y óleo, textura rica de pincel, volumen, luz cálida. Sin texto, letras ni números. Sin marcos añadidos.
```

## panel-pergamino

Original: `assets/originales/panel-pergamino.png`. En `assets/web/`: `panel-pergamino.webp`.

```text
Es un panel de interfaz de videojuego para escalar en 9 partes (border-image): vista totalmente frontal y plana, sin perspectiva, perfectamente simétrico. El marco es estrecho: su grosor es exactamente la octava parte del ancho de la imagen. Las cuatro esquinas llevan un adorno pequeño y compacto que no pasa de ese grosor. Los cuatro lados entre esquinas son molduras rectas, continuas e idénticas en toda su longitud, sin ningún adorno central, sin medallones, sin colgantes, sin nada que sobresalga. El interior es un gran campo liso y uniforme, sin dibujos, sin viñeteado ni manchas, para escribir texto encima.
Formato cuadrado. Marco de madera fina con filete dorado y pequeñas cantoneras doradas; interior de pergamino marfil muy claro y uniforme (#F8EED8).
Fondo exterior: magenta puro #FF00FF liso; el panel ocupa casi toda la imagen con un pequeño margen magenta, esquinas ligeramente redondeadas.
La imagen adjunta lamina-estilo es SOLO referencia de estilo, técnica y paleta, no de composición. Pintado al gouache y óleo, textura de pincel, luz cálida. Sin texto, letras ni números. Sin personajes.
```

## panel-madera

Original: `assets/originales/panel-madera.png`. En `assets/web/`: `panel-madera.webp`.

```text
Es un panel de interfaz de videojuego para escalar en 9 partes (border-image): vista totalmente frontal y plana, sin perspectiva, perfectamente simétrico. El marco es estrecho: su grosor es exactamente la octava parte del ancho de la imagen. Las cuatro esquinas llevan un adorno pequeño y compacto que no pasa de ese grosor. Los cuatro lados entre esquinas son molduras rectas, continuas e idénticas en toda su longitud, sin ningún adorno central, sin medallones, sin colgantes, sin nada que sobresalga. El interior es un gran campo liso y uniforme, sin dibujos, sin viñeteado ni manchas, para escribir texto encima.
Formato cuadrado. Marco de oro viejo labrado con cantoneras; interior de madera de nogal muy oscura y uniforme, veta apenas visible, para texto marfil encima.
Fondo exterior: magenta puro #FF00FF liso; el panel ocupa casi toda la imagen con un pequeño margen magenta, esquinas ligeramente redondeadas.
La imagen adjunta lamina-estilo es SOLO referencia de estilo, técnica y paleta, no de composición. Pintado al gouache y óleo, textura de pincel, luz cálida. Sin texto, letras ni números. Sin personajes.
```

## placa-marcador

Original: `assets/originales/placa-marcador.png`. En `assets/web/`: `placa-marcador.webp`.

```text
Es un panel de interfaz de videojuego para escalar en 9 partes (border-image): vista totalmente frontal y plana, sin perspectiva, perfectamente simétrico. El marco es estrecho: su grosor es exactamente la octava parte del ancho de la imagen. Las cuatro esquinas llevan un adorno pequeño y compacto que no pasa de ese grosor. Los cuatro lados entre esquinas son molduras rectas, continuas e idénticas en toda su longitud, sin ningún adorno central, sin medallones, sin colgantes, sin nada que sobresalga. El interior es un gran campo liso y uniforme, sin dibujos, sin viñeteado ni manchas, para escribir texto encima.
Formato apaisado 2:1 (el doble de ancho que de alto). Placa de marcador: marco doble de oro brillante con pequeñas estrellas en las cuatro esquinas; interior azul noche profundo (#0A1438) muy uniforme, para números marfil encima. El grosor del marco es la octava parte del ALTO.
Fondo exterior: magenta puro #FF00FF liso; la placa ocupa casi toda la imagen con un pequeño margen magenta.
La imagen adjunta lamina-estilo es SOLO referencia de estilo, técnica y paleta, no de composición. Pintado al gouache y óleo, textura de pincel, luz cálida. Sin texto, letras ni números. Sin personajes.
```

## textura-papel

Original: `assets/originales/textura-papel.png`. En `assets/web/`: `textura-papel.webp`.

```text
Textura plana de papel artístico prensado en frío, color marfil cálido muy claro, grano fino y suave, iluminación totalmente uniforme de borde a borde, vista cenital, sin manchas grandes, sin bordes, sin pliegues, sin objetos. Formato cuadrado. Sin texto ni marcas.
```
