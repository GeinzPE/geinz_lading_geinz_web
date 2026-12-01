// 19-pintar-sugeridos.js  (líneas 5411-5877 del original)
import { estadoGlobal } from "./00-variables-compartidas.js";
import { carrito, productosPorId } from "./01-config-de-enlaces.js";
import { descuentoVigente } from "./02-ubicacion-gps-del-cliente-opcional-para.js";
import { aplicarVarianteCanje, extrasDeSeleccion, lineaDeCodigo } from "./06-cupones-estado-y-helpers.js";
import { imagenOpcionElegida, precioDesdeInfo, renderQtyControls } from "./15-lightbox-de-imagenes-del-producto.js";
import { calcPrecioFinal, clonarSeleccion, entradasDe, productoEnCarrito } from "./16-logica-del-carrito-map-o-1.js";
import { el, injectOptionsStyles, optEl, primerGrupoIncompleto, textoReglaGrupo } from "./17-vuelo-al-carrito-estilo-clash-royale.js";
import { abrirPanelSug, actualizarNavSug, pintarGrupo, pintarPanelSug, precioSugLinea, refrescarModalOpciones, sugCantTotal, sugMax, sugeridosDisponibles, textoSeleccionCompleto, totalSugeridos } from "./18-todas-marcadas.js";
import { escapeHtmlCarrito, updateCartUI } from "./20-drawer-mobile.js";
import { showToast } from "./23-chips-de-con-cuanto-paga.js";
import { pintarDisponibilidad } from "./24-disponibilidad-por-categoria-producto.js";

function pintarSugeridos(p) {
  const sec = optEl("optionsSugeridos");
  if (!sec) return;
  const lista = sugeridosDisponibles(p);
  if (!lista.length) {
    sec.style.display = "none";
    return;
  }
  let track = sec.querySelector(".opt-sug-track");
  if (!track) {
    sec.innerHTML = `
      <p class="opt-sug-title">También puedes agregar</p>
      <div class="opt-sug-track"></div>
      <div class="opt-sug-nav">
        <button type="button" class="opt-sug-arrow" data-dir="-1" aria-label="Anterior">‹</button>
        <span class="opt-sug-hint"></span>
        <button type="button" class="opt-sug-arrow" data-dir="1" aria-label="Siguiente">›</button>
      </div>
      <div class="opt-sugp" style="display:none"></div>`;
    track = sec.querySelector(".opt-sug-track");
    sec.querySelectorAll(".opt-sug-arrow").forEach((b) => {
      b.onclick = () =>
        track.scrollBy({
          left: Number(b.dataset.dir) * track.clientWidth * 0.8,
          behavior: "smooth",
        });
    });
    track.addEventListener("scroll", () => actualizarNavSug(sec), {
      passive: true,
    });
  }

  const scroll = track.scrollLeft;
  track.innerHTML = "";

  lista.forEach((s) => {
    const tieneVar = (s.condiciones || []).length > 0;
    const n = sugCantTotal(s.id);
    const dd = precioDesdeInfo(s);
    const descInfo = descuentoVigente(s.descuento);
    const precioOrig = s.precio + dd.extra;
    const card = el(
      "div",
      "opt-sug-card" + (n || estadoGlobal.sugAbierto === s.id ? " on" : ""),
    );

    const imgWrap = el("div", "opt-sug-imgwrap");
    if (s.imagen) {
      const img = document.createElement("img");
      img.className = "opt-sug-img";
      img.src = s.imagen;
      img.alt = s.nombre;
      img.loading = "lazy";
      img.onerror = () => img.replaceWith(el("div", "opt-sug-img", "🍽️"));
      imgWrap.appendChild(img);
    } else imgWrap.appendChild(el("div", "opt-sug-img", "🍽️"));
    if (descInfo)
      imgWrap.appendChild(
        el("span", "opt-sug-off", `-${Math.round(descInfo.porcentaje)}%`),
      );
    card.appendChild(imgWrap);
    card.appendChild(el("p", "opt-sug-name", s.nombre));

    const precioBox = el("div", "opt-sug-pricebox");
    if (descInfo)
      precioBox.appendChild(
        el("span", "opt-sug-old", `S/ ${precioOrig.toFixed(2)}`),
      );
    const pr = el(
      "p",
      "opt-sug-price" + (descInfo ? " opt-sug-now" : ""),
      `${dd.varia ? "Desde " : ""}S/ ${dd.precio.toFixed(2)}`,
    );
    precioBox.appendChild(pr);
    card.appendChild(precioBox);

    const ctrl = el("div", "opt-sug-ctrl");
    if (tieneVar) {
      if (n) card.appendChild(el("p", "opt-sug-ok", `✓ ${n} en tu pedido`));
      else card.appendChild(el("p", "opt-sug-opc", "Con opciones"));
      const b = el("button", "add", n ? "+ Otra" : "Elegir opciones");
      b.type = "button";
      b.onclick = () => abrirPanelSug(p, s);
      ctrl.appendChild(b);
    } else {
      const set = (v) => {
        if (v <= 0) delete estadoGlobal.sugeridosModal[s.id];
        else estadoGlobal.sugeridosModal[s.id] = { id: s.id, sel: null, cant: v };
        refrescarModalOpciones(p);
      };
      if (!n) {
        const b = el("button", "add", "Agregar");
        b.type = "button";
        b.disabled = sugMax(s, null) < 1;
        b.onclick = () => set(1);
        ctrl.appendChild(b);
      } else {
        const m = el("button", "", "−");
        m.type = "button";
        m.onclick = () => set(n - 1);
        const a = el("button", "", "+");
        a.type = "button";
        a.disabled = n >= sugMax(s, null);
        a.onclick = () => set(n + 1);
        ctrl.append(m, el("b", "", String(n)), a);
      }
    }
    card.appendChild(ctrl);
    track.appendChild(card);
  });
  track.scrollLeft = scroll;

  const panel = sec.querySelector(".opt-sugp");
  const abierto = estadoGlobal.sugAbierto && lista.find((x) => x.id === estadoGlobal.sugAbierto);
  if (abierto) pintarPanelSug(p, abierto, panel);
  else {
    estadoGlobal.sugAbierto = null;
    panel.style.display = "none";
  }
  sec.style.display = "";
  requestAnimationFrame(() => actualizarNavSug(sec));
  actualizarEstadoBotonConfirmar(p);
}

function abrirOptionsModal(p, seleccionExistente = null, editKey = null) {
  if (!editKey && !estadoGlobal.horarioEstado.abierto) {
    showToast(`🔒 ${estadoGlobal.horarioEstado.mensaje || "El negocio está cerrado ahora"}`);
    return;
  }
  injectOptionsStyles();
  estadoGlobal.modoPromo = false;
  estadoGlobal.productoParaOpciones = p;
  estadoGlobal.cartKeyEnEdicion = editKey;
  estadoGlobal.seleccionOpciones = {};
  estadoGlobal.sugeridosModal = {};
  estadoGlobal.sugAbierto = null;
  estadoGlobal.sugSel = {}; // Obligatorios primero (como KFC / McDonald's)
  estadoGlobal.gruposModal = [...(p.condiciones || [])];
  // Si se está editando una línea del carrito, se recupera su selección
  Object.entries(seleccionExistente || {}).forEach(([k, v]) => {
    const cond = estadoGlobal.gruposModal.find((c) => c.nombre === k);
    if (!cond) return;
    const entradas = entradasDe(v).filter(
      ([n]) => !cond.opciones.find((o) => o.nombre === n)?.agotado,
    );
    if (!entradas.length) return;
    if (cond.conCantidad) estadoGlobal.seleccionOpciones[k] = Object.fromEntries(entradas);
    else if (cond.multiple) estadoGlobal.seleccionOpciones[k] = entradas.map(([n]) => n);
    else estadoGlobal.seleccionOpciones[k] = entradas[0][0];
  });

  // Auto-selección: grupo obligatorio simple con una sola opción disponible
  estadoGlobal.gruposModal.forEach((c) => {
    if (c.multiple || !c.obligatoria || estadoGlobal.seleccionOpciones[c.nombre]) return;
    const libres = c.opciones.filter((o) => !o.agotado);
    if (libres.length === 1) estadoGlobal.seleccionOpciones[c.nombre] = libres[0].nombre;
  });

  document.getElementById("optionsProdNombre").textContent = p.nombre;
  const body = document.getElementById("optionsBody");
  body.innerHTML = "";

  if (p.descripcion) {
    body.appendChild(el("p", "opt-prod-desc", p.descripcion));
  }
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

  if (!editKey && sugeridosDisponibles(p).length) {
    const sug = el("div", "opt-sug");
    sug.id = "optionsSugeridos";
    body.appendChild(sug);
    pintarSugeridos(p);
  }

  const resumen = document.createElement("div");
  resumen.id = "optionsResumen";
  resumen.style.cssText =
    "border-radius:14px; padding:12px 14px; background:rgba(255,255,255,.04); border:1px solid rgba(255,255,255,.08); font-size:13px; line-height:1.6;";
  body.appendChild(resumen);
  resumen.addEventListener("click", (e) => {
    const b = e.target.closest("[data-sug-del]");
    if (!b) return;
    delete estadoGlobal.sugeridosModal[b.dataset.sugDel];
    refrescarModalOpciones(p);
  });
  actualizarResumenOpciones(p);
  actualizarEstadoBotonConfirmar(p);

  document.getElementById("optionsOverlay").classList.add("show");
  document.body.style.overflow = "hidden";
}

// Foto grande arriba del diálogo: cambia con fundido suave según la variante elegida
function actualizarHeroOpciones(p) {
  const hero = optEl("optionsHero");
  if (!hero) return;
  const src = imagenOpcionElegida(p, estadoGlobal.seleccionOpciones) || p.imagen || "";
  if (!src) {
    hero.style.display = "none";
    return;
  }
  hero.style.display = "";
  if (hero.dataset.src === src) return;
  hero.dataset.src = src;
  const front = Number(hero.dataset.front || 0);
  const next = 1 - front;
  const imgs = hero.querySelectorAll("img");
  const imgNext = imgs[next];
  const imgFront = imgs[front];
  const mostrar = () => {
    imgNext.classList.add("show");
    imgFront.classList.remove("show");
    hero.dataset.front = next;
  };
  imgNext.onload = mostrar;
  imgNext.src = src;
  if (imgNext.complete && imgNext.naturalWidth) mostrar();
}

function actualizarResumenOpciones(p) {
  actualizarHeroOpciones(p);
  const box = optEl("optionsResumen");
  if (!box) return;
  const filas = [];
  estadoGlobal.gruposModal.forEach((cond) => {
    entradasDe(estadoGlobal.seleccionOpciones[cond.nombre]).forEach(([nombreOp, cant]) => {
      const op = cond.opciones.find((o) => o.nombre === nombreOp);
      const extraUnit = op?.costoAdicional ? Number(op.costoAdicional) : 0;
      const extraTxt = extraUnit
        ? `+S/ ${(extraUnit * cant).toFixed(2)}`
        : "Incluido";
      filas.push(
        `<div style="display:flex;justify-content:space-between;gap:8px;"><span>• ${escapeHtmlCarrito(cond.nombre)}: ${escapeHtmlCarrito(nombreOp)}${cant > 1 ? ` x${cant}` : ""}</span><span style="color:#9c9ca3;">${extraTxt}</span></div>`,
      );
    });
  });
  const detalle = filas.length
    ? filas.join("")
    : `<div style="color:#9c9ca3;">Aún no has marcado ninguna opción.</div>`;
  const sugFilas = Object.entries(estadoGlobal.sugeridosModal)
    .map(([key, l]) => {
      const s = productosPorId.get(l.id);
      if (!s) return "";
      const det = textoSeleccionCompleto(l.sel);
      return `<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-top:4px;">
      <span>＋ ${escapeHtmlCarrito(s.nombre)} x${l.cant}${det ? `<span style="display:block;color:#9c9ca3;font-size:11.5px;">${escapeHtmlCarrito(det)}</span>` : ""}</span>
      <span style="color:#9c9ca3;white-space:nowrap;">S/ ${(precioSugLinea(l) * l.cant).toFixed(2)}<button type="button" class="opt-sug-del" data-sug-del="${escapeHtmlCarrito(key)}" aria-label="Quitar">✕</button></span>
    </div>`;
    })
    .join("");
  const unit = estadoGlobal.canjeEditCtx
    ? extrasDeSeleccion(p, estadoGlobal.seleccionOpciones)
    : calcPrecioFinal(p, estadoGlobal.seleccionOpciones);
  box.innerHTML = `
    <div style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.05em;color:#9c9ca3;margin-bottom:6px;">Tu selección</div>
    <div style="display:flex;justify-content:space-between;"><span>${estadoGlobal.canjeEditCtx ? "Producto canjeado" : "Precio base"}</span><span>${estadoGlobal.canjeEditCtx ? "🎁 con tus puntos" : "S/ " + calcPrecioFinal(p, null).toFixed(2)}</span></div>
    ${detalle}
    <div style="display:flex;justify-content:space-between;font-weight:800;margin-top:8px;padding-top:8px;border-top:1px solid rgba(255,255,255,.08);">
      <span>${estadoGlobal.canjeEditCtx ? "Extras (se pagan aparte)" : "Precio final (c/u)"}</span><span>S/ ${unit.toFixed(2)}</span>
    </div>
    ${
      sugFilas
        ? `<div style="margin-top:8px;padding-top:8px;border-top:1px dashed rgba(255,255,255,.1);">${sugFilas}</div>
    <div style="display:flex;justify-content:space-between;font-weight:800;margin-top:6px;"><span>Total</span><span>S/ ${(unit + totalSugeridos()).toFixed(2)}</span></div>`
        : ""
    }`;
}

function actualizarEstadoBotonConfirmar(p) {
  const btn = estadoGlobal.modoPromo
    ? document.getElementById("promoDetailAddBtn")
    : document.getElementById("confirmOptionsBtn");
  if (!btn) return;
  const precio = calcPrecioFinal(p, estadoGlobal.seleccionOpciones) + totalSugeridos();
  const falta = primerGrupoIncompleto();
  const textoBase = estadoGlobal.cartKeyEnEdicion ? "Guardar cambios" : "Agregar al carrito";

  const sugS = estadoGlobal.sugAbierto ? productosPorId.get(estadoGlobal.sugAbierto) : null;
  const bloqueado = !!sugS;

  btn.disabled = bloqueado;
  btn.classList.toggle("opt-btn-pending", !!falta && !bloqueado);

  if (sugS) {
    btn.textContent = `Termina de elegir "${sugS.nombre}" para continuar`;
  } else if (falta) {
    btn.textContent = `Elige ${falta.nombre} para continuar`;
  } else if (estadoGlobal.canjeEditCtx) {
    const ex = extrasDeSeleccion(estadoGlobal.productoParaOpciones, estadoGlobal.seleccionOpciones);
    btn.textContent =
      ex > 0
        ? `Guardar opciones · extras +S/ ${ex.toFixed(2)}`
        : "Guardar opciones";
  } else {
    btn.textContent = `${textoBase} · S/ ${precio.toFixed(2)}`;
  }
}

function cerrarOptionsModal() {
  document.getElementById("optionsOverlay").classList.remove("show");
  if (
    !document.getElementById("checkoutOverlay").classList.contains("show") &&
    !document.getElementById("drawer").classList.contains("show")
  ) {
    document.body.style.overflow = "";
  }
  estadoGlobal.productoParaOpciones = null;
  estadoGlobal.cartKeyEnEdicion = null;
  estadoGlobal.sugeridosModal = {};
  estadoGlobal.sugAbierto = null;
  estadoGlobal.sugSel = {};
  estadoGlobal.canjeEditCtx = null;
}

function abrirOptionsModalCanje(entry, p) {
  // para un canje las variantes son opcionales siempre
  const pCanje = {
    ...p,
    condiciones: (p.condiciones || []).map((c) => ({
      ...c,
      obligatoria: false,
    })),
  };
  estadoGlobal.canjeEditCtx = { key: entry.cartKey, codigo: (entry.cuponCodigos || [])[0] };
  abrirOptionsModal(pCanje, entry.seleccion, entry.cartKey);
  document.getElementById("optionsProdNombre").textContent =
    `${p.nombre} · 🎁 canje`;

  const n = (entry.cuponCodigos || []).length;
  if (n > 1) {
    const lbl = document.createElement("label");
    lbl.style.cssText =
      "display:flex;align-items:center;gap:8px;margin:0 0 14px;font-size:12.5px;font-weight:700;color:#e4e4e7;cursor:pointer;";
    lbl.innerHTML = `<input type="checkbox" id="canjeAplicarTodos"> Aplicar a los ${n} canjes de este producto`;
    document.getElementById("optionsBody").prepend(lbl);
  }
}

function guardarOpcionesCanje() {
  const ctx = estadoGlobal.canjeEditCtx;
  const sel = clonarSeleccion(estadoGlobal.seleccionOpciones);
  const id = estadoGlobal.productoParaOpciones.id;
  const linea = carrito.get(ctx.key);
  const todos = document.getElementById("canjeAplicarTodos")?.checked;
  const codigos = todos && linea ? [...linea.cuponCodigos] : [ctx.codigo];

  for (const c of codigos) {
    const k = lineaDeCodigo(c);
    if (k && !aplicarVarianteCanje(k, c, sel)) return; // el aviso ya salió; el diálogo sigue abierto
  }
  cerrarOptionsModal();
  syncCartChange(id);
  showToast("Opciones del canje guardadas");
}

function syncCartChange(id) {
  updateCartUI();
  syncMainListCard(id);
}

function syncMainListCard(id) {
  const p = productosPorId.get(id);
  if (!p) return;
  const cardEl = document.getElementById(`card-${id}`);
  const qtyWrap = document.getElementById(`qty-${id}`);
  if (qtyWrap) renderQtyControls(qtyWrap, p);
  if (cardEl) {
    cardEl.classList.toggle("in-cart", productoEnCarrito(id));
    pintarDisponibilidad(cardEl, document.getElementById(`disp-${id}`), p);
  }
}

function pulseCard(id) {
  const cardEl = document.getElementById(`card-${id}`);
  if (!cardEl) return;
  cardEl.classList.remove("just-added");
  void cardEl.offsetWidth;
  cardEl.classList.add("just-added");
  setTimeout(() => cardEl.classList.remove("just-added"), 700);
}

function animateTotal(el, end) {
  if (!el) return;
  const start = parseFloat(el.textContent) || 0;
  if (Math.abs(end - start) < 0.005) {
    el.textContent = end.toFixed(2);
    return;
  }
  const duration = 380;
  const t0 = performance.now();
  function step(now) {
    const p = Math.min((now - t0) / duration, 1);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = (start + (end - start) * eased).toFixed(2);
    if (p < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

estadoGlobal.prevCartCount = 0;

function calcularPuntosTotales(items) {
  return items.reduce(
    (s, it) => s + (it.puntos ? it.puntos.cantidad * it.cantidad : 0),
    0,
  );
}

export { abrirOptionsModal, abrirOptionsModalCanje, actualizarEstadoBotonConfirmar, actualizarResumenOpciones, animateTotal, calcularPuntosTotales, cerrarOptionsModal, guardarOpcionesCanje, pintarSugeridos, pulseCard, syncCartChange, syncMainListCard };
