import { tiendaDoc } from "../../../rutas/rutas.js";
import { autoresBtn } from "../controles/auto-reservas.js";
import { actualizarVisibilidadDeli } from "../controles/tarifa-delivery.js";
import { aplicarVista, originBar } from "../controles/vistas.js";
import { cerrarSesionCelular } from "../dialogos/escaner-celular.js";
import { NuevoPedido } from "../nuevo-pedido/nuevo-pedido.js";
import { PLAN_SERV, aplicarPlanPedidos } from "../ui/plan.js";
import { APP } from "./estado.js";
import { PLAN_PED } from "./sesion.js";
import { getDoc } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

export function aplicarVisibilidadMesas() {
  const esFisica =
    String(PLAN_SERV?.panel_admin?.tipo_tienda ?? PLAN_SERV?.tipo_tienda ?? "")
      .toLowerCase()
      .trim() === "fisica";
  const debeMostrarMesas = APP.ES_RESTAURANTE && esFisica && PLAN_PED.mesa;

  document
    .querySelector('.origin-chip[data-origin="mesa"]')
    ?.classList.toggle("plan-oculto", !debeMostrarMesas);

  if (autoresBtn)
    autoresBtn.style.display =
      debeMostrarMesas && APP.originFilter === "mesa" ? "inline-flex" : "none";

  // Si estaba viendo Mesas y ya no corresponde, vuelve a WhatsApp
  if (!debeMostrarMesas && APP.originFilter === "mesa") {
    document.querySelector('.origin-chip[data-origin="whatsapp"]')?.click();
  }
}

export async function aplicarVisibilidadPorCategoriaPedidos() {
  let categoria = sessionStorage.getItem("categoriaTienda") || null;

  if (!categoria) {
    try {
      const snap = await getDoc(
        tiendaDoc(APP.localidad, "tiendas", APP.tiendaId),
      );
      if (snap.exists()) {
        categoria = snap.data().categoria_tienda || null;
        sessionStorage.setItem("categoriaTienda", categoria || "");
      }
    } catch (err) {
      console.error("No se pudo obtener la categoría de la tienda.", err);
    }
  }

  APP.ES_RESTAURANTE =
    (categoria || "")
      .normalize("NFKC")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase() === "comida y restaurantes";

  // El chip "Nuevo pedido" aparece siempre
  const chipDirecto = document.createElement("div");
  chipDirecto.className = "origin-chip";
  chipDirecto.dataset.origin = "directo";
  chipDirecto.textContent = "🧾 Nuevo pedido";
  originBar.appendChild(chipDirecto);

  chipDirecto.addEventListener("click", async () => {
    APP.originFilter = "directo";
    originBar
      .querySelectorAll(".origin-chip")
      .forEach((c) => c.classList.toggle("active", c === chipDirecto));
    actualizarVisibilidadDeli();
    aplicarVista("directo");
    await NuevoPedido.init();
  });

  ["whatsapp", "mesa"].forEach((origen) => {
    document
      .querySelector(`.origin-chip[data-origin="${origen}"]`)
      ?.addEventListener("click", () => {
        document.getElementById("nuevoPedidoWrap").style.display = "none";
        cerrarSesionCelular();
      });
  });

  aplicarPlanPedidos();
  aplicarVisibilidadMesas();
}
