# Menú digital de Conchal Sea Food & Drinks

Carta digital de **Conchal Sea Food & Drinks**, marisquería y bar familiar en Puerto Peñasco (Rocky Point), Sonora.
Se abre desde el QR de la mesa o desde Google, Instagram y Facebook.

La carta se lee como una carta impresa: una columna, letra grande, nombre, una línea de qué es y el precio a la
derecha con puntos guía. Cada platillo se anota tocando **Anotar** y la cantidad aparece en palitos, como en la
libreta del mesero. Abajo asoma **Tu comanda**; al abrirla se puede **Enseñar al mesero** (pantalla completa,
letra enorme, siempre en español) o **Pedir para recoger por WhatsApp**.

También tiene buscador, secciones fijas, **Letra grande**, English/Español, tema claro u oscuro según el teléfono,
ficha de cada platillo, notas para la cocina, promo del día y el bloque **Para tu visita**.

Es un sitio 100 % estático (Astro): todo el HTML se genera en el build, los dos idiomas van en la misma página y
la comanda se guarda en el teléfono de cada cliente. No hay servidor ni base de datos.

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

En `src/data/negocio.json`, `"whatsapp"`. Hoy está en `null`: el botón abre WhatsApp con el pedido ya escrito y el
cliente elige a qué chat mandarlo. Cuando el negocio tenga número, escríbelo con sus 10 dígitos:

```json
"whatsapp": "638 123 4567"
```

y el botón abrirá directo el chat de Conchal (`https://wa.me/52…`).

### Formas de pago y WiFi

También en `src/data/negocio.json`. Mientras estén en `null` no se muestran. Cuando se sepan:

```json
"pagos": { "es": "Efectivo y tarjeta", "en": "Cash and card" },
"wifi": { "red": "Conchal", "clave": "la-contraseña" }
```

## QR por mesa

Cada mesa lleva un QR con su número en la dirección:

```
https://TU-DOMINIO/?mesa=12
```

El número se recuerda 3 horas en ese teléfono y aparece en **Tu comanda** y en la pantalla para el mesero. Sin
`?mesa=` todo funciona igual, solo no se muestra mesa (por ejemplo, quien llega desde Google o Instagram).

Para generar los QR se puede usar cualquier generador. Con la herramienta de línea de comandos `qrencode`
(en macOS: `brew install qrencode`), por ejemplo para 20 mesas:

```bash
for n in $(seq 1 20); do
  qrencode -s 12 -m 2 -o "mesa-$n.png" "https://TU-DOMINIO/?mesa=$n"
done
```

Imprime el número de mesa junto al QR para que el mesero también lo vea.

## Publicar en Cloudflare Workers (sitio estático)

> Estas son instrucciones; el proyecto no se ha publicado.

1. Genera el sitio: `npm run build` (queda en `dist/`).
2. Si ya hay dominio, genera con la URL para que salgan la URL canónica y la de Open Graph:
   `SITIO_URL=https://TU-DOMINIO npm run build`.
3. Crea un `wrangler.jsonc` en esta carpeta:

   ```jsonc
   {
     "name": "conchal-menu",
     "compatibility_date": "2026-11-01",
     "assets": { "directory": "./dist" }
   }
   ```

4. Inicia sesión y publica con Wrangler, la herramienta de Cloudflare:

   ```bash
   npx wrangler login
   npx wrangler deploy
   ```

5. En el panel de Cloudflare, en el Worker, agrega tu dominio en **Settings → Domains & Routes**.

Opcional: para que los archivos con huella (`/_astro/…`) se guarden mucho tiempo en el teléfono, crea
`public/_headers` antes del build:

```
/_astro/*
  Cache-Control: public, max-age=31536000, immutable
```

## Cómo está hecho

- **Astro 7** con salida estática y TypeScript estricto. Sin framework de UI ni Tailwind.
- `src/pages/index.astro` arma la página; `src/layouts/Base.astro` el `<head>` (SEO, Open Graph, datos
  estructurados schema.org `Restaurant`, fuentes) y un script mínimo que, antes de pintar, elige idioma, aplica
  "Letra grande" y marca el día de la promo.
- `src/components/`: `Encabezado`, `Hoy`, `Buscador`, `Secciones`, `Platillo`, `Ficha`, `Comanda`, `Mesero`,
  `Visita`, `Pie` y `T` (texto en los dos idiomas). Cada uno con sus estilos.
- `src/styles/global.css`: colores y medidas (tokens), tema oscuro y lo que pinta el script.
- `src/scripts/app.ts`: el comportamiento en el navegador, sin dependencias.
- `src/scripts/logica/`: la lógica pura, con pruebas en `tests/` (`node --test`).
- `src/data/esquema.ts`: las reglas de los JSON (zod).
- Fuentes autoalojadas (Atkinson Hyperlegible, Jost y Caveat), solo latín y solo los pesos usados.
- La comanda, el idioma y "Letra grande" se guardan en el teléfono (localStorage); la mesa, 3 horas en
  sessionStorage.
