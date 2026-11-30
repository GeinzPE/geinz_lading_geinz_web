import { APP } from "./estado.js";

/* ══════════════ Identificación del negocio ══════════════ */

export const ESTADOS = [
  "pendiente",
  "pendiente_pago",
  "en_proceso",
  "listo",
  "en_pausa",
  "entregado",
  "rechazado",
];
export const prevMoney = {
  pendiente: 0,
  pendiente_pago: 0,
  en_proceso: 0,
  listo: 0,
  en_pausa: 0,
  entregado: 0,
  rechazado: 0,
};
export const limiteCol = {}; // estado -> cuántas tarjetas se muestran en esa columna
export const pedidosMap = new Map(); // id -> data
export const mesasMap = new Map(); // docId -> data (numero_mesa, nombre_alias, ...)
export const gruposMap = new Map();
export const clientesSeguidoresCache = new Map(); // uid -> true/false (existe en /clientes)
export const SND_NUEVO_PEDIDO = "../../sounds/nuevo_pedido_en_geinz.mp3";

export function iniciarDatos() {
  APP.soundEnabled = localStorage.getItem("geinz_sound_enabled") !== "0";
}
