import { tiendaDoc } from "../../../rutas/rutas.js";
import { APP } from "../nucleo/estado.js";
import { fmtMoney, showToast } from "../nucleo/utilidades.js";
import { updateDoc } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

/* ══════════════ DELIVERY GRATIS POR MONTO ══════════════ */
export function peSyncGratis() {
  const t = document.getElementById("dgToggle");
  const m = document.getElementById("dgMonto");
  const box = document.getElementById("dgBox");
  if (!t) return;
  t.checked = APP.deliGratis.activo;
  if (m && document.activeElement !== m) m.value = APP.deliGratis.monto;
  if (box) box.style.display = APP.deliGratis.activo ? "flex" : "none";
}

export function iniciarDeliveryGratis() {
  (function () {
    const panel = document.getElementById("cfgPanel");
    if (!panel) return;
    const row = document.createElement("div");
    row.className = "autorej-wrap";
    row.style.gridColumn = "1 / -1";
    row.innerHTML = `
    <div class="dlv-cfg-row">
      <span class="l">🚚 Delivery gratis por compra mínima</span>
      <label class="switch"><input type="checkbox" id="dgToggle"><span class="switch-track"></span></label>
    </div>
    <div id="dgBox" style="display:none;gap:8px;align-items:center;margin-top:6px;">
      <span style="font-size:12.5px;color:var(--ink-dim);white-space:nowrap;">Gratis desde S/</span>
      <input type="number" id="dgMonto" class="deli-inp" min="1" step="1" style="flex:1;min-width:0;">
      <button type="button" class="oc-btn ghost" id="dgGuardar">Guardar</button>
    </div>`;
    const peRow = document.getElementById("peToggle")?.closest(".autorej-wrap");
    peRow ? peRow.before(row) : panel.appendChild(row);

    async function guardar(nuevo) {
      try {
        await updateDoc(tiendaDoc(APP.localidad, "tiendas", APP.tiendaId), {
          "delivery.gratis_desde": nuevo,
        });
        APP.deliGratis = nuevo;
        APP.bizDataGlobal = {
          ...(APP.bizDataGlobal || {}),
          delivery: {
            ...(APP.bizDataGlobal?.delivery || {}),
            gratis_desde: nuevo,
          },
        };
        return true;
      } catch (e) {
        console.error(e);
        showToast("❌ No se pudo guardar", true);
        return false;
      }
    }

    document
      .getElementById("dgToggle")
      .addEventListener("change", async (e) => {
        const on = e.target.checked;
        const ok = await guardar({ ...APP.deliGratis, activo: on });
        if (!ok) e.target.checked = !on;
        else
          showToast(
            on
              ? `🚚 Delivery gratis desde ${fmtMoney(APP.deliGratis.monto)}`
              : "🚚 Delivery gratis desactivado",
          );
        peSyncGratis();
      });

    document.getElementById("dgGuardar").addEventListener("click", async () => {
      const monto = Math.max(
        1,
        Number(document.getElementById("dgMonto").value) || 0,
      );
      if (await guardar({ ...APP.deliGratis, monto })) {
        showToast(`🚚 Gratis desde ${fmtMoney(monto)}`);
        peSyncGratis();
      }
    });
    peSyncGratis();
  })();
}
