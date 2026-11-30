import { tiendaSubDoc } from "../../../rutas/rutas.js";
import {
  elegirFoto,
  enlazarCopiar,
  esc as escCm,
  htmlRecuadroSunat,
} from "../../comprobante_mesa.js";
import {
  CSS_COMPROBANTE,
  comprobanteHTML,
  prepararCfgComprobante,
} from "../../comprobantes.js";
import { APP } from "../nucleo/estado.js";
import { showToast } from "../nucleo/utilidades.js";
import { updateDoc } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { imprimirComprobanteTiquetera } from "../dialogos/tiquetera.js";
/* ═══ Comprobante electrónico + voucher por mesa (dashboard manda) ═══ */
export function _mesaNombreDe(activos, numeroMesa) {
  const p = activos[0]?.[1];
  return p?.mesa?.nombre || "Mesa " + numeroMesa;
}
// Escribe campos en los 3 sitios donde vive el pedido de la mesa
export async function escribirPedidoMesa(activos, campos) {
  const tareas = [];
  const vistos = new Set();
  activos.forEach(([mesaDocId, pp]) => {
    const pref = {};
    Object.entries(campos).forEach(([k, v]) => (pref["pedido." + k] = v));
    if (pp.grupoId) {
      if (!vistos.has("g" + pp.grupoId)) {
        vistos.add("g" + pp.grupoId);
        tareas.push(
          updateDoc(
            tiendaSubDoc(
              APP.localidad,
              "tiendas",
              APP.tiendaId,
              "grupos_mesas",
              pp.grupoId,
            ),
            pref,
          ),
        );
      }
    } else {
      tareas.push(
        updateDoc(
          tiendaSubDoc(
            APP.localidad,
            "tiendas",
            APP.tiendaId,
            "mesas",
            mesaDocId,
          ),
          pref,
        ),
      );
    }
    if (pp.pedidoDocId && !vistos.has("p" + pp.pedidoDocId)) {
      vistos.add("p" + pp.pedidoDocId);
      tareas.push(
        updateDoc(
          tiendaSubDoc(
            APP.localidad,
            "tiendas",
            APP.tiendaId,
            "pedidos",
            pp.pedidoDocId,
          ),
          campos,
        ),
      );
    }
  });
  await Promise.all(tareas);
}
export function htmlComprobanteMesa(activos, numeroMesa) {
  const conComp = activos.filter(([, p]) => p.comprobante);
  const nom = _mesaNombreDe(activos, numeroMesa);
  const tarjetas = conComp
    .map(([, p], i) =>
      htmlRecuadroSunat(p.comprobante, p, nom, { acciones: true }).replace(
        "<div data-cm-card",
        `<div data-cm-card data-i="${i}"`,
      ),
    )
    .join("");
  const voucher = activos.find(([, p]) => p.pago_voucher)?.[1]?.pago_voucher;
  const vHtml = `
    <div style="border:1px solid rgba(139,92,246,.3);background:rgba(139,92,246,.08);border-radius:14px;padding:12px 14px;margin-bottom:12px;">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
        <b style="font-size:13px;">💸 Voucher de pago ${voucher ? "(recibido)" : "(sin subir)"}</b>
        <button type="button" id="dmVoucherSubir" class="oc-btn ghost" style="min-height:34px;">${voucher ? "Cambiar" : "📤 Subir"}</button>
      </div>
      ${
        voucher
          ? `<img src="${escCm(voucher.url)}" alt="voucher" id="dmVoucherImg" style="margin-top:10px;max-width:100%;max-height:260px;border-radius:10px;cursor:zoom-in;display:block;">
      <div style="font-size:11px;color:#a89cc4;margin-top:6px;">Subido por ${escCm(voucher.por || "—")}. Revísalo y marca la mesa como pagada abajo.</div>`
          : ""
      }
    </div>`;
  const fotoSuelta = !conComp.length
    ? activos.find(([, p]) => p.comprobante_foto)?.[1]?.comprobante_foto
    : null;
  const fHtml = fotoSuelta
    ? `<div style="border:1px solid rgba(139,92,246,.3);background:rgba(139,92,246,.08);border-radius:14px;padding:12px 14px;margin-bottom:12px;"><b style="font-size:13px;">📎 Adjunto del comprobante (${escCm(fotoSuelta.por || "mozo")})</b><img src="${escCm(fotoSuelta.url)}" onclick="window.open(this.src,'_blank')" style="margin-top:8px;max-width:100%;max-height:240px;border-radius:10px;cursor:zoom-in;display:block;"></div>`
    : "";
  return tarjetas + fHtml + vHtml;
}
export const _pedidoEmitido = (p, numero) => ({
  ...p.comprobante,
  estado: "emitido",
  numero,
  emitidoTs: Date.now(),
});
export function enlazarComprobanteMesa(activos, numeroMesa) {
  const body = document.getElementById("dmBody");
  const nom = _mesaNombreDe(activos, numeroMesa);
  const conComp = activos.filter(([, p]) => p.comprobante);
  body.querySelectorAll("[data-cm-card]").forEach((card) => {
    const entry = conComp[Number(card.dataset.i)];
    if (!entry) return;
    const p = entry[1];
    enlazarCopiar(card, p.comprobante, p, nom, showToast);
    card
      .querySelector("[data-cm-print]")
      ?.addEventListener("click", async (e) => {
        const b = e.currentTarget;
        b.disabled = true;
        try {
          // el pedido de mesa lleva su id en pedidoDocId y el método en pago_metodo
          const pedido = {
            ...p,
            id: p.pedidoDocId || "",
            pago: { metodo: p.pago_metodo?.label || "" },
          };
          const cfg = await prepararCfgComprobante(
            APP.tiendaId,
            APP.localidad,
            pedido,
            { nombre: APP.bizNombreGlobal || "" },
          );
          const html = await comprobanteHTML(pedido, cfg);
          if (await imprimirComprobanteTiquetera(pedido, cfg)) return;
          const w = window.open("", "_blank", "width=380,height=700");
          if (!w) throw new Error("Ventana bloqueada: permite pop-ups");
          w.document.write(
            `<!doctype html><html><head><meta charset="utf-8"><title>Ticket</title><style>${CSS_COMPROBANTE}@page{size:${cfg.papel === "a4" ? "A4" : cfg.papel + "mm auto"};margin:0}html,body{margin:0;background:#fff}body{display:flex;justify-content:center}</style></head><body>${html}</body></html>`,
          );
          w.document.close();
          setTimeout(() => {
            w.focus();
            w.print();
          }, 500);
        } catch (err) {
          console.error(err);
          showToast("❌ No se pudo imprimir el ticket", true);
        } finally {
          b.disabled = false;
        }
      });
    card
      .querySelector("[data-cm-emitido]")
      ?.addEventListener("click", async () => {
        const numero = (
          prompt("N° del comprobante emitido (ej. B001-123). Opcional:") ?? ""
        ).trim();
        try {
          await escribirPedidoMesa([entry], {
            comprobante: _pedidoEmitido(p, numero),
          });
          showToast("✅ Comprobante marcado como emitido");
        } catch (e) {
          console.error(e);
          showToast("❌ No se pudo actualizar", true);
        }
      });
  });
  document
    .getElementById("dmVoucherSubir")
    ?.addEventListener("click", async () => {
      const url = await elegirFoto();
      if (!url) return;
      try {
        await escribirPedidoMesa(activos, {
          pago_voucher: { url, por: "Negocio", ts: Date.now() },
        });
        showToast("💸 Voucher guardado");
      } catch (e) {
        console.error(e);
        showToast("❌ No se pudo subir el voucher", true);
      }
    });
  document
    .getElementById("dmVoucherImg")
    ?.addEventListener("click", (e) => window.open(e.target.src, "_blank"));
}
