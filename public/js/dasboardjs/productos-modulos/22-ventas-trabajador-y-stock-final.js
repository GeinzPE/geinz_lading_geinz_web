// Inventario avanzado: (1) cuánto vendió cada trabajador de ESTE producto y
// (2) stock final + historial de stock (inicial / final por turno).
//
// (1) Se calcula al pedirlo (botón «Ver ventas»): lee los pedidos del rango elegido.
//     Permiso del rol: "inventario_ver_ventas". El trabajador solo ve lo suyo; el admin ve a todos.
// (2) El historial se guarda DENTRO del doc del producto (campo `cierresStock`):
//     verlo no cuesta lecturas extra. Se escribe solo si el usuario puso un stock final.
import {
  getDocs,
  query,
  where,
  orderBy,
  limit,
  Timestamp,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { tiendaSubCol } from "../../rutas/rutas.js";
import { compartido } from "./00-variables-compartidas.js";
import { localidad, tiendaId } from "./01-rendimiento-css-anti-lag-y-anti-parpadeo.js";

const CIERRES_MAX = 100;
const VISIBLES = 6;
const $ = (id) => document.getElementById(id);
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/* ---------- sesión / permisos ---------- */
function sesion() {
  try {
    const raw = sessionStorage.getItem("rolActivo") || localStorage.getItem("rolActivo_pwa");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
const esAdmin = () => !!sesion()?.esAdmin;
const puedeVerVentas = () => {
  const s = sesion();
  // Sin sesión de rol = el dueño entrando directo → ve todo
  return !s || s.esAdmin || (s.permisos || []).includes("inventario_ver_ventas");
};

/* ---------- fechas (Lima) ---------- */
const fmtHora = (ms) =>
  new Date(ms).toLocaleString("es-PE", { timeZone: "America/Lima", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
function rangoLima(clave) {
  const hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/Lima" });
  const dia = (iso, fin) => new Date(`${iso}T${fin ? "23:59:59.999" : "00:00:00"}-05:00`);
  const sumar = (iso, n) => {
    const d = new Date(`${iso}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  };
  if (clave === "ayer") return [dia(sumar(hoy, -1)), dia(sumar(hoy, -1), true)];
  if (clave === "semana") return [dia(sumar(hoy, -6)), dia(hoy, true)];
  if (clave === "mes") return [dia(sumar(hoy, -29)), dia(hoy, true)];
  return [dia(hoy), dia(hoy, true)];
}

/* =====================  VENTAS POR TRABAJADOR  ===================== */
// Todos los que tengan el permiso ven lo que vendió CADA trabajador (así cuadra el stock
// entre turnos). Se carga al pulsar «Ver ventas».
let ventasCargadas = false;

function prepararVentas() {
  const wrap = $("ventas-trab-wrap");
  if (!wrap) return;
  ventasCargadas = false;
  const editando = !!compartido.productoEditandoId;
  wrap.classList.toggle("hidden", !editando);
  const out = $("ventas-trab-resultado");
  const ctrl = $("ventas-trab-ctrl");
  const permiso = puedeVerVentas();
  if (ctrl) ctrl.classList.toggle("hidden", !permiso);
  if (out)
    out.innerHTML = permiso
      ? ""
      : '<p class="pm-help">Tu rol no tiene el permiso «Ver cuánto vendió por producto». Pídele al administrador que lo active en Mis trabajadores.</p>';
}

const ESTADOS_FIN = ["entregado", "anulado", "rechazado", "cancelado"];

async function verVentas() {
  const id = compartido.productoEditandoId;
  const out = $("ventas-trab-resultado");
  const btn = $("btn-ventas-trab");
  if (!id || !out || !puedeVerVentas()) return;
  ventasCargadas = true;
  const [desde, hasta] = rangoLima($("sel-ventas-trab").value);
  const yo = sesion();
  btn.disabled = true;
  out.innerHTML = '<p class="pm-help">Cargando…</p>';
  try {
    const snap = await getDocs(
      query(
        tiendaSubCol(localidad, "tiendas", tiendaId, "pedidos"),
        where("timestamp", ">=", Timestamp.fromDate(desde)),
        where("timestamp", "<=", Timestamp.fromDate(hasta)),
        orderBy("timestamp", "desc"),
        limit(2000),
      ),
    );
    const porTrab = new Map(); // clave → { nombre, cant, total, yo }
    const ventas = []; // cada venta del producto (para ver hora y quién)
    const anuladas = [];
    let enProceso = 0;
    snap.docs.forEach((d) => {
      const raw = d.data();
      const p = raw.pedido ? { ...raw.pedido, vendedor: raw.vendedor || raw.pedido.vendedor } : raw;
      const est = (p.estado || "").toLowerCase();
      const anulada = !!p.anulada || est === "anulado";
      if (!anulada && (est === "rechazado" || est === "cancelado")) return;
      const v = p.vendedor || {};
      const ms = p.timestamp?.toMillis ? p.timestamp.toMillis() : 0;
      (p.productos || []).forEach((it) => {
        if (String(it.id) !== String(id)) return;
        const cant = Number(it.cantidad) || 0;
        if (!cant) return;
        const nombre = v.nombre || "Negocio";
        if (anulada) {
          anuladas.push({
            nombre,
            cant,
            por: p.anulada_por?.nombre || "",
            motivo: p.anulada_motivo || "",
            devuelto: p.anulada_stock_devuelto,
            en: p.anulada_en || ms,
          });
          return;
        }
        if (est !== "entregado") {
          enProceso += cant; // aún no descuenta stock
          return;
        }
        const k = v.id || v.nombre || "negocio";
        const f = porTrab.get(k) || { nombre, cant: 0, total: 0, yo: !!yo && v.id === yo.roleId };
        f.cant += cant;
        const sub = Number(it.subtotal) || cant * (Number(it.precio_unitario) || 0);
        f.total += sub;
        porTrab.set(k, f);
        ventas.push({ ms, nombre, cant, yo: f.yo });
      });
    });
    const filas = [...porTrab.values()].sort((a, b) => b.cant - a.cant);
    const totalCant = filas.reduce((s, f) => s + f.cant, 0);
    const etiqueta = (f) => esc(f.nombre) + (f.yo ? " <b>(tú)</b>" : "");
    let html = "";
    if (!filas.length) {
      html += '<p class="pm-help">Sin ventas entregadas de este producto en ese período.</p>';
    } else {
      html += `<div class="ing-hist">
        <div class="ing-hist-head"><span>Vendido por trabajador</span><span>${totalCant} und.</span></div>
        ${filas
          .map(
            (f) => `<div class="ing-row"><span class="ing-fecha">${etiqueta(f)}</span>
              <span class="ing-cant">${f.cant}</span><span class="ing-info">S/ ${f.total.toFixed(2)}</span></div>`,
          )
          .join("")}</div>`;
      html += `<div class="ing-hist"><div class="ing-hist-head"><span>Últimas ventas</span></div>
        ${ventas
          .sort((a, b) => b.ms - a.ms)
          .slice(0, 10)
          .map(
            (s) => `<div class="ing-row"><span class="ing-fecha">${s.ms ? fmtHora(s.ms) : "—"}</span>
              <span class="ing-cant">${s.cant}</span><span class="ing-info">${etiqueta(s)}</span></div>`,
          )
          .join("")}</div>`;
    }
    if (enProceso)
      html += `<p class="pm-help">Hay ${enProceso} und. en pedidos aún no entregados: el stock se descuenta al marcarlos «entregado».</p>`;
    if (anuladas.length)
      html += `<div class="ing-hist"><div class="ing-hist-head"><span>Anuladas (${anuladas.length})</span></div>
        ${anuladas
          .sort((a, b) => b.en - a.en)
          .map(
            (a) => `<div class="ing-row"><span class="ing-fecha">${a.en ? fmtHora(a.en) : "—"}</span>
              <span class="ing-cant">−${a.cant}</span>
              <span class="ing-info">${esc(a.nombre)}${a.por ? ` · anuló ${esc(a.por)}` : ""}${a.motivo ? ` · ${esc(a.motivo)}` : ""} ·
              ${a.devuelto === true ? "stock devuelto" : a.devuelto === false ? "stock NO devuelto" : "stock sin dato"}</span></div>`,
          )
          .join("")}</div>`;
    out.innerHTML = html;
  } catch (e) {
    console.error(e);
    out.innerHTML = '<p class="pm-help">No se pudieron cargar las ventas.</p>';
  } finally {
    btn.disabled = false;
  }
}

/* =====================  STOCK FINAL + HISTORIAL  ===================== */
let cierres = [];
let stockAlAbrir = null; // stock del producto al abrir el modal (inicial del primer cierre)
let verTodos = false;

const ordenar = (l) => [...l].sort((a, b) => (b.creado || 0) - (a.creado || 0));

function cargarCierresEnModal(lista, stockActual) {
  cierres = Array.isArray(lista) ? lista.filter((c) => c && typeof c.final === "number") : [];
  stockAlAbrir = typeof stockActual === "number" ? stockActual : null;
  verTodos = false;
  const inp = $("input-prod-stock-final");
  if (inp) inp.value = "";
  pintarCierres();
}

/** Devuelve el array a guardar, o `undefined` si no se puso stock final. */
function cierresParaGuardar() {
  const inp = $("input-prod-stock-final");
  const v = inp?.value.trim();
  if (!inp || v === "") return undefined;
  const final = Math.max(0, Math.floor(Number(v)));
  if (!Number.isFinite(final)) return undefined;
  const ult = ordenar(cierres)[0];
  const inicial = ult ? ult.final : stockAlAbrir;
  const s = sesion();
  const nuevo = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    creado: Date.now(),
    inicial: typeof inicial === "number" ? inicial : null,
    final,
    por: { id: s?.roleId || null, nombre: s?.nombre || "Negocio" },
  };
  return ordenar([nuevo, ...cierres]).slice(0, CIERRES_MAX);
}

function pintarCierres() {
  const box = $("stock-historial");
  const ult = $("stock-final-ultimo");
  if (!box) return;
  const lista = ordenar(cierres);
  if (ult) {
    ult.textContent = lista.length
      ? `Último cierre: dejó ${lista[0].final} (${lista[0].por?.nombre || "—"}, ${fmtHora(lista[0].creado)}). Ese será el stock inicial del próximo turno.`
      : "Aún no hay cierres de stock. El primer stock inicial será el stock actual.";
  }
  if (!lista.length) {
    box.classList.add("hidden");
    box.innerHTML = "";
    return;
  }
  const filas = verTodos ? lista : lista.slice(0, VISIBLES);
  box.classList.remove("hidden");
  box.innerHTML = `<div class="ing-hist-head"><span>Historial de stock (${lista.length})</span></div>
    ${filas
      .map(
        (c) => `<div class="ing-row"><span class="ing-fecha">${fmtHora(c.creado)}</span>
          <span class="ing-cant">${c.inicial ?? "—"} → ${c.final}</span>
          <span class="ing-info">${esc(c.por?.nombre || "")}</span></div>`,
      )
      .join("")}
    ${!verTodos && lista.length > VISIBLES ? `<button type="button" data-stock-todos class="pm-addbtn" style="margin-top:8px;background:rgba(255,255,255,.06);color:#a1a1aa">Ver todos</button>` : ""}`;
}

/* ---------- eventos ---------- */
document.addEventListener("click", (e) => {
  if (e.target.closest("#btn-ventas-trab")) verVentas();
  if (e.target.closest("[data-stock-todos]")) {
    verTodos = true;
    pintarCierres();
  }
});

export { cargarCierresEnModal, cierresParaGuardar, prepararVentas };

