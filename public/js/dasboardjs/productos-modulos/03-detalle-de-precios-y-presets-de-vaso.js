// Detalle de precios y presets de vaso  (líneas 613-857 del original)
import { compartido } from "./00-variables-compartidas.js";
import "./02-super-avanzado-receta-con-insumos.js"; // fija el orden de carga
import { CLS_REC_INPUT, UL_REC, U_REC, baseInsumo, calcReceta, catDe, entradaVigenteInsumo, escR, iniciarInsumos, insumosMap, nuevoItemReceta, numR, opcionesCategorias, opcionesInsumos, primerInsumoDeCategoria, unidadesDeBase } from "./02-super-avanzado-receta-con-insumos.js";
import { calcVariantesUI, toast } from "./04-super-avanzado-costo-por-variante.js";
import { ico } from "./00-iconos.js";
/* ---------- Detalle de precios y presets de vaso ---------- */
const OZ_ML = 29.5735;

const VASOS_OZ = [4, 6, 8, 10, 12, 14, 16, 20, 24];

const fmtCosto = (n) =>
  n >= 0.1 ? n.toFixed(2) : n >= 0.01 ? n.toFixed(3) : n.toFixed(4);

function textoPrecios(ing) {
  const e = entradaVigenteInsumo(ing);
  if (!e) return "";
  const c = e.costo_base || 0;
  return unidadesDeBase(baseInsumo(ing))
    .map((u) => `S/ ${fmtCosto(c * U_REC[u].f)} x ${UL_REC[u]}`)
    .join(" · ");
}

function textoEquiv(it) {
  const ing = insumosMap.get(it.id);
  const q = numR(it.qty);
  if (!ing || !q) return "";
  const enBase = q * (U_REC[it.unit]?.f || 1);
  const otras = unidadesDeBase(baseInsumo(ing))
    .filter((u) => u !== it.unit)
    .map((u) => `${+(enBase / U_REC[u].f).toFixed(2)} ${UL_REC[u]}`);
  return `${+q.toFixed(2)} ${UL_REC[it.unit]} = ${otras.join(" · ")}`;
}

function htmlDetalleItem(it) {
  const ing = insumosMap.get(it.id);
  if (!ing) return "";
  const eq = textoEquiv(it);
  return (
    `<span class="text-purple-400/60">${textoPrecios(ing)}</span>` +
    (eq ? `<br><span class="text-violet-300">${eq}</span>` : "")
  );
}

// attr = "data-rk" (receta base) o "data-vk" (variantes)
function htmlPresetsVaso(it, attr) {
  const ing = insumosMap.get(it.id);
  if (!ing || baseInsumo(ing) !== "ml") return "";
  return `<div class="flex flex-wrap items-center gap-1">
    <span class="text-[10px] font-mono text-purple-400/50">Vaso:</span>
    ${VASOS_OZ.map((oz) => {
      const on = it.unit === "oz" && numR(it.qty) === oz;
      return `<button type="button" ${attr}="preset" data-oz="${oz}"
        class="px-1.5 py-0.5 rounded-md text-[10px] font-mono border transition-colors ${
          on
            ? "bg-violet-800 border-violet-500 text-white"
            : "bg-[#05040a] border-purple-900/30 text-purple-300 hover:border-violet-600"
        }">${oz} oz</button>`;
    }).join("")}
  </div>`;
}

function leerReceta() {
  return {
    items: compartido.recetaItems,
    rinde: document.getElementById("input-rec-rinde").value,
    margen: document.getElementById("input-rec-margen").value,
    modo: document.getElementById("input-rec-modo").value,
    redondear: document.getElementById("input-rec-redondear").checked,
  };
}

function recetaParaGuardar() {
  const items = compartido.recetaItems
    .filter((it) => insumosMap.has(it.id) && numR(it.qty) > 0)
    .map((it) => ({ id: it.id, qty: numR(it.qty), unit: it.unit }));
  if (!items.length) {
    const hayEnVariantes = compartido.condicionesSeleccionadas.some((c) =>
      c.opciones.some((o) => o.receta?.items?.length),
    );
    if (!hayEnVariantes) return null;
    const r0 = leerReceta();
    return {
      items: [],
      rinde: Math.max(0.0001, numR(r0.rinde) || 1),
      margen: numR(r0.margen),
      modo: r0.modo,
      redondear: !!r0.redondear,
    };
  }
  const r = leerReceta();
  return {
    items,
    rinde: Math.max(0.0001, numR(r.rinde) || 1),
    margen: numR(r.margen),
    modo: r.modo,
    redondear: !!r.redondear,
  };
}

function calcRecetaUI() {
  const rinde = document.getElementById("input-rec-rinde");
  if (!rinde) return;
  const r = leerReceta();
  const c = calcReceta(r);

  const main = document.getElementById("input-prod-precio");
  const mirror = document.getElementById("input-rec-precio");
  if (document.activeElement !== mirror) mirror.value = main.value;

  const precio = parseFloat(main.value) || 0;
  calcVariantesUI(c, precio);
  const tile = (t, v) =>
    `<div class="rounded-xl bg-[#05040a] border border-purple-900/20 p-2.5 text-center"><p class="text-[9px] font-mono uppercase text-purple-400/50">${t}</p><p class="font-mono text-sm font-bold text-white">${v}</p></div>`;
  document.getElementById("rec-tiles").innerHTML =
    tile("Costo c/u", `S/ ${c.cost.toFixed(2)}`) +
    tile("Precio sugerido", c.price ? `S/ ${c.price.toFixed(2)}` : "—") +
    tile(
      "Ganas sugerido",
      c.price ? `S/ ${(c.price - c.cost).toFixed(2)}` : "—",
    );

  const box = document.getElementById("rec-margen-actual");
  if (!c.cost || !precio) {
    box.innerHTML = "";
    return;
  }
  const g = precio - c.cost;
  const pct = (g / precio) * 100;
  box.innerHTML = `<span class="${g >= 0 ? "text-emerald-400" : "text-rose-400"}">Con tu precio S/ ${precio.toFixed(2)} ganas S/ ${g.toFixed(2)} por unidad (${pct.toFixed(0)}% de margen)</span>`;
}

function renderRecetaItems() {
  const box = document.getElementById("rec-items");
  if (!box) return;
  box.innerHTML = compartido.recetaItems
    .map((it, i) => {
      const ing = insumosMap.get(it.id);
      const units = unidadesDeBase(ing ? baseInsumo(ing) : "unid")
        .map(
          (u) =>
            `<option value="${u}" ${u === it.unit ? "selected" : ""}>${UL_REC[u]}</option>`,
        )
        .join("");
      return `<div data-ridx="${i}" class="flex flex-col gap-1.5 rounded-xl bg-[#0d0a17] border border-purple-900/30 p-2.5">
        <select data-rk="cat" class="w-full ${CLS_REC_INPUT}">${opcionesCategorias(catDe(ing))}</select>
        <select data-rk="id" class="w-full ${CLS_REC_INPUT}">${opcionesInsumos(it.id)}</select>
        ${htmlPresetsVaso(it, "data-rk")}
        <div class="flex items-center gap-2">
          <input data-rk="qty" type="number" min="0" step="any" inputmode="decimal" placeholder="Cantidad" value="${escR(it.qty)}" class="w-24 ${CLS_REC_INPUT} font-mono">
          <select data-rk="unit" class="${CLS_REC_INPUT}">${units}</select>
          <b data-rcost class="ml-auto font-mono text-xs text-violet-300">S/ 0.00</b>
          <button type="button" data-rk="del" class="w-6 h-6 shrink-0 flex items-center justify-center rounded-lg text-purple-400/40 hover:text-rose-400 text-xs">✕</button>
        </div>
        <div data-rdet class="font-mono text-[10px] leading-relaxed">${htmlDetalleItem(it)}</div>
      </div>`;
    })
    .join("");
}

function cargarRecetaEnModal(r) {
  compartido.recetaOriginal = r || null;
  compartido.recetaItems = (r?.items || []).map((i) => ({
    id: i.id,
    qty: i.qty,
    unit: i.unit,
  }));
  document.getElementById("input-rec-rinde").value = r?.rinde ?? 1;
  document.getElementById("input-rec-margen").value = r?.margen ?? 50;
  document.getElementById("input-rec-modo").value = r?.modo || "markup";
  document.getElementById("input-rec-redondear").checked = r
    ? r.redondear !== false
    : true;
  renderRecetaItems();
  calcRecetaUI();
}

document.getElementById("btn-rec-add").addEventListener("click", () => {
  const it = nuevoItemReceta();
  if (!it) return toast("Primero registra insumos.", "error");
  compartido.recetaItems.push(it);
  renderRecetaItems();
  calcRecetaUI();
});

document.getElementById("rec-items").addEventListener("input", (e) => {
  const row = e.target.closest("[data-ridx]");
  if (!row) return;
  const it = compartido.recetaItems[+row.dataset.ridx];
  const k = e.target.dataset.rk;
  if (k === "qty") it.qty = e.target.value;
  if (k === "unit") it.unit = e.target.value;
  if (k === "cat") {
    const p = primerInsumoDeCategoria(e.target.value);
    if (p) {
      it.id = p.id;
      it.unit = baseInsumo(p);
    }
    renderRecetaItems();
  }
  if (k === "id") {
    it.id = e.target.value;
    const ing = insumosMap.get(it.id);
    const b = ing ? baseInsumo(ing) : "unid";
    if (U_REC[it.unit]?.b !== b) it.unit = b;
    renderRecetaItems();
  }
  calcRecetaUI();
});

document.getElementById("rec-items").addEventListener("click", (e) => {
  const row = e.target.closest("[data-ridx]");
  if (!row) return;
  const idx = +row.dataset.ridx;
  const it = compartido.recetaItems[idx];

  const p = e.target.closest('[data-rk="preset"]');
  if (p && it) {
    it.qty = p.dataset.oz;
    it.unit = "oz";
    renderRecetaItems();
    calcRecetaUI();
    return;
  }
  if (e.target.closest('[data-rk="del"]')) {
    compartido.recetaItems.splice(idx, 1);
    renderRecetaItems();
    calcRecetaUI();
  }
});

;[
  "input-rec-rinde",
  "input-rec-margen",
  "input-rec-modo",
  "input-rec-redondear",
].forEach((id) => {
  const el = document.getElementById(id);
  el.addEventListener("input", calcRecetaUI);
  el.addEventListener("change", calcRecetaUI);
});

document
  .getElementById("input-prod-precio")
  .addEventListener("input", calcRecetaUI);

document.getElementById("input-rec-precio").addEventListener("input", (e) => {
  document.getElementById("input-prod-precio").value = e.target.value;
  calcRecetaUI();
});

document.getElementById("btn-rec-usar-precio").addEventListener("click", () => {
  const c = calcReceta(leerReceta());
  if (!c.price) return toast("Agrega insumos con cantidad primero.", "error");
  document.getElementById("input-prod-precio").value = c.price.toFixed(2);
  calcRecetaUI();
  toast("Precio sugerido aplicado.");
});

window.requestIdleCallback
  ? requestIdleCallback(iniciarInsumos, { timeout: 2500 })
  : setTimeout(iniciarInsumos, 1200);

export { calcRecetaUI, cargarRecetaEnModal, htmlDetalleItem, htmlPresetsVaso, leerReceta, recetaParaGuardar };
