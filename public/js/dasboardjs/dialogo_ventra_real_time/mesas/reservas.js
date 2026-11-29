import { db } from "../../../db/db.js";
import { tiendaSubDoc } from "../../../rutas/rutas.js";
import { gruposMap, mesasMap } from "../nucleo/datos.js";
import { APP } from "../nucleo/estado.js";
import { showToast } from "../nucleo/utilidades.js";
import { detenerSoundLoopParaReserva } from "../sonidos/alarmas.js";
import { getPedidosDeMesa } from "./grid.js";
import { separarGrupoConPedidos } from "./traspaso.js";
import {
  Timestamp,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

export async function toggleReservaMesa(numeroMesa) {
  const mesaEntry = [...mesasMap.entries()].find(
    ([, m]) => m.numero_mesa === numeroMesa,
  );
  if (!mesaEntry) return;
  const [mesaDocId, m] = mesaEntry;
  const activos = getPedidosDeMesa(numeroMesa);
  if (activos.length > 0) {
    showToast("Esta mesa tiene pedidos activos, no se puede reservar", true);
    return;
  }
  const nuevaReserva = m.estado !== "reservada";
  let horaReservadaTs = null;

  if (nuevaReserva) {
    const horaTexto = window.prompt(
      "¿A qué hora llega el cliente? (formato 24h, ej: 14:20)",
      "",
    );
    if (horaTexto === null) return; // canceló
    const match = horaTexto.trim().match(/^(\d{1,2}):(\d{2})$/);
    if (!match) {
      showToast("Hora inválida, usa el formato HH:MM", true);
      return;
    }
    const [, hh, mm] = match;
    const fecha = new Date();
    fecha.setHours(Number(hh), Number(mm), 0, 0);
    if (fecha.getTime() < Date.now()) fecha.setDate(fecha.getDate() + 1); // si ya pasó, se asume mañana
    horaReservadaTs = Timestamp.fromDate(fecha);
  }

  try {
    const mesaRef = tiendaSubDoc(
      APP.localidad,
      "tiendas",
      APP.tiendaId,
      "mesas",
      mesaDocId,
    );
    await updateDoc(mesaRef, {
      estado: nuevaReserva ? "reservada" : "libre",
      hora_reservada: nuevaReserva ? horaReservadaTs : null,
      reservado_en: nuevaReserva ? serverTimestamp() : null,
    });
    showToast(
      nuevaReserva
        ? `🔒 Mesa ${numeroMesa} reservada`
        : `🔓 Reserva de mesa ${numeroMesa} quitada`,
    );
  } catch (err) {
    console.error("Error al reservar mesa:", err);
    showToast("❌ No se pudo actualizar la reserva", true);
  }
}

export async function rechazarReservaMesa(numeroMesa) {
  const entry = [...mesasMap.entries()].find(
    ([, m]) => m.numero_mesa === numeroMesa,
  );
  if (!entry) return;
  const [mesaDocId] = entry;
  detenerSoundLoopParaReserva([numeroMesa]);
  try {
    await updateDoc(
      tiendaSubDoc(APP.localidad, "tiendas", APP.tiendaId, "mesas", mesaDocId),
      { estado: "libre", reserva: null, reservado_en: null },
    );
    showToast("🚫 Reserva rechazada");
  } catch (err) {
    console.error("Error rechazando reserva:", err);
    showToast("❌ No se pudo rechazar la reserva", true);
  }
}
function parseHoraReservaAHoy(horaStr) {
  const match = (horaStr || "").trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const fecha = new Date();
  fecha.setHours(Number(match[1]), Number(match[2]), 0, 0);
  if (fecha.getTime() < Date.now()) fecha.setDate(fecha.getDate() + 1);
  return Timestamp.fromDate(fecha);
}

export async function aceptarReservaMesa(numeroMesa) {
  const entry = [...mesasMap.entries()].find(
    ([, m]) => m.numero_mesa === numeroMesa,
  );
  if (!entry) return;
  const [mesaDocId, m] = entry;
  detenerSoundLoopParaReserva([numeroMesa]);
  try {
    await updateDoc(
      tiendaSubDoc(APP.localidad, "tiendas", APP.tiendaId, "mesas", mesaDocId),
      {
        estado: "reservada",
        reservado_en: serverTimestamp(),
        hora_reservada: parseHoraReservaAHoy(m.reserva?.hora) || null,
      },
    );
    showToast("🔔 Reserva aceptada");
  } catch (err) {
    console.error("Error aceptando reserva:", err);
    showToast("❌ No se pudo aceptar la reserva", true);
  }
}

export async function aceptarReservaGrupo(grupoId) {
  const grupo = gruposMap.get(grupoId);
  const miembros = grupo?.mesas || [];
  const horaTs = parseHoraReservaAHoy(grupo?.reserva?.hora) || null;
  detenerSoundLoopParaReserva(miembros.map((m) => m.numero));
  try {
    const batch = writeBatch(db);
    miembros.forEach((m) => {
      batch.set(
        tiendaSubDoc(APP.localidad, "tiendas", APP.tiendaId, "mesas", m.id),
        {
          estado: "reservada",
          reservado_en: serverTimestamp(),
          hora_reservada: horaTs,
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
      {
        estado: "reservado",
        reservado_en: serverTimestamp(),
        hora_reservada: horaTs,
      },
      { merge: true },
    );
    await batch.commit();
    showToast("🔔 Reserva de grupo aceptada");
  } catch (err) {
    console.error("Error aceptando reserva de grupo:", err);
    showToast("❌ No se pudo aceptar la reserva", true);
  }
}

export async function rechazarReservaGrupo(grupoId) {
  const grupo = gruposMap.get(grupoId);
  const miembros = grupo?.mesas || [];
  detenerSoundLoopParaReserva(miembros.map((m) => m.numero));
  try {
    const batch = writeBatch(db);
    miembros.forEach((m) => {
      batch.set(
        tiendaSubDoc(APP.localidad, "tiendas", APP.tiendaId, "mesas", m.id),
        {
          estado: "libre",
          grupoId: null,
          grupo_color: null,
          reserva: null,
          reservado_en: null,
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
    await batch.commit();
    showToast("🚫 Reserva de grupo rechazada");
  } catch (err) {
    console.error("Error rechazando reserva de grupo:", err);
    showToast("❌ No se pudo rechazar la reserva", true);
  }
}

/* Quita la reserva de un GRUPO de mesas reservadas juntas: libera cada mesa y cierra el grupo */
export async function quitarReservaGrupo(grupoId) {
  const grupo = gruposMap.get(grupoId);
  const miembros =
    grupo?.mesas ||
    [...mesasMap.entries()]
      .filter(([, m]) => m.grupoId === grupoId)
      .map(([id, m]) => ({ id }));
  if (!miembros.length) return;
  try {
    const batch = writeBatch(db);
    miembros.forEach((m) => {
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
          grupoId: null,
          grupo_color: null,
          reservado_en: null,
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
    await batch.commit();
    showToast("🔓 Reserva del grupo quitada, mesas liberadas");
  } catch (err) {
    console.error("Error al quitar la reserva del grupo:", err);
    showToast("❌ No se pudo quitar la reserva del grupo", true);
  }
}

/* Desagrupa un grupo de mesas y las devuelve al grid como celdas individuales.
           - Si el grupo NO tiene pedidos activos (reservado o quedó "huérfano"), simplemente
             se separan y quedan libres.
           - Si el grupo SÍ tiene un pedido activo (ocupado), se pide confirmación porque el
             pedido compartido seguirá existiendo en la base de datos, pero dejará de estar
             vinculado visualmente a estas mesas. */
export async function desagruparGrupo(grupoId) {
  const grupo = gruposMap.get(grupoId);
  if (grupo?.pedido) return separarGrupoConPedidos(grupoId);
  const miembrosMap = [...mesasMap.entries()].filter(
    ([, m]) => m.grupoId === grupoId,
  );
  if (!miembrosMap.length) return;

  const activos = miembrosMap.reduce(
    (acc, [, m]) => acc + getPedidosDeMesa(m.numero_mesa).length,
    0,
  );

  if (activos > 0) {
    const ok = window.confirm(
      "Este grupo tiene un pedido activo compartido. Al desagrupar, las mesas se separarán " +
        "pero el pedido NO se marcará como pagado (seguirá existiendo en el sistema). ¿Deseas continuar?",
    );
    if (!ok) return;
  }

  try {
    const batch = writeBatch(db);
    miembrosMap.forEach(([mesaDocId]) => {
      const mesaRef = tiendaSubDoc(
        APP.localidad,
        "tiendas",
        APP.tiendaId,
        "mesas",
        mesaDocId,
      );
      batch.set(
        mesaRef,
        {
          estado: "libre",
          grupoId: null,
          grupo_color: null,
          reservado_en: null,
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
    await batch.commit();
    showToast("⇱ Mesas desagrupadas");
  } catch (err) {
    console.error("Error al desagrupar mesas:", err);
    showToast("❌ No se pudo desagrupar el grupo", true);
  }
}
