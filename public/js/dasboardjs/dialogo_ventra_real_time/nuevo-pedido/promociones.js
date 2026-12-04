import { tiendaSubCol } from "../../../rutas/rutas.js";
import { APP } from "../nucleo/estado.js";
import { escapeHtml } from "../nucleo/utilidades.js";
import { iconoPago, metodosPagoActivos } from "../pedidos/metodos-pago.js";
import { parseFechaHoraLimaOferta } from "./ofertas.js";
import { tieneQrPago } from "../dialogos/qr-pago.js";
import { getDocs } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

export const NP_PAGOS_PROMOS = {
  renderMetodosPago() {
    const row = document.getElementById("npPagoRow");
    if (!row) return;
    let m = metodosPagoActivos(); // lee bizDataGlobal.metodos_pago (enable === true)
    if (!m.length) m = [{ clave: "efectivo", ico: "💵", label: "Efectivo" }];
    row.innerHTML = m
      .map(
        (x, i) =>
          `<button type="button" class="np-pago-btn${i === 0 ? " active" : ""}" data-pago="${escapeHtml(x.label)}" data-clave="${x.clave}">${iconoPago(x.clave)}<span>${escapeHtml(x.label)}</span>${tieneQrPago(x.clave) ? `<span class="np-pago-mas" data-qr-pago title="Ver QR y número">⋮</span>` : ""}</button>`,
      )
      .join("");
    this.metodoPago = m[0].label;
  },
  async cargarPromos() {
    const out = [];
    const biz = APP.bizDataGlobal;
    const now = Date.now();
    const mk = (o) => ({
      condiciones: [],
      stock: null,
      descuento: null,
      variantesObligatoria: true,
      variantesMultiples: false,
      variantesConCantidad: false,
      esPromo: true,
      ...o,
      nombreNorm: this.normalizeText(o.nombre),
    });

    // Banner clickeable con precio
    const b = biz?.banner;
    const bPrecio = Number(b?.precio) || 0;
    const bDesc = String(b?.descripcion || "").trim();
    if (
      b?.activo === true &&
      b?.clickeable === true &&
      b?.imagen &&
      bDesc &&
      bPrecio > 0
    ) {
      out.push(
        mk({
          id: "promo__banner",
          nombre: bDesc.slice(0, 80),
          categoria: "Promociones",
          precio: bPrecio,
          imagen: b.imagen,
        }),
      );
    }

    // Promociones normales (ofertas 🔥)
    const raw = biz?.img_tienda?.lista_img?.promociones;
    if (raw && typeof raw === "object") {
      Object.entries(raw).forEach(([pid, p]) => {
        if (!p || typeof p !== "object") return;
        const precio = Number(p.precio) || 0;
        if (precio <= 0) return;
        const desc = String(p.descripcion || "").trim();
        out.push(
          mk({
            id: `promo__${pid}`,
            nombre: (desc || "Promoción").slice(0, 80),
            categoria: "ofertas 🔥",
            precio,
            imagen: p.imagen || "",
          }),
        );
      });
    }

    // Ofertas del momento (con hora/fecha de vencimiento)
    try {
      const snap = await getDocs(
        tiendaSubCol(
          APP.localidad,
          "tiendas",
          APP.tiendaId,
          "promociones_geinz",
        ),
      );
      snap.forEach((ds) => {
        const data = ds.data();
        const fh = data.datos_hora_fecha || {};
        const info = data.informacion || data;
        if (data.estado !== "activo" || fh.activo === false) return;
        const ini = fh.timestamp_inicio?.toMillis
          ? fh.timestamp_inicio.toMillis()
          : null;
        if (ini && ini > now) return;
        let fin = fh.timestamp_fin?.toMillis
          ? fh.timestamp_fin.toMillis()
          : null;
        if (fin === null && fh.fecha_fin)
          fin = parseFechaHoraLimaOferta(fh.fecha_fin, fh.hora_fin);
        if (fin === null || fin < now) return;
        const precio = Number(data.precio_publicacion) || 0;
        if (precio <= 0) return;
        const img =
          data.img_container?.lista_img?.[0] ||
          data.img_container?.logo_img ||
          "";
        const titulo =
          String(info.titulo || "").trim() ||
          String(info.descripcion || "").trim() ||
          "Oferta";
        out.push(
          mk({
            id: `promo__activa_${ds.id}`,
            nombre: titulo.slice(0, 80),
            categoria: "momentaneas⏰",
            precio,
            imagen: img,
            esOfertaTiempo: true,
            expiraEn: fin,
          }),
        );
      });
    } catch (e) {
      console.warn("No se pudieron cargar las ofertas activas:", e);
    }
    return out;
  },
};
