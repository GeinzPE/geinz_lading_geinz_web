import { tiendaSubCol, tiendaSubDoc } from "../../../rutas/rutas.js";
import { APP } from "../nucleo/estado.js";
import {
  entradasDeOpcion,
  escapeHtml,
  fmtMoney,
  showToast,
} from "../nucleo/utilidades.js";
import { NuevoPedido } from "../nuevo-pedido/nuevo-pedido.js";
import { detenerSoundLoopParaPedido } from "../sonidos/alarmas.js";
import { closeDetail } from "./detalle-pedido.js";
import {
  getDoc,
  getDocs,
  serverTimestamp,
  updateDoc,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

/* ══════════════ Modal de pausa: elegir producto agotado + mensaje + tiempo ══════════════ */
const _prodDocCache = new Map();

async function obtenerDocProductoPausa(it) {
  if (!it.id || !it.categoria || it.esPromo) return null;
  const key = `${it.categoria}::${it.id}`;
  if (_prodDocCache.has(key)) return _prodDocCache.get(key);
  try {
    const snap = await getDoc(
      tiendaSubDoc(
        APP.localidad,
        "tiendas",
        APP.tiendaId,
        "productos",
        it.categoria,
        it.categoria,
        it.id,
      ),
    );
    const d = snap.exists() ? snap.data() : null;
    _prodDocCache.set(key, d);
    return d;
  } catch {
    return null;
  }
}

function extrasOpciones(condiciones, seleccion) {
  let t = 0;
  (condiciones || []).forEach((c) =>
    entradasDeOpcion(seleccion?.[c.nombre]).forEach(([n, q]) => {
      const op = (c.opciones || []).find((o) => o.nombre === n);
      if (op?.costoAdicional) t += Number(op.costoAdicional) * q;
    }),
  );
  return t;
}

export function textoRespuestaCliente(r) {
  if (r.accion === "reemplazo")
    return "cambiar por " + (r.producto_elegido?.nombre || "");
  if (r.accion === "cancelado") return "cancelar el pedido";
  if (r.accion === "ajuste")
    return (r.ajustes || [])
      .map((a) => `${a.nombre}: ${a.cantidad_pedida} → ${a.cantidad_final}`)
      .join(" · ");
  return "continuar sin ese producto";
}

let _catsPausaCache = null;
async function obtenerCategoriasPausa() {
  if (NuevoPedido?.categorias?.length) return NuevoPedido.categorias;
  if (_catsPausaCache) return _catsPausaCache;
  try {
    const snap = await getDocs(
      tiendaSubCol(APP.localidad, "tiendas", APP.tiendaId, "productos"),
    );
    _catsPausaCache = snap.docs
      .map((d) => d.id)
      .sort((a, b) => a.localeCompare(b, "es"));
  } catch {
    _catsPausaCache = [];
  }
  return _catsPausaCache;
}

export function abrirModalPausa(id, p) {
  // Oculta el detalle del pedido para que solo se vea el diálogo de pausa
  if (APP.activeModalId) closeDetail();

  _prodDocCache.clear();
  const productos = Array.isArray(p.productos) ? p.productos : [];
  const body = document.getElementById("pausaBody");
  if (!body) return;

  const inputCss =
    "width:90px;padding:8px;border-radius:10px;border:1px solid var(--line);background:var(--bg,#0a0a0f);color:#fff;color-scheme:dark;";

  body.innerHTML = `
    <div class="np-opt-label">¿Qué producto(s) se terminaron?</div>
    <div class="np-opt-row" id="pausaProdRow">
      ${productos.map((it, i) => `<button type="button" class="np-opt-btn" data-idx="${i}">${escapeHtml(it.nombre)} (x${it.cantidad})</button>`).join("")}
    </div>

 <div class="np-opt-label">Productos que el cliente puede elegir para reemplazar</div>
<div style="display:flex;gap:8px;margin-bottom:8px;">
  <input id="pausaBuscar" class="pausa-field" placeholder="Buscar producto…" style="flex:2;">
  <select id="pausaCatSel" class="pausa-field" style="flex:1;width:auto;"><option value="">Todas</option></select>
</div>
<div id="pausaProdList" style="max-height:220px;overflow-y:auto;scrollbar-width:none;"></div>
<div id="pausaElegidosTxt" class="dlv-cfg-sub" style="margin-top:6px;"></div>

    <div class="np-opt-label">Mensaje para el cliente (opcional)</div>
    <textarea id="pausaMotivo" rows="2" class="pausa-field" placeholder="Ej: Se nos terminó el pollo entero"></textarea>

    <div class="np-opt-label" style="margin-top:12px;">Tiempo de espera estimado</div>
    <div style="display:flex;gap:8px;">
      <input type="number" id="pausaTiempoValor" min="1" value="15" style="${inputCss}">
      <select id="pausaTiempoUnidad" class="pausa-field" style="flex:1;width:auto;">
        <option value="minutos">Minutos</option><option value="horas">Horas</option><option value="dias">Días</option>
      </select>
    </div>
    <button id="pausaConfirmarBtn" class="np-confirmar-btn" style="margin-top:14px;">Pausar pedido</button>
  `;

  const seleccionados = new Set();

  body.querySelectorAll("#pausaProdRow .np-opt-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      btn.classList.toggle("active");
      const idx = Number(btn.dataset.idx);
      if (btn.classList.contains("active")) seleccionados.add(idx);
      else seleccionados.delete(idx);
      pintarCat();
    });
  });

  const prodsElegidos = new Map(); // "cat::id" -> {id, categoria}
  const listEl = body.querySelector("#pausaProdList");
  const buscarEl = body.querySelector("#pausaBuscar");
  const catSel = body.querySelector("#pausaCatSel");
  const resumen = body.querySelector("#pausaElegidosTxt");

  const catalogoPausa = () => {
    const afectadosIds = new Set(
      [...seleccionados].map((i) => productos[i].id),
    );
    return NuevoPedido.productos.filter(
      (p) => !p.esPromo && !p.agotado && !afectadosIds.has(p.id),
    );
  };
  const precioRef = () => {
    const arr = [...seleccionados].map(
      (i) => Number(productos[i].precio_unitario) || 0,
    );
    return arr.length ? Math.max(...arr) : 0;
  };
  const rangoPrecio = (p) => {
    const base = NuevoPedido.calcPrecioFinal(p, null);
    let min = base,
      max = base;
    (p.condiciones || []).forEach((c) => {
      const ex = (c.opciones || []).map((o) => Number(o.costoAdicional) || 0);
      if (!ex.length) return;
      if (c.multiple) {
        max += ex.reduce((s, x) => s + x, 0);
        if (c.obligatoria) min += Math.min(...ex);
      } else {
        max += Math.max(...ex);
        if (c.obligatoria) min += Math.min(...ex);
      }
    });
    return { min: +min.toFixed(2), max: +max.toFixed(2) };
  };
  const pintarCat = () => {
    const q = NuevoPedido.normalizeText(buscarEl.value);
    const cat = catSel.value;
    const lista = catalogoPausa()
      .filter(
        (p) =>
          (!cat || p.categoria === cat) && (!q || p.nombreNorm.includes(q)),
      )
      .slice(0, 80);
    const ref = precioRef();
    listEl.innerHTML =
      lista
        .map((p) => {
          const k = `${p.categoria}::${p.id}`;
          const on = prodsElegidos.has(k);
          const { min, max } = rangoPrecio(p);
          let tag = "",
            col = "transparent";
          if (ref > 0) {
            if (max < ref - 0.009) {
              tag = "↓ Más barato que lo agotado";
              col = "#f87171";
            } else if (min < ref - 0.009) {
              tag = "≈ Depende de la variante";
              col = "#fbbf24";
            } else {
              tag = "✓ Igual o más caro";
              col = "#4ade80";
            }
          }
          const precioTxt =
            max > min ? `${fmtMoney(min)} – ${fmtMoney(max)}` : fmtMoney(min);
          const vars = (p.condiciones || [])
            .map(
              (c) =>
                `${c.nombre}: ` +
                c.opciones
                  .map(
                    (o) =>
                      `${o.nombre}${o.costoAdicional ? ` +${fmtMoney(o.costoAdicional)}` : ""}`,
                  )
                  .join(" · "),
            )
            .join(" | ");
          return `<div class="dlv-item pick mt-row${on ? " mt-on" : ""}" data-k="${escapeHtml(k)}" style="border-left:4px solid ${col};">
        <div class="dlv-info"><b>${escapeHtml(p.nombre)}</b>
        <small>${escapeHtml(p.categoria)} · <b>${precioTxt}</b>${tag ? ` · <span style="color:${col};font-weight:800;">${tag}</span>` : ""}</small>
        ${vars ? `<small style="display:block;color:var(--ink-faint);">${escapeHtml(vars)}</small>` : ""}</div>
        <span class="mt-check">${on ? "●" : "○"}</span></div>`;
        })
        .join("") || `<div class="dlv-empty">Sin resultados</div>`;
    resumen.textContent =
      `${prodsElegidos.size} producto(s) elegido(s)` +
      (ref > 0 ? ` · Lo agotado cuesta ${fmtMoney(ref)} c/u` : "");
  };

  const pintarCats = () => {
    catSel.innerHTML =
      `<option value="">Todas</option>` +
      NuevoPedido.categorias
        .map(
          (c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`,
        )
        .join("");
  };

  listEl.addEventListener("click", (e) => {
    const row = e.target.closest("[data-k]");
    if (!row) return;
    const k = row.dataset.k;
    if (prodsElegidos.has(k)) prodsElegidos.delete(k);
    else {
      const [categoria, id] = k.split("::");
      prodsElegidos.set(k, { id, categoria });
    }
    pintarCat();
  });
  buscarEl.addEventListener("input", pintarCat);
  catSel.addEventListener("change", pintarCat);

  NuevoPedido.cargarCatalogo().finally(() => {
    pintarCats();
    pintarCat();
  });
  pintarCats();
  pintarCat();

  document.getElementById("pausaConfirmarBtn").onclick = async (ev) => {
    const btn = ev.currentTarget;
    if (!seleccionados.size)
      return showToast("Selecciona al menos un producto", true);

    btn.disabled = true;
    const productosAfectados = [];
    for (const i of seleccionados) {
      const it = productos[i];
      const d = await obtenerDocProductoPausa(it);
      let precioBase = Number(it.precio_unitario) || 0;
      if (d?.condiciones?.length)
        precioBase = +(
          precioBase - extrasOpciones(d.condiciones, it.opciones)
        ).toFixed(2);
      productosAfectados.push({
        id: it.id,
        nombre: it.nombre,
        categoria: it.categoria || null,
        cantidad_pedida: Number(it.cantidad) || 0,
        stock_disponible: 0, // producto terminado
        precio_base: precioBase,
        condiciones: null,
      });
    }

    const valor = Math.max(
      1,
      Number(document.getElementById("pausaTiempoValor").value) || 15,
    );
    const unidad = document.getElementById("pausaTiempoUnidad").value;
    const motivo = document.getElementById("pausaMotivo").value.trim();

    detenerSoundLoopParaPedido(id);
    try {
      await updateDoc(
        tiendaSubDoc(APP.localidad, "tiendas", APP.tiendaId, "pedidos", id),
        {
          estado: "en_pausa",
          pausa: {
            motivo,
            productos_afectados: productosAfectados,
            productos_reemplazo: [...prodsElegidos.values()], // ← NUEVO
            tiempo_espera: { valor, unidad },
            estado_anterior: p.estado,
            creado_en: serverTimestamp(),
            resuelto: false,
          },
          respuesta_cliente: null,
        },
      );
      showToast("⏸️ Pedido puesto en pausa");
      document.getElementById("pausaOverlay")?.classList.remove("show");
    } catch (err) {
      console.error(err);
      showToast("❌ No se pudo pausar el pedido", true);
      btn.disabled = false;
    }
  };
  document.getElementById("pausaOverlay")?.classList.add("show");
}

export function iniciarPausa() {
  document
    .getElementById("pausaClose")
    ?.addEventListener("click", () =>
      document.getElementById("pausaOverlay")?.classList.remove("show"),
    );
  document.getElementById("pausaOverlay")?.addEventListener("click", (e) => {
    if (e.target.id === "pausaOverlay")
      document.getElementById("pausaOverlay").classList.remove("show");
  });
}
