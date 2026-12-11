// Historial de inventario (ingresos · dañados · producción) de TODOS los productos.
// Botón en el menú «Agregar» (arriba de «Importar productos»). Filtra por fechas y tipo,
// y descarga Excel o PDF con el sello de Geinz.
// Lee los campos `ingresos`, `danados` y `producciones` que cada producto ya guarda en su documento.
import { getDocs, limit, orderBy, query } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { tiendaSubCol } from "../../rutas/rutas.js";
import { COLECCION_LIBRO, TIPOS_LIBRO } from "../../sesion/libro_stock.js";
import { categoriasRef, localidad, productosRef, tiendaId } from "./01-rendimiento-css-anti-lag-y-anti-parpadeo.js";
import { categoriasLista } from "./05-codigo-numerico-escaner.js";
import { toast } from "./04-super-avanzado-costo-por-variante.js";
import { hoyLima } from "./19-ingresos-inventario.js";

const XLSX_URL = "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js";
const JSPDF_URL = "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js";
const AUTOTABLE_URL = "https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js";

const TIPOS = {
  ingreso: { nombre: "Ingresos", signo: "+", color: "#34d399" },
  danado: { nombre: "Dañados", signo: "−", color: "#fca5a5" },
  produccion: { nombre: "Producción", signo: "+", color: "#a995ff" },
  panel: { nombre: "Panel de producción", signo: "", color: "#f0abfc" }, // lo que hace el personal desde la pantalla de Producción
  libro: { nombre: "Libro de stock", signo: "", color: "#7dd3fc" }, // cada cambio de stock (no se puede borrar)
};
const uniP = (n) => `${n} ${Number(n) === 1 ? "unidad" : "unidades"}`;
const difP = (m) => { const d = (Number(m.b) || 0) - (Number(m.a) || 0); return d > 0 ? `se sumaron ${uniP(d)}` : `se restaron ${uniP(-d)}`; };
const ACCION_PANEL = {
  prod: (m) => [`Se agregaron ${uniP(m.n)} a "En producción" (aún no están en stock)`, `+${m.n}`, Number(m.n) || 0],
  auto: (m) => [`Se produjeron ${uniP(m.n)} y pasaron directo al stock (listas para vender)`, `+${m.n}`, Number(m.n) || 0],
  pase: (m) => [`Se pasaron ${uniP(m.n)} de "En producción" al stock (listas para vender)`, `${m.n}`, Number(m.n) || 0],
  stock_edit: (m) => [`Se corrigió el STOCK: estaba en ${m.a} y quedó en ${m.b} (${difP(m)})`, `${m.a} → ${m.b}`, (Number(m.b) || 0) - (Number(m.a) || 0)],
  prod_edit: (m) => [`Se corrigió lo que está EN PRODUCCIÓN: estaba en ${m.a} y quedó en ${m.b} (${difP(m)})`, `${m.a} → ${m.b}`, (Number(m.b) || 0) - (Number(m.a) || 0)],
};

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const fmtFecha = (iso) => {
  if (!iso) return "";
  const [y, m, d] = String(iso).split("-");
  return `${d}/${m}/${y}`;
};

/* ---------- Carga de librerías (solo al exportar) ---------- */
const _libs = {};
function cargarScript(src) {
  if (_libs[src]) return _libs[src];
  _libs[src] = new Promise((ok, fail) => {
    const s = document.createElement("script");
    s.src = src;
    s.onload = () => ok();
    s.onerror = () => {
      delete _libs[src];
      fail(new Error("No se pudo cargar " + src));
    };
    document.head.appendChild(s);
  });
  return _libs[src];
}

/* ---------- Estado ---------- */
let todos = []; // todos los movimientos leídos
let cargado = false;
let cargando = false;
let tipoSel = "todos";
let desde = "";
let hasta = "";
let busca = "";
let overlay = null;

/* ---------- Lectura (una vez por apertura) ---------- */
async function leerTodo() {
  const cats = await getDocs(categoriasRef);
  const filas = [];
  await Promise.all(
    cats.docs.map(async (c) => {
      const catNombre = c.data()?.nombre || categoriasLista.get(c.id) || c.id;
      let snap;
      try {
        snap = await getDocs(productosRef(c.id));
      } catch (e) {
        console.error(e);
        return;
      }
      snap.forEach((p) => {
        const d = p.data();
        const base = { producto: d.nombre || "Sin nombre", categoria: catNombre };
        (Array.isArray(d.ingresos) ? d.ingresos : []).forEach((r) => {
          if (!r?.fecha) return;
          const extra = [r.vence ? `Vence ${fmtFecha(r.vence)}` : "", r.nota].filter(Boolean).join(" · ");
          filas.push({ ...base, tipo: "ingreso", fecha: r.fecha, cantidad: Number(r.cantidad) || 0, detalle: extra, creado: r.creado || 0 });
        });
        (Array.isArray(d.danados) ? d.danados : []).forEach((r) => {
          if (!r?.fecha) return;
          filas.push({ ...base, tipo: "danado", fecha: r.fecha, cantidad: Number(r.cantidad) || 0, detalle: r.motivo || "", creado: r.creado || 0 });
        });
        (Array.isArray(d.producciones) ? d.producciones : []).forEach((r) => {
          if (!r?.fecha) return;
          const pasos = (Array.isArray(r.aStock) ? r.aStock : []).map((a) => `${a.cantidad} a stock el ${fmtFecha(a.fecha)}`).join(", ");
          const extra = [r.nota, pasos ? `Pasó: ${pasos}` : ""].filter(Boolean).join(" · ");
          filas.push({ ...base, tipo: "produccion", fecha: r.fecha, cantidad: Number(r.cantidad) || 0, detalle: extra, creado: r.creado || 0 });
        });
        // Movimientos hechos desde la pantalla de Producción (quién, cuándo y qué cambió)
        const mp = d.movProduccion && typeof d.movProduccion === "object" ? d.movProduccion : {};
        Object.entries(mp).forEach(([dia, arr]) => {
          if (!Array.isArray(arr)) return;
          arr.forEach((m) => {
            const f = ACCION_PANEL[m?.k];
            if (!f) return;
            const [accion, cambio, cant] = f(m);
            const hora = m.t ? new Date(m.t).toLocaleTimeString("es-PE", { timeZone: "America/Lima", hour: "2-digit", minute: "2-digit", hour12: true }) : "";
            filas.push({ ...base, tipo: "panel", fecha: dia, cantidad: cant, cambio, detalle: [m.u, accion, hora].filter(Boolean).join(" · "), edicion: m.k === "stock_edit" || m.k === "prod_edit", creado: Number(m.t) || 0 });
          });
        });
      });
    }),
  );
  // Libro de stock: ventas, ingresos, dañados, ajustes… con quién y de cuánto a cuánto (solo lectura)
  try {
    const sn = await getDocs(
      query(tiendaSubCol(localidad, "tiendas", tiendaId, COLECCION_LIBRO), orderBy("fecha", "desc"), limit(1500)),
    );
    sn.forEach((d) => {
      const r = d.data();
      if (!r?.fecha) return;
      const hayRango = r.antes !== null && r.antes !== undefined || r.despues !== null && r.despues !== undefined;
      filas.push({
        producto: r.producto || "Sin nombre",
        categoria: r.categoria || "",
        tipo: "libro",
        fecha: r.fecha,
        cantidad: typeof r.delta === "number" ? r.delta : Number(r.cantidad) || 0,
        cambio: hayRango ? `${r.antes ?? "—"} → ${r.despues ?? "—"}` : "",
        detalle: [TIPOS_LIBRO[r.tipo] || r.tipo, r.opcion, r.por?.nombre, r.hora, r.motivo].filter(Boolean).join(" · "),
        creado: Number(r.creadoMs) || 0,
      });
    });
  } catch (e) {
    console.error("[libro_stock] no se pudo leer el libro:", e);
  }
  return filas;
}

/* ---------- Filtro ---------- */
function filtrados() {
  const q = busca.trim().toLowerCase();
  return todos
    .filter((r) => (tipoSel === "todos" || r.tipo === tipoSel) && (!desde || r.fecha >= desde) && (!hasta || r.fecha <= hasta) &&
      (!q || r.producto.toLowerCase().includes(q) || r.categoria.toLowerCase().includes(q) || r.detalle.toLowerCase().includes(q)))
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creado - a.creado);
}
const suma = (l, t) => l.filter((r) => r.tipo === t).reduce((s, r) => s + r.cantidad, 0);

/* ---------- Rangos rápidos ---------- */
function sumarDias(iso, n) {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}
function rango(k) {
  const hoy = hoyLima();
  if (k === "hoy") return [hoy, hoy];
  if (k === "7") return [sumarDias(hoy, -6), hoy];
  if (k === "30") return [sumarDias(hoy, -29), hoy];
  if (k === "mes") return [hoy.slice(0, 8) + "01", hoy];
  return ["", ""];
}

/* ---------- UI ---------- */
function estilos() {
  if (document.getElementById("hi-css")) return;
  const s = document.createElement("style");
  s.id = "hi-css";
  s.textContent = `
  #hi-overlay{position:fixed;inset:0;z-index:160;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.82);opacity:0;pointer-events:none;visibility:hidden;transition:opacity .22s ease,visibility 0s .22s}
  #hi-overlay.show{opacity:1;pointer-events:auto;visibility:visible;transition:opacity .22s ease}
  .hi-box{width:100%;max-width:880px;max-height:90vh;display:flex;flex-direction:column;border-radius:20px;background:#0d0a17;border:1px solid rgba(124,92,255,.22);box-shadow:0 30px 80px rgba(0,0,0,.6);transform:translate3d(0,14px,0);transition:transform .35s cubic-bezier(.22,1,.36,1);will-change:transform;contain:layout paint}
  #hi-overlay.show .hi-box{transform:translate3d(0,0,0)}
  .hi-head{display:flex;align-items:center;justify-content:space-between;padding:20px 22px 4px}
  .hi-head h3{font-size:18px;font-weight:800;color:#fff;margin:0}
  .hi-x{background:none;border:0;color:rgba(196,181,253,.6);font-size:20px;cursor:pointer;padding:4px 8px}
  .hi-x:hover{color:#fff}
  .hi-sub{padding:0 22px;font-size:12px;color:rgba(196,181,253,.6);margin:0 0 14px}
  .hi-ctl{padding:0 22px;display:flex;flex-direction:column;gap:10px}
  .hi-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
  .hi-chip{border:1px solid rgba(124,92,255,.22);background:rgba(255,255,255,.04);color:#c4b5fd;border-radius:999px;padding:6px 13px;font-size:12px;font-weight:600;cursor:pointer;transition:all .2s}
  .hi-chip:hover{border-color:rgba(124,92,255,.5)}
  .hi-chip.on{background:rgba(124,92,255,.22);border-color:rgba(124,92,255,.6);color:#fff}
  .hi-in{background:#05040a;border:1px solid rgba(124,92,255,.25);color:#e9e3ff;border-radius:12px;padding:8px 11px;font-size:13px;outline:0;color-scheme:dark}
  .hi-in:focus{border-color:#7c5cff}
  .hi-lbl{font-size:11px;color:rgba(196,181,253,.55)}
  .hi-sum{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px;padding:14px 22px 6px}
  .hi-card{border:1px solid rgba(124,92,255,.15);background:rgba(255,255,255,.03);border-radius:14px;padding:10px 12px}
  .hi-card small{display:block;font-size:11px;color:rgba(196,181,253,.6)}
  .hi-card b{font-size:20px;font-weight:800;font-family:ui-monospace,monospace}
  .hi-list{flex:1;min-height:120px;overflow:auto;padding:6px 22px 10px;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
  .hi-tr{display:grid;grid-template-columns:78px 1fr 76px;gap:10px;align-items:center;padding:9px 0;border-bottom:1px solid rgba(124,92,255,.1);font-size:13px;color:#e9e3ff;content-visibility:auto;contain-intrinsic-size:auto 52px}
  .hi-tr .f{font-family:ui-monospace,monospace;font-size:12px;color:rgba(196,181,253,.7)}
  .hi-tr .p b{font-weight:700}
  .hi-tr .p small{display:block;font-size:11px;color:rgba(196,181,253,.55);margin-top:1px}
  .hi-tr .q{text-align:right;font-family:ui-monospace,monospace;font-weight:800}
  .hi-vacio{padding:34px 0;text-align:center;font-size:13px;color:rgba(196,181,253,.55)}
  .hi-foot{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;align-items:center;padding:14px 22px 20px;border-top:1px solid rgba(124,92,255,.14)}
  .hi-foot .n{margin-right:auto;font-size:12px;color:rgba(196,181,253,.6)}
  .hi-btn{border-radius:12px;padding:9px 16px;font-size:13px;font-weight:700;cursor:pointer;border:1px solid rgba(124,92,255,.3);background:rgba(255,255,255,.05);color:#d8ccff;transition:all .2s}
  .hi-btn:hover{background:rgba(124,92,255,.18)}
  .hi-btn.main{background:#6d4cf0;border-color:#6d4cf0;color:#fff}
  .hi-btn.main:hover{background:#7c5cff}
  .hi-btn:disabled{opacity:.45;cursor:default}
  #btn-historial-inv .hi-ic{display:inline-flex}
  @media(max-width:560px){.hi-sum{grid-template-columns:1fr 1fr}.hi-card b{font-size:16px}.hi-tr{grid-template-columns:62px 1fr 48px}}
  @media (prefers-reduced-motion:reduce){#hi-overlay,.hi-box{transition:none}}`;
  document.head.appendChild(s);
}

function crearModal() {
  if (overlay) return;
  estilos();
  overlay = document.createElement("div");
  overlay.id = "hi-overlay";
  overlay.innerHTML = `
  <div class="hi-box" role="dialog" aria-modal="true" aria-labelledby="hi-tit">
    <div class="hi-head"><h3 id="hi-tit">Historial de inventario</h3><button type="button" class="hi-x" data-hi-x aria-label="Cerrar">✕</button></div>
    <p class="hi-sub">Ingresos, dañados y producción de todos tus productos, lo que hace el personal desde la pantalla de Producción y el libro de stock (cada venta, ajuste y cambio, que nadie puede borrar). Filtra por fechas y descarga el reporte.</p>
    <div class="hi-ctl">
      <div class="hi-row" id="hi-tipos">
        <button type="button" class="hi-chip on" data-tipo="todos">Todo</button>
        <button type="button" class="hi-chip" data-tipo="ingreso">Ingresos</button>
        <button type="button" class="hi-chip" data-tipo="danado">Dañados</button>
        <button type="button" class="hi-chip" data-tipo="produccion">Producción</button>
        <button type="button" class="hi-chip" data-tipo="panel">Panel de producción</button>
        <button type="button" class="hi-chip" data-tipo="libro">Libro de stock</button>
      </div>
      <div class="hi-row" id="hi-rangos">
        <button type="button" class="hi-chip on" data-r="todo">Todo el tiempo</button>
        <button type="button" class="hi-chip" data-r="hoy">Hoy</button>
        <button type="button" class="hi-chip" data-r="7">7 días</button>
        <button type="button" class="hi-chip" data-r="30">30 días</button>
        <button type="button" class="hi-chip" data-r="mes">Este mes</button>
      </div>
      <div class="hi-row">
        <span class="hi-lbl">Desde</span><input type="date" class="hi-in" id="hi-desde">
        <span class="hi-lbl">Hasta</span><input type="date" class="hi-in" id="hi-hasta">
        <input type="search" class="hi-in" id="hi-q" placeholder="Buscar producto…" style="flex:1;min-width:140px" maxlength="60">
      </div>
    </div>
    <div class="hi-sum" id="hi-sum"></div>
    <div class="hi-list" id="hi-list"></div>
    <div class="hi-foot">
      <span class="n" id="hi-n"></span>
      <button type="button" class="hi-btn" data-hi-ref>Actualizar</button>
      <button type="button" class="hi-btn" data-hi-exp="excel">Excel</button>
      <button type="button" class="hi-btn main" data-hi-exp="pdf">PDF</button>
    </div>
  </div>`;
  document.body.appendChild(overlay);

  const $ = (id) => overlay.querySelector("#" + id);
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay || e.target.closest("[data-hi-x]")) return cerrar();
    const t = e.target.closest("[data-tipo]");
    if (t) {
      tipoSel = t.dataset.tipo;
      overlay.querySelectorAll("[data-tipo]").forEach((b) => b.classList.toggle("on", b === t));
      return pintar();
    }
    const r = e.target.closest("[data-r]");
    if (r) {
      [desde, hasta] = rango(r.dataset.r);
      $("hi-desde").value = desde;
      $("hi-hasta").value = hasta;
      overlay.querySelectorAll("[data-r]").forEach((b) => b.classList.toggle("on", b === r));
      return pintar();
    }
    if (e.target.closest("[data-hi-ref]")) return abrirDatos(true);
    const x = e.target.closest("[data-hi-exp]");
    if (x) return exportar(x.dataset.hiExp, x);
  });
  const manual = () => {
    desde = $("hi-desde").value;
    hasta = $("hi-hasta").value;
    overlay.querySelectorAll("[data-r]").forEach((b) => b.classList.remove("on"));
    pintar();
  };
  $("hi-desde").addEventListener("change", manual);
  $("hi-hasta").addEventListener("change", manual);
  let t0;
  $("hi-q").addEventListener("input", (e) => {
    clearTimeout(t0);
    t0 = setTimeout(() => { busca = e.target.value; pintar(); }, 220);
  });
  addEventListener("keydown", (e) => { if (e.key === "Escape" && overlay.classList.contains("show")) cerrar(); });
}

function pintar() {
  if (!overlay) return;
  const l = filtrados();
  const $ = (id) => overlay.querySelector("#" + id);
  $("hi-sum").innerHTML = ["ingreso", "danado", "produccion"]
    .map((t) => `<div class="hi-card"><small>${TIPOS[t].nombre}</small><b style="color:${TIPOS[t].color}">${TIPOS[t].signo}${suma(l, t)}</b></div>`)
    .join("") +
    `<div class="hi-card"><small>Panel de producción</small><b style="color:${TIPOS.panel.color}">${l.filter((r) => r.tipo === "panel").length}<span style="font-size:11px;font-weight:600;color:rgba(196,181,253,.6)"> mov.</span></b></div>` +
    `<div class="hi-card"><small>Libro de stock</small><b style="color:${TIPOS.libro.color}">${l.filter((r) => r.tipo === "libro").length}<span style="font-size:11px;font-weight:600;color:rgba(196,181,253,.6)"> mov.</span></b></div>`;
  $("hi-n").textContent = cargando ? "Cargando…" : `${l.length} movimiento${l.length === 1 ? "" : "s"}`;
  const VIS = 80;
  $("hi-list").innerHTML = cargando
    ? '<div class="hi-vacio">Leyendo tus productos…</div>'
    : l.length
      ? l.slice(0, VIS).map((r) => `<div class="hi-tr"><span class="f">${fmtFecha(r.fecha)}</span>
          <span class="p"><b>${esc(r.producto)}</b><small>${TIPOS[r.tipo].nombre} · ${esc(r.categoria)}${r.detalle ? " · " + esc(r.detalle) : ""}</small></span>
          <span class="q" style="color:${r.edicion ? "#fbbf24" : TIPOS[r.tipo].color}">${r.cambio ? esc(r.cambio) : TIPOS[r.tipo].signo + r.cantidad}</span></div>`).join("") +
        (l.length > VIS ? `<div class="hi-vacio">Se muestran los ${VIS} más recientes. El reporte descargado incluye los ${l.length}.</div>` : "")
      : '<div class="hi-vacio">No hay movimientos con estos filtros.</div>';
  overlay.querySelectorAll("[data-hi-exp]").forEach((b) => (b.disabled = cargando || !l.length));
}

async function abrirDatos(forzar) {
  if (cargando) return;
  if (cargado && !forzar) return pintar();
  cargando = true;
  pintar();
  try {
    todos = await leerTodo();
    cargado = true;
  } catch (e) {
    console.error(e);
    toast("No se pudo leer el historial. Revisa tu conexión.", "error");
  }
  cargando = false;
  pintar();
}

function abrir() {
  crearModal();
  const menu = document.getElementById("panel-actions-menu");
  if (menu && !menu.classList.contains("hidden")) document.getElementById("btn-acciones-toggle")?.click();
  requestAnimationFrame(() => overlay.classList.add("show"));
  setTimeout(() => abrirDatos(true), 120);
}
function cerrar() {
  overlay?.classList.remove("show");
}

/* ---------- Exportar ---------- */
function periodoTxt() {
  if (!desde && !hasta) return "Todo el tiempo";
  return `${desde ? fmtFecha(desde) : "inicio"} al ${hasta ? fmtFecha(hasta) : fmtFecha(hoyLima())}`;
}
const COLS = ["Fecha", "Tipo", "Producto", "Categoría", "Cantidad", "Detalle"];
const fila = (r) => [fmtFecha(r.fecha), TIPOS[r.tipo].nombre, r.producto, r.categoria, (r.tipo === "danado" ? -r.cantidad : r.cantidad), r.detalle];
const nombreArchivo = () => `geinz_historial_inventario_${desde || "inicio"}_${hasta || hoyLima()}`;

async function exportar(formato, btn) {
  const l = filtrados();
  if (!l.length) return toast("No hay movimientos para descargar.", "error");
  const txt = btn.textContent;
  btn.disabled = true;
  btn.textContent = "Preparando…";
  try {
    if (formato === "excel") {
      if (!window.XLSX) await cargarScript(XLSX_URL);
      const X = window.XLSX;
      const wb = X.utils.book_new();
      const resumen = [
        ["Geinz · Historial de inventario", ""],
        ["Período", periodoTxt()],
        ["Tipo", tipoSel === "todos" ? "Todo" : TIPOS[tipoSel].nombre],
        ["", ""],
        ["Ingresos (unidades)", suma(l, "ingreso")],
        ["Dañados (unidades)", suma(l, "danado")],
        ["Producción (unidades)", suma(l, "produccion")],
        ["Movimientos del panel de producción", l.filter((r) => r.tipo === "panel").length],
        ["Movimientos del libro de stock", l.filter((r) => r.tipo === "libro").length],
      ];
      const w0 = X.utils.aoa_to_sheet(resumen);
      w0["!cols"] = [{ wch: 34 }, { wch: 30 }];
      X.utils.book_append_sheet(wb, w0, "Resumen");
      const w1 = X.utils.aoa_to_sheet([COLS, ...l.map(fila)]);
      w1["!cols"] = [{ wch: 12 }, { wch: 12 }, { wch: 32 }, { wch: 22 }, { wch: 10 }, { wch: 46 }];
      X.utils.book_append_sheet(wb, w1, "Movimientos");
      ["ingreso", "danado", "produccion", "panel", "libro"].forEach((t) => {
        const sub = l.filter((r) => r.tipo === t);
        if (!sub.length) return;
        const w = X.utils.aoa_to_sheet([COLS, ...sub.map(fila)]);
        w["!cols"] = w1["!cols"];
        X.utils.book_append_sheet(wb, w, TIPOS[t].nombre);
      });
      X.writeFile(wb, nombreArchivo() + ".xlsx");
    } else {
      if (!window.jspdf) await cargarScript(JSPDF_URL);
      if (!window.jspdf.jsPDF.API.autoTable) await cargarScript(AUTOTABLE_URL);
      const doc = new window.jspdf.jsPDF({ orientation: "landscape", unit: "pt" });
      doc.setFont("helvetica", "bold");
      doc.setFontSize(16);
      doc.setTextColor(109, 76, 240);
      doc.text("Geinz", 40, 40);
      doc.setTextColor(20, 20, 20);
      doc.text("Historial de inventario", 92, 40);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.setTextColor(90, 90, 90);
      doc.text(`Período: ${periodoTxt()}   ·   Ingresos +${suma(l, "ingreso")}   ·   Dañados −${suma(l, "danado")}   ·   Producción +${suma(l, "produccion")}   ·   Panel de producción ${l.filter((r) => r.tipo === "panel").length} mov.`, 40, 58);
      doc.autoTable({
        head: [COLS],
        body: l.map(fila),
        startY: 72,
        styles: { font: "helvetica", fontSize: 8.5, cellPadding: 4, textColor: [30, 30, 30], overflow: "linebreak" },
        headStyles: { fillColor: [109, 76, 240], textColor: [255, 255, 255], fontStyle: "bold" },
        alternateRowStyles: { fillColor: [245, 242, 255] },
        columnStyles: { 4: { halign: "right", cellWidth: 55 }, 0: { cellWidth: 62 }, 1: { cellWidth: 70 } },
        margin: { left: 40, right: 40 },
        didDrawPage: () => {
          doc.setFontSize(8);
          doc.setTextColor(140, 140, 140);
          doc.text("Generado con Geinz", 40, doc.internal.pageSize.getHeight() - 18);
        },
      });
      doc.save(nombreArchivo() + ".pdf");
    }
    toast("Reporte descargado.");
  } catch (e) {
    console.error(e);
    toast("No se pudo generar el archivo.", "error");
  }
  btn.textContent = txt;
  btn.disabled = false;
}

/* ---------- Botón en el menú «Agregar», arriba de «Importar productos» ---------- */
function montarBoton() {
  const menu = document.getElementById("panel-actions-menu");
  if (!menu) return;
  let btn = document.getElementById("btn-historial-inv");
  if (!btn) {
    btn = document.createElement("button");
    btn.id = "btn-historial-inv";
    btn.type = "button";
    btn.className = "panel-actions-item";
    btn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/><path d="M12 7v5l3 2"/></svg><span>Historial de inventario</span>`;
    btn.addEventListener("click", abrir);
  }
  const imp = document.getElementById("btn-importar-productos");
  if (imp) {
    if (btn.nextElementSibling !== imp) menu.insertBefore(btn, imp);
  } else if (btn.parentNode !== menu) menu.appendChild(btn);
}
montarBoton();
// El importador se inyecta después: se vuelve a acomodar para quedar siempre encima
new MutationObserver(montarBoton).observe(document.getElementById("panel-actions-menu") || document.body, { childList: true });

export { abrir as abrirHistorialInventario };
