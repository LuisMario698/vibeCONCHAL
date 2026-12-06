/**
 * El paso 2 de «Mi pedido» («¿Cómo lo quieres?») y la vista «listo». Se baja aparte (app.ts lo carga con import()
 * al tocar «Continuar» o la burbuja, o en un momento libre después del primer «Agregar»), así la primera carga de la
 * carta no paga por él. Sin señal también está: el service worker guarda todos los .js del sitio.
 *
 * - Tres tipos de pedido (radios de verdad): comer aquí (mesa del QR, opcional), para llevar (nombre y cuándo) y a
 *   domicilio (dirección, ubicación opcional y forma de pago). Solo los que dice negocio.json → "pedidos".
 * - «Enviar pedido por WhatsApp» es un <a href> real (en el iPhone abre la app); antes de navegar se valida: los
 *   errores se marcan en cada campo (aria-invalid y su mensaje), en el renglón del pie y en voz alta, y el foco va al
 *   primero. Sin errores, se guardan los datos del cliente (en su teléfono) y la hoja pasa a «listo».
 * - El mensaje va siempre en español (logica/whatsapp.ts). Lo que se guarda y cómo: logica/cliente.ts.
 * - Con el teclado del iPhone arriba, la hoja sube con él (visualViewport) y el pie se queda en lo indispensable.
 */
import type { Ctx, UI, Promo } from './pedido-tipos.ts';
import { validar, listaFaltantes, horasDisponibles, folioNuevo, sanearFolio, firma, datosVacios, cercaDelCierre, DE_FORMATO, type Tipo, type Pago, type DatosPedido, type Campo, type ClaveError, type Falta } from './logica/pedido.ts';
import { recortarParaUrl, type DatosMensaje } from './logica/whatsapp.ts';
import { saludoBurbuja } from './logica/enlace.ts';
import { leerCliente, escribirCliente, CLAVE_CLIENTE, MAX_CLIENTE } from './logica/cliente.ts';
import { estadoHorario, horaEnZona, formatoHora, cuandoAbre, type Estado } from './logica/tiempo.ts';
import { formatoPrecio } from './logica/comanda.ts';
import { numeroLegible } from './logica/numero.ts';
import { cifra, reducido } from './movimiento.ts';
import { cambioDeVista, entrarListo, entrarPanel, temblar, aparecer, cambiarRenglon, seguirAlto } from './movimiento-pedido.ts';

/* ---------- íconos (de línea, 24 × 24, con el color del texto) ---------- */
const svg = (d: string, clase = '') => `<svg viewBox="0 0 24 24"${clase ? ` class="${clase}"` : ''} aria-hidden="true">${d}</svg>`;
const I = {
  // (cubiertos: Lucide «utensils», ISC)
  aqui: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
  llevar: '<path d="M5.5 8.5h13l-1 12h-11l-1-12Z"/><path d="M9 8.5V7a3 3 0 0 1 6 0v1.5"/>',
  domicilio: '<path d="m3.5 11 8.5-7 8.5 7"/><path d="M6 9.5V20h12V9.5"/><path d="M10 20v-5.5h4V20"/>',
  ok: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  reloj: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6v.1"/>',
  pin: '<path d="M12 21s-6.5-5.8-6.5-11a6.5 6.5 0 0 1 13 0c0 5.2-6.5 11-6.5 11Z"/><circle cx="12" cy="10" r="2.4"/>',
  moto: '<circle cx="6" cy="17" r="2.6"/><circle cx="18" cy="17" r="2.6"/><path d="M8.6 17h6.8M14.5 6.5h2.3l2.6 8M4.5 13.5 7 10h6.5l1.5 4.5M4 10h4"/>',
  candado: '<rect x="5" y="10.5" width="14" height="10" rx="2.2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
  copiar: '<rect x="9" y="9" width="11" height="11" rx="2.2"/><path d="M5.5 15H5a1.5 1.5 0 0 1-1.5-1.5v-8A1.5 1.5 0 0 1 5 4h8a1.5 1.5 0 0 1 1.5 1.5V6"/>',
  flecha: '<path d="M4.5 12h15M13.5 6l6 6-6 6"/>',
};
const WA = '<svg class="wa-g" aria-hidden="true" focusable="false"><use href="#i-wa"/></svg>';

const CAMPOS_GUARDABLES = ['nombre', 'calle', 'colonia', 'refs'] as const;
/** Lo que se dice en «Faltan 2 datos: tu nombre y la colonia». */
const CORTO: Record<Campo, 'lTipo' | 'lNombre' | 'lMesa' | 'lCalle' | 'lColonia' | 'lHora' | 'lPago' | 'lCambio'> = {
  tipo: 'lTipo', nombre: 'lNombre', mesa: 'lMesa', calle: 'lCalle', colonia: 'lColonia', hora: 'lHora', pago: 'lPago', cambio: 'lCambio',
};
const MAXIMO: Partial<Record<Campo | 'refs', number>> = { nombre: MAX_CLIENTE.nombre, calle: MAX_CLIENTE.calle, colonia: MAX_CLIENTE.colonia, refs: MAX_CLIENTE.refs, mesa: 3, cambio: 6 };

export function crear(ctx: Ctx): UI {
  const { D, t, esc } = ctx;
  const P = D.pedidos;
  const root = document.documentElement;
  const dlg = document.getElementById('pedido') as HTMLDialogElement;
  const body = dlg.querySelector<HTMLElement>('#pedidoBody') as HTMLElement;
  const foot = dlg.querySelector<HTMLElement>('#pedidoFoot') as HTMLElement;
  const q = <E extends Element = HTMLElement>(sel: string, r: ParentNode = dlg) => r.querySelector<E>(sel);
  const etiquetasDe = new Map(D.platillos.map((p) => [p.id, p.etiquetas]));

  const S = {
    tipo: null as Tipo | null,
    /** ya se puso el tipo por defecto (la primera vez que se abre el paso 2 en esta página) */
    iniciado: false,
    datos: datosVacios(),
    ubic: null as { lat: number; lng: number } | null,
    ubicando: false,
    ubicFallo: false,
    errores: new Map<Campo, ClaveError>(),
    enviado: null as { folio: string; firma: string } | null,
    copiaManual: false,
    /** tocó «Olvidar mis datos»: no se vuelve a guardar nada hasta el próximo envío */
    olvidado: false,
    /** número de intento de «Usar mi ubicación» (una respuesta que llega tarde de un intento viejo se ignora) */
    intentoUbic: 0,
  };
  // lo que ya se mandó con este folio (guardado con la comanda: el iPhone a veces recarga la página al volver de
  // WhatsApp, y aun así un cambio sale «actualizado»)
  {
    const c = ctx.comanda();
    const f = sanearFolio(c.folio);
    if (f && c.enviado) S.enviado = { folio: f, firma: c.enviado };
  }

  /* ---------- datos guardados ---------- */
  function leerGuardado(): void {
    let txt: string | null = null;
    try { txt = localStorage.getItem(CLAVE_CLIENTE); } catch { /* modo privado */ }
    const r = leerCliente(txt);
    if (r.borrar) { try { localStorage.removeItem(CLAVE_CLIENTE); } catch { /* modo privado */ } }
    const c = r.cliente;
    if (!c) return;
    Object.assign(S.datos, { nombre: c.nombre, calle: c.calle, colonia: c.colonia, refs: c.refs });
    if (c.pago && P.pagos.includes(c.pago)) S.datos.pago = c.pago;
    guardadoTipo = c.tipo && P.tipos.includes(c.tipo) ? c.tipo : null;
  }
  let guardadoTipo: Tipo | null = null;
  leerGuardado();
  if (P.pagos.length === 1) S.datos.pago = P.pagos[0] ?? '';
  let temporizadorGuardar = 0;
  function guardar(ya = false): void {
    clearTimeout(temporizadorGuardar);
    if (S.olvidado) return;
    const ir = () => {
      try { localStorage.setItem(CLAVE_CLIENTE, escribirCliente({ ...S.datos, tipo: S.tipo, pago: S.datos.pago || null })); } catch { /* modo privado */ }
    };
    if (ya) ir(); else temporizadorGuardar = window.setTimeout(ir, 400);
  }

  /* ---------- horario y cuentas ---------- */
  function horario(): { estado: Estado; cerrado: boolean; apertura: string | null; cierre: string | null; horas: string[] } {
    const ahora = horaEnZona(new Date(), D.zona);
    const estado = estadoHorario(D.horario, ahora);
    const cerrado = !estado.abierto && estado.abre !== null;
    return {
      estado, cerrado, apertura: !estado.abierto && estado.abre ? estado.abre : null,
      cierre: cercaDelCierre(estado, ahora, P.llevar.tiempo), horas: horasDisponibles(D.horario, ahora, P.llevar.tiempo),
    };
  }
  const pagoElegido = (): Pago | '' => (P.pagos.length === 1 ? P.pagos[0] ?? '' : S.datos.pago);
  function folio(): string {
    const c = ctx.comanda();
    const f = sanearFolio(c.folio);
    if (f) return f;
    c.folio = folioNuevo();
    ctx.guardar();
    return c.folio;
  }
  function firmaActual(): string {
    const d = S.datos;
    const datos = S.tipo === 'aqui' ? [d.mesa, d.nombre] : S.tipo === 'llevar' ? [d.nombre, d.cuando, d.hora] : [d.nombre, d.calle, d.colonia, d.refs, pagoElegido(), d.cambio];
    return firma([ctx.lineas().map((l) => [l.clave, l.cantidad, l.nota]), S.tipo, datos, S.tipo === 'domicilio' ? S.ubic : null]);
  }
  /** «alitas» (o «wings»): el nombre de la promo sin el «2×1». */
  function nombrePromo(p: Promo, l: 'es' | 'en'): string {
    const s = p.titulo[l].replace(/\s*2×1\s*|2-for-1\s*/gi, ' ').trim();
    return l === 'es' ? s.charAt(0).toLowerCase() + s.slice(1) : s;
  }
  const hayPromo = (): Promo | null => { const p = ctx.promo(); return p && ctx.lineas().some((l) => l.id === p.platillo) ? p : null; };

  function mensaje(): { texto: string; url: string; recortado: boolean } | null {
    if (!S.tipo) return null;
    const h = horario();
    const promo = hayPromo();
    const lineas = ctx.lineas().map((l) => ({
      cantidad: l.cantidad, nombre: ctx.nombre(l.id, 'es'), opciones: ctx.opciones(l.sel, 'es'), precio: l.precio, nota: l.nota,
      encargo: (etiquetasDe.get(l.id) ?? []).includes('encargo'),
    }));
    const m: DatosMensaje = {
      folio: folio(),
      actualizado: !!S.enviado && S.enviado.folio === folio() && S.enviado.firma !== firmaActual(),
      tipo: S.tipo,
      datos: { ...S.datos, pago: pagoElegido() },
      ubic: S.tipo === 'domicilio' ? S.ubic : null,
      lineas,
      promo: promo ? { aqui: promo.mesero, fuera: nombrePromo(promo, 'es') } : null,
      encargo: lineas.some((l) => l.encargo),
      total: ctx.total(),
      cerrado: h.cerrado,
      apertura: h.apertura ? formatoHora(h.apertura, 'es') : null,
      cierre: h.cierre ? formatoHora(h.cierre, 'es') : null,
      tiempo: P.llevar.tiempo,
      envio: P.domicilio.costo,
      demo: D.demo,
    };
    return recortarParaUrl(m, ctx.numero());
  }

  /* ---------- paso 2: lo que se pinta ---------- */
  const NOMBRE_TIPO: Record<Tipo, 'tipoAqui' | 'tipoLlevar' | 'tipoDom'> = { aqui: 'tipoAqui', llevar: 'tipoLlevar', domicilio: 'tipoDom' };
  const SUB_TIPO: Record<Tipo, 'tipoAquiSub' | 'tipoLlevarSub' | 'tipoDomSub'> = { aqui: 'tipoAquiSub', llevar: 'tipoLlevarSub', domicilio: 'tipoDomSub' };
  const valor = (s: string) => esc(s);
  const opcional = () => ` <span class="opc">${esc(t('opcional'))}</span>`;
  function errHtml(campo: Campo): string {
    const k = S.errores.get(campo);
    if (!k) return '';
    const id = campo === 'tipo' ? 'tipoErr' : `pd-${campo}-err`;
    const tot = ctx.total();
    return `<p class="err" id="${id}">${esc(t(k, { m: tot === null ? '' : formatoPrecio(tot) }))}</p>`;
  }
  /** Un campo de texto con su etiqueta, su ayuda y su error. */
  function campo(c: Campo | 'refs', o: { lbl: string; opc?: boolean; ayuda?: string; ac: string; ek: 'next' | 'done'; ph?: string; area?: boolean; modo?: string }): string {
    const v = (S.datos as unknown as Record<string, string>)[c] ?? '';
    const err = c !== 'refs' && S.errores.has(c);
    const desc = [o.ayuda ? `pd-${c}-ayuda` : '', err ? `pd-${c}-err` : ''].filter(Boolean).join(' ');
    const attrs = `id="pd-${c}" class="campo-in" name="${c}" data-campo="${c}" autocomplete="${o.ac}" enterkeyhint="${o.ek}" maxlength="${MAXIMO[c] ?? 80}"` +
      `${o.ph ? ` placeholder="${esc(o.ph)}"` : ''}${o.modo ? ` inputmode="${o.modo}"` : ''}${desc ? ` aria-describedby="${desc}"` : ''}${err ? ' aria-invalid="true"' : ''}` +
      `${c === 'nombre' || c === 'calle' || c === 'colonia' ? ' autocapitalize="words"' : ''}`;
    return `<div class="campo"><label class="lbl" for="pd-${c}">${esc(o.lbl)}${o.opc ? opcional() : ''}</label>` +
      (o.area ? `<textarea ${attrs} rows="1">${valor(v)}</textarea>` : `<input ${attrs} type="text" value="${valor(v)}">`) +
      (o.ayuda ? `<p class="ayuda" id="pd-${c}-ayuda">${esc(o.ayuda)}</p>` : '') + (c !== 'refs' ? errHtml(c) : '') + '</div>';
  }
  function op(name: string, value: string, b: string, small: string, marcado: boolean): string {
    const err = S.errores.has(name as Campo);
    return `<label class="op"><input type="radio" class="op-in" name="${name}" value="${value}"${marcado ? ' checked' : ''}${err ? ' aria-invalid="true"' : ''}>` +
      `<span class="op-c" aria-hidden="true"></span><span class="op-t"><b>${esc(b)}</b>${small ? `<small>${esc(small)}</small>` : ''}</span></label>`;
  }

  function tiposHtml(): string {
    const lista = P.tipos;
    if (lista.length === 1) {
      const k = lista[0] as Tipo;
      return `<p class="tipo-unico">${svg(I[k])}${esc(t(NOMBRE_TIPO[k]))}</p>`;
    }
    const mesa = ctx.mesaQr();
    const err = S.errores.has('tipo');
    const describe = err ? 'tipoErr' : S.tipo ? '' : 'tipoAyuda';
    let h = `<fieldset class="tipos${err ? ' mal' : ''}" id="pd-tipo"${describe ? ` aria-describedby="${describe}"` : ''}>` +
      `<legend class="sr">${esc(t('tipoLegend'))}</legend><div class="tipos-g" style="--n:${lista.length}">`;
    for (const k of lista) {
      const sub = k === 'aqui' && mesa ? `<small class="con-mesa">${esc(t('mesa', { m: mesa }))}</small>` : `<small>${esc(t(SUB_TIPO[k]))}</small>`;
      h += `<label class="tipo"><input type="radio" class="tipo-in" name="tipo" value="${k}"${S.tipo === k ? ' checked' : ''}${err ? ' aria-invalid="true"' : ''}>` +
        `<span class="tipo-i" aria-hidden="true">${svg(I[k])}${svg(I[k])}</span><b>${esc(t(NOMBRE_TIPO[k]))}</b>${sub}` +
        `<span class="tipo-ok" aria-hidden="true">${svg(I.ok)}</span></label>`;
    }
    h += '</div>';
    if (!S.tipo && !err) h += `<p class="ayuda" id="tipoAyuda">${esc(t('tipoAyuda'))}</p>`;
    return h + errHtml('tipo') + '</fieldset>';
  }

  function promoFuera(): string {
    const p = hayPromo();
    return p ? `<p class="promo-note"><span class="tag tag--promo">2×1</span><span>${esc(t('promoSoloLocal', { d: nombrePromo(p, ctx.lang()) }))}</span></p>` : '';
  }
  function cuandoHtml(h: ReturnType<typeof horario>): string {
    const [a, b] = P.llevar.tiempo;
    const pronto = h.cerrado && h.apertura && h.estado.abierto === false
      ? op('cuando', 'pronto', t('cuandoAbran'), t('cuandoAbranSub', { cuando: cuandoAbre(h.estado as { cuando: 'hoy' | 'manana' | number }, ctx.lang()), h: formatoHora(h.apertura, ctx.lang()), a, b }), S.datos.cuando === 'pronto')
      : op('cuando', 'pronto', t('pronto'), t('listoEn', { a, b }), S.datos.cuando === 'pronto');
    let x = `<fieldset class="ops" id="pd-cuando"><legend class="lbl">${esc(t('cuandoLbl'))}</legend>${pronto}`;
    if (h.horas.length) {
      x += op('cuando', 'hora', t('aHora'), t('rangoHoy', { a: formatoHora(h.horas[0] ?? '', ctx.lang()), c: formatoHora(h.horas.at(-1) ?? '', ctx.lang()) }), S.datos.cuando === 'hora');
      if (S.datos.cuando === 'hora') x += horaHtml(h.horas);
    }
    return x + '</fieldset>';
  }
  function horaHtml(horas: string[]): string {
    if (!horas.includes(S.datos.hora)) S.datos.hora = horas[0] ?? '';
    const err = S.errores.has('hora');
    return `<div class="campo anidado" id="pd-hora-c"><label class="lbl" for="pd-hora">${esc(t('horaLbl'))}</label>` +
      `<select id="pd-hora" class="campo-in" data-campo="hora"${err ? ' aria-invalid="true" aria-describedby="pd-hora-err"' : ''}>` +
      horas.map((x) => `<option value="${x}"${x === S.datos.hora ? ' selected' : ''}>${esc(formatoHora(x, ctx.lang()))}</option>`).join('') +
      `</select>${errHtml('hora')}</div>`;
  }
  function cambioHtml(): string {
    const err = S.errores.has('cambio');
    return `<div class="campo anidado" id="pd-cambio-c"><label class="lbl" for="pd-cambio">${esc(t('cambioLbl'))}${opcional()}</label>` +
      `<div class="prefijo"><span aria-hidden="true">$</span><input id="pd-cambio" class="campo-in" type="text" data-campo="cambio" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="off" enterkeyhint="done"` +
      ` value="${valor(S.datos.cambio)}" aria-describedby="pd-cambio-ayuda${err ? ' pd-cambio-err' : ''}"${err ? ' aria-invalid="true"' : ''}></div>` +
      `<p class="ayuda" id="pd-cambio-ayuda">${esc(t('cambioAyuda'))}</p>${errHtml('cambio')}</div>`;
  }
  function pagosHtml(): string {
    const err = S.errores.has('pago');
    const SUB: Record<Pago, ['pagoEfe' | 'pagoTar' | 'pagoTra', 'pagoEfeSub' | 'pagoTarSub' | 'pagoTraSub']> = {
      efectivo: ['pagoEfe', 'pagoEfeSub'], tarjeta: ['pagoTar', 'pagoTarSub'], transferencia: ['pagoTra', 'pagoTraSub'],
    };
    let x = `<fieldset class="ops pagos${err ? ' mal' : ''}" id="pd-pago"${err ? ' aria-describedby="pd-pago-err"' : ''}><legend class="lbl">${esc(t('pagoLbl'))}</legend>`;
    for (const p of P.pagos) {
      x += op('pago', p, t(SUB[p][0]), t(SUB[p][1]), pagoElegido() === p);
      if (p === 'efectivo' && pagoElegido() === 'efectivo') x += cambioHtml();
    }
    return x + errHtml('pago') + '</fieldset>';
  }
  function ubicHtml(): string {
    if (S.ubic) {
      return `<div class="ubic"><div class="ubic-ok">${svg(I.ok)}<span>${esc(t('ubicOk'))}<small>${esc(t('ubicOkSub'))}</small></span>` +
        `<button type="button" class="txtbtn" data-act="ubic-quitar">${esc(t('quitar'))}</button></div></div>`;
    }
    return `<div class="ubic"><button type="button" class="btn-mini" data-act="ubic"${S.ubicando ? ' aria-busy="true" disabled' : ''}>${svg(I.pin)}${esc(t(S.ubicando ? 'ubicBuscando' : 'ubicBtn'))}</button>` +
      (S.ubicFallo ? `<p class="ubic-fallo">${esc(t('ubicFallo'))}</p>` : '') + '</div>';
  }
  function envioHtml(): string {
    const { costo, minimo, zona } = P.domicilio;
    let x = `<div class="caja" id="pd-envio">${svg(I.moto)}<span>`;
    if (costo === null && minimo === null && zona === null) {
      x += `<b>${esc(t('envioConfirma'))}</b><span class="linea2">${esc(t('envioConfirmaSub'))}</span>`;
    } else {
      const partes = [costo !== null ? t('envioCosto', { c: formatoPrecio(costo) }) : '', minimo !== null ? t('envioMinimo', { m: formatoPrecio(minimo) }) : '', zona ?? ''].filter(Boolean);
      if (costo === null || minimo === null || zona === null) partes.push(t('envioResto'));
      x += `<b>${esc(partes.join(' · '))}</b>`;
      const tot = ctx.total();
      if (minimo !== null && tot !== null && tot < minimo) x += `<span class="linea2">${esc(t('faltaMinimo', { m: formatoPrecio(minimo - tot) }))}</span>`;
    }
    return x + '</span></div>';
  }
  /** Abierto, pero lo que se pide ahora quedaría listo al cierre: que lo confirme por WhatsApp. */
  function cierreHtml(h: ReturnType<typeof horario>): string {
    if (!h.cierre) return '';
    return `<div class="cerrado cerca" id="pd-cierre">${svg(I.reloj)}<p><b>${esc(t('cierraTit', { h: formatoHora(h.cierre, ctx.lang()) }))}</b>` +
      `<span>${esc(t('cierraSub'))}</span></p></div>`;
  }
  function panelHtml(): string {
    const h = horario();
    let x = '';
    if (S.tipo === 'aqui') {
      const qr = !!ctx.mesaQr();
      const err = S.errores.has('mesa');
      x += `<div class="mesa-c"><div class="mesa-bloque"><label class="lbl" for="pd-mesa">${esc(t('mesaLbl'))}</label>` +
        `<input id="pd-mesa" class="mesa-in" type="text" data-campo="mesa" inputmode="numeric" pattern="[0-9]*" maxlength="3" autocomplete="off" enterkeyhint="next"` +
        ` value="${valor(S.datos.mesa)}" aria-describedby="pd-mesa-ayuda${err ? ' pd-mesa-err' : ''}"${err ? ' aria-invalid="true"' : ''}>` +
        `<p id="pd-mesa-ayuda">${esc(t(qr ? 'mesaQr' : 'mesaSinQr'))}</p></div>${errHtml('mesa')}</div>`;
      x += campo('nombre', { lbl: t('nombreLbl'), opc: true, ayuda: t('nombreAquiAyuda'), ac: 'given-name', ek: 'done' });
      x += `<p class="caja">${svg(I.info)}<span>${esc(t('aquiInfo'))}</span></p>`;
      const p = hayPromo();
      if (p) x += `<p class="promo-note"><span class="tag tag--promo">2×1</span><span>${esc(p.pedido[ctx.lang()])}</span></p>`;
    } else if (S.tipo === 'llevar') {
      x += cierreHtml(h);
      x += campo('nombre', { lbl: t('nombreLbl'), ayuda: t('nombreLlevarAyuda'), ac: 'name', ek: 'done' });
      x += cuandoHtml(h);
      const dir = D.direccion;
      x += `<p class="caja">${svg(I.pin)}<span>${t('recoges', { dir: `<b>${esc(`${dir.calle}, ${dir.colonia}`)}</b>, ${esc(dir.ciudad)}` })}</span></p>`;
      x += promoFuera();
    } else if (S.tipo === 'domicilio') {
      x += cierreHtml(h);
      x += campo('nombre', { lbl: t('nombreLbl'), ac: 'name', ek: 'next' });
      x += campo('calle', { lbl: t('calleLbl'), ph: t('callePh'), ac: 'address-line1', ek: 'next' });
      x += campo('colonia', { lbl: t('coloniaLbl'), ac: 'address-level3', ek: 'next' });
      x += campo('refs', { lbl: t('refsLbl'), opc: true, ph: t('refsPh'), ac: 'off', ek: 'done', area: true });
      x += ubicHtml();
      x += pagosHtml();
      x += envioHtml();
      x += promoFuera();
    }
    if (S.tipo === 'llevar' || S.tipo === 'domicilio') {
      x += `<p class="guardado">${svg(I.candado)}<span>${esc(t('guardadoNota'))}</span><button type="button" class="txtbtn" data-act="olvidar">${esc(t('olvidar'))}</button></p>`;
    }
    if (D.demo) {
      const n = ctx.numeroPrueba();
      if (n) x += `<p class="demo-wa">${esc(t('demoWaNum', { n: numeroLegible(n) }))}</p>`;
      else if (!D.whatsapp) x += `<p class="demo-wa">${esc(t('demoWaElige'))}</p>`;
    }
    return `<div class="datos" id="pd-datos" data-tipo="${S.tipo ?? ''}">${x}</div>`;
  }

  function renderP2(): void {
    folio();
    const h = horario();
    let x = '<div class="p2">';
    if (h.cerrado && h.apertura) {
      x += `<div class="cerrado" role="status">${svg(I.reloj)}<p><b>${esc(t('cerradoTit', { cuando: cuandoAbre(h.estado as { cuando: 'hoy' | 'manana' | number }, ctx.lang()), h: formatoHora(h.apertura, ctx.lang()) }))}</b>` +
        `<span>${esc(t('cerradoSub'))}</span></p></div>`;
    }
    x += tiposHtml() + panelHtml() + (S.copiaManual && ultimoCopia ? copiaHtml(ultimoCopia) : '') + '</div>';
    body.innerHTML = x;
    pieP2();
    crecerAreas();
    medirPie();
  }

  function contextoTexto(): { txt: string; mal: boolean } {
    if (S.errores.size) {
      const lista = listaFaltantes([...S.errores.keys()].map((c) => t(CORTO[c])), t('y'));
      const n = S.errores.size;
      // («Falta un dato: la mesa» se lee raro si la mesa sí se escribió, solo que con una letra)
      const faltan = [...S.errores.values()].some((k) => !DE_FORMATO.has(k));
      const formato = [...S.errores.values()].some((k) => DE_FORMATO.has(k));
      const txt = !formato ? (n === 1 ? t('falta1', { lista }) : t('faltaN', { n, lista })) : !faltan || n === 1 ? t('revisa1', { lista }) : t('revisaN', { n, lista });
      return { txt, mal: true };
    }
    if (!S.tipo) return { txt: t('ctxElige'), mal: false };
    if (S.tipo === 'aqui') return { txt: S.datos.mesa.trim() ? t('ctxAquiMesa', { n: S.datos.mesa.trim() }) : t('tipoAqui'), mal: false };
    if (S.tipo === 'domicilio') return { txt: t('ctxDom'), mal: false };
    const h = horario();
    if (S.datos.cuando === 'hora' && h.horas.includes(S.datos.hora)) return { txt: t('ctxLlevarHora', { h: formatoHora(S.datos.hora, ctx.lang()) }), mal: false };
    if (h.cerrado && h.apertura) return { txt: `${t('tipoLlevar')} · ${t('ctxCuandoAbran', { h: formatoHora(h.apertura, ctx.lang()) })}`, mal: false };
    return { txt: t('ctxLlevarPronto'), mal: false };
  }

  let totalVisto = '';
  /** `animarCtx`: el renglón de contexto cambia con su movimiento (si no, ya con el texto nuevo). */
  function pieP2(animarCtx = false): void {
    const ctxViejo = animarCtx ? q('.contexto', foot) : null;
    const n = ctx.count();
    const tot = ctx.total();
    const lineas = ctx.lineas();
    const minis = lineas.slice(0, 3).map((l) => ctx.foto(l.id, '32px', 'mini')).join('');
    const costo = P.domicilio.costo;
    const envio = S.tipo === 'domicilio' ? `<small>${esc(costo !== null ? `${t('masEnvio')} ${formatoPrecio(costo)}` : t('masEnvio'))}</small>` : '';
    const c = ctxViejo ? { txt: ctxViejo.textContent ?? '', mal: ctxViejo.classList.contains('mal') } : contextoTexto();
    const m = mensaje();
    let x = `<div class="resumen"><span class="minis" aria-hidden="true">${minis}</span><span class="res-n">${esc(ctx.articulos(n))}</span>` +
      `<button type="button" class="txtbtn" data-act="ver" aria-label="${esc(t('verPedido'))}">${esc(t('view'))}</button>` +
      `<span class="res-t"><strong id="pdTotal">${tot === null ? '' : esc(formatoPrecio(tot))}</strong>${envio}</span></div>` +
      `<p class="contexto${c.mal ? ' mal' : ''}" aria-hidden="true">${esc(c.txt)}</p>` +
      `<a class="btn wa-btn" id="waEnviar" href="${esc(m?.url ?? saludoBurbuja(ctx.numero()))}" target="_blank" rel="noopener">` +
      `<span class="wa-disco" aria-hidden="true">${WA}</span><span><span class="wa-largo">${esc(t('waBtn'))}</span><span class="wa-corto">${esc(t('waBtnCorto'))}</span>` +
      `<span class="wa-mini">${esc(t('waBtnMini'))}</span><span class="wa-total">${tot === null ? '' : ` · ${esc(formatoPrecio(tot))}`}</span></span>${svg(I.flecha, 'wa-flecha')}</a>`;
    const alt: string[] = [];
    if (S.tipo === 'aqui') alt.push(`<button type="button" class="txtbtn" data-act="waiter">${esc(t('oMesero'))}</button>`);
    if (m?.recortado) alt.push(`<button type="button" class="txtbtn" data-act="copiar">${esc(t('copiar'))}</button>`);
    if (alt.length) x += `<div class="pie-alt">${alt.join('')}</div>`;
    foot.innerHTML = x;
    ctx.wireImages(foot);
    const strong = q('#pdTotal', foot);
    if (strong && totalVisto && totalVisto !== strong.textContent) { strong.dataset['visto'] = totalVisto; cifra(strong, strong.textContent ?? ''); }
    totalVisto = strong?.textContent ?? '';
    if (ctxViejo) contexto();
  }
  /** Lo del pie que cambia al escribir: el renglón de contexto y el enlace (con un respiro de 120 ms). */
  let temporizadorEnlace = 0;
  function enlaceYa(): void {
    clearTimeout(temporizadorEnlace);
    const a = q<HTMLAnchorElement>('#waEnviar');
    const m = mensaje();
    if (a) a.href = m?.url ?? saludoBurbuja(ctx.numero());
  }
  function enlaceLuego(): void {
    clearTimeout(temporizadorEnlace);
    temporizadorEnlace = window.setTimeout(enlaceYa, 120);
  }
  function contexto(): void {
    const el = q('.contexto', foot);
    if (!el) return;
    const c = contextoTexto();
    if (el.textContent === c.txt && el.classList.contains('mal') === c.mal) return;
    cambiarRenglon(el, () => { el.textContent = c.txt; el.classList.toggle('mal', c.mal); });
  }

  /* ---------- errores ---------- */
  /** El elemento que recibe el foco por cada campo con error. */
  function elDe(c: Campo): HTMLElement | null {
    if (c === 'tipo') return q('input[name="tipo"]:checked') ?? q('input[name="tipo"]');
    if (c === 'pago') return q('input[name="pago"]:checked') ?? q('input[name="pago"]');
    return q(`#pd-${c}`);
  }
  /** Pone o quita las marcas de error de cada campo (sin volver a pintar lo que se escribe). */
  function marcar(): void {
    const todos: Campo[] = ['tipo', 'nombre', 'mesa', 'calle', 'colonia', 'hora', 'pago', 'cambio'];
    for (const c of todos) {
      const mal = S.errores.has(c);
      const id = c === 'tipo' ? 'tipoErr' : `pd-${c}-err`;
      const viejo = document.getElementById(id);
      if (c === 'tipo' || c === 'pago') {
        const fs = q(c === 'tipo' ? '#pd-tipo' : '#pd-pago');
        if (!fs) continue;
        fs.classList.toggle('mal', mal);
        fs.querySelectorAll(`input[name="${c}"]`).forEach((r) => { if (mal) r.setAttribute('aria-invalid', 'true'); else r.removeAttribute('aria-invalid'); });
        if (c === 'tipo') { q('#tipoAyuda')?.remove(); if (!mal && !S.tipo) fs.querySelector('.tipos-g')?.insertAdjacentHTML('afterend', `<p class="ayuda" id="tipoAyuda">${esc(t('tipoAyuda'))}</p>`); }
        const describe = mal ? id : c === 'tipo' && !S.tipo ? 'tipoAyuda' : '';
        if (describe) fs.setAttribute('aria-describedby', describe); else fs.removeAttribute('aria-describedby');
        if (viejo && !mal) viejo.remove();
        if (mal) {
          const nuevo = errHtml(c);
          if (viejo) viejo.outerHTML = nuevo; else { fs.insertAdjacentHTML('beforeend', nuevo); aparecer(document.getElementById(id)); }
        }
        continue;
      }
      const el = q(`#pd-${c}`);
      if (!el) continue;
      const desc = (el.getAttribute('aria-describedby') ?? '').split(' ').filter((x) => x && x !== id);
      if (mal) { el.setAttribute('aria-invalid', 'true'); desc.push(id); } else el.removeAttribute('aria-invalid');
      if (desc.length) el.setAttribute('aria-describedby', desc.join(' ')); else el.removeAttribute('aria-describedby');
      if (viejo && !mal) viejo.remove();
      if (mal) {
        const nuevo = errHtml(c);
        if (viejo) viejo.outerHTML = nuevo;
        else {
          const ancla = c === 'mesa' ? q('.mesa-bloque') : el.closest('.prefijo') ?? q(`#pd-${c}-ayuda`) ?? el;
          ancla?.insertAdjacentHTML('afterend', nuevo);
          aparecer(document.getElementById(id));
        }
      }
    }
    contexto();
  }
  function faltas(): Falta[] {
    return validar({ tipo: S.tipo, datos: { ...S.datos, pago: pagoElegido() }, total: ctx.total(), tipos: P.tipos, pagos: P.pagos, horas: horario().horas });
  }
  function mostrarErrores(f: Falta[]): void {
    S.errores = new Map(f.map((x) => [x.campo, x.clave]));
    marcar();
    ctx.announce(contextoTexto().txt);
    const primero = f[0] ? elDe(f[0].campo) : null;
    if (!primero) return;
    primero.focus({ preventScroll: true });
    primero.scrollIntoView({ block: 'center', behavior: reducido() ? 'auto' : 'smooth' });
    const f0 = f[0];
    temblar(f0?.campo === 'tipo' ? q('.tipos-g') : f0?.campo === 'pago' ? q('#pd-pago') : primero.closest('.mesa-bloque, .prefijo') ?? primero);
  }

  /* ---------- listo ---------- */
  /** lo que se mandó (el enlace y el texto completo): «Intentar de nuevo», la vista previa y «Copiar» en «listo» */
  let ultimo: { texto: string; url: string } | null = null;
  /** lo último que se quiso copiar a mano (cuando no hay portapapeles) */
  let ultimoCopia = '';
  const copiaHtml = (texto: string) => `<div class="copia-a-mano"><p class="ayuda">${esc(t('copiarFallo'))}</p><textarea readonly aria-label="${esc(t('copiar'))}">${esc(texto)}</textarea></div>`;
  /** *negritas* → <b> y _cursivas_ → <i>, con todo lo demás escapado (la vista previa del mensaje). */
  const formato = (s: string) => esc(s).replace(/\*([^*\n]+)\*/g, '<b>$1</b>').replace(/(^|\s)_([^_\n]+)_(?=\s|$)/gm, '$1<i>$2</i>');
  function renderListo(): void {
    // (al volver a pintar, por ejemplo al cambiar de idioma, va lo que se mandó: armarlo otra vez quitaría el
    // «actualizado», porque la firma ya es la de lo enviado)
    if (!ultimo) { const m = mensaje(); if (m) ultimo = { texto: m.texto, url: m.url }; }
    const u = ultimo ?? { texto: '', url: saludoBurbuja(ctx.numero()) };
    const f = folio();
    const tot = ctx.total();
    const tipo = S.tipo ? t(NOMBRE_TIPO[S.tipo]) : '';
    body.innerHTML = '<div class="listo">' +
      `<div class="listo-disco" aria-hidden="true">${WA}<i>${svg(I.ok)}</i></div>` +
      `<h2 class="serif" id="listoTit" tabindex="-1">${esc(t('listoTit'))}</h2>` +
      `<p class="listo-sub">${formato(t('listoSub'))}</p>` +
      `<p class="folio"><span class="kicker">${esc(t('folio'))}</span><b>${f}</b><span>· ${esc(tipo)}${tot === null ? '' : ` · ${esc(formatoPrecio(tot))}`}</span></p>` +
      `<div class="no-abrio"><p>${esc(t('noAbrio'))}</p><div class="dos">` +
      `<a class="btn btn--linea" id="waOtraVez" href="${esc(u.url)}" target="_blank" rel="noopener">${WA}<span class="largo">${esc(t('reintentar'))}</span><span class="corto">${esc(t('reintentarCorto'))}</span></a>` +
      `<button type="button" class="btn btn--linea" data-act="copiar" id="copiarBtn">${svg(I.copiar, 'i-copiar')}<span><span class="largo">${esc(t('copiar'))}</span><span class="corto">${esc(t('copiarCorto'))}</span></span></button></div>` +
      `<p class="ayuda">${esc(t('copiarAyuda'))}</p>` +
      (S.copiaManual ? copiaHtml(u.texto) : '') +
      `</div><details class="vista"><summary><span>${esc(t('asiVa'))}</span><span>#${f}</span></summary><div class="msj" lang="es">${formato(u.texto)}</div></details></div>`;
    pieListo();
  }
  function pieListo(): void {
    const act = (document.activeElement as HTMLElement | null)?.dataset?.['act'];
    foot.innerHTML = `<button type="button" class="btn" data-close>${esc(t('seguirViendo'))}</button>` +
      ctx.pieVaciar(`<button type="button" class="txtbtn" data-act="cambiar">${esc(t('cambiarAlgo'))}</button>`);
    if (act === 'clear') q<HTMLElement>('[data-act="clear-no"]', foot)?.focus();
    else if (act === 'clear-no') q<HTMLElement>('[data-act="clear"]', foot)?.focus();
  }

  /* ---------- copiar ---------- */
  function copiar(btn: HTMLElement): void {
    const texto = (ctx.paso() === 'listo' && ultimo ? ultimo : mensaje() ?? ultimo)?.texto ?? '';
    const listo = () => {
      const span = btn.querySelector('span') ?? btn;
      const antes = span.innerHTML;
      span.innerHTML = `${esc(t('copiado'))} ${svg(I.ok, 'i-copiar')}`;
      ctx.announce(t('copiadoLive'));
      setTimeout(() => { if (btn.isConnected) span.innerHTML = antes; }, 2000);
    };
    const respaldo = () => {
      // sin portapapeles (dentro de Instagram o Facebook, sin HTTPS): el copiado clásico con un textarea fuera de la
      // pantalla (dentro de la hoja: lo de afuera está inerte); si tampoco, el texto a la vista para copiarlo a mano
      const ta = document.createElement('textarea');
      ta.value = texto;
      ta.readOnly = true;
      // (16 px: con menos, el Safari del iPhone acerca la página al darle el foco)
      Object.assign(ta.style, { position: 'fixed', left: '-9999px', top: '0', opacity: '0', fontSize: '16px' });
      (q('.hoja-in') ?? dlg).append(ta);
      let ok = false;
      try {
        ta.select();
        ok = (document as unknown as { execCommand?: (c: string) => boolean }).execCommand?.('copy') === true;
      } catch { /* nada */ }
      ta.remove();
      btn.focus({ preventScroll: true });
      if (ok) { listo(); return; }
      S.copiaManual = true;
      ultimoCopia = texto;
      if (ctx.paso() === 'listo') renderListo();
      else {
        // en el paso 2 (el enlace va recortado): el texto completo al final de la hoja, para copiarlo a mano
        q('.copia-a-mano')?.remove();
        q('.p2')?.insertAdjacentHTML('beforeend', copiaHtml(texto));
      }
      const visible = q<HTMLTextAreaElement>('.copia-a-mano textarea');
      visible?.focus({ preventScroll: true });
      visible?.scrollIntoView({ block: 'nearest', behavior: reducido() ? 'auto' : 'smooth' });
      visible?.select();
      ctx.announce(t('copiarFallo'));
    };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(texto).then(listo, respaldo);
    else respaldo();
  }

  /* ---------- ubicación ---------- */
  let topeUbic = 0;
  function ubicar(): void {
    const geo = navigator.geolocation;
    const intento = ++S.intentoUbic;
    const vigente = () => intento === S.intentoUbic && S.ubicando;
    const fallo = () => {
      if (geo && !vigente()) return;
      clearTimeout(topeUbic);
      S.ubicando = false; S.ubicFallo = true; pintarUbic(); ctx.announce(t('ubicFallo'));
      if (S.tipo === 'domicilio' && ctx.paso() === 2) q<HTMLElement>('[data-act="ubic"]')?.focus();
    };
    if (!geo) { fallo(); return; }
    S.ubicando = true;
    S.ubicFallo = false;
    pintarUbic();
    // (el timeout de getCurrentPosition no corre mientras el permiso espera respuesta, y algunos navegadores dentro
    // de apps nunca contestan: sin este tope el botón se quedaría en «Buscando…»)
    clearTimeout(topeUbic);
    topeUbic = window.setTimeout(fallo, 15000);
    geo.getCurrentPosition((p) => {
      if (!vigente()) return;
      clearTimeout(topeUbic);
      S.ubicando = false;
      S.ubic = { lat: p.coords.latitude, lng: p.coords.longitude };
      pintarUbic();
      ctx.announce(t('ubicOk'));
      q<HTMLElement>('[data-act="ubic-quitar"]')?.focus();
      enlaceYa();
    }, fallo, { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
  }
  function pintarUbic(): void {
    const el = q('.ubic');
    if (el) el.outerHTML = ubicHtml();
  }

  /* ---------- teclado del iPhone ---------- */
  let vvEscucha = false;
  function teclado(): void {
    const vv = window.visualViewport;
    if (!vv || !dlg.open) return;
    const k = innerHeight - vv.height - vv.offsetTop;
    if (k > 80) {
      // (se mueve la hoja blanca y no el <dialog>: con el <dialog> transformado, el velo, que es fijo adentro de él,
      // se encogería a su caja y la carta se vería sin velo arriba de la hoja)
      dlg.style.setProperty('--teclado', `${-Math.round(k)}px`);
      dlg.style.setProperty('--hoja-max', `${Math.round(vv.height - 24)}px`);
      root.classList.add('teclado');
      const f = document.activeElement;
      if (f instanceof HTMLElement && dlg.contains(f) && f.matches('input, textarea, select')) f.scrollIntoView({ block: 'nearest' });
    } else soltarTeclado();
  }
  function soltarTeclado(): void {
    dlg.style.removeProperty('--teclado');
    dlg.style.removeProperty('--hoja-max');
    root.classList.remove('teclado');
  }
  function escucharTeclado(): void {
    const vv = window.visualViewport;
    if (vvEscucha || !vv) return;
    vvEscucha = true;
    vv.addEventListener('resize', teclado);
    vv.addEventListener('scroll', teclado);
  }
  function dejarTeclado(): void {
    const vv = window.visualViewport;
    if (vvEscucha && vv) { vv.removeEventListener('resize', teclado); vv.removeEventListener('scroll', teclado); }
    vvEscucha = false;
    soltarTeclado();
  }
  /** Lo que tapa el pie cuando la hoja entera hace scroll (pantallas bajitas): el margen al llevar un campo a la vista. */
  const obs = typeof ResizeObserver === 'function' ? new ResizeObserver(() => medirPie()) : null;
  obs?.observe(foot);
  function medirPie(): void {
    const encima = getComputedStyle(body).overflowY === 'visible';
    dlg.style.setProperty('--pie-alto', `${encima ? Math.round(foot.offsetHeight) : 0}px`);
  }
  /** Referencias crece hasta 3 renglones (donde no hay field-sizing: content). */
  function crecerAreas(): void {
    if (CSS.supports?.('field-sizing', 'content')) return;
    dlg.querySelectorAll<HTMLTextAreaElement>('textarea.campo-in').forEach((ta) => { ta.style.height = 'auto'; ta.style.height = `${Math.min(ta.scrollHeight, 108)}px`; });
  }

  /* ---------- lo que hace el cliente ---------- */
  function elegirTipo(k: Tipo): void {
    S.tipo = k;
    S.errores.clear();
    const viejo = q('#pd-datos');
    if (viejo) {
      viejo.outerHTML = panelHtml();
      entrarPanel(q('#pd-datos'));
    }
    pieP2(true);
    marcar();
    crecerAreas();
    guardar();
  }
  dlg.addEventListener('change', (e) => {
    const el = e.target;
    if (!(el instanceof HTMLInputElement || el instanceof HTMLSelectElement) || ctx.paso() !== 2) return;
    if (el.name === 'tipo' && el instanceof HTMLInputElement) { elegirTipo(el.value as Tipo); return; }
    if (el.name === 'cuando') {
      S.datos.cuando = el.value === 'hora' ? 'hora' : 'pronto';
      S.errores.delete('hora');
      q('#pd-hora-c')?.remove();
      if (S.datos.cuando === 'hora') { q('#pd-cuando')?.insertAdjacentHTML('beforeend', horaHtml(horario().horas)); entrarPanel(q('#pd-hora-c')); }
    } else if (el.name === 'pago') {
      S.datos.pago = el.value as Pago;
      S.errores.delete('pago');
      S.errores.delete('cambio');
      q('#pd-cambio-c')?.remove();
      if (S.datos.pago === 'efectivo') { q('#pd-pago input[value="efectivo"]')?.closest('.op')?.insertAdjacentHTML('afterend', cambioHtml()); entrarPanel(q('#pd-cambio-c')); }
      guardar();
    } else if (el.id === 'pd-hora') {
      S.datos.hora = el.value;
      S.errores.delete('hora');
    }
    marcar();
    enlaceYa();
  });
  dlg.addEventListener('input', (e) => {
    const el = e.target;
    if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) return;
    const c = el.dataset['campo'] as keyof DatosPedido | undefined;
    if (!c || ctx.paso() !== 2) return;
    (S.datos as unknown as Record<string, string>)[c] = el.value;
    if (S.errores.delete(c as Campo)) marcar();
    else if (c === 'mesa') contexto();
    if (el instanceof HTMLTextAreaElement) crecerAreas();
    enlaceLuego();
  });
  dlg.addEventListener('focusout', (e) => {
    const el = e.target;
    if (el instanceof HTMLElement && (CAMPOS_GUARDABLES as readonly string[]).includes(el.dataset['campo'] ?? '')) guardar();
  });
  dlg.addEventListener('focusin', (e) => {
    if (e.target instanceof HTMLElement && e.target.matches('.campo-in, .mesa-in')) { escucharTeclado(); setTimeout(teclado, 300); }
  });
  // Enter: «siguiente» lleva al campo que sigue; «listo» cierra el teclado (nunca envía)
  dlg.addEventListener('keydown', (e) => {
    const el = e.target;
    if (e.key !== 'Enter' || e.shiftKey || !(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) || !el.dataset['campo']) return;
    e.preventDefault();
    if (el.enterKeyHint === 'next') {
      const campos = [...dlg.querySelectorAll<HTMLElement>('#pd-datos :is(.campo-in, .mesa-in)')];
      const sig = campos[campos.indexOf(el) + 1];
      if (sig) { sig.focus({ preventScroll: true }); sig.scrollIntoView({ block: 'nearest' }); return; }
    }
    el.blur();
  });
  dlg.addEventListener('click', (e) => {
    const tgt = e.target instanceof Element ? e.target : null;
    if (!tgt) return;
    const enviar = tgt.closest<HTMLAnchorElement>('#waEnviar');
    if (enviar) {
      const f = faltas();
      if (f.length) { e.preventDefault(); mostrarErrores(f); return; }
      const m = mensaje();
      if (!m) { e.preventDefault(); return; }
      // (el enlace se pone ya, antes de que el navegador lo siga: el href real es lo que en el iPhone abre la app)
      enviar.href = m.url;
      ultimo = { texto: m.texto, url: m.url };
      S.enviado = { folio: folio(), firma: firmaActual() };
      ctx.comanda().enviado = S.enviado.firma;
      ctx.guardar();
      S.olvidado = false;
      S.copiaManual = false;
      guardar(true);
      requestAnimationFrame(() => setTimeout(() => { if (dlg.open && ctx.paso() === 2) ctx.irA('listo', true); }, 400));
      return;
    }
    const b = tgt.closest<HTMLElement>('[data-act]');
    const act = b?.dataset['act'];
    if (!b || !act) return;
    if (act === 'copiar') copiar(b);
    else if (act === 'ubic') ubicar();
    else if (act === 'ubic-quitar') { S.ubic = null; pintarUbic(); q<HTMLElement>('[data-act="ubic"]')?.focus(); enlaceYa(); }
    else if (act === 'olvidar') {
      try { localStorage.removeItem(CLAVE_CLIENTE); } catch { /* modo privado */ }
      clearTimeout(temporizadorGuardar);
      S.olvidado = true;
      Object.assign(S.datos, { nombre: '', calle: '', colonia: '', refs: '', pago: P.pagos.length === 1 ? P.pagos[0] : '', cambio: '' });
      guardadoTipo = null;
      for (const c of [...CAMPOS_GUARDABLES, 'pago', 'cambio'] as const) S.errores.delete(c as Campo);
      const viejo = q('#pd-datos');
      if (viejo) viejo.outerHTML = panelHtml();
      marcar();
      enlaceYa();
      ctx.announce(t('olvidado'));
      q<HTMLElement>('[data-act="olvidar"]')?.focus();
    }
  });

  /* ---------- lo que app.ts usa ---------- */
  function iniciar(): void {
    if (S.iniciado) return;
    S.iniciado = true;
    const mesa = ctx.mesaQr();
    if (mesa) S.datos.mesa = mesa;
    if (P.tipos.length === 1) S.tipo = P.tipos[0] ?? null;
    else if (mesa && P.tipos.includes('aqui')) S.tipo = 'aqui';
    else S.tipo = guardadoTipo;
  }
  function render(): void {
    if (ctx.paso() === 'listo') { dejarTeclado(); renderListo(); return; }
    iniciar();
    renderP2();
  }
  return {
    render,
    actualizar() {
      if (ctx.paso() === 'listo') pieListo();
      else if (ctx.paso() === 2) {
        pieP2(true);
        // (lo que depende del total: «Te faltan $X para el pedido mínimo»)
        const envio = q('#pd-envio');
        if (envio) envio.outerHTML = envioHtml();
      }
    },
    transicion(dir, pintar) {
      const piezas = () => [body.firstElementChild, ...foot.children, q('.ph-tit'), q('#pedAtras')].filter((x): x is HTMLElement => x instanceof HTMLElement);
      const hoja = q<HTMLElement>('.hoja-in');
      cambioDeVista(piezas, dir, () => {
        // (el aviso de la vista anterior, «Faltan 3 datos…», no debe quedarse para quien recorre «listo» con el lector)
        q('[data-live]')?.replaceChildren();
        const antes = hoja?.getBoundingClientRect().top ?? 0;
        pintar();
        seguirAlto(hoja, antes);
      }, () => {
        const h = q<HTMLElement>(ctx.paso() === 'listo' ? '#listoTit' : '#pedidoTitulo');
        dlg.classList.toggle('por-toque', ctx.porToque());
        h?.focus({ preventScroll: true });
        body.scrollTop = 0;
      }, () => {
        if (ctx.paso() !== 'listo') return false;
        entrarListo(q('.listo-disco'), [...dlg.querySelectorAll('.listo > :not(.listo-disco)'), ...foot.children]);
        return true;
      });
    },
    pasoBurbuja() {
      iniciar();
      return S.enviado && S.enviado.firma === firmaActual() ? 'listo' : 2;
    },
    enfocarInicio() {
      const h = ctx.paso() === 'listo' ? q<HTMLElement>('#listoTit') : (() => {
        if (!S.tipo) return elDe('tipo');
        const f = faltas()[0];
        return f ? elDe(f.campo) : elDe('tipo');
      })();
      h?.focus({ preventScroll: true });
    },
    mesero() {
      const aqui = S.tipo === 'aqui';
      const mesa = S.datos.mesa.trim();
      return {
        mesa: aqui && /^\d{1,3}$/.test(mesa) ? mesa : null,
        nombre: aqui ? S.datos.nombre.trim().slice(0, MAX_CLIENTE.nombre) : '',
        tipo: S.tipo,
        // (sanearFolio y no folio(): enseñar la lista no crea un folio)
        folio: sanearFolio(ctx.comanda().folio),
        enviado: !S.enviado ? 'no' : S.enviado.firma === firmaActual() ? 'igual' : 'cambio',
      };
    },
    vaciado() {
      S.enviado = null;
      S.errores.clear();
      S.copiaManual = false;
      ultimo = null;
      ultimoCopia = '';
    },
    alCerrar() {
      dejarTeclado();
      S.errores.clear();
      S.copiaManual = false;
      clearTimeout(temporizadorEnlace);
    },
  };
}
