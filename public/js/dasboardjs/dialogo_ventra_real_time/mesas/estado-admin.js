import { db } from "../../../db/db.js";
import { tiendaSubDoc } from "../../../rutas/rutas.js";
import { renderMesaDetail } from "../dialogos/detalle-mesa.js";
import { gruposMap, mesasMap } from "../nucleo/datos.js";
import { APP } from "../nucleo/estado.js";
import { showToast } from "../nucleo/utilidades.js";
import { derivarEstadoMesa, estItem } from "./estado-visual.js";
import { getPedidosDeMesa, renderMesaGrid } from "./grid.js";
import { sinUndef } from "./traspaso.js";
import { writeBatch } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

/* ══════════════ ESTADO DE MESA + CONFIG DE MESAS ══════════════ */
export function setEstadoMesaAdmin(numero, nuevo) {
  const act = getPedidosDeMesa(numero)[0];
  if (!act) return;
  const [mesaDocId, pp] = act;
  const esGrupo = !!pp.grupoId;
  const dueno = esGrupo ? gruposMap.get(pp.grupoId) : mesasMap.get(mesaDocId);
  if (!dueno?.pedido) return;

  // 1) Cambio LOCAL inmediato: la tarjeta y el modal cambian al toque
  // 1) Cambio LOCAL inmediato: la tarjeta y el modal cambian al toque
  const base = dueno.pedido;
  const productos = (base.productos || []).map((it) => {
    const cur = estItem(it, base);
    return cur === "entregado" || cur === nuevo
      ? { ...it, estadoItem: cur }
      : { ...it, estadoItem: nuevo };
  });
  const despues = {
    ...base,
    productos,
    estadoMesa: derivarEstadoMesa(productos, nuevo),
  };
  dueno.pedido = despues;
  renderMesaGrid();
  if (APP.activeModalId === `mesa:${numero}`) renderMesaDetail(numero);
  showToast(
    nuevo === "entregado" ? "🍽️ Marcado como entregado" : "🔥 En preparación",
  );

  // 2) Base de datos en segundo plano (sin await)
  const b = writeBatch(db);
  if (esGrupo)
    b.set(
      tiendaSubDoc(
        APP.localidad,
        "tiendas",
        APP.tiendaId,
        "grupos_mesas",
        pp.grupoId,
      ),
      { pedido: sinUndef(despues) },
      { merge: true },
    );
  else
    b.set(
      tiendaSubDoc(APP.localidad, "tiendas", APP.tiendaId, "mesas", mesaDocId),
      { pedido: sinUndef(despues) },
      { merge: true },
    );
  if (pp.pedidoDocId)
    b.set(
      tiendaSubDoc(
        APP.localidad,
        "tiendas",
        APP.tiendaId,
        "pedidos",
        pp.pedidoDocId,
      ),
      { estadoMesa: despues.estadoMesa, productos: sinUndef(productos) },
      { merge: true },
    );
  b.commit().catch((e) => {
    console.error(e);
    showToast("❌ No se pudo guardar, se revirtió el estado", true);
  });
}
