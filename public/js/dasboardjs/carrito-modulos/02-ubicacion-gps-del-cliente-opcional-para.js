// Ubicación GPS del cliente (opcional, para precisión del driver)  (líneas 441-544 del original)
import { estadoGlobal } from "./00-variables-compartidas.js";
import { renderPromos } from "./23-chips-de-con-cuanto-paga.js";

 // true si el usuario ya tiene doc en clientes/{uid} de esta tienda
/* ══════════════ Ubicación GPS del cliente (opcional, para precisión del driver) ══════════════ */
estadoGlobal.clienteLat = null;

estadoGlobal.clienteLng = null;

let filtroPromoCategoria = "Todos";

estadoGlobal.zonaDeliverySel = null;

function renderFiltrosPromos() {
  const wrap = document.getElementById("filtrosPromos");
  if (!wrap) return;
  const cats = [...new Set(estadoGlobal.promosGlobal.map((p) => p.categoria))];
  wrap.innerHTML = "";
  if (cats.length <= 1) return; // no vale la pena filtrar si solo hay una categoría

  const makeChip = (label) => {
    const b = document.createElement("button");
    b.textContent = label;
    b.className = "chip";
    b.dataset.cat = label;
    b.onclick = () => {
      filtroPromoCategoria = label;
      paintActivePromoChip();
      renderPromos();
    };
    wrap.appendChild(b);
  };
  makeChip("Todos");
  cats.forEach(makeChip);
  paintActivePromoChip();
}

function paintActivePromoChip() {
  document.querySelectorAll("#filtrosPromos .chip").forEach((b) => {
    const activo = b.dataset.cat === filtroPromoCategoria;
    b.classList.toggle("active", activo);
    b.style.background = activo ? "rgb(var(--dr),var(--dg),var(--db))" : "";
  });
}

function normalizeText(s) {
  return (s || "")
    .toString()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // quita tildes/diacríticos
    .toLowerCase()
    .trim();
}

function parseFechaISOaMsLima(fechaISO, horaStr) {
  if (!fechaISO) return null;
  const [y, m, d] = fechaISO.split("-").map(Number);
  if (!y || !m || !d) return null;
  const [hh, mm] = (horaStr || "23:59").split(":").map(Number);
  const limaOffsetMs = -5 * 60 * 60 * 1000;
  const fechaUTC = Date.UTC(y, m - 1, d, hh || 0, mm || 0, 0);
  return fechaUTC - limaOffsetMs;
}

function obtenerDiaSemanaLima(fecha = new Date()) {
  const nombreIngles = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Lima",
    weekday: "long",
  })
    .format(fecha)
    .toLowerCase();
  const map = {
    sunday: "domingo",
    monday: "lunes",
    tuesday: "martes",
    wednesday: "miercoles",
    thursday: "jueves",
    friday: "viernes",
    saturday: "sabado",
  };
  return map[nombreIngles] || null;
}

// Devuelve { porcentaje, expiraEn } si el descuento está vigente AHORA, o null si no aplica.
function descuentoVigente(descuento, ahora = new Date()) {
  if (!descuento || !descuento.activo) return null;
  const porcentaje = Number(descuento.porcentaje) || 0;
  if (porcentaje <= 0) return null;

  if (descuento.modo === "dias_semana") {
    const dias = descuento.dias || [];
    if (!dias.includes(obtenerDiaSemanaLima(ahora))) return null;
    return { porcentaje, expiraEn: null };
  }

  if (descuento.modo === "duracion") {
    const expiraEn = Number(descuento.expiraEn) || 0;
    if (!expiraEn || ahora.getTime() >= expiraEn) return null;
    return { porcentaje, expiraEn };
  }

  if (descuento.modo === "fecha") {
    const finMs = parseFechaISOaMsLima(
      descuento.fechaFin,
      descuento.horaFin || "23:59",
    );
    if (!finMs || ahora.getTime() >= finMs) return null;
    if (descuento.fechaInicio) {
      const inicioMs = parseFechaISOaMsLima(descuento.fechaInicio, "00:00");
      if (inicioMs && ahora.getTime() < inicioMs) return null;
    }
    return { porcentaje, expiraEn: finMs };
  }
  return null;
}

export { descuentoVigente, normalizeText, obtenerDiaSemanaLima, parseFechaISOaMsLima, renderFiltrosPromos };
