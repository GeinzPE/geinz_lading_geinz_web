import { pedirTiempo } from "../dialogos/pedir-tiempo.js";
import { PLAN_PED } from "../nucleo/sesion.js";
import { showToast } from "../nucleo/utilidades.js";
import { cambiarEstado } from "./cambiar-estado.js";
import { deliveryBloquea } from "./delivery-por-fijar.js";
import { getOrigen } from "./origen-cupones.js";

export async function accionEstado(id, p, estado, accion, btn) {
  if (
    estado === "pendiente" &&
    deliveryBloquea(p) &&
    ["en_proceso", "pendiente_pago", "listo"].includes(accion)
  )
    return showToast(
      "Primero fija el delivery y espera que el cliente lo acepte",
      true,
    );
  const pide =
    PLAN_PED.tiempos &&
    accion === "en_proceso" &&
    (estado === "pendiente" || estado === "pendiente_pago") &&
    getOrigen(p).tipo === "whatsapp";
  if (!pide) return cambiarEstado(id, accion, btn);
  const r = await pedirTiempo(p);
  if (r === null) return; // canceló
  cambiarEstado(id, accion, btn, { tiempo: r.min ? r : null });
}
