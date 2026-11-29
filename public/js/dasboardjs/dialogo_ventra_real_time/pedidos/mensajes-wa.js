import { APP } from "../nucleo/estado.js";

export const WA_MSG_DEF = {
  pendiente_pago:
    "Hola {cliente}, te escribimos de {negocio} por tu pedido #{codigo}.\n\n💳 Tu pedido pasó a *pendiente de pago*. Estamos confirmando tu pago. Si aún no subiste tu comprobante, puedes hacerlo aquí:\n{link}",
  listo:
    "Hola {cliente}, te escribimos de {negocio} por tu pedido #{codigo}.\n\n🛎️ ¡Tu pedido ya está *listo*! Puedes ver el estado aquí:\n{link}",
  en_pausa:
    "Hola {cliente}, te escribimos de {negocio} por tu pedido #{codigo}.\n\n⏸️ Tu pedido fue puesto *en pausa*. Motivo: {motivo}\nEntra aquí para elegir cómo continuar:\n{link}",
  general:
    "Hola {cliente}, te escribimos de {negocio} por tu pedido #{codigo}. Puedes ver el estado en tiempo real aquí:\n{link}",
};

export function waPlantilla(estado) {
  const key = WA_MSG_DEF[estado] ? estado : "general";
  const t = APP.bizDataGlobal?.mensajes_whatsapp?.[key];
  return typeof t === "string" && t.trim() ? t : WA_MSG_DEF[key];
}

export function mensajeWaPedido(id, p, estado, link) {
  const afectados = (p.pausa?.productos_afectados || [])
    .map((x) => x.nombre)
    .filter(Boolean)
    .join(", ");
  const motivoTxt = String(p.pausa?.motivo || "").trim();
  const vars = {
    cliente: p.cliente?.nombre || "",
    negocio: APP.bizNombreGlobal || "",
    codigo: id.slice(0, 6).toUpperCase(),
    link,
    motivo:
      motivoTxt || (afectados ? `se terminó ${afectados}` : "producto agotado"),
    productos: afectados,
  };
  return waPlantilla(estado).replace(/\{(\w+)\}/g, (m, k) =>
    k in vars ? vars[k] : m,
  );
}
