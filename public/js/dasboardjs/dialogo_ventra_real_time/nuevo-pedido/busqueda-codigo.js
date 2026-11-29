import { tiendaSubCol, tiendaSubDoc } from "../../../rutas/rutas.js";
import { APP } from "../nucleo/estado.js";
import { showToast } from "../nucleo/utilidades.js";
import { npBeep } from "./avisos-escaner.js";
import {
  getDoc,
  getDocs,
  limit,
  query,
  where,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

export const NP_ESCANEO = {
  /* Busca por código exacto: primero en memoria, luego en Firestore */
  /* Busca en Firestore: primero por código de barras (texto o número), luego por ID del documento */
  async buscarCodigoEnDB(code) {
    const registrar = (snap, cat) => {
      const d = snap.data();
      if (d.disponible === false) return null;
      const p = this.mapearProducto(snap, cat, d);
      if (!this.productosPorId.has(p.id)) {
        this.productos.push(p);
        this.productosPorId.set(p.id, p);
        this.renderGrid();
      }
      return this.productosPorId.get(p.id);
    };

    const variantes = [code];
    if (/^\d+$/.test(code)) variantes.push(Number(code));

    const buscarEnCategoria = async (cat) => {
      try {
        const colRef = tiendaSubCol(
          APP.localidad,
          "tiendas",
          APP.tiendaId,
          "productos",
          cat,
          cat,
        );
        const [porCodigo, byId] = await Promise.all([
          Promise.all(
            variantes.map((v) =>
              getDocs(query(colRef, where("codigo_barras", "==", v), limit(1))),
            ),
          ),
          code.includes("/")
            ? null
            : getDoc(
                tiendaSubDoc(
                  APP.localidad,
                  "tiendas",
                  APP.tiendaId,
                  "productos",
                  cat,
                  cat,
                  code,
                ),
              ),
        ]);
        for (const s of porCodigo)
          if (!s.empty) return registrar(s.docs[0], cat);
        if (byId?.exists()) return registrar(byId, cat);
      } catch (e) {
        console.warn("Búsqueda por código/ID:", e);
      }
      return null;
    };

    // Todas las categorías a la vez; responde apenas alguna lo encuentra
    return new Promise((resolve) => {
      let pendientes = this.categorias.length;
      if (!pendientes) return resolve(null);
      this.categorias.forEach((cat) =>
        buscarEnCategoria(cat).then((p) => {
          if (p) resolve(p);
          else if (--pendientes === 0) resolve(null);
        }),
      );
    });
  },
  async procesarCodigo(raw) {
    const code = String(raw || "").trim();
    if (code.length < 3) return false;

    // Mientras se elige la variante (o se procesa otro código), se ignoran más escaneos
    if (this._prodOpc || this._procesando) return false;
    this._procesando = true;

    try {
      if (!this.cargado) await this.cargarCatalogo();
      let p = this.productos.find(
        (x) => x.id === code || (x.codigoBarras && x.codigoBarras === code),
      );
      if (!p) {
        // Catálogo completo y reciente (menos de 10 min): si no está en memoria, no existe
        const fresco =
          this.catalogoCompleto && Date.now() - this.cargadoEn < 10 * 60 * 1000;
        if (!fresco) p = await this.buscarCodigoEnDB(code);
      }

      if (!p) {
        npBeep(false);
        showToast(`❌ "${code}" no coincide con ningún código ni ID`, true);
        return false;
      }

      npBeep(true);

      // Tiene variantes, pero ya no queda ninguna con stock
      if (p.tieneVariantes && !p.condiciones?.length) {
        showToast(`⚠️ "${p.nombre}" no tiene variantes disponibles`, true);
        return false;
      }

      // Tiene variantes: SIEMPRE se pregunta antes de agregar
      if (p.condiciones?.length) {
        this.abrirDetalle(p.id);
        return true;
      }
      const antes = this.cantEnCarrito(p.id);
      this.add(p.id);
      if (this.cantEnCarrito(p.id) > antes) showToast(`✅ ${p.nombre}`);
      return true;
    } finally {
      this._procesando = false;
    }
  },
};
