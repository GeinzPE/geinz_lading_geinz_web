// Modal de detalle de oferta (🔥 / momentaneas⏰) — igual que perfil  (líneas 547-915 del original)
import { estadoGlobal } from "./00-variables-compartidas.js";
import { aliasNegocio, getLandingBase, localidad, productosPorId, tiendaId } from "./01-config-de-enlaces.js";
import { precioDesdeInfo, productoSinStock } from "./15-lightbox-de-imagenes-del-producto.js";
import { clonarSeleccion } from "./16-logica-del-carrito-map-o-1.js";
import { addToCart, el, injectOptionsStyles, primerGrupoIncompleto, textoReglaGrupo } from "./17-vuelo-al-carrito-estilo-clash-royale.js";
import { pintarGrupo, refrescarModalOpciones, sugeridosDisponibles } from "./18-todas-marcadas.js";
import { actualizarEstadoBotonConfirmar, actualizarResumenOpciones, pintarSugeridos } from "./19-pintar-sugeridos.js";
import { habilitarArrastreSheet } from "./21-arrastrar-bottom-sheets-hacia-abajo-para.js";
import { formatVenceOferta, promoDeliveryGratis, showToast } from "./23-chips-de-con-cuanto-paga.js";

/* ══════════════ Modal de detalle de oferta (🔥 / momentaneas⏰) — igual que perfil ══════════════ */
const PROMO_DETAIL_CSS = `
.promo-detail-modal{
  position:fixed;inset:0;z-index:10006;
  background:rgba(2,2,4,.88);
  backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);
  display:flex;align-items:flex-end;justify-content:center;
  opacity:0;visibility:hidden;
  transition:opacity .3s ease, visibility .3s ease;
}
.promo-detail-modal.show{opacity:1;visibility:visible;}
.promo-detail-box{
  position:relative;width:100%;max-width:560px;max-height:94dvh;
  padding-bottom:env(safe-area-inset-bottom,0px);
  background:#0b0b0d;border:1px solid rgba(var(--dr),var(--dg),var(--db),.28);
  border-bottom:none;border-radius:28px 28px 0 0;overflow:hidden;
  display:flex;flex-direction:column;transform:translateY(100%);
  transition:transform .42s cubic-bezier(.22,.85,.32,1);
  will-change:transform;
  box-shadow:0 -30px 80px -16px rgba(0,0,0,.85), 0 0 60px -14px rgba(var(--dr),var(--dg),var(--db),.4);
}
.promo-detail-modal.show .promo-detail-box{transform:translateY(0);}
.promo-detail-handle{
  width:40px;height:4px;border-radius:999px;background:rgba(255,255,255,.22);
  box-sizing:content-box;padding:14px 40px;background-clip:content-box;
  margin:0 auto;flex-shrink:0;position:relative;z-index:2;
  cursor:grab;touch-action:none;
}
.promo-detail-scroll{overflow-y:auto;flex:1;position:relative;z-index:1;overscroll-behavior:contain;}
.promo-detail-close{
  position:absolute;top:16px;right:16px;z-index:3;width:38px;height:38px;border-radius:50%;
  border:1px solid rgba(255,255,255,.18);background:rgba(0,0,0,.5);color:#fff;font-size:14px;cursor:pointer;
  display:flex;align-items:center;justify-content:center;backdrop-filter:blur(8px);
}
.promo-detail-media{position:relative;width:100%;aspect-ratio:4/3;background:#0d0d0d;flex-shrink:0;margin-top:0;padding:0 14px;}
.promo-detail-media-inner{position:relative;width:100%;height:100%;border-radius:20px;overflow:hidden;}
.promo-detail-media-inner img{width:100%;height:100%;object-fit:cover;display:block;opacity:0;transition:opacity .35s ease;}
.promo-detail-media-inner img.show{opacity:1;}
.promo-detail-media-inner::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg, rgba(0,0,0,0) 50%, rgba(0,0,0,.55) 100%);pointer-events:none;z-index:1;}
.promo-detail-loader{position:absolute;inset:0;z-index:2;display:flex;align-items:center;justify-content:center;background:#0d0d0d;transition:opacity .25s ease, visibility .25s ease;}
.promo-detail-loader.hide{opacity:0;visibility:hidden;}
.promo-detail-loader-card{position:relative;overflow:hidden;width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg, rgba(var(--dr),var(--dg),var(--db),.18), rgba(var(--dr),var(--dg),var(--db),.05));}
.promo-detail-loader-spinner{width:34px;height:34px;border-radius:50%;border:3px solid rgba(var(--dr),var(--dg),var(--db),.25);border-top-color:rgba(var(--dr),var(--dg),var(--db),.95);animation:promoDetailSpin .75s linear infinite;}
@keyframes promoDetailSpin{to{transform:rotate(360deg);}}
.promo-detail-expiry{position:absolute;top:14px;left:14px;z-index:3;display:none;padding:.45rem .9rem;border-radius:999px;font-size:.72rem;font-weight:700;background:rgba(20,12,12,.6);color:#fca5a5;border:1px solid rgba(252,165,165,.4);align-items:center;gap:6px;}
.promo-detail-expiry::before{content:"";width:6px;height:6px;border-radius:50%;background:currentColor;flex-shrink:0;}
.promo-detail-price{
  position:absolute;left:14px;bottom:14px;z-index:3;display:none;align-items:center;
  font-size:20px;font-weight:900;color:#fff;padding:.5rem 1.15rem;border-radius:999px;
  background:rgba(8,8,10,.55);backdrop-filter:blur(14px);border:1px solid rgba(255,255,255,.18);
  box-shadow:0 8px 24px -6px rgba(0,0,0,.6);
}
.promo-detail-price::before{content:"";width:7px;height:7px;border-radius:50%;background:rgb(var(--dr),var(--dg),var(--db));margin-right:8px;box-shadow:0 0 8px rgb(var(--dr),var(--dg),var(--db));}
.promo-detail-body{padding:22px 24px 26px;position:relative;z-index:1;}
.promo-detail-title{font-size:21px;font-weight:800;color:#fff;line-height:1.3;margin:0 0 12px;}
.promo-detail-desc{font-size:14.5px;line-height:1.7;color:#b0b3bc;white-space:pre-wrap;margin:0 0 20px;}
.promo-detail-actions{display:flex;align-items:center;gap:10px;}
.promo-detail-btn{
  flex:1;position:relative;overflow:hidden;display:flex;align-items:center;justify-content:center;gap:8px;
  padding:14px 16px;border-radius:16px;font-size:14px;font-weight:800;color:#fff;cursor:pointer;border:none;
  background:linear-gradient(135deg,rgb(var(--dr),var(--dg),var(--db)),rgba(var(--dr),var(--dg),var(--db),.7));
  box-shadow:0 10px 24px -8px rgba(var(--dr),var(--dg),var(--db),.5);
  transition:transform .18s ease, filter .18s ease;
}
.promo-detail-btn:hover{transform:translateY(-2px);filter:brightness(1.06);}
.promo-detail-btn:active{transform:scale(.96);}
.promo-detail-btn-share{
  flex:0 0 auto;
  background:rgba(255,255,255,.06);
  border:1px solid rgba(255,255,255,.14);
  box-shadow:none;
}
@media (min-width:768px){
  .promo-detail-modal{align-items:center;padding:28px;}
  .promo-detail-box{border-radius:30px;max-height:86vh;padding-bottom:0;border-bottom:1px solid rgba(var(--dr),var(--dg),var(--db),.28);transform:scale(.9) translateY(18px);}
  .promo-detail-modal.show .promo-detail-box{transform:scale(1) translateY(0);}
  .promo-detail-handle{display:none;}
  .promo-detail-media{aspect-ratio:16/8;margin-top:0;padding:0;}
  .promo-detail-media-inner{border-radius:0;}
  .promo-detail-body{padding:30px 34px 34px;}
  .promo-detail-title{font-size:24px;}
}
`;

const PEDIDO_MESA_CSS = `
.pa-steps{position:relative;display:flex;padding:4px 0 2px;}
.pa-track{position:absolute;top:21px;left:16.66%;right:16.66%;height:3px;border-radius:99px;background:rgba(255,255,255,.08);overflow:hidden;}
.pa-fill{height:100%;width:0;border-radius:99px;background:linear-gradient(90deg,rgba(var(--dr),var(--dg),var(--db),.6),rgb(var(--dr),var(--dg),var(--db)));transition:width .7s cubic-bezier(.22,1,.36,1);}
.pa-step{flex:1;text-align:center;position:relative;z-index:1;}
.pa-dot{width:38px;height:38px;margin:0 auto 7px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:16px;
  background:#14141a;border:2px solid rgba(255,255,255,.1);filter:grayscale(1);opacity:.45;transition:all .4s ease;}
.pa-step.done .pa-dot{filter:none;opacity:1;background:rgba(var(--dr),var(--dg),var(--db),.18);border-color:rgb(var(--dr),var(--dg),var(--db));}
.pa-step.now .pa-dot{filter:none;opacity:1;background:rgb(var(--dr),var(--dg),var(--db));border-color:transparent;animation:paPulse 1.8s ease-in-out infinite;}
@keyframes paPulse{0%,100%{box-shadow:0 0 0 0 rgba(var(--dr),var(--dg),var(--db),.5);}50%{box-shadow:0 0 0 9px rgba(var(--dr),var(--dg),var(--db),0);}}
.pa-lbl{font-size:10.5px;font-weight:800;letter-spacing:.02em;color:#6b7280;transition:color .3s;}
.pa-step.done .pa-lbl,.pa-step.now .pa-lbl{color:#fff;}
.pa-wait{display:flex;align-items:center;gap:10px;padding:12px 14px;border-radius:16px;font-size:13px;font-weight:700;
  background:rgba(251,191,36,.1);border:1px solid rgba(251,191,36,.3);color:#fbbf24;}
.pa-wait i{width:8px;height:8px;border-radius:50%;background:currentColor;animation:paPulse 1.4s infinite;}
.pa-pay-title{font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.06em;color:#9ca3af;margin-bottom:8px;}
.pa-pay{display:flex;align-items:center;gap:12px;padding:12px;border-radius:16px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);margin-bottom:8px;}
.pa-pay-logo{width:42px;height:42px;border-radius:12px;object-fit:contain;background:#fff;padding:4px;flex-shrink:0;}
.pa-pay-info{flex:1;min-width:0;}
.pa-pay-name{font-weight:800;font-size:13.5px;}
.pa-pay-sub{font-size:12px;color:#9ca3af;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.pa-pay-num{font-family:monospace;font-size:14px;font-weight:700;letter-spacing:.04em;}
.pa-copy{padding:7px 11px;border-radius:10px;font-size:11.5px;font-weight:800;border:none;cursor:pointer;color:#fff;background:rgba(var(--dr),var(--dg),var(--db),.25);}
.pa-copy:active{transform:scale(.95);}
.pa-qr{width:64px;height:64px;border-radius:10px;background:#fff;padding:3px;cursor:zoom-in;flex-shrink:0;}
`;

function injectPromoDetailStyles() {
  if (document.getElementById("promoDetailStyle")) return;
  const st = document.createElement("style");
  st.id = "promoDetailStyle";
  st.textContent = PROMO_DETAIL_CSS;
  document.head.appendChild(st);
}

function bindPromoDetailModal() {
  if (document.getElementById("promoDetailModal")) return;
  injectPromoDetailStyles();
  const modal = document.createElement("div");
  modal.id = "promoDetailModal";
  modal.className = "promo-detail-modal";
  modal.innerHTML = `
  <div class="promo-detail-box">
    <div class="promo-detail-handle"></div>
    <div class="promo-detail-scroll">
      <div class="promo-detail-media">
        <div class="promo-detail-media-inner">
          <div class="promo-detail-loader" id="promoDetailLoader">
            <div class="promo-detail-loader-card"><span class="promo-detail-loader-spinner"></span></div>
          </div>
          <span class="promo-detail-expiry" id="promoDetailExpiry"></span>
          <img id="promoDetailImg" src="" alt="">
          <span class="promo-detail-price" id="promoDetailPrice"></span>
        </div>
        <button class="promo-detail-close" id="promoDetailClose" aria-label="Cerrar">✕</button>
      </div>
      <div class="promo-detail-body">
        <h3 class="promo-detail-title" id="promoDetailTitle"></h3>
        <p class="promo-detail-desc" id="promoDetailDesc"></p>
        <p class="promo-detail-delivery" id="promoDetailDelivery">🚚 ¡Cómpralo con delivery gratis!</p>
                <div id="pd_body"></div>
       <div class="promo-detail-actions" id="promoDetailActions">
  <button class="promo-detail-btn" id="promoDetailAddBtn">🛒 Agregar al carrito</button>
  <button class="promo-detail-btn promo-detail-btn-share" id="promoDetailShareBtn">📤 Compartir</button>
</div>
      </div>
    </div>
  </div>`;
  document.body.appendChild(modal);
  habilitarArrastreSheet({
    sheet: modal.querySelector(".promo-detail-box"),
    zonas: [modal.querySelector(".promo-detail-handle")],
    overlay: modal,
    cerrar: cerrarPromoDetailModal,
    mq: "(max-width: 767px)", // en md+ es un modal centrado
  });
  document
    .getElementById("promoDetailClose")
    .addEventListener("click", cerrarPromoDetailModal);
  modal.addEventListener("click", (e) => {
    if (e.target.id === "promoDetailModal") cerrarPromoDetailModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modal.classList.contains("show"))
      cerrarPromoDetailModal();
  });
}

function cerrarPromoDetailModal() {
  document.getElementById("promoDetailModal")?.classList.remove("show");
  estadoGlobal.modoPromo = false;
  estadoGlobal.sugeridosModal = {};
  estadoGlobal.sugAbierto = null;
  estadoGlobal.sugSel = {};
  if (
    !document.getElementById("checkoutOverlay")?.classList.contains("show") &&
    !document.getElementById("drawer")?.classList.contains("show") &&
    !document.getElementById("optionsOverlay")?.classList.contains("show")
  ) {
    document.body.style.overflow = "";
  }
}

let _promoDetailToken = 0;

function urlCompartirPromo(p) {
  const base = getLandingBase();
  const id = String(p.promoId || "");
  const alias = aliasNegocio || estadoGlobal._bizAliasKey;
  const ruta = window.__NEGOCIO_HOSTNAME__
    ? `${base}/carrito`
    : alias
      ? `${base}/perfil/${encodeURIComponent(alias)}/carrito-oferta`
      : null;
  if (ruta) return `${ruta}?oferta=${encodeURIComponent(id)}&v=1`;
  return `${base}/api/share?t=ti&id=${encodeURIComponent(tiendaId)}&l=${encodeURIComponent(localidad)}`;
}

function abrirPromoDetailModal(p) {
  bindPromoDetailModal();
  const modal = document.getElementById("promoDetailModal");
  const img = document.getElementById("promoDetailImg");
  const loader = document.getElementById("promoDetailLoader");
  const token = ++_promoDetailToken;

  img.classList.remove("show");
  img.src = "";
  loader.classList.remove("hide");
  img.onload = () => {
    if (token !== _promoDetailToken) return;
    loader.classList.add("hide");
    img.classList.add("show");
  };
  img.onerror = () => {
    if (token !== _promoDetailToken) return;
    loader.classList.add("hide");
  };
  img.alt = p.nombre || "Oferta";
  img.src = p.imagen || (p.imagenes && p.imagenes[0]) || "";

  document.getElementById("promoDetailTitle").textContent = p.nombre || "";
  document.getElementById("promoDetailDesc").textContent = p.descripcion || "";
  document.getElementById("promoDetailDelivery").style.display =
    promoDeliveryGratis(p) ? "flex" : "none";
  const priceEl = document.getElementById("promoDetailPrice");
  const ddPromo = precioDesdeInfo(p);
  priceEl.textContent = `${ddPromo.varia ? "Desde " : ""}S/ ${ddPromo.precio.toFixed(2)}`;
  priceEl.style.display = "inline-flex";

  const expiryEl = document.getElementById("promoDetailExpiry");
  if (p.esOfertaTiempo && p.expiraEn) {
    expiryEl.textContent = formatVenceOferta(p.expiraEn);
    expiryEl.style.display = "inline-flex";
  } else {
    expiryEl.style.display = "none";
  }

  /* ── Opciones + "También puedes agregar" dentro del mismo diálogo ── */
  estadoGlobal.modoPromo = false;
  estadoGlobal.sugeridosModal = {};
  estadoGlobal.sugAbierto = null;
  estadoGlobal.sugSel = {};
  estadoGlobal.seleccionOpciones = {};
  estadoGlobal.productoParaOpciones = null;
  estadoGlobal.cartKeyEnEdicion = null;
  const body = document.getElementById("pd_body");
  body.innerHTML = "";
  const cerrado = !estadoGlobal.horarioEstado.abierto;
  const tieneOpc =
    (!cerrado && p.condiciones && p.condiciones.length) ||
    sugeridosDisponibles(p).length > 0;

  if (tieneOpc) {
    injectOptionsStyles();
    estadoGlobal.modoPromo = true;
    estadoGlobal.gruposModal = [...(p.condiciones || [])];
    estadoGlobal.gruposModal.forEach((c) => {
      if (c.multiple || !c.obligatoria) return;
      const libres = c.opciones.filter((o) => !o.agotado);
      if (libres.length === 1) estadoGlobal.seleccionOpciones[c.nombre] = libres[0].nombre;
    });
    estadoGlobal.gruposModal.forEach((cond) => {
      const sec = el("div", "opt-grp");
      sec.dataset.grp = cond.nombre;
      const head = el("div", "opt-grp-head");
      const t = el("div");
      t.appendChild(el("p", "opt-grp-title", cond.nombre));
      t.appendChild(el("p", "opt-grp-rule", textoReglaGrupo(cond)));
      head.append(t, el("span", "opt-badge"));
      sec.append(head, el("div", "opt-list"));
      body.appendChild(sec);
      pintarGrupo(p, cond, sec);
    });
    if (sugeridosDisponibles(p).length) {
      const sug = el("div", "opt-sug");
      sug.id = "pd_optionsSugeridos";
      body.appendChild(sug);
      pintarSugeridos(p);
    }
    const resumen = document.createElement("div");
    resumen.id = "pd_optionsResumen";
    resumen.style.cssText =
      "border-radius:14px;padding:12px 14px;margin-bottom:16px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);font-size:13px;line-height:1.6;";
    body.appendChild(resumen);
    resumen.addEventListener("click", (e) => {
      const b = e.target.closest("[data-sug-del]");
      if (!b) return;
      delete estadoGlobal.sugeridosModal[b.dataset.sugDel];
      refrescarModalOpciones(p);
    });
    actualizarResumenOpciones(p);
  }

  const addBtn = document.getElementById("promoDetailAddBtn");
  const sinStockPromo = productoSinStock(p);
  const bloqueado = sinStockPromo || cerrado;
  if (tieneOpc) actualizarEstadoBotonConfirmar(p);
  else
    addBtn.textContent = `🛒 Agregar al carrito · S/ ${Number(p.precio || 0).toFixed(2)}`;
  addBtn.disabled = sinStockPromo || (tieneOpc && !!estadoGlobal.sugAbierto);
  if (sinStockPromo) addBtn.textContent = "Sin stock disponible";
  else if (cerrado) addBtn.textContent = "🔒 Cerrado ahora";
  addBtn.onclick = () => {
    if (bloqueado) return;
    if (sinStockPromo) return;
    if (!tieneOpc) {
      addToCart(p);
      cerrarPromoDetailModal();
      return;
    }
    const falta = primerGrupoIncompleto();
    if (falta) {
      const sec = [...document.querySelectorAll("#pd_body .opt-grp")].find(
        (s) => s.dataset.grp === falta.nombre,
      );
      if (sec) {
        sec.scrollIntoView({ behavior: "smooth", block: "center" });
        sec.classList.remove("shake");
        void sec.offsetWidth;
        sec.classList.add("shake");
      }
      showToast(`Elige una opción en "${falta.nombre}"`);
      return;
    }
    if (estadoGlobal.sugAbierto) {
      showToast(
        "Termina de elegir las opciones del producto sugerido o ciérralas con ✕",
      );
      return;
    }
    const sugs = Object.entries(estadoGlobal.sugeridosModal);
    addToCart(p, clonarSeleccion(estadoGlobal.seleccionOpciones));
    sugs.forEach(([, l]) => {
      const s = productosPorId.get(l.id);
      if (s) for (let i = 0; i < l.cant; i++) addToCart(s, l.sel);
    });
    cerrarPromoDetailModal();
  };

  const shareBtn = document.getElementById("promoDetailShareBtn");
  shareBtn.onclick = async () => {
    const texto = `Mira esta promo en ${estadoGlobal.bizNombre} 🎁\n${urlCompartirPromo(p)}`;
    if (navigator.share) {
      try {
        await navigator.share({ text: texto });
        return;
      } catch (e) {
        if (e?.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(texto);
      showToast("Link copiado 📋");
    } catch {
      showToast("No se pudo copiar el link");
    }
  };

  modal.classList.add("show");
  document.body.style.overflow = "hidden";
}

export { PEDIDO_MESA_CSS, abrirPromoDetailModal };
