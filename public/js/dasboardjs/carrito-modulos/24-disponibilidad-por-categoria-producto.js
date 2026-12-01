// Disponibilidad por categoría / producto  (líneas 8576-8702 del original)
import { carrito, productosGlobal } from "./01-config-de-enlaces.js";
import { obtenerDiaSemanaLima } from "./02-ubicacion-gps-del-cliente-opcional-para.js";
import { hora12, horaAMin, minutosLimaAhora } from "./16-logica-del-carrito-map-o-1.js";
import { syncMainListCard } from "./19-pintar-sugeridos.js";
import { updateCartUI } from "./20-drawer-mobile.js";
import { DIAS_DESCUENTO_LABEL_CARRITO, showToast } from "./23-chips-de-con-cuanto-paga.js";

/* ══════════════ Disponibilidad por categoría / producto ══════════════ */
function normalizarHorarioCategoria(h) {
  if (!h || h.activo !== true || !h.dias) return null;
  return {
    activo: true,
    mensaje: String(h.mensaje || "").trim(),
    dias: h.dias,
  };
}

// Parte "de hoy" de una ventana (si cruza medianoche, solo cuenta desde la hora de inicio)
function ventanaHoy(cfg, mins) {
  if (!cfg || !cfg.activo) return false;
  const ini = horaAMin(cfg.desde),
    fin = horaAMin(cfg.hasta);
  if (ini == null || fin == null || ini === fin) return true; // sin horas = todo el día
  return ini < fin ? mins >= ini && mins < fin : mins >= ini;
}

// Parte de la madrugada de una ventana que empezó AYER y cruza medianoche
function ventanaAyer(cfg, mins) {
  if (!cfg || !cfg.activo) return false;
  const ini = horaAMin(cfg.desde),
    fin = horaAMin(cfg.hasta);
  return ini != null && fin != null && fin < ini && mins < fin;
}

function rangoSimple(desde, hasta, mins) {
  const ini = horaAMin(desde),
    fin = horaAMin(hasta);
  if (ini == null || fin == null || ini === fin) return true;
  return ini < fin ? mins >= ini && mins < fin : mins >= ini || mins < fin;
}

function textoProximaVentana(h, ahora) {
  const mins = minutosLimaAhora(ahora);
  for (let off = 0; off < 8; off++) {
    const f = new Date(ahora.getTime() + off * 86400000);
    const dia = obtenerDiaSemanaLima(f);
    const cfg = h.dias?.[dia];
    if (!cfg || !cfg.activo) continue;
    const ini = horaAMin(cfg.desde) ?? 0;
    if (off === 0 && ini <= mins) continue;
    const hora = hora12(cfg.desde || "00:00");
    if (off === 0) return `Disponible hoy desde las ${hora}`;
    if (off === 1) return `Disponible mañana desde las ${hora}`;
    return `Disponible el ${DIAS_DESCUENTO_LABEL_CARRITO[dia] || dia} desde las ${hora}`;
  }
  return "No disponible por ahora";
}

// → { disponible: true } o { disponible: false, mensaje }
function estadoDisponibilidadProducto(p, ahora = new Date()) {
  const mins = minutosLimaAhora(ahora);

  const h = p?.horarioCat;
  if (h?.activo) {
    const hoy = h.dias?.[obtenerDiaSemanaLima(ahora)];
    const ayer =
      h.dias?.[obtenerDiaSemanaLima(new Date(ahora.getTime() - 86400000))];
    if (!ventanaHoy(hoy, mins) && !ventanaAyer(ayer, mins)) {
      return {
        disponible: false,
        mensaje: [h.mensaje, textoProximaVentana(h, ahora)]
          .filter(Boolean)
          .join(" · "),
      };
    }
  }

  const hp = p?.horarioProd;
  if (hp?.desde && hp?.hasta && !rangoSimple(hp.desde, hp.hasta, mins)) {
    return {
      disponible: false,
      mensaje: `Disponible de ${hora12(hp.desde)} a ${hora12(hp.hasta)}`,
    };
  }
  return { disponible: true, mensaje: "" };
}

const DISP_CSS = `
.prod-card.no-disp .prod-img-wrap{filter:grayscale(.85);opacity:.55;}
.prod-disp-msg{margin-top:6px;font-size:10.5px;font-weight:700;line-height:1.35;color:#fcd34d;
  background:rgba(251,191,36,.08);border:1px dashed rgba(251,191,36,.35);border-radius:10px;padding:5px 8px;}
`;

function pintarDisponibilidad(cardEl, msgEl, p) {
  const disp = estadoDisponibilidadProducto(p);
  cardEl?.classList.toggle("no-disp", !disp.disponible);
  if (msgEl) {
    msgEl.textContent = disp.disponible ? "" : `🕐 ${disp.mensaje}`;
    msgEl.style.display = disp.disponible ? "none" : "block";
  }
}

// Si algo del carrito quedó fuera de horario, avisa y devuelve true (para frenar el pedido)
function avisarProductosNoDisponibles() {
  const malos = [...carrito.values()].filter(
    (it) => !it.esCanje && !estadoDisponibilidadProducto(it).disponible,
  );
  if (!malos.length) return false;
  const d = estadoDisponibilidadProducto(malos[0]);
  showToast(
    `🕐 "${malos[0].nombre}": ${d.mensaje}${malos.length > 1 ? ` (+${malos.length - 1} más)` : ""}`,
  );
  return true;
}

// Habilita / bloquea solo cuando cambia el estado de un producto (sin parpadeos)
const _dispPrev = new Map();

function refrescarDisponibilidadCategorias() {
  let cambio = false;
  productosGlobal.forEach((p) => {
    if (!p.horarioCat && !p.horarioProd) return;
    const d = estadoDisponibilidadProducto(p);
    const firma = d.disponible ? "1" : "0:" + d.mensaje;
    if (_dispPrev.get(p.id) === firma) return;
    _dispPrev.set(p.id, firma);
    syncMainListCard(p.id);
    cambio = true;
  });
  if (cambio) updateCartUI();
}

export { DISP_CSS, avisarProductosNoDisponibles, estadoDisponibilidadProducto, normalizarHorarioCategoria, pintarDisponibilidad, refrescarDisponibilidadCategorias };
