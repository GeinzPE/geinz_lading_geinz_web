import { db } from "../../../db/db.js";
import { tiendaSubCol, tiendaSubDoc } from "../../../rutas/rutas.js";
import { gruposMap, mesasMap } from "../nucleo/datos.js";
import { APP } from "../nucleo/estado.js";
import { mesasSeleccionadas } from "../nucleo/filtros-estado.js";
import { fmtMoney, showToast } from "../nucleo/utilidades.js";
import { colorParaEstadoGrupo } from "./colores-grupo.js";
import { getPedidosDeMesa, renderMesaGrid } from "./grid.js";
import { separarGrupoConPedidos } from "./traspaso.js";
import {
  Timestamp,
  doc,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

/* ══════════════ Reserva/ocupación grupal de mesas ══════════════ */
function parseMesasInput() {
  if (!mesasSeleccionadas.size) return null;
  const numeros = [...mesasSeleccionadas]
    .map((mesaDocId) => mesasMap.get(mesaDocId)?.numero_mesa)
    .filter((n) => n !== undefined && n !== null);
  return numeros.length ? numeros : null;
}

export function toggleSeleccionMesa(mesaDocId) {
  if (mesasSeleccionadas.has(mesaDocId)) mesasSeleccionadas.delete(mesaDocId);
  else mesasSeleccionadas.add(mesaDocId);
  renderMesaGrid();
}

/* Seleccionar/deseleccionar un grupo entero (todas sus mesas a la vez), igual que
           se seleccionan mesas individuales — así se puede agrupar, liberar o desagrupar
           varios grupos/mesas sueltas juntos desde la barra de selección. */
export function toggleSeleccionGrupo(grupoId) {
  const miembros = [...mesasMap.entries()]
    .filter(([, m]) => m.grupoId === grupoId)
    .map(([id]) => id);
  if (!miembros.length) return;
  const todasSeleccionadas = miembros.every((id) => mesasSeleccionadas.has(id));
  miembros.forEach((id) => {
    if (todasSeleccionadas) mesasSeleccionadas.delete(id);
    else mesasSeleccionadas.add(id);
  });
  renderMesaGrid();
}

export function limpiarSeleccionMesas() {
  mesasSeleccionadas.clear();
  renderMesaGrid();
}

export function pintarBarraSeleccion() {
  const label = document.getElementById("mesasSelLabel");
  const totalEl = document.getElementById("mesasSelTotal");
  const cancelBtn = document.getElementById("mesasGrupoCancelarBtn");
  const reservarBtn = document.getElementById("mesasGrupoReservarBtn");
  const ocuparBtn = document.getElementById("mesasGrupoOcuparBtn");
  const liberarBtn = document.getElementById("mesasGrupoLiberarBtn");
  const desagruparBtn = document.getElementById("mesasGrupoDesagruparBtn");
  if (!label || !cancelBtn) return;

  const n = mesasSeleccionadas.size;
  label.textContent = n
    ? `${n} mesa${n === 1 ? "" : "s"} seleccionada${n === 1 ? "" : "s"}`
    : "Toca las mesas para seleccionarlas";
  cancelBtn.style.display = n ? "inline-flex" : "none";

  if (!n) {
    if (reservarBtn) reservarBtn.style.display = "none";
    if (ocuparBtn) ocuparBtn.style.display = "none";
    if (liberarBtn) liberarBtn.style.display = "none";
    if (desagruparBtn) desagruparBtn.style.display = "none";
    if (totalEl) totalEl.style.display = "none";
    return;
  }

  const seleccionadas = [...mesasSeleccionadas]
    .map((id) => mesasMap.get(id))
    .filter(Boolean);
  const hayReservada = seleccionadas.some((m) => m.estado === "reservada");
  const hayAgrupada = seleccionadas.some((m) => !!m.grupoId);

  if (reservarBtn) reservarBtn.style.display = "inline-flex";
  if (ocuparBtn) ocuparBtn.style.display = "inline-flex";
  if (liberarBtn)
    liberarBtn.style.display = hayReservada ? "inline-flex" : "none";
  if (desagruparBtn)
    desagruparBtn.style.display = hayAgrupada ? "inline-flex" : "none";

  let suma = 0;
  [...mesasSeleccionadas].forEach((mesaDocId) => {
    const m = mesasMap.get(mesaDocId);
    if (!m) return;
    suma += getPedidosDeMesa(m.numero_mesa).reduce(
      (s, [, p]) => s + Number(p.total || 0),
      0,
    );
  });
  if (totalEl) {
    totalEl.style.display = suma > 0 ? "inline-flex" : "none";
    totalEl.textContent = suma > 0 ? `Total: ${fmtMoney(suma)}` : "";
  }
}
export async function aplicarEstadoGrupal(estadoDestino) {
  const numeros = parseMesasInput();
  if (!numeros) {
    showToast("Toca las mesas que quieres seleccionar primero", true);
    return;
  }

  const mesasEncontradas = [];
  const noEncontradas = [];
  const conPedidoActivo = [];
  if (estadoDestino === "ocupado") {
    const yaOcupadas = numeros.filter(
      (num) =>
        getPedidosDeMesa(num).length > 0 ||
        [...mesasMap.values()].find((m) => m.numero_mesa === num)?.estado ===
          "ocupado",
    );
    const nuevas = numeros.filter((num) => !yaOcupadas.includes(num));
    if (yaOcupadas.length === 1 && nuevas.length > 0) {
      await agregarMesasAGrupoExistente(yaOcupadas[0], nuevas);
      limpiarSeleccionMesas();
      return;
    }
    if (yaOcupadas.length > 1) {
      showToast(
        "Selecciona como máximo una mesa ya ocupada para agregarla a un grupo",
        true,
      );
      return;
    }
  }

  numeros.forEach((num) => {
    const entry = [...mesasMap.entries()].find(
      ([, m]) => m.numero_mesa === num,
    );
    if (!entry) {
      noEncontradas.push(num);
      return;
    }
    if (
      estadoDestino !== "libre" &&
      estadoDestino !== "desagrupar" &&
      getPedidosDeMesa(num).length > 0
    ) {
      conPedidoActivo.push(num);
      return;
    }
    mesasEncontradas.push(entry);
  });

  if (noEncontradas.length) {
    showToast(`Mesa(s) inexistente(s): ${noEncontradas.join(", ")}`, true);
    return;
  }
  if (conPedidoActivo.length) {
    showToast(
      `Mesa(s) con pedidos activos, no se pueden marcar: ${conPedidoActivo.join(", ")}`,
      true,
    );
    return;
  }

  const esGrupoReal = numeros.length > 1;

  try {
    /* ═══ LIBERAR: si alguna mesa seleccionada pertenece a un grupo activo, cerramos el grupo entero ═══ */
    if (estadoDestino === "libre") {
      const gruposAfectados = new Set();
      mesasEncontradas.forEach(([, m]) => {
        if (m.grupoId) gruposAfectados.add(m.grupoId);
      });

      const batch = writeBatch(db);
      mesasEncontradas.forEach(([mesaDocId]) => {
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
            grupo_color: null,
            grupoId: null,
            reservado_en: null,
          },
          { merge: true },
        );
      });
      gruposAfectados.forEach((grupoId) => {
        const grupoRef = tiendaSubDoc(
          APP.localidad,
          "tiendas",
          APP.tiendaId,
          "grupos_mesas",
          grupoId,
        );
        batch.set(grupoRef, { estado: "cerrado" }, { merge: true });
      });
      await batch.commit();

      limpiarSeleccionMesas();
      showToast(`🔓 Mesas ${numeros.join(", ")} liberadas`);
      return;
    }

    /* ═══ DESAGRUPAR: quita el grupoId de las mesas seleccionadas y cierra sus grupos,
                       sin tocar el estado (libre/reservada) que ya tenían ═══ */
    if (estadoDestino === "desagrupar") {
      const gruposAfectados = new Set();
      mesasEncontradas.forEach(([, m]) => {
        if (m.grupoId) gruposAfectados.add(m.grupoId);
      });

      if (!gruposAfectados.size) {
        showToast("Ninguna de las mesas seleccionadas está agrupada", true);
        return;
      }
      const gConPedido = [...gruposAfectados].filter(
        (g) => gruposMap.get(g)?.pedido,
      );
      if (gConPedido.length) {
        for (const g of gConPedido) await separarGrupoConPedidos(g);
        limpiarSeleccionMesas();
        return;
      }
      const batch = writeBatch(db);
      mesasEncontradas.forEach(([mesaDocId, m]) => {
        if (!m.grupoId) return;
        const mesaRef = tiendaSubDoc(
          APP.localidad,
          "tiendas",
          APP.tiendaId,
          "mesas",
          mesaDocId,
        );
        batch.set(
          mesaRef,
          { grupoId: null, grupo_color: null },
          { merge: true },
        );
      });
      gruposAfectados.forEach((grupoId) => {
        const grupoRef = tiendaSubDoc(
          APP.localidad,
          "tiendas",
          APP.tiendaId,
          "grupos_mesas",
          grupoId,
        );
        batch.set(grupoRef, { estado: "cerrado" }, { merge: true });
      });
      await batch.commit();

      limpiarSeleccionMesas();
      showToast(`⇱ Mesas desagrupadas`);
      return;
    }

    let horaReservadaTs = null;
    if (estadoDestino === "reservada") {
      const horaTexto = window.prompt(
        "¿A qué hora llega el cliente? (formato 24h, ej: 14:20)",
        "",
      );
      if (horaTexto === null) return;
      const match = horaTexto.trim().match(/^(\d{1,2}):(\d{2})$/);
      if (!match) {
        showToast("Hora inválida, usa el formato HH:MM", true);
        return;
      }
      const fecha = new Date();
      fecha.setHours(Number(match[1]), Number(match[2]), 0, 0);
      if (fecha.getTime() < Date.now()) fecha.setDate(fecha.getDate() + 1);
      horaReservadaTs = Timestamp.fromDate(fecha);
    }

    /* ═══ OCUPAR o RESERVAR con 2+ mesas: crea/actualiza el grupo real que las mantiene unidas ═══ */
    if (
      (estadoDestino === "ocupado" || estadoDestino === "reservada") &&
      esGrupoReal
    ) {
      const color = colorParaEstadoGrupo(estadoDestino);
      const gruposRef = tiendaSubCol(
        APP.localidad,
        "tiendas",
        APP.tiendaId,
        "grupos_mesas",
      );
      const grupoId = doc(gruposRef).id;
      const mesasInfo = mesasEncontradas.map(([mesaDocId, m]) => ({
        id: mesaDocId,
        nombre: m.nombre_alias || m.mesaNombre || `Mesa ${m.numero_mesa}`,
        numero: m.numero_mesa,
      }));

      const batch = writeBatch(db);
      batch.set(doc(gruposRef, grupoId), {
        estado: estadoDestino === "ocupado" ? "activo" : "reservado",
        mesas: mesasInfo,
        pedido: null,
        pedidoGrupoDocId: null,
        reservado_en: estadoDestino === "reservada" ? serverTimestamp() : null,
        hora_reservada: estadoDestino === "reservada" ? horaReservadaTs : null,
        creado_en: serverTimestamp(),
      });
      mesasEncontradas.forEach(([mesaDocId]) => {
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
            estado: estadoDestino,
            grupo_color: color,
            grupoId,
            reservado_en:
              estadoDestino === "reservada" ? serverTimestamp() : null,
            hora_reservada:
              estadoDestino === "reservada" ? horaReservadaTs : null,
          },
          { merge: true },
        );
      });
      mesasEncontradas.forEach(([mesaDocId]) => {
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
            estado: estadoDestino,
            grupo_color: color,
            grupoId,
            reservado_en:
              estadoDestino === "reservada" ? serverTimestamp() : null,
          },
          { merge: true },
        );
      });
      await batch.commit();

      limpiarSeleccionMesas();
      showToast(
        estadoDestino === "ocupado"
          ? `🔗 Mesas ${numeros.join(", ")} unidas en un solo pedido`
          : `🔒 Mesas ${numeros.join(", ")} reservadas juntas`,
      );
      return;
    }

    /* ═══ Caso simple: reservar u ocupar UNA sola mesa (sin grupo) ═══ */
    await Promise.all(
      mesasEncontradas.map(([mesaDocId]) => {
        const mesaRef = tiendaSubDoc(
          APP.localidad,
          "tiendas",
          APP.tiendaId,
          "mesas",
          mesaDocId,
        );
        return updateDoc(mesaRef, {
          estado: estadoDestino,
          grupo_color: null,
          grupoId: null,
          reservado_en:
            estadoDestino === "reservada" ? serverTimestamp() : null,
          hora_reservada:
            estadoDestino === "reservada" ? horaReservadaTs : null,
        });
      }),
    );
    limpiarSeleccionMesas();
    showToast(
      `Mesas ${numeros.join(", ")} marcadas como ${estadoDestino === "ocupado" ? "ocupadas" : "reservadas"}`,
    );
  } catch (err) {
    console.error("Error aplicando estado grupal:", err);
    showToast("❌ No se pudo actualizar el grupo de mesas", true);
  }
}

async function agregarMesasAGrupoExistente(numeroMesaOcupada, numerosNuevos) {
  const entryOcupada = [...mesasMap.entries()].find(
    ([, m]) => m.numero_mesa === numeroMesaOcupada,
  );
  if (!entryOcupada) return;
  const [mesaDocOcupada, mOcupada] = entryOcupada;

  if (!mOcupada.grupoId && mOcupada.pedido) {
    showToast(
      "Esta mesa ya tiene un pedido propio; libérala o pide el pedido antes de unir mesas",
      true,
    );
    return;
  }

  const entriesNuevas = numerosNuevos
    .map((num) =>
      [...mesasMap.entries()].find(([, m]) => m.numero_mesa === num),
    )
    .filter(Boolean);
  const conPedido = entriesNuevas.filter(
    ([, m]) => getPedidosDeMesa(m.numero_mesa).length > 0,
  );
  if (conPedido.length) {
    showToast(
      "No puedes agregar una mesa que ya tiene su propio pedido activo",
      true,
    );
    return;
  }

  try {
    const batch = writeBatch(db);
    let grupoId = mOcupada.grupoId;

    if (!grupoId) {
      const gruposRef = tiendaSubCol(
        APP.localidad,
        "tiendas",
        APP.tiendaId,
        "grupos_mesas",
      );
      grupoId = doc(gruposRef).id;
      batch.set(doc(gruposRef, grupoId), {
        estado: "activo",
        mesas: [
          {
            id: mesaDocOcupada,
            nombre: mOcupada.nombre_alias || `Mesa ${numeroMesaOcupada}`,
            numero: numeroMesaOcupada,
          },
        ],
        pedido: null,
        pedidoGrupoDocId: null,
        creado_en: serverTimestamp(),
      });
      batch.set(
        tiendaSubDoc(
          APP.localidad,
          "tiendas",
          APP.tiendaId,
          "mesas",
          mesaDocOcupada,
        ),
        {
          grupoId,
          grupo_color: colorParaEstadoGrupo("ocupado"),
        },
        { merge: true },
      );
    }

    const mesasActuales = gruposMap.get(grupoId)?.mesas || [];
    const mesasNuevasInfo = entriesNuevas.map(([mesaDocId, m]) => ({
      id: mesaDocId,
      nombre: m.nombre_alias || `Mesa ${m.numero_mesa}`,
      numero: m.numero_mesa,
    }));
    batch.set(
      tiendaSubDoc(
        APP.localidad,
        "tiendas",
        APP.tiendaId,
        "grupos_mesas",
        grupoId,
      ),
      {
        mesas: [...mesasActuales, ...mesasNuevasInfo],
      },
      { merge: true },
    );

    entriesNuevas.forEach(([mesaDocId]) => {
      batch.set(
        tiendaSubDoc(
          APP.localidad,
          "tiendas",
          APP.tiendaId,
          "mesas",
          mesaDocId,
        ),
        {
          estado: "ocupado",
          grupoId,
          grupo_color: colorParaEstadoGrupo("ocupado"),
          reservado_en: null,
          hora_reservada: null,
        },
        { merge: true },
      );
    });

    await batch.commit();
    showToast(`🔗 Mesa(s) agregada(s) a la mesa ${numeroMesaOcupada}`);
  } catch (err) {
    console.error("Error agregando mesas al grupo:", err);
    showToast("❌ No se pudo agregar la mesa al grupo", true);
  }
}
