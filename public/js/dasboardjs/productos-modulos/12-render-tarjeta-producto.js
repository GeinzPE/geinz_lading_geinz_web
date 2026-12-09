// Render Tarjeta Producto  (líneas 3489-3818 del original)
import { updateDoc, doc } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { compartido } from "./00-variables-compartidas.js";
import "./11-c-mayusculas-minusculas-a-toda-la-catego.js"; // fija el orden de carga
import { descuentoVigente, productosRef } from "./01-rendimiento-css-anti-lag-y-anti-parpadeo.js";
import { htmlMargen } from "./02-super-avanzado-receta-con-insumos.js";
import { tieneReceta, toast } from "./04-super-avanzado-costo-por-variante.js";
import { STOCK_BAJO_UMBRAL, askConfirm, loadedImageUrls } from "./05-codigo-numerico-escaner.js";
import { carritoPerfilActual, parchePerfil, toggleProductoEnCarritoPerfil } from "./07-carrito-de-perfil.js";
import { abrirModalEditarProducto, eliminarProducto, textoVigenciaDescuento } from "./11-c-mayusculas-minusculas-a-toda-la-catego.js";
import { ico } from "./00-iconos.js";
import { ultimoIngreso, fmtCorta } from "./19-ingresos-inventario.js";
import { resumenDanados } from "./22-danados-inventario.js";
import { marcarCardMenu } from "./20-menu-por-fecha.js";
/* ---------------- Render Tarjeta Producto ---------------- */
function renderProductoCard(categoriaId, productoId, data) {
  compartido._hayCardsNuevas = true;
  const card = document.createElement("div");
  card.className =
    "producto-card group relative flex flex-col rounded-2xl bg-[#0d0a17] border border-purple-900/20 overflow-hidden cursor-pointer";

  card.dataset.nombre = (
    data.nombre +
    " " +
    (data.descripcion || "") +
    " " +
    (data.codigo_barras || "") +
    " " +
    productoId
  ).toLowerCase();
  card.dataset.disponible = data.disponible ? "true" : "false";
  card.dataset.agotadoHoy = data.agotadoHoy ? "true" : "false";
  card.dataset.stock = typeof data.stock === "number" ? String(data.stock) : "";
  card.addEventListener("click", (e) => {
    if (e.target.closest("button")) return;
    abrirModalEditarProducto(categoriaId, productoId, data);
  });

  const imagenes = data.imagenes || [];
  imagenes.forEach((img) => {
    /* se marca al cargar la imagen */
  });

  const descuentoInfo = descuentoVigente(data.descuento);
  card.dataset.descuento = descuentoInfo ? "true" : "false";
  const enCarritoInicial = carritoPerfilActual.some(
    (p) => p.productoId === productoId,
  );
  card.dataset.carrito = enCarritoInicial ? "true" : "false";
  if (enCarritoInicial) card.classList.add("en-carrito-card");
  /* ---------- IMAGEN ---------- */
  const imgWrap = document.createElement("div");
  imgWrap.className =
    "relative w-full aspect-square bg-[#05040a] overflow-hidden border-b border-purple-900/20";
  imgWrap.innerHTML = `
    <div class="img-placeholder-fallback">
      <img src="../img/logo geinz.png" alt="" loading="lazy" decoding="async">
    </div>`;
  if (imagenes.length) {
    const imgEl = document.createElement("img");
    const src = imagenes[0].thumb?.url || imagenes[0].url;
    imgEl.src = src;
    imgEl.loading = "lazy";
    imgEl.decoding = "async";
    imgEl.fetchPriority = "low";
    imgEl.width = 300;
    imgEl.height = 300;
    if (loadedImageUrls.has(src)) imgEl.style.opacity = "1";
    else imgEl.style.opacity = "0";
    imgEl.onload = () => {
      imgEl.style.opacity = "1";
      loadedImageUrls.add(src);
    };
    imgEl.className = "img-real-foto w-full h-full object-cover block";
    imgEl.onerror = () => imgEl.classList.add("is-broken");
    imgWrap.appendChild(imgEl);
  }
  if (descuentoInfo) {
    const badge = document.createElement("div");
    badge.className = "prod-descuento-badge-admin";
    badge.textContent = `-${Math.round(descuentoInfo.porcentaje)}%`;
    imgWrap.appendChild(badge);
  }
  const cartBadge = document.createElement("div");
  cartBadge.className = "prod-carrito-badge";
  cartBadge.title = "En el carrito de perfil";
  cartBadge.style.display = enCarritoInicial ? "flex" : "none";
  cartBadge.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18M16 10a4 4 0 0 1-8 0"/></svg>`;
  imgWrap.appendChild(cartBadge);

  /* ---------- CUERPO ---------- */
  const body = document.createElement("div");
  body.className = "pc-body flex flex-col p-3.5 flex-1 justify-between gap-3";

  const infoSection = document.createElement("div");

  const nombreEl = document.createElement("h3");
  nombreEl.className =
    "pc-nombre font-bold text-[15px] text-white leading-snug line-clamp-1";
  nombreEl.textContent = data.nombre;

  const descEl = document.createElement("p");
  descEl.className =
    "pc-desc text-xs text-purple-300/60 mt-1 line-clamp-2 leading-relaxed";
  descEl.textContent = data.descripcion || "Sin descripción adicional.";

  infoSection.appendChild(nombreEl);
  infoSection.appendChild(descEl);

  /* ---------- VARIANTES (máx. 3 chips por grupo, el resto "+N") ---------- */
  const condiciones = data.condiciones || [];
  if (condiciones.length) {
    const condWrap = document.createElement("div");
    condWrap.className = "pc-cond flex flex-col gap-1.5 mt-2.5";
    condiciones.forEach((cond) => {
      const activas = (cond.opciones || []).filter((o) => o.activo);
      if (!activas.length) return;
      const row = document.createElement("div");
      row.className = "flex flex-wrap items-center gap-1";
      const tag = document.createElement("span");
      tag.className = "text-[10px] font-mono text-purple-400/60 mr-0.5";
      tag.textContent = `${cond.nombre}:`;
      row.appendChild(tag);

      activas.slice(0, 3).forEach((op) => {
        const sinStock = typeof op.stock === "number" && op.stock <= 0;
        const stockBajo =
          typeof op.stock === "number" && op.stock < STOCK_BAJO_UMBRAL;
        const chip = document.createElement("span");
        chip.className = `text-[10px] px-1.5 py-0.5 rounded-md border whitespace-nowrap ${
          sinStock
            ? "bg-rose-950/40 border-rose-500/20 text-rose-300"
            : stockBajo
              ? "bg-amber-950/40 border-amber-500/20 text-amber-300"
              : "bg-purple-950/40 border-purple-800/30 text-purple-300"
        }`;
        let txt = op.nombre;
        if (op.costoAdicional)
          txt += ` +${Number(op.costoAdicional).toFixed(2)}`;
        if (typeof op.stock === "number") txt += ` · ${op.stock}`;
        chip.textContent = txt;
        row.appendChild(chip);
      });
      if (activas.length > 3) {
        const mas = document.createElement("span");
        mas.className = "text-[10px] text-purple-400/50";
        mas.textContent = `+${activas.length - 3}`;
        row.appendChild(mas);
      }
      condWrap.appendChild(row);
    });
    infoSection.appendChild(condWrap);
  }

  /* ---------- PARTE INFERIOR ---------- */
  const bottomSection = document.createElement("div");
  bottomSection.className =
    "pt-3 border-t border-purple-900/20 flex flex-col gap-2.5";

  if (descuentoInfo) {
    const promo = document.createElement("div");
    promo.className =
      "pc-promo rounded-lg bg-rose-950/40 border border-rose-500/30 px-2.5 py-1.5 text-[11px] text-rose-200 leading-snug";
        promo.innerHTML = `<strong class="font-bold">${ico("descuento")} -${Math.round(descuentoInfo.porcentaje)}% OFF</strong>
      <span class="pc-promo-vig block text-[10px] text-rose-300/70 font-mono">${textoVigenciaDescuento(data.descuento, descuentoInfo)}</span>`;
    bottomSection.appendChild(promo);
  } else if (data.descuento?.activo && data.descuento.modo === "dias_semana") {
    const prog = document.createElement("div");
    prog.className =
      "pc-promo text-[10px] text-rose-300/50 font-mono leading-snug";
       prog.innerHTML = `${ico("descuento")} -${Math.round(data.descuento.porcentaje)}% programado · ${textoVigenciaDescuento(data.descuento, {})}`;
    bottomSection.appendChild(prog);
  }

  const priceRow = document.createElement("div");
  priceRow.className = "flex flex-wrap items-end justify-between gap-2";

  const precioEl = document.createElement("div");
  precioEl.className =
    "pc-precio flex flex-col leading-tight whitespace-nowrap";
  if (descuentoInfo) {
    const precioFinal =
      Number(data.precio) * (1 - descuentoInfo.porcentaje / 100);
    precioEl.innerHTML = `
<span class="font-mono text-[12px] text-purple-200/80 line-through decoration-rose-400 decoration-2">S/ ${Number(data.precio).toFixed(2)}</span>
      <span class="font-mono text-lg font-bold text-rose-300">S/ ${precioFinal.toFixed(2)}</span>`;
  } else {
    precioEl.innerHTML = `<span class="font-mono text-lg font-bold text-violet-300">S/ ${Number(data.precio).toFixed(2)}</span>`;
  }
  priceRow.appendChild(precioEl);

  const hayStock = typeof data.stock === "number";
  if (!hayStock) marcarCardMenu(card, categoriaId, productoId, data);
  const hayProd = typeof data.produccion === "number" && data.produccion > 0;
  if (hayStock || hayProd) {
    const badges = document.createElement("div");
    badges.className = "pc-badges";
    if (hayStock) {
      const stockColor =
        data.stock <= 0
          ? "bg-rose-950/40 text-rose-400 border-rose-500/20"
          : data.stock < STOCK_BAJO_UMBRAL
            ? "bg-amber-950/40 text-amber-400 border-amber-500/20"
            : "bg-emerald-950/40 text-emerald-400 border-emerald-500/20";
      const stockEl = document.createElement("span");
      stockEl.className = `font-mono text-[11px] px-2 py-1 rounded-lg border whitespace-nowrap ${stockColor}`;
      stockEl.textContent = data.menuFecha
        ? `Porciones ${data.stock}`
        : `Stock ${data.stock}`;
      stockEl.classList.add("cursor-pointer");
      stockEl.title = "Editar inventario";
      stockEl.addEventListener("click", (e) => {
        e.stopPropagation();
        abrirModalEditarProducto(categoriaId, productoId, data, {
          sec: "sec-inventario",
          input: "input-prod-stock",
        });
      });
      badges.appendChild(stockEl);
      const venderEl = marcarCardMenu(card, categoriaId, productoId, data);
      if (venderEl) badges.appendChild(venderEl);
    }
    if (hayProd) {
      const prodEl = document.createElement("span");
      prodEl.className = "pc-badge-prod";
        prodEl.innerHTML = `${ico("produccion")} Prod. ${data.produccion}`;
      prodEl.title = `Total: ${(Number(data.stock) || 0) + data.produccion}`;
      prodEl.classList.add("cursor-pointer");
      prodEl.addEventListener("click", (e) => {
        e.stopPropagation();
        abrirModalEditarProducto(categoriaId, productoId, data, {
          sec: "sec-produccion",
          input: "input-prod-produccion",
        });
      });
      badges.appendChild(prodEl);
    }
    priceRow.appendChild(badges);
  }

  let margenEl = null;
  if (tieneReceta(data)) {
    card._data = data;
    card._desc = descuentoInfo ? descuentoInfo.porcentaje : 0;
    margenEl = document.createElement("div");
    margenEl.className =
      "pc-margen font-mono text-[10.5px] rounded-lg bg-[#05040a] border border-purple-900/20 px-2 py-1.5";
    margenEl.innerHTML = htmlMargen(data, card._desc);
  }

  // Último ingreso de mercadería (viene en el mismo doc: 0 lecturas extra)
  let ingresoEl = null;
  const ultIng = ultimoIngreso(data);
  if (ultIng) {
    ingresoEl = document.createElement("div");
    ingresoEl.className =
      "pc-ingreso font-mono text-[10.5px] text-purple-300/70 truncate cursor-pointer";
    ingresoEl.innerHTML = `${ico("fecha", 13)} Ingresó ${fmtCorta(ultIng.fecha)} · +${ultIng.cantidad}${ultIng.vence ? ` · vence ${fmtCorta(ultIng.vence)}` : ""}`;
    ingresoEl.title = "Ver historial de ingresos";
    ingresoEl.addEventListener("click", (e) => {
      e.stopPropagation();
      abrirModalEditarProducto(categoriaId, productoId, data, {
        sec: "sec-inventario",
        input: "input-ing-cantidad",
      });
    });
  }

  // Dañados acumulados (mismo doc: 0 lecturas extra)
  let danadoEl = null;
  const resDan = resumenDanados(data);
  if (resDan) {
    danadoEl = document.createElement("div");
    danadoEl.className =
      "pc-ingreso font-mono text-[10.5px] text-red-300/80 truncate cursor-pointer";
    danadoEl.textContent = `⚠ Dañados: ${resDan.total} · último ${fmtCorta(resDan.ultimo.fecha)} (−${resDan.ultimo.cantidad})`;
    danadoEl.title = "Ver historial de dañados";
    danadoEl.addEventListener("click", (e) => {
      e.stopPropagation();
      abrirModalEditarProducto(categoriaId, productoId, data, {
        sec: "sec-inventario",
        input: "input-dan-cantidad",
      });
    });
  }

  const codeEl = document.createElement("div");
  codeEl.className =
    "pc-code font-mono text-[10px] text-purple-400/40 truncate";
  codeEl.textContent = `#${data.codigo_barras || productoId.slice(0, 8)}`;
  codeEl.title = data.codigo_barras || productoId;

  const actionRow = document.createElement("div");
  actionRow.className = "flex items-center gap-1.5 flex-wrap";

  const estadoBtn = document.createElement("button");
  estadoBtn.type = "button";
  estadoBtn.className = `inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-[10px] font-mono font-semibold uppercase tracking-wide border ${
    data.disponible
      ? "bg-emerald-950/40 text-emerald-400 border-emerald-500/20 hover:bg-emerald-900/40"
      : "bg-rose-950/40 text-rose-400 border-rose-500/20 hover:bg-rose-900/40"
  }`;
  estadoBtn.title = data.disponible
    ? "Disponible (clic para marcar agotado)"
    : "Agotado (clic para activar)";
  estadoBtn.innerHTML = `<span class="w-1.5 h-1.5 rounded-full ${data.disponible ? "bg-emerald-400" : "bg-rose-400"}"></span><span class="pc-estado-txt">${data.disponible ? "Disponible" : "Agotado"}</span>`;
  estadoBtn.addEventListener("click", async (e) => {
    e.stopPropagation();
    estadoBtn.disabled = true;
    try {
      await updateDoc(doc(productosRef(categoriaId), productoId), {
        disponible: !data.disponible,
      });
      parchePerfil(productoId, { disponible: !data.disponible });
    } catch (err) {
      console.error(err);
      toast("Error al cambiar disponibilidad.", "error");
    } finally {
      estadoBtn.disabled = false;
    }
  });

  const agotadoHoyBtn = document.createElement("button");
  agotadoHoyBtn.type = "button";
  agotadoHoyBtn.title = "Marcar/quitar 'Agotado hoy' (mañana vuelve solo)";
  agotadoHoyBtn.className = `pc-btn-agotadohoy inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-mono font-semibold uppercase tracking-wide border ${
    data.agotadoHoy
      ? "bg-orange-950/40 text-orange-400 border-orange-500/20 hover:bg-orange-900/40"
      : "bg-purple-950/30 text-purple-400/50 border-purple-800/20 hover:bg-purple-900/30"
  }`;
  agotadoHoyBtn.innerHTML = `<span>${ico("agotadoHoy")}</span><span class="pc-agotadohoy-txt">${data.agotadoHoy ? "Agotado hoy" : "Agotar hoy"}</span>`;
  agotadoHoyBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    abrirModalEditarProducto(categoriaId, productoId, data, {
      sec: "sec-disponibilidad",
      input: "input-prod-agotado-hoy",
    });
  });
  const iconBtnBase =
    "w-7 h-7 flex items-center justify-center rounded-lg text-purple-400/50";

  const carritoBtn = document.createElement("button");
  carritoBtn.type = "button";
  carritoBtn.dataset.carritoPerfilBtn = "1";
  carritoBtn.dataset.productoId = productoId;
  carritoBtn.className = `${iconBtnBase} hover:text-amber-300 hover:bg-amber-950/30`;
  carritoBtn.title = "Agregar al carrito de perfil";
  carritoBtn.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18M16 10a4 4 0 0 1-8 0"/></svg>`;
  carritoBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    toggleProductoEnCarritoPerfil(categoriaId, productoId, data);
  });
  if (enCarritoInicial) carritoBtn.classList.add("en-carrito");

  const editBtn = document.createElement("button");
  editBtn.type = "button";
  editBtn.className = `${iconBtnBase} hover:text-violet-300 hover:bg-violet-950/30`;
  editBtn.title = "Editar producto";
  editBtn.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>`;
  editBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    abrirModalEditarProducto(categoriaId, productoId, data);
  });

  const delBtn = document.createElement("button");
  delBtn.type = "button";
  delBtn.className = `${iconBtnBase} hover:text-rose-400 hover:bg-rose-950/30`;
  delBtn.title = "Eliminar producto";
  delBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2m3 0-1 14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2L4 6h16Z"/></svg>`;
  delBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    askConfirm(
      "¿Eliminar producto?",
      `"${data.nombre}" será removido permanentemente.`,
      () => eliminarProducto(categoriaId, productoId, data.nombre, imagenes),
    );
  });

  const iconos = document.createElement("div");
  iconos.className = "flex items-center gap-0.5 ml-auto";
  iconos.append(carritoBtn, editBtn, delBtn);

  actionRow.append(estadoBtn, agotadoHoyBtn, iconos);

  bottomSection.append(priceRow);
  if (margenEl) bottomSection.append(margenEl);
  if (ingresoEl) bottomSection.append(ingresoEl);
  if (danadoEl) bottomSection.append(danadoEl);
  bottomSection.append(codeEl, actionRow);
  body.append(infoSection, bottomSection);
  card.append(imgWrap, body);
  return card;
}

export { renderProductoCard };
