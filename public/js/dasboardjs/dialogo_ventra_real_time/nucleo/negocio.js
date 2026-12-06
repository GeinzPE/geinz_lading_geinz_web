import { db } from "../../../db/db.js";
import { tiendaDoc, tiendaServiciosDoc } from "../../../rutas/rutas.js";
import {
  cachearConfigComprobante,
  imprimirComprobante,
  prepararCfgComprobante,
  registrarComprobante,
} from "../../comprobantes.js";
import { aplicarDeliveryDesdeDB } from "../controles/tarifa-delivery.js";
import { recalcularOrigenRuta } from "../delivery/mapa.js";
import { APP } from "./estado.js";
import { showToast } from "./utilidades.js";
import {
  collection,
  getDoc,
  getDocs,
  limit,
  query,
  where,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { imprimirComprobanteTiquetera } from "../dialogos/tiquetera.js";
async function resolverAliasNegocio(data) {
  // Si el doc de la tienda ya guarda el alias, se usa directo
  const directo = data?.alias || data?.alias_tienda || data?.alias_url;
  if (directo) return String(directo);

  // Si no, se busca en alias_tiendas (donde id == tiendaId)
  try {
    const snap = await getDocs(
      query(
        collection(db, "alias_tiendas"),
        where("id", "==", APP.tiendaId),
        limit(1),
      ),
    );
    if (!snap.empty) return snap.docs[0].id; // el id del doc ES el alias
  } catch (e) {
    console.warn("No se pudo resolver el alias del negocio:", e);
  }
  return null;
}
function limpiarDominio(d) {
  if (!d || typeof d !== "string") return null;
  const limpio = d
    .trim()
    .replace(/^https?:\/\//i, "") // quita http(s)://
    .replace(/\/.*$/, ""); // quita cualquier ruta
  return limpio || null;
}

export async function imprimirComprobantePedido(pedido) {
  try {
    const id = pedido.id || pedido.pedidoDocId || null;
    const datos = {
      ...pedido,
      id,
      negocio: {
        id: APP.tiendaId,
        nombre: APP.bizNombreGlobal,
        localidad: APP.localidad,
      },
    };
    // hereda: fuente, toggles, datos del negocio, QR de seguimiento
    const cfg = await prepararCfgComprobante(
      APP.tiendaId,
      APP.localidad,
      datos,
      {
        tiendaData: APP.bizDataGlobal,
        nombre: APP.bizNombreGlobal,
      },
    );
    const numero = await registrarComprobante(
      APP.tiendaId,
      APP.localidad,
      datos,
      cfg,
    );
    if (!(await imprimirComprobanteTiquetera(datos, cfg, { numero })))
      await imprimirComprobante(datos, cfg, { numero });
  } catch (e) {
    console.error(e);
    showToast("❌ No se pudo imprimir el comprobante", true);
  }
}
/* ══════════════ Datos del negocio ══════════════ */
async function resolverDominioServicios() {
  try {
    const snap = await getDoc(tiendaServiciosDoc(APP.localidad, APP.tiendaId));
    if (!snap.exists()) return undefined;
    const d = snap.data() || {};
    const ap = d.apartados_dasboard || {};
    const flag =
      d.dominio_personalizado ??
      d.dominio_perzonalizado ??
      ap.dominio_personalizado ??
      ap.dominio_perzonalizado;
    const dominio = String(d.dominio || "")
      .trim()
      .replace(/^https?:\/\//i, "")
      .replace(/\/+$/, "");
    return flag === true && dominio ? dominio : null;
  } catch {
    return undefined;
  }
}
export async function cargarNegocio() {
  try {
    const ref = tiendaDoc(APP.localidad, "tiendas", APP.tiendaId);
    const snap = await getDoc(ref);
    const data = snap.exists() ? snap.data() : null;
    APP.bizDataGlobal = data;
    if (APP.tiendaId)
      cachearConfigComprobante(APP.tiendaId, data?.config_comprobante);
    aplicarDeliveryDesdeDB(data?.delivery);
    APP.bizDominioGlobal = limpiarDominio(
      data?.dominio_propio ||
        data?.dominio_personalizado ||
        data?.dominio ||
        data?.custom_domain ||
        null,
    );
    APP.bizAliasGlobal = await resolverAliasNegocio(data);
    const domServ = await resolverDominioServicios();
    if (domServ !== undefined) APP.bizDominioGlobal = domServ;
    const nombre = data ? data.nombre_tienda || data.nombre : null;
    APP.bizNombreGlobal = nombre || "Geinz";
    APP.bizLogoUrl = data?.img_tienda?.logo_tienda || "";
    recalcularOrigenRuta();
    document.title = `Pedidos en vivo · ${nombre || "Geinz"}`;
    window.dispatchEvent(new Event("geinz:modo-pedidos"));
  } catch {}
}

export function iniciarNegocio() {
  window.imprimirComprobantePedido = imprimirComprobantePedido;
  window.imprimirComprobantePedido = imprimirComprobantePedido;
  window.imprimirComprobantePedido = imprimirComprobantePedido;
  window.imprimirComprobantePedido = imprimirComprobantePedido;
}
