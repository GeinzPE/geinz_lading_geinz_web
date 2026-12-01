import { tmpBtn } from "../dialogos/ajuste-tiempos.js";
import {
  aplicarVisibilidadPorTipoTienda,
  mcBtn,
} from "../dialogos/config-mesas.js";
import {
  dlvPintarContador,
  dlvPintarLista,
} from "../dialogos/gestion-repartidores.js";
import { mzBtn } from "../dialogos/mozos.js";
import { importarCss } from "../nucleo/css.js";
import { APP } from "../nucleo/estado.js";
import { PLAN_PED } from "../nucleo/sesion.js";
import { aplicarVisibilidadMesas } from "../nucleo/visibilidad-tienda.js";
import { actualizarBarraOrigen } from "../ui/badges-origen.js";
const cssPlan = importarCss(import.meta.url, "./plan.css");

const _on = (v) => {
  if (typeof v === "boolean") return v;
  if (v && typeof v === "object" && typeof v.toDate !== "function")
    return Object.values(v).some(_on);
  return false;
};
const _nodo = (o, k) => {
  if (!o || typeof o !== "object") return undefined;
  if (k in o) return o[k];
  for (const v of Object.values(o)) {
    const r = _nodo(v, k);
    if (r !== undefined) return r;
  }
  return undefined;
};
const _flag = (n, k) => (typeof n?.[k] === "boolean" ? n[k] : _on(n?.[k]));

export let PLAN_SERV = null;
export function aplicarPlanPedidos(servicios) {
  if (servicios) PLAN_SERV = servicios;
  aplicarVisibilidadPorTipoTienda();
  const pv = PLAN_SERV?.operacion_ventas?.pedidos_vivos;
  if (!pv) return;

  const carrito = _nodo(pv, "carrito") || {};
  const mesa = _nodo(pv, "mesa") || {};
  const nuevo = _nodo(pv, "nuevo_pedido") || {};
  const mis = carrito.mis_delivery || {};

  const car = _flag(carrito, "activo");
  const mes = _flag(mesa, "activo");
  const nue = _flag(nuevo, "activo");
  Object.assign(PLAN_PED, {
    carrito: car,
    mesa: mes,
    nuevoPedido: nue,
    tiempos: car && _flag(carrito, "tiempos"),
    estados: car && _flag(carrito, "estado_pedidos"),
    autoOff: car && _flag(carrito, "auto_off"),
    autoReserva: mes && _flag(carrito, "auto_reserva"),
    deliveryCfg: car && _flag(carrito, "delivery_config"),
    repartidores: car && _flag(mis, "activo"),
    maxRepartidores: Number(mis.maximo_delivery) || 0,
    mozos: mes && _flag(mesa, "mozos"),
    configMesas: mes && _flag(mesa, "config_mesas"),
    camara: nue && _flag(nuevo, "uso_camara_scaner"),
    celular: nue && _flag(nuevo, "uso_celular_scaner"),
  });

  const ocultar = (el, v) => el?.classList.toggle("plan-oculto", !v);
  const wrap = (id) => document.getElementById(id)?.closest(".autorej-wrap");

  ocultar(wrap("autorejBtn"), PLAN_PED.autoOff);
  ocultar(wrap("autoresBtn"), PLAN_PED.autoReserva);
  ocultar(wrap("deliBtn"), PLAN_PED.deliveryCfg);
  ocultar(wrap("deliverysBtn"), PLAN_PED.repartidores);
  ocultar(tmpBtn, PLAN_PED.tiempos);
  ocultar(document.getElementById("estBtn"), PLAN_PED.estados);
  ocultar(mzBtn, PLAN_PED.mozos);
  ocultar(mcBtn, PLAN_PED.configMesas);
  ocultar(document.getElementById("npScanCamBtn"), PLAN_PED.camara);
  ocultar(document.getElementById("npScanPhoneBtn"), PLAN_PED.celular);
  ocultar(
    document.querySelector('.origin-chip[data-origin="whatsapp"]'),
    PLAN_PED.carrito,
  );
  aplicarVisibilidadMesas();
  ocultar(
    document.querySelector('.origin-chip[data-origin="directo"]'),
    PLAN_PED.nuevoPedido,
  );

  APP.DLV_MAX = PLAN_PED.maxRepartidores;
  dlvPintarContador();
  dlvPintarLista();

  const activo = document.querySelector(".origin-chip.active");
  if (activo?.classList.contains("plan-oculto")) {
    document.querySelector(".origin-chip:not(.plan-oculto)")?.click();
  }
  actualizarBarraOrigen(); // <- NUEVO
}
let planStyle;

export function iniciarPlan() {
  planStyle = document.createElement("style");
  planStyle.textContent = cssPlan();
  document.head.appendChild(planStyle);

  window.addEventListener("message", (e) => {
    if (e.origin !== window.location.origin) return;
    if (e.data?.type === "SERVICIOS_UPDATE")
      aplicarPlanPedidos(e.data.servicios);
  });
  try {
    window.parent.postMessage(
      { type: "PEDIR_DATOS_TIENDA" },
      window.location.origin,
    );
  } catch {}
}
