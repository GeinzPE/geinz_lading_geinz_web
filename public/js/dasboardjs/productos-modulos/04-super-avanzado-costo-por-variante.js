// Súper avanzado: costo por variante  (líneas 859-1136 del original)
import { compartido } from "./00-variables-compartidas.js";
import "./03-detalle-de-precios-y-presets-de-vaso.js"; // fija el orden de carga
import { UL_REC, U_REC, baseInsumo, calcReceta, catDe, costoLinea, escR, insumosMap, nuevoItemReceta, opcionesCategorias, opcionesInsumos, primerInsumoDeCategoria, unidadesDeBase } from "./02-super-avanzado-receta-con-insumos.js";
import { calcRecetaUI, htmlDetalleItem, htmlPresetsVaso, leerReceta } from "./03-detalle-de-precios-y-presets-de-vaso.js";
import { ico } from "./00-iconos.js";
/* ---------------- Súper avanzado: costo por variante ---------------- */
const CLS_VAR_INPUT =
  "rounded-lg bg-[#05040a] border border-purple-900/30 px-2 py-1.5 text-xs text-purple-100 outline-none focus:border-violet-600";

const esMultiples = () =>
  document.getElementById("input-prod-variantes-multiples").checked;

function renderRecVariantes() {
  const box = document.getElementById("rec-variantes");
  if (!box) return;
  let html = "";
  compartido.condicionesSeleccionadas.forEach((cond, ci) => {
    if (!cond.nombre.trim()) return;
    const ops = cond.opciones
      .map((op, oi) => {
        if (!op.nombre.trim() || op.todas) return "";
        const r = op.receta || { items: [] };
        const items = (r.items || [])
          .map((it, ii) => {
            const ing = insumosMap.get(it.id);
            const units = unidadesDeBase(ing ? baseInsumo(ing) : "unid")
              .map(
                (u) =>
                  `<option value="${u}" ${u === it.unit ? "selected" : ""}>${UL_REC[u]}</option>`,
              )
              .join("");
            return `<div data-vi="${ii}" class="flex flex-col gap-1.5 mt-2">
              <select data-vk="cat" class="w-full ${CLS_VAR_INPUT}">${opcionesCategorias(catDe(insumosMap.get(it.id)))}</select>
              <select data-vk="id" class="w-full ${CLS_VAR_INPUT}">${opcionesInsumos(it.id)}</select>
              ${htmlPresetsVaso(it, "data-vk")}
              <div class="flex items-center gap-2">
                <input data-vk="qty" type="number" min="0" step="any" inputmode="decimal" placeholder="Cantidad" value="${escR(it.qty)}" class="w-24 ${CLS_VAR_INPUT} font-mono">
                <select data-vk="unit" class="${CLS_VAR_INPUT}">${units}</select>
                <b data-vcost class="ml-auto font-mono text-xs text-violet-300">S/ 0.00</b>
                <button type="button" data-vk="del" class="w-6 h-6 shrink-0 flex items-center justify-center rounded-lg text-purple-400/40 hover:text-rose-400 text-xs">✕</button>
              </div>
              <div data-vdet class="font-mono text-[10px] leading-relaxed">${htmlDetalleItem(it)}</div>
            </div>`;
          })
          .join("");
        return `<div data-vc="${ci}" data-vo="${oi}" class="rounded-xl bg-[#0d0a17] border border-purple-900/30 p-2.5">
          <div class="flex items-center justify-between gap-2">
            <p class="text-xs font-semibold text-white">${escR(op.nombre)}
              <span class="font-mono text-amber-300">${op.costoAdicional ? "+S/ " + Number(op.costoAdicional).toFixed(2) : ""}</span></p>
            <button type="button" data-vk="add" class="text-[11px] font-medium text-violet-300 hover:text-violet-200">+ insumo</button>
          </div>
          ${items}
          <div data-vres class="font-mono text-[10.5px] mt-2 text-purple-400/60"></div>
        </div>`;
      })
      .join("");
    if (ops)
      html += `<div><p class="text-[10px] font-mono uppercase tracking-wider text-purple-400/60 mb-1.5">${escR(cond.nombre)}</p><div class="flex flex-col gap-2">${ops}</div></div>`;
  });
  box.innerHTML = html;
}

const opcionesActivas = (cond) =>
  (cond.opciones || []).filter(
    (o) => o.activo !== false && (o.nombre || "").trim() && !o.todas,
  );

const tieneReceta = (d) =>
  !!(
    d.receta?.items?.length ||
    (d.condiciones || []).some((c) =>
      (c.opciones || []).some((o) => o.receta?.items?.length),
    )
  );

// Calcula TODAS las combinaciones posibles (una opción por cada condición)
function calcCombos({
  precio,
  desc = 0,
  receta,
  condiciones,
  multiples,
  obligatoria,
}) {
  const base = receta?.items?.length ? calcReceta(receta).cost : 0;
  const f = 1 - (Number(desc) || 0) / 100;
  const p = Number(precio) || 0;
  const costoOp = (o) =>
    (o.receta?.items || []).reduce((s, it) => s + costoLinea(it), 0);
  const fila = (label, adic, extra) => {
    const venta = (p + adic) * f;
    const costo = base + extra;
    const g = venta - costo;
    return { label, venta, costo, g, pct: venta > 0 ? (g / venta) * 100 : 0 };
  };
  const esMulti = (c) => (c.tipo ? c.tipo === "multiple" : multiples === true);
  const esObl = (c) =>
    c.obligatoria !== undefined
      ? c.obligatoria !== false
      : obligatoria !== false;

  const conds = (condiciones || []).filter(
    (c) => (c.nombre || "").trim() && opcionesActivas(c).length,
  );
  const extras = [];
  const unicas = [];
  conds.forEach((c) => {
    if (esMulti(c)) {
      opcionesActivas(c).forEach((o) => {
        const adic = (Number(o.costoAdicional) || 0) * f;
        const cuesta = costoOp(o);
        extras.push({ label: o.nombre, adic, cuesta, g: adic - cuesta });
      });
    } else unicas.push(c);
  });

  let combos = [{ label: [], adic: 0, extra: 0 }];
  unicas.forEach((c) => {
    const choices = opcionesActivas(c).map((o) => ({
      n: o.nombre,
      adic: Number(o.costoAdicional) || 0,
      extra: costoOp(o),
    }));
    if (!esObl(c)) choices.push({ n: null, adic: 0, extra: 0 });
    const next = [];
    combos.forEach((cb) =>
      choices.forEach((ch) => {
        if (next.length >= 200) return;
        next.push({
          label: ch.n ? [...cb.label, ch.n] : cb.label,
          adic: cb.adic + ch.adic,
          extra: cb.extra + ch.extra,
        });
      }),
    );
    combos = next;
  });
  return {
    filas: combos.map((cb) =>
      fila(
        cb.label.join(" + ") || (unicas.length ? "Normal" : "Producto base"),
        cb.adic,
        cb.extra,
      ),
    ),
    extras,
  };
}

function htmlCombos(res, precio) {
  if (!precio)
    return `<p class="text-[11px] text-purple-300/40 italic">Pon el precio de venta para ver cuánto ganas.</p>`;
  const col = (g) => (g >= 0 ? "text-emerald-400" : "text-rose-400");
  let h = res.filas
    .map(
      (f) => `<div class="py-1.5 border-b border-purple-900/20">
        <div class="flex justify-between gap-2 text-[11px] font-mono">
          <span class="text-purple-100">${escR(f.label)}</span>
          <span class="font-bold ${col(f.g)}">Ganas S/ ${f.g.toFixed(2)} (${f.pct.toFixed(0)}%)</span>
        </div>
        <div class="text-[10px] font-mono text-purple-400/50">Vendes a S/ ${f.venta.toFixed(2)} · te cuesta S/ ${f.costo.toFixed(2)}</div>
      </div>`,
    )
    .join("");
  if (res.extras.length)
    h +=
      `<p class="text-[10px] font-mono uppercase text-purple-400/60 mt-3 mb-1">Extras (se suman al base)</p>` +
      res.extras
        .map(
          (
            x,
          ) => `<div class="flex justify-between gap-2 text-[11px] font-mono py-1">
            <span class="text-purple-100">${escR(x.label)}</span>
            <span class="${col(x.g)} font-bold">Cobras S/ ${x.adic.toFixed(2)} · cuesta S/ ${x.cuesta.toFixed(2)} · ganas S/ ${x.g.toFixed(2)}</span>
          </div>`,
        )
        .join("");
  return h;
}

function calcVariantesUI(c, precio) {
  document.querySelectorAll("#rec-variantes [data-vc]").forEach((card) => {
    const op =
      compartido.condicionesSeleccionadas[+card.dataset.vc]?.opciones[+card.dataset.vo];
    if (!op) return;
    const items = op.receta?.items || [];
    let extra = 0;
    card.querySelectorAll("[data-vi]").forEach((row) => {
      const it = items[+row.dataset.vi];
      const cl = it ? costoLinea(it) : 0;
      extra += cl;
      row.querySelector("[data-vcost]").textContent = `S/ ${cl.toFixed(2)}`;
    });
    card.querySelector("[data-vres]").textContent = items.length
      ? `Esta opción suma S/ ${extra.toFixed(2)} al costo`
      : "";
  });
  const box = document.getElementById("rec-combos");
  if (!box) return;
  const res = calcCombos({
    precio,
    desc: 0,
    receta: leerReceta(),
    condiciones: compartido.condicionesSeleccionadas,
    multiples: esMultiples(),
    obligatoria: document.getElementById("input-prod-variante-obligatoria")
      .checked,
  });
  box.innerHTML = htmlCombos(res, precio);
}

;(() => {
  const box = document.getElementById("rec-variantes");
  const ref = (el) => {
    const card = el.closest("[data-vc]");
    if (!card) return null;
    const op =
      compartido.condicionesSeleccionadas[+card.dataset.vc]?.opciones[+card.dataset.vo];
    if (!op) return null;
    if (!op.receta) op.receta = { reemplaza: false, items: [] };
    return { op, row: el.closest("[data-vi]") };
  };
  box.addEventListener("click", (e) => {
    const b = e.target.closest("[data-vk]");
    if (!b) return;
    const x = ref(b);
    if (!x) return;
    if (b.dataset.vk === "add") {
      const it = nuevoItemReceta();
      if (!it) return toast("Primero registra insumos.", "error");
      x.op.receta.items.push(it);
      renderRecVariantes();
      calcRecetaUI();
    }
    if (b.dataset.vk === "del" && x.row) {
      x.op.receta.items.splice(+x.row.dataset.vi, 1);
      renderRecVariantes();
      calcRecetaUI();
    }
  });
  box.addEventListener("input", (e) => {
    const k = e.target.dataset.vk;
    if (!k || k === "add" || k === "del") return;
    const x = ref(e.target);
    if (!x) return;
    if (x.row) {
      const it = x.op.receta.items[+x.row.dataset.vi];
      if (k === "qty") it.qty = e.target.value;
      if (k === "unit") it.unit = e.target.value;
      if (k === "cat") {
        const p = primerInsumoDeCategoria(e.target.value);
        if (p) {
          it.id = p.id;
          it.unit = baseInsumo(p);
        }
        renderRecVariantes();
      }
      if (k === "id") {
        it.id = e.target.value;
        const ing = insumosMap.get(it.id);
        const b = ing ? baseInsumo(ing) : "unid";
        if (U_REC[it.unit]?.b !== b) it.unit = b;
        renderRecVariantes();
      }
    }
    calcRecetaUI();
  });
})();

/* ---------------- Notifications ---------------- */
const toastWrap = document.getElementById("toast-wrap");

function toast(msg, type = "") {
  const isError = type === "error";
  const el = document.createElement("div");
  el.className = `pointer-events-auto animate-toastIn w-full sm:w-auto sm:min-w-[220px] rounded-xl border px-4 py-3 text-xs font-medium shadow-2xl transition-all
    ${
      isError
        ? "bg-rose-950 border-rose-500/40 text-rose-200"
        : "bg-[#0d0a17] border-violet-500/40 text-purple-100"
    }`;
  el.textContent = msg;
  toastWrap.appendChild(el);
  setTimeout(() => {
    el.style.opacity = "0";
    el.style.transform = "translateY(6px)";
    setTimeout(() => el.remove(), 200);
  }, 3000);
}

export { calcCombos, calcVariantesUI, renderRecVariantes, tieneReceta, toast };
