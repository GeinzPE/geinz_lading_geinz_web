import { APP } from "./estado.js";

export const PLAN_PED = {
  tiempos: true,
  estados: true,
  autoOff: true,
  autoReserva: true,
  deliveryCfg: true,
  repartidores: true,
  maxRepartidores: 5,
  carrito: true,
  mesa: true,
  nuevoPedido: true,
  mozos: true,
  configMesas: true,
  camara: true,
  celular: true,
};
export let scanDispositivos = new Set();
export const URL_NOTIFICAR_CLIENTE =
  " https://enviar-notificacion-con-solo-id-desde-la-web-oixttik5rq-uc.a.run.app";
// Usuario logueado en inicio.js: se guarda en cada venta
export function datosVendedor() {
  try {
    const raw =
      sessionStorage.getItem("rolActivo") ||
      localStorage.getItem("rolActivo_pwa");
    const r = raw ? JSON.parse(raw) : null;
    if (!r?.nombre) return {};
    return {
      vendedor: {
        id: r.roleId || null,
        nombre: r.nombre,
        usuario: r.usuario || "",
        esAdmin: !!r.esAdmin,
      },
    };
  } catch {
    return {};
  }
}

export function iniciarSesion() {
  APP.tiendaId = sessionStorage.getItem("tiendaId");
  APP.localidad = sessionStorage.getItem("localidad");
  if (!APP.tiendaId || !APP.localidad) {
    // fallback por si el postMessage llega después
    window.addEventListener("message", (e) => {
      if (e.data?.tipo !== "DATOS_TIENDA") return;
      APP.tiendaId = e.data.tiendaId;
      APP.localidad = e.data.localidad;
      // vuelve a ejecutar tu init aquí si hace falta
    });
  }
}
