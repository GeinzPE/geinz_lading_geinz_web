import { tiendaSubDoc } from "../../../rutas/rutas.js";
import { enlazarCopiar, htmlRecuadroSunat } from "../../comprobante_mesa.js";
import { _mesaNombreDe, _pedidoEmitido } from "../mesas/comprobante-voucher.js";
import { pedidosMap } from "../nucleo/datos.js";
import { APP } from "../nucleo/estado.js";
import { imprimirComprobantePedido } from "../nucleo/negocio.js";
import { escapeHtml, fmtMoney, showToast } from "../nucleo/utilidades.js";
import { closeDetail, detailModal, detailOverlay } from "./detalle-pedido.js";
import { updateDoc } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

// Foto fija de lo cobrado (la mesa se libera y su pedido sale de la mesa)
export function snapshotCobro(activos, numeroMesa) {
  return {
    numeroMesa,
    nombre: _mesaNombreDe(activos, numeroMesa),
    pedidos: activos.map(([, pp]) => {
      const real = pedidosMap.get(pp.pedidoDocId) || {};
      return {
        ...real,
        ...pp,
        id: pp.pedidoDocId,
        comprobante: pp.comprobante || real.comprobante || null,
      };
    }),
  };
}
// Recién aquí aparece "Imprimir comprobante" + datos para copiar y pegar
export function mostrarPostCobro(snap) {
  APP.activeModalId = `cobro:${snap.numeroMesa}`;
  detailModal.dataset.status = "entregado";
  document.getElementById("dmId").innerHTML =
    `🍽️ ${escapeHtml(snap.nombre)} <span class="oc-origin-tag mesa">Cobrada y libre</span>`;
  document.getElementById("dmName").textContent = "✅ Cobro registrado";
  document.getElementById("dmTime").innerHTML = "";
  const total = snap.pedidos.reduce((s, p) => s + Number(p.total || 0), 0);
  const cards = snap.pedidos
    .map((p, i) =>
      p.comprobante
        ? htmlRecuadroSunat(p.comprobante, p, snap.nombre, {
            acciones: true,
          }).replace("<div data-cm-card", `<div data-cm-card data-i="${i}"`)
        : "",
    )
    .join("");
  const body = document.getElementById("dmBody");
  body.innerHTML = `
    <div class="dm-total-row"><span class="dm-total-lbl">Total cobrado</span><span class="dm-total-val">${fmtMoney(total)}</span></div>
    ${cards || `<p style="font-size:12.5px;color:var(--ink-faint);">El cliente no pidió boleta/factura. Puedes imprimir el ticket.</p>`}`;
  body.querySelectorAll("[data-cm-card]").forEach((card) => {
    const p = snap.pedidos[Number(card.dataset.i)];
    enlazarCopiar(card, p.comprobante, p, snap.nombre, showToast);
    card
      .querySelector("[data-cm-emitido]")
      ?.addEventListener("click", async () => {
        const numero = (
          prompt("N° del comprobante emitido (ej. B001-123). Opcional:") ?? ""
        ).trim();
        try {
          if (p.id)
            await updateDoc(
              tiendaSubDoc(
                APP.localidad,
                "tiendas",
                APP.tiendaId,
                "pedidos",
                p.id,
              ),
              { comprobante: _pedidoEmitido(p, numero) },
            );
          p.comprobante = _pedidoEmitido(p, numero);
          mostrarPostCobro(snap);
          showToast("✅ Marcado como emitido");
        } catch (e) {
          console.error(e);
          showToast("❌ No se pudo actualizar", true);
        }
      });
  });
  const acts = document.getElementById("dmActions");
  acts.innerHTML = "";
  const imp = document.createElement("button");
  imp.className = "oc-btn primary v-violet";
  imp.style.cssText = "width:100%;";
  imp.textContent = "🖨️ Imprimir comprobante";
  imp.onclick = async () => {
    for (const p of snap.pedidos) await imprimirComprobantePedido(p);
  };
  const cer = document.createElement("button");
  cer.className = "oc-btn ghost";
  cer.style.cssText = "width:100%;margin-top:8px;";
  cer.textContent = "Cerrar";
  cer.onclick = closeDetail;
  acts.append(imp, cer);
  detailOverlay.classList.add("show");
  requestAnimationFrame(() => detailModal.classList.add("show"));
  document.body.style.overflow = "hidden";
}
