// Menú por fecha: una categoría (ej. «Menú del día») se divide en días.
// Cada plato es un producto normal con el campo `menuFecha` ("AAAA-MM-DD") y sus
// porciones son su `stock`, así que las ventas (pedidos, mesas, tienda) las
// descuentan solas como cualquier stock. Los platos sin fecha se ven todos los días.
// No hace lecturas extra: trabaja con los productos que la categoría ya cargó.
import { updateDoc, doc, increment, runTransaction } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { db } from "../../db/db.js";
import { escribirEnTx, filasPorDiferencia } from "../../sesion/libro_stock.js";
import { categoriasRef, localidad, productosRef, tiendaId } from "./01-rendimiento-css-anti-lag-y-anti-parpadeo.js";
import { toast } from "./04-super-avanzado-costo-por-variante.js";
import { askConfirm } from "./05-codigo-numerico-escaner.js";
import { eliminarProducto } from "./11-c-mayusculas-minusculas-a-toda-la-catego.js";
import { hoyLima } from "./19-ingresos-inventario.js";
import { ico } from "./00-iconos.js";

const $ = (id) => document.getElementById(id);

/* ---------- fechas ---------- */
function etiquetaDia(iso) {
  const d = new Date(iso + "T12:00:00Z");
  const txt = d.toLocaleDateString("es-PE", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
  const t = txt.replace(/\./g, "").replace(",", "");
  return t.charAt(0).toUpperCase() + t.slice(1);
}
const DIAS_CORTOS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
/** Lunes de la semana de esa fecha (AAAA-MM-DD). */
function lunesDe(iso) {
  const dow = new Date(iso + "T12:00:00Z").getUTCDay(); // 0=domingo
  return sumarDias(iso, dow === 0 ? -6 : 1 - dow);
}
function semanaDe(iso) {
  const lun = lunesDe(iso);
  return Array.from({ length: 7 }, (_, i) => sumarDias(lun, i));
}
function textoSemana(dias) {
  const a = etiquetaDia(dias[0]).split(" ").slice(1).join(" ");
  const b = etiquetaDia(dias[6]).split(" ").slice(1).join(" ");
  return `${a} – ${b}`;
}
function sumarDias(iso, n) {
  const d = new Date(iso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/* ---------- estilos (se inyectan solos) ---------- */
(() => {
  if ($("menu-fecha-css")) return;
  const st = document.createElement("style");
  st.id = "menu-fecha-css";
  st.textContent = `
  .producto-card.menu-otro-dia{display:none!important}
  .menu-dias-bar{display:flex;flex-direction:column;gap:10px;margin:-6px 0 18px}
  .menu-dias-bar.hidden{display:none}
  .menu-dias-chips{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;padding-bottom:2px}
  .menu-dias-chips::-webkit-scrollbar{display:none}
  .menu-dia-chip{flex:none;display:flex;flex-direction:column;align-items:flex-start;gap:2px;padding:8px 12px;border-radius:12px;
    border:1px solid rgba(255,255,255,.08);background:#000;color:#c4b5fd;cursor:pointer;font-size:12.5px;font-weight:600}
  .menu-dia-chip small{font-family:"JetBrains Mono",monospace;font-size:10.5px;font-weight:500;color:rgba(196,181,253,.55)}
  .menu-dia-chip.pasado{opacity:.55}
  .menu-dia-chip.hoy{border-color:rgba(52,211,153,.35)}
  .menu-dia-chip.activo{background:#7c3aed;border-color:#7c3aed;color:#fff;opacity:1}
  .menu-dia-chip.activo small{color:rgba(255,255,255,.8)}
  .menu-dias-chips .menu-dia-chip{min-width:92px}
  .menu-semana-nav{display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:600;color:#ddd6fe}
  .menu-semana-nav button{width:30px;height:30px;border-radius:50%;border:1px solid rgba(255,255,255,.1);background:#000;color:#c4b5fd;font-size:17px;line-height:1;cursor:pointer}
  .menu-semana-nav button:active{transform:scale(.92)}
  .menu-semana-nav .menu-ir-hoy{width:auto;height:auto;padding:5px 12px;border-radius:99px;font-size:11.5px;font-weight:600;background:rgba(52,211,153,.12);color:#6ee7b7;border-color:rgba(52,211,153,.3)}
  .menu-dias-modal{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}
  .menu-dias-modal button{flex:1 0 auto;min-width:44px;padding:7px 6px;border-radius:10px;border:1px solid rgba(255,255,255,.08);background:#1d1d22;color:#c4b5fd;font:inherit;font-size:11.5px;font-weight:600;cursor:pointer;line-height:1.2}
  .menu-dias-modal button small{display:block;font-size:10px;font-weight:500;opacity:.7}
  .menu-dias-modal button.activo{background:#7c4dff;border-color:#7c4dff;color:#fff}
  .menu-dias-modal button.pasado{opacity:.5}
  .menu-dias-modal .nav{flex:0 0 auto;min-width:34px;font-size:15px}
  .menu-dias-info{display:flex;flex-wrap:wrap;align-items:center;gap:8px;font-size:12px;color:rgba(196,181,253,.65)}
  .menu-dias-info b{color:#fff}
  .menu-dias-info button{border:0;border-radius:99px;padding:5px 12px;font:inherit;font-size:11.5px;font-weight:600;cursor:pointer}
  .menu-btn-limpiar{background:rgba(244,63,94,.12);color:#fda4af}
  .menu-fecha-input{position:absolute;opacity:0;pointer-events:none;width:1px;height:1px}
  .btn-menu-fecha.on{background:rgba(124,58,237,.55)!important;color:#fff!important;border-color:#8b5cf6!important}
  .pc-menu-vender{display:inline-flex;align-items:center;gap:4px;padding:4px 9px;border-radius:8px;font-family:"JetBrains Mono",monospace;
    font-size:11px;font-weight:700;color:#fde68a;background:rgba(180,83,9,.25);border:1px solid rgba(251,191,36,.25);cursor:pointer}
  .pc-menu-vender:active{transform:scale(.95)}
  .pc-menu-vender:disabled{opacity:.4;cursor:default}
  body[data-vista="pequeno"] .pc-menu-vender{padding:3px 6px;font-size:10px}`;
  document.head.appendChild(st);
})();

/* ---------- categoría ---------- */
function esMenu(seccion) {
  return seccion?._catData?.menuPorFecha === true;
}

/** Se llama al final de renderCategoriaShell (cada vez que cambia la categoría). */
function prepararSeccionMenu(seccion, categoriaId) {
  const B =
    "inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-center leading-tight border active:scale-95";
  let btn = seccion.querySelector(".btn-menu-fecha");
  if (!btn) {
    btn = document.createElement("button");
    btn.type = "button";
    btn.className = `btn-menu-fecha ${B} text-violet-200 bg-violet-950/40 hover:bg-violet-900/50 border-violet-800/30`;
    btn.innerHTML = `${ico("calendario")} <span>Menú por fecha</span>`;
    btn.addEventListener("click", () => alternarMenu(seccion, categoriaId));
    const acciones = seccion.querySelector(".categoria-actions");
    acciones.insertBefore(btn, acciones.querySelector(".btn-add-producto"));

    const bar = document.createElement("div");
    bar.className = "menu-dias-bar hidden";
    seccion.querySelector(".categoria-head").after(bar);
    bar.addEventListener("click", (e) => clickBarra(e, seccion, categoriaId));
  }
  const on = esMenu(seccion);
  btn.classList.toggle("on", on);
  btn.querySelector("span").textContent = on ? "Menú por fecha: sí" : "Menú por fecha";
  if (on && !seccion.dataset.menuDia) seccion.dataset.menuDia = hoyLima();
  refrescarMenu(seccion);
}

async function alternarMenu(seccion, categoriaId) {
  const activar = !esMenu(seccion);
  const hacer = async () => {
    await updateDoc(doc(categoriasRef, categoriaId), { menuPorFecha: activar });
    toast(activar ? "Ahora puedes separar los platos por día." : "Menú por fecha desactivado.");
  };
  if (activar) {
    try {
      await hacer();
    } catch (err) {
      console.error(err);
      toast("No se pudo activar el menú por fecha.", "error");
    }
  } else {
    askConfirm(
      "¿Desactivar menú por fecha?",
      "Los platos no se borran, pero se mostrarán todos juntos y los clientes seguirán viendo solo los del día.",
      hacer,
    );
  }
}

/** Recalcula los chips de días y oculta los platos de otros días. */
function refrescarMenu(seccion) {
  if (!seccion) return;
  const bar = seccion.querySelector(".menu-dias-bar");
  const cards = [...seccion.querySelectorAll(".productos-grid .producto-card")];
  if (!esMenu(seccion)) {
    bar?.classList.add("hidden");
    cards.forEach((c) => c.classList.remove("menu-otro-dia"));
    return;
  }
  const hoy = hoyLima();
  const sel = seccion.dataset.menuDia || hoy;

  const porDia = new Map(); // fecha -> {platos, porciones}
  cards.forEach((c) => {
    const f = c.dataset.menuFecha;
    c.classList.toggle("menu-otro-dia", !!f && f !== sel);
    if (!f) return;
    const r = porDia.get(f) || { platos: 0, porciones: 0, hayPorciones: false };
    r.platos++;
    if (c.dataset.stock !== "") {
      r.porciones += Number(c.dataset.stock) || 0;
      r.hayPorciones = true;
    }
    porDia.set(f, r);
  });

  const pasados = [...porDia.keys()].filter((f) => f < hoy);
  const platosPasados = pasados.reduce((n, f) => n + porDia.get(f).platos, 0);
  const semana = semanaDe(sel); // lunes a domingo de la semana del día elegido

  const chip = (f, i) => {
    const r = porDia.get(f);
    const num = Number(f.slice(8, 10));
    const nombre = f === hoy ? `Hoy · ${DIAS_CORTOS[i]} ${num}` : `${DIAS_CORTOS[i]} ${num}`;
    const sub = r
      ? `${r.platos} plato${r.platos === 1 ? "" : "s"}${r.hayPorciones ? ` · ${r.porciones} porc.` : ""}`
      : "sin platos";
    const cls = ["menu-dia-chip", f === sel && "activo", f === hoy && "hoy", f < hoy && "pasado"].filter(Boolean).join(" ");
    return `<button type="button" class="${cls}" data-menu-dia="${f}">${nombre}<small>${sub}</small></button>`;
  };

  const r = porDia.get(sel);
  const enEstaSemana = semana.includes(hoy);
  bar.classList.remove("hidden");
  bar.innerHTML = `
    <div class="menu-semana-nav">
      <button type="button" data-menu-semana="-7" title="Semana anterior">‹</button>
      <span>Semana ${textoSemana(semana)}</span>
      <button type="button" data-menu-semana="7" title="Semana siguiente">›</button>
      ${enEstaSemana ? "" : `<button type="button" class="menu-ir-hoy" data-menu-dia="${hoy}">Ir a hoy</button>`}
    </div>
    <div class="menu-dias-chips">
      ${semana.map(chip).join("")}
    </div>
    <div class="menu-dias-info">
      <span>Mostrando <b>${sel === hoy ? "hoy" : etiquetaDia(sel)}</b>${r ? ` · ${r.platos} plato${r.platos === 1 ? "" : "s"}` : " · aún sin platos: usa «Nuevo producto»"}.
      La tienda online solo muestra los de hoy; en pedidos en vivo se ven todos.</span>
      ${pasados.length ? `<button type="button" class="menu-btn-limpiar" data-menu-limpiar>Borrar días pasados (${platosPasados})</button>` : ""}
    </div>`;
}

function clickBarra(e, seccion, categoriaId) {
  const dia = e.target.closest("button[data-menu-dia]"); // solo botones: la sección también tiene data-menu-dia
  if (dia) {
    seccion.dataset.menuDia = dia.dataset.menuDia;
    refrescarMenu(seccion);
    return;
  }
  const nav = e.target.closest("[data-menu-semana]");
  if (nav) {
    seccion.dataset.menuDia = sumarDias(seccion.dataset.menuDia || hoyLima(), Number(nav.dataset.menuSemana));
    refrescarMenu(seccion);
    return;
  }
  if (e.target.closest("[data-menu-limpiar]")) borrarDiasPasados(seccion, categoriaId);
}

function borrarDiasPasados(seccion, categoriaId) {
  const hoy = hoyLima();
  const viejos = [...seccion.querySelectorAll(".productos-grid .producto-card")].filter(
    (c) => c.dataset.menuFecha && c.dataset.menuFecha < hoy && c._menuData,
  );
  if (!viejos.length) return;
  askConfirm(
    "¿Borrar días pasados?",
    `Se eliminarán ${viejos.length} plato(s) de días anteriores a hoy, con sus fotos. Esto no se puede deshacer. Así la tienda carga más rápido y gasta menos.`,
    async () => {
      for (const c of viejos) {
        const d = c._menuData;
        await eliminarProducto(categoriaId, c._menuId, d.nombre, d.imagenes || []);
      }
    },
  );
}

/* ---------- tarjeta ---------- */
/** Se llama desde renderProductoCard: marca el día del plato y agrega «−1 vendida». */
function marcarCardMenu(card, categoriaId, productoId, data) {
  card._menuData = data;
  card._menuId = productoId;
  card.dataset.menuFecha = data.menuFecha || "";
  if (!data.menuFecha || typeof data.stock !== "number") return null;
  const b = document.createElement("button");
  b.type = "button";
  b.className = "pc-menu-vender";
  b.title = "Vendida fuera del sistema: resta 1 porción";
  b.textContent = "−1 porción";
  b.disabled = data.stock <= 0;
  b.addEventListener("click", async (e) => {
    e.stopPropagation();
    if (b.disabled) return;
    b.disabled = true;
    try {
      const ref = doc(productosRef(categoriaId), productoId);
      const ctx = { localidad, tiendaId };
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists()) return;
        const d = snap.data();
        if (typeof d.stock !== "number" || d.stock <= 0) return;
        const cambios = { stock: d.stock - 1 };
        if (cambios.stock <= 0 && d.autoDesactivar) cambios.disponible = false;
        tx.update(ref, cambios);
        escribirEnTx(
          tx,
          ctx,
          filasPorDiferencia(ctx, d, { ...d, ...cambios }, {
            tipo: "porcion_menu",
            productoId,
            categoriaId,
            producto: d.nombre,
            motivo: "Vendida fuera del sistema (−1 porción)",
          }),
        );
      });
    } catch (err) {
      console.error(err);
      b.disabled = false;
      toast("No se pudo descontar la porción.", "error");
    }
  });
  return b;
}

/* ---------- modal del producto ---------- */
function seccionDe(categoriaId) {
  return $("cat-" + categoriaId);
}

let menuModalActivo = false;

/** Muestra/oculta «Día del menú» y «Porciones» en el modal. data = null si es nuevo. */
function prepararModalMenu(categoriaId, data) {
  const wrap = $("wrap-menu-fecha");
  if (!wrap) return;
  const seccion = seccionDe(categoriaId);
  menuModalActivo = esMenu(seccion) || !!data?.menuFecha;
  wrap.classList.toggle("hidden", !menuModalActivo);
  if (!menuModalActivo) return;
  $("input-prod-menu-fecha").value = data
    ? data.menuFecha || ""
    : seccion?.dataset.menuDia || hoyLima();
  $("input-prod-menu-porciones").value = $("input-prod-stock").value;
  pintarDiasModal();
  if (!data) $("input-prod-auto-desactivar").checked = true; // al llegar a 0 se apaga solo
}

/** Los 7 días de la semana debajo de «Día del menú» para elegir con un toque. */
let semanaModal = null; // lunes de la semana que se ve en el modal
function pintarDiasModal(lunes) {
  const inp = $("input-prod-menu-fecha");
  let box = $("menu-dias-modal");
  if (!box) {
    box = document.createElement("div");
    box.id = "menu-dias-modal";
    box.className = "menu-dias-modal";
    $("wrap-menu-fecha").querySelector(".pm-grid2").after(box);
    box.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.nav) return pintarDiasModal(sumarDias(semanaModal, Number(b.dataset.nav)));
      inp.value = b.dataset.dia;
      pintarDiasModal(semanaModal);
    });
    inp.addEventListener("change", () => pintarDiasModal());
  }
  const hoy = hoyLima();
  semanaModal = lunes || lunesDe(inp.value || hoy);
  const dias = Array.from({ length: 7 }, (_, i) => sumarDias(semanaModal, i));
  box.innerHTML =
    `<button type="button" class="nav" data-nav="-7" title="Semana anterior">‹</button>` +
    dias
      .map((f, i) => {
        const cls = [f === inp.value && "activo", f < hoy && "pasado"].filter(Boolean).join(" ");
        return `<button type="button" class="${cls}" data-dia="${f}">${f === hoy ? "Hoy" : DIAS_CORTOS[i]}<small>${Number(f.slice(8, 10))}</small></button>`;
      })
      .join("") +
    `<button type="button" class="nav" data-nav="7" title="Semana siguiente">›</button>`;
}

/** Campo extra para guardar ({} si la categoría no usa menú por fecha). */
function menuParaGuardar() {
  if (!menuModalActivo) return {};
  return { menuFecha: $("input-prod-menu-fecha").value || null };
}

// Porciones <-> stock (es el mismo número)
$("input-prod-menu-porciones")?.addEventListener("input", (e) => {
  const st = $("input-prod-stock");
  st.value = e.target.value;
  st.dispatchEvent(new Event("input", { bubbles: true }));
});
$("input-prod-stock")?.addEventListener("input", (e) => {
  const p = $("input-prod-menu-porciones");
  if (p && document.activeElement !== p) p.value = e.target.value;
});

export { prepararSeccionMenu, refrescarMenu, marcarCardMenu, prepararModalMenu, menuParaGuardar };
