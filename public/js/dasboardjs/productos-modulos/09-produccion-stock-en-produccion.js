// Producción: stock + en producción  (líneas 2456-2669 del original)
import {
  getDocs,
  writeBatch,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { db } from "../../db/db.js";
import { compartido } from "./00-variables-compartidas.js";
import "./08-productos.js"; // fija el orden de carga
import {
  PLAN_PRODUCTOS,
  productosRef,
} from "./01-rendimiento-css-anti-lag-y-anti-parpadeo.js";
import { calcRecetaUI } from "./03-detalle-de-precios-y-presets-de-vaso.js";
import {
  renderRecVariantes,
  toast,
} from "./04-super-avanzado-costo-por-variante.js";
import {
  activarTabProducto,
  closeOverlay,
  openOverlay,
} from "./05-codigo-numerico-escaner.js";
import { sincronizarProductoEnCarritoPerfil } from "./07-carrito-de-perfil.js";
import {
  aplicarCaso,
  renderCondiciones,
  renderImgDropSlots,
  validarConsistenciaStock,
} from "./08-productos.js";
import { cerrarSeccionesAvanzado } from "./11-c-mayusculas-minusculas-a-toda-la-catego.js";
import { ico } from "./00-iconos.js";
/* ---------------- Producción: stock + en producción ---------------- */
function pintarResumenProduccion() {
  const box = document.getElementById("produccion-resumen");
  if (!box) return;
  const sRaw = document.getElementById("input-prod-stock").value;
  const pRaw = document.getElementById("input-prod-produccion").value;
  if (sRaw === "" && pRaw === "") {
    box.classList.add("hidden");
    return;
  }
  const s = Math.max(0, parseInt(sRaw, 10) || 0);
  const p = Math.max(0, parseInt(pRaw, 10) || 0);
  box.innerHTML = `${ico("stock")} En stock: <b>${s}</b> + ${ico("produccion")} En producción: <b>${p}</b> = <b>${s + p}</b> en total`;
  box.classList.remove("hidden");
}

["input-prod-stock", "input-prod-produccion"].forEach((id) =>
  document
    .getElementById(id)
    .addEventListener("input", pintarResumenProduccion),
);

document.getElementById("btn-prod-mover").addEventListener("click", () => {
  const prodIn = document.getElementById("input-prod-produccion");
  const stockIn = document.getElementById("input-prod-stock");
  const moverIn = document.getElementById("input-prod-mover");
  const prod = parseInt(prodIn.value, 10) || 0;
  const cant = parseInt(moverIn.value, 10) || 0;
  if (cant <= 0) return toast("Escribe cuántas unidades salieron.", "error");
  if (cant > prod) return toast(`Solo hay ${prod} en producción.`, "error");
  prodIn.value = prod - cant;
  stockIn.value = (parseInt(stockIn.value, 10) || 0) + cant;
  moverIn.value = "";
  // Queda registrado con la fecha de hoy en el historial de ingresos
  compartido.registrarIngreso?.({ cantidad: cant, nota: "De producción" });
  // …y en el historial de producción (qué lote salió y cuándo)
  compartido.marcarProduccionAStock?.(cant);
  validarConsistenciaStock();
  pintarResumenProduccion();
  toast(`${cant} pasaron a stock. Pulsa «Guardar cambios» para confirmar.`);
});
document.getElementById("btn-moldes-usar").addEventListener("click", () => {
  const moldes =
    parseInt(document.getElementById("input-moldes").value, 10) || 0;
  const tajadas =
    parseInt(document.getElementById("input-tajadas-molde").value, 10) || 0;
  if (moldes <= 0 || tajadas <= 0)
    return toast("Escribe los moldes y las tajadas por molde.", "error");
  // Se suma a lo que ya está en producción y queda registrado con la fecha de hoy
  const total = moldes * tajadas;
  compartido.registrarProduccion?.({
    cantidad: total,
    nota: `${moldes} molde${moldes === 1 ? "" : "s"} × ${tajadas}`,
  });
  const aStock = compartido.sumarProduccionOAStock?.(total);
  validarConsistenciaStock();
  pintarResumenProduccion();
  toast(
    aStock
      ? `${total} tajadas pasaron directo a stock. Pulsa «Guardar cambios».`
      : `${total} tajadas puestas en producción. Pulsa «Guardar cambios».`,
  );
});

// Escribir a mano en «En producción» con el automático activo: lo que se sube pasa solo a stock
// 3 segundos después de dejar de escribir (también al salir del campo, con Enter o al guardar).
{
  const DELAY_AUTO_MS = 3000;
  const prodIn = document.getElementById("input-prod-produccion");
  const aviso = document.getElementById("auto-stock-aviso");
  let previo = parseInt(prodIn.value, 10) || 0;
  let timer = null;
  const autoActivo = () => !!document.getElementById("input-prod-auto-stock")?.checked;
  const cancelar = () => {
    clearTimeout(timer);
    timer = null;
    aviso?.classList.add("hidden");
  };
  const aplicarAuto = () => {
    cancelar();
    const nuevo = parseInt(prodIn.value, 10) || 0;
    const delta = nuevo - previo;
    if (!autoActivo() || delta <= 0) {
      previo = nuevo;
      return;
    }
    // Lo anterior se queda en producción; solo lo nuevo pasa a stock
    prodIn.value = previo || "";
    compartido.registrarProduccion?.({ cantidad: delta, nota: "Directo a stock" });
    compartido.sumarProduccionOAStock?.(delta);
    validarConsistenciaStock();
    pintarResumenProduccion();
    toast(`${delta} pasaron directo a stock. Pulsa «Guardar cambios» para confirmar.`);
  };
  prodIn.addEventListener("focus", () => {
    if (!timer) previo = parseInt(prodIn.value, 10) || 0;
  });
  prodIn.addEventListener("input", (e) => {
    if (!e.isTrusted) return; // ignora los cambios hechos por código
    cancelar();
    if (!autoActivo()) return;
    if ((parseInt(prodIn.value, 10) || 0) > previo) {
      aviso?.classList.remove("hidden");
      timer = setTimeout(aplicarAuto, DELAY_AUTO_MS);
    }
  });
  prodIn.addEventListener("change", aplicarAuto);
  prodIn.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      aplicarAuto();
    }
  });
  // Si se apaga el switch a medias, no se pasa nada
  document.getElementById("input-prod-auto-stock")?.addEventListener("change", () => {
    if (!autoActivo()) {
      cancelar();
      previo = parseInt(prodIn.value, 10) || 0;
    }
  });
  const form = document.getElementById("form-producto");
  // Al guardar, lo pendiente pasa a stock antes de leer el formulario
  form.addEventListener("submit", aplicarAuto, true);
  // Al abrir otro producto se descarta lo pendiente (el formulario se limpia)
  form.addEventListener("reset", () => {
    cancelar();
    previo = 0;
  });
}

document.getElementById("input-prod-imgs").addEventListener("change", (e) => {
  const file = e.target.files[0];
  const slot = parseInt(e.target.dataset.targetSlot || "0", 10);
  if (file) {
    compartido.imagenesSeleccionadas[slot] = file;
    renderImgDropSlots();
    renderCondiciones();
  }
  e.target.value = "";
});

function actualizarVisibilidadCantidadPorOpcion() {
  const multiplesChecked = document.getElementById(
    "input-prod-variantes-multiples",
  ).checked;
  const wrap = document.getElementById("variantes-cantidad-wrap");
  wrap.classList.toggle("hidden", !multiplesChecked);
  if (
    document.getElementById("tab-super")?.classList.contains("active-tab-panel")
  ) {
    renderRecVariantes();
    calcRecetaUI();
  }
  if (!multiplesChecked) {
    document.getElementById("input-prod-variantes-cantidad").checked = false;
  }
}

document
  .getElementById("input-prod-variantes-multiples")
  .addEventListener("change", actualizarVisibilidadCantidadPorOpcion);

const IDS_SW_VARIANTES = [
  "input-prod-variantes-multiples",
  "input-prod-variante-obligatoria",
  "input-prod-variantes-cantidad",
];

function aplicarSwitchesAGrupos() {
  const multiple = document.getElementById(
    "input-prod-variantes-multiples",
  ).checked;
  const oblig = document.getElementById(
    "input-prod-variante-obligatoria",
  ).checked;
  const cant = document.getElementById("input-prod-variantes-cantidad").checked;
  compartido.condicionesSeleccionadas.forEach((c) => {
    c.tipo = multiple ? "multiple" : "unica";
    c.obligatoria = oblig;
    c.conCantidad = multiple && cant;
    if (!multiple) {
      c.max = null;
      c.opciones.forEach((o) => {
        o.exclusiva = false;
        o.todas = false;
      });
    }
  });
  renderCondiciones();
}

IDS_SW_VARIANTES.forEach((id) =>
  document
    .getElementById(id)
    .addEventListener("change", aplicarSwitchesAGrupos),
);

function sincronizarSwitchesDesdeGrupos() {
  if (!compartido.condicionesSeleccionadas.length) return;
  document.getElementById("input-prod-variantes-multiples").checked =
    compartido.condicionesSeleccionadas.some((c) => c.tipo === "multiple");
  document.getElementById("input-prod-variante-obligatoria").checked =
    compartido.condicionesSeleccionadas.every((c) => c.obligatoria !== false);
  document.getElementById("input-prod-variantes-cantidad").checked =
    compartido.condicionesSeleccionadas.some((c) => c.conCantidad);
  actualizarVisibilidadCantidadPorOpcion();
}

function abrirModalMasivo(categoriaId, data) {
  compartido.modoMasivoCat = categoriaId;
  compartido.categoriaActivaParaProducto = categoriaId;
  compartido.productoEditandoId = null;
  compartido.imagenesSeleccionadas = [null, null, null];
  compartido.condicionesSeleccionadas = [];
  compartido.casoProducto = "tal_cual";
  document.getElementById("form-producto").reset();
  document.getElementById("input-prod-variante-obligatoria").checked = true;
  document.getElementById("input-prod-variantes-multiples").checked = false;
  document.getElementById("input-prod-variantes-cantidad").checked = false;
  document.getElementById("producto-titulo").textContent =
    "Variantes para toda la categoría";
  document.getElementById("producto-cat-hint").textContent =
    `Se aplicarán a todos los productos de "${data.nombre}". Si un producto ya tiene un grupo con el mismo nombre, se reemplaza.`;
  document.getElementById("btn-guardar-producto-label").textContent =
    "Aplicar a todos";
  document.getElementById("overlay-producto").classList.add("modo-masivo");
  renderCondiciones();
  actualizarVisibilidadCantidadPorOpcion();
  activarTabProducto("tab-avanzado");
  cerrarSeccionesAvanzado();
  document.getElementById("sec-opciones").open = true;
  openOverlay("overlay-producto");
}

async function guardarMasivo() {
  const nuevas = compartido.condicionesSeleccionadas
    .filter((c) => c.nombre.trim())
    .map((c) => {
      const multiple = c.tipo === "multiple";
      return {
        nombre: aplicarCaso(c.nombre.trim()),
        tipo: multiple ? "multiple" : "unica",
        obligatoria: c.obligatoria !== false,
        conCantidad: multiple && c.conCantidad === true,
        max: multiple && Number(c.max) > 0 ? Math.floor(Number(c.max)) : null,
        opciones: c.opciones
          .filter((o) => o.nombre.trim())
          .map((o) => ({
            nombre: aplicarCaso(o.nombre.trim()),
            descripcion: aplicarCaso(String(o.descripcion || "").trim()).slice(
              0,
              120,
            ),
            exclusiva: multiple && o.exclusiva === true,
            todas: multiple && o.todas === true && o.exclusiva !== true,
            imagen: null,
            activo: !!o.activo,
            costoAdicional: +(parseFloat(o.costoAdicional) || 0).toFixed(2),
            stock: null,
            receta: null,
          })),
      };
    })
    .filter((c) => c.opciones.length);

  if (!nuevas.length)
    return toast("Agrega al menos un grupo con opciones.", "error");

  const btn = document.getElementById("btn-guardar-producto");
  const label = document.getElementById("btn-guardar-producto-label");
  const original = label.textContent;
  btn.disabled = true;
  label.innerHTML = '<span class="spinner"></span>';
  try {
    const catId = compartido.modoMasivoCat;
    const snap = await getDocs(productosRef(catId));
    const cambios = snap.docs.map((d) => {
      const previas = d.data().condiciones || [];
      const merged = [
        ...previas.filter((p) => !nuevas.some((n) => n.nombre === p.nombre)),
        ...nuevas,
      ].slice(0, PLAN_PRODUCTOS.maxVariantes);
      return { d, merged };
    });
    for (let i = 0; i < cambios.length; i += 400) {
      const batch = writeBatch(db);
      cambios.slice(i, i + 400).forEach(({ d, merged }) =>
        batch.update(d.ref, {
          condiciones: merged,
          variantesMultiples: merged.some((c) => c.tipo === "multiple"),
          variantesObligatoria: merged.every((c) => c.obligatoria),
          variantesConCantidad: merged.some((c) => c.conCantidad),
        }),
      );
      await batch.commit();
    }
    await Promise.all(
      cambios.map(({ d, merged }) =>
        sincronizarProductoEnCarritoPerfil(d.id, catId, {
          ...d.data(),
          condiciones: merged,
        }),
      ),
    );
    closeOverlay("overlay-producto");
    toast(`Variantes aplicadas a ${cambios.length} productos.`);
  } catch (err) {
    console.error(err);
    toast("No se pudo aplicar a todos.", "error");
  } finally {
    btn.disabled = false;
    label.textContent = original;
  }
}

export {
  abrirModalMasivo,
  actualizarVisibilidadCantidadPorOpcion,
  guardarMasivo,
  pintarResumenProduccion,
  sincronizarSwitchesDesdeGrupos,
};
