// Súper avanzado: receta con insumos  (líneas 402-610 del original)
import { onSnapshot } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { tiendaSubCol } from "../../rutas/rutas.js";
import { compartido } from "./00-variables-compartidas.js";
import "./01-rendimiento-css-anti-lag-y-anti-parpadeo.js"; // fija el orden de carga
import { localidad, tiendaId } from "./01-rendimiento-css-anti-lag-y-anti-parpadeo.js";
import { calcRecetaUI } from "./03-detalle-de-precios-y-presets-de-vaso.js";
import { calcCombos } from "./04-super-avanzado-costo-por-variante.js";
import { ico } from "./00-iconos.js";
/* ---------------- Súper avanzado: receta con insumos ---------------- */
const U_REC = {
  unid: { f: 1, b: "unid" },
  docena: { f: 12, b: "unid" },
  g: { f: 1, b: "g" },
  kg: { f: 1000, b: "g" },
  ozp: { f: 28.3495, b: "g" },
  lb: { f: 453.592, b: "g" },
  ml: { f: 1, b: "ml" },
  l: { f: 1000, b: "ml" },
  oz: { f: 29.5735, b: "ml" },
};

const UL_REC = {
  unid: "unidad",
  docena: "docena",
  g: "g",
  kg: "kg",
  ozp: "oz (peso)",
  lb: "lb",
  ml: "ml",
  l: "litro",
  oz: "oz líquida",
};

const insumosMap = new Map();

let insumosUnsub = null;

let insumosCargados = false;

compartido.recetaItems = [];

compartido.recetaOriginal = null;

const escR = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );

const numR = (v) => Math.max(0, parseFloat(v) || 0);

const unidadesDeBase = (b) =>
  Object.keys(U_REC).filter((u) => U_REC[u].b === b);

function entradaVigenteInsumo(i) {
  const keys = Object.keys(i.precios || {}).sort();
  if (!keys.length) return null;
  const hoy = new Date()
    .toLocaleDateString("en-CA", { timeZone: "America/Lima" })
    .slice(0, 7);
  const obj = "m_" + hoy.replace("-", "_");
  let pick = null;
  for (const k of keys) if (k <= obj) pick = k;
  if (!pick) pick = keys[0];
  return i.precios[pick];
}

const baseInsumo = (i) =>
  i.base || U_REC[entradaVigenteInsumo(i)?.unidad]?.b || "unid";

function costoLinea(it) {
  const ing = insumosMap.get(it.id);
  if (!ing) return 0;
  const e = entradaVigenteInsumo(ing);
  return (e?.costo_base || 0) * numR(it.qty) * (U_REC[it.unit]?.f || 1);
}

function calcReceta(r) {
  const total = (r.items || []).reduce((s, it) => s + costoLinea(it), 0);
  const cost = total / Math.max(0.0001, numR(r.rinde) || 1);
  const m = numR(r.margen) / 100;
  let price =
    r.modo === "margin" ? (m < 1 ? cost / (1 - m) : 0) : cost * (1 + m);
  if (r.redondear) price = Math.ceil(price * 10 - 1e-9) / 10;
  return { cost, price };
}

function htmlMargen(data, desc, open = false) {
  if (!insumosCargados)
    return `<span class="text-purple-400/50">Margen: …</span>`;
  const r = calcCombos({
    precio: data.precio,
    desc,
    receta: data.receta,
    condiciones: data.condiciones,
    multiples: data.variantesMultiples === true,
    obligatoria: data.variantesObligatoria !== false,
  });
  const col = (g) => (g >= 0 ? "text-emerald-400" : "text-rose-400");
  const filas = [...r.filas].sort((a, b) => a.g - b.g);
  const gs = filas.map((x) => x.g);
  const cs = filas.map((x) => x.costo);
  const ps = filas.map((x) => x.pct);
  const gMin = Math.min(...gs),
    gMax = Math.max(...gs);
  const cMin = Math.min(...cs),
    cMax = Math.max(...cs);
  const pMin = Math.min(...ps),
    pMax = Math.max(...ps);
  const rango = (a, b, d = 2) =>
    Math.abs(a - b) < 0.005 ? a.toFixed(d) : `${a.toFixed(d)}–${b.toFixed(d)}`;
  const hayDetalle = filas.length > 1 || r.extras.length > 0;

  let h = `<button type="button" ${hayDetalle ? "data-margen-toggle" : ""} class="w-full flex items-center justify-between gap-2 text-left">
    <span class="text-purple-400/60 truncate">Costo ${rango(cMin, cMax)}</span>
    <b class="${col(gMin)} whitespace-nowrap">+${rango(gMin, gMax)} · ${rango(pMin, pMax, 0)}%</b>
    ${hayDetalle ? `<span class="text-purple-400/60">${open ? "▴" : "▾"}</span>` : ""}
  </button>`;

  if (hayDetalle && open) {
    h += `<div data-margen-detalle class="mt-1.5 pt-1.5 border-t border-purple-900/30 max-h-36 overflow-y-auto thin-scroll flex flex-col gap-1">`;
    h += filas
      .map(
        (f) => `<div class="flex items-baseline justify-between gap-2">
          <span class="text-purple-100 truncate" title="${escR(f.label)}">${escR(f.label)}</span>
          <span class="whitespace-nowrap"><span class="text-purple-400/60">${f.costo.toFixed(2)} →</span> <b class="${col(f.g)}">+${f.g.toFixed(2)} (${f.pct.toFixed(0)}%)</b></span>
        </div>`,
      )
      .join("");
    if (r.extras.length) {
      h += `<div class="text-[9px] uppercase text-purple-400/50 mt-1">Extras</div>`;
      h += r.extras
        .map(
          (x) => `<div class="flex items-baseline justify-between gap-2">
            <span class="text-purple-100 truncate">${escR(x.label)}</span>
            <b class="${col(x.g)} whitespace-nowrap">+${x.g.toFixed(2)}</b>
          </div>`,
        )
        .join("");
    }
    h += `</div>`;
  }
  return h;
}

function refrescarMargenes() {
  document.querySelectorAll(".producto-card").forEach((card) => {
    const el = card.querySelector(".pc-margen");
    if (el && card._data)
      el.innerHTML = htmlMargen(card._data, card._desc || 0, !!card._open);
  });
}

document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-margen-toggle]");
  if (!b) return;
  const card = b.closest(".producto-card");
  if (!card || !card._data) return;
  card._open = !card._open;
  card.querySelector(".pc-margen").innerHTML = htmlMargen(
    card._data,
    card._desc || 0,
    card._open,
  );
});

function iniciarInsumos() {
  if (insumosUnsub || !tiendaId || !localidad) return;
  insumosUnsub = onSnapshot(
    tiendaSubCol(localidad, "tiendas", tiendaId, "insumos"),
    (snap) => {
      insumosMap.clear();
      snap.forEach((d) => insumosMap.set(d.id, { id: d.id, ...d.data() }));
      insumosCargados = true;
      refrescarMargenes();
      calcRecetaUI();
    },
    (err) => {
      console.error(err);
      insumosCargados = true;
      refrescarMargenes();
    },
  );
}

function nuevoItemReceta() {
  const ing = [...insumosMap.values()].sort((a, b) =>
    (a.nombre || "").localeCompare(b.nombre || ""),
  )[0];
  if (!ing) return null;
  return { id: ing.id, qty: "", unit: baseInsumo(ing) };
}

const catDe = (i) => (i?.categoria || "").trim();

function opcionesCategorias(sel) {
  const cats = [...new Set([...insumosMap.values()].map(catDe))].sort((a, b) =>
    a === "" ? -1 : b === "" ? 1 : a.localeCompare(b),
  );
  return cats
    .map(
      (c) =>
        `<option value="${escR(c)}" ${c === sel ? "selected" : ""}>${escR(c || "Sin categoría")}</option>`,
    )
    .join("");
}

function opcionesInsumos(sel) {
  const ing = insumosMap.get(sel);
  const cat = ing ? catDe(ing) : null;
  let html = [...insumosMap.values()]
    .filter((i) => cat === null || catDe(i) === cat)
    .sort((a, b) => (a.nombre || "").localeCompare(b.nombre || ""))
    .map(
      (i) =>
        `<option value="${escR(i.id)}" ${i.id === sel ? "selected" : ""}>${escR(i.nombre)}</option>`,
    )
    .join("");
  if (sel && !insumosMap.has(sel))
    html =
      `<option value="${escR(sel)}" selected>(insumo eliminado)</option>` +
      html;
  return html;
}

function primerInsumoDeCategoria(c) {
  return [...insumosMap.values()]
    .filter((i) => catDe(i) === c)
    .sort((a, b) => (a.nombre || "").localeCompare(b.nombre || ""))[0];
}

const CLS_REC_INPUT =
  "rounded-lg bg-[#05040a] border border-purple-900/30 px-2.5 py-1.5 text-xs text-purple-100 outline-none focus:border-violet-600";

export { CLS_REC_INPUT, UL_REC, U_REC, baseInsumo, calcReceta, catDe, costoLinea, entradaVigenteInsumo, escR, htmlMargen, iniciarInsumos, insumosMap, nuevoItemReceta, numR, opcionesCategorias, opcionesInsumos, primerInsumoDeCategoria, unidadesDeBase };
