// Datos (una sola carga)  (líneas 2471-2575 del original)
import { clienteDoc, tiendaServiciosDoc, tiendaDoc } from "../../rutas/rutas.js";
import { doc, getDoc, serverTimestamp, setDoc } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { estadoGlobal } from "./00-variables-compartidas.js";
import { db, localidad, productosGlobal, tiendaId } from "./01-config-de-enlaces.js";
import { entradasDe } from "./16-logica-del-carrito-map-o-1.js";
import { syncMainListCard } from "./19-pintar-sugeridos.js";
import { updateCartUI } from "./20-drawer-mobile.js";
import { renderCheckoutSummary } from "./22-modal-de-checkout-datos-del-cliente.js";
import { showToast } from "./23-chips-de-con-cuanto-paga.js";

let _siguiendoBusy = false;

async function seguirNegocioDesdeCarrito() {
  if (_siguiendoBusy || !estadoGlobal.usuarioLogeado || estadoGlobal.siguiendoTienda) return;
  _siguiendoBusy = true;
  try {
    const uid = estadoGlobal.usuarioLogeado.id;
    const ubic = estadoGlobal.bizData?.ubicacion || {};
    const clienteRef = clienteDoc(localidad, tiendaId, uid);
    const favoritoRef = doc(
      db,
      "Trabajadores_Usuarios_Drivers",
      "users",
      "users",
      uid,
      "favoritos",
      tiendaId,
    );

    const yaExiste = await getDoc(clienteRef);
    const dataCliente = {
      id: uid,
      id_usuario: uid,
      fecha_inicio: serverTimestamp(),
      ultimo_consumo: serverTimestamp(),
    };
    if (!yaExiste.exists()) dataCliente.puntos = 0;

    await Promise.all([
      setDoc(favoritoRef, {
        id_tienda_lugar: tiendaId,
        img_tienda_lugar: estadoGlobal.bizData?.img_tienda?.logo_tienda || "",
        latitud: ubic.latitud ?? null,
        longitud: ubic.longitud ?? null,
        localidad_lugar_tienda: localidad,
        nombre_lugar_tienda: estadoGlobal.bizData?.nombre_tienda || estadoGlobal.bizData?.nombre || "",
        timesLap_local: String(Date.now()),
      }),
      setDoc(clienteRef, dataCliente, { merge: true }),
    ]);

    estadoGlobal.siguiendoTienda = true;
    showToast(`✅ Ahora sigues a ${estadoGlobal.bizNombre}`);
    updateCartUI();
    renderCheckoutSummary?.();
    // refresca las tarjetas para que cambie "Sigue la tienda para ganar puntos" por "+X pts"
    productosGlobal.forEach((p) => syncMainListCard(p.id));
  } catch (e) {
    console.error("Error al seguir:", e);
    showToast("No se pudo seguir, intenta de nuevo");
  } finally {
    _siguiendoBusy = false;
  }
}

async function loadTipoTienda() {
  try {
    const s = await getDoc(tiendaServiciosDoc(localidad, tiendaId));
    const d = s.exists() ? s.data() : {};
    const tipo = String(d?.panel_admin?.tipo_tienda ?? d?.tipo_tienda ?? "")
      .toLowerCase()
      .trim();
    return tipo ? tipo === "fisica" : null;
  } catch (e) {
    console.warn("No se pudo leer tipo_tienda:", e.message);
    return null;
  }
}

/* ══════════════ Datos (una sola carga) ══════════════ */
async function loadTienda() {
  try {
    const ref = tiendaDoc(localidad, "tiendas", tiendaId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    return { id: snap.id, ...snap.data() };
  } catch {
    return null;
  }
}

function getStockInfo(p, seleccion) {
  if (seleccion && p.condiciones && p.condiciones.length) {
    let minStock = null;
    let minLabel = null;
    p.condiciones.forEach((cond) => {
      entradasDe(seleccion[cond.nombre]).forEach(([elegido, cant]) => {
        const op = cond.opciones.find((o) => o.nombre === elegido);
        if (op && typeof op.stock === "number") {
          // Si cada línea del carrito pide "cant" unidades de esta opción,
          // el máximo de líneas (cantidad de producto) que se pueden agregar es stock/cant
          const disponibleLineas = Math.floor(op.stock / (cant || 1));
          if (minStock === null || disponibleLineas < minStock) {
            minStock = disponibleLineas;
            minLabel = elegido;
          }
        }
      });
    });
    return { stock: minStock, label: minLabel };
  }
  return { stock: typeof p.stock === "number" ? p.stock : null, label: null };
}

// Se mantiene por compatibilidad, por si algo más del código todavía la usa
function getStockDisponible(p, seleccion) {
  return getStockInfo(p, seleccion).stock;
}

export { getStockInfo, loadTienda, loadTipoTienda, seguirNegocioDesdeCarrito };
