import { importarCss } from "../nucleo/css.js";

const cssEstadoVisual = importarCss(import.meta.url, "./estado-visual.css");

/* ══════════════ Estado visual de mesa (preparación / entregado) ══════════════ */
export function estItem(it, ped) {
  return (
    it.estadoItem ||
    (["en_preparacion", "entregado"].includes(ped?.estadoMesa)
      ? ped.estadoMesa
      : "aceptado")
  );
}
export function derivarEstadoMesa(productos, fb) {
  const e = (productos || []).map((i) => i.estadoItem).filter(Boolean);
  if (!e.length) return fb || null;
  if (e.includes("aceptado")) return "aceptado";
  if (e.includes("en_preparacion")) return "en_preparacion";
  return "entregado";
}
export function estadoItemTag(it) {
  const m = {
    aceptado: ["🆕 Por preparar", "#fbbf24"],
    en_preparacion: ["🔥 En preparación", "#38bdf8"],
    entregado: ["🍽️ Entregado", "#4ade80"],
  }[it?.estadoItem];
  return m
    ? `<div class="dm-prod-cat" style="color:${m[1]};font-weight:800;">${m[0]}</div>`
    : "";
}
export function estadoMesaVis(estadoVisual, activos) {
  if (estadoVisual !== "ocupada") return { cls: "", badge: "" };
  const ped = activos?.[0]?.[1];
  const est = (ped?.productos || []).map((it) => estItem(it, ped));
  if (est.includes("aceptado") && est.some((e) => e !== "aceptado"))
    return {
      cls: " em-nuevo",
      badge: `<span class="mesa-alerta-badge em-b-nuevo">🆕 Ronda nueva por atender</span>`,
    };
  const e = ped?.estadoMesa;
  if (e === "en_preparacion")
    return {
      cls: " em-prep",
      badge: `<span class="mesa-alerta-badge em-b-prep">🔥 En preparación</span>`,
    };
  if (e === "entregado")
    return {
      cls: " em-entregado",
      badge: `<span class="mesa-alerta-badge em-b-ent">🍽️ Entregado</span>`,
    };
  return { cls: "", badge: "" };
}
let mtStyle;

export function iniciarEstadoVisual() {
  mtStyle = document.createElement("style");
  mtStyle.textContent = cssEstadoVisual();
  document.head.appendChild(mtStyle);
}
