import { openMesaDetail } from "../dialogos/detalle-mesa.js";
import { gruposMap, mesasMap } from "../nucleo/datos.js";
import { APP } from "../nucleo/estado.js";
import { mesasSeleccionadas } from "../nucleo/filtros-estado.js";
import { escapeHtml, fmtMoney, toDate } from "../nucleo/utilidades.js";
import { PLAN_SERV } from "../ui/plan.js";
import {
  alertaBadgeHtml,
  alertaDeMesas,
  mesaEsperaMozo,
  pedidoEsperaMozo,
} from "./alertas.js";
import { colorParaEstadoGrupo } from "./colores-grupo.js";
import { estadoMesaVis } from "./estado-visual.js";
import {
  pintarBarraSeleccion,
  toggleSeleccionGrupo,
  toggleSeleccionMesa,
} from "./grupos.js";
import {
  aceptarReservaGrupo,
  aceptarReservaMesa,
  desagruparGrupo,
  quitarReservaGrupo,
  rechazarReservaGrupo,
  rechazarReservaMesa,
  toggleReservaMesa,
} from "./reservas.js";

export function getPedidosDeMesa(numeroMesa) {
  const activos = [];
  mesasMap.forEach((m, mesaDocId) => {
    if (Number(m.numero_mesa) !== Number(numeroMesa)) return;

    // Mesa agrupada: el pedido real vive en grupos_mesas, no en la mesa
    if (m.grupoId) {
      const grupo = gruposMap.get(m.grupoId);
      if (!grupo || grupo.estado !== "activo" || !grupo.pedido) return;
      if (pedidoEsperaMozo(grupo.pedido)) return;
      const pseudoPedido = {
        estado: "pendiente",
        estadoMozo: grupo.pedido.estadoMozo || null,
        estadoMesa: grupo.pedido.estadoMesa || null,
        timestamp: grupo.pedido.timestamp,
        fecha: grupo.pedido.fecha,
        hora: grupo.pedido.hora,
        cliente: grupo.pedido.cliente || {
          nombre: "",
          tipo_entrega: "En mesa",
        },
        mesa: {
          id: mesaDocId,
          nombre: m.mesaNombre || m.nombre_alias || null,
          numero: m.numero_mesa,
        },
        mesasGrupo: grupo.mesas || [],
        pago: grupo.pedido.pago || {},
        nota: grupo.pedido.nota || "",
        productos: grupo.pedido.productos || [],
        bloques: grupo.pedido.editadoPorMozo ? [] : grupo.pedido.bloques || [],
        total_items: grupo.pedido.total_items || 0,
        total: grupo.pedido.total || 0,
        pedidoDocId: grupo.pedidoGrupoDocId || null,
        grupoId: m.grupoId,
        comprobante: grupo.pedido.comprobante || null,
        pago_voucher: grupo.pedido.pago_voucher || null,
        pago_metodo: grupo.pedido.pago_metodo || null,
        comprobante_foto: grupo.pedido.comprobante_foto || null,
        descuentoCupon: grupo.pedido.descuentoCupon || 0,
        novedad: grupo.pedido.novedad || null,
      };
      activos.push([mesaDocId, pseudoPedido]);
      return;
    }

    // FIX: antes solo aceptaba "ocupado". Los pedidos nuevos de mesa llegan
    // con estado "pedido_pendiente" (esperando que el negocio los acepte),
    // así que hay que incluir ambos estados o getPedidosDeMesa() los descarta.
    if (
      (m.estado !== "ocupado" && m.estado !== "pedido_pendiente") ||
      !m.pedido
    )
      return;
    if (pedidoEsperaMozo(m.pedido)) return;
    const pseudoPedido = {
      estado: "pendiente",
      estadoMozo: m.pedido.estadoMozo || null,
      estadoMesa: m.pedido.estadoMesa || null,
      timestamp: m.pedido.timestamp,
      fecha: m.pedido.fecha,
      hora: m.pedido.hora,
      cliente: {
        nombre: m.pedido.cliente_nombre || "",
        tipo_entrega: "En mesa",
      },
      mesa: {
        id: mesaDocId,
        nombre: m.mesaNombre || m.nombre_alias || null,
        numero: m.numero_mesa,
      },
      pago: {},
      nota: m.pedido.nota || "",
      productos: m.pedido.productos || [],
      total_items: m.pedido.total_items || 0,
      total: m.pedido.total || 0,
      pedidoDocId: m.pedidoMesaDocId || null,
      comprobante: m.pedido.comprobante || null,
      pago_voucher: m.pedido.pago_voucher || null,
      pago_metodo: m.pedido.pago_metodo || null,
      comprobante_foto: m.pedido.comprobante_foto || null,
      descuentoCupon: m.pedido.descuentoCupon || 0,
      novedad: m.pedido.novedad || null,
    };
    activos.push([mesaDocId, pseudoPedido]);
  });
  return activos;
}
function getMesaEstadoVisual(m, activos) {
  if (activos.length > 0 || m.estado === "ocupado" || mesaEsperaMozo(m)) {
    const sinConfirmar = activos.some(([, p]) => p.estadoMozo !== "confirmado");
    return sinConfirmar ? "pedido_pendiente" : "ocupada";
  }
  if (m.estado === "reserva_pendiente") return "reserva_pendiente";
  if (m.estado === "reservada") return "reservada";
  return "libre";
}
function getColumnasActuales() {
  const grid = document.getElementById("mesaGrid");
  if (!grid) return 1;
  const styles = getComputedStyle(grid);
  const cols = styles.gridTemplateColumns.split(" ").filter(Boolean).length;
  return Math.max(cols, 1);
}

/* Actualiza en vivo (sin re-pintar todo el grid) los contadores de "tiempo restante"
           de las reservas, para que el reloj de cada mesa/grupo se vea fluido. */
export function pintarTimersReserva() {
  if (!APP.autoResEnabled) return;
  document.querySelectorAll("[data-reserva-ts]").forEach((el) => {
    const ts = Number(el.dataset.reservaTs);
    if (!ts) return;
    const limiteMs = APP.autoResMinutes * 60000;
    const restanteMin = Math.max(
      0,
      Math.ceil((limiteMs - (Date.now() - ts)) / 60000),
    );
    el.textContent =
      restanteMin > 0 ? `⏳ vence en ${restanteMin} min` : "⏳ por vencer…";
    el.classList.toggle("urgent", restanteMin <= 3);
  });
}
export function maxMesasPlan() {
  const n = Number(
    PLAN_SERV?.cliente_y_fidelizacion?.miqr?.mesas?.cantidad_max,
  );
  return Number.isFinite(n) ? n : null;
}
export function renderMesaGrid() {
  const grid = document.getElementById("mesaGrid");
  if (!grid) return;

  // Limpia selección de mesas que dejaron de estar disponibles (ocupadas por otro flujo, borradas, etc.)
  [...mesasSeleccionadas].forEach((mesaDocId) => {
    const m = mesasMap.get(mesaDocId);
    if (!m || m.estado === "ocupado") mesasSeleccionadas.delete(mesaDocId);
  });
  pintarBarraSeleccion();

  const todas = [...mesasMap.values()]
    .sort((a, b) => (a.numero_mesa || 0) - (b.numero_mesa || 0))
    .slice(0, maxMesasPlan() ?? undefined);
  const conEstado = todas.map((m) => {
    const activos = getPedidosDeMesa(m.numero_mesa);
    const estadoVisual = getMesaEstadoVisual(m, activos);
    return { m, activos, estadoVisual };
  });

  const totalOcupadas = conEstado.filter(
    (x) => x.estadoVisual === "ocupada",
  ).length;
  const totalReservadas = conEstado.filter(
    (x) => x.estadoVisual === "reservada",
  ).length;
  const totalLibres = conEstado.length - totalOcupadas - totalReservadas;
  pintarResumenMesas(totalOcupadas, totalLibres, totalReservadas);

  const visibles = conEstado.filter((x) => {
    if (APP.mesaEstadoFilter) return x.estadoVisual === APP.mesaEstadoFilter;
    return true;
  });

  if (!visibles.length) {
    const nombresFiltro = {
      ocupada: "ocupadas",
      libre: "libres",
      reservada: "reservadas",
    };
    const msg = APP.mesaEstadoFilter
      ? `No hay mesas ${nombresFiltro[APP.mesaEstadoFilter]} en este momento.`
      : "Todavía no hay mesas registradas para este local.";
    grid.innerHTML = `<div style="font-size:12px;color:var(--ink-faint);font-weight:600;padding:8px 2px;">${msg}</div>`;
    return;
  }

  // ── Une en un solo bloque visual las mesas que comparten el mismo grupoId (pedido único
  //    o reserva conjunta). Esto aplica sin importar el estado visual (ocupada, reservada
  //    o incluso libre si por algún motivo quedó un grupo "huérfano" sin desagrupar). ──
  const yaRenderizadas = new Set();
  const bloques = [];

  visibles.forEach(({ m, activos, estadoVisual }) => {
    if (yaRenderizadas.has(m.numero_mesa)) return;

    if (m.grupoId) {
      const delMismoGrupo = visibles.filter((x) => x.m.grupoId === m.grupoId);
      delMismoGrupo.forEach((x) => yaRenderizadas.add(x.m.numero_mesa));
      bloques.push({
        tipo: "grupo",
        integrantes: delMismoGrupo,
        grupoId: m.grupoId,
      });
    } else {
      yaRenderizadas.add(m.numero_mesa);
      const mesaDocId = [...mesasMap.entries()].find(([, mm]) => mm === m)?.[0];
      bloques.push({ tipo: "single", m, mesaDocId, activos, estadoVisual });
    }
  });

  grid.innerHTML = bloques
    .map((bloque) => {
      if (bloque.tipo === "single") {
        const { m, mesaDocId, activos, estadoVisual } = bloque;
        const alerta = estadoVisual === "libre" ? "" : alertaDeMesas([m]);
        const total = activos.reduce((s, [, p]) => s + Number(p.total || 0), 0);
        const label = {
          ocupada: "Ocupada",
          libre: "Libre",
          reservada: "Reservada",
          pedido_pendiente: "🔔 Nuevo pedido",
          reserva_pendiente: "🔔 Nueva reserva",
        }[estadoVisual];
        const puedeReservar =
          estadoVisual !== "ocupada" &&
          estadoVisual !== "pedido_pendiente" &&
          estadoVisual !== "reserva_pendiente";
        const esSeleccionable = puedeReservar;
        const estaSeleccionada = mesasSeleccionadas.has(mesaDocId);
        const horaReservaHtml =
          estadoVisual === "reservada" && m.hora_reservada
            ? `<div class="mesa-reserva-hora">🕐 Llega ${toDate(m.hora_reservada)?.toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" }) || "—"}</div>`
            : "";
        const reservaTimerHtml =
          estadoVisual === "reservada" && APP.autoResEnabled && m.reservado_en
            ? `<div class="mesa-reserva-timer" data-reserva-ts="${toDate(m.reservado_en)?.getTime() || ""}">⏳ calculando…</div>`
            : "";
        return `
    <div class="mesa-box ${estadoVisual}${estadoMesaVis(estadoVisual, activos).cls} al-${alerta}${esSeleccionable ? " selectable" : ""}${estaSeleccionada ? " selected" : ""}" data-mesa="${m.numero_mesa}" data-mesa-doc="${mesaDocId}" data-selectable="${esSeleccionable}">
        <span class="mb-check">✓</span>
        <span class="mb-status"><span class="dot"></span>${label}</span>
        ${estadoMesaVis(estadoVisual, activos).badge}
                ${alertaBadgeHtml(alerta)}
        <div class="mb-name">${escapeHtml(m.nombre_alias || "Mesa " + m.numero_mesa)}</div>
        <div class="mb-total">${estadoVisual === "ocupada" ? fmtMoney(total) : "—"}</div>
     ${estadoVisual === "ocupada" ? `<div class="mb-count">${activos.length ? `${activos.length} pedido${activos.length === 1 ? "" : "s"}` : "Sin pedido registrado"}</div>` : ""}
   ${horaReservaHtml}
        ${reservaTimerHtml}
        ${puedeReservar ? `<button class="mesa-reservar-btn" data-mesa-reservar="${m.numero_mesa}">${estadoVisual === "reservada" ? "Quitar reserva" : "Reservar"}</button>` : ""}
   ${
     estadoVisual === "reserva_pendiente"
       ? `
  <div class="mesa-reserva-solicitante">${escapeHtml(m.reserva?.nombre || "")}</div>
  <div class="mesa-reserva-hora" style="color:#fbbf24;font-weight:800;">🕐 ${escapeHtml(m.reserva?.hora || "—")}${m.reserva?.personas ? ` · ${escapeHtml(String(m.reserva.personas))} pers.` : ""}</div>
  <div style="display:flex;gap:6px;margin-top:6px;">
    <button class="mesa-reservar-btn" data-reserva-aceptar="${m.numero_mesa}" style="border-color:#22c55e;color:#22c55e;">✓ Aceptar</button>
    <button class="mesa-reservar-btn" data-reserva-rechazar="${m.numero_mesa}" style="border-color:#f87171;color:#f87171;">✕ Rechazar</button>
  </div>`
       : ""
   }
    </div>`;
      }

      // Tarjeta única para todo el grupo: un solo total, un solo estado, abarca varias columnas
      const integrantes = bloque.integrantes;
      const primero = integrantes[0];
      const alerta = alertaDeMesas(integrantes.map((x) => x.m));
      const color = colorParaEstadoGrupo(primero.estadoVisual);
      const nombres = integrantes
        .map((x) => x.m.nombre_alias || `Mesa ${x.m.numero_mesa}`)
        .join(" + ");
      const totalGrupo = primero.activos.reduce(
        (s, [, p]) => s + Number(p.total || 0),
        0,
      );
      const totalPedidos = primero.activos.length;
      const anchoSpan = Math.min(integrantes.length, getColumnasActuales());
      const labelEstadoGrupo =
        {
          reservada: "Reservada",
          ocupada: "Ocupada",
          libre: "Sin agrupar",
          reserva_pendiente: "🔔 Nueva reserva",
        }[primero.estadoVisual] || "Ocupada";
      const grupoDocId = integrantes.map(
        (x) => [...mesasMap.entries()].find(([, mm]) => mm === x.m)?.[0],
      );
      const grupoInfo = gruposMap.get(bloque.grupoId);
      const esSeleccionableGrupo =
        primero.estadoVisual !== "ocupada" &&
        primero.estadoVisual !== "reserva_pendiente";
      const grupoSeleccionado =
        grupoDocId.length &&
        grupoDocId.every((id) => id && mesasSeleccionadas.has(id));
      const horaReservaHtml =
        primero.estadoVisual === "reservada" && grupoInfo?.hora_reservada
          ? `<div class="mesa-reserva-hora">🕐 Llega ${toDate(grupoInfo.hora_reservada)?.toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" }) || "—"}</div>`
          : "";
      const reservaTimerHtml =
        primero.estadoVisual === "reservada" &&
        APP.autoResEnabled &&
        grupoInfo?.reservado_en
          ? `<div class="mesa-reserva-timer" data-reserva-ts="${toDate(grupoInfo.reservado_en)?.getTime() || ""}">⏳ calculando…</div>`
          : "";

      return `
   <div class="mesa-box grupo ${primero.estadoVisual}${estadoMesaVis(primero.estadoVisual, primero.activos).cls} al-${alerta}${esSeleccionableGrupo ? " selectable" : ""}${grupoSeleccionado ? " selected" : ""}" data-mesa="${primero.m.numero_mesa}" data-grupo-id="${bloque.grupoId}" data-selectable="${esSeleccionableGrupo}" style="--grupo-color:${color}; grid-column: span ${anchoSpan};">
        <span class="mb-check">✓</span>
           <span class="mb-status"><span class="dot"></span>${labelEstadoGrupo} · Grupo</span>
        ${estadoMesaVis(primero.estadoVisual, primero.activos).badge}
                ${alertaBadgeHtml(alerta)}
        <div class="mb-name">${escapeHtml(nombres)}</div>
        <div class="mb-total">${primero.estadoVisual === "ocupada" ? fmtMoney(totalGrupo) : "—"}</div>
        ${primero.estadoVisual === "ocupada" ? `<div class="mb-count">${totalPedidos} pedido${totalPedidos === 1 ? "" : "s"} · cuenta única</div>` : ""}
    ${horaReservaHtml}
        ${reservaTimerHtml}
             ${primero.estadoVisual === "reservada" ? `<button class="mesa-reservar-btn" data-grupo-reservar="${bloque.grupoId}">Quitar reserva</button>` : ""}
     ${
       primero.estadoVisual === "reserva_pendiente"
         ? `
  <div class="mesa-reserva-solicitante">${escapeHtml(grupoInfo?.reserva?.nombre || "")}</div>
  <div class="mesa-reserva-hora" style="color:#fbbf24;font-weight:800;">🕐 ${escapeHtml(grupoInfo?.reserva?.hora || "—")}${grupoInfo?.reserva?.personas ? ` · ${escapeHtml(String(grupoInfo.reserva.personas))} pers.` : ""}</div>
  <div style="display:flex;gap:6px;margin-top:6px;">
    <button class="mesa-reservar-btn" data-grupo-reserva-aceptar="${bloque.grupoId}" style="border-color:#22c55e;color:#22c55e;">✓ Aceptar</button>
    <button class="mesa-reservar-btn" data-grupo-reserva-rechazar="${bloque.grupoId}" style="border-color:#f87171;color:#f87171;">✕ Rechazar</button>
  </div>`
         : ""
     }
        <button class="mesa-desagrupar-btn" data-grupo-desagrupar="${bloque.grupoId}">⇱ Desagrupar</button>
    </div>`;
    })
    .join("");

  grid.querySelectorAll(".mesa-box").forEach((box) => {
    box.addEventListener("click", (e) => {
      if (
        e.target.closest(
          "[data-mesa-reservar],[data-grupo-reservar],[data-grupo-desagrupar]",
        )
      )
        return; // los botones internos manejan su propio click
      const esSeleccionable = box.dataset.selectable === "true";
      const mesaDocId = box.dataset.mesaDoc;
      const grupoId = box.dataset.grupoId;
      if (grupoId) {
        if (esSeleccionable) {
          toggleSeleccionGrupo(grupoId);
        } else {
          openMesaDetail(Number(box.dataset.mesa));
        }
        return;
      }
      if (esSeleccionable && mesaDocId) {
        toggleSeleccionMesa(mesaDocId);
      } else {
        openMesaDetail(Number(box.dataset.mesa));
      }
    });
  });
  grid.querySelectorAll("[data-mesa-reservar]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleReservaMesa(Number(btn.dataset.mesaReservar));
    });
  });
  grid.querySelectorAll("[data-grupo-reservar]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      quitarReservaGrupo(btn.dataset.grupoReservar);
    });
  });
  grid.querySelectorAll("[data-grupo-desagrupar]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      desagruparGrupo(btn.dataset.grupoDesagrupar);
    });
  });

  grid.querySelectorAll("[data-reserva-aceptar]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      aceptarReservaMesa(Number(btn.dataset.reservaAceptar));
    });
  });
  grid.querySelectorAll("[data-reserva-rechazar]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      rechazarReservaMesa(Number(btn.dataset.reservaRechazar));
    });
  });
  grid.querySelectorAll("[data-grupo-reserva-aceptar]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      aceptarReservaGrupo(btn.dataset.grupoReservaAceptar);
    });
  });
  grid.querySelectorAll("[data-grupo-reserva-rechazar]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      rechazarReservaGrupo(btn.dataset.grupoReservaRechazar);
    });
  });
  pintarTimersReserva();
}
function pintarResumenMesas(ocupadas, libres, reservadas) {
  const ctrl = document.getElementById("mesaEstadoCtrl");
  if (!ctrl) return;
  const total = ocupadas + libres + reservadas;
  ctrl.innerHTML = `
    <div class="mesa-chip ${APP.mesaEstadoFilter === null ? "active" : ""}" data-estado="todas">
        <span class="mc-dot" style="background:var(--ink-dim);"></span>
        <span class="mc-lbl">Todas</span><span class="mc-count">${total}</span>
    </div>
    <div class="mesa-chip ${APP.mesaEstadoFilter === "ocupada" ? "active" : ""}" data-estado="ocupada">
        <span class="mc-dot" style="background:var(--amber);"></span>
        <span class="mc-lbl">Ocupadas</span><span class="mc-count">${ocupadas}</span>
    </div>
    <div class="mesa-chip ${APP.mesaEstadoFilter === "reservada" ? "active" : ""}" data-estado="reservada">
        <span class="mc-dot" style="background:#7c5cff;"></span>
        <span class="mc-lbl">Reservadas</span><span class="mc-count">${reservadas}</span>
    </div>
    <div class="mesa-chip ${APP.mesaEstadoFilter === "libre" ? "active" : ""}" data-estado="libre">
        <span class="mc-dot" style="background:var(--green);"></span>
        <span class="mc-lbl">Libres</span><span class="mc-count">${libres}</span>
    </div>`;
  ctrl.querySelectorAll(".mesa-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      const val = chip.dataset.estado;
      APP.mesaEstadoFilter = val === "todas" ? null : val;
      renderMesaGrid();
    });
  });
}
