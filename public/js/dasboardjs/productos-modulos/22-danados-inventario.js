// Productos dañados / mermas: cada registro DESCUENTA stock y queda en un historial con fecha y motivo.
// Se guarda DENTRO del mismo documento del producto (campo `danados`): verlo no cuesta
// ninguna lectura extra en Firebase. Cada registro: { id, fecha, cantidad, motivo, creado }
import { compartido } from "./00-variables-compartidas.js";
import { toast } from "./04-super-avanzado-costo-por-variante.js";
import { hoyLima } from "./19-ingresos-inventario.js";

const DANADOS_MAX = 150;
const VISIBLES = 8;

let registros = [];
let registrosInicial = []; // cómo estaba al abrir (para el libro de movimientos)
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
  if (!iso) return "";
  const [, m, d] = iso.split("-");
  const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  return `${Number(d)} ${MESES[Number(m) - 1] || ""}`;
}
function ordenar(lista) {
  return [...lista].sort(
    (a, b) => (b.fecha || "").localeCompare(a.fecha || "") || (b.creado || 0) - (a.creado || 0),
  );
}
const totalDanados = (lista) => (lista || []).reduce((s, r) => s + (Number(r.cantidad) || 0), 0);

/* ---------- API para otros módulos ---------- */
function cargarDanadosEnModal(lista) {
  registros = Array.isArray(lista)
    ? lista.filter((r) => r && r.fecha && r.cantidad > 0).map((r) => ({ ...r }))
    : [];
  registrosInicial = registros.map((r) => ({ ...r }));
  cambiados = false;
  verTodos = false;
  salirDeEdicion();
  limpiarCampos();
  pintar();
}

/** Array a guardar, o `undefined` si no hubo cambios (así no se toca el campo). */
function danadosParaGuardar() {
  if (!cambiados) return undefined;
  return ordenar(registros)
    .slice(0, DANADOS_MAX)
    .map(({ nuevo, ...r }) => r);
}

/** Qué cambió desde que se abrió el producto (para el libro de movimientos). */
function danadosCambios() {
  const ini = new Map(registrosInicial.map((r) => [r.id, r]));
  const fin = new Map(registros.map((r) => [r.id, r]));
  return {
    nuevos: registros.filter((r) => !ini.has(r.id)),
    quitados: registrosInicial.filter((r) => !fin.has(r.id)),
    editados: registros
      .filter((r) => ini.has(r.id) && r.editado !== ini.get(r.id).editado)
      .map((r) => ({ antes: ini.get(r.id), despues: r })),
  };
}

/** Para la tarjeta: último registro y total de dañados de un producto. */
function resumenDanados(data) {
  const l = Array.isArray(data?.danados) ? data.danados : [];
  return l.length ? { ultimo: ordenar(l)[0], total: totalDanados(l) } : null;
}

/* ---------- UI ---------- */
function pintar() {
  const box = $("danados-historial");
  if (!box) return;
  if (!registros.length) {
    box.classList.add("hidden");
    box.innerHTML = "";
    return;
  }
  const lista = ordenar(registros);
  const filas = verTodos ? lista : lista.slice(0, VISIBLES);
  box.classList.remove("hidden");
  box.innerHTML = `
    <div class="ing-hist-head">
      <span>Historial de dañados (${lista.length}) · total ${totalDanados(lista)}</span>
      <button type="button" data-dan-csv>Descargar</button>
    </div>
    ${filas
      .map(
        (r) => `<div class="ing-row${r.id === editandoId ? " ing-editando" : ""}">
          <span class="ing-fecha">${fmtFecha(r.fecha)}</span>
          <span class="ing-cant" style="color:#fca5a5">−${r.cantidad}</span>
          <span class="ing-info">${esc(r.motivo)}${r.nuevo ? '<span class="ing-nuevo">sin guardar</span>' : ""}</span>
          <button type="button" class="ing-del ing-edit" data-dan-edit="${esc(r.id)}" title="Editar">✎</button>
          <button type="button" class="ing-del" data-dan-del="${esc(r.id)}" title="Quitar">×</button>
        </div>`,
      )
      .join("")}
    ${lista.length > VISIBLES ? `<button type="button" class="ing-mas" data-dan-mas>${verTodos ? "Ver menos" : `Ver todos (${lista.length})`}</button>` : ""}
  `;
}

function descargarCSV() {
  const nombre = ($("input-prod-nombre").value || "producto").trim();
  const filas = [["Fecha", "Cantidad dañada", "Motivo"]];
  ordenar(registros).forEach((r) => filas.push([fmtFecha(r.fecha), r.cantidad, r.motivo || ""]));
  const csv = filas.map((f) => f.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";")).join("\r\n");
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `danados_${nombre.replace(/[^\w\-]+/g, "_")}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function stockActual() {
  return parseInt($("input-prod-stock").value, 10) || 0;
}
function moverStock(n) {
  const inp = $("input-prod-stock");
  inp.value = Math.max(0, stockActual() + n);
  inp.dispatchEvent(new Event("input", { bubbles: true }));
}

function limpiarCampos() {
  $("input-dan-cantidad").value = "";
  $("input-dan-fecha").value = hoyLima();
  $("input-dan-motivo").value = "";
}
function salirDeEdicion() {
  editandoId = null;
  $("btn-dan-agregar").textContent = "− Descontar del stock y registrar";
  $("btn-dan-cancelar").classList.add("hidden");
}
function entrarEnEdicion(r) {
  editandoId = r.id;
  $("input-dan-cantidad").value = r.cantidad;
  $("input-dan-fecha").value = r.fecha;
  $("input-dan-motivo").value = r.motivo || "";
  $("btn-dan-agregar").textContent = "Guardar cambio";
  $("btn-dan-cancelar").classList.remove("hidden");
  pintar();
  $("input-dan-cantidad").scrollIntoView({ block: "center" });
  $("input-dan-cantidad").focus();
}

$("btn-dan-agregar").addEventListener("click", () => {
  const cantidad = parseInt($("input-dan-cantidad").value, 10) || 0;
  const fecha = $("input-dan-fecha").value || hoyLima();
  const motivo = String($("input-dan-motivo").value || "").trim().slice(0, 60);
  if (cantidad <= 0) return toast("Escribe cuántas unidades se dañaron.", "error");
  if (fecha > hoyLima()) return toast("La fecha no puede ser futura.", "error");

  if (editandoId) {
    const r = registros.find((x) => x.id === editandoId);
    if (!r) {
      salirDeEdicion();
      return toast("Ese registro ya no existe.", "error");
    }
    const diferencia = cantidad - r.cantidad; // más dañados = menos stock
    if (diferencia > stockActual()) return toast(`Solo quedan ${stockActual()} en stock.`, "error");
    Object.assign(r, { cantidad, fecha, motivo, editado: Date.now() });
    cambiados = true;
    if (diferencia) moverStock(-diferencia);
    salirDeEdicion();
    limpiarCampos();
    pintar();
    return toast("Registro corregido. Pulsa «Guardar cambios» para confirmar.");
  }

  if (cantidad > stockActual())
    return toast(`Solo hay ${stockActual()} en stock, no puedes descontar ${cantidad}.`, "error");
  registros.push({
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    fecha,
    cantidad,
    motivo,
    creado: Date.now(),
    nuevo: true,
  });
  cambiados = true;
  moverStock(-cantidad);
  limpiarCampos();
  pintar();
  toast(`−${cantidad} dañados el ${fmtFecha(fecha)}. Pulsa «Guardar cambios» para confirmar.`);
});

$("btn-dan-cancelar").addEventListener("click", () => {
  salirDeEdicion();
  limpiarCampos();
  pintar();
});

$("danados-historial").addEventListener("click", (e) => {
  if (e.target.closest("[data-dan-csv]")) return descargarCSV();
  if (e.target.closest("[data-dan-mas]")) {
    verTodos = !verTodos;
    return pintar();
  }
  const ed = e.target.closest("[data-dan-edit]");
  if (ed) {
    const r = registros.find((x) => x.id === ed.dataset.danEdit);
    if (r) entrarEnEdicion(r);
    return;
  }
  const del = e.target.closest("[data-dan-del]");
  if (!del) return;
  const r = registros.find((x) => x.id === del.dataset.danDel);
  if (!r) return;
  if (!confirm(`¿Quitar el registro de ${r.cantidad} dañados del ${fmtFecha(r.fecha)}? Se devolverán al stock.`)) return;
  registros = registros.filter((x) => x !== r);
  if (editandoId === r.id) {
    salirDeEdicion();
    limpiarCampos();
  }
  cambiados = true;
  moverStock(r.cantidad);
  pintar();
  toast("Registro quitado. Pulsa «Guardar cambios» para confirmar.");
});

export { cargarDanadosEnModal, danadosCambios, danadosParaGuardar, resumenDanados, fmtCorta };
