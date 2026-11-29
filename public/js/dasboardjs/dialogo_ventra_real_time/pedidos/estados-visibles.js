import { ESTADOS } from "../nucleo/datos.js";
import { APP } from "../nucleo/estado.js";
import { PLAN_PED } from "../nucleo/sesion.js";
import { getOrigen } from "./origen-cupones.js";

export function estadoHabilitado(e) {
  if (!PLAN_PED.estados && ["pendiente_pago", "en_pausa"].includes(e))
    return false;

  if (
    ["pendiente", "en_proceso", "listo", "entregado", "rechazado"].includes(e)
  )
    return true;
  return APP.bizDataGlobal?.pedidos_config?.estados?.[e] !== false;
}
export const esPedidoCampana = (p) =>
  p?.cliente?.tipo_entrega === "Campaña física" || !!p?.campanaId;

export function requierePagoOnline(p) {
  if (esPedidoCampana(p)) return false; // 👈 NUEVO: en campaña se paga en el punto
  const m = p?.pago?.metodo;
  return (
    getOrigen(p).tipo === "whatsapp" &&
    estadoHabilitado("pendiente_pago") &&
    !!m &&
    m !== "Efectivo"
  );
}
export function aplicarEstadosVisibles(grupos) {
  ESTADOS.forEach((e) => {
    const mostrar = estadoHabilitado(e) || grupos?.[e]?.length > 0;
    document
      .querySelector(`.stab[data-s="${e}"]`)
      ?.classList.toggle("vista-oculta", !mostrar);
    document
      .querySelector(`.board-col[data-status="${e}"]`)
      ?.classList.toggle("vista-oculta", !mostrar);
  });
}
export function quitarPausaSiOff(container) {
  if (!estadoHabilitado("en_pausa"))
    container.querySelector('[data-action="_pausar"]')?.remove();
}
