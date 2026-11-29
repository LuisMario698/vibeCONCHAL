/**
 * La carta como app del teléfono:
 * - registra el service worker (src/sw/plantilla.js), que la deja abrir sin señal después de la primera visita;
 * - avisa cuando lo que se ve es la copia guardada y ofrece cargar la más reciente si ya hay conexión;
 * - muestra "Guarda la carta en tu teléfono" donde se puede instalar;
 * - si la carta lleva horas abierta en el teléfono (típico de la app instalada), al volver a ella se recarga
 *   para traer precios y promos nuevos.
 * Solo usa textos que ya vienen en el HTML en los dos idiomas.
 */

/** Evento de Chrome/Edge/Samsung Internet para ofrecer instalar con un botón propio. */
interface AvisoInstalar extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const root = document.documentElement;
const RECARGAR_TRAS = 6 * 60 * 60 * 1000;

function porId<E extends HTMLElement = HTMLElement>(id: string): E | null {
  return document.getElementById(id) as E | null;
}

/* ---------- service worker ---------- */
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const registrar = () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* sin service worker la carta funciona igual, solo no abre sin señal */
    });
  };
  if (document.readyState === 'complete') registrar();
  else window.addEventListener('load', registrar, { once: true });
  // Las fotos que se bajaron antes de que el service worker controlara la página (la primera visita) no pasaron
  // por él: se le pasa la lista para que las guarde (de la caché del navegador) y se vean también sin señal.
  void navigator.serviceWorker.ready.then((reg) => {
    const fotos = performance
      .getEntriesByType('resource')
      .map((e) => e.name)
      .filter((u) => { const url = new URL(u); return url.origin === location.origin && /^\/_astro\/.+\.(avif|webp|jpe?g)$/.test(url.pathname); });
    if (fotos.length) reg.active?.postMessage({ tipo: 'fotos', urls: fotos });
  }).catch(() => undefined);
}

/* ---------- copia guardada ---------- */
{
  // ?fresca= lo pone "Cargar la más reciente" para que el service worker espere a la red; ya no hace falta verlo
  const aqui = new URL(location.href);
  if (aqui.searchParams.has('fresca')) {
    aqui.searchParams.delete('fresca');
    try { history.replaceState(history.state, '', aqui.pathname + aqui.search + aqui.hash); } catch { /* sin historial */ }
  }
}
if (root.hasAttribute('data-copia')) {
  const btn = porId<HTMLButtonElement>('copiaBtn');
  const sync = () => {
    if (btn) btn.hidden = !navigator.onLine;
  };
  sync();
  window.addEventListener('online', sync);
  window.addEventListener('offline', sync);
  btn?.addEventListener('click', () => {
    // con señal lenta, una recarga normal volvería a dar la copia a los 3 s: con ?fresca se espera a la red
    const u = new URL(location.href);
    u.searchParams.set('fresca', '1');
    btn.disabled = true;
    location.replace(u.href);
  });
}

/* ---------- recargar una carta vieja al volver a ella ---------- */
const abierta = Date.now();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || !navigator.onLine) return;
  if (Date.now() - abierta < RECARGAR_TRAS) return;
  // con una hoja abierta (comanda, ficha, mesero) no: el cliente puede estar enseñándola
  if (root.classList.contains('locked')) return;
  location.reload();
});

/* ---------- "Guarda la carta en tu teléfono" ---------- */
const nav = navigator as Navigator & { standalone?: boolean };
const instalada = window.matchMedia?.('(display-mode: standalone)').matches || nav.standalone === true;

const tarjeta = porId('instalar');
const boton = porId<HTMLButtonElement>('instalarBtn');
const ios = porId('instalarIos');
const hecho = porId('instalarHecho');
const hechoTexto = porId<HTMLTemplateElement>('instalarHechoT');

if (!instalada && tarjeta && boton && ios && hecho && hechoTexto) {
  const ua = navigator.userAgent;
  const esIOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  // navegadores dentro de otras apps (Instagram, Facebook, Threads, LinkedIn, TikTok, Google…): no pueden instalar
  const dentroDeApp = /FBAN|FBAV|FB_IAB|FBIOS|Instagram|Barcelona|LinkedInApp|Line\/|MicroMessenger|TikTok|musical_ly|Snapchat|GSA\//i.test(ua);
  let aviso: AvisoInstalar | null = null;

  const listo = () => {
    aviso = null;
    const teniaFoco = document.activeElement === boton;
    // el aviso en los dos idiomas (cambia con el botón English/Español como el resto de la carta)
    hecho.replaceChildren(hechoTexto.content.cloneNode(true));
    hecho.hidden = false;
    boton.hidden = true;
    ios.hidden = true;
    tarjeta.hidden = false;
    const live = porId('live');
    if (live) live.textContent = hecho.querySelector(`[data-l="${root.lang === 'en' ? 'en' : 'es'}"]`)?.textContent ?? hecho.textContent ?? '';
    if (teniaFoco) hecho.focus();
  };

  window.addEventListener('beforeinstallprompt', (e) => {
    // sin la barrita automática de Chrome, que tapa "Tu comanda": se ofrece en la tarjeta
    e.preventDefault();
    aviso = e as AvisoInstalar;
    boton.hidden = false;
    tarjeta.hidden = false;
  });
  boton.addEventListener('click', async () => {
    const a = aviso;
    if (!a) return;
    aviso = null;
    await a.prompt();
    const r = await a.userChoice.catch(() => ({ outcome: 'dismissed' as const }));
    if (r.outcome === 'accepted') listo();
    else {
      // dijo que no: la tarjeta se va (Chrome puede volver a ofrecerlo en otra visita) y el foco no se pierde
      tarjeta.hidden = true;
      porId('visitTitle')?.focus();
    }
  });
  window.addEventListener('appinstalled', listo);

  if (esIOS && !dentroDeApp) {
    ios.hidden = false;
    tarjeta.hidden = false;
  }
}
