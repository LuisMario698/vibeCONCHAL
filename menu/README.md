# Carta digital de Conchal Sea Food & Drinks

Carta digital de **Conchal Sea Food & Drinks**, marisquería y bar familiar en Puerto Peñasco (Rocky Point), Sonora.
Se abre desde el QR de la mesa o desde Google, Instagram y Facebook.

Diseño **«Fachada»**: arriba, la banda de madera café con las letras blancas y la ostra azul, como la fachada del
local; abajo, todo blanco y la comida en grande, con fotos reales. El azul (Azul Ostra) solo marca lo que se toca,
el amarillo sol solo la promo del día y el rojo solo los avisos (crudo, picante). Letra Fraunces para los nombres
de los platillos y DM Sans para lo demás.

Qué tiene:

- **Portada** con el platillo de la casa, la **píldora de sol** con la promo de hoy (o la próxima) y botones de
  **categoría** con mini foto; una ola azul marca la sección que se está viendo.
- Cada platillo con foto, una línea de qué es, precio y **+ Agregar**, que se vuelve **− n +** al tocarlo. Los que
  aún no tienen foto van juntos en un bloque claro («Más del mar»).
- Tocar la foto o el nombre abre la **ficha del platillo**: foto grande, precio, avisos, «− n +» y
  «Agregar · $precio». Se cierra con la ✕, deslizándola hacia abajo, con Atrás o con Escape.
- La barra café **Mi pedido · n · $total** aparece al agregar el primer platillo. **Mi pedido** va en dos pasos:
  «Tu pedido» (cada platillo con su foto, − n +, nota para la cocina) y «¿Cómo lo quieres?» (**comer aquí, para
  llevar o a domicilio**), y se manda **por WhatsApp** ya escrito. En el local también se puede **enseñar al
  mesero** (pantalla completa, letra grande, siempre en español, con la mesa). Ver [Pedidos por
  WhatsApp](#pedidos-por-whatsapp). Ahí el mesero **palomea** cada platillo al anotarlo (si luego cambia la cantidad o
  la nota, ese renglón se desmarca solo), el cliente puede **girar** la pantalla 180° para que el mesero la lea de
  frente, y la **pantalla se queda encendida** mientras está abierta (si el teléfono lo permite).
- La **burbuja de WhatsApp** abajo a la derecha: con el pedido vacío abre el chat de Conchal; con platillos, el paso
  de enviar.
- Lupa para buscar, **ES | EN** al instante, horario de hoy (abierto o cerrado, con la hora de Hermosillo) y el
  bloque **Te esperamos en Conchal** (horario, dirección con «Cómo llegar», teléfono que se toca para llamar, redes,
  «Guarda la carta en tu teléfono»).
- Mientras no haya precios reales, se ven **precios de ejemplo** con la cinta «Demo · precios de ejemplo».

Es un sitio 100 % estático (Astro): todo el HTML se genera en el build, los dos idiomas van en la misma página y
el pedido se guarda en el teléfono de cada cliente. No hay servidor ni base de datos.

Es también una **app web instalable (PWA)**: después de la primera visita abre sin señal, se puede instalar en
Android con un botón y en iPhone con Compartir → «Agregar a inicio». Ver [App instalable y sin
conexión](#app-instalable-y-sin-conexión).

## Requisitos

- Node.js 22.23.4 o más nuevo (probado con Node 26).

## Cómo correrlo

```bash
npm install        # instala dependencias (una sola vez)
npm run dev        # servidor de desarrollo en http://localhost:4321
npm run build      # genera el sitio en dist/ (con las versiones de cada foto)
npm run preview    # sirve dist/ para revisarlo como quedará publicado
npm test           # pruebas de la lógica (horario, promo, pedido y WhatsApp, total, mesa, búsqueda, esquema)
npm run check      # revisión de tipos (astro check)
npm run size       # presupuesto de peso de dist/ (primera carga ≤ 150 KB sin fotos; JS ≤ 25 KB y el del pedido ≤ 12 KB)
npm run e2e        # pruebas en Chromium sobre dist/: app instalable y sin señal, y la carta en teléfonos
npm run worker     # arma un Worker con dist/ adentro (ver «Publicar en Cloudflare»)
npm run iconos     # dibuja los íconos de public/ y el favicon desde el logo vectorial (marca/logo.svg)
npm run fuentes    # vuelve a recortar las fuentes de src/fuentes/
```

`npm run e2e` necesita el Chromium de Playwright; en una máquina nueva, una sola vez:

```bash
npx playwright install chromium
```

## Dónde se cambia cada cosa

Todo lo que el negocio puede querer cambiar vive en tres archivos JSON y una carpeta de fotos:

- `src/data/menu.json`: portada, secciones, platillos, fotos (texto alternativo), etiquetas, promos y todos los
  textos en español e inglés.
- `src/data/demo.json`: precios de ejemplo (ver [Precios](#precios)).
- `src/data/negocio.json`: horario, teléfono, dirección, redes, WhatsApp, formas de pago y WiFi.
- `src/fotos/`: las fotos de los platillos (ver [Fotos](#fotos)).

Los JSON se revisan en cada build. Si algo está mal escrito, el build se detiene y dice el archivo, el campo y
qué hay que corregir, por ejemplo:

```
Hay un error en src/data/menu.json:
✖ El precio va como número sin signo de pesos (por ejemplo 145), o null si aún no se sabe
  → at platillos[0].precio
```

Después de cualquier cambio: `npm run build` y volver a publicar.

### Platillos y secciones

En `src/data/menu.json`:

```json
{ "id": "coctel", "seccion": "mar", "foto": "coctel.jpg", "etiquetas": [], "precio": null,
  "nombre": { "es": "Coctel de camarón", "en": "Shrimp cocktail" },
  "descripcion": { "es": "Camarón en su caldo rojo de coctel.", "en": "Shrimp in a red Mexican-style cocktail broth." } }
```

- `foto`: el nombre del archivo en `src/fotos/`, o `null` (entonces va en el bloque «Más del mar» y su ficha abre
  con un bloque café y el nombre grande). `"destacado": true` pone la foto de orilla a orilla (el estrella de la
  sección; necesita foto).
- `etiquetas`: `crudo` y `picante` salen en rojo en la lista; `alcohol` solo en la ficha («Con alcohol», 18+);
  `encargo` queda lista por si vuelven las charolas de sushi. Se definen en `"etiquetas"` (`"enLista": false` =
  solo en la ficha).
- Las descripciones dicen solo lo que es cierto del platillo: lo que no esté confirmado se pregunta al dueño.
- `"portada"` dice qué platillo va en grande arriba y su etiqueta («El favorito de siempre»).
- Cada sección lleva su mini foto (`foto`), cómo se cuentan sus platillos (`"unidad": "platillo"` o `"bebida"`),
  el título del bloque sin foto (`mas`) y, si hace falta, una `nota` bajo el título.

### Fotos

Las fotos van en `src/fotos/` (JPG de 1080 px de ancho está bien) y cada una lleva en `menu.json` → `"fotos"` su
texto alternativo en los dos idiomas (lo que lee el lector de pantalla) y, si hace falta, qué parte queda a la
vista al recortarla (`"enfoque": "60% 55%"`). `"fotoVisita"` es la del bloque «Te esperamos en Conchal».

En el build, `src/data/fotos.ts` (astro:assets con sharp) saca de cada foto versiones **AVIF y WebP** de 160 a
1080 px de ancho; cada teléfono baja solo la que le toca (un botón de categoría, una de 160 px; la portada en un
teléfono normal, unos 15 KB). Como las fotos se recortan en su recuadro (una foto panorámica en un recuadro
cuadrado se agranda por el alto), `sizes` se corrige con `src/scripts/logica/cubrir.ts` para no estirar una versión
chica. En la ficha, las fotos panorámicas (como la del taco) se ven más anchas, hasta 2:1, para que no se corten. Mientras llega, se ve una versión diminuta y borrosa (LQIP, unos 200 bytes) que ya
viene en el HTML; los recuadros tienen su medida y nada brinca al cargar. Solo la foto de la portada se pide con
prioridad; las demás, cuando se van a ver.

#### Fotos de ejemplo

Mientras llegan las fotos reales, los platillos que no tenían foto usan **fotos de ejemplo con licencia libre**
(Wikimedia Commons). En `menu.json` → `"fotos"` esas entradas llevan `"ejemplo": true`, `autor`, `licencia`,
`licenciaUrl`, `fuente` (la página de la foto) y, si la licencia lo pide, `titulo` y `tituloUrl`. Con
`"ejemplo": true` la ficha dice «Foto ilustrativa / Illustrative photo» y al pie sale «Créditos de fotos» (las
licencias CC BY y CC BY-SA lo exigen: no se quita mientras haya fotos de ejemplo). El build se detiene si una foto de
ejemplo no trae autor, licencia y fuente.

Para cambiar una por la real: poner el JPG en `src/fotos/` con el mismo nombre (1600 px o más de lado mayor), borrar
de su entrada `ejemplo`, `autor`, `licencia`, `licenciaUrl`, `fuente`, `titulo` y `tituloUrl`, y ajustar el texto
alternativo y, si hace falta, `enfoque`. Cuando no quede ninguna de ejemplo, los créditos desaparecen solos.
Prioridad para pedir al restaurante: **sushi con aguachile y burrito de camarón** (los ejemplos no muestran lo que
distingue al platillo) y **la margarita en alta resolución** (hoy mide 620 px). Cada foto suma unos 120–150 KB al
Worker (límite del plan gratis: 3 MB comprimido): correr `npm run worker` después de agregar fotos.

**Las fotos actuales son del Instagram de Conchal (@conchalseafoodanddrinks) y falta el permiso del dueño para
usarlas en la carta.** Cuando haya sesión de fotos propia, se reemplazan los archivos con el mismo nombre (o se
cambia el nombre en `menu.json`).

### Precios

En `src/data/menu.json`, cada platillo tiene `"precio"`. Hoy todos están en `null`: nadie los ha confirmado.

Mientras tanto, para enseñar la carta, `src/data/demo.json` trae **precios de ejemplo**:

```json
{ "activo": true, "precios": { "gobernador": 95, "coctel": 189 } }
```

Con `"activo": true`, la carta muestra esos precios y abajo la cinta «Demo · precios de ejemplo» (en el pedido y
en la vista del mesero también dice «Precios de ejemplo»). Los precios de ejemplo nunca se publican para Google.

Cuando el dueño dé los precios:

1. Escríbelos en `menu.json` en pesos, sin `$` ni comillas (se aceptan centavos: `89.5`).
2. En `demo.json` pon `"activo": false`. La cinta desaparece.

- Un precio real de `menu.json` siempre gana al de ejemplo.
- Sin precio (y sin demo), el platillo se muestra sin importe y se puede agregar igual.
- El total del pedido solo aparece cuando **todos** los platillos agregados tienen precio; si falta alguno, se
  muestra cuántos lleva y «Tu mesero te confirma el total». En el mensaje de WhatsApp pasa lo mismo.
- El aviso legal (pesos mexicanos, IVA incluido, propina voluntaria, alcohol solo a mayores de 18) ya está al pie.

### Modificadores (tamaño, extras, «sin cebolla»…)

En `src/data/menu.json`, el bloque `"modificadores"` → `"grupos"`; cada platillo dice cuáles usa con
`"modificadores": ["tamano", "extras-coctel", "quitar"]` (hasta 3, en el orden en que se muestran). Cada grupo es:

- `"tipo": "uno"`: se elige una sola opción (tamaño, salsa, cerveza). Con `"def"` lleva esa opción si el cliente
  no cambia nada; **sin** `"def"` es obligatorio y «Agregar» abre la ficha para que elija.
- `"tipo": "varios"`: extras opcionales; `"max"` limita cuántos.
- `"tipo": "quitar"`: «Sin cebolla», «Sin cilantro»; no cambian el precio.

Cada opción tiene `id`, `nombre` (`es`/`en`) y, si cambia el precio, `"precio"`: lo que **suma** al platillo
(`30` = +$30; `-50` = media orden, $50 menos). Lo elegido se ve en la ficha, en Mi pedido (con «Cambiar»), en el
mensaje de WhatsApp y en la vista del mesero; el mismo platillo con otras opciones va en otro renglón.

Las opciones actuales son **de ejemplo** (`"ejemplo": true` muestra «Opciones de ejemplo» en la ficha): siguen el
menú real de 2020 donde coincide. Ese menú completo, con precios, está en [`docs/menu-2020.md`](docs/menu-2020.md).
Cuando el dueño confirme las suyas, cámbialas y pon `"ejemplo": false`.

### Promos

En `src/data/menu.json`, la lista `"promos"`. Cada promo dice qué día aplica (`"dia"`: `domingo`, `lunes`, `martes`,
`miercoles`, `jueves`, `viernes` o `sabado`, sin acentos), a qué platillo (`"platillo"`, el `id`) y sus textos en
los dos idiomas: `titulo` («Margaritas 2×1»), `frase` («¿Ya tienes con quién brindar?»), `etiqueta` junto al
platillo («2×1 hoy»), `pedido` (aviso en Mi pedido), `aviso` (en la ficha) y `mesero` (en español, para la vista
del mesero).

- La píldora de sol muestra la promo de hoy; los días sin promo, la próxima («Próxima promo · jueves»).
- La promo se calcula con la hora de Hermosillo, no con la del teléfono.
- Solo puede haber una promo por día.
- Para quitar una promo, borra su bloque. Para agregar otra, copia uno y cambia día, platillo y textos.
- Para probar otro día sin esperar: agrega `?dia=jueves` (o `lunes`, `martes`…) a la dirección. No hay ningún
  control visible para esto.

### Horario

En `src/data/negocio.json`, `"horario"`, un renglón por día con hora de abrir y de cerrar en formato de 24 horas:

```json
"viernes": { "abre": "12:00", "cierra": "23:00" },
"lunes": null
```

`null` significa cerrado ese día. Si cierra después de medianoche, escribe la hora tal cual (`"cierra": "02:00"`).
Arriba, en la banda café, dice si está abierto ahora y hasta qué hora, o cuándo abre, calculado en
`America/Hermosillo`. El bloque «Te esperamos en Conchal» y los datos para Google se arman solos con este horario.

### Número de WhatsApp

En `src/data/negocio.json`, `"whatsapp"`: el número al que llegan los pedidos (10 dígitos; se le pone el 52 de
México solo). Hoy está en `null`: el pedido se manda igual, pero WhatsApp abre con el mensaje escrito y **el
cliente elige el chat** (`https://wa.me/?text=…`). Cuando el negocio tenga número y alguien que conteste:

```json
"whatsapp": "638 123 4567"
```

y el pedido y la burbuja abren directo el chat de Conchal (`https://wa.me/52…`). Lo demás está en [Pedidos por
WhatsApp](#pedidos-por-whatsapp).

### Formas de pago y WiFi

También en `src/data/negocio.json`. Mientras estén en `null` no se muestran. Cuando se sepan:

```json
"pagos": { "es": "Efectivo y tarjeta", "en": "Cash and card" },
"wifi": { "red": "Conchal", "clave": "la-contraseña" }
```

### Buscador

La lupa, al principio de la barra de categorías, abre el campo de búsqueda en su lugar. Busca sin acentos ni
mayúsculas en el nombre, la descripción y las etiquetas de cada platillo, en los dos idiomas; los plurales
encuentran el singular («tacos» → taco, «camarones» → camarón). Las palabras de menos de 5 letras cuentan solo desde
el inicio de una palabra («raw» no encuentra «strawberry»); las largas también dentro de otra («chile» encuentra
«aguachile»). Atrás (Android) cierra el buscador. Para que una palabra general encuentre toda una
sección, en `menu.json` la sección lleva `"claves"`, por ejemplo:

```json
"claves": { "es": "bebidas tomar", "en": "drinks beverages" }
```

### Logo e íconos

`marca/logo-blanco.png` (450 px, blanco sobre transparente) es el original que dio el cliente; **`marca/logo.svg`
es el logo en vectores y la fuente de todo**: CONCHAL en Lexend 500, «SEA FOOD & DRINKS» en Jost 400 (con un trazo
de 0.5), las dos SIL OFL convertidas a curvas y puestas sobre las letras del original, y la ostra vectorizada con su
grabado rehecho en líneas. Cada pieza es un `<path id>` con `data-caja="x y ancho alto"` en el viewBox de 364 × 270:
`c1 o n c2 h a l` en `<g id="conchal">`, `ostra` en `<g id="ostra-capa">` y `f1`…`f14` en `<g id="frase">`.
`src/marca/piezas.ts` lo lee y valida (7 + 1 + 14 piezas; si cambia de forma, el build falla) y `src/marca/logo.ts`
lo mete con `?raw`. La banda (`Logo.astro`), la intro y la vista del mesero lo llevan en línea: no hay archivo que
bajar, se ve nítido en cualquier pantalla y la intro no espera ninguna descarga.

`npm run iconos` dibuja `public/iconos/*` y `public/favicon.png` directo del vector, cada uno a su tamaño exacto: la
ostra en Azul Ostra sobre el disco blanco, como el letrero de la fachada. Si el dueño consigue el logo original en
vector (AI/PDF/SVG de quien lo diseñó), conviene reemplazar `marca/logo.svg` respetando esas ids, grupos y cajas.

## Pedidos por WhatsApp

Todo el pedido se arma en la carta y se manda por WhatsApp: no hay servidor, ni cuentas, ni pagos en línea.

**El flujo.** La barra «Mi pedido» abre el **paso 1, «Tu pedido»**: cada platillo con su foto (la misma de la carta,
en chico; sin foto, un cuadro de madera con la ostra), precio c/u, subtotal, − n +, nota para la cocina, la promo 2×1
y el aviso «por encargo»; abajo el total y **Continuar**. El **paso 2, «¿Cómo lo quieres?»**, tiene tres tarjetas
(radios de verdad) y solo los datos del tipo elegido:

| Tipo | Pide | Notas |
| --- | --- | --- |
| **Comer aquí** | mesa (opcional; ya puesta si vino del QR) y nombre (opcional) | también «o enséñaselo al mesero» |
| **Para llevar** | nombre; «lo antes posible» o una hora de hoy | horas cada 15 min, de ahora + el tiempo de cocina (o 30 min después de abrir) a 30 min antes de cerrar |
| **A domicilio** | nombre, calle y número, colonia, referencias (opcional), forma de pago | «Usar mi ubicación» agrega un enlace de mapa; con efectivo, «¿con cuánto pagas?» (opcional) |

El teléfono no se pide: WhatsApp ya lo trae. **Enviar pedido por WhatsApp** es un enlace de verdad (en el iPhone abre
la app); antes se revisan los datos: lo que falta se marca en su campo (con su mensaje, `aria-invalid` y en voz alta),
se dice en el renglón de abajo («Faltan 2 datos: tu nombre y la colonia.»; si el dato sí está pero mal escrito, como
la mesa «7a» o un efectivo que no alcanza: «Revisa la mesa.») y el foco va al primero. Al enviar, la hoja pasa a
**«Abrimos WhatsApp con tu pedido»**, con el folio, «Intentar de nuevo», «Copiar el pedido» y «Así va tu mensaje»
(los tres llevan exactamente lo que se mandó). Si no hay portapapeles (dentro de Instagram o Facebook), «Copiar» deja
el texto completo a la vista y seleccionado, también en el paso 2. El pedido **no** se vacía solo. ‹ y el Atrás del
teléfono regresan un paso (un doble toque en «Continuar» cuenta como uno); Escape y la ✕ cierran.

**Tipo por defecto**: con `?mesa=` (el QR de la mesa), «Comer aquí» con esa mesa; si no, el último que usó en ese
teléfono; si no, ninguno (hay que elegir).

**El mensaje** va siempre en español (lo lee el restaurante), con negritas de WhatsApp y corto para la cocina:

```
*Pedido Conchal · #K7Q2*
🥡 *Para llevar*
Nombre: Ana Peña
Hora: lo antes posible (~20–30 min)

2 × Tostada de atún — $240
   ↳ sin cebolla, porfa
1 × Aguachile de camarón — $240

*Total: $480*
¿Me confirman a qué hora paso? Gracias.
```

A domicilio lleva dirección, referencias, el enlace del mapa (si lo dio) y la forma de pago, y el total dice «+ envío»
si el costo no es fijo. Si falta algún precio dice «Total: por confirmar». Lo que escribe el cliente se limpia (sin
saltos de línea ni signos que rompan el formato). Si el enlace pasara de 4000 caracteres, en el enlace se recortan
las notas y las referencias; «Copiar el pedido» siempre lleva el texto completo.

**Folio**: 4 letras y números sin los que se confunden (sin 0/O, 1/I/L…), para que la cocina y el cliente hablen del
mismo pedido. Se queda al reintentar o al cerrar y abrir la hoja; cambia al vaciar el pedido. Si se vuelve a mandar
con cambios, el encabezado dice «actualizado».

A domicilio, si el cliente escribe «Col. Centro» el mensaje dice «col. Centro» (no «col. Col. Centro»). Con costo de
envío fijo y un precio por confirmar, sale «Envío: $40» y «Total: por confirmar». Un emoji nunca se corta a la mitad
(ni en las notas ni en los datos guardados): medio emoji rompería el enlace.

**Fuera de horario** (con el horario de `negocio.json`, en la hora de Hermosillo): el paso 2 avisa «Ahora está
cerrado · abre hoy a las 12:00», «lo antes posible» pasa a «cuando abran» y el mensaje lo dice; enviar no se bloquea.
Si el cliente ya eligió una hora («hoy a las 12:30»), el mensaje solo dice «Lo mando con el local cerrado (abren a las
12:00)», para que la cocina no lea dos horas. **Cerca del cierre** (abierto, pero lo que se pide ahora quedaría listo
a la hora de cerrar o después, con el primer número de `llevar.tiempo`), para llevar y a domicilio avisan «Cierra a
las 22:00 · confírmalo por WhatsApp» y el mensaje termina con «Lo mando cerca del cierre (22:00): ¿todavía
alcanzo?». En inglés las horas van «12 pm» con un espacio que no se corta.

**La burbuja**: círculo verde de WhatsApp abajo a la derecha. Con el pedido vacío abre el chat con «Hola Conchal 👋
Tengo una pregunta:»; con platillos lleva cuántos y abre el paso 2 (o «listo», si ya se mandó y no cambió nada,
aunque el teléfono haya recargado la página al volver de WhatsApp). Va en el **mismo renglón que la barra «Mi pedido»**:
la barra a la izquierda y la burbuja a su derecha, centrada en su alto (`--bar-h`, `--wa-d` y `--wa-aire` en
global.css). Está siempre en el mismo lugar, con barra o sin ella: no se mueve ni se desvanece al recorrer la carta
(flota encima, como la barra, y la carta deja espacio abajo para que el último platillo quede libre). Se esconde con
una hoja abierta, durante la intro y con el teclado del buscador.

### Enseñar al mesero

Desde el paso 2 (comer aquí: «o enséñaselo al mesero»), o desde «Mi pedido» si no hay paso 2 o no hay señal, se abre
una **pantalla completa para enseñársela al mesero** (`Mesero.astro`, `renderMesero()` en `app.ts`, estilos en
`capas.css`). Lo del mesero va **siempre en español** (`lang="es"`), con letra grande; lo que es para el cliente
(«Girar», la nota de arriba y «¿Nadie viene?») va en el idioma de la página.

- **Cabecera de madera** (la fachada), con orilla de troquel sobre el papel: la **mesa** en un cuadro azul claro con
  el número en grande (sin mesa, el folio; sin folio, la ostra), el **nombre** del cliente (o «Comer aquí» / «Mi
  pedido») y abajo el tipo y el folio («Comer aquí · Folio 4K7P», o «Sin mesa»). El lector de pantalla oye «Mesa 7.
  Nombre: Ana».
- **«Anotados 2 de 3»** con su barra azul claro; al completar, «Todo anotado». Cada **renglón es un botón**: el
  mesero lo toca al anotarlo y se **palomea** (fondo azul claro tenue, disco ostra con palomita, la foto se apaga y la
  cantidad apenas; la nota nunca se apaga). Si después cambia la cantidad o la nota de ese platillo, se desmarca solo.
  La pista «Toca cada platillo al anotarlo» cambia a «Toca otra vez para desmarcarlo» (el lector oye solo una).
- Cada renglón: la **cantidad** en una píldora (1× en azul claro con tinta; 2× o más en ostra con blanco), la foto, el
  nombre en Fraunces, las etiquetas y el precio c/u, y la **nota** para la cocina en un recuadro.
- La **promo** del día si aplica, y el **total** abajo (o «n artículos» si hay precios por confirmar) con **Volver**.
- Si el pedido **ya se mandó por WhatsApp**, un aviso con el folio («No lo captures dos veces»); si luego cambió,
  «luego cambió» en rojo. Si no se ha mandado, al final: «¿Nadie viene? **Mejor mandarlo por WhatsApp**», que cierra
  y deja el foco en «Enviar».
- **Girar**: el cliente voltea la pantalla 180° para que el mesero la lea de frente desde el otro lado de la mesa.
  Gira la tarjeta entera, encogiéndose a cada ángulo lo justo para caber en la pantalla (`logica/giro.ts`, probado en
  `tests/giro.test.ts`); un segundo toque a medio giro la regresa desde donde va. Con «reducir movimiento» o en modo
  ligero cambia sin animación. Al cerrar, vuelve derecha.
- La **pantalla se queda encendida** mientras está abierta (Wake Lock, si el teléfono lo permite; si no, nada).
- Entra con el papel saliendo de abajo del troquel y el cuadro de la mesa con un saltito; solo transform y opacity.
  En horizontal la cabecera y el pie se compactan y la pista se va, para que quepan dos renglones completos.

### Configuración: `"pedidos"` en `negocio.json`

```json
"pedidos": {
  "tipos": ["aqui", "llevar", "domicilio"],
  "llevar": { "tiempo": [20, 30] },
  "domicilio": { "costo": null, "minimo": null, "zona": null },
  "pagos": ["efectivo", "tarjeta", "transferencia"]
}
```

- `tipos`: los que se ofrecen, en ese orden (`"aqui"`, `"llevar"`, `"domicilio"`). Uno que no esté no aparece; con
  uno solo, no hay que elegir.
- `llevar.tiempo`: minutos que tarda la cocina, `[desde, hasta]` («Listo en ~20–30 min»). El primero también es
  desde cuándo se ofrecen horas.
- `domicilio.costo`: costo fijo del envío en pesos (`40`), o `null` si se confirma por WhatsApp.
- `domicilio.minimo`: pedido mínimo para domicilio (`250`), o `null`. Si el pedido no llega, se avisa (no se bloquea).
- `domicilio.zona`: a dónde llegan, en pocas palabras (`"Puerto Peñasco"`), o `null`. Si los tres son `null`, se
  dice «El costo de envío se confirma por WhatsApp».
- `pagos`: las formas de pago a domicilio (`"efectivo"`, `"tarjeta"` = terminal a la puerta, `"transferencia"`).

Si falta el bloque, va el de arriba. El build revisa cada campo (`src/data/esquema.ts`) y dice qué está mal.

### Número de prueba (`?wa=`, solo en la demo)

Mientras la carta tenga precios de ejemplo (la demo), `?wa=` con 10 dígitos manda los pedidos a ese número durante
esa pestaña (sessionStorage `conchal-wa-prueba-v1`), para probar mandándose pedidos al propio teléfono:

```
https://TU-DOMINIO/?wa=6381234567
```

Fuera de la demo se ignora. En los dos casos se quita de la dirección al abrir, como `?mesa=`.

### Privacidad

Todo se queda en el teléfono del cliente y solo sale cuando él toca **Enviar pedido por WhatsApp** (y lo manda él
desde WhatsApp). La carta no manda nada a ningún servidor. Para su próximo pedido se recuerdan (localStorage
`conchal-cliente-v1`, limpio y con largo máximo, contado en caracteres completos) el tipo, el nombre, la dirección,
las referencias y la forma de pago; **nunca** la ubicación, «con cuánto pagas», la hora ni la mesa (la mesa tiene su
propia clave, 3 horas). «Olvidar mis datos» los borra y no se vuelve a guardar nada hasta el siguiente envío. Con el
pedido (`conchal-comanda-v1`) van su folio y una huella corta de lo que se mandó (para el «actualizado»).
«Usar mi ubicación» se rinde a los 15 s si el teléfono nunca contesta (algunos navegadores dentro de apps).

### Peso y sin conexión

El paso 2 (`src/scripts/pedido-ui.ts`) es un archivo aparte que se baja con `import()` al tocar «Continuar» o la
burbuja, o en un momento libre después del primer «Agregar»: la primera carga no paga por él (`npm run size` lo
reporta como «JS bajo demanda», tope 12 KB). El service worker guarda todos los `.js` del sitio, así que sin señal
también funciona (una prueba revisa que cada `.js` de `dist/_astro` esté en su lista).

**Al publicar una versión nueva** el nombre de ese archivo cambia y el viejo deja de existir en el servidor. Una
página vieja que sigue abierta (o que abrió desde la copia con señal lenta mientras se instalaba la nueva) todavía
lo pide: por eso el service worker nuevo se queda con el JS de la versión anterior (una sola hacia atrás). Si aun así
no llega y hay señal, la carta se recarga una vez (el pedido está guardado) y la hoja vuelve a abrir en el paso de
enviar; sin señal, el paso 1 lo dice y ofrece «Enseñar al mesero». `npm run e2e` prueba este caso.

## QR por mesa

Cada mesa lleva un QR con su número en la dirección:

```
https://TU-DOMINIO/?mesa=12
```

El número se recuerda 3 horas en ese teléfono y aparece en **Mi pedido** (y el paso 2 empieza en «Comer aquí» con
esa mesa) y en la pantalla para el mesero. Al
abrir, `?mesa=` se quita de la dirección para que una recarga horas después no reviva una mesa vieja. Sin
`?mesa=` todo funciona igual, solo no se muestra mesa (por ejemplo, quien llega desde Google o Instagram).

Para generar los QR se puede usar cualquier generador. Con la herramienta de línea de comandos `qrencode`
(en macOS: `brew install qrencode`), por ejemplo para 20 mesas:

```bash
for n in $(seq 1 20); do
  qrencode -s 12 -m 2 -o "mesa-$n.png" "https://TU-DOMINIO/?mesa=$n"
done
```

Imprime el número de mesa junto al QR para que el mesero también lo vea.

## App instalable y sin conexión

- **Sin señal.** El build escribe `dist/sw.js` (service worker) a partir de `src/sw/plantilla.js`, con la lista
  de lo que el teléfono guarda en la primera visita: la carta, el JS, las fuentes, el logo, el manifiesto y los
  íconos (unos 140 KB). Desde entonces abre aunque no haya señal, con el pedido, la ficha y la vista para el
  mesero funcionando.
- **Fotos.** Son decenas de variantes (AVIF y WebP en varios anchos) y cada teléfono usa unas pocas, así que **no
  se guardan de antemano**: se guardan conforme se ven, en una copia aparte (`conchal-fotos`) que pasa de una
  versión de la carta a la siguiente y conserva las últimas 80. Las que se vieron en la primera visita, antes de
  que el service worker tomara el control, la página se las pasa para que también se guarden (salen de la caché
  del navegador, sin volver a bajarlas). Sin señal, si se pide otra variante de una foto que sí se vio (por
  ejemplo la ficha, que pide una más grande que la lista), se usa la más grande que haya guardada de esa foto; una
  foto que nunca se vio se queda en su recuadro borroso y todo lo demás funciona.
- **Precios al día.** La página siempre se pide primero a la red. Si no hay señal, la red tarda más de
  3 segundos o el servidor falla, se muestra la copia guardada con el aviso «Carta guardada en tu teléfono.
  Sin conexión o con señal lenta. Confirma los precios con tu mesero.». Si el teléfono tiene conexión, el aviso
  trae el botón «Cargar la más reciente», que espera a la red hasta 20 segundos. Al pie dice la fecha de la
  carta («Carta actualizada el …»), que es la del build.
- **Versión nueva.** Cada build calcula una versión con la huella de los archivos (y del service worker); si
  cambió algo, el teléfono baja la carta nueva la siguiente vez que abre con señal y borra la vieja (menos su JS,
  que se hereda una versión: lo puede pedir una página vieja que sigue abierta). Los archivos que no cambiaron no
  se vuelven a bajar. La copia guardada solo se reemplaza completa (carta, JS y
  fuentes de la misma versión): con señal mala puede quedarse un rato la anterior, pero nunca a medias. No hay
  que hacer nada más que publicar. Ojo: volver a generar el sitio otro día cambia la fecha del pie y, con ella,
  la versión.
- **Instalar.** `src/pages/manifest.webmanifest.ts` arma el manifiesto (nombre, íconos, colores café) desde
  `src/data/manifiesto.ts`. En «Te esperamos en Conchal», «Guarda la carta en tu teléfono» muestra el botón
  **Instalar la carta** en Android (Chrome, Edge, Samsung Internet) o, en iPhone y iPad, la instrucción de
  Compartir (en iOS 26 está dentro del menú •••) → «Agregar a inicio». No aparece dentro de la app instalada ni
  dentro de Instagram, Facebook, Threads, LinkedIn o TikTok, que no pueden instalarla. En Android tampoco aparece
  si ya está instalada; en iPhone, Safari no puede saberlo y la sigue mostrando.
- **Íconos.** `public/iconos/` (192, 512, 512 «maskable» para Android y 180 para iPhone). Se dibujan con
  `npm run iconos` desde `scripts/iconos.ts` (ver [Logo e íconos](#logo-e-íconos)).
- **Solo en el sitio publicado.** El service worker se registra solo en el build de producción y solo funciona
  con HTTPS (o en `localhost`). En `npm run dev` no hay modo sin conexión, a propósito.
- **Límites conocidos.**
  - En iPhone, Safari borra la copia guardada si pasan 7 días de uso de Safari sin abrir la carta.
  - En iPhone, la app agregada a inicio tiene su propio almacenamiento, separado de Safari: hay que abrirla una
    vez desde el ícono con señal (la instrucción lo dice) y no trae el pedido ni el idioma de Safari.
  - Dentro de Instagram o Facebook en iPhone no hay modo sin conexión (esas apps no permiten service workers);
    en Android puede funcionar o no.
  - La primera visita necesita señal: sin ella el teléfono muestra su propio error, porque todavía no hay nada
    guardado.

Para probarlo a mano: `npm run build && npm run preview`, abrir `http://localhost:4321`, recargar una vez y, en
las herramientas de desarrollador de Chrome, *Application → Service workers → Offline*; o directamente
`npm run e2e`, que prueba todo lo anterior en Chromium (también publicar una versión nueva con señal buena y
mala).

## Publicar en Cloudflare Workers (sitio estático)

Publicada en **https://conchal-menu.luismario698g.workers.dev** (Worker `conchal-menu`), todavía sin dominio
propio. Cualquiera de las dos formas de abajo reemplaza esa versión.

1. Genera el sitio: `npm run build` (queda en `dist/`).
2. Si ya hay dominio, genera con la URL para que salgan la URL canónica y la de Open Graph:
   `SITIO_URL=https://TU-DOMINIO npm run build`.
3. `wrangler.jsonc` (ya está en esta carpeta) le dice a Cloudflare que publique `dist/` como sitio estático.

4. Inicia sesión y publica con Wrangler, la herramienta de Cloudflare:

   ```bash
   npx wrangler login
   npx wrangler deploy
   ```

5. En el panel de Cloudflare, en el Worker, agrega tu dominio en **Settings → Domains & Routes**.

`wrangler.jsonc` usa `src/pages/404.astro` (`dist/404.html`) para direcciones que no existen, con un enlace
de regreso a la carta: dentro de la app instalada no hay barra de direcciones.

### Desde donde la subida de archivos falla (Claude Code en la nube)

`npx wrangler deploy` sube los archivos estáticos con un permiso temporal propio de Cloudflare. Si el entorno
mete su propio token en cada pedido a `api.cloudflare.com` (como las sesiones de Claude Code en la nube), esa
subida falla con `401 Unauthorized`. En ese caso se publica un Worker que lleva todo `dist/` adentro y sirve
exactamente lo mismo (encabezados de `_headers`, 404, ETag):

```bash
npm run build
npm run worker                                   # arma .worker/index.js desde dist/
npx wrangler deploy -c wrangler.embebido.jsonc
```

Así se publicó la versión anterior. Las dos formas usan el mismo nombre de Worker y la misma dirección. Con las
fotos, el Worker pesa unos 1.9 MB (1.3 MB comprimido); el límite del plan gratis es de 3 MB comprimido y
`npm run worker` avisa si se pasa (entonces: publicar con archivos estáticos, o bajar los anchos o la calidad de
las fotos en `src/data/fotos.ts`).

### Encabezados

`public/_headers` (se copia a `dist/`) le pide a Cloudflare que la carta, `sw.js` y el manifiesto se revisen
siempre contra el servidor y que los archivos con huella (`/_astro/…`: JS, fuentes, logo y fotos) se guarden un año. En otro hosting hay
que configurar lo mismo: **`sw.js` nunca debe quedarse guardado en caché**, o los teléfonos tardarían en ver la
carta nueva.

## Cómo está hecho

- **Astro 7** con salida estática y TypeScript estricto. Sin framework de UI ni Tailwind.
- `src/pages/index.astro` arma la página; `src/layouts/Base.astro` el `<head>` (SEO, Open Graph, datos
  estructurados schema.org `Restaurant`, fuentes) y un script mínimo que, antes de pintar, elige idioma y marca el
  día en Hermosillo (promo del día y horario de hoy salen impresos para cada día y el CSS muestra el de hoy).
- `src/components/`: `Banda` (madera, horario de hoy, ES | EN y `Logo`), `Copia` (aviso de carta guardada),
  `Portada`, `Promos`, `Categorias` (lupa, categorías y buscador), `Platillo`, `Control` (+ Agregar / − n +),
  `Foto`, `Visita` (con `Instalar` y `Pie`), `Barra` (Mi pedido y la cinta de la demo), `Burbuja` (WhatsApp),
  `Pedido`, `Ficha`, `Mesero`,
  `Intro` (la presentación con el logo) y `T` (texto en los dos idiomas). `src/pages/404.astro` es la página de "no existe".
- `src/styles/`: `global.css` (colores, medidas, foto con LQIP, botón Agregar, etiquetas, números que ruedan),
  `carta.css` (la página y la burbuja), `capas.css` (pedido, ficha y vista del mesero, que son `<dialog>` nativos),
  `pedido.css` (los dos pasos de «Mi pedido») e `intro.css`.
- `src/scripts/app.ts`: el comportamiento en el navegador, sin dependencias. `src/scripts/pedido-ui.ts`: el paso 2
  de «Mi pedido» y «listo», que se baja aparte (con su movimiento en `movimiento-pedido.ts`).
- `src/scripts/movimiento.ts`: las animaciones (la ficha que crece desde la foto, la miniatura que vuela a «Mi
  pedido», los números que ruedan, la ola, deslizar para cerrar). Ver [Animaciones](#animaciones).
- `src/scripts/pwa.ts`: registra el service worker, le pasa las fotos de la primera visita, el aviso de carta
  guardada y «Guarda la carta en tu teléfono».
- `src/sw/plantilla.js` (el service worker) y `src/sw/integracion.ts` (lo escribe en `dist/sw.js` al final del
  build, con la lista de archivos y la versión).
- `src/scripts/logica/`: la lógica pura, con pruebas en `tests/` (`node --test`).
- `src/data/esquema.ts`: las reglas de los JSON (zod); `src/data/index.ts` los carga (y decide el precio que se
  muestra: real o de ejemplo); `src/data/fotos.ts` saca las versiones de cada foto y su LQIP.
- Fuentes autoalojadas y recortadas (`npm run fuentes`): Fraunces (peso 600, versión «soft», tamaño óptico de 18
  a 40) y DM Sans (pesos 400 a 800), solo latín, unos 35 KB las dos.
- Colores (contraste WCAG AA o mejor): blanco `#FFFFFF` y hueso `#F6F1EC` de fondo; Café Madera `#5A3325` en la
  banda y la barra; café tinta `#2B1B14` para texto; Café Piel `#7D5A4C` para descripciones; Azul Ostra `#2C4A6E`
  solo en lo que se toca y azul claro `#BDD6F5` para detalles; Sol `#F2B33D` solo en la promo; Rojo Aguachile
  `#B23A1E` solo en avisos. La carta es clara a propósito (`color-scheme: only light`).
- **El azul claro** (`--azul` `#BDD6F5` y `--azul-bruma` `#E6F0FC` para fondos grandes) quiere decir «lo tuyo / lo
  elegido / lo activo / el mar»: el platillo que ya está en tu pedido (fondo bruma y un marco blanco con filo azul
  claro en su foto; en el destacado a sangre, el mismo marco por dentro de la foto; en la portada, un aro alrededor
  de la tarjeta), el aro de la ficha, en la vista del mesero el cuadro de la mesa, la cantidad, la barra de avance,
  el foco de teclado sobre la madera y el fondo del renglón anotado, «Ya tienes n en tu pedido», los platillos de «Mi
  pedido», el idioma activo, la insignia de la portada, la cuenta de cada sección, el campo en el que escribes (filo
  ostra con halo azul claro), la ola bajo el logo y entre secciones, y la que sale del contador de la barra. Reglas
  (también en la cabecera de `global.css`; `tests/contraste.test.ts` vigila los contrastes): nunca es color de texto
  sobre blanco o bruma (1.5:1); nunca es el único indicador sobre blanco (siempre va con la píldora ostra, una
  palomita, un número o un filo ostra, `--azul-filo`, encima de una foto); lo neutro sigue en hueso, la promo en sol
  y los avisos en rojo; texto piel sobre `--azul` pleno no (4.1:1), sobre bruma sí (5.3:1). Sobre la madera y la
  ostra el azul claro sí se lee (7.3:1 y 6.1:1): ahí va de texto pequeño y de foco de teclado (el foco ostra global
  no se vería sobre la madera, 1.19:1). Lo que se apaga con opacidad (la cantidad ya anotada del mesero) sigue
  pasando AA. Para indicadores gráficos, 3:1.
- El pedido, el idioma y los datos para el próximo pedido se guardan en el teléfono (localStorage); la mesa, 3 horas
  en sessionStorage.
- Con «reducir movimiento» en el teléfono, todo cambia sin transiciones y no hay intro.
- Pruebas: `tests/*.test.ts` (lógica, `npm test`) y, en Chromium (`npm run e2e`), `tests/e2e/pwa.e2e.ts` (app
  instalable, sin señal, fotos guardadas, versiones nuevas) y `tests/e2e/carta.e2e.ts` (agregar, ficha, nota,
  buscador, botón Atrás, mesa, idioma, movimiento reducido, pantallas de 320 px a escritorio, la intro, la ficha
  con la foto compartida, la miniatura que vuela, fuentes de la primera carga, los pedidos por WhatsApp de los tres
  tipos con el mensaje leído de la URL, la burbuja (en el renglón de la barra, sin encimarse y siempre a la vista), el teclado del iPhone,
  modo ligero, consola sin errores). `SOLO=texto` corre solo las pruebas cuyo nombre lo contiene (varias:
  `SOLO="burbuja|teclado"`).

La integración `src/build/precarga.ts` agrega `<link rel="modulepreload">` del JS de la carta en el `<head>`
(para que la foto de la portada no espere al JS); en `astro.config.mjs` va antes que la del service worker, porque el
SW saca la huella del HTML ya listo.

### Animaciones

Adaptadas de la carta de Makizen a la fachada de Conchal (madera, blanco y la ostra azul; nada dorado). Solo se
anima transform y opacity (el trazo de la ola de la intro y el del aro de la ficha usan stroke-dashoffset: son dibujos
chicos): es lo que Safari del iPhone
mueve con la tarjeta gráfica sin volver a pintar la pantalla. Nada mueve el diseño y ninguna animación retrasa poder
leer un precio o tocar un botón. La prueba e2e «solo animan transform y opacity» falla si algo anima otra propiedad
(solo permite stroke-dashoffset en los cuatro trazos del aro, `#fichaMedia > svg.aro > path`).

- **Intro «La fachada»** (`src/components/Intro.astro` y `src/styles/intro.css`, ~2.9 s): sobre la madera, el disco
  blanco aparece con un rebote, la ostra azul sube como una ola, las letras de CONCHAL entran siguiendo su arco, se
  dibuja una ola azul claro y «SEA FOOD & DRINKS» abre su espaciado; luego el disco se vuelve un iris que se abre y
  deja ver la carta (que ya estaba cargada debajo) y entra la portada, escalonada. No baja nada: cada letra de CONCHAL, cada letra de la frase y la ostra son
  su propio `<svg>` del logo vectorial, recortado a su caja. La decide el script del `<head>` (`Base.astro`) antes de pintar: **una vez por
  sesión** (sessionStorage `conchal-intro`), nunca con «reducir movimiento» ni en pruebas automáticas
  (`navigator.webdriver`). Para verla otra vez: abrir la carta con **`?intro=1`**. Se salta con un toque, una tecla
  o la rueda, y ese toque (solo ese) no llega como clic a la carta. Los relojes de seguridad (2.4 s para soltar la portada, 4.5 s para quitar la intro) cuentan desde que
  de verdad empieza a moverse. La intro usa la variable `--iris` (registrada con `@property`).
- **Abrir un platillo** (`src/scripts/movimiento.ts`): la foto que se tocó crece hasta arriba como una tarjeta que se
  expande y lo blanco de la ficha va pegado a su borde de abajo; cae el velo café, el nombre sube, el precio entra
  rodando y lo demás aparece escalonado. Web Animations con keyframes precalculadas (20 pasos, una sola curva de
  resorte: `src/scripts/logica/vuelo.ts`), abrir 420 ms y cerrar 320 ms. El marco `.foto-vuela` solo se traslada y
  escala; adentro van dos capas con la imagen en contraescala (nunca se deforma): `.fv-lista` con las esquinas de la
  foto de la lista y `.fv-ficha` con las de la ficha, y las esquinas cambian con un fundido entre las dos, sin animar
  border-radius. Todo depende del avance, así que cerrar a media apertura se invierte desde donde iba, sin saltos. Al
  cerrar (✕, Escape, Atrás) la foto llega opaca y exacta a su lugar y la de la lista aparece en el mismo cuadro:
  nunca se ven dos. Si se toca otro platillo mientras una foto regresa, esa copia termina su camino debajo de la
  ficha nueva. La foto grande se pide a los 80 ms del toque (o al soltar; nunca al hacer scroll) y se decodifica
  antes de animar. Mientras vuela, un toque sin mover el dedo no la cierra (el doble toque no cierra la ficha) y el
  velo no cierra en los primeros 300 ms. La página detrás se vuelve inerte un cuadro después de que arranca la
  animación (de inmediato si se abrió con teclado) y el foco no se escapa de la hoja. El gesto de Atrás desde la
  orilla cierra sin animar (Safari ya animó la salida; en iOS 16.4–17 también la flecha). En teléfonos, lo que
  asoma en el rebote de Safari es madera junto a la banda y blanco ya en la lista (`html.lejos`).
- **El aro azul de la ficha**: cuando la foto aterriza, un trazo azul claro (con un filo ostra que lo hace leerse
  sobre fotos claras) se dibuja por la orilla de la foto en 760 ms: dos mitades que salen juntas de arriba al centro,
  bajan por las esquinas redondas de la hoja y se encuentran abajo. Se queda mientras la ficha está abierta y nunca
  viaja con la foto que regresa. Es un `<svg>` chico
  (`aro()` en `movimiento.ts`); con «reducir movimiento» y en modo ligero aparece ya dibujado. Ya dibujado, el trazo
  queda completo, sin guion (`.aro.fijo`), para que la costura de abajo no deje rendija. Si la foto regresa volando a
  la lista, el aro se quita en el mismo cuadro en que aparece la copia (que lo tapa); si la hoja baja sin vuelo, se
  desvanece con ella.
- **Deslizar en la ficha**: sobre la foto, hacia arriba hace scroll (con inercia) y hacia abajo, con la ficha hasta
  arriba, la cierra. En pantallas bajitas (teléfono en horizontal, o con la letra al 200 %) la foto de la ficha es
  más bajita y «Mi pedido» hace scroll completo, con el total después de los platillos.
- **Agregar**: una miniatura redonda de la foto vuela en arco hasta «Mi pedido» (en la capa de arriba, así se ve
  aunque la ficha se esté cerrando); al llegar, el contador y el total ruedan como odómetro y la barra late. Al
  quitar, ruedan hacia abajo (y las miniaturas que iban en camino se cancelan). Del contador sale una ola azul claro
  (520 ms), y el platillo se marca en bruma con un fundido (solo CSS: `.dish:has(.ctl.on)`). El texto real cambia al instante
  (es lo que lee el lector de pantalla); lo que rueda es un dibujo encima que se quita al terminar. Con una capa
  abierta, los avisos para el lector de pantalla salen dentro de ella (lo de afuera queda inerte).
- **Mi pedido en dos pasos** (`src/scripts/movimiento-pedido.ts`, viaja con el paso 2): al cambiar de paso, lo viejo
  sale de lado (160 ms) y, ya transparente, entra lo nuevo desde el otro lado (280 ms); el alto de la hoja cambia en
  ese momento sin animarse (el paso 2 tiene alto fijo). Al elegir un tipo, su tarjeta se vuelve de madera con un
  fundido y la palomita salta; los datos del tipo entran desde un poco más abajo. El renglón de abajo cambia subiendo,
  el primer campo con error tiembla una vez y «listo» entra con el disco de WhatsApp creciendo y los textos
  escalonados. Todo se puede interrumpir (cada animación se cancela antes de la siguiente).
- **La burbuja de WhatsApp** entra cuando se va la intro (sube y crece con un rebote suave) y el glifo saluda una vez
  por sesión; la barra «Mi pedido» entra a su lado sin moverla, y el contador da un saltito al agregar.
- **Detalles**: la ola azul bajo la categoría activa se desliza, las fotos entran con un fundido desde su LQIP, la
  píldora de sol late una vez con un destello y el «n» de «− n +» rueda.
- Con **«reducir movimiento»**, todo es instantáneo y no hay intro (en «Mi pedido», el cambio de paso es un fundido de
  120 ms, sin desplazamiento ni temblor). En **modo ligero** (Chrome dice que el teléfono
  tiene 4 GB de memoria o menos, o está activo el ahorro de datos; el `<head>` pone `html.ligero`): la ficha sube
  como hoja, y la intro termina con un fundido en vez del iris.
