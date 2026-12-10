import { entradasDeOpcion } from "../nucleo/utilidades.js";
import { descuentoVigente } from "./ofertas.js";

export const NP_PRECIOS = {
  /* ── Progreso de carga ── */
  mostrarSkeletons() {
    const grid = document.getElementById("npGrid");
    const empty = document.getElementById("npEmpty");
    if (empty) empty.style.display = "none";
    this.cardEls.clear();
    grid.innerHTML = Array.from({ length: 12 })
      .map(
        () => `
      <div class="np-skel">
        <div class="s-img"></div>
        <div class="s-line"></div>
        <div class="s-line short"></div>
      </div>`,
      )
      .join("");
  },
  setProgreso(pct, texto = "") {
    const wrap = document.getElementById("npProgress");
    const bar = document.getElementById("npProgressBar");
    const txt = document.getElementById("npProgressTxt");
    if (!wrap || !bar) return;
    wrap.classList.add("show");
    if (pct === null) {
      wrap.classList.add("indeterminate");
    } else {
      wrap.classList.remove("indeterminate");
      bar.style.width = Math.min(100, Math.max(0, pct)) + "%";
    }
    if (txt) txt.textContent = texto;
  },
  ocultarProgreso() {
    const wrap = document.getElementById("npProgress");
    const bar = document.getElementById("npProgressBar");
    const txt = document.getElementById("npProgressTxt");
    if (bar) bar.style.width = "100%";
    setTimeout(() => {
      wrap?.classList.remove("show", "indeterminate");
      if (bar) bar.style.width = "0%";
      if (txt) txt.textContent = "";
    }, 450);
  },
  cartKeyFor(id, sel) {
    const claves = Object.keys(sel || {}).filter(
      (k) => entradasDeOpcion(sel[k]).length,
    );
    if (!claves.length) return id;
    return `${id}__${claves
      .sort()
      .map(
        (k) =>
          `${k}:${entradasDeOpcion(sel[k])
            .map(([n, c]) => `${n}*${c}`)
            .sort()
            .join("+")}`,
      )
      .join("|")}`;
  },
  calcPrecioFinal(p, sel) {
    const d = descuentoVigente(p.descuento);
    let precio = Number(p.precio) || 0;
    if (d) precio = +(precio * (1 - d.porcentaje / 100)).toFixed(2);
    if (!sel) return precio;
    (p.condiciones || []).forEach((cond) =>
      entradasDeOpcion(sel[cond.nombre]).forEach(([n, c]) => {
        const op = cond.opciones.find((o) => o.nombre === n);
        if (op?.costoAdicional) precio += op.costoAdicional * c;
      }),
    );
    return +precio.toFixed(2);
  },
  getStockDisponible(p, sel) {
    if (!sel || !p.condiciones?.length)
      return typeof p.stock === "number" ? p.stock : null;
    let min = null;
    p.condiciones.forEach((cond) =>
      entradasDeOpcion(sel[cond.nombre]).forEach(([n, c]) => {
        const op = cond.opciones.find((o) => o.nombre === n);
        if (op && typeof op.stock === "number") {
          const lineas = Math.floor(op.stock / (c || 1));
          min = min === null ? lineas : Math.min(min, lineas);
        }
      }),
    );
    return min;
  },
  mapearProducto(pDoc, categoria, d) {
    const grupos = (d.condiciones || []).map((c) => {
      const multiple = c.tipo
        ? c.tipo === "multiple"
        : d.variantesMultiples === true;
      return {
        nombre: c.nombre,
        multiple,
        obligatoria:
          c.obligatoria !== undefined
            ? c.obligatoria !== false
            : d.variantesObligatoria !== false,
        conCantidad:
          multiple &&
          (c.conCantidad !== undefined
            ? c.conCantidad === true
            : d.variantesConCantidad === true),
        max: Number(c.max) > 0 ? Math.floor(Number(c.max)) : null,
        opciones: (c.opciones || [])
          .filter(
            (o) => o.activo && (typeof o.stock !== "number" || o.stock > 0),
          )
          .map((o) => ({
            nombre: o.nombre,
            descripcion: String(o.descripcion || "").trim(),
            imagen: o.imagen?.url || "",
            costoAdicional: Number(o.costoAdicional) || 0,
            stock: typeof o.stock === "number" ? o.stock : null,
            exclusiva: o.exclusiva === true,
            todas: o.todas === true,
            agotado: o.agotado === true,
          })),
      };
    });
    const grupoAgotado = grupos.some(
      (g) =>
        g.nombre &&
        g.obligatoria &&
        (!g.opciones.length || g.opciones.every((o) => o.agotado)),
    );
    const condiciones = grupos.filter((g) => g.nombre && g.opciones.length > 0);
    return {
      id: pDoc.id,
      categoria,
      nombre: d.nombre || "Producto",
      nombreNorm: this.normalizeText(d.nombre || ""),
      precio: Number(d.precio) || 0,
      imagen: d.imagenes?.[0]?.url || "",
      stock: typeof d.stock === "number" ? d.stock : null,
      agotado: grupoAgotado,
      condiciones,
      descuento: d.descuento || null,
      pack: d.pack && Number(d.pack.cantidad) >= 2 && Number(d.pack.precio) >= 0 ? { cantidad: Math.floor(Number(d.pack.cantidad)), precio: Number(d.pack.precio) } : null,
      codigoBarras: String(d.codigo_barras ?? d.codigoBarras ?? "").trim(),
      descripcion: String(d.descripcion || "").trim(),
      menuFecha: d.menuFecha || null, // menú por fecha (se muestra el día en la tarjeta)
    };
  },
};
