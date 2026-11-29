/* ══════════════ Colores fijos para grupos de mesas (ya no editable por el usuario) ══════════════ */
const GROUP_COLOR_OCUPADA = "#f59e0b"; // ámbar, igual que una mesa ocupada individual
const GROUP_COLOR_RESERVADA = "#7c5cff"; // violeta, igual que una mesa reservada individual
export function colorParaEstadoGrupo(estado) {
  return estado === "reservada" ? GROUP_COLOR_RESERVADA : GROUP_COLOR_OCUPADA;
}
