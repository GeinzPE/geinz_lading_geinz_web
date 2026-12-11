// Libro de stock DE ESTE PRODUCTO (dentro del diálogo, sección Inventario):
//  · cómo se llegó al stock actual (inicio → ingresos − ventas − dañados ± ajustes = hoy)
//  · cierre de cada día (cuánto stock quedó al terminar ese día)
//  · resumen por semana
//  · lista de movimientos: quién, cuándo, antes → después
// Lee la colección `movimientos_stock` (solo lectura: nadie puede editarla ni borrarla).
import { getDocs, limit, query, where } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { tiendaSubCol } from "../../rutas/rutas.js";
import { COLECCION_LIBRO, TIPOS_LIBRO } from "../../sesion/libro_stock.js";
import { compartido } from "./00-variables-compartidas.js";
import { localidad, tiendaId } from "./01-rendimiento-css-anti-lag-y-anti-parpadeo.js";
import { hoyLima } from "./19-ingresos-inventario.js";

const $ = (id) => document.getElementById(id);
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const fmtF = (iso) => {
  const [y, m, d] = String(iso || "").split("-");
  return d ? `${d}/${m}/${y}` : "";
};
const sumarDias = (iso, n) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};
const lunesDe = (iso) => {
  const dow = new Date(iso + "T12:00:00Z").getUTCDay();
  return sumarDias(iso, dow === 0 ? -6 : 1 - dow);
};
const sg = (n) => (n > 0 ? `+${n}` : `${n}`);

// A qué grupo del resumen pertenece cada tipo de movimiento
const GRUPO = {
  venta: "ventas", venta_mostrador: "ventas", porcion_menu: "ventas", edicion_venta: "ventas", anulacion: "ventas",
  ingreso: "ingresos", ingreso_quitado: "ingresos", ingreso_editado: "ingresos", producto_creado: "ingresos", importacion: "ingresos",
  danado: "danados", danado_quitado: "danados", danado_editado: "danados",
  ajuste_manual: "ajustes", produccion: "ajustes", producto_eliminado: "ajustes",
};
const NOMBRE_GRUPO = { ingresos: "Ingresos", ventas: "Ventas", danados: "Dañados", ajustes: "Ajustes" };

let filas = [];
let cargando = false;
let dia0 = ""; // desde (vacío = todo)

function css() {
  if ($("lp-css")) return;
  const s = document.createElement("style");
  s.id = "lp-css";
  s.textContent = `
  #lp-wrap{margin-top:14px;border-top:1px solid rgba(255,255,255,.08);padding-top:14px}
  #lp-wrap h4{margin:0 0 4px;font-size:14px;font-weight:700;color:#fff}
  #lp-wrap .lp-sub{margin:0 0 10px;font-size:12px;color:#a1a1aa;line-height:1.45}
  #lp-wrap .lp-ctl{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px}
  #lp-wrap select,#lp-wrap button.lp-b{border-radius:12px;border:1px solid rgba(255,255,255,.1);background:#1d1d22;color:#f4f4f6;font:inherit;font-size:13px;padding:9px 12px}
  #lp-wrap button.lp-b{cursor:pointer;font-weight:600}
  .lp-camino{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:8px 0 12px;font-size:12.5px;color:#d4d4d8}
  .lp-camino span{background:#1d1d22;border-radius:10px;padding:6px 9px;font-family:ui-monospace,monospace}
  .lp-camino .p{color:#34d399}.lp-camino .n{color:#fca5a5}.lp-camino .f{background:#2a2147;color:#c4b5fd;font-weight:700}
  .lp-tabla{width:100%;border-collapse:collapse;font-size:12.5px;margin-bottom:12px}
  .lp-tabla th{text-align:right;color:#a1a1aa;font-weight:600;padding:5px 4px;border-bottom:1px solid rgba(255,255,255,.08)}
  .lp-tabla th:first-child,.lp-tabla td:first-child{text-align:left}
  .lp-tabla td{text-align:right;padding:6px 4px;border-bottom:1px solid rgba(255,255,255,.05);font-family:ui-monospace,monospace;color:#e4e4e7}
  .lp-tabla td.p{color:#34d399}.lp-tabla td.n{color:#fca5a5}
  .lp-mov{display:grid;grid-template-columns:62px 1fr auto;gap:8px;padding:8px 0;border-bottom:1px solid rgba(255,255,255,.06);font-size:12.5px;color:#e4e4e7}
  .lp-mov small{display:block;color:#a1a1aa;font-size:11px;margin-top:1px}
  .lp-mov .q{text-align:right;font-family:ui-monospace,monospace;font-weight:700}
  .lp-vacio{padding:14px 0;font-size:12.5px;color:#a1a1aa}`;
  document.head.appendChild(s);
}

function montar() {
  const ref = $("ventas-trab-wrap");
  if (!ref || $("lp-wrap")) return;
  css();
  const w = document.createElement("div");
  w.id = "lp-wrap";
  w.className = "hidden";
  w.innerHTML = `
    <h4>Historial de stock de este producto</h4>
    <p class="lp-sub">Cada cambio de stock queda registrado con quién lo hizo y no se puede borrar: ventas, ingresos, dañados, anulaciones y ajustes.</p>
    <div class="lp-ctl">
      <select id="lp-rango" aria-label="Periodo">
        <option value="7">Últimos 7 días</option>
        <option value="30" selected>Últimos 30 días</option>
        <option value="90">Últimos 90 días</option>
        <option value="todo">Todo</option>
      </select>
      <button type="button" class="lp-b" id="lp-ver">Ver historial</button>
    </div>
    <div id="lp-out"></div>`;
  ref.insertAdjacentElement("afterend", w);
  $("lp-ver").addEventListener("click", cargar);
  $("lp-rango").addEventListener("change", () => (filas.length ? pintar() : null));
}

function preparar() {
  montar();
  const w = $("lp-wrap");
  if (!w) return;
  filas = [];
  const editando = !!compartido.productoEditandoId;
  w.classList.toggle("hidden", !editando);
  $("lp-out").innerHTML = "";
}

async function cargar() {
  const id = compartido.productoEditandoId;
  if (!id || cargando) return;
  cargando = true;
  const btn = $("lp-ver");
  btn.disabled = true;
  $("lp-out").innerHTML = '<p class="lp-vacio">Cargando…</p>';
  try {
    const snap = await getDocs(
      query(
        tiendaSubCol(localidad, "tiendas", tiendaId, COLECCION_LIBRO),
        where("productoId", "==", String(id)),
        limit(1500),
      ),
    );
    filas = snap.docs.map((d) => d.data());
    pintar();
  } catch (e) {
    console.error(e);
    $("lp-out").innerHTML = '<p class="lp-vacio">No se pudo leer el historial. Revisa tu conexión.</p>';
  }
  cargando = false;
  btn.disabled = false;
}

function pintar() {
  const out = $("lp-out");
  const r = $("lp-rango").value;
  const hoy = hoyLima();
  dia0 = r === "todo" ? "" : sumarDias(hoy, -(Number(r) - 1));
  const orden = (a, b) => (a.fecha || "").localeCompare(b.fecha || "") || (a.creadoMs || 0) - (b.creadoMs || 0);
  const todas = [...filas].sort(orden);
  const gen = todas.filter((f) => !f.opcion && typeof f.antes === "number" && typeof f.despues === "number");
  const enRango = gen.filter((f) => !dia0 || f.fecha >= dia0);
  const movs = todas.filter((f) => !dia0 || f.fecha >= dia0);

  if (!movs.length) {
    out.innerHTML = '<p class="lp-vacio">Todavía no hay movimientos en este periodo. Desde ahora, todo cambio de stock quedará aquí.</p>';
    return;
  }

  // ── Cómo se llegó al stock actual ──
  const grupos = { ingresos: 0, ventas: 0, danados: 0, ajustes: 0 };
  enRango.forEach((f) => {
    const g = GRUPO[f.tipo] || "ajustes";
    grupos[g] += f.despues - f.antes;
  });
  const inicio = enRango.length ? enRango[0].antes : null;
  const final = enRango.length ? enRango[enRango.length - 1].despues : null;
  const parte = (g) => (grupos[g] ? `<span class="${grupos[g] > 0 ? "p" : "n"}">${NOMBRE_GRUPO[g]} ${sg(grupos[g])}</span>` : "");
  const camino =
    inicio === null
      ? ""
      : `<div class="lp-camino"><span>Al empezar: ${inicio}</span>${parte("ingresos")}${parte("ventas")}${parte("danados")}${parte("ajustes")}<span class="f">Stock: ${final}</span></div>`;

  // ── Cierre de cada día ──
  const porDia = new Map();
  enRango.forEach((f) => {
    const d = porDia.get(f.fecha) || { mov: 0, cierre: null, n: 0 };
    d.mov += f.despues - f.antes;
    d.cierre = f.despues;
    d.n++;
    porDia.set(f.fecha, d);
  });
  const dias = [...porDia.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  const tablaDias = dias.length
    ? `<table class="lp-tabla"><thead><tr><th>Día</th><th>Movió</th><th>Cerró con</th></tr></thead><tbody>${dias
        .slice(0, 31)
        .map(([f, d]) => `<tr><td>${fmtF(f)}</td><td class="${d.mov > 0 ? "p" : d.mov < 0 ? "n" : ""}">${sg(d.mov)}</td><td>${d.cierre}</td></tr>`)
        .join("")}</tbody></table>`
    : "";

  // ── Resumen semanal ──
  const sem = new Map();
  enRango.forEach((f) => {
    const k = lunesDe(f.fecha);
    const s = sem.get(k) || { ingresos: 0, ventas: 0, danados: 0, ajustes: 0, cierre: null };
    s[GRUPO[f.tipo] || "ajustes"] += f.despues - f.antes;
    s.cierre = f.despues;
    sem.set(k, s);
  });
  const semanas = [...sem.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  const celda = (n) => `<td class="${n > 0 ? "p" : n < 0 ? "n" : ""}">${n ? sg(n) : "—"}</td>`;
  const tablaSem = semanas.length
    ? `<table class="lp-tabla"><thead><tr><th>Semana</th><th>Ingresos</th><th>Ventas</th><th>Dañados</th><th>Ajustes</th><th>Cierre</th></tr></thead><tbody>${semanas
        .slice(0, 12)
        .map(([k, s]) => `<tr><td>${fmtF(k).slice(0, 5)}</td>${celda(s.ingresos)}${celda(s.ventas)}${celda(s.danados)}${celda(s.ajustes)}<td>${s.cierre}</td></tr>`)
        .join("")}</tbody></table>`
    : "";

  // ── Lista de movimientos ──
  const lista = movs
    .slice()
    .reverse()
    .slice(0, 60)
    .map((f) => {
      const d = typeof f.antes === "number" && typeof f.despues === "number" ? f.despues - f.antes : null;
      const cambio = d === null ? (f.cantidad ? `${f.cantidad}` : "") : sg(d);
      const col = d === null ? "#e4e4e7" : d > 0 ? "#34d399" : d < 0 ? "#fca5a5" : "#e4e4e7";
      const rango = typeof f.antes === "number" || typeof f.despues === "number" ? `${f.antes ?? "—"} → ${f.despues ?? "—"}` : "";
      return `<div class="lp-mov"><span>${fmtF(f.fecha).slice(0, 5)}<small>${esc(f.hora || "")}</small></span>
        <span>${esc(TIPOS_LIBRO[f.tipo] || f.tipo)}${f.opcion ? ` · ${esc(f.opcion)}` : ""}<small>${esc(f.por?.nombre || "—")}${rango ? ` · ${rango}` : ""}${f.motivo ? ` · ${esc(f.motivo)}` : ""}</small></span>
        <span class="q" style="color:${col}">${cambio}</span></div>`;
    })
    .join("");

  out.innerHTML = `${camino}
    ${tablaSem ? `<h4 style="font-size:13px;margin:6px 0">Por semana</h4>${tablaSem}` : ""}
    ${tablaDias ? `<h4 style="font-size:13px;margin:6px 0">Cómo cerró cada día</h4>${tablaDias}` : ""}
    <h4 style="font-size:13px;margin:6px 0">Movimientos${movs.length > 60 ? " (los 60 más recientes)" : ""}</h4>${lista}`;
}

/* El diálogo avisa cuando se abre un producto: se prepara el bloque y, al abrir «Inventario», se carga solo. */
const ov = $("overlay-producto");
if (ov) {
  let estabaAbierto = false;
  new MutationObserver(() => {
    const ahora = ov.classList.contains("show");
    if (ahora && !estabaAbierto) preparar();
    estabaAbierto = ahora;
  }).observe(ov, { attributes: true, attributeFilter: ["class"] });
  $("sec-inventario")?.addEventListener("toggle", (e) => {
    if (e.target.open && compartido.productoEditandoId && !filas.length && !cargando) cargar();
  });
}
