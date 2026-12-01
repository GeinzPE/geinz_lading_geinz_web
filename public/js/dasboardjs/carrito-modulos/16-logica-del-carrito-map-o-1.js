// Lógica del carrito (Map = O(1))  (líneas 4022-4443 del original)
import { estadoGlobal } from "./00-variables-compartidas.js";
import { carrito, mesaId, productosPorId } from "./01-config-de-enlaces.js";
import { descuentoVigente } from "./02-ubicacion-gps-del-cliente-opcional-para.js";
import { puedeEditarOpciones } from "./06-cupones-estado-y-helpers.js";
import { escapeHtmlCarrito } from "./20-drawer-mobile.js";
import { delivDesactivado, renderCheckoutSummary } from "./22-modal-de-checkout-datos-del-cliente.js";
import { envioGratisActivo, envioGratisOtro, notaGratisFaltante, pintarProgresoGratis } from "./23-chips-de-con-cuanto-paga.js";
import { esCampana } from "./26-campanas-fisicas-el-servidor-cuenta-todo.js";

/* ══════════════ Lógica del carrito (Map = O(1)) ══════════════ */

// Convierte el valor de una condición en arreglo (string viejo o array nuevo)
function valoresDe(v) {
  if (Array.isArray(v)) return v;
  return v ? [v] : [];
}

function clonarSeleccion(sel) {
  const out = {};
  Object.entries(sel || {}).forEach(([k, v]) => {
    out[k] = Array.isArray(v) ? [...v] : v;
  });
  return out;
}

// Convierte cualquier valor de selección (string viejo, array, u objeto {opcion: cantidad})
// en una lista uniforme de pares [nombreOpcion, cantidad]
function entradasDe(v) {
  if (v && typeof v === "object" && !Array.isArray(v)) {
    return Object.entries(v).filter(([, c]) => (c || 0) > 0);
  }
  return valoresDe(v).map((n) => [n, 1]);
}

// Texto corto para lugares que muestran una sola línea
function seleccionATexto(sel) {
  return Object.entries(sel || {})
    .map(([k, v]) => {
      const arr = valoresDe(v);
      return arr.length ? `${k}: ${arr.join(", ")}` : null;
    })
    .filter(Boolean)
    .join(" · ");
}

// Detalle línea por línea con costo extra de cada opción (carrito y checkout)
function opcionesDetalleHTML(it) {
  if (!it.seleccion) {
    if (it.esCanje && puedeEditarOpciones(it)) {
      const n = (it.cuponCodigos || []).length;
      return `<span class="block" style="color:#fcd34d;">✎ ${n > 1 ? `${n} canjes sin opciones` : "Sin opciones elegidas"} (opcional) · toca el lápiz</span>`;
    }
    return "";
  }
  const p = productosPorId.get(it.id);
  const filas = [];
  Object.entries(it.seleccion).forEach(([condNombre, v]) => {
    const cond = p?.condiciones?.find((c) => c.nombre === condNombre);
    entradasDe(v).forEach(([nombreOp, cant]) => {
      const op = cond?.opciones.find((o) => o.nombre === nombreOp);
      const extraUnit =
        (!it.esCanje || it.variantesEnCarrito) && op?.costoAdicional
          ? Number(op.costoAdicional)
          : 0;
      const extra = extraUnit
        ? ` <span class="text-gray-300">+S/ ${(extraUnit * cant).toFixed(2)}</span>`
        : "";
      const desc = op?.descripcion
        ? ` <span class="text-gray-600">— ${escapeHtmlCarrito(op.descripcion)}</span>`
        : "";
      const cantTxt = cant > 1 ? ` x${cant}` : "";
      filas.push(
        `<span class="block">• ${condNombre}: ${nombreOp}${cantTxt}${extra}${desc}</span>`,
      );
    });
  });
  return filas.join("");
}

function cartKeyFor(id, seleccion) {
  const claves = Object.keys(seleccion || {}).filter(
    (k) => entradasDe(seleccion[k]).length,
  );
  if (!claves.length) return id;
  const orden = claves
    .sort()
    .map(
      (k) =>
        `${k}:${entradasDe(seleccion[k])
          .map(([n, c]) => `${n}*${c}`)
          .sort()
          .join("+")}`,
    )
    .join("|");
  return `${id}__${orden}`;
}

function productoEnCarrito(id) {
  for (const it of carrito.values()) if (it.id === id) return true;
  return false;
}

// Precio base + suma de costos adicionales de las opciones elegidas
function calcPrecioFinal(p, seleccion) {
  const descInfo = descuentoVigente(p.descuento);
  let base = Number(p.precio) || 0;
  if (descInfo) base = +(base * (1 - descInfo.porcentaje / 100)).toFixed(2);
  let precio = base;
  if (!seleccion) return precio;
  (p.condiciones || []).forEach((cond) => {
    entradasDe(seleccion[cond.nombre]).forEach(([nombreOp, cant]) => {
      const op = cond.opciones.find((o) => o.nombre === nombreOp);
      if (op && op.costoAdicional)
        precio += (Number(op.costoAdicional) || 0) * cant;
    });
  });
  return +precio.toFixed(2);
}

// Precio SIN descuento (base + extras), para mostrarlo tachado
function calcPrecioOriginal(p, seleccion) {
  let precio = Number(p.precio) || 0;
  if (!seleccion) return precio;
  (p.condiciones || []).forEach((cond) => {
    entradasDe(seleccion[cond.nombre]).forEach(([n, c]) => {
      const op = cond.opciones.find((o) => o.nombre === n);
      if (op?.costoAdicional) precio += (Number(op.costoAdicional) || 0) * c;
    });
  });
  return +precio.toFixed(2);
}

function horaAMin(s) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(s || "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

function hora12(s) {
  const n = horaAMin(s);
  if (n == null) return s || "";
  let h = Math.floor(n / 60);
  const suf = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${h}:${String(n % 60).padStart(2, "0")} ${suf}`;
}

function minutosLimaAhora(f = new Date()) {
  const p = new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/Lima",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(f);
  return (
    Number(p.find((x) => x.type === "hour").value) * 60 +
    Number(p.find((x) => x.type === "minute").value)
  );
}

function recargoEnHora(r, f = new Date()) {
  if (!r || !r.activo) return 0;
  const monto = Number(r.monto) || 0;
  const ini = horaAMin(r.desde),
    fin = horaAMin(r.hasta);
  if (monto <= 0 || ini == null || fin == null || ini === fin) return 0;
  const now = minutosLimaAhora(f);
  const dentro = ini < fin ? now >= ini && now < fin : now >= ini || now < fin;
  return dentro ? monto : 0;
}

function getDeliveryCfg() {
  const d = estadoGlobal.bizData?.delivery;
  if (!d) return null;
  return {
    hace: d.hace !== false,
    tarifaActiva: d.tarifa_activa === true,
    modo:
      d.modo === "fija" ? "fija" : d.modo === "zonas" ? "zonas" : "distancia",
    base: Number(d.base) || 0,
    kmIncl: Number(d.km_incluidos) || 0,
    porKm: Number(d.por_km) || 0,
    fija: Number(d.fija) || 0,
    texto: d.texto || "",
    zonas: Array.isArray(d.zonas)
      ? d.zonas
          .filter((z) => z && z.nombre)
          .map((z) => ({
            nombre: String(z.nombre),
            precio: Number(z.precio) || 0,
          }))
      : [],
    recargo: d.recargo
      ? {
          activo: d.recargo.activo === true,
          desde: d.recargo.desde || "",
          hasta: d.recargo.hasta || "",
          monto: Number(d.recargo.monto) || 0,
        }
      : null,
  };
}

function distanciaKm(lat1, lon1, lat2, lon2) {
  const R = 6371,
    rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad,
    dLon = (lon2 - lon1) * rad;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Devuelve { costo, distKm, aprox, gratis, texto, desde } o null si no se muestra nada
function calcularDeliveryCliente() {
  const cfg = getDeliveryCfg();
  if (!cfg || !cfg.hace) return null;
  if (envioGratisActivo())
    return { costo: 0, gratis: true, porMonto: !envioGratisOtro() };
  if (!cfg.tarifaActiva) return null;
  const rec = recargoEnHora(cfg.recargo);
  if (cfg.modo === "fija")
    return { costo: cfg.fija + rec, texto: cfg.texto, recargo: rec };
  if (cfg.modo === "zonas") {
    if (estadoGlobal.zonaDeliverySel === ZONA_OTRA)
      return { sinPrecio: true, zona: "Mi zona no está" };
    const z = cfg.zonas.find((x) => x.nombre === estadoGlobal.zonaDeliverySel);
    return z
      ? { costo: z.precio + rec, zona: z.nombre, recargo: rec }
      : { pedirZona: true };
  }
  const u = estadoGlobal.bizData?.ubicacion;
  if (estadoGlobal.clienteLat != null && u && typeof u.latitud === "number") {
    const distKm = distanciaKm(u.latitud, u.longitud, estadoGlobal.clienteLat, estadoGlobal.clienteLng);
    const extra = Math.max(0, distKm - cfg.kmIncl);
    const costo = Math.ceil((cfg.base + extra * cfg.porKm) * 2) / 2 + rec;
    return { costo, distKm, aprox: true, recargo: rec };
  }
  return {
    desde: cfg.base + rec,
    kmIncl: cfg.kmIncl,
    porKm: cfg.porKm,
    recargo: rec,
  };
}

function refrescarResumenCheckout() {
  if (document.getElementById("checkoutOverlay")?.classList.contains("show"))
    renderCheckoutSummary();
}

function tiempoEstimadoPedido() {
  if (mesaId || esCampana()) return null;
  const t = estadoGlobal.bizData?.tiempos_estimados;
  if (!t || t.activo === false) return null;
  const tipo = estadoGlobal.tipoEntrega === "Delivery" ? "delivery" : "recojo";
  const min = Number(t[tipo]?.min),
    max = Number(t[tipo]?.max);
  if (!min || !max || max < min) return null;
  return { min, max, tipo };
}

// Costo de delivery que se suma al total (null si no aplica o aún no se conoce)
function infoDeliveryPedido() {
  if (mesaId || estadoGlobal.tipoEntrega !== "Delivery" || delivDesactivado()) return null;
  const r = calcularDeliveryCliente();
  if (r?.sinPrecio)
    return {
      costo: 0,
      zona: r.zona,
      sinPrecio: true,
      gratis: false,
      aprox: false,
      recargo: 0,
      modo: "zonas",
    };
  if (!r || r.costo == null) return null;
  return {
    costo: r.costo,
    zona: r.zona || null,
    aprox: !!r.aprox,
    gratis: !!r.gratis,
    recargo: r.recargo || 0,
    modo: getDeliveryCfg()?.modo || null,
  };
}

const DELIVERY_UI_CSS = `
.dlv-card{margin:4px 0 2px;padding:14px;border-radius:18px;font-size:12.5px;line-height:1.45;
  background:linear-gradient(160deg,rgba(var(--dr),var(--dg),var(--db),.14),rgba(var(--dr),var(--dg),var(--db),.04));
  border:1px solid rgba(var(--dr),var(--dg),var(--db),.35);}
.dlv-card.hidden{display:none;}
.dlv-title{font-weight:800;font-size:13px;margin-bottom:8px;}
.dlv-select-wrap{position:relative;}
.dlv-select-wrap::after{content:"";position:absolute;right:14px;top:50%;width:8px;height:8px;
  border-right:2px solid #cfcfd6;border-bottom:2px solid #cfcfd6;transform:translateY(-70%) rotate(45deg);pointer-events:none;}
.dlv-select{width:100%;appearance:none;-webkit-appearance:none;padding:12px 38px 12px 14px;border-radius:14px;
  background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.16);color:#fff;font-size:14px;font-weight:700;
  color-scheme:dark;outline:none;cursor:pointer;transition:border-color .2s, box-shadow .2s;}
.dlv-select:focus{border-color:rgb(var(--dr),var(--dg),var(--db));box-shadow:0 0 0 3px rgba(var(--dr),var(--dg),var(--db),.2);}
.dlv-select option{background:#15131c;color:#fff;}
.dlv-cost{display:flex;justify-content:space-between;align-items:center;margin-top:10px;
  padding:9px 12px;border-radius:12px;background:rgba(0,0,0,.25);font-weight:700;}
.dlv-cost b{font-size:15px;}
.dlv-note{margin-top:10px;padding:9px 12px;border-radius:12px;font-size:11.5px;font-weight:600;line-height:1.4;
  background:rgba(251,191,36,.08);border:1px dashed rgba(251,191,36,.35);color:#fcd34d;}
.dlv-note.on{background:rgba(248,113,113,.10);border-color:rgba(248,113,113,.35);color:#fca5a5;}
.dlv-muted{color:#8b8b95;font-weight:500;}
`;

function injectDeliveryStyles() {
  if (document.getElementById("dlvUiStyle")) return;
  const st = document.createElement("style");
  st.id = "dlvUiStyle";
  st.textContent = DELIVERY_UI_CSS;
  document.head.appendChild(st);
}

const ZONA_OTRA = "__otra__";

let zonaOtraConfirmada = false;

function abrirDialogoZonaOtra() {
  let m = document.getElementById("zonaOtraModal");
  if (m) m.remove();
  m = document.createElement("div");
  m.id = "zonaOtraModal";
  m.className = "login-prompt-modal";
  m.innerHTML = `
    <div class="login-prompt-box">
      <div class="login-prompt-glow"></div>
      <h3 class="login-prompt-title">🛵 Delivery por confirmar</h3>
      <p class="login-prompt-desc">
        Tu pedido se enviará <b>sin precio de delivery</b>. <b>${escapeHtmlCarrito(estadoGlobal.bizNombre || "El negocio")}</b>
        evaluará tu ruta, pondrá el precio en el estado de tu pedido y te avisará.
      </p>
      <div class="login-prompt-actions">
        <button type="button" class="login-prompt-btn-primary" id="zonaOtraOk">Entendido</button>
        <button type="button" class="login-prompt-btn-secondary" id="zonaOtraNo">Elegir otra zona</button>
      </div>
    </div>`;
  document.body.appendChild(m);
  const cerrar = () => {
    m.classList.remove("show");
    setTimeout(() => m.remove(), 300);
  };
  m.querySelector("#zonaOtraOk").onclick = () => {
    zonaOtraConfirmada = true;
    cerrar();
    pintarDeliveryInfo();
  };
  m.querySelector("#zonaOtraNo").onclick = () => {
    estadoGlobal.zonaDeliverySel = null;
    zonaOtraConfirmada = false;
    cerrar();
    pintarDeliveryInfo();
  };
  requestAnimationFrame(() => m.classList.add("show"));
}

function pintarDeliveryInfo() {
  if (esCampana()) {
    refrescarResumenCheckout();
    return;
  }
  if (delivDesactivado()) return;
  pintarProgresoGratis();
  injectDeliveryStyles();
  let el = document.getElementById("deliveryInfo");
  if (!el) {
    el = document.createElement("div");
    el.id = "deliveryInfo";
    document.getElementById("direccionCollapse")?.after(el);
  }
  el.className = "dlv-card";
  el.style.cssText = "";
  const cfg = getDeliveryCfg();
  if (estadoGlobal.tipoEntrega !== "Delivery" || !cfg || !cfg.hace) {
    el.classList.add("hidden");
    refrescarResumenCheckout();
    return;
  }

  const esc = (s) =>
    String(s).replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  const money = (n) => "S/ " + Number(n).toFixed(2);
  const r = calcularDeliveryCliente();
  const rec = cfg.tarifaActiva ? recargoEnHora(cfg.recargo) : 0;

  let aviso = "";
  const rc = cfg.recargo;
  if (cfg.tarifaActiva && rc?.activo && rc.monto > 0 && !r?.gratis) {
    aviso =
      rec > 0
        ? `<div class="dlv-note on">🌙 Recargo horario activo: +${money(rec)} (hasta las ${hora12(rc.hasta)})</div>`
        : `<div class="dlv-note">🕗 Desde las ${hora12(rc.desde)} hasta las ${hora12(rc.hasta)} el delivery sube +${money(rc.monto)}</div>`;
  }

  let html = "";
  if (cfg.tarifaActiva && cfg.modo === "zonas" && !r?.gratis) {
    const opts = cfg.zonas
      .map(
        (z) =>
          `<option value="${esc(z.nombre)}"${z.nombre === estadoGlobal.zonaDeliverySel ? " selected" : ""}>${esc(z.nombre)} — ${money(z.precio + rec)}</option>`,
      )
      .join("");
    const otraSel = estadoGlobal.zonaDeliverySel === ZONA_OTRA ? " selected" : "";
    html = `<div class="dlv-title">🛵 ¿A qué zona llevamos tu pedido?</div>
      <div class="dlv-select-wrap">
        <select id="deliveryZonaSel" class="dlv-select"><option value="">Elige tu zona…</option>${opts}<option value="${ZONA_OTRA}"${otraSel}>📍 Mi zona no está</option></select>
      </div>
      ${r?.costo != null ? `<div class="dlv-cost"><span>Delivery${rec > 0 ? ' <span class="dlv-muted">(incl. recargo)</span>' : ""}</span><b>${money(r.costo)}</b></div>` : ""}
      ${r?.sinPrecio ? `<div class="dlv-note">El negocio te confirmará el precio del delivery.</div>` : ""}`;
  } else if (!r) {
    html = `<div class="dlv-title">🛵 Delivery disponible</div><span class="dlv-muted">El costo lo confirma el negocio.</span>`;
  } else if (r.gratis) {
    html = `<div class="dlv-title" style="margin:0;text-align:center;color:#4ade80;">🚚 Envío gratis <span class="dlv-muted">(${r.porMonto ? "por tu compra" : "promo del negocio"})</span></div>`;
  } else if (r.aprox) {
    html = `<div class="dlv-title">🛵 Delivery aprox.</div>
      <div class="dlv-cost"><span class="dlv-muted">${r.distKm.toFixed(1)} km en línea recta</span><b>${money(r.costo)}</b></div>`;
  } else if (r.desde != null) {
    html = `<div class="dlv-title">🛵 Delivery desde ${money(r.desde)}</div>
      <span class="dlv-muted">Incluye ${r.kmIncl} km + ${money(r.porKm)} por km extra. Toca "Usar mi ubicación" para ver tu precio.</span>`;
  } else {
    html = `<div class="dlv-title">🛵 Delivery</div>
      <div class="dlv-cost"><span class="dlv-muted">${esc(r.texto || "Tarifa fija")}</span><b>${money(r.costo)}</b></div>`;
  }

  el.innerHTML = html + aviso + notaGratisFaltante();
  el.classList.remove("hidden");

  const sel = el.querySelector("#deliveryZonaSel");
  if (sel)
    sel.onchange = () => {
      estadoGlobal.zonaDeliverySel = sel.value || null;
      zonaOtraConfirmada = false;
      if (estadoGlobal.zonaDeliverySel === ZONA_OTRA) abrirDialogoZonaOtra();
      else pintarDeliveryInfo();
    };
  refrescarResumenCheckout();
}

export { ZONA_OTRA, abrirDialogoZonaOtra, calcPrecioFinal, calcPrecioOriginal, cartKeyFor, clonarSeleccion, entradasDe, getDeliveryCfg, hora12, horaAMin, infoDeliveryPedido, injectDeliveryStyles, minutosLimaAhora, opcionesDetalleHTML, pintarDeliveryInfo, productoEnCarrito, refrescarResumenCheckout, tiempoEstimadoPedido, valoresDe, zonaOtraConfirmada };
