# Menú digital de Conchal Sea Food & Drinks

Carta digital de **Conchal Sea Food & Drinks**, marisquería y bar familiar en Puerto Peñasco (Rocky Point), Sonora.
Se abre desde el QR de la mesa o desde Google, Instagram y Facebook.

La carta se lee como una carta impresa: una columna, letra grande, nombre, una línea de qué es y el precio a la
derecha con puntos guía. Cada platillo se anota tocando **Anotar** y la cantidad aparece en palitos, como en la
libreta del mesero. Abajo asoma **Tu comanda**; al abrirla se puede **Enseñar al mesero** (pantalla completa,
letra enorme, siempre en español). **Pedir para recoger por WhatsApp** aparece solo cuando `negocio.json` tenga
número; hoy no lo tiene.

También tiene buscador, secciones fijas, **Letra grande**, English/Español, tema claro u oscuro según el teléfono,
ficha de cada platillo, notas para la cocina, promo del día y el bloque **Para tu visita**.

Es un sitio 100 % estático (Astro): todo el HTML se genera en el build, los dos idiomas van en la misma página y
la comanda se guarda en el teléfono de cada cliente. No hay servidor ni base de datos.

Es también una **app web instalable (PWA)**: después de la primera visita abre sin señal, se puede instalar en
Android con un botón y en iPhone con Compartir → «Agregar a inicio». Ver [App instalable y sin
conexión](#app-instalable-y-sin-conexión).

## Requisitos

- Node.js 22.23.4 o más nuevo (probado con Node 26).

## Cómo correrlo

```bash
npm install        # instala dependencias (una sola vez)
npm run dev        # servidor de desarrollo en http://localhost:4321
npm run build      # genera el sitio en dist/
npm run preview    # sirve dist/ para revisarlo como quedará publicado
npm test           # pruebas de la lógica (palitos, horario, promo, WhatsApp, total, mesa, búsqueda)
npm run check      # revisión de tipos (astro check)
npm run size       # presupuesto de peso de dist/ (primera carga ≤ 150 KB)
npm run e2e        # pruebas en Chromium sobre dist/: app instalable y sin señal, y la carta en teléfonos
npm run worker     # arma un Worker con dist/ adentro (ver «Publicar en Cloudflare»)
npm run iconos     # vuelve a dibujar los íconos de public/iconos/
npm run fuentes    # vuelve a recortar las fuentes de src/fuentes/
```

`npm run e2e` necesita el Chromium de Playwright; en una máquina nueva, una sola vez:

```bash
npx playwright install chromium
```

## Dónde se cambia cada cosa

Todo lo que el negocio puede querer cambiar vive en dos archivos JSON:

- `src/data/menu.json`: secciones, platillos, etiquetas, promos y todos los textos en español e inglés.
- `src/data/negocio.json`: horario, teléfono, dirección, redes, WhatsApp, formas de pago y WiFi.

Los dos se revisan en cada build. Si algo está mal escrito, el build se detiene y dice el archivo, el campo y
qué hay que corregir, por ejemplo:

```
Hay un error en src/data/menu.json:
✖ El precio va como número sin signo de pesos (por ejemplo 145), o null si aún no se sabe
  → at platillos[0].precio
```

Después de cualquier cambio: `npm run build` y volver a publicar.

### Precios

En `src/data/menu.json`, cada platillo tiene `"precio"`. Hoy todos están en `null` porque no se conocen.

```json
{ "id": "gobernador", "precio": null, ... }   // sin precio: la carta muestra solo el nombre
{ "id": "gobernador", "precio": 65, ... }     // con precio: aparece "Taco gobernador ······ $65"
```

- Escribe el número en pesos, sin `$` ni comillas. Se aceptan centavos (`89.5`).
- Mientras un platillo no tenga precio, su renglón no muestra puntos guía ni importe.
- El total de la comanda solo aparece cuando **todos** los platillos anotados tienen precio; si falta alguno,
  se muestra cuántos platillos lleva. En el mensaje de WhatsApp pasa lo mismo.
- El aviso legal (pesos mexicanos, IVA incluido, propina voluntaria, alcohol solo a mayores de 18) ya está al pie.

### Promos

En `src/data/menu.json`, la lista `"promos"`. Cada promo dice qué día aplica (`"dia"`: `domingo`, `lunes`, `martes`,
`miercoles`, `jueves`, `viernes` o `sabado`, sin acentos), a qué platillo (`"platillo"`, el `id`) y sus textos en
los dos idiomas: título, condiciones, enlace "Ver …", resumen para los días sin promo, etiqueta en la carta,
etiqueta en la comanda, aviso de la ficha y la etiqueta para el mesero.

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
La franja de hoy dice si está abierto ahora y hasta qué hora, o cuándo abre, calculado en `America/Hermosillo`.
El bloque "Para tu visita" y los datos para Google se arman solos con este horario.

### Número de WhatsApp

En `src/data/negocio.json`, `"whatsapp"`. Hoy está en `null`: la comanda **no** ofrece pedir por WhatsApp; solo
**Enseñar al mesero**. Cuando el negocio tenga número y alguien que conteste, escríbelo con sus 10 dígitos:

```json
"whatsapp": "638 123 4567"
```

y aparece el botón **Pedir para recoger por WhatsApp**, que abre el chat de Conchal (`https://wa.me/52…`) con el
pedido ya escrito. Conviene entonces volver a mencionar WhatsApp en `metaDesc` de `menu.json`.

### Formas de pago y WiFi

También en `src/data/negocio.json`. Mientras estén en `null` no se muestran. Cuando se sepan:

```json
"pagos": { "es": "Efectivo y tarjeta", "en": "Cash and card" },
"wifi": { "red": "Conchal", "clave": "la-contraseña" }
```

### Buscador

Busca sin acentos ni mayúsculas en el nombre, la descripción y las etiquetas de cada platillo, en los dos
idiomas; los plurales encuentran el singular («tacos» → taco, «camarones» → camarón). Para que una palabra
general encuentre toda una sección, en `menu.json` la sección lleva `"claves"`, por ejemplo:

```json
{ "id": "tomar", "nombre": { "es": "Para tomar", "en": "Drinks" }, "nota": null,
  "claves": { "es": "bebidas tomar", "en": "drinks beverages" } }
```

## QR por mesa

Cada mesa lleva un QR con su número en la dirección:

```
https://TU-DOMINIO/?mesa=12
```

El número se recuerda 3 horas en ese teléfono y aparece en **Tu comanda** y en la pantalla para el mesero. Al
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
  de todos los archivos del sitio (unos 116 KB comprimidos). En la primera visita, después de pintar la carta,
  el teléfono guarda lo que le falte (casi todo ya lo bajó la página; solo la carta se pide dos veces). Desde
  entonces abre aunque no haya señal, con la comanda, la ficha y la vista para el mesero funcionando.
- **Precios al día.** La página siempre se pide primero a la red. Si no hay señal, la red tarda más de
  3 segundos o el servidor falla, se muestra la copia guardada con el aviso «Carta guardada en tu teléfono.
  Sin conexión o con señal lenta. Confirma los precios con tu mesero.». Si el teléfono tiene conexión, el aviso
  trae el botón «Cargar la más reciente», que espera a la red hasta 20 segundos. Al pie dice la fecha de la
  carta («Carta actualizada el …»), que es la del build.
- **Versión nueva.** Cada build calcula una versión con la huella de los archivos (y del service worker); si
  cambió algo, el teléfono baja la carta nueva la siguiente vez que abre con señal y borra la vieja. Los
  archivos que no cambiaron no se vuelven a bajar. La copia guardada solo se reemplaza completa (carta, JS y
  fuentes de la misma versión): con señal mala puede quedarse un rato la anterior, pero nunca a medias. No hay
  que hacer nada más que publicar. Ojo: volver a generar el sitio otro día cambia la fecha del pie y, con ella,
  la versión.
- **Instalar.** `src/pages/manifest.webmanifest.ts` arma el manifiesto (nombre, íconos, colores) desde
  `src/data/manifiesto.ts`. Al pie de la carta, «Guarda la carta en tu teléfono» muestra el botón **Instalar la
  carta** en Android (Chrome, Edge, Samsung Internet) o, en iPhone y iPad, la instrucción de Compartir (en
  iOS 26 está dentro del menú •••) → «Agregar a inicio». No aparece dentro de la app instalada ni dentro de
  Instagram, Facebook, Threads, LinkedIn o TikTok, que no pueden instalarla. En Android tampoco aparece si ya
  está instalada; en iPhone, Safari no puede saberlo y la sigue mostrando.
- **Íconos.** `public/iconos/` (192, 512, 512 «maskable» para Android y 180 para iPhone). Se dibujan con
  `npm run iconos` desde `scripts/iconos.ts`.
- **Solo en el sitio publicado.** El service worker se registra solo en el build de producción y solo funciona
  con HTTPS (o en `localhost`). En `npm run dev` no hay modo sin conexión, a propósito.
- **Límites conocidos.**
  - En iPhone, Safari borra la copia guardada si pasan 7 días de uso de Safari sin abrir la carta.
  - En iPhone, la app agregada a inicio tiene su propio almacenamiento, separado de Safari: hay que abrirla una
    vez desde el ícono con señal (la instrucción lo dice) y no trae la comanda ni el idioma de Safari.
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

Así se publicó la versión actual. Las dos formas usan el mismo nombre de Worker y la misma dirección.

### Encabezados

`public/_headers` (se copia a `dist/`) le pide a Cloudflare que la carta, `sw.js` y el manifiesto se revisen
siempre contra el servidor y que los archivos con huella (`/_astro/…`) se guarden un año. En otro hosting hay
que configurar lo mismo: **`sw.js` nunca debe quedarse guardado en caché**, o los teléfonos tardarían en ver la
carta nueva.

## Cómo está hecho

- **Astro 7** con salida estática y TypeScript estricto. Sin framework de UI ni Tailwind.
- `src/pages/index.astro` arma la página; `src/layouts/Base.astro` el `<head>` (SEO, Open Graph, datos
  estructurados schema.org `Restaurant`, fuentes) y un script mínimo que, antes de pintar, elige idioma, aplica
  "Letra grande" y marca el día de la promo.
- `src/components/`: `Encabezado`, `Copia` (aviso de carta guardada), `Hoy`, `Buscador`, `Secciones`,
  `Platillo`, `Ficha`, `Comanda`, `Mesero`, `Visita`, `Instalar`, `Pie` y `T` (texto en los dos idiomas).
  Cada uno con sus estilos. `src/pages/404.astro` es la página de "no existe".
- `src/styles/global.css`: colores y medidas (tokens), tema oscuro y lo que pinta el script.
- `src/scripts/app.ts`: el comportamiento en el navegador, sin dependencias.
- `src/scripts/pwa.ts`: registra el service worker, el aviso de carta guardada y «Guarda la carta en tu
  teléfono».
- `src/sw/plantilla.js` (el service worker) y `src/sw/integracion.ts` (lo escribe en `dist/sw.js` al final del
  build, con la lista de archivos y la versión).
- `src/scripts/logica/`: la lógica pura, con pruebas en `tests/` (`node --test`).
- `src/data/esquema.ts`: las reglas de los JSON (zod).
- Fuentes autoalojadas (Atkinson Hyperlegible, Jost y Caveat), solo latín y solo los pesos usados.
- La comanda, el idioma y "Letra grande" se guardan en el teléfono (localStorage); la mesa, 3 horas en
  sessionStorage.
- Pruebas: `tests/*.test.ts` (lógica, `npm test`) y, en Chromium (`npm run e2e`), `tests/e2e/pwa.e2e.ts` (app
  instalable, sin señal, versiones nuevas) y `tests/e2e/carta.e2e.ts` (nota, buscador, botón Atrás, mesa,
  barra de secciones, fuentes de la primera carga).
