// Cupones (fidelización)  (líneas 1337-1788 del original)
import { abrirModalComprobante, armarSolicitud, htmlEstadoCliente } from "../../dasboardjs/comprobante_mesa.js";
import { addDoc, serverTimestamp, onSnapshot, updateDoc } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { tiendaSubCol, tiendaSubDoc } from "../../rutas/rutas.js";
import { estadoGlobal } from "./00-variables-compartidas.js";
import { totalLinea } from "./00b-pack-precio.js";
import { carrito, elegirMozo, localidad, mesaId, mesaNombre, mesaNumero, statsCuponUpdate, tiendaId } from "./01-config-de-enlaces.js";
import { cancelarPedidoMesa, guardarComprobanteMesa, llamarMozo } from "./04-pedido-activo-de-mesa-presencial.js";
import { METODOS_PAGO_CONFIG, METODOS_PAGO_ORDEN } from "./10-render-tienda-logo-color.js";
import { normalizarWhatsapp } from "./12-modal-inicia-sesion-registrate.js";
import { imgOrLogoHTML } from "./14-carga-progresiva-scroll-infinito.js";
import { openProductLightbox } from "./15-lightbox-de-imagenes-del-producto.js";
import { cerrarOptionsModal, syncMainListCard } from "./19-pintar-sugeridos.js";
import { closeDrawer, escapeHtmlCarrito, updateCartUI } from "./20-drawer-mobile.js";
import { showToast } from "./23-chips-de-con-cuanto-paga.js";
import { avisarProductosNoDisponibles } from "./24-disponibilidad-por-categoria-producto.js";

const clientePuedeComprobante = () =>
  estadoGlobal.bizData?.mesas_config?.compCliente !== false;

async function pedirCuentaConComprobante() {
  const comp = estadoGlobal.pedidoActivoMesa?.comprobante;
  // Ya pidió uno y se está procesando / emitido: solo avisamos al mozo
  if (!clientePuedeComprobante() || (comp && comp.estado === "emitido")) {
    await enviarLlamado("cuenta");
    return;
  }
  let enviado = false;
  await abrirModalComprobante({
    titulo: "🧾 ¿Qué comprobante deseas?",
    total: estadoGlobal.pedidoActivoMesa?.total || 0,
    previo: comp || null,
    onSubmit: async (r) => {
      const quien = estadoGlobal.pedidoActivoMesa?.cliente?.nombre || "Cliente";
      await guardarComprobanteMesa(armarSolicitud(r, "cliente", quien));
      enviado = true;
    },
  });
  if (enviado)
    showToast("📄 Solicitud enviada. Puedes ver el estado aquí mismo");
  await enviarLlamado("cuenta");
}

async function enviarLlamado(motivo) {
  await addDoc(tiendaSubCol(localidad, "tiendas", tiendaId, "llamados_mesa"), {
    mesaId,
    mesaNumero: Number(mesaNumero) || null,
    mesaNombre: mesaNombre || null,
    motivo, // "ayuda" | "cuenta"
    estado: "pendiente",
    mozoAsignado: estadoGlobal.pedidoActivoMesa?.mozoAsignado || null,
    timestamp: serverTimestamp(),
  });
}

const PASOS_MESA = [
  ["aceptado", "✅", "Aceptado"],
  ["en_preparacion", "🔥", "En preparación"],
  ["entregado", "🍽️", "Entregado"],
];

function metodosPagoMesaHTML() {
  const m = estadoGlobal.bizData?.metodos_pago;
  if (!m || typeof m !== "object") return "";
  const cards = METODOS_PAGO_ORDEN.filter((k) => m[k]?.enable === true)
    .map((k) => {
      const d = m[k];
      const cfg = METODOS_PAGO_CONFIG[k] || { label: k, icon: "" };
      const num = String(d.numero || "").trim();
      const titular = String(d.nombre || "").trim();
      const qr = String(d.qr || "").trim();
      const sub =
        k === "efectivo"
          ? "Paga en efectivo al mozo"
          : titular
            ? escapeHtmlCarrito(titular)
            : "";
      return `
      <div class="pa-pay">
        <img class="pa-pay-logo" src="${cfg.icon}" alt="${cfg.label}" onerror="this.style.display='none'">
        <div class="pa-pay-info">
          <div class="pa-pay-name">${cfg.label}</div>
          ${num ? `<div class="pa-pay-num">${escapeHtmlCarrito(num)}</div>` : ""}
          ${sub ? `<div class="pa-pay-sub">${sub}</div>` : ""}
        </div>
        ${qr ? `<img class="pa-qr" src="${escapeHtmlCarrito(qr)}" alt="QR ${cfg.label}" data-qr="${escapeHtmlCarrito(qr)}">` : ""}
        ${num ? `<button type="button" class="pa-copy" data-copy="${escapeHtmlCarrito(num)}">Copiar</button>` : ""}
      </div>`;
    })
    .join("");
  return cards
    ? `<div><p class="pa-pay-title">💳 Puedes pagar con</p>${cards}</div>`
    : "";
}

function renderPedidoActivoMesa(pedido) {
  const main = document.querySelector("main .min-w-0");
  if (!main) return;
  document.getElementById("pedidoActivoWrap")?.remove();

  const est =
    pedido.estadoMesa ||
    (pedido.estadoMozo === "confirmado" ? "aceptado" : "pendiente");
  const idx = PASOS_MESA.findIndex((p) => p[0] === est);
  const color = "rgb(var(--dr),var(--dg),var(--db))";
  const puedeCuenta = est === "entregado" && !pedido.pendienteMozo?.length;
  const fillPct = idx <= 0 ? 0 : (idx / (PASOS_MESA.length - 1)) * 100;

  const wrap = document.createElement("div");
  wrap.id = "pedidoActivoWrap";
  wrap.className = "glass rounded-[26px] p-5 flex flex-col gap-4 mb-6";
  wrap.innerHTML = `
    <div class="flex items-center justify-between">
      <h2 class="display font-extrabold text-lg">🍽️ Pedido en curso</h2>
      <span class="text-[11px] text-gray-500">${pedido.hora || ""}</span>
    </div>
    ${
      idx < 0
        ? `<div class="pa-wait"><i></i>Esperando que el mozo confirme tu pedido</div>`
        : `<div class="pa-steps">
            <div class="pa-track"><div class="pa-fill" style="width:${fillPct}%"></div></div>
            ${PASOS_MESA.map(
              (p, i) => `
              <div class="pa-step ${i < idx ? "done" : i === idx ? "now" : ""}">
                <div class="pa-dot">${i < idx ? "✓" : p[1]}</div>
                <div class="pa-lbl">${p[2]}</div>
              </div>`,
            ).join("")}
          </div>`
    }
    <div id="pedidoActivoItems" class="flex flex-col gap-2"></div>
    ${
      Number(pedido.descuentoCupon || 0) > 0
        ? `<div class="flex items-center justify-between text-green-400 text-[13px] font-semibold">
             <span>🎟️ Cupón ${pedido.cupon?.codigo || ""}</span>
             <span>-S/ ${Number(pedido.descuentoCupon).toFixed(2)}</span>
           </div>`
        : ""
    }
    <div class="flex items-center justify-between pt-3 border-t border-white/[.07]">
      <span class="text-gray-400 font-semibold text-sm">Total</span>
      <span class="display font-extrabold text-xl">S/ ${Number(pedido.total || 0).toFixed(2)}</span>
    </div>
    ${puedeCuenta ? metodosPagoMesaHTML() : ""}
    ${clientePuedeComprobante() && pedido.comprobante ? htmlEstadoCliente(pedido.comprobante) : ""}
    <div class="grid ${puedeCuenta ? "grid-cols-2" : "grid-cols-1"} gap-2">
      <button id="paMozo" class="glass rounded-2xl py-3 font-bold text-[13px]">🔔 Llamar al mozo</button>
      ${puedeCuenta ? `<button id="paCuenta" class="rounded-2xl py-3 font-bold text-[13px] text-white" style="background:${color};">🧾 Pedir la cuenta</button>` : ""}
    </div>
    ${est === "pendiente" && !pedido.mozoConfirmo ? `<button id="paCancel" class="rounded-2xl py-3 font-bold text-[13px]" style="background:rgba(248,113,113,.12);color:#f87171;">✕ Cancelar pedido</button>` : ""}
  `;

  const filaHTML = (it) => `
    <div class="item-row flex items-center gap-3 glass rounded-2xl p-3">
      ${imgOrLogoHTML(it.imagen, it.nombre, "w-14 h-14 rounded-xl bg-white/5 flex-shrink-0")}
      <div class="flex-1 min-w-0">
        <p class="font-bold text-[14px] truncate">${it.nombre}</p>
        <p class="text-[12.5px] text-gray-500">${it.cantidad} × S/ ${Number(it.precio_unitario || 0).toFixed(2)}</p>
      </div>
      <span class="font-bold text-[14px]">S/ ${Number(it.subtotal || 0).toFixed(2)}</span>
    </div>`;
  const itemsWrap = wrap.querySelector("#pedidoActivoItems");
  if ((pedido.productos || []).some((i) => i.estadoItem)) {
    itemsWrap.innerHTML = ["aceptado", "en_preparacion", "entregado"]
      .map((e) => {
        const lista = pedido.productos.filter(
          (i) => (i.estadoItem || "aceptado") === e,
        );
        if (!lista.length) return "";
        const paso = PASOS_MESA.find((x) => x[0] === e);
        return (
          `<p class="text-[11px] font-bold uppercase tracking-wide mt-1" style="color:${color};">${paso[1]} ${paso[2]}</p>` +
          lista.map(filaHTML).join("")
        );
      })
      .join("");
  } else if (pedido.bloques?.length && !pedido.editadoPorMozo) {
    itemsWrap.innerHTML = pedido.bloques
      .map(
        (b, i) =>
          `<p class="text-[11px] font-bold text-gray-500 uppercase tracking-wide mt-1">${i === 0 ? "Pedido inicial" : "Agregado"} · ${b.hora}</p>` +
          b.items.map(filaHTML).join(""),
      )
      .join("");
  } else {
    itemsWrap.innerHTML = (pedido.productos || []).map(filaHTML).join("");
  }
  if (pedido.pendienteMozo?.length) {
    itemsWrap.innerHTML += pedido.pendienteMozo
      .map(
        (b) =>
          `<p class="text-[11px] font-bold uppercase tracking-wide mt-1" style="color:#fbbf24;">⏳ Esperando al mozo · ${b.hora}</p>` +
          b.items.map(filaHTML).join(""),
      )
      .join("");
  }

  // Copiar número / ampliar QR
  wrap.addEventListener("click", async (e) => {
    const c = e.target.closest("[data-copy]");
    if (c) {
      try {
        await navigator.clipboard.writeText(c.dataset.copy);
        showToast("📋 Número copiado");
      } catch {
        showToast("No se pudo copiar");
      }
      return;
    }
    const q = e.target.closest("[data-qr]");
    if (q) openProductLightbox([q.dataset.qr], 0);
  });

  const llamar = (btn, motivo, msg) => {
    btn.onclick = async () => {
      btn.disabled = true;
      btn.style.opacity = ".5";
      try {
        await enviarLlamado(motivo);
        showToast(msg);
      } catch (e) {
        console.error(e);
        showToast("⚠️ No se pudo enviar, intenta de nuevo");
      }
      setTimeout(() => {
        btn.disabled = false;
        btn.style.opacity = "1";
      }, 60000);
    };
  };
  llamar(wrap.querySelector("#paMozo"), "ayuda", "🔔 Avisamos al mozo");

  const bc = wrap.querySelector("#paCuenta");
  if (bc) {
    if (clientePuedeComprobante() && pedido.comprobante?.estado === "pendiente")
      bc.textContent = "🧾 Cambiar comprobante";
    bc.onclick = async () => {
      bc.disabled = true;
      bc.style.opacity = ".5";
      try {
        await pedirCuentaConComprobante();
        showToast("🧾 El mozo ya viene con la cuenta");
      } catch (e) {
        console.error(e);
        showToast("⚠️ No se pudo enviar, intenta de nuevo");
      }
      setTimeout(() => {
        bc.disabled = false;
        bc.style.opacity = "1";
      }, 30000);
    };
  }

  const cancel = wrap.querySelector("#paCancel");
  if (cancel)
    cancel.onclick = async () => {
      if (!window.confirm("¿Cancelar tu pedido?")) return;
      try {
        await cancelarPedidoMesa();
        aplicarPedidoEnVivo(null);
        showToast("Pedido cancelado");
      } catch (e) {
        console.error(e);
        showToast("⚠️ No se pudo cancelar");
      }
    };

  main.prepend(wrap);
}

/* Seguimiento en vivo: el pedido se actualiza solo (estado, cambios del mozo, cancelación) */
let _estadoMesaPrev = null;

function limpiarSeleccionesCarrito() {
  if (!carrito.size && !estadoGlobal.cuponAplicado) return;
  const ids = [...new Set([...carrito.values()].map((it) => it.id))];
  carrito.clear();
  estadoGlobal.cuponAplicado = null;
  estadoGlobal.seleccionOpciones = {};
  estadoGlobal.productoParaOpciones = null;
  estadoGlobal.cartKeyEnEdicion = null;
  cerrarOptionsModal();
  updateCartUI();
  ids.forEach((id) => syncMainListCard(id));
}

function aplicarPedidoEnVivo(p) {
  estadoGlobal.pedidoActivoMesa = p ? { ...p, estado: "ocupado" } : null;
  const nuevo = p?.estadoMesa || null;

  // Al entrar a "en_preparacion" se limpia lo que tenía seleccionado,
  // así puede armar una ronda nueva desde cero
  if (nuevo === "en_preparacion" && _estadoMesaPrev !== "en_preparacion") {
    limpiarSeleccionesCarrito();
  }
  _estadoMesaPrev = nuevo;

  if (p) renderPedidoActivoMesa(estadoGlobal.pedidoActivoMesa);
  else document.getElementById("pedidoActivoWrap")?.remove();
}

let _unsubGrupoMesa = null;

let _grupoVisto = null;

function iniciarSeguimientoMesa() {
  if (!mesaId) return;
  onSnapshot(
    tiendaSubDoc(localidad, "tiendas", tiendaId, "mesas", mesaId),
    (snap) => {
      const d = snap.exists() ? snap.data() : null;
      if (!d) return;
      if (d.grupoId) {
        if (_grupoVisto !== d.grupoId) {
          _grupoVisto = d.grupoId;
          _unsubGrupoMesa?.();
          _unsubGrupoMesa = onSnapshot(
            tiendaSubDoc(
              localidad,
              "tiendas",
              tiendaId,
              "grupos_mesas",
              d.grupoId,
            ),
            (gs) => {
              const g = gs.exists() ? gs.data() : null;
              aplicarPedidoEnVivo(
                g && ["activo", "pedido_pendiente"].includes(g.estado)
                  ? g.pedido
                  : null,
              );
            },
          );
        }
        return;
      }
      _grupoVisto = null;
      _unsubGrupoMesa?.();
      _unsubGrupoMesa = null;
      aplicarPedidoEnVivo(
        ["ocupado", "pedido_pendiente"].includes(d.estado) ? d.pedido : null,
      );
    },
  );
}

async function confirmarPedidoMesaDirecto() {
  if (!carrito.size) return;
  if (avisarProductosNoDisponibles()) return;
  const waInput = document.getElementById("clienteWhatsapp");
  waInput.classList.remove("field-error");
  const whatsappRaw = waInput.value.trim();
  const whatsapp = normalizarWhatsapp(whatsappRaw);
  const esInvitado = !estadoGlobal.usuarioLogeado;

  if (esInvitado && !whatsapp) {
    waInput.classList.add("field-error");
    waInput.focus();
    showToast("Falta un WhatsApp válido para contactarte");
    return;
  }
  if (!esInvitado && whatsappRaw && !whatsapp) {
    waInput.classList.add("field-error");
    showToast("El WhatsApp no es válido");
    return;
  }
  if (estadoGlobal.cuponAplicado?.tipo === "manual") {
    const min = Number(estadoGlobal.cuponAplicado.compraMinima || 0);
    const nuevo = [...carrito.values()].reduce(
      (s, i) => s + totalLinea(i),
      0,
    );
    const acumulado = nuevo + Number(estadoGlobal.pedidoActivoMesa?.subtotal || 0);
    if (min > 0 && acumulado < min) {
      showToast(`⚠️ El cupón requiere compra mínima de S/ ${min.toFixed(2)}`);
      return;
    }
  }
  const mozoElegido = await elegirMozo();
  if (mozoElegido === undefined) return; // canceló
  estadoGlobal.mozoAsignadoMesa = mozoElegido;
  const tokenSeguimiento = esInvitado
    ? crypto.randomUUID().replace(/-/g, "")
    : null;
  const items = [...carrito.values()];
  const total = items.reduce((s, i) => s + totalLinea(i), 0);

  const btnMobile = document.getElementById("checkoutBtnMobile");
  const btnDesktop = document.getElementById("checkoutBtnDesktop");
  [btnMobile, btnDesktop].forEach((b) => {
    if (b) {
      b.disabled = true;
      b.dataset.original = b.innerHTML;
      b.innerHTML = "Verificando…";
    }
  });

  [btnMobile, btnDesktop].forEach((b) => {
    if (b) b.innerHTML = "Enviando…";
  });
  const refCupon = estadoGlobal.cuponAplicado?._ref;
  const contarUso =
    !!refCupon &&
    estadoGlobal.cuponAplicado.multiuso === true &&
    estadoGlobal.pedidoActivoMesa?.cupon?.codigo !== estadoGlobal.cuponAplicado.codigo;
  const marcarUsado =
    !!refCupon &&
    estadoGlobal.cuponAplicado.origen === "formulario" &&
    estadoGlobal.pedidoActivoMesa?.cupon?.codigo !== estadoGlobal.cuponAplicado.codigo;
  try {
    const pedido = await llamarMozo({
      nombre: estadoGlobal.nombreUsuarioLogeado || "Cliente en mesa",
      nota: "",
      items,
      total,
    });
    estadoGlobal.pedidoActivoMesa = pedido;
    if (marcarUsado) {
      updateDoc(refCupon, {
        usado: true,
        estado: "usado",
        usadoEn: serverTimestamp(),
      }).catch(() => {});
    }
    if (contarUso) {
      updateDoc(refCupon, statsCuponUpdate(pedido)).catch(() => {});
    }
    estadoGlobal.cuponAplicado = null; // las siguientes rondas lo toman de pedidoActivoMesa.cupon
    carrito.clear();
    updateCartUI();
    closeDrawer();
    renderPedidoActivoMesa(pedido);
    showToast("Pedido enviado al mozo 🔔");
  } catch (err) {
    console.error("Error llamando al mozo:", err);
    showToast("⚠️ No se pudo enviar el pedido, intenta de nuevo");
  } finally {
    [btnMobile, btnDesktop].forEach((b) => {
      if (b) {
        b.disabled = false;
        b.innerHTML = b.dataset.original || "Llamar al mozo";
      }
    });
  }
}

function ajustarTextosMesa() {
  if (!mesaId) return;
  const iconoCampana = `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12 22c1.1 0 2-.9 2-2h-4c0 1.1.9 2 2 2m6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2Z"/></svg>`;

  ["checkoutBtnMobile", "checkoutBtnDesktop", "sendWhatsappBtn"].forEach(
    (id) => {
      const btn = document.getElementById(id);
      if (!btn) return;
      btn.innerHTML = `${iconoCampana} Llamar al mozo`;
    },
  );
}

/* ══════════════ Cupones (fidelización) ══════════════ */

function descuentoDeCupon(c, subtotal) {
  if (!c || c.tipo !== "manual") return 0;
  if (subtotal < Number(c.compraMinima || 0)) return 0;
  if (c.tipoDescuentoManual === "porcentaje")
    return +(subtotal * (Number(c.porcentajeManual || 0) / 100)).toFixed(2);
  if (c.tipoDescuentoManual === "monto")
    return +Math.min(subtotal, Number(c.montoManual || 0)).toFixed(2);
  return 0;
}

function calcularDescuentoCupon(subtotal) {
  return descuentoDeCupon(estadoGlobal.cuponAplicado, subtotal);
}

export { ajustarTextosMesa, calcularDescuentoCupon, confirmarPedidoMesaDirecto, descuentoDeCupon, iniciarSeguimientoMesa };
