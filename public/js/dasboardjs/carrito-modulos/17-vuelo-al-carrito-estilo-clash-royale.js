// Vuelo al carrito (estilo Clash Royale)  (líneas 4450-4886 del original)
import { estadoGlobal } from "./00-variables-compartidas.js";
import { carrito } from "./01-config-de-enlaces.js";
import { descuentoVigente } from "./02-ubicacion-gps-del-cliente-opcional-para.js";
import { abrirPromoDetailModal } from "./03-modal-de-detalle-de-oferta-momentaneas-i.js";
import { getStockInfo } from "./08-datos-una-sola-carga.js";
import { imagenOpcionElegida } from "./15-lightbox-de-imagenes-del-producto.js";
import { calcPrecioFinal, cartKeyFor, entradasDe } from "./16-logica-del-carrito-map-o-1.js";
import { sugeridosDisponibles } from "./18-todas-marcadas.js";
import { abrirOptionsModal, pulseCard, syncCartChange } from "./19-pintar-sugeridos.js";
import { escapeHtmlCarrito } from "./20-drawer-mobile.js";
import { purgarOfertasVencidas, showToast } from "./23-chips-de-con-cuanto-paga.js";
import { estadoDisponibilidadProducto } from "./24-disponibilidad-por-categoria-producto.js";

/* ══════════════ Vuelo al carrito (estilo Clash Royale) ══════════════ */
estadoGlobal._clk = { x: 0, y: 0, t: 0, enCarrito: false };

// A dónde vuela: el sidebar en PC, el icono de la barra flotante en móvil
function destinoVuelo() {
  const side = document.getElementById("cartSidebar");
  if (side && getComputedStyle(side).display !== "none") {
    const h = side.querySelector("h2");
    if (!h) return null;
    const r = h.getBoundingClientRect();
    return { x: r.left + 16, y: r.top + r.height / 2, hit: h };
  }
  const bar = document.getElementById("cartBar");
  const icon = bar?.querySelector(".accent-grad");
  if (!icon) return null;

  // La barra puede estar todavía subiendo: se calcula dónde va a QUEDAR
  const tr = getComputedStyle(bar).transform;
  let ty = 0;
  if (tr && tr !== "none") {
    const v = tr
      .slice(tr.indexOf("(") + 1, -1)
      .split(",")
      .map(parseFloat);
    ty = (tr.startsWith("matrix3d") ? v[13] : v[5]) || 0;
  }
  const r = icon.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 - ty, hit: icon };
}

function pingCarrito(dest) {
  const ping = document.createElement("div");
  ping.className = "fly-ping";
  document.body.appendChild(ping);
  const pos = `translate(${dest.x - 22}px,${dest.y - 22}px)`;
  const a = ping.animate(
    [
      { transform: `${pos} scale(.4)`, opacity: 0.9 },
      { transform: `${pos} scale(1.9)`, opacity: 0 },
    ],
    { duration: 480, easing: "ease-out" },
  );
  a.onfinish = () => ping.remove();

  dest.hit.classList.remove("cart-hit");
  void dest.hit.offsetWidth;
  dest.hit.classList.add("cart-hit");
}

function volarAlCarrito(p) {
  try {
    if (!document.body.animate) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (estadoGlobal._clk.enCarrito || Date.now() - estadoGlobal._clk.t > 1200) return;

    const dest = destinoVuelo();
    if (!dest) return;

    const modal = document.querySelector(
      "#optionsOverlay.show, #promoDetailModal.show",
    );
    const cardEl = document.getElementById(`card-${p.id}`);
    const wrap = cardEl?.querySelector(".prod-img-wrap");
    const r = !modal && wrap ? wrap.getBoundingClientRect() : null;

    let cx,
      cy,
      size = 88;
    if (r && r.width > 0 && r.bottom > 0 && r.top < innerHeight) {
      cx = r.left + r.width / 2;
      cy = r.top + r.height / 2;
      size = Math.min(Math.max(r.width, 64), 120);
    } else {
      cx = estadoGlobal._clk.x;
      cy = estadoGlobal._clk.y;
    }

    // 1) Imagen ya cargada en la tarjeta (la más confiable)
    const imgCard = wrap?.querySelector("img.loaded");
    const src =
      imgCard?.currentSrc ||
      imgCard?.src ||
      p.imagen ||
      p.imagenes?.[0] ||
      estadoGlobal._bizLogoUrl ||
      "";

    const lanzar = (srcFinal) => {
      const el = document.createElement("div");
      el.className = "fly-item";
      el.style.width = el.style.height = size + "px";
      el.innerHTML = srcFinal
        ? `<img src="${escapeHtmlCarrito(srcFinal)}" alt="">`
        : `<div class="fly-emoji">🛒</div>`;
      document.body.appendChild(el);

      const endS = 30 / size;
      const lift = Math.max(
        70,
        Math.min(170, Math.abs(dest.y - cy) * 0.35 + 80),
      );
      const px = (cx + dest.x) / 2;
      const py = Math.min(cy, dest.y) - lift;
      const N = 18;
      const frames = [];
      for (let i = 0; i <= N; i++) {
        const t = i / N;
        const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        const x =
          (1 - e) * (1 - e) * cx + 2 * (1 - e) * e * px + e * e * dest.x;
        const y =
          (1 - e) * (1 - e) * cy + 2 * (1 - e) * e * py + e * e * dest.y;
        const bump = 0.16 * Math.sin(Math.min(t * 3, 1) * Math.PI);
        const s = (1 + (endS - 1) * e) * (1 + bump);
        const rot = -14 * Math.sin(e * Math.PI);
        frames.push({
          transform: `translate(${x - size / 2}px,${y - size / 2}px) rotate(${rot}deg) scale(${s})`,
          opacity: t < 0.88 ? 1 : 1 - ((t - 0.88) / 0.12) * 0.9,
        });
      }
      const anim = el.animate(frames, {
        duration: 720,
        easing: "linear",
        fill: "forwards",
      });
      anim.onfinish = () => {
        el.remove();
        pingCarrito(dest);
      };
    };

    // 2) Si la imagen ya está en la tarjeta cargada, se lanza al instante.
    //    Si no, se precarga y decodifica ANTES de animar (adiós cuadro negro).
    if (imgCard && imgCard.complete && imgCard.naturalWidth > 0) {
      lanzar(src);
      return;
    }
    if (!src) {
      lanzar("");
      return;
    }
    const pre = new Image();
    pre.src = src;
    const ok = () => lanzar(src);
    const fallo = () => lanzar(estadoGlobal._bizLogoUrl || "");
    if (pre.decode) pre.decode().then(ok).catch(fallo);
    else {
      pre.onload = ok;
      pre.onerror = fallo;
    }
  } catch (err) {
    console.warn("vuelo al carrito:", err.message);
  }
}

function addToCart(p, seleccion = null, { sugerir = false } = {}) {
  // ══ Bloqueo por horario: no se puede agregar nada nuevo si el negocio está cerrado ══
  if (p.esOfertaTiempo && p.expiraEn && Date.now() >= p.expiraEn) {
    showToast("⏰ Esta oferta ya expiró");
    purgarOfertasVencidas();
    return;
  }
  if (!estadoGlobal.horarioEstado.abierto) {
    showToast(`🔒 ${estadoGlobal.horarioEstado.mensaje || "El negocio está cerrado ahora"}`);
    return;
  }
  const disp = estadoDisponibilidadProducto(p);
  if (!disp.disponible) {
    showToast(`🕐 ${disp.mensaje}`);
    return;
  }
  // Las ofertas siempre usan SU diálogo (imagen, compartir, opciones y sugeridos)
  if (
    !seleccion &&
    p.esPromo &&
    ((p.condiciones && p.condiciones.length) || sugeridosDisponibles(p).length)
  ) {
    abrirPromoDetailModal(p);
    return;
  }
  if (
    !seleccion &&
    ((p.condiciones && p.condiciones.length) ||
      (sugerir && sugeridosDisponibles(p).length))
  ) {
    abrirOptionsModal(p);
    return;
  }
  const key = cartKeyFor(p.id, seleccion);
  const existente = carrito.get(key);
  const cantidadActual = existente ? existente.cantidad : 0;

  const { stock: stockDisponible, label } = getStockInfo(p, seleccion);
  if (stockDisponible !== null && cantidadActual + 1 > stockDisponible) {
    const detalle = label ? ` de "${label}"` : "";
    showToast(
      stockDisponible === 0
        ? `Sin stock disponible${detalle}`
        : `Ya tienes ${cantidadActual} en el carrito, solo hay ${stockDisponible} disponible(s)${detalle}`,
    );
    return;
  }

  if (existente) {
    existente.cantidad += 1;
  } else {
    const precioFinal = calcPrecioFinal(p, seleccion);
    const descInfo = descuentoVigente(p.descuento);
    carrito.set(key, {
      ...p,
      precio: precioFinal,
      precioOriginal: descInfo ? Number(p.precio) || 0 : null,
      descuentoPorcentaje: descInfo ? descInfo.porcentaje : null,
      cantidad: 1,
      cartKey: key,
      seleccion: seleccion || null,
      imagen: imagenOpcionElegida(p, seleccion) || p.imagen, // ← NUEVO
    });
  }
  syncCartChange(p.id);
  pulseCard(p.id);
  volarAlCarrito(p);
  showToast(`${p.nombre} agregado`);
}

// Cambia la selección (ej. "helada" -> "sin helar") de una línea que ya está en el carrito
function editCartSelection(oldKey, p, nuevaSeleccion) {
  const entry = carrito.get(oldKey);
  if (!entry) return;
  const newKey = cartKeyFor(p.id, nuevaSeleccion);
  if (newKey === oldKey) {
    syncCartChange(p.id);
    return;
  }
  const { stock: stockDisponible, label } = getStockInfo(p, nuevaSeleccion);

  const precioFinal = calcPrecioFinal(p, nuevaSeleccion);
  carrito.delete(oldKey);
  const existenteEnNuevo = carrito.get(newKey);
  let cantidadFinal =
    entry.cantidad + (existenteEnNuevo ? existenteEnNuevo.cantidad : 0);

  if (stockDisponible !== null && cantidadFinal > stockDisponible) {
    cantidadFinal = stockDisponible;
    const detalle = label ? ` de "${label}"` : "";
    showToast(`Solo hay ${stockDisponible} disponible(s)${detalle}`);
  }

  if (existenteEnNuevo) {
    existenteEnNuevo.cantidad = cantidadFinal;
  } else if (cantidadFinal > 0) {
    const descInfoEdit = descuentoVigente(p.descuento);
    carrito.set(newKey, {
      ...p,
      precio: precioFinal,
      precioOriginal: descInfoEdit ? Number(p.precio) || 0 : null,
      descuentoPorcentaje: descInfoEdit ? descInfoEdit.porcentaje : null,
      cantidad: cantidadFinal,
      cartKey: newKey,
      seleccion: nuevaSeleccion,
      imagen: imagenOpcionElegida(p, nuevaSeleccion) || p.imagen, // ← NUEVO
    });
  }
  syncCartChange(p.id);
  showToast("Opciones actualizadas");
}

function removeFromCart(key, productId) {
  const existente = carrito.get(key);
  if (!existente) return;
  existente.cantidad -= 1;
  if (existente.cantidad <= 0) carrito.delete(key);
  syncCartChange(productId || key);
}

estadoGlobal.modoPromo = false;

const optEl = (id) => document.getElementById(estadoGlobal.modoPromo ? "pd_" + id : id);

estadoGlobal.productoParaOpciones = null;

estadoGlobal.seleccionOpciones = {};

estadoGlobal.cartKeyEnEdicion = null;

estadoGlobal.gruposModal = [];

const OPT_CSS = `
.opt-grp{margin-bottom:18px;scroll-margin-top:12px;}
.opt-grp-head{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;margin-bottom:10px;}
.opt-grp-title{margin:0;font-size:15.5px;font-weight:800;color:#fff;text-transform:capitalize;}
.opt-grp-rule{margin:2px 0 0;font-size:11.5px;color:#9c9ca3;}
.opt-badge{font-size:10px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;padding:4px 10px;border-radius:999px;white-space:nowrap;background:rgba(255,255,255,.08);color:#c9c9d1;}
.opt-grp.req .opt-badge{background:rgba(251,191,36,.14);color:#fcd34d;}
.opt-grp.ok .opt-badge{background:rgba(var(--dr),var(--dg),var(--db),.2);color:rgb(var(--dr),var(--dg),var(--db));}
.opt-list{display:flex;flex-direction:column;gap:8px;}
.opt-row{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:16px;cursor:pointer;
  background:rgba(255,255,255,.03);border:1.5px solid rgba(255,255,255,.08);transition:border-color .15s, background .15s;}
.opt-row.sel{border-color:rgb(var(--dr),var(--dg),var(--db));background:rgba(var(--dr),var(--dg),var(--db),.1);}
.opt-row.off{opacity:.4;cursor:not-allowed;}
.opt-row.blk{opacity:.4;cursor:not-allowed;}
.opt-row.qty{cursor:default;}
.opt-mark{width:20px;height:20px;flex-shrink:0;border:2px solid rgba(255,255,255,.3);display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:900;color:#fff;}
.opt-mark.radio{border-radius:50%;}
.opt-mark.check{border-radius:6px;}
.opt-row.sel .opt-mark{background:rgb(var(--dr),var(--dg),var(--db));border-color:rgb(var(--dr),var(--dg),var(--db));}
.opt-info{flex:1;min-width:0;}
.opt-name{margin:0;font-size:14px;font-weight:700;color:#fff;}
.opt-desc{margin:3px 0 0;font-size:12px;line-height:1.4;color:#9c9ca3;}
.opt-price{font-size:12.5px;font-weight:800;color:#d4d4d8;white-space:nowrap;}
.opt-step{display:flex;align-items:center;gap:8px;flex-shrink:0;}
.opt-step button{width:30px;height:30px;border-radius:10px;border:none;cursor:pointer;font-weight:900;font-size:15px;color:#fff;background:rgba(255,255,255,.1);}
.opt-step button.add{width:auto;padding:0 14px;font-size:12px;background:rgb(var(--dr),var(--dg),var(--db));}
.opt-step button:disabled{opacity:.35;cursor:not-allowed;}
.opt-step b{min-width:18px;text-align:center;font-size:14px;color:#fff;}
.opt-grp.shake{animation:optShake .45s;}
@keyframes optShake{0%,100%{transform:translateX(0)}20%{transform:translateX(-7px)}40%{transform:translateX(7px)}60%{transform:translateX(-5px)}80%{transform:translateX(5px)}}
#confirmOptionsBtn.opt-btn-pending{opacity:.55;}
.opt-prod-desc{margin:0 0 16px;font-size:13px;line-height:1.55;color:#a1a1aa;white-space:pre-wrap;}
.opt-hero{position:relative;width:100%;max-width:320px;aspect-ratio:1/1;margin:0 auto 16px;border-radius:18px;overflow:hidden;background:rgba(255,255,255,.04);}
.opt-hero img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity .45s ease;}
.opt-thumb{width:56px;height:56px;aspect-ratio:1/1;flex-shrink:0;border-radius:12px;object-fit:cover;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08);}
.opt-row.sel .opt-thumb{border-color:rgb(var(--dr),var(--dg),var(--db));}
.opt-hero img.show{opacity:1;}
.opt-thumb{cursor:zoom-in;}
.prod-lightbox{z-index:10100 !important;}
.opt-agotado{font-size:10px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;padding:4px 9px;border-radius:999px;background:rgba(248,113,113,.14);color:#fca5a5;white-space:nowrap;}
.opt-row.off .opt-name{text-decoration:line-through;text-decoration-color:rgba(255,255,255,.4);}
.opt-row.off .opt-thumb{filter:grayscale(1);}
.opt-sug{margin:4px 0 18px;}
.opt-sug-title{margin:0 0 10px;font-size:15.5px;font-weight:800;color:#fff;}
.opt-sug-track::-webkit-scrollbar{display:none;}
.opt-sug-card.on{border-color:rgb(var(--dr),var(--dg),var(--db));background:rgba(var(--dr),var(--dg),var(--db),.1);}
.opt-sug-img{width:100%;aspect-ratio:1/1;border-radius:12px;object-fit:cover;background:rgba(255,255,255,.05);display:flex;align-items:center;justify-content:center;font-size:28px;}
.opt-sug-name{margin:0;font-size:12.5px;font-weight:700;color:#fff;line-height:1.25;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:31px;}
.opt-sug-price{margin:0;font-size:12px;font-weight:800;color:#d4d4d8;}
.opt-sug-ctrl{display:flex;align-items:center;justify-content:space-between;gap:6px;}
.opt-sug-ctrl button{height:30px;border:none;border-radius:10px;cursor:pointer;font-weight:900;color:#fff;background:rgba(255,255,255,.1);min-width:30px;}
.opt-sug-ctrl button.add{flex:1;font-size:12px;background:rgb(var(--dr),var(--dg),var(--db));}
.opt-sug-ctrl button:disabled{opacity:.35;cursor:not-allowed;}
.opt-sug-ctrl b{font-size:13px;color:#fff;}
.opt-sug-imgwrap{position:relative;}
.opt-sug-track{display:flex;align-items:stretch;gap:10px;overflow-x:auto;scroll-snap-type:x mandatory;padding:2px 2px 8px;scrollbar-width:none;}
.opt-sug-card{flex:0 0 132px;scroll-snap-align:start;border-radius:18px;padding:8px;background:rgba(255,255,255,.04);border:1.5px solid rgba(255,255,255,.08);display:flex;flex-direction:column;gap:6px;}
.opt-sug-off{position:absolute;top:6px;left:6px;z-index:2;padding:3px 8px;border-radius:999px;font-size:10px;font-weight:900;color:#fff;background:linear-gradient(135deg,#f43f5e,#e11d48);box-shadow:0 4px 12px -2px rgba(225,29,72,.55);}
.opt-sug-old{display:block;font-size:10.5px;font-weight:600;line-height:1.1;color:#8b8b95;text-decoration:line-through;text-decoration-color:rgba(251,113,133,.8);text-decoration-thickness:1.5px;}
.opt-sug-now{color:#fb7185 !important;font-weight:900 !important;}
.opt-sug-opc{margin:0;font-size:10px;font-weight:700;color:rgb(var(--dr),var(--dg),var(--db));}
.opt-sug-ok{margin:0;font-size:11px;font-weight:800;color:rgb(var(--dr),var(--dg),var(--db));}
.opt-sug-nav{display:flex;align-items:center;justify-content:center;gap:14px;margin-top:6px;}
.opt-sug-arrow{width:40px;height:34px;border-radius:12px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.08);color:#fff;font-size:20px;font-weight:900;line-height:1;cursor:pointer;}
.opt-sug-arrow:active{transform:scale(.94);}
.opt-sug-arrow:disabled{opacity:.3;cursor:not-allowed;}
.opt-sug-hint{font-size:11.5px;font-weight:700;color:#9c9ca3;min-width:70px;text-align:center;}
.opt-sugp{margin-top:12px;padding:14px;border-radius:18px;background:rgba(var(--dr),var(--dg),var(--db),.07);border:1.5px solid rgb(var(--dr),var(--dg),var(--db));animation:optSugIn .25s ease;}
@keyframes optSugIn{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}
.opt-sugp-head{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;margin-bottom:12px;}
.opt-sugp-title{margin:0;font-size:15px;font-weight:800;color:#fff;}
.opt-sugp-sub{margin:2px 0 0;font-size:12px;color:#9c9ca3;}
.opt-sugp-x{width:28px;height:28px;flex-shrink:0;border:none;border-radius:50%;cursor:pointer;background:rgba(255,255,255,.1);color:#fff;font-size:12px;}
.opt-sugp-confirm{width:100%;margin-top:4px;padding:13px;border:none;border-radius:14px;cursor:pointer;font-size:14px;font-weight:800;color:#fff;background:rgb(var(--dr),var(--dg),var(--db));}
.opt-sugp-confirm.pend{opacity:.55;}
.opt-sug-del{margin-left:8px;width:22px;height:22px;border:none;border-radius:50%;cursor:pointer;background:rgba(248,113,113,.15);color:#f87171;font-size:11px;}
.opt-sug-pricebox{min-height:34px;display:flex;flex-direction:column;justify-content:flex-end;}
.opt-sug-card > .opt-sug-ctrl:last-child{margin-top:auto;}
#confirmOptionsBtn:disabled{opacity:.45;cursor:not-allowed;filter:grayscale(.4);}
`;

function injectOptionsStyles() {
  if (document.getElementById("optStyle")) return;
  const st = document.createElement("style");
  st.id = "optStyle";
  st.textContent = OPT_CSS;
  document.head.appendChild(st);
}

function el(tag, cls, txt) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (txt != null) e.textContent = txt;
  return e;
}

function textoReglaGrupo(c) {
  if (!c.multiple) return c.obligatoria ? "Elige 1" : "Opcional · elige 1";
  if (c.obligatoria)
    return c.max ? `Elige de 1 a ${c.max}` : "Elige al menos 1";
  return c.max ? `Opcional · hasta ${c.max}` : "Opcional · las que quieras";
}

function cantidadElegida(cond, nombre) {
  const e = entradasDe(estadoGlobal.seleccionOpciones[cond.nombre]).find(
    ([n]) => n === nombre,
  );
  return e ? e[1] : 0;
}

function totalUnidadesGrupo(cond) {
  return entradasDe(estadoGlobal.seleccionOpciones[cond.nombre]).reduce(
    (s, [, c]) => s + c,
    0,
  );
}

function grupoEstaCompleto(cond) {
  return (
    !cond.obligatoria || entradasDe(estadoGlobal.seleccionOpciones[cond.nombre]).length > 0
  );
}

function primerGrupoIncompleto() {
  return estadoGlobal.gruposModal.find((c) => !grupoEstaCompleto(c));
}

function exclusivaElegida(cond, sel) {
  const nombres = entradasDe(sel?.[cond.nombre]).map(([n]) => n);
  return (
    cond.opciones.find((o) => o.exclusiva && nombres.includes(o.nombre)) || null
  );
}

const opsReales = (cond) =>
  cond.opciones.filter((o) => !o.todas && !o.exclusiva && !o.agotado);

export { addToCart, cantidadElegida, editCartSelection, el, exclusivaElegida, injectOptionsStyles, opsReales, optEl, primerGrupoIncompleto, removeFromCart, textoReglaGrupo, totalUnidadesGrupo };
