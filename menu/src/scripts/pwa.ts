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
}

/* ---------- copia guardada ---------- */
if (root.hasAttribute('data-copia')) {
  const btn = porId<HTMLButtonElement>('copiaBtn');
  const sync = () => {
    if (btn) btn.hidden = !navigator.onLine;
  };
  sync();
  window.addEventListener('online', sync);
  window.addEventListener('offline', sync);
  btn?.addEventListener('click', () => location.reload());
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

if (!instalada && tarjeta && boton && ios && hecho) {
  const ua = navigator.userAgent;
  const esIOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  // navegadores dentro de otras apps: no pueden instalar ni agregar a inicio
  const dentroDeApp = /FBAN|FBAV|FB_IAB|FBIOS|Instagram|Line\/|MicroMessenger|TikTok|musical_ly|Snapchat|GSA\//i.test(ua);
  let aviso: AvisoInstalar | null = null;

  const listo = () => {
    aviso = null;
    boton.hidden = true;
    ios.hidden = true;
    tarjeta.hidden = false;
    hecho.textContent = hecho.dataset[root.lang === 'en' ? 'en' : 'es'] ?? '';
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
    else tarjeta.hidden = true; // Chrome no deja volver a preguntar en esta visita
  });
  window.addEventListener('appinstalled', listo);

  if (esIOS && !dentroDeApp) {
    ios.hidden = false;
    tarjeta.hidden = false;
  }
}
