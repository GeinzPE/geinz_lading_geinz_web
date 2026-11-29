import { APP } from "../nucleo/estado.js";
import { mesaFilter } from "../nucleo/filtros-estado.js";
import { pedidoCumpleTipo } from "./buscador.js";
import { getOrigen } from "./origen-cupones.js";

function soloMisVentasDirectas(p) {
  if (p.cliente?.tipo_entrega !== "Venta directa") return true;
  try {
    const raw =
      sessionStorage.getItem("rolActivo") ||
      localStorage.getItem("rolActivo_pwa");
    const r = raw ? JSON.parse(raw) : null;
    if (!r) return true;
    if (r.esAdmin || (r.permisos || []).includes("ventas_ver_todas"))
      return true;
    return p.vendedor?.id === r.roleId;
  } catch {
    return true;
  }
}
export function pedidoVisible(id, p) {
  const origen = getOrigen(p);
  if (!soloMisVentasDirectas(p)) return false;
  if (APP.originFilter === "whatsapp") {
    return origen.tipo === "whatsapp" && pedidoCumpleTipo(p);
  }
  if (APP.originFilter === "mesa") {
    if (origen.tipo !== "mesa") return false;
    if (mesaFilter !== null && origen.numero !== mesaFilter) return false;
  }
  return true;
}
