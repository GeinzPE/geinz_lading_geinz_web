import { APP } from "../nucleo/estado.js";
import { playSoundOnce } from "./alarmas.js";

let _params;
const SND_STOCK_AGOTADO = "../../sounds/stok_bajo.mp3";
export const SND_NUEVO_PEDIDO_DESCUENTO =
  "../../sounds/pedido_entrante_descuento.mp3";
export const SND_NUEVO_PEDIDO_CUPON_DESCUENTO =
  "../../sounds/pedido_entrante_cupon_descuento.mp3";
export const SND_CANJE_PUNTOS = "../../sounds/canje_de_puntos.mp3";
export const SND_CLIENTE_EN_LOCAL = "../../sounds/cliente_local.mp3"; // ← pon aquí el nombre real de tu mp3
export const SND_NUEVO_PEDIDO_DELIVERY =
  "../../sounds/nuevo_pedido_delivery.mp3";
export const SND_NUEVO_PEDIDO_RECOJO =
  "../../sounds/nuevo_pedido_presencial.mp3";
export let ID_PRUEBA;
export const PREFIJO_PEDIDO_MESA_URL = "../../sounds/prefijos/mozo_prefijo.mp3"; // ← confírmame el nombre exacto

export const RESERVA_PREFIJO_URL = "../../sounds/prefijos/reserva_prefijo.mp3";
export const RESERVA_Y_URL = "../../sounds/y.mp3";
const SND_PAGO_RECIBIDO = "../../sounds/comprovante_de_pago_recibido.mp3";
export const voucherNotificados = new Set();

const SND_PAGO_EXTRA = "../../sounds/nuevo_comprovante_de_pago_recivido.mp3";
const SND_DELIVERY_ACEPTADO = "../../sounds/cliente_acepto_precio_de_envio.mp3";
export function playPagoExtraAlarm() {
  playSoundOnce(SND_PAGO_EXTRA);
}
export function playDeliveryAceptadoAlarm() {
  playSoundOnce(SND_DELIVERY_ACEPTADO);
}
function playPagoRecibidoAlarm() {
  playSoundOnce(SND_PAGO_RECIBIDO);
}
export function urlAudioMesa(numero) {
  return `../../sounds/mesas/mesa${numero}.mp3`;
}
export function playStockAgotadoAlarm() {
  playSoundOnce(SND_STOCK_AGOTADO);
}

export function notificarStockAgotado(nombres) {
  if (!window.Notification || Notification.permission !== "granted") return;
  if (document.visibilityState === "visible") return;
  try {
    const n = new Notification("📦 Producto agotado", {
      body: `${nombres} se quedó sin stock`,
      icon: APP.bizLogoUrl || undefined,
      badge: APP.bizLogoUrl || undefined,
      tag: "geinz-stock-agotado-" + Date.now(),
      requireInteraction: false,
    });
    n.onclick = () => {
      window.focus();
      n.close();
    };
  } catch (e) {
    console.warn(e);
  }
}

export function iniciarSonidos() {
  _params = new URLSearchParams(window.location.search);
  ID_PRUEBA = APP.tiendaId;
}
