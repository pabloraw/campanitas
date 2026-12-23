# Personajes e interfaz

Todo sale de Codex (herramientas/arte/generar.sh). Recorte, troceo y 9 partes: `python3 herramientas/arte/recortar_personajes.py [grupo...]`. Los ejes de cada figura están anotados a mano en el script: si se regenera una hoja, hay que revisarlos.
Referencia común: `assets/originales/lamina-estilo.png` (salvo textura-papel). El prompt de cada entrada es `assets/prompts/<original>.txt`; el original, `assets/originales/<original>.png`.

| Archivo (assets/web/*.webp) | Original y prompt | Referencias extra | Intentos | Observaciones |
|---|---|---|---|---|
| pastor-estrella-{quieto,andando1,andando2,andando3,celebrando,adorando} | pastor-estrella-hoja | hoja del intento 1 | 2 | En el intento 1 el cayado cambiaba de mano en andando3. El prompt incluye el añadido del intento 2. |
| pastor-hoguera-{las mismas 6} | pastor-hoguera-hoja | ninguna | 1 | andando1 y andando3 tienen casi las mismas piernas. |
| oveja-estrella-{quieta,andando1,andando2,celebrando,adorando} | oveja-estrella-hoja | ninguna | 1 | La tercera pose de la hoja no se usa. Celebrando salta (queda sobre el suelo). |
| oveja-hoguera-{las mismas 5} | oveja-hoguera-hoja | ninguna | 1 | Igual que la de la estrella. |
| campanita | campanita | campanita-prueba.png | 1 | Sin acebo, con estrella en relieve. |
| emblema-estrella | emblema-estrella | ninguna | 1 | |
| emblema-hoguera | emblema-hoguera | ninguna | 1 | |
| icono-{acertar,pasar,deshacer,tiempo} | iconos-hoja | ninguna | 1 | Medallones con aro dorado. |
| panel-pergamino | panel-pergamino | ninguna | 1 | Recompuesto en 9 partes (margen de hoja 170 px a corte 128). |
| panel-madera | panel-madera | ninguna | 1 | Ídem (174 a 128). Marco dorado, centro nogal oscuro. |
| placa-marcador | placa-marcador | ninguna | 1 | Ídem (100 a 96). Centro azul noche. |
| textura-papel | textura-papel | sin lámina | 1 | Luz igualada y bordes fundidos por código para que se repita. |

Ciclo de andar: pastores, andando1, 2, 3, 2 (unos 180 ms por fotograma); ovejas, andando1 y 2. Fotogramas alineados por cabeza o campanita y suelo común (comprobado en hoja de contacto y superposición, no en la tele real).
