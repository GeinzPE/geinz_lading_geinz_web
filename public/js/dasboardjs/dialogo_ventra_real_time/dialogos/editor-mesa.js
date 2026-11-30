import { tiendaSubCol } from "../../../rutas/rutas.js";
import { escribirPedidoMesa } from "../mesas/comprobante-voucher.js";
import { derivarEstadoMesa, estItem } from "../mesas/estado-visual.js";
import { sinUndef } from "../mesas/traspaso.js";
import { APP } from "../nucleo/estado.js";
import { escapeHtml, fmtMoney, showToast } from "../nucleo/utilidades.js";
import { getDocs } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

/* ══════════════ Editor de productos de la mesa (admin del dashboard) ══════════════
   Misma estructura de ítem que usa mozo.js, para que ambos lados coincidan. */

const norm = (s) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
const lista = (v) => (Array.isArray(v) ? v : v ? [v] : []);
const clave = (sel) =>
  JSON.stringify(
    Object.keys(sel || {})
      .sort()
      .map((k) => [k, lista(sel[k]).slice().sort()]),
  );

/* ── Catálogo (se carga solo al pulsar "Agregar", y se guarda 2 min) ── */
let catalogo = null;
let catalogoTs = 0;
async function cargarCatalogo() {
  if (catalogo && Date.now() - catalogoTs < 120000) return catalogo;
  const cats = await getDocs(
    tiendaSubCol(APP.localidad, "tiendas", APP.tiendaId, "productos"),
  );
  const porCat = await Promise.all(
    cats.docs.map(async (c) => {
      const s = await getDocs(
        tiendaSubCol(
          APP.localidad,
          "tiendas",
          APP.tiendaId,
          "productos",
          c.id,
          c.id,
        ),
      );
      return s.docs
        .map((pd) => {
          const d = pd.data();
          if (d.disponible === false) return null;
          const condiciones = (d.condiciones || [])
            .map((x) => ({
              nombre: x.nombre,
              opciones: (x.opciones || [])
                .filter(
                  (o) =>
                    o.activo && (typeof o.stock !== "number" || o.stock > 0),
                )
                .map((o) => ({
                  nombre: o.nombre,
                  costoAdicional: Number(o.costoAdicional) || 0,
                })),
            }))
            .filter((x) => x.nombre && x.opciones.length);
          return {
            id: pd.id,
            categoria: c.id,
            nombre: d.nombre || "Producto",
            precio: Number(d.precio) || 0,
            imagen: d.imagenes?.[0]?.url || "",
            stock: typeof d.stock === "number" ? d.stock : null,
            condiciones,
            variantesObligatoria: d.variantesObligatoria !== false,
            variantesMultiples: d.variantesMultiples === true,
            descuento: d.descuento || null,
          };
        })
        .filter(Boolean);
    }),
  );
  catalogo = porCat.flat();
  catalogoTs = Date.now();
  return catalogo;
}

/* ── Precio (mismo cálculo de descuento que mozo.js) ── */
function descuentoVigente(d, ahora = new Date()) {
  if (!d || !d.activo) return 0;
  const pct = Number(d.porcentaje) || 0;
  if (pct <= 0) return 0;
  const dias = {
    sunday: "domingo",
    monday: "lunes",
    tuesday: "martes",
    wednesday: "miercoles",
    thursday: "jueves",
    friday: "viernes",
    saturday: "sabado",
  };
  const hoy =
    dias[
      new Intl.DateTimeFormat("en-US", {
        timeZone: "America/Lima",
        weekday: "long",
      })
        .format(ahora)
        .toLowerCase()
    ];
  if (d.modo === "dias_semana") return (d.dias || []).includes(hoy) ? pct : 0;
  if (d.modo === "duracion") return Number(d.expiraEn) > ahora.getTime() ? pct : 0;
  if (d.modo === "fecha") {
    const ms = (f, h) => {
      const [y, mo, dd] = (f || "").split("-").map(Number);
      if (!y) return null;
      const [hh, mm] = (h || "23:59").split(":").map(Number);
      return Date.UTC(y, mo - 1, dd, hh || 0, mm || 0) + 5 * 3600 * 1000;
    };
    const fin = ms(d.fechaFin, d.horaFin);
    const ini = d.fechaInicio ? ms(d.fechaInicio, "00:00") : null;
    if (!fin || ahora.getTime() >= fin || (ini && ahora.getTime() < ini))
      return 0;
    return pct;
  }
  return 0;
}
function precioFinal(p, sel) {
  let pr = Number(p.precio) || 0;
  const d = descuentoVigente(p.descuento);
  if (d) pr = +(pr * (1 - d / 100)).toFixed(2);
  (p.condiciones || []).forEach((c) =>
    lista(sel?.[c.nombre]).forEach((n) => {
      pr += c.opciones.find((o) => o.nombre === n)?.costoAdicional || 0;
    }),
  );
  return +pr.toFixed(2);
}

/* ── Guardar en los 3 sitios (mesa/grupo + pedido) ── */
function productosActuales(pp) {
  const prods = JSON.parse(JSON.stringify(pp.productos || []));
  prods.forEach((it) => (it.estadoItem = estItem(it, pp)));
  return prods;
}
async function guardar(activos, productos) {
  const pp = activos[0][1];
  await escribirPedidoMesa(
    activos,
    sinUndef({
      productos,
      total: +productos
        .reduce((s, i) => s + Number(i.subtotal || 0), 0)
        .toFixed(2),
      total_items: productos.reduce((s, i) => s + Number(i.cantidad || 0), 0),
      editadoPorMozo: true,
      estadoMesa: derivarEstadoMesa(productos, pp.estadoMesa || "aceptado"),
    }),
  );
}
async function agregar(activos, p, sel) {
  const pp = activos[0][1];
  const prods = productosActuales(pp);
  const k = clave(sel);
  const ex = prods.find(
    (it) =>
      it.id === p.id &&
      clave(it.opciones) === k &&
      it.estadoItem === "aceptado",
  );
  if (!sel && p.stock !== null) {
    const enPed = prods
      .filter((i) => i.id === p.id)
      .reduce((s, i) => s + i.cantidad, 0);
    if (enPed + 1 > p.stock)
      return showToast(`Solo quedan ${p.stock} de ${p.nombre}`, true);
  }
  if (ex) {
    ex.cantidad += 1;
    ex.subtotal = +(ex.cantidad * ex.precio_unitario).toFixed(2);
  } else {
    const pr = precioFinal(p, sel);
    prods.push({
      id: p.id,
      cartKey: p.id + "_" + Date.now() + Math.random().toString(36).slice(2, 6),
      nombre: p.nombre,
      categoria: p.categoria,
      precio_unitario: pr,
      cantidad: 1,
      subtotal: pr,
      imagen: p.imagen || "",
      opciones: sel,
      estadoItem: "aceptado",
      observacion: "",
    });
  }
  await guardar(activos, prods);
  showToast(`➕ ${p.nombre} agregado`);
}

/* ── Selector de variantes (una opción por variante; varias si el producto lo permite) ── */
function elegirOpciones(p) {
  return new Promise((ok) => {
    const multi = p.variantesMultiples;
    const oblig = p.variantesObligatoria;
    const sel = {};
    if (!multi && oblig)
      p.condiciones.forEach((c) => (sel[c.nombre] = c.opciones[0].nombre));
    const ov = document.createElement("div");
    ov.className = "dlv-ov show";
    ov.style.zIndex = 520;
    document.body.appendChild(ov);
    const pintar = () => {
      ov.innerHTML = `
      <div class="dlv-box">
        <div class="dlv-head"><span>${escapeHtml(p.nombre)}</span><button type="button" data-x>✕</button></div>
        <div style="padding:0 12px 14px;">
          ${p.condiciones
            .map(
              (c) => `
            <div class="dlv-prev-title">${escapeHtml(c.nombre)}${multi ? " (varias)" : ""}</div>
            <div class="mx-pay-row">
              ${c.opciones
                .map((o) => {
                  const on = lista(sel[c.nombre]).includes(o.nombre);
                  return `<button type="button" class="mx-pay-btn${on ? " on" : ""}" data-c="${escapeHtml(c.nombre)}" data-o="${escapeHtml(o.nombre)}">${escapeHtml(o.nombre)}${o.costoAdicional ? ` (+${fmtMoney(o.costoAdicional)})` : ""}</button>`;
                })
                .join("")}
            </div>`,
            )
            .join("")}
          <button type="button" class="np-confirmar-btn" data-ok style="margin-top:14px;">Agregar · ${fmtMoney(precioFinal(p, sel))}</button>
        </div>
      </div>`;
    };
    pintar();
    ov.addEventListener("click", (e) => {
      if (e.target === ov || e.target.hasAttribute("data-x")) {
        ov.remove();
        return ok(null);
      }
      const b = e.target.closest("[data-o]");
      if (b) {
        const c = b.dataset.c;
        const n = b.dataset.o;
        if (multi) {
          const arr = lista(sel[c]).slice();
          const i = arr.indexOf(n);
          if (i >= 0) arr.splice(i, 1);
          else arr.push(n);
          if (arr.length) sel[c] = arr;
          else delete sel[c];
        } else if (sel[c] === n && !oblig) delete sel[c];
        else sel[c] = n;
        return pintar();
      }
      if (e.target.closest("[data-ok]")) {
        if (oblig && p.condiciones.some((c) => !lista(sel[c.nombre]).length))
          return showToast("Elige una opción en cada variante", true);
        ov.remove();
        ok(Object.keys(sel).length ? sel : null);
      }
    });
  });
}

/* ── Buscador de productos ── */
async function abrirPicker(activos) {
  const ov = document.createElement("div");
  ov.className = "dlv-ov show";
  ov.style.zIndex = 510;
  ov.innerHTML = `
    <div class="dlv-box">
      <div class="dlv-head"><span>➕ Agregar producto</span><button type="button" data-x>✕</button></div>
      <div style="padding:0 12px 14px;">
        <input type="search" class="deli-inp" id="edBuscar" placeholder="Buscar producto…" style="width:100%;margin-bottom:10px;">
        <div id="edLista" style="max-height:55vh;overflow-y:auto;">Cargando catálogo…</div>
      </div>
    </div>`;
  document.body.appendChild(ov);
  const box = ov.querySelector("#edLista");
  const inp = ov.querySelector("#edBuscar");
  let cat;
  try {
    cat = await cargarCatalogo();
  } catch (e) {
    console.error(e);
    showToast("❌ No se pudo cargar el catálogo", true);
    return ov.remove();
  }
  const pintar = () => {
    const q = norm(inp.value);
    const res = cat.filter((p) => !q || norm(p.nombre).includes(q)).slice(0, 50);
    box.innerHTML =
      res
        .map((p) => {
          const ago = p.stock !== null && p.stock <= 0;
          return `<button type="button" class="mx-opt" data-id="${escapeHtml(p.id)}" data-cat="${escapeHtml(p.categoria)}" ${ago ? 'style="opacity:.5"' : ""}>${escapeHtml(p.nombre)}<small>${escapeHtml(p.categoria)} · ${fmtMoney(precioFinal(p, null))}${ago ? " · Agotado" : ""}</small></button>`;
        })
        .join("") || `<div class="dlv-empty">Sin resultados</div>`;
  };
  pintar();
  inp.addEventListener("input", pintar);
  inp.focus();
  ov.addEventListener("click", async (e) => {
    if (e.target === ov || e.target.hasAttribute("data-x")) return ov.remove();
    const b = e.target.closest("[data-id]");
    if (!b) return;
    const p = cat.find(
      (x) => x.id === b.dataset.id && x.categoria === b.dataset.cat,
    );
    if (!p) return;
    if (p.stock !== null && p.stock <= 0)
      return showToast("Este producto está agotado", true);
    let sel = null;
    if (p.condiciones.length) {
      sel = await elegirOpciones(p);
      if (!sel && p.variantesObligatoria) return;
    }
    ov.remove();
    try {
      await agregar(activos, p, sel);
    } catch (err) {
      console.error(err);
      showToast("❌ No se pudo agregar el producto", true);
    }
  });
}

/* ── Enlaza los botones del detalle ── */
export function enlazarEditorMesa(activos) {
  if (!activos.length) return;
  document
    .getElementById("dmAgregarProd")
    ?.addEventListener("click", () => abrirPicker(activos));
  document.querySelectorAll("#dmBody [data-ed]").forEach((b) =>
    b.addEventListener("click", async () => {
      const ix = Number(b.dataset.ix);
      const acc = b.dataset.ed;
      b.disabled = true;
      try {
        const prods = productosActuales(activos[0][1]);
        const it = prods[ix];
        if (!it) return;
        if (acc === "del") prods.splice(ix, 1);
        else {
          it.cantidad = Math.max(1, Number(it.cantidad || 1) + (acc === "plus" ? 1 : -1));
          it.subtotal = +(it.cantidad * Number(it.precio_unitario || 0)).toFixed(2);
        }
        await guardar(activos, prods);
      } catch (e) {
        console.error(e);
        showToast("❌ No se pudo guardar el cambio", true);
      } finally {
        b.disabled = false;
      }
    }),
  );
}