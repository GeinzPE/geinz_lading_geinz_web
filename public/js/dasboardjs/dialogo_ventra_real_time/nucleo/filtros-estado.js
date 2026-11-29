import { APP } from "./estado.js";

export let mesaFilter = null; // numero_mesa seleccionado, o null = todas las mesas
export let mesasSeleccionadas = new Set();
export const autoRejectingIds = new Set(); // evita disparos duplicados mientras se actualiza Firestore
export const autoResReleasingIds = new Set(); // evita disparos duplicados (mesaDocId o grupoId) mientras se actualiza Firestore

export function iniciarFiltrosEstado() {
  /* ══════════════ Auto-rechazo por tiempo (configurable) ══════════════ */
  APP.autoRejectEnabled = localStorage.getItem("geinz_autorej_on") === "1";
  APP.autoRejectMinutes =
    Number(localStorage.getItem("geinz_autorej_min")) || 5;

  /* ══════════════ Auto-liberación de reservas por tiempo (configurable) ══════════════
           Si una mesa (o grupo de mesas) queda "reservada" más de X minutos sin pasar a
           "ocupada", se le quita la reserva automáticamente y suena una alarma. */
  APP.autoResEnabled = localStorage.getItem("geinz_autores_on") === "1";
  APP.autoResMinutes = Number(localStorage.getItem("geinz_autores_min")) || 20;
}
