// Historial de producción: qué día se puso a producir cada cantidad y qué día pasó a stock.
// Se guarda DENTRO del mismo documento del producto (campo `producciones`):
// verlo no cuesta ninguna lectura extra en Firebase.
//
// Cada lote: { id, fecha, cantidad, nota, creado, aStock: [{ fecha, cantidad }] }
import { compartido } from "./00-variables-compartidas.js";
import { toast } from "./04-super-avanzado-costo-por-variante.js";
import { hoyLima } from "./19-ingresos-inventario.js";

const PRODUCCIONES_MAX = 150;
const VISIBLES = 8;

let lotes = [];
let cambiados = false;
let verTodos = false;
let editandoId = null;

const $ = (id) => document.getElementById(id);
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
function fmtFecha(iso) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}
function fmtCorta(iso) {
  const [, m, d] = iso.split("-");
  return `${d}/${m}`;
}
const movido = (l) => (l.aStock || []).reduce((s, x) => s + (Number(x.cantidad) || 0), 0);
const pendiente = (l) => Math.max(0, l.cantidad - movido(l));

function ordenar(lista) {
  return [...lista].sort(
    (a, b) => (b.fecha || "").localeCompare(a.fecha || "") || (b.creado || 0) - (a.creado || 0),
  );
}

/* ---------- API para otros módulos ---------- */
function cargarProduccionesEnModal(lista) {
  lotes = Array.isArray(lista)
    ? lista
        .filter((l) => l && l.fecha && l.cantidad > 0)
        .map((l) => ({ ...l, aStock: (l.aStock || []).map((x) => ({ ...x })) }))
    : [];
  cambiados = false;
  verTodos = false;
  salirDeEdicion();
  limpiarCampos();
  pintar();
}

/** Array a guardar, o `undefined` si no hubo cambios (así no se toca el campo). */
function produccionesParaGuardar() {
  if (!cambiados) return undefined;
  return ordenar(lotes)
    .slice(0, PRODUCCIONES_MAX)
    .map(({ nuevo, ...l }) => l);
}

/** Registra un lote puesto en producción (no toca el número «En producción»). */
function registrarProduccion({ cantidad, fecha, nota = "" }) {
  lotes.push({
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    fecha: fecha || hoyLima(),
    cantidad,
    nota: String(nota || "").trim().slice(0, 40),
    creado: Date.now(),
    aStock: [],
    nuevo: true,
  });
  cambiados = true;
  pintar();
}

/** «Pasar a stock»: descuenta de los lotes más antiguos primero y anota la fecha. */
function marcarProduccionAStock(cant) {
  let resta = cant;
  const hoy = hoyLima();
  const abiertos = [...lotes]
    .filter((l) => pendiente(l) > 0)
    .sort((a, b) => (a.fecha || "").localeCompare(b.fecha || "") || (a.creado || 0) - (b.creado || 0));
  for (const l of abiertos) {
    if (resta <= 0) break;
    const n = Math.min(resta, pendiente(l));
    const ultimo = l.aStock[l.aStock.length - 1];
    if (ultimo && ultimo.fecha === hoy) ultimo.cantidad += n;
    else l.aStock.push({ fecha: hoy, cantidad: n });
    resta -= n;
  }
  if (resta < cant) {
    cambiados = true;
    pintar();
  }
}

/* ---------- UI ---------- */
function estadoLote(l) {
  const m = movido(l);
  if (!m) return `<span class="ing-vence-pronto">en producción</span>`;
  const pasos = l.aStock.map((x) => `${fmtCorta(x.fecha)}: ${x.cantidad}`).join(", ");
  return m >= l.cantidad
    ? `<span style="color:#6ee7b7">→ a stock ${pasos}</span>`
    : `<span class="ing-vence-pronto">→ ${m} de ${l.cantidad} a stock (${pasos})</span>`;
}

function pintar() {
  const box = $("produccion-historial");
  if (!box) return;
  if (!lotes.length) {
    box.classList.add("hidden");
    box.innerHTML = "";
    return;
  }
  const lista = ordenar(lotes);
  const filas = verTodos ? lista : lista.slice(0, VISIBLES);
  box.classList.remove("hidden");
  box.innerHTML = `
    <div class="ing-hist-head">
      <span>Historial de producción (${lista.length})</span>
      <button type="button" data-prh-csv>Descargar</button>
    </div>
    ${filas
      .map((l) => {
        const extra = [estadoLote(l), esc(l.nota)].filter(Boolean).join(" · ");
        return `<div class="ing-row${l.id === editandoId ? " ing-editando" : ""}">
          <span class="ing-fecha">${fmtFecha(l.fecha)}</span>
          <span class="ing-cant" style="color:#c4b5fd">${l.cantidad}</span>
          <span class="ing-info">${extra}${l.nuevo ? '<span class="ing-nuevo">sin guardar</span>' : ""}</span>
          <button type="button" class="ing-del ing-edit" data-prh-edit="${esc(l.id)}" title="Editar">✎</button>
          <button type="button" class="ing-del" data-prh-del="${esc(l.id)}" title="Quitar">×</button>
        </div>`;
      })
      .join("")}
    ${lista.length > VISIBLES ? `<button type="button" class="ing-mas" data-prh-mas>${verTodos ? "Ver menos" : `Ver todos (${lista.length})`}</button>` : ""}
  `;
}

function descargarCSV() {
  const nombre = ($("input-prod-nombre").value || "producto").trim();
  const filas = [["Fecha de producción", "Cantidad", "Pasó a stock (fecha: cantidad)", "Pendiente", "Nota"]];
  ordenar(lotes).forEach((l) =>
    filas.push([
      fmtFecha(l.fecha),
      l.cantidad,
      (l.aStock || []).map((x) => `${fmtFecha(x.fecha)}: ${x.cantidad}`).join(" | "),
      pendiente(l),
      l.nota || "",
    ]),
  );
  const csv = filas.map((f) => f.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";")).join("\r\n");
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `produccion_${nombre.replace(/[^\w\-]+/g, "_")}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

const autoStockActivo = () => !!$("input-prod-auto-stock")?.checked;

function sumarAProduccion(n) {
  // Con «Pasar a stock automáticamente»: lo nuevo va directo al stock
  if (n > 0 && autoStockActivo()) {
    const st = $("input-prod-stock");
    st.value = (parseInt(st.value, 10) || 0) + n;
    st.dispatchEvent(new Event("input", { bubbles: true }));
    compartido.registrarIngreso?.({ cantidad: n, nota: "De producción" });
    marcarProduccionAStock(n);
    return true;
  }
  const inp = $("input-prod-produccion");
  inp.value = Math.max(0, (parseInt(inp.value, 10) || 0) + n);
  inp.dispatchEvent(new Event("input", { bubbles: true }));
  return false;
}

// Con el automático activo no hace falta el bloque manual «Ya salieron de producción»
function aplicarVistaAutoStock() {
  $("pm-manual-stock")?.classList.toggle("hidden", autoStockActivo());
}

// La preferencia se recuerda en este equipo (el formulario se limpia al abrir cada producto)
const AUTO_KEY = "producto_auto_stock";
const leerPref = () => {
  try { return localStorage.getItem(AUTO_KEY) === "1"; } catch { return false; }
};
$("input-prod-auto-stock")?.addEventListener("change", (e) => {
  try { localStorage.setItem(AUTO_KEY, e.target.checked ? "1" : "0"); } catch {}
  aplicarVistaAutoStock();
});
$("form-producto")?.addEventListener("reset", () => {
  setTimeout(() => {
    if ($("input-prod-auto-stock")) $("input-prod-auto-stock").checked = leerPref();
    aplicarVistaAutoStock();
  }, 0);
});
if ($("input-prod-auto-stock")) $("input-prod-auto-stock").checked = leerPref();
aplicarVistaAutoStock();

function limpiarCampos() {
  $("input-prh-cantidad").value = "";
  $("input-prh-fecha").value = hoyLima();
  $("input-prh-nota").value = "";
}

function salirDeEdicion() {
  editandoId = null;
  $("btn-prh-agregar").textContent = "+ Sumar a producción y registrar";
  $("btn-prh-cancelar").classList.add("hidden");
}

function entrarEnEdicion(l) {
  editandoId = l.id;
  $("input-prh-cantidad").value = l.cantidad;
  $("input-prh-fecha").value = l.fecha;
  $("input-prh-nota").value = l.nota || "";
  $("btn-prh-agregar").textContent = "Guardar cambio";
  $("btn-prh-cancelar").classList.remove("hidden");
  pintar();
  $("input-prh-cantidad").scrollIntoView({ block: "center" });
  $("input-prh-cantidad").focus();
}

$("btn-prh-agregar").addEventListener("click", () => {
  const cantidad = parseInt($("input-prh-cantidad").value, 10) || 0;
  const fecha = $("input-prh-fecha").value || hoyLima();
  const nota = String($("input-prh-nota").value || "").trim().slice(0, 40);
  if (cantidad <= 0) return toast("Escribe cuántas unidades pusiste a producir.", "error");
  if (fecha > hoyLima()) return toast("La fecha no puede ser futura.", "error");

  if (editandoId) {
    const l = lotes.find((x) => x.id === editandoId);
    if (!l) {
      salirDeEdicion();
      return toast("Ese registro ya no existe.", "error");
    }
    const m = movido(l);
    if (cantidad < m) return toast(`Ya pasaron ${m} a stock: la cantidad no puede ser menor.`, "error");
    const diferencia = cantidad - l.cantidad;
    Object.assign(l, { cantidad, fecha, nota, editado: Date.now() });
    cambiados = true;
    if (diferencia) sumarAProduccion(diferencia);
    salirDeEdicion();
    limpiarCampos();
    pintar();
    return toast(
      diferencia
        ? `Producción corregida (${diferencia > 0 ? "+" : ""}${diferencia} en producción). Pulsa «Guardar cambios».`
        : "Producción corregida. Pulsa «Guardar cambios» para confirmar.",
    );
  }

  registrarProduccion({ cantidad, fecha, nota });
  const aStock = sumarAProduccion(cantidad);
  limpiarCampos();
  toast(
    aStock
      ? `${cantidad} pasaron directo a stock. Pulsa «Guardar cambios» para confirmar.`
      : `${cantidad} en producción desde el ${fmtFecha(fecha)}. Pulsa «Guardar cambios» para confirmar.`,
  );
});

$("btn-prh-cancelar").addEventListener("click", () => {
  salirDeEdicion();
  limpiarCampos();
  pintar();
});

$("produccion-historial").addEventListener("click", (e) => {
  if (e.target.closest("[data-prh-csv]")) return descargarCSV();
  if (e.target.closest("[data-prh-mas]")) {
    verTodos = !verTodos;
    return pintar();
  }
  const ed = e.target.closest("[data-prh-edit]");
  if (ed) {
    const l = lotes.find((x) => x.id === ed.dataset.prhEdit);
    if (l) entrarEnEdicion(l);
    return;
  }
  const del = e.target.closest("[data-prh-del]");
  if (!del) return;
  const l = lotes.find((x) => x.id === del.dataset.prhDel);
  if (!l) return;
  const pend = pendiente(l);
  const aviso = pend
    ? `También se restarán ${pend} de «En producción».`
    : "Lo que ya pasó a stock se queda en el stock.";
  if (!confirm(`¿Quitar la producción de ${l.cantidad} del ${fmtFecha(l.fecha)}? ${aviso}`)) return;
  lotes = lotes.filter((x) => x !== l);
  cambiados = true;
  if (pend) sumarAProduccion(-pend);
  if (editandoId === l.id) {
    salirDeEdicion();
    limpiarCampos();
  }
  pintar();
  toast("Registro quitado. Pulsa «Guardar cambios» para confirmar.");
});

compartido.registrarProduccion = registrarProduccion;
compartido.marcarProduccionAStock = marcarProduccionAStock;
compartido.sumarProduccionOAStock = sumarAProduccion;

export { cargarProduccionesEnModal, produccionesParaGuardar, registrarProduccion, marcarProduccionAStock };
