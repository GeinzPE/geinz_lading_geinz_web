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
    <div id="dgBox" class="dg-box" style="display:none;">
      <span class="dg-lbl">Gratis desde</span>
      <label class="dg-field">
        <span class="dg-sol">S/</span>
        <input type="number" id="dgMonto" min="1" step="1" inputmode="decimal" placeholder="0">
      </label>
      <button type="button" class="dg-save" id="dgGuardar">Guardar</button>
    </div>`;
    if (!document.getElementById("dgEstilo")) {
      const st = document.createElement("style");
      st.id = "dgEstilo";
      st.textContent = `
      .dg-box{align-items:center;gap:10px;margin-top:8px;padding:10px 12px;border-radius:16px;
        background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.09);}
      .dg-lbl{font-size:12.5px;font-weight:700;color:var(--ink-dim,#a1a1aa);white-space:nowrap;}
      .dg-field{flex:1;min-width:0;display:flex;align-items:center;gap:6px;height:44px;padding:0 14px;
        border-radius:13px;background:#0a0a0f;border:1.5px solid rgba(255,255,255,.1);
        transition:border-color .15s,box-shadow .15s;cursor:text;}
      .dg-field:focus-within{border-color:#7c5cff;box-shadow:0 0 0 4px rgba(124,92,255,.16);}
      .dg-sol{font-size:13px;font-weight:800;color:#a78bfa;}
      .dg-field input{flex:1;min-width:0;width:100%;height:100%;padding:0;border:0;outline:0;
        background:transparent;color:#fff;font-size:16px;font-weight:800;color-scheme:dark;
        -moz-appearance:textfield;appearance:textfield;}
      .dg-field input::-webkit-outer-spin-button,.dg-field input::-webkit-inner-spin-button{-webkit-appearance:none;margin:0;}
      .dg-field input::placeholder{color:#52525b;font-weight:600;}
      .dg-save{height:44px;padding:0 18px;border:0;border-radius:13px;cursor:pointer;font-weight:800;font-size:13px;color:#fff;
        background:linear-gradient(135deg,#9a6bff,#7a45f0);box-shadow:0 8px 18px -8px rgba(124,92,255,.7);
        transition:transform .12s,filter .15s;}
      .dg-save:hover{filter:brightness(1.08);}
      .dg-save:active{transform:scale(.95);}
      @media (max-width:420px){.dg-box{flex-wrap:wrap;}.dg-lbl{flex:1 0 100%;}}`;
      document.head.appendChild(st);
    }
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
