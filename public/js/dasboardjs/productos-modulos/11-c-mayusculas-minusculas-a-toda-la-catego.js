// C) MAYÚSCULAS / minúsculas A TODA LA CATEGORÍA  (líneas 2754-3487 del original)
import {
  getDocs,
  writeBatch,
  doc,
  updateDoc,
  setDoc,
  serverTimestamp,
  deleteDoc,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { db, storage } from "../../db/db.js";
import {
  deleteObject,
  ref as storageRef,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-storage.js";
import { compartido } from "./00-variables-compartidas.js";
import "./10-b-tambien-puedes-agregar-a-toda-la-categ.js"; // fija el orden de carga
import {
  OPC_PRODUCTO,
  PLAN_PRODUCTOS,
  aplicarTextosPorCategoria,
  productosRef,
  storagePathProducto,
  subirImagenComprimida,
  subirImagenConThumb,
  tabInicialProducto,
} from "./01-rendimiento-css-anti-lag-y-anti-parpadeo.js";
import { calcReceta, numR } from "./02-super-avanzado-receta-con-insumos.js";
import {
  cargarRecetaEnModal,
  recetaParaGuardar,
} from "./03-detalle-de-precios-y-presets-de-vaso.js";
import { toast } from "./04-super-avanzado-costo-por-variante.js";
import {
  activarTabProducto,
  buscarProductoPorCodigo,
  categoriasLista,
  closeOverlay,
  generarCodigoNumerico,
  inputCodigo,
  openOverlay,
  soloDigitos,
} from "./05-codigo-numerico-escaner.js";
import {
  quitarProductoDeCarritoPerfilSiExiste,
  sincronizarProductoEnCarritoPerfil,
} from "./07-carrito-de-perfil.js";
import {
  DIAS_DESCUENTO_LABEL,
  aplicarCaso,
  chipCheck,
  descuentoModoActivo,
  inDescFinal,
  lblDescCalculo,
  renderCondiciones,
  renderDiasDescuentoChips,
  renderImgDropSlots,
  renderSugerencias,
  setDescuentoModo,
  sincronizarDescuentoDesdePct,
} from "./08-productos.js";
import {
  actualizarVisibilidadCantidadPorOpcion,
  guardarMasivo,
  pintarResumenProduccion,
} from "./09-produccion-stock-en-produccion.js";
import {
  categoriaCardsMap,
  programarConteos,
} from "./13-render-categoria-shell.js";
import {
  enlazarImagenesNuevasAOpciones,
  subirImagenesOpciones,
} from "./15-carta-digital-solo-comida-y-restaurantes.js";
import { ico } from "./00-iconos.js";
import { cargarIngresosEnModal, ingresosParaGuardar } from "./19-ingresos-inventario.js";
import { menuParaGuardar, prepararModalMenu } from "./20-menu-por-fecha.js";
import { cargarCierresEnModal, cierresParaGuardar, prepararVentas } from "./22-ventas-trabajador-y-stock-final.js";
import { cargarProduccionesEnModal, produccionesParaGuardar } from "./21-produccion-historial.js";
import { cargarDanadosEnModal, danadosParaGuardar } from "./22-danados-inventario.js";
/* ============ C) MAYÚSCULAS / minúsculas A TODA LA CATEGORÍA ============ */
let casoMasivoCatId = null;

const casoMasivoAplicar = { nombre: true, descripcion: true, variantes: true };

function transformarTexto(s, modo) {
  s = String(s ?? "");
  if (modo === "mayus") return s.toLocaleUpperCase("es");
  if (modo === "minus") return s.toLocaleLowerCase("es");
  return s
    .toLocaleLowerCase("es")
    .replace(/(^|\s)(\S)/g, (m, a, b) => a + b.toLocaleUpperCase("es"));
}

function abrirModalCasoMasivo(categoriaId, data) {
  casoMasivoCatId = categoriaId;
  casoMasivoAplicar.nombre = true;
  casoMasivoAplicar.descripcion = true;
  casoMasivoAplicar.variantes = true;
  document.getElementById("caso-masivo-hint").textContent =
    `Se aplicará a todos los productos de "${data.nombre}".`;
  document.querySelector('input[name="caso-masivo"][value="mayus"]').checked =
    true;
  const chips = document.getElementById("caso-masivo-chips");
  chips.innerHTML = "";
  chips.append(
    chipCheck(
      "Nombre del producto",
      true,
      (v) => (casoMasivoAplicar.nombre = v),
    ),
    chipCheck("Descripción", true, (v) => (casoMasivoAplicar.descripcion = v)),
    chipCheck(
      "Variantes (grupos y opciones)",
      true,
      (v) => (casoMasivoAplicar.variantes = v),
    ),
  );
  openOverlay("overlay-caso-masivo");
}

document
  .getElementById("btn-guardar-caso-masivo")
  .addEventListener("click", async () => {
    if (!casoMasivoCatId) return;
    const catId = casoMasivoCatId;
    const A = casoMasivoAplicar;
    if (!A.nombre && !A.descripcion && !A.variantes)
      return toast("Marca al menos una opción en «Aplicar a».", "error");
    const modo = document.querySelector(
      'input[name="caso-masivo"]:checked',
    ).value;
    const t = (s) => transformarTexto(s, modo);

    const btn = document.getElementById("btn-guardar-caso-masivo");
    const label = document.getElementById("btn-guardar-caso-masivo-label");
    const original = label.textContent;
    btn.disabled = true;
    label.innerHTML = '<span class="spinner"></span>';
    try {
      const snap = await getDocs(productosRef(catId));
      const cambios = snap.docs.map((d) => {
        const x = d.data();
        const upd = {};
        if (A.nombre) upd.nombre = t(x.nombre);
        if (A.descripcion && x.descripcion) upd.descripcion = t(x.descripcion);
        if (A.variantes) {
          upd.condiciones = (x.condiciones || []).map((c) => ({
            ...c,
            nombre: t(c.nombre),
            opciones: (c.opciones || []).map((o) => ({
              ...o,
              nombre: t(o.nombre),
              descripcion: o.descripcion ? t(o.descripcion) : "",
            })),
          }));
          upd.caso = modo === "titulo" ? "tal_cual" : modo;
        }
        return { d, upd };
      });
      for (let i = 0; i < cambios.length; i += 400) {
        const batch = writeBatch(db);
        cambios
          .slice(i, i + 400)
          .forEach(({ d, upd }) => batch.update(d.ref, upd));
        await batch.commit();
      }
      await Promise.all(
        cambios.map(({ d, upd }) =>
          sincronizarProductoEnCarritoPerfil(d.id, catId, {
            ...d.data(),
            ...upd,
          }),
        ),
      );
      closeOverlay("overlay-caso-masivo");
      toast(`Formato aplicado a ${cambios.length} productos.`);
    } catch (err) {
      console.error(err);
      toast("No se pudo aplicar el formato.", "error");
    } finally {
      btn.disabled = false;
      label.textContent = original;
    }
  });

function cerrarSeccionesAvanzado() {
  document
    .querySelectorAll("#tab-avanzado details.pm-sec")
    .forEach((d) => (d.open = false));
}

// Abre Avanzado, despliega solo esa sección y enfoca el campo
function irASeccion(secId, inputId) {
  activarTabProducto(
    PLAN_PRODUCTOS.modoAvanzado ? "tab-avanzado" : tabInicialProducto(),
  );
  cerrarSeccionesAvanzado();
  const sec = document.getElementById(secId);
  if (sec) sec.open = true;
  setTimeout(() => {
    const el = inputId && document.getElementById(inputId);
    if (el) {
      el.scrollIntoView({ block: "center" });
      el.focus();
    } else sec?.scrollIntoView({ block: "center" });
  }, 80);
}

function abrirModalNuevoProducto(
  categoriaId,
  categoriaNombre,
  codigoPrefill = "",
) {
  const usados = Number(
    document.getElementById("cat-" + categoriaId)?.dataset.totalReal ??
      categoriaCardsMap[categoriaId]?.size ??
      0,
  );
  if (usados >= PLAN_PRODUCTOS.maxProductosPorColeccion) {
    toast(
      `Esta categoría ya tiene el máximo de ${PLAN_PRODUCTOS.maxProductosPorColeccion} productos de tu plan.`,
      "error",
    );
    return;
  }
  compartido.categoriaActivaParaProducto = categoriaId;
  compartido.productoEditandoId = null;
  compartido.productoEditandoCategoriaId = null;
  compartido.imagenesSeleccionadas = [null, null, null];
  compartido.imagenesEnEdicionOriginal = [];
  compartido.condicionesSeleccionadas = [];
  compartido.casoProducto = "tal_cual";
  document.getElementById("form-producto").reset();
  document.getElementById("input-prod-variante-obligatoria").checked = true;
  document.getElementById("input-prod-variantes-multiples").checked = false;
  document.getElementById("input-prod-variantes-cantidad").checked = false;
  inputCodigo.value = codigoPrefill;
  inputCodigo.readOnly = false;
  document.getElementById("btn-prod-scan-cam").disabled = false;
  document.getElementById("prod-codigo-hint").textContent =
    "Déjalo vacío y se genera un número automático.";
  document.getElementById("input-prod-disponible").checked = true;
  document.getElementById("input-prod-stock").value = "";
  document.getElementById("input-prod-pack-cant").value = "";
  document.getElementById("input-prod-pack-precio").value = "";
  document.getElementById("input-prod-produccion").value = "";
  document.getElementById("input-prod-mover").value = "";
  pintarResumenProduccion();
  cargarIngresosEnModal([]);
  cargarProduccionesEnModal([]);
  cargarCierresEnModal([], null);
  prepararVentas();
  cargarDanadosEnModal([]);
  document.getElementById("input-prod-auto-desactivar").checked = false;
  prepararModalMenu(categoriaId, null);
  document.getElementById("input-prod-agotado-hoy").checked = false;
  document.getElementById("input-prod-unidad").value = "";
  document.getElementById("input-prod-horario-desde").value = "";
  document.getElementById("input-prod-horario-hasta").value = "";
  document.getElementById("producto-cat-hint").textContent =
    `Se incluirá en "${categoriaNombre}".`;
  document.getElementById("btn-guardar-producto-label").textContent =
    "Crear producto";
  document.getElementById("input-prod-descuento-activo").checked = false;
  document.getElementById("descuento-detalle").classList.add("hidden");
  document.getElementById("input-prod-descuento-porcentaje").value = "";
  inDescFinal.value = "";
  sincronizarDescuentoDesdePct();
  lblDescCalculo.textContent = "";
  document.getElementById("input-descuento-duracion-cantidad").value = "";
  document.getElementById("input-descuento-duracion-unidad").value = "horas";
  document.getElementById("input-descuento-fecha-inicio").value = "";
  document.getElementById("input-descuento-fecha-fin").value = "";
  document.getElementById("input-descuento-fecha-hora").value = "";
  compartido.descuentoDiasSeleccionados = [];
  compartido.descuentoOriginalEditando = null;
  renderDiasDescuentoChips();
  setDescuentoModo("dias_semana");
  cargarRecetaEnModal(null);
  aplicarTextosPorCategoria();
  renderImgDropSlots();
  compartido.sugerenciasSeleccionadas = [];
  renderSugerencias();
  renderCondiciones();
  actualizarVisibilidadCantidadPorOpcion();
  activarTabProducto(tabInicialProducto());
  cerrarSeccionesAvanzado();
  openOverlay("overlay-producto");
}

function abrirModalEditarProducto(
  categoriaId,
  productoId,
  data,
  destino = null,
) {
  compartido.categoriaActivaParaProducto = categoriaId;
  compartido.productoEditandoId = productoId;
  compartido.productoEditandoCategoriaId = categoriaId;
  compartido.imagenesSeleccionadas = [null, null, null];
  const imgsExistentes = data.imagenes || [];
  compartido.imagenesEnEdicionOriginal = imgsExistentes;
  imgsExistentes.slice(0, 3).forEach((img, i) => {
    compartido.imagenesSeleccionadas[i] = img;
  });
  compartido.casoProducto = data.caso || "tal_cual";
  compartido.condicionesSeleccionadas = (data.condiciones || []).map((c) => {
    const multiple = c.tipo
      ? c.tipo === "multiple"
      : data.variantesMultiples === true;
    return {
      nombre: c.nombre,
      tipo: multiple ? "multiple" : "unica",
      obligatoria:
        c.obligatoria !== undefined
          ? c.obligatoria !== false
          : data.variantesObligatoria !== false,
      conCantidad:
        multiple &&
        (c.conCantidad !== undefined
          ? c.conCantidad === true
          : data.variantesConCantidad === true),
      max: Number(c.max) > 0 ? Number(c.max) : null,
      opciones: (c.opciones || []).map((o) => ({
        nombre: o.nombre,
        descripcion: o.descripcion || "",
        imagen: o.imagen || null,
        activo: !!o.activo,
        exclusiva: o.exclusiva === true,
        todas: o.todas === true,
        costoAdicional: Number(o.costoAdicional) || 0,
        stock: typeof o.stock === "number" ? o.stock : null,
        receta: o.receta
          ? {
              reemplaza: !!o.receta.reemplaza,
              items: (o.receta.items || []).map((i) => ({ ...i })),
            }
          : null,
      })),
    };
  });
  document.getElementById("form-producto").reset();
  const idEsNumerico = /^\d+$/.test(productoId);
  inputCodigo.value = idEsNumerico ? productoId : data.codigo_barras || "";
  inputCodigo.readOnly = idEsNumerico;
  document.getElementById("btn-prod-scan-cam").disabled = idEsNumerico;
  document.getElementById("prod-codigo-hint").textContent = idEsNumerico
    ? "Este código es el ID del producto y no se puede cambiar."
    : "Producto antiguo: puedes asignarle un código de barras para poder escanearlo.";
  document.getElementById("input-prod-variante-obligatoria").checked =
    data.variantesObligatoria !== false;
  document.getElementById("input-prod-variantes-multiples").checked =
    data.variantesMultiples === true;
  document.getElementById("input-prod-variantes-cantidad").checked =
    data.variantesConCantidad === true;
  document.getElementById("input-prod-nombre").value = data.nombre || "";
  document.getElementById("input-prod-descripcion").value =
    data.descripcion || "";
  document.getElementById("input-prod-precio").value = data.precio ?? "";
  document.getElementById("input-prod-pack-cant").value = data.pack?.cantidad ?? "";
  document.getElementById("input-prod-pack-precio").value = data.pack?.precio ?? "";
  document.getElementById("input-prod-disponible").checked = !!data.disponible;
  document.getElementById("input-prod-stock").value =
    typeof data.stock === "number" ? data.stock : "";
  document.getElementById("input-prod-produccion").value =
    typeof data.produccion === "number" ? data.produccion : "";
  document.getElementById("input-prod-mover").value = "";
  pintarResumenProduccion();
  cargarIngresosEnModal(data.ingresos);
  cargarProduccionesEnModal(data.producciones);
  cargarCierresEnModal(data.cierresStock, data.stock);
  prepararVentas();
  cargarDanadosEnModal(data.danados);
  document.getElementById("input-prod-auto-desactivar").checked =
    !!data.autoDesactivar;
  prepararModalMenu(categoriaId, data);
  document.getElementById("input-prod-agotado-hoy").checked = !!data.agotadoHoy;
  document.getElementById("input-prod-unidad").value = data.unidadMedida || "";
  document.getElementById("input-prod-horario-desde").value =
    data.disponibleDesde || "";
  document.getElementById("input-prod-horario-hasta").value =
    data.disponibleHasta || "";
  document.getElementById("producto-cat-hint").textContent =
    `Editando producto.`;
  document.getElementById("btn-guardar-producto-label").textContent =
    "Guardar cambios";
  compartido.descuentoOriginalEditando = data.descuento || null;
  cargarRecetaEnModal(data.receta || null);
  document.getElementById("input-prod-descuento-activo").checked =
    !!data.descuento?.activo;

  document
    .getElementById("descuento-detalle")
    .classList.toggle("hidden", !data.descuento?.activo);
  document.getElementById("input-prod-descuento-porcentaje").value =
    data.descuento?.porcentaje ?? "";
  sincronizarDescuentoDesdePct();
  compartido.descuentoDiasSeleccionados = data.descuento?.dias
    ? [...data.descuento.dias]
    : [];
  renderDiasDescuentoChips();
  document.getElementById("input-descuento-duracion-cantidad").value =
    data.descuento?.duracionCantidad ?? "";
  document.getElementById("input-descuento-duracion-unidad").value =
    data.descuento?.duracionUnidad || "horas";
  document.getElementById("input-descuento-fecha-inicio").value =
    data.descuento?.fechaInicio || "";
  document.getElementById("input-descuento-fecha-fin").value =
    data.descuento?.fechaFin || "";
  document.getElementById("input-descuento-fecha-hora").value =
    data.descuento?.horaFin || "";
  setDescuentoModo(data.descuento?.modo || "dias_semana");
  aplicarTextosPorCategoria();
  renderImgDropSlots();
  compartido.sugerenciasSeleccionadas = Array.isArray(data.sugerencias)
    ? [...data.sugerencias]
    : [];
  renderSugerencias();
  renderCondiciones();
  actualizarVisibilidadCantidadPorOpcion();
  activarTabProducto(tabInicialProducto());
  cerrarSeccionesAvanzado();
  openOverlay("overlay-producto");
  if (destino) irASeccion(destino.sec, destino.input);
}

document
  .getElementById("form-producto")
  .addEventListener("submit", async (e) => {
    e.preventDefault();
    if (compartido.modoMasivoCat) return guardarMasivo();
    const nombre = document.getElementById("input-prod-nombre").value.trim();
    const descripcion = document
      .getElementById("input-prod-descripcion")
      .value.trim();
    const precio = parseFloat(
      document.getElementById("input-prod-precio").value,
    );
    let disponible = document.getElementById("input-prod-disponible").checked;
    const packCant = parseInt(document.getElementById("input-prod-pack-cant").value, 10);
    const packPrecio = parseFloat(document.getElementById("input-prod-pack-precio").value);
    const hayPack = packCant >= 2 && packPrecio >= 0;
    if ((packCant || packPrecio) && !hayPack) {
      toast("Precio por cantidad: pon una cantidad (2 o más) y su precio, o déjalos vacíos.", "error");
      return;
    }
    const pack = hayPack ? { cantidad: packCant, precio: +packPrecio.toFixed(2) } : null;

    const stockRaw = document.getElementById("input-prod-stock").value;
    const stock =
      stockRaw === "" ? null : Math.max(0, parseInt(stockRaw, 10) || 0);
    const produccionRaw = document.getElementById(
      "input-prod-produccion",
    ).value;
    const produccion =
      produccionRaw === ""
        ? null
        : Math.max(0, parseInt(produccionRaw, 10) || 0);
    const autoDesactivar = document.getElementById(
      "input-prod-auto-desactivar",
    ).checked;
    const agotadoHoy = document.getElementById(
      "input-prod-agotado-hoy",
    ).checked;
    const unidadMedida =
      document.getElementById("input-prod-unidad").value || null;

    const disponibleDesde =
      document.getElementById("input-prod-horario-desde").value || null;
    const disponibleHasta =
      document.getElementById("input-prod-horario-hasta").value || null;

    // Solo se apaga si no queda nada ni en stock ni en producción
    if (autoDesactivar && stock === 0 && !produccion) disponible = false;
    if (!nombre || isNaN(precio))
      return toast("Completa el nombre y el precio.", "error");
    if (!(await subirImagenesOpciones())) return;
    const pendientesImg = [];
    const condiciones = compartido.condicionesSeleccionadas
      .filter((c) => c.nombre.trim())
      .slice(0, PLAN_PRODUCTOS.maxVariantes)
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
            .map((o) => {
              const obj = {
                nombre: aplicarCaso(o.nombre.trim()),
                descripcion: aplicarCaso(
                  String(o.descripcion || "").trim(),
                ).slice(0, 120),
                exclusiva: multiple && o.exclusiva === true,
                todas: multiple && o.todas === true && o.exclusiva !== true,
                imagen: o.imagen || null,
                activo: !!o.activo,
                costoAdicional: +(parseFloat(o.costoAdicional) || 0).toFixed(2),
                stock: typeof o.stock === "number" ? o.stock : null,
                receta: o.receta?.items?.length
                  ? PLAN_PRODUCTOS.superAvanzado
                    ? {
                        items: o.receta.items
                          .filter((it) => numR(it.qty) > 0)
                          .map((it) => ({
                            id: it.id,
                            qty: numR(it.qty),
                            unit: it.unit,
                          })),
                      }
                    : o.receta
                  : null,
              };
              if (o.archivo) pendientesImg.push({ ref: obj, file: o.archivo });
              return obj;
            }),
        };
      })
      .filter((c) => c.opciones.length > 0);

    const swMulti = document.getElementById(
      "input-prod-variantes-multiples",
    ).checked;
    const swOblig = document.getElementById(
      "input-prod-variante-obligatoria",
    ).checked;
    const swCant = document.getElementById(
      "input-prod-variantes-cantidad",
    ).checked;
    const variantesMultiples = condiciones.length
      ? condiciones.some((c) => c.tipo === "multiple")
      : swMulti;
    const variantesObligatoria = condiciones.length
      ? condiciones.every((c) => c.obligatoria)
      : swOblig;
    const variantesConCantidad = condiciones.length
      ? condiciones.some((c) => c.conCantidad)
      : swMulti && swCant;
    const descuentoActivoChk = document.getElementById(
      "input-prod-descuento-activo",
    ).checked;
    const descuentoPorcentaje = Math.min(
      99,
      Math.max(
        0,
        +(
          parseFloat(
            document.getElementById("input-prod-descuento-porcentaje").value,
          ) || 0
        ).toFixed(4),
      ),
    );

    if (descuentoActivoChk && descuentoPorcentaje <= 0)
      return toast("Pon un porcentaje de descuento mayor a 0.", "error");

    let descuento = null;
    if (descuentoActivoChk && descuentoPorcentaje > 0 && descuentoModoActivo) {
      if (descuentoModoActivo === "dias_semana") {
        descuento = {
          activo: compartido.descuentoDiasSeleccionados.length > 0,
          porcentaje: descuentoPorcentaje,
          modo: "dias_semana",
          dias: [...compartido.descuentoDiasSeleccionados],
        };
      } else if (descuentoModoActivo === "duracion") {
        const cantidad = Math.max(
          1,
          parseInt(
            document.getElementById("input-descuento-duracion-cantidad").value,
            10,
          ) || 0,
        );
        const unidad =
          document.getElementById("input-descuento-duracion-unidad").value ||
          "horas";
        const seMantiene =
          compartido.descuentoOriginalEditando?.modo === "duracion" &&
          compartido.descuentoOriginalEditando?.activo &&
          Number(compartido.descuentoOriginalEditando?.duracionCantidad) ===
            cantidad &&
          compartido.descuentoOriginalEditando?.duracionUnidad === unidad &&
          Number(compartido.descuentoOriginalEditando?.expiraEn) > Date.now();

        let activadoEn, expiraEn;
        if (seMantiene) {
          activadoEn = compartido.descuentoOriginalEditando.activadoEn;
          expiraEn = compartido.descuentoOriginalEditando.expiraEn;
        } else {
          const ms =
            unidad === "dias"
              ? cantidad * 24 * 3600 * 1000
              : cantidad * 3600 * 1000;
          activadoEn = Date.now();
          expiraEn = activadoEn + ms;
        }
        descuento = {
          activo: cantidad > 0,
          porcentaje: descuentoPorcentaje,
          modo: "duracion",
          duracionCantidad: cantidad,
          duracionUnidad: unidad,
          activadoEn,
          expiraEn,
        };
      } else if (descuentoModoActivo === "fecha") {
        const fechaInicio =
          document.getElementById("input-descuento-fecha-inicio").value || null;
        const fechaFin =
          document.getElementById("input-descuento-fecha-fin").value || null;
        const horaFin =
          document.getElementById("input-descuento-fecha-hora").value ||
          "23:59";
        descuento = {
          activo: !!fechaFin,
          porcentaje: descuentoPorcentaje,
          modo: "fecha",
          fechaInicio,
          fechaFin,
          horaFin,
        };
      }
    }
    const recetaGuardar = PLAN_PRODUCTOS.superAvanzado
      ? recetaParaGuardar()
      : compartido.recetaOriginal;
    const costoUnitarioGuardar = recetaGuardar
      ? +calcReceta(recetaGuardar).cost.toFixed(4)
      : null;
    const sugerencias = compartido.sugerenciasSeleccionadas.filter((id) =>
      categoriasLista.has(id),
    );
    // Ingresos de inventario: solo se escriben si hubo cambios (no pisa nada más)
    const ingresosGuardar = ingresosParaGuardar();
    const extraIngresos =
      ingresosGuardar === undefined ? {} : { ingresos: ingresosGuardar };
    Object.assign(extraIngresos, menuParaGuardar()); // menuFecha (solo menú por fecha)
    const produccionesGuardar = produccionesParaGuardar();
    if (produccionesGuardar !== undefined)
      extraIngresos.producciones = produccionesGuardar; // historial de producción
    const cierresGuardar = cierresParaGuardar();
    if (cierresGuardar !== undefined) extraIngresos.cierresStock = cierresGuardar; // historial de stock
    const danadosGuardar = danadosParaGuardar();
    if (danadosGuardar !== undefined) extraIngresos.danados = danadosGuardar; // historial de dañados
    const btn = document.getElementById("btn-guardar-producto");
    const label = document.getElementById("btn-guardar-producto-label");
    const originalText = label.textContent;
    btn.disabled = true;
    label.innerHTML = '<span class="spinner"></span>';

    try {
      if (compartido.productoEditandoId) {
        const idEsNum = /^\d+$/.test(compartido.productoEditandoId);
        const codigoEdit = idEsNum
          ? compartido.productoEditandoId
          : soloDigitos(inputCodigo.value);
        if (!idEsNum && codigoEdit) {
          const ya = await buscarProductoPorCodigo(codigoEdit);
          if (ya && ya.id !== compartido.productoEditandoId) {
            toast(`Ese código ya lo tiene "${ya.data.nombre}".`, "error");
            return;
          }
        }
        const docRef = doc(
          productosRef(compartido.productoEditandoCategoriaId),
          compartido.productoEditandoId,
        );

        const conservadas = compartido.imagenesSeleccionadas.filter(
          (item) => item && !(item instanceof File),
        );
        const nuevas = compartido.imagenesSeleccionadas.filter(
          (item) => item instanceof File,
        );
        const eliminadas = (compartido.imagenesEnEdicionOriginal || []).filter(
          (orig) => !conservadas.some((c) => c.path === orig.path),
        );
        await Promise.all(
          eliminadas.map((img) =>
            deleteObject(storageRef(storage, img.path)).catch(() => {}),
          ),
        );
        const subidas = [];
        for (const file of nuevas) {
          const path = `${storagePathProducto(compartido.productoEditandoId)}/${Date.now()}_${subidas.length}.webp`;
          const { url, thumb } = await subirImagenConThumb(
            path,
            file,
            OPC_PRODUCTO,
          );
          subidas.push({ url, thumb, path });
        }
        enlazarImagenesNuevasAOpciones(pendientesImg, nuevas, subidas);
        await updateDoc(docRef, {
          nombre,
          descripcion,
          precio,
          pack,
          disponible,
          condiciones,
          caso: compartido.casoProducto,
          stock,
          produccion,
          autoDesactivar,
          agotadoHoy,
          unidadMedida,
          disponibleDesde,
          disponibleHasta,
          variantesObligatoria,
          variantesMultiples,
          variantesConCantidad,
          descuento,
          sugerencias,
          imagenes: [...conservadas, ...subidas],
          codigo_barras: codigoEdit,
          receta: recetaGuardar,
          costo_unitario: costoUnitarioGuardar,
          ...extraIngresos,
        });
        await sincronizarProductoEnCarritoPerfil(
          compartido.productoEditandoId,
          compartido.productoEditandoCategoriaId,
          {
            nombre,
            descripcion,
            precio,
            disponible,
            condiciones,
            caso: compartido.casoProducto,
            stock,
            produccion,
            descuento,
            sugerencias,
            imagenes: [...conservadas, ...subidas],
          },
        );
        toast(`"${nombre}" actualizado.`);
      } else {
        let codigoFinal = soloDigitos(inputCodigo.value);
        if (codigoFinal) {
          if (codigoFinal.length < 3) {
            toast("El código debe tener al menos 3 dígitos.", "error");
            return;
          }
          const ya = await buscarProductoPorCodigo(codigoFinal);
          if (ya) {
            toast(
              `Ya existe el código ${codigoFinal}: "${ya.data.nombre}"`,
              "error",
            );
            return;
          }
        } else {
          codigoFinal = await generarCodigoNumerico();
        }
        const nuevoDocRef = doc(
          productosRef(compartido.categoriaActivaParaProducto),
          codigoFinal,
        );
        await setDoc(nuevoDocRef, {
          nombre,
          descripcion,
          precio,
          pack,
          disponible,
          condiciones,
          caso: compartido.casoProducto,
          stock,
          produccion,
          autoDesactivar,
          agotadoHoy,
          unidadMedida,
          disponibleDesde,
          disponibleHasta,
          variantesObligatoria,
          variantesMultiples,
          variantesConCantidad,
          descuento,
          sugerencias,
          imagenes: [],
          createdAt: serverTimestamp(),
          codigo_barras: codigoFinal,
          receta: recetaGuardar,
          costo_unitario: costoUnitarioGuardar,
          ...extraIngresos,
        });
        const archivos = compartido.imagenesSeleccionadas.filter(Boolean);
        const imagenes = [];
        for (const file of archivos) {
          const path = `${storagePathProducto(nuevoDocRef.id)}/${Date.now()}_${imagenes.length}.webp`;
          const { url, thumb } = await subirImagenConThumb(
            path,
            file,
            OPC_PRODUCTO,
          );
          imagenes.push({ url, thumb, path });
        }
        enlazarImagenesNuevasAOpciones(pendientesImg, archivos, imagenes);
        if (imagenes.length) {
          await updateDoc(nuevoDocRef, { imagenes, condiciones });
        }

        toast(`"${nombre}" guardado.`);
        programarConteos(500);
      }

      closeOverlay("overlay-producto");
    } catch (err) {
      console.error(err);
      toast("No se pudo guardar el producto.", "error");
    } finally {
      btn.disabled = false;
      label.textContent = compartido.productoEditandoId
        ? "Guardar cambios"
        : originalText;
    }
  });

async function eliminarProducto(categoriaId, productoId, nombre, imagenes) {
  await Promise.all(
    (imagenes || []).map((img) =>
      deleteObject(storageRef(storage, img.path)).catch(() => {}),
    ),
  );
  await deleteDoc(doc(productosRef(categoriaId), productoId));
  await quitarProductoDeCarritoPerfilSiExiste(productoId);
  toast(`"${nombre}" eliminado.`);
}

function skeletonCardHTML() {
  return `<div class="sk-card"><div class="sk" style="aspect-ratio:1;border-radius:0"></div>
    <div style="padding:14px"><div class="sk" style="height:12px;width:70%"></div>
    <div class="sk" style="height:10px;width:90%;margin-top:10px"></div>
    <div class="sk" style="height:18px;width:40%;margin-top:16px"></div>
    <div style="display:flex;gap:8px;margin-top:14px"><div class="sk" style="height:24px;width:80px"></div><div class="sk" style="height:24px;width:70px"></div></div></div></div>`;
}

function renderSkeletons(grid, count = 4) {
  grid.innerHTML = Array.from({ length: count }, skeletonCardHTML).join("");
}

function textoVigenciaDescuento(d, info) {
  if (d.modo === "dias_semana") {
    const orden = [
      "lunes",
      "martes",
      "miercoles",
      "jueves",
      "viernes",
      "sabado",
      "domingo",
    ];
    return (
      ico("calendario", 12) +
      " " +
      orden
        .filter((x) => (d.dias || []).includes(x))
        .map((x) => DIAS_DESCUENTO_LABEL[x])
        .join(", ")
    );
  }
  if (d.modo === "duracion" && info.expiraEn) {
    const ms = Math.max(0, info.expiraEn - Date.now());
    const h = Math.floor(ms / 3600000);
    const m = Math.floor((ms % 3600000) / 60000);
    return h >= 24
      ? `${ico("reloj", 12)} Quedan ${Math.floor(h / 24)}d ${h % 24}h`
      : `${ico("reloj", 12)} Quedan ${h}h ${m}m`;
  }
  if (d.modo === "fecha") {
    const f = (d.fechaFin || "").split("-").reverse().join("/");
    return `${ico("fecha", 12)} Hasta ${f} ${d.horaFin || ""}`;
  }
  return "";
}

export {
  abrirModalCasoMasivo,
  abrirModalEditarProducto,
  abrirModalNuevoProducto,
  cerrarSeccionesAvanzado,
  eliminarProducto,
  renderSkeletons,
  textoVigenciaDescuento,
};
