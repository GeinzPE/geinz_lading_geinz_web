import { db } from "../../../db/db.js";
import { tiendaSubDoc } from "../../../rutas/rutas.js";
import { closeDetail } from "../dialogos/detalle-pedido.js";
import { mostrarPostCobro, snapshotCobro } from "../dialogos/post-cobro.js";
import { bellRingFeedback } from "../notificaciones/notificaciones.js";
import { gruposMap, mesasMap } from "../nucleo/datos.js";
import { APP } from "../nucleo/estado.js";
import { datosVendedor } from "../nucleo/sesion.js";
import { showToast } from "../nucleo/utilidades.js";
import { devolverPuntosCuponSiAplica } from "../pedidos/puntos-cliente.js";
import { descontarStockPedido } from "../pedidos/stock.js";
import { detenerSoundLoopParaPedidoMesa } from "../sonidos/alarmas.js";
import {
  notificarStockAgotado,
  playStockAgotadoAlarm,
} from "../sonidos/sonidos.js";
import { getPedidosDeMesa } from "./grid.js";
import {
  serverTimestamp,
  updateDoc,
  writeBatch,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

export async function liberarMesa(numeroMesa, btnEl) {
  const activos = getPedidosDeMesa(numeroMesa);
  const mesaEntry = [...mesasMap.entries()].find(
    ([, m]) => m.numero_mesa === numeroMesa,
  );
  if (!activos.length && mesaEntry?.[1]?.estado !== "ocupado") return;
  if (btnEl) btnEl.disabled = true;
  const snapCobro = activos.length ? snapshotCobro(activos, numeroMesa) : null;
  const cerrarODetalle = () =>
    snapCobro ? mostrarPostCobro(snapCobro) : closeDetail();
  try {
    const grupoId = activos[0]?.[1]?.grupoId || mesaEntry?.[1]?.grupoId || null;

    if (grupoId) {
      // Mesa agrupada: liberamos TODAS las mesas del grupo de una sola vez
      const grupo = gruposMap.get(grupoId);
      const batch = writeBatch(db);
      (grupo?.mesas || []).forEach((m) => {
        const mesaRef = tiendaSubDoc(
          APP.localidad,
          "tiendas",
          APP.tiendaId,
          "mesas",
          m.id,
        );
        batch.set(
          mesaRef,
          {
            estado: "libre",
            pago: "pagado",
            grupoId: null,
            grupo_color: null,
            reservado_en: null,
            hora_reservada: null,
          },
          { merge: true },
        );
      });
      batch.set(
        tiendaSubDoc(
          APP.localidad,
          "tiendas",
          APP.tiendaId,
          "grupos_mesas",
          grupoId,
        ),
        { estado: "cerrado" },
        { merge: true },
      );
      if (grupo?.pedidoGrupoDocId) {
        batch.set(
          tiendaSubDoc(
            APP.localidad,
            "tiendas",
            APP.tiendaId,
            "pedidos",
            grupo.pedidoGrupoDocId,
          ),
          {
            estado: "entregado",
            actualizado: serverTimestamp(),
            ...datosVendedor(),
          },
          { merge: true },
        );
      }
      let agotadosGrupo = [];
      if (grupo?.pedido)
        agotadosGrupo = await descontarStockPedido(grupo.pedido);
      await batch.commit();
      showToast("🍽️ Mesas agrupadas liberadas y pedido marcado como pagado");
      if (agotadosGrupo.length) {
        playStockAgotadoAlarm();
        bellRingFeedback();
        const nombres = agotadosGrupo.map((a) => a.nombre).join(", ");
        showToast(`📦 Sin stock: ${nombres}`, true);
        notificarStockAgotado(nombres);
      }
      cerrarODetalle();
      return;
    }

    if (!activos.length) {
      // Mesa ocupada manualmente (sin pedido registrado todavía): solo se libera
      if (mesaEntry) {
        await updateDoc(
          tiendaSubDoc(
            APP.localidad,
            "tiendas",
            APP.tiendaId,
            "mesas",
            mesaEntry[0],
          ),
          {
            estado: "libre",
            pago: "pagado",
            pedido: null,
            reservado_en: null,
            hora_reservada: null,
          },
        );
      }
      showToast("🍽️ Mesa liberada");
      closeDetail();
      return;
    }

    const resultados = await Promise.all(
      activos.map(async ([mesaDocId, pseudoPedido]) => {
        const mesaRef = tiendaSubDoc(
          APP.localidad,
          "tiendas",
          APP.tiendaId,
          "mesas",
          mesaDocId,
        );
        const tareas = [
          updateDoc(mesaRef, {
            estado: "libre",
            pago: "pagado",
            pedido: null,
            reservado_en: null,
            hora_reservada: null,
          }),
        ];

        const agotadosMesa = await descontarStockPedido(pseudoPedido);

        if (pseudoPedido.pedidoDocId) {
          const pedidoRef = tiendaSubDoc(
            APP.localidad,
            "tiendas",
            APP.tiendaId,
            "pedidos",
            pseudoPedido.pedidoDocId,
          );
          tareas.push(
            updateDoc(pedidoRef, {
              estado: "entregado",
              actualizado: serverTimestamp(),
              stock_descontado: true,
              ...datosVendedor(),
            }),
          );
        }
        await Promise.all(tareas);
        return agotadosMesa;
      }),
    );

    const agotadosTotal = resultados.flat();
    showToast("🍽️ Mesa liberada y pedido marcado como pagado");
    if (agotadosTotal.length) {
      playStockAgotadoAlarm();
      bellRingFeedback();
      const nombres = agotadosTotal.map((a) => a.nombre).join(", ");
      showToast(`📦 Sin stock: ${nombres}`, true);
      notificarStockAgotado(nombres);
    }
    cerrarODetalle();
  } catch (err) {
    console.error("Error liberando mesa:", err);
    showToast("❌ No se pudo liberar la mesa", true);
    if (btnEl) btnEl.disabled = false;
  }
}
export async function rechazarPedidoMesa(numeroMesa, btnEl) {
  const activos = getPedidosDeMesa(numeroMesa);
  if (!activos.length) return;
  if (btnEl) btnEl.disabled = true;
  try {
    const grupoId = activos[0]?.[1]?.grupoId || null;

    if (grupoId) {
      const grupo = gruposMap.get(grupoId);
      const batch = writeBatch(db);
      (grupo?.mesas || []).forEach((m) => {
        const mesaRef = tiendaSubDoc(
          APP.localidad,
          "tiendas",
          APP.tiendaId,
          "mesas",
          m.id,
        );
        batch.set(
          mesaRef,
          {
            estado: "libre",
            pago: "pendiente",
            grupoId: null,
            grupo_color: null,
            reservado_en: null,
            hora_reservada: null,
          },
          { merge: true },
        );
      });
      batch.set(
        tiendaSubDoc(
          APP.localidad,
          "tiendas",
          APP.tiendaId,
          "grupos_mesas",
          grupoId,
        ),
        { estado: "cerrado" },
        { merge: true },
      );
      let pedidoRechazadoData = null;
      if (grupo?.pedidoGrupoDocId) {
        batch.set(
          tiendaSubDoc(
            APP.localidad,
            "tiendas",
            APP.tiendaId,
            "pedidos",
            grupo.pedidoGrupoDocId,
          ),
          { estado: "rechazado", actualizado: serverTimestamp() },
          { merge: true },
        );
        pedidoRechazadoData = {
          id: grupo.pedidoGrupoDocId,
          data: grupo.pedido,
        };
      }
      await batch.commit();
      showToast("🍽️ Pedido de mesas agrupadas rechazado");
      if (pedidoRechazadoData?.data) {
        await devolverPuntosCuponSiAplica(
          pedidoRechazadoData.id,
          pedidoRechazadoData.data,
        );
      }
      closeDetail();
      return;
    }

    await Promise.all(
      activos.map(async ([mesaDocId, pseudoPedido]) => {
        const mesaRef = tiendaSubDoc(
          APP.localidad,
          "tiendas",
          APP.tiendaId,
          "mesas",
          mesaDocId,
        );
        const tareas = [
          updateDoc(mesaRef, {
            estado: "libre",
            pago: "pendiente",
            pedido: null,
            reservado_en: null,
            hora_reservada: null,
          }),
        ];
        if (pseudoPedido.pedidoDocId) {
          tareas.push(
            updateDoc(
              tiendaSubDoc(
                APP.localidad,
                "tiendas",
                APP.tiendaId,
                "pedidos",
                pseudoPedido.pedidoDocId,
              ),
              { estado: "rechazado", actualizado: serverTimestamp() },
            ),
          );
        }
        await Promise.all(tareas);
        if (pseudoPedido.pedidoDocId) {
          await devolverPuntosCuponSiAplica(
            pseudoPedido.pedidoDocId,
            pseudoPedido,
          );
        }
      }),
    );

    showToast("🍽️ Pedido de mesa rechazado, mesa liberada");
    closeDetail();
  } catch (err) {
    console.error("Error rechazando pedido de mesa:", err);
    showToast("❌ No se pudo rechazar el pedido", true);
    if (btnEl) btnEl.disabled = false;
  }
}
export async function aceptarPedidoMesa(numeroMesa, btnEl) {
  const activos = getPedidosDeMesa(numeroMesa);
  if (!activos.length) return;
  if (btnEl) btnEl.disabled = true;

  try {
    const [, pseudoPedido] = activos[0];

    if (pseudoPedido.grupoId) {
      const grupo = gruposMap.get(pseudoPedido.grupoId);
      if (grupo?.pedido) {
        await updateDoc(
          tiendaSubDoc(
            APP.localidad,
            "tiendas",
            APP.tiendaId,
            "grupos_mesas",
            pseudoPedido.grupoId,
          ),
          { pedido: { ...grupo.pedido, estadoMozo: "confirmado" } },
        );
      }
      if (grupo?.pedidoGrupoDocId) {
        await updateDoc(
          tiendaSubDoc(
            APP.localidad,
            "tiendas",
            APP.tiendaId,
            "pedidos",
            grupo.pedidoGrupoDocId,
          ),
          { estadoMozo: "confirmado" },
        );
      }
    } else {
      const mesaEntry = [...mesasMap.entries()].find(
        ([, m]) => m.numero_mesa === numeroMesa,
      );
      if (!mesaEntry) return;
      const [mesaDocId, m] = mesaEntry;
      if (m.pedido) {
        await updateDoc(
          tiendaSubDoc(
            APP.localidad,
            "tiendas",
            APP.tiendaId,
            "mesas",
            mesaDocId,
          ),
          { pedido: { ...m.pedido, estadoMozo: "confirmado" } },
        );
      }
      if (pseudoPedido.pedidoDocId) {
        await updateDoc(
          tiendaSubDoc(
            APP.localidad,
            "tiendas",
            APP.tiendaId,
            "pedidos",
            pseudoPedido.pedidoDocId,
          ),
          { estadoMozo: "confirmado" },
        );
      }
    }

    detenerSoundLoopParaPedidoMesa(numeroMesa);
    showToast("🍽️ Pedido aceptado");
    closeDetail();
  } catch (err) {
    console.error("Error aceptando pedido de mesa:", err);
    showToast("❌ No se pudo aceptar el pedido", true);
    if (btnEl) btnEl.disabled = false;
  }
}
