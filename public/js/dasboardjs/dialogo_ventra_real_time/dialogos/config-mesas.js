import { db } from "../../../db/db.js";
import { tiendaDoc, tiendaSubDoc } from "../../../rutas/rutas.js";
import { maxMesasPlan } from "../mesas/grid.js";
import { mesasMap } from "../nucleo/datos.js";
import { APP } from "../nucleo/estado.js";
import { escapeHtml, showToast } from "../nucleo/utilidades.js";
import { PLAN_SERV } from "../ui/plan.js";
import { mzBtn } from "./mozos.js";
import {
  updateDoc,
  writeBatch,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

let mcOv;
export function aplicarVisibilidadPorTipoTienda() {
  const esFisica =
    String(PLAN_SERV?.panel_admin?.tipo_tienda ?? PLAN_SERV?.tipo_tienda ?? "")
      .toLowerCase()
      .trim() === "fisica";
  ["peToggle", "rnEdit"].forEach((id) =>
    document
      .getElementById(id)
      ?.closest(".autorej-wrap")
      ?.classList.toggle("plan-oculto", esFisica),
  );
}
function mcMoverControles() {
  const mozosSlot = document.getElementById("mcMozosSlot");
  if (mzBtn && mozosSlot && mzBtn.parentElement !== mozosSlot) {
    mozosSlot.appendChild(mzBtn);
    mzBtn.style.width = "100%";
    mzBtn.textContent = "Administrar mozos";
    mzBtn.addEventListener("click", () => mcOv.classList.remove("show"));
  }
  const sizeCtrl = document.getElementById("mesaSizeCtrl");
  const sizeSlot = document.getElementById("mcSizeSlot");
  if (sizeCtrl && sizeSlot && sizeCtrl.parentElement !== sizeSlot)
    sizeSlot.appendChild(sizeCtrl);
}
function mcAbrir() {
  document.getElementById("mcInter").checked =
    APP.bizDataGlobal?.mesas_config?.mozoIntermediario === true;
  document.getElementById("mcPerm").checked =
    APP.bizDataGlobal?.mesas_config?.mozoPermisos === true;
  document.getElementById("mcCompCli").checked =
    APP.bizDataGlobal?.mesas_config?.compCliente !== false;
  document.getElementById("mcCompMozo").checked =
    APP.bizDataGlobal?.mesas_config?.compMozo !== false;

  /* Auto-liberación de reservas (antes estaba arriba en Mesas) */
  document.getElementById("mcAutoOn").checked = !!APP.autoResEnabled;
  document.getElementById("mcAutoMin").value = APP.autoResMinutes;

  mcMoverControles();
  document.getElementById("mcList").innerHTML =
    [...mesasMap.entries()]
      .sort((a, b) => (a[1].numero_mesa || 0) - (b[1].numero_mesa || 0))
      .slice(0, maxMesasPlan() ?? undefined)
      .map(
        ([id, m]) => `
      <div class="dlv-item">
        <div class="dlv-info"><b>${escapeHtml(m.nombre_alias || "Mesa " + m.numero_mesa)}</b></div>
        <span style="font-size:12px;color:#8f8fa3;">sillas</span>
        <input type="number" min="1" max="30" value="${Number(m.sillas) || 4}" data-sillas="${id}" class="deli-inp" style="width:64px;">
      </div>`,
      )
      .join("") || `<div class="dlv-empty">No hay mesas.</div>`;
  mcOv.classList.add("show");
}
export let mcBtn;

export function iniciarConfigMesas() {
  mcOv = document.createElement("div");
  mcOv.className = "dlv-ov dlv-nuevo";
  mcOv.innerHTML = `
  <div class="dlv-box">
    <div class="dlv-head"><span>⚙️ Configurar mesas</span><button type="button" data-x>✕</button></div>
    <div id="mcTab" style="padding:0 12px 14px;">
    <div class="dlv-prev-title" style="margin-top:4px;">Mozos</div>
    <div id="mcMozosSlot"></div>

    <div class="dlv-prev-title">Tamaño de los recuadros</div>
    <div id="mcSizeSlot"></div>

    <div class="dlv-prev-title">Reservas</div>
    <div class="dlv-cfg-row"><span class="l">Liberar reservas que no se ocupan</span>
      <label class="switch"><input type="checkbox" id="mcAutoOn"><span class="switch-track"></span></label></div>
    <div class="dlv-cfg-row"><span class="l">Minutos de espera</span>
      <input type="number" id="mcAutoMin" min="1" max="240" class="deli-inp" style="width:72px;"></div>

    <div class="dlv-prev-title">Pedidos y permisos</div>
    <div class="dlv-cfg-row"><span class="l">El mozo confirma los pedidos primero</span>
      <label class="switch"><input type="checkbox" id="mcInter"><span class="switch-track"></span></label></div>
    <p class="dlv-cfg-sub">Activado: el pedido del cliente pasa por el mozo antes de llegar al panel. Desactivado: llega directo.</p>
    <div class="dlv-cfg-row"><span class="l">Los mozos pueden liberar, cancelar y cambiar estados</span>
      <label class="switch"><input type="checkbox" id="mcPerm"><span class="switch-track"></span></label></div>
    <div class="dlv-cfg-row"><span class="l">Cliente puede pedir boleta/factura al pedir la cuenta</span>
      <label class="switch"><input type="checkbox" id="mcCompCli"><span class="switch-track"></span></label></div>
    <div class="dlv-cfg-row"><span class="l">Mozo puede pedir boleta/factura y subir voucher de pago</span>
      <label class="switch"><input type="checkbox" id="mcCompMozo"><span class="switch-track"></span></label></div>

    <div class="dlv-prev-title">Sillas por mesa (máx. dispositivos con el QR)</div>
    <div id="mcList"></div>
    <button type="button" class="np-confirmar-btn" id="mcGuardar" style="margin-top:14px;">Guardar</button>
    </div>
  </div>`;
  document.body.appendChild(mcOv);
  mcMoverControles();
    mcOv.addEventListener("click", (e) => {
    if (e.target === mcOv || e.target.hasAttribute("data-x"))
      mcOv.classList.remove("show");
  });
  document.getElementById("mcGuardar").addEventListener("click", async () => {
    try {
      const inter = document.getElementById("mcInter").checked;
      const perm = document.getElementById("mcPerm").checked;
      const compCli = document.getElementById("mcCompCli").checked;
      const compMozo = document.getElementById("mcCompMozo").checked;

      /* Auto-liberación de reservas (se guarda en el navegador, como antes) */
      const arOn = document.getElementById("mcAutoOn").checked;
      const arMin = Math.max(
        1,
        Math.min(
          240,
          Math.round(Number(document.getElementById("mcAutoMin").value) || 20),
        ),
      );
      APP.autoResEnabled = arOn;
      APP.autoResMinutes = arMin;
      localStorage.setItem("geinz_autores_on", arOn ? "1" : "0");
      localStorage.setItem("geinz_autores_min", String(arMin));
      const t = document.getElementById("autoresToggle");
      if (t) t.checked = arOn;
      const mi = document.getElementById("autoresMinutes");
      if (mi) mi.value = arMin;
      const val = document.getElementById("autoresVal");
      if (val) val.textContent = arOn ? `${arMin}m` : "Off";

      await updateDoc(tiendaDoc(APP.localidad, "tiendas", APP.tiendaId), {
        "mesas_config.mozoIntermediario": inter,
        "mesas_config.mozoPermisos": perm,
        "mesas_config.compCliente": compCli,
        "mesas_config.compMozo": compMozo,
      });
      APP.bizDataGlobal = {
        ...(APP.bizDataGlobal || {}),
        mesas_config: {
          ...(APP.bizDataGlobal?.mesas_config || {}),
          mozoIntermediario: inter,
          mozoPermisos: perm,
          compCliente: compCli,
          compMozo: compMozo,
        },
      };
      const b = writeBatch(db);
      document.querySelectorAll("[data-sillas]").forEach((i) => {
        b.set(
          tiendaSubDoc(
            APP.localidad,
            "tiendas",
            APP.tiendaId,
            "mesas",
            i.dataset.sillas,
          ),
          {
            sillas: Math.max(1, Math.min(30, Math.round(Number(i.value) || 4))),
          },
          { merge: true },
        );
      });
      await b.commit();
      mcOv.classList.remove("show");
      showToast("⚙️ Configuración guardada");
    } catch (e) {
      console.error(e);
      showToast("❌ No se pudo guardar", true);
    }
  });
  mcBtn = document.createElement("button");
  mcBtn.type = "button";
  mcBtn.className = "mg-btn mg-reservar";
  mcBtn.textContent = "⚙️ Config. mesas";
  mcBtn.addEventListener("click", mcAbrir);
  document.querySelector(".mesas-panel-head")?.appendChild(mcBtn);
}