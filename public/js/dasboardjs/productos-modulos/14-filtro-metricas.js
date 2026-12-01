// Filtro + métricas  (líneas 4269-4414 del original)
import { initImportador } from "../../dasboardjs/import_producto.js";
import { storage } from "../../db/db.js";
import { query, orderBy, onSnapshot } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import "./13-render-categoria-shell.js"; // fija el orden de carga
import { OPC_PRODUCTO, categoriasRef, esRestaurante, productosRef, storagePathProducto, subirImagenComprimida } from "./01-rendimiento-css-anti-lag-y-anti-parpadeo.js";
import { toast } from "./04-super-avanzado-costo-por-variante.js";
import { STOCK_BAJO_UMBRAL, categoriasLista, filtroEstadoActual, quitarSkeletonInicial, updateSplashAndCheckDismiss } from "./05-codigo-numerico-escaner.js";
import { carritoPerfilActual } from "./07-carrito-de-perfil.js";
import { categoriaLimite, categoriaListeners, conteosGlobales, emptyGlobal, emptySearch, inputBusqueda, modoCompleto, mostrarCard, mostrarCategoria, ocultarCard, ocultarCategoria, pintarMaxCategorias, ponerNumero, programarConteos, programarFiltro, renderCategoriaShell, resaltarBusqueda } from "./13-render-categoria-shell.js";
import { ico } from "./00-iconos.js";
/* ---------------- Filtro + métricas ---------------- */
function aplicarFiltroYMetricas() {
  const q = inputBusqueda.value.trim().toLowerCase();
  const estado = filtroEstadoActual;
  const filtrando = q.length > 0 || estado !== "todos";
  document.body.classList.toggle("filtrando", filtrando);

  let activos = 0,
    agotados = 0,
    stockBajo = 0,
    agotadoHoy = 0,
    descuento = 0,
    carrito = 0,
    catsVisibles = 0,
    algoVisible = false;
  const categorias = document.querySelectorAll(".categoria");

  categorias.forEach((cat) => {
    const nombreCat = cat.dataset.catNombre || "";
    const catCoincide = q.length > 0 && nombreCat.includes(q);
    let visiblesEnCat = 0;

    for (const card of cat.getElementsByClassName("producto-card")) {
      const ds = card.dataset;
      const disp = ds.disponible === "true";
      const sb = ds.stock !== "" && Number(ds.stock) < STOCK_BAJO_UMBRAL;
      const ah = ds.agotadoHoy === "true";
      const dc = ds.descuento === "true";
      const ca = ds.carrito === "true";
      if (disp) activos++;
      else agotados++;
      if (sb) stockBajo++;
      if (ah) agotadoHoy++;
      if (dc) descuento++;
      if (ca) carrito++;

      let ok = estado !== "categorias";
      if (ok) {
        if (estado === "activos") ok = disp;
        else if (estado === "agotados") ok = !disp;
        else if (estado === "stockbajo") ok = sb;
        else if (estado === "agotadohoy") ok = ah;
        else if (estado === "descuento") ok = dc;
        else if (estado === "carrito") ok = ca;
        if (ok && q) ok = catCoincide || (ds.nombre || "").includes(q);
      }
      if (ok) {
        mostrarCard(card);
        visiblesEnCat++;
      } else ocultarCard(card);
    }

    const addCard = cat.querySelector(".btn-card-add");
    if (addCard) addCard.style.display = filtrando ? "none" : "";

    let verCat;
    if (estado === "categorias") verCat = !q || nombreCat.includes(q);
    else if (filtrando)
      verCat = visiblesEnCat > 0 || (catCoincide && estado === "todos");
    else verCat = true;

    if (verCat) {
      mostrarCategoria(cat);
      algoVisible = true;
      catsVisibles++;
    } else ocultarCategoria(cat);
  });

  const G = conteosGlobales;
  const usarG = !!G && !modoCompleto;
  ponerNumero(
    document.getElementById("stat-activos"),
    usarG ? G.activos : activos,
  );
  ponerNumero(
    document.getElementById("stat-agotados"),
    usarG ? G.total - G.activos : agotados,
  );
  ponerNumero(
    document.getElementById("stat-stockbajo"),
    usarG ? G.stockBajo : stockBajo,
  );
  ponerNumero(
    document.getElementById("stat-agotadohoy"),
    usarG ? G.agotadoHoy : agotadoHoy,
  );
  ponerNumero(document.getElementById("stat-categorias"), catsVisibles);
  ponerNumero(document.getElementById("stat-descuento"), descuento);
  ponerNumero(
    document.getElementById("stat-carrito"),
    usarG ? carritoPerfilActual.length : carrito,
  );
  pintarMaxCategorias();

  emptySearch.style.display =
    categorias.length && !algoVisible ? "block" : "none";
  resaltarBusqueda(q); // al final, cuando ya se sabe qué es visible
}

/* ---------------- Suscripción General ---------------- */
initImportador({
  categoriasRef,
  productosRef,
  storage,
  storagePathProducto,
  toast,
  getEsRestaurante: () => esRestaurante,
  subirImagenComprimida,
  OPC_PRODUCTO,
});

const qCategorias = query(categoriasRef, orderBy("createdAt", "asc"));

onSnapshot(
  qCategorias,
  (snap) => {
    quitarSkeletonInicial();
    emptyGlobal.style.display = snap.empty ? "block" : "none";

    if (snap.empty) {
      updateSplashAndCheckDismiss();
    }

    const idsActuales = new Set();
    const tamAntes = categoriasLista.size;
    let cambioEstructura = false;
    snap.forEach((catDoc) => {
      idsActuales.add(catDoc.id);
      renderCategoriaShell(catDoc.id, catDoc.data());
    });


    document.querySelectorAll(".categoria").forEach((el) => {
      const id = el.id.replace("cat-", "");
      if (!idsActuales.has(id)) {
        cambioEstructura = true;
        if (categoriaListeners[id]) categoriaListeners[id]();
        delete categoriaListeners[id];
        delete categoriaLimite[id];
        categoriasLista.delete(id);
        el.remove();
      }
    });

    if (cambioEstructura || categoriasLista.size !== tamAntes)
      programarConteos(300);
    programarFiltro();
  },
  (err) => {
    console.error(err);
    toast("No se pudo establecer conexión.", "error");
    updateSplashAndCheckDismiss();
  },
);

export { aplicarFiltroYMetricas };
