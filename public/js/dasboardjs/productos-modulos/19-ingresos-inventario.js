// Ingresos de inventario: fecha en que entra cada cantidad (productos perecibles).
// Se guardan DENTRO del mismo documento del producto (campo `ingresos`), así que
// verlos no cuesta ninguna lectura extra en Firebase: llegan con el producto.
import { compartido } from "./00-variables-compartidas.js";
import { toast } from "./04-super-avanzado-costo-por-variante.js";

const INGRESOS_MAX = 150; // se guardan los últimos 150 ingresos por producto
const VISIBLES = 8; // filas que se ven antes de «Ver todos»
const VENCE_PRONTO_DIAS = 2;

let ingresos = []; // lista del producto abierto en el modal
let ingresosInicial = []; // cómo estaba la lista al abrir (para el libro de movimientos)
let cambiados = false; // solo se escribe en Firebase si hubo cambios
let verTodos = false;
let editandoId = null; // id del ingreso que se está editando

const $ = (id) => document.getElementById(id);

/* ---------- fechas (hora de Lima) ---------- */
function hoyLima() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Lima" });
}
function fmtFecha(iso) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}
function fmtCorta(iso) {
  if (!iso) return "";
  const [, m, d] = iso.split("-");
  const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  return `${Number(d)} ${MESES[Number(m) - 1] || ""}`;
}
function diasHasta(iso) {
  const a = Date.parse(hoyLima() + "T00:00:00Z");
  const b = Date.parse(iso + "T00:00:00Z");
  return Math.round((b - a) / 86400000);
}
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function ordenar(lista) {
  return [...lista].sort(
    (a, b) => (b.fecha || "").localeCompare(a.fecha || "") || (b.creado || 0) - (a.creado || 0),
  );
}

/* ---------- API para los otros módulos ---------- */
function cargarIngresosEnModal(lista) {
  ingresos = Array.isArray(lista) ? lista.filter((i) => i && i.fecha && i.cantidad > 0).map((i) => ({ ...i })) : [];
  ingresosInicial = ingresos.map((i) => ({ ...i }));
  cambiados = false;
  verTodos = false;
  salirDeEdicion();
  $("input-ing-cantidad").value = "";
  $("input-ing-fecha").value = hoyLima();
  $("input-ing-vence").value = "";
  $("input-ing-nota").value = "";
  pintarHistorial();
}

/** Devuelve el array a guardar, o `undefined` si no hubo cambios (así no se toca el campo). */
function ingresosParaGuardar() {
  if (!cambiados) return undefined;
  return ordenar(ingresos)
    .slice(0, INGRESOS_MAX)
    .map(({ nuevo, ...i }) => i);
}

/** Qué cambió desde que se abrió el producto: ingresos nuevos, quitados y corregidos (para el libro de movimientos). */
function ingresosCambios() {
  const ini = new Map(ingresosInicial.map((i) => [i.id, i]));
  const fin = new Map(ingresos.map((i) => [i.id, i]));
  return {
    nuevos: ingresos.filter((i) => !ini.has(i.id)),
    quitados: ingresosInicial.filter((i) => !fin.has(i.id)),
    editados: ingresos
      .filter((i) => ini.has(i.id) && i.editado !== ini.get(i.id).editado)
      .map((i) => ({ antes: ini.get(i.id), despues: i })),
  };
}

/** Registra un ingreso (lo usa también «Pasar a stock» de Producción). No toca el stock. */
function registrarIngreso({ cantidad, fecha, vence = null, nota = "" }) {
  ingresos.push({
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    fecha: fecha || hoyLima(),
    cantidad,
    vence: vence || null,
    nota: String(nota || "").trim().slice(0, 40),
    creado: Date.now(),
    nuevo: true,
  });
  cambiados = true;
  pintarHistorial();
}

/** Para la tarjeta: el ingreso más reciente de un producto. */
function ultimoIngreso(data) {
  const l = Array.isArray(data?.ingresos) ? data.ingresos : [];
  return l.length ? ordenar(l)[0] : null;
}

/* ---------- UI del modal ---------- */
function htmlVence(iso) {
  if (!iso) return "";
  const d = diasHasta(iso);
  const cls = d < 0 ? "ing-vencido" : d <= VENCE_PRONTO_DIAS ? "ing-vence-pronto" : "";
  const txt = d < 0 ? `venció ${fmtCorta(iso)}` : d === 0 ? "vence hoy" : `vence ${fmtCorta(iso)}`;
  return `<span class="${cls}">${txt}</span>`;
}

function pintarHistorial() {
  const box = $("ingresos-historial");
  if (!box) return;
  if (!ingresos.length) {
    box.classList.add("hidden");
    box.innerHTML = "";
    return;
  }
  const lista = ordenar(ingresos);
  const filas = verTodos ? lista : lista.slice(0, VISIBLES);
  box.classList.remove("hidden");
  box.innerHTML = `
    <div class="ing-hist-head">
      <span>Historial de ingresos (${lista.length})</span>
      <button type="button" data-ing-csv>Descargar</button>
    </div>
    ${filas
      .map((i) => {
        const extra = [htmlVence(i.vence), esc(i.nota)].filter(Boolean).join(" · ");
        return `<div class="ing-row${i.id === editandoId ? " ing-editando" : ""}">
          <span class="ing-fecha">${fmtFecha(i.fecha)}</span>
          <span class="ing-cant">+${i.cantidad}</span>
          <span class="ing-info">${extra}${i.nuevo ? '<span class="ing-nuevo">sin guardar</span>' : ""}</span>
          <button type="button" class="ing-del ing-edit" data-ing-edit="${esc(i.id)}" title="Editar ingreso">✎</button>
          <button type="button" class="ing-del" data-ing-del="${esc(i.id)}" title="Quitar ingreso">×</button>
        </div>`;
      })
      .join("")}
    ${lista.length > VISIBLES ? `<button type="button" class="ing-mas" data-ing-mas>${verTodos ? "Ver menos" : `Ver todos (${lista.length})`}</button>` : ""}
  `;
}

function descargarCSV() {
  const nombre = ($("input-prod-nombre").value || "producto").trim();
  const filas = [["Fecha de ingreso", "Cantidad", "Vence", "Nota"]];
  ordenar(ingresos).forEach((i) => filas.push([fmtFecha(i.fecha), i.cantidad, fmtFecha(i.vence), i.nota || ""]));
  const csv = filas.map((f) => f.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";")).join("\r\n");
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `ingresos_${nombre.replace(/[^\w\-]+/g, "_")}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function sumarAlStock(n) {
  const stockIn = $("input-prod-stock");
  const actual = parseInt(stockIn.value, 10) || 0;
  stockIn.value = Math.max(0, actual + n);
  stockIn.dispatchEvent(new Event("input", { bubbles: true }));
}

function salirDeEdicion() {
  editandoId = null;
  $("btn-ing-agregar").textContent = "+ Sumar al stock y registrar";
  $("btn-ing-cancelar")?.classList.add("hidden");
}

function entrarEnEdicion(i) {
  editandoId = i.id;
  $("input-ing-cantidad").value = i.cantidad;
  $("input-ing-fecha").value = i.fecha;
  $("input-ing-vence").value = i.vence || "";
  $("input-ing-nota").value = i.nota || "";
  $("btn-ing-agregar").textContent = "Guardar cambio del ingreso";
  $("btn-ing-cancelar")?.classList.remove("hidden");
  pintarHistorial();
  $("input-ing-cantidad").scrollIntoView({ block: "center" });
  $("input-ing-cantidad").focus();
}

function limpiarCampos() {
  $("input-ing-cantidad").value = "";
  $("input-ing-fecha").value = hoyLima();
  $("input-ing-vence").value = "";
  $("input-ing-nota").value = "";
}

$("btn-ing-agregar").addEventListener("click", () => {
  const cantidad = parseInt($("input-ing-cantidad").value, 10) || 0;
  const fecha = $("input-ing-fecha").value || hoyLima();
  const vence = $("input-ing-vence").value || null;
  const nota = String($("input-ing-nota").value || "").trim().slice(0, 40);
  if (cantidad <= 0) return toast("Escribe cuántas unidades entraron.", "error");
  if (fecha > hoyLima()) return toast("La fecha de ingreso no puede ser futura.", "error");
  if (vence && vence < fecha) return toast("La fecha de vencimiento es antes del ingreso.", "error");

  if (editandoId) {
    const i = ingresos.find((x) => x.id === editandoId);
    if (!i) {
      salirDeEdicion();
      return toast("Ese ingreso ya no existe.", "error");
    }
    const diferencia = cantidad - i.cantidad;
    Object.assign(i, { cantidad, fecha, vence, nota, editado: Date.now() });
    cambiados = true;
    if (diferencia) sumarAlStock(diferencia);
    salirDeEdicion();
    limpiarCampos();
    pintarHistorial();
    return toast(
      diferencia
        ? `Ingreso corregido (${diferencia > 0 ? "+" : ""}${diferencia} al stock). Pulsa «Guardar cambios».`
        : "Ingreso corregido. Pulsa «Guardar cambios» para confirmar.",
    );
  }

  registrarIngreso({ cantidad, fecha, vence, nota });
  sumarAlStock(cantidad);
  limpiarCampos();
  toast(`+${cantidad} registrados el ${fmtFecha(fecha)}. Pulsa «Guardar cambios» para confirmar.`);
});

$("btn-ing-cancelar")?.addEventListener("click", () => {
  salirDeEdicion();
  limpiarCampos();
  pintarHistorial();
});

$("ingresos-historial").addEventListener("click", (e) => {
  if (e.target.closest("[data-ing-csv]")) return descargarCSV();
  if (e.target.closest("[data-ing-mas]")) {
    verTodos = !verTodos;
    return pintarHistorial();
  }
  const ed = e.target.closest("[data-ing-edit]");
  if (ed) {
    const i = ingresos.find((x) => x.id === ed.dataset.ingEdit);
    if (i) entrarEnEdicion(i);
    return;
  }
  const del = e.target.closest("[data-ing-del]");
  if (!del) return;
  const i = ingresos.find((x) => x.id === del.dataset.ingDel);
  if (!i) return;
  if (!confirm(`¿Quitar el ingreso de ${i.cantidad} del ${fmtFecha(i.fecha)}? También se restará del stock.`)) return;
  ingresos = ingresos.filter((x) => x !== i);
  if (editandoId === i.id) {
    salirDeEdicion();
    limpiarCampos();
  }
  cambiados = true;
  sumarAlStock(-i.cantidad);
  pintarHistorial();
  toast("Ingreso quitado. Pulsa «Guardar cambios» para confirmar.");
});

compartido.registrarIngreso = registrarIngreso;

export { cargarIngresosEnModal, ingresosCambios, ingresosParaGuardar, registrarIngreso, ultimoIngreso, fmtCorta, hoyLima };
