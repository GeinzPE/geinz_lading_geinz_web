// Recojo en punto destinado  (líneas 2911-3185 del original)
import { cargarColoresNegocio } from "../../../js/colores_dinamicos/dinamicos.js";
import { estadoGlobal } from "./00-variables-compartidas.js";
import { localidad, mesaId, tiendaId } from "./01-config-de-enlaces.js";
import { letraNegocio } from "./14-carga-progresiva-scroll-infinito.js";
import { getDeliveryCfg, injectDeliveryStyles, pintarDeliveryInfo, refrescarResumenCheckout } from "./16-logica-del-carrito-map-o-1.js";
import { escapeHtmlCarrito } from "./20-drawer-mobile.js";
import { setCollapseOpen } from "./22-modal-de-checkout-datos-del-cliente.js";
import { esCampana } from "./26-campanas-fisicas-el-servidor-cuenta-todo.js";

/* ══════════════ Recojo en punto destinado ══════════════ */
const TIPO_PUNTO = "Recojo en punto";

function getPuntoEntrega() {
  const p = estadoGlobal.bizData?.punto_entrega;
  if (mesaId || !p || p.activo !== true) return null;
  const lat = Number(p.lat),
    lng = Number(p.lng);
  if (
    p.lat == null ||
    p.lng == null ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng)
  )
    return null;
  return {
    nombre: String(p.nombre || "Punto de entrega").trim(),
    referencia: String(p.referencia || "").trim(),
    lat,
    lng,
  };
}

function seleccionarEntrega(val) {
  if (esCampana()) return;
  estadoGlobal.tipoEntrega = val;
  document.querySelectorAll("#entregaToggle .toggle-opt").forEach((o) => {
    const active = o.dataset.val === val;
    o.classList.toggle("active", active);
    o.style.background = active ? "rgb(var(--dr),var(--dg),var(--db))" : "";
  });
  actualizarDireccionPorEntrega();
  pintarDeliveryInfo();
  pintarPuntoEntrega();
  refrescarResumenCheckout();
}

function actualizarDireccionPorEntrega() {
  if (esCampana()) return;

  const dir = document.getElementById("direccionCollapse");
  if (!dir) return;
  const soloDeliveryBn =
    estadoGlobal.tipoTiendaFisica === false && !mesaId && getDeliveryCfg()?.hace !== false;
  document
    .getElementById("soloDeliveryBanner")
    ?.classList.toggle("hidden", !soloDeliveryBn || !!getPuntoEntrega());
  const soloDelivery =
    estadoGlobal.tipoTiendaFisica === false && !mesaId && getDeliveryCfg()?.hace !== false;
  if (soloDelivery) {
    dir.style.setProperty(
      "display",
      estadoGlobal.tipoEntrega === TIPO_PUNTO ? "none" : "block",
      "important",
    );
  } else {
    setCollapseOpen(dir, estadoGlobal.tipoEntrega === "Delivery");
  }
}

function aplicarPuntoEntrega() {
  if (esCampana()) return;

  const toggle = document.getElementById("entregaToggle");
  if (!toggle) return;
  const punto = getPuntoEntrega();
  let opt = toggle.querySelector(`.toggle-opt[data-val="${TIPO_PUNTO}"]`);

  if (!punto) {
    opt?.remove();
    if (estadoGlobal.tipoEntrega === TIPO_PUNTO) {
      const primera = [...toggle.querySelectorAll(".toggle-opt")].find(
        (o) => getComputedStyle(o).display !== "none",
      );
      if (primera) seleccionarEntrega(primera.dataset.val);
    }
  } else if (!opt) {
    opt = document.createElement("div");
    opt.className = "toggle-opt";
    opt.dataset.val = TIPO_PUNTO;
    opt.textContent = "📍 Punto de entrega";
    toggle.appendChild(opt);
  }

  const visibles = [...toggle.querySelectorAll(".toggle-opt")].filter(
    (o) => getComputedStyle(o).display !== "none",
  ).length;
  toggle.style.setProperty(
    "grid-template-columns",
    `repeat(${Math.max(visibles, 1)}, 1fr)`,
  );
  pintarPuntoEntrega();
  actualizarDireccionPorEntrega();
}

function getLocalEntrega() {
  const u = estadoGlobal.bizData?.ubicacion || {};
  const lat = Number(u.latitud),
    lng = Number(u.longitud);
  if (
    u.latitud == null ||
    u.longitud == null ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng)
  )
    return null;
  return {
    nombre: estadoGlobal.bizNombre || "Nuestro local",
    // ajusta estos campos si en tu Firestore la dirección se llama distinto
    referencia: String(
      u.direccion || u.calle || u.referencia || estadoGlobal.bizData?.direccion || "",
    ).trim(),
    lat,
    lng,
  };
}

function pintarPuntoEntrega() {
  let el = document.getElementById("puntoEntregaInfo");
  const esLocal = estadoGlobal.tipoEntrega === "Recojo en local" && !esCampana();
  const punto = esLocal ? getLocalEntrega() : getPuntoEntrega();
  if ((!esLocal && estadoGlobal.tipoEntrega !== TIPO_PUNTO && !esCampana()) || !punto) {
    el?.classList.add("hidden");
    return;
  }
  injectDeliveryStyles();

  if (!document.getElementById("puntoSkelStyle")) {
    const st = document.createElement("style");
    st.id = "puntoSkelStyle";
    st.textContent = `
    .punto-map{position:relative;width:100%;height:190px;border-radius:14px;overflow:hidden;margin-top:10px;
      background:linear-gradient(90deg,rgba(255,255,255,.05) 25%,rgba(255,255,255,.13) 50%,rgba(255,255,255,.05) 75%);
      background-size:200% 100%;animation:puntoShimmer 1.2s linear infinite;}
    .punto-map.loaded{animation:none;background:#0d0d0d;}
    .punto-map iframe{width:100%;height:100%;border:0;opacity:0;transition:opacity .4s ease;}
    .punto-map iframe.loaded{opacity:1;}
    
    .punto-map iframe{pointer-events:auto;touch-action:none;}
.punto-map-expand{position:absolute;top:8px;right:8px;z-index:3;padding:6px 10px;border:none;border-radius:10px;
  font-size:11.5px;font-weight:800;color:#fff;background:rgba(0,0,0,.65);backdrop-filter:blur(6px);cursor:pointer;}
.punto-map:fullscreen{height:100%;width:100%;margin:0;border-radius:0;}
      .punto-map-skel{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;color:#9ca3af;pointer-events:none;transition:opacity .3s ease;}
    .punto-map.loaded .punto-map-skel{opacity:0;}
    @keyframes puntoShimmer{0%{background-position:200% 0}100%{background-position:-200% 0}}`;
    document.head.appendChild(st);
  }

  if (!el) {
    el = document.createElement("div");
    el.id = "puntoEntregaInfo";
    el.className = "dlv-card";
    (
      document.getElementById("deliveryInfo") ||
      document.getElementById("direccionCollapse")
    )?.after(el);
  }

  // Si ya está pintado con el mismo punto, no se vuelve a crear (evita que el mapa recargue)
  const camp = esCampana();
  const key = `${punto.lat},${punto.lng},${punto.nombre},${punto.referencia},${camp},${esLocal}`;
  if (el.dataset.key === key) {
    el.classList.remove("hidden");
    return;
  }
  el.dataset.key = key;

  const embed = `https://www.google.com/maps?q=${punto.lat},${punto.lng}&z=17&output=embed`;
  const ruta = `https://www.google.com/maps/dir/?api=1&destination=${punto.lat},${punto.lng}&travelmode=driving`;
  el.innerHTML = `
    <div class="dlv-title">${esLocal ? "🏬 Recojo en nuestro local" : "📍 Recojo en punto destinado"}</div>
    <div style="font-weight:700;">${escapeHtmlCarrito(punto.nombre)}</div>
    ${punto.referencia ? `<div class="dlv-muted">${escapeHtmlCarrito(punto.referencia)}</div>` : ""}
    ${
      camp
        ? `<div class="dlv-note" style="margin-top:10px;background:rgba(245,210,122,.08);border-color:rgba(245,210,122,.4);color:#f5d27a;">
             🎟️ Acércate a <b>${escapeHtmlCarrito(estadoGlobal.bizNombre || "la tienda")}</b>, muestra el QR que te daremos y te atenderán de inmediato.
           </div>`
        : `<div class="dlv-cost" style="margin-top:10px;">
             <span>🛵 Costo de delivery</span><b style="color:#4ade80;">Gratis</b>
           </div>
           <div class="dlv-muted" style="margin-top:8px;">
             Tú te acercas a este punto a recoger tu pedido, por eso no pagas delivery.
           </div>`
    }
 <div class="punto-map" id="puntoMapWrap">
  <div class="punto-map-skel">🗺️ Cargando mapa…</div>
  <iframe src="${embed}" allowfullscreen referrerpolicy="no-referrer-when-downgrade"
    onload="this.classList.add('loaded');this.parentElement.classList.add('loaded')"></iframe>
  <button type="button" class="punto-map-expand" id="puntoMapExpand">⛶ Ampliar</button>
</div>
    <a href="${ruta}" target="_blank" rel="noopener" class="dlv-muted" style="display:inline-block;margin-top:8px;text-decoration:underline;">Cómo llegar →</a>`;
  el.classList.remove("hidden");
  el.querySelector("#puntoMapExpand").onclick = () => {
    const w = el.querySelector("#puntoMapWrap");
    if (w.requestFullscreen)
      w.requestFullscreen().catch(() =>
        window.open(ruta, "_blank", "noopener"),
      );
    else window.open(ruta, "_blank", "noopener"); // iPhone/Safari: abre Google Maps
  };
}

async function renderTienda(biz) {
  estadoGlobal.bizData = biz;
  estadoGlobal.bizNombre = biz?.nombre_tienda || biz?.nombre || "Catálogo";
  document.getElementById("tiendaNombre").textContent = estadoGlobal.bizNombre;
  document.title = `Carrito · ${estadoGlobal.bizNombre}`;

  const logoUrl = biz?.img_tienda?.logo_tienda || null;
  estadoGlobal._bizLogoUrl = logoUrl;
  estadoGlobal._bizAliasKey = biz.alias_key || null;
  const logoImg = document.getElementById("bizLogo");
  const logoPh = document.getElementById("bizLogoPh");

  // Colores dinámicos (color_marca → logo → nombre). Sin lectura extra: ya tenemos biz.
  cargarColoresNegocio({ id: tiendaId, localidad, biz }).catch((e) =>
    console.warn("colores:", e.message),
  );

  if (logoUrl) {
    logoImg.src = logoUrl;
    logoImg.style.display = "block";
    logoPh.classList.add("hidden");
  } else {
    estadoGlobal._bizLogoUrl = null;
    logoPh.classList.remove("hidden");
    logoPh.classList.add("flex");
  }
  pintarLogoEnBotones();
}

function pintarLogoEnBotones() {
  const logoUrl = estadoGlobal._bizLogoUrl;
  const targets = [
    { imgId: "btnLogoSend", phId: "btnLogoPhSend" },
    { imgId: "btnLogoMobile", phId: "btnLogoPhMobile" },
    { imgId: "btnLogoDesktop", phId: "btnLogoPhDesktop" },
  ];
  targets.forEach(({ imgId, phId }) => {
    const img = document.getElementById(imgId);
    const ph = document.getElementById(phId);
    if (!img || !ph) return;
    if (logoUrl) {
      img.src = logoUrl;
      img.style.display = "block";
      ph.classList.add("hidden");
    } else {
      ph.textContent = letraNegocio();
      ph.classList.remove("hidden");
    }
  });

  const loaderImg = document.getElementById("pedidoLoaderLogo");
  if (loaderImg) {
    if (logoUrl) {
      loaderImg.src = logoUrl;
    } else {
    }
  }
}

function showPedidoLoader() {
  document.getElementById("pedidoLoader")?.classList.remove("hidden");
}

function hidePedidoLoader() {
  document.getElementById("pedidoLoader")?.classList.add("hidden");
}

export { actualizarDireccionPorEntrega, aplicarPuntoEntrega, hidePedidoLoader, pintarPuntoEntrega, renderTienda, seleccionarEntrega, showPedidoLoader };
