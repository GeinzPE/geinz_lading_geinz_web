import { iniciarListenerLlamados } from "../mesas/alertas.js";
import { iniciarListenerGrupos } from "../mesas/listener-grupos.js";
import { iniciarListenerMesas } from "../mesas/listener.js";
import { suscribirPedidos } from "../pedidos/listener.js";
import { ID_PRUEBA } from "../sonidos/sonidos.js";
import { pedidosMap } from "./datos.js";
import { APP } from "./estado.js";
import { cargarNegocio } from "./negocio.js";
import { aplicarVisibilidadPorCategoriaPedidos } from "./visibilidad-tienda.js";

function iniciarListener() {
  if (!APP.tiendaId) return;
  iniciarListenerMesas();
  iniciarListenerGrupos();
  iniciarListenerLlamados();
  suscribirPedidos();
}
let ultimoDiaControlado;

export function iniciarArranque() {
  /* ══════════════ Refresco periódico del filtro "Hoy" ══════════════
           Si el filtro activo es "Hoy" o "Esta semana" y el reloj cruza la medianoche
           mientras la pantalla sigue abierta, este intervalo vuelve a evaluar el rango
           y re-suscribe la query SOLO cuando el día realmente cambió — nunca en cada
           tick — para no vaciar y reconstruir el tablero completo cada minuto. */
  ultimoDiaControlado = new Date().toDateString();
  setInterval(() => {
    const diaActual = new Date().toDateString();
    if (diaActual === ultimoDiaControlado) return; // sigue siendo el mismo día: no hacer nada
    ultimoDiaControlado = diaActual;
    // NOTA: si en tu proyecto tienes un selector real de "dateFilter" (Hoy / Ayer / etc),
    // reemplaza esta condición por la variable real que uses para ese filtro.
    pedidosMap.clear();
    APP.isFirstSnapshot = true;
    suscribirPedidos();
  }, 60000);

  /* ══════════════ Arranque: URL → mensaje del panel → ID de prueba ══════════════ */
  if (APP.tiendaId) {
    cargarNegocio()
      .then(() => aplicarVisibilidadPorCategoriaPedidos())
      .finally(() => iniciarListener());
  } else {
    let resuelto = false;
    window.addEventListener("message", (e) => {
      const d = e.data;
      if (d && d.type === "DATOS_TIENDA" && d.id && !resuelto) {
        resuelto = true;
        APP.tiendaId = d.id;
        APP.localidad = (d.localidad || APP.localidad).toLowerCase();
        cargarNegocio()
          .then(() => aplicarVisibilidadPorCategoriaPedidos())
          .finally(() => iniciarListener());
      }
    });
    setTimeout(() => {
      if (!resuelto) {
        resuelto = true;
        APP.tiendaId = ID_PRUEBA;
        cargarNegocio()
          .then(() => aplicarVisibilidadPorCategoriaPedidos())
          .finally(() => iniciarListener());
      }
    }, 900);
  }
}
