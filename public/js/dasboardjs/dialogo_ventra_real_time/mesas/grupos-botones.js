import { aplicarEstadoGrupal, limpiarSeleccionMesas } from "./grupos.js";

export function iniciarGruposBotones() {
  document
    .getElementById("mesasGrupoOcuparBtn")
    ?.addEventListener("click", () => aplicarEstadoGrupal("ocupado"));
  document
    .getElementById("mesasGrupoLiberarBtn")
    ?.addEventListener("click", () => aplicarEstadoGrupal("libre"));
  document
    .getElementById("mesasGrupoDesagruparBtn")
    ?.addEventListener("click", () => aplicarEstadoGrupal("desagrupar"));
  document
    .getElementById("mesasGrupoCancelarBtn")
    ?.addEventListener("click", limpiarSeleccionMesas);
}
