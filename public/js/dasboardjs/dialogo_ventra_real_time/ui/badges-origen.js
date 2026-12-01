import { importarCss } from "../nucleo/css.js";
import { ESTADOS, gruposMap, mesasMap, pedidosMap } from "../nucleo/datos.js";
import { getOrigen } from "../pedidos/origen-cupones.js";

const cssBadges = importarCss(import.meta.url, "./badges-origen.css");

/* ══════════════ Globitos en las pestañas de arriba ══════════════
   Cuentan lo que todavía necesita al negocio (se calcula siempre desde los datos
   en vivo, así el número sube cuando llega algo y baja solo cuando se atiende):

   · WhatsApp / carrito: pedidos "pendiente" + pedidos con comprobante nuevo sin ver
   · Mesas: pedidos de mesa pendientes + solicitudes de reserva (un grupo cuenta 1)
   Para sumar otra pestaña, agrega su función en CUENTAS (clave = data-origin). */

function contarWhatsapp() {
  let n = 0;
  pedidosMap.forEach((p) => {
    if (getOrigen(p).tipo !== "whatsapp") return;
    const estado = ESTADOS.includes(p.estado) ? p.estado : "pendiente";
    const comprobanteNuevo =
      estado === "pendiente_pago" &&
      p.pago?.voucher_url &&
      !p.pago?.voucher_visto;
    if (estado === "pendiente" || comprobanteNuevo) n++;
  });
  return n;
}

export const mesasNuevas = new Set();

function contarMesas() {
  const gruposContados = new Set();
  let n = 0;
  mesasMap.forEach((m, id) => {
    if (m.estado === "reserva_pendiente") {
      const k = m.grupoId || id;
      if (!gruposContados.has(k)) {
        gruposContados.add(k);
        n++;
      }
    } else if (m.estado === "pedido_pendiente") n++;
    else if (mesasNuevas.has(id) && m.pedido) n++;
  });
  return n;
}

const CUENTAS = { whatsapp: contarWhatsapp, mesa: contarMesas };

let styleTag;
export function iniciarBadgesOrigen() {
  if (styleTag) return;
  styleTag = document.createElement("style");
  styleTag.textContent = cssBadges();
  document.head.appendChild(styleTag);
}

function contarComp() {
  let n = 0;
  mesasMap.forEach((m) => {
    if (!m.grupoId && m.pedido?.comprobante?.estado === "pendiente") n++;
  });
  gruposMap.forEach((g) => {
    if (g.estado === "activo" && g.pedido?.comprobante?.estado === "pendiente") n++;
  });
  return n;
}
function pintarBadgeComp() {
  const chip = document.querySelector('#originBar .origin-chip[data-origin="mesa"]');
  if (!chip) return;
  const n = contarComp();
  let b = chip.querySelector(".origin-badge.comp");
  if (!n) return b?.remove();
  if (!b) {
    b = document.createElement("span");
    b.className = "origin-badge comp";
    b.title = "Comprobantes pedidos";
    chip.appendChild(b);
  }
  b.textContent = String(n);
}

export function pintarBadgesOrigen() {
  pintarBadgeComp();
  const bar = document.getElementById("originBar");
  if (!bar) return;
  bar.querySelectorAll(".origin-chip").forEach((chip) => {
    const contar = CUENTAS[chip.dataset.origin];
    if (!contar) return;
    const n = contar();
    let b = chip.querySelector(".origin-badge:not(.comp)");
    if (!n) {
      b?.remove();
      return;
    }
    if (!b) {
      b = document.createElement("span");
      b.className = "origin-badge";
      b.setAttribute("role", "status");
      chip.appendChild(b);
    }
    const txt = n > 99 ? "99+" : String(n);
    if (b.textContent !== txt) {
      b.textContent = txt;
      b.setAttribute("aria-label", `${n} sin atender`);
      b.classList.remove("pop");
      void b.offsetWidth; // reinicia la animación
      b.classList.add("pop");
    }
  });
}

export function actualizarBarraOrigen() {
  const bar = document.getElementById("originBar");
  if (!bar) return;
  const visibles = [...bar.querySelectorAll(".origin-chip:not(.plan-oculto)")];
  const unica = visibles.length <= 1;
  bar.classList.toggle("origen-unica", unica);

  // Si lo único activo es "Nuevo pedido", el header queda vacío: se oculta entero
  const header = bar.closest("header") || bar.parentElement;
  header?.classList.toggle(
    "header-vacio",
    unica && visibles[0]?.dataset.origin === "directo",
  );

  if (visibles.length === 1 && !visibles[0].classList.contains("active")) {
    visibles[0].click(); // entra directo a la única opción
  }
}