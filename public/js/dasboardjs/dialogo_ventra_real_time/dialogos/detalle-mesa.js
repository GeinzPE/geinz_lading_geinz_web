import { atenderLlamadosMesa, llamadosMap } from "../mesas/alertas.js";
import {
  aceptarPedidoMesa,
  liberarMesa,
  rechazarPedidoMesa,
} from "../mesas/cobro.js";
import {
  enlazarComprobanteMesa,
  escribirPedidoMesa,
  htmlComprobanteMesa,
} from "../mesas/comprobante-voucher.js";
import { setEstadoMesaAdmin } from "../mesas/estado-admin.js";
import { estItem } from "../mesas/estado-visual.js";
import { getPedidosDeMesa } from "../mesas/grid.js";
import { separarGrupoConPedidos } from "../mesas/traspaso.js";
import { importarCss } from "../nucleo/css.js";
import { mesasMap } from "../nucleo/datos.js";
import { APP } from "../nucleo/estado.js";
import {
  escapeHtml,
  fmtMoney,
  opcionesDetalleLineas,
  showToast,
  toDate,
} from "../nucleo/utilidades.js";
import { metodosPagoActivos } from "../pedidos/metodos-pago.js";
import { closeDetail, detailModal, detailOverlay } from "./detalle-pedido.js";
import { enlazarEditorMesa } from "./editor-mesa.js";
import { abrirTrasladoMesas } from "./selector-mesas.js";
import { abrirConfigTiquetera, enviarATiquetera } from "./tiquetera.js";

const cssDetalleMesa = importarCss(import.meta.url, "./detalle-mesa.css");

export function openMesaDetail(numeroMesa) {
  APP.activeModalId = `mesa:${numeroMesa}`;
  mxEstado = { pago: null, mas: null };
  renderMesaDetail(numeroMesa);
  {
    const act = getPedidosDeMesa(numeroMesa);
    if (act.some(([, p]) => p.novedad?.quitados?.length && !p.novedad.visto))
      escribirPedidoMesa(act, { "novedad.visto": true }).catch(() => {});
  }
  detailOverlay.classList.add("show");
  requestAnimationFrame(() => detailModal.classList.add("show"));
  document.body.style.overflow = "hidden";
}

/* ══════════════ DETALLE DE MESA — versión fácil de entender ══════════════ */
let mxEstado = { pago: null, mas: null }; // recuerda si el usuario abrió/cerró las secciones
let mxStyle;

function mxRecordar(det, key) {
  det?.addEventListener("toggle", () => {
    mxEstado[key] = det.open;
  });
}
function mxNombreOrigen(it) {
  const m = it.mesaOrigenId ? mesasMap.get(it.mesaOrigenId) : null;
  return m ? m.nombre_alias || "Mesa " + m.numero_mesa : "";
}

export function renderMesaDetail(numeroMesa) {
  const mesaInfo = [...mesasMap.values()].find(
    (m) => m.numero_mesa === numeroMesa,
  );
  const activos = getPedidosDeMesa(numeroMesa).sort(
    (a, b) =>
      (toDate(a[1].timestamp)?.getTime() || 0) -
      (toDate(b[1].timestamp)?.getTime() || 0),
  );
  const total = activos.reduce((s, [, p]) => s + Number(p.total || 0), 0);
  const ocupada = activos.length > 0 || mesaInfo?.estado === "ocupado";
  const nombreMesa = mesaInfo?.nombre_alias || "Mesa " + numeroMesa;
  const esPendienteAceptar =
    activos.length > 0 &&
    activos.some(([, p]) => p.estadoMozo !== "confirmado");

  /* ── Cabecera ── */
  detailModal.dataset.status = ocupada ? "pendiente" : "entregado";
  document.getElementById("dmId").innerHTML =
    `🍽️ Mesa <span class="oc-origin-tag mesa">${ocupada ? "Ocupada" : "Libre"}</span>`;
  document.getElementById("dmName").textContent = nombreMesa;
  const mesasDelGrupo = activos[0]?.[1]?.mesasGrupo;
  const esGrupoMulti = mesasDelGrupo && mesasDelGrupo.length > 1;
  const grupoLabel = esGrupoMulti
    ? ` · Junta con ${mesasDelGrupo
        .filter((m) => m.numero !== numeroMesa)
        .map((m) => m.nombre || "Mesa " + m.numero)
        .join(", ")}`
    : "";
  const dmTime = document.getElementById("dmTime");
  dmTime.removeAttribute("data-ts");
  dmTime.innerHTML = `<span class="pulse"></span><span class="ts-label">${ocupada ? "Falta cobrar" : "Disponible"}${escapeHtml(grupoLabel)}</span>`;

  /* ── Platos agrupados por estado ── */
  const GRUPOS = [
    ["aceptado", "🆕 Por preparar", "#fbbf24"],
    ["en_preparacion", "🔥 Preparando", "#38bdf8"],
    ["entregado", "🍽️ Ya entregado", "#4ade80"],
  ];
  const porEstado = { aceptado: [], en_preparacion: [], entregado: [] };
  activos.forEach(([, p]) =>
    (p.productos || []).forEach((it) => {
      const e = estItem(it, p);
      (porEstado[e] || porEstado.aceptado).push(it);
    }),
  );
  const stage = porEstado.aceptado.length
    ? 1
    : porEstado.en_preparacion.length
      ? 2
      : 3;

  const gruposHtml =
    GRUPOS.filter(([k]) => porEstado[k].length)
      .map(
        ([k, titulo, color]) => `
    <section class="mx-group" style="--c:${color}">
      <h4>${titulo} <span>${porEstado[k].length}</span></h4>
      ${porEstado[k]
        .map((it) => {
          const ops = opcionesDetalleLineas(it);
          const org = esGrupoMulti ? mxNombreOrigen(it) : "";
          const sub =
            it.subtotal ??
            Number(it.precio_unitario || 0) * Number(it.cantidad || 0);
          return `
        <div class="mx-item">
          <div class="mx-qty">${it.cantidad}×</div>
          <div class="mx-info">
            <b>${escapeHtml(it.nombre)}</b>
            ${ops.map((o) => `<small>${escapeHtml(o)}</small>`).join("")}
            ${it.observacion ? `<small class="obs">📝 ${escapeHtml(it.observacion)}</small>` : ""}
            ${org ? `<small class="org">🪑 ${escapeHtml(org)}</small>` : ""}
          </div>
                 <div class="mx-price">${fmtMoney(sub)}</div>
          ${activos.length ? `<div class="mx-ed"><button type="button" data-ed="minus" data-ix="${(activos[0][1].productos || []).indexOf(it)}">−</button><button type="button" data-ed="plus" data-ix="${(activos[0][1].productos || []).indexOf(it)}">+</button><button type="button" data-ed="del" data-ix="${(activos[0][1].productos || []).indexOf(it)}" class="red">🗑 Quitar</button></div>` : ""}
        </div>`;
        })
        .join("")}
    </section>`,
      )
      .join("") ||
    `<p style="font-size:13px;color:var(--ink-faint);padding:6px 2px;">Esta mesa no tiene pedidos todavía.</p>`;

  /* ── Cuadro "¿Qué hago ahora?" ── */
  let hint;
  if (esPendienteAceptar)
    hint = [
      "🔔",
      "Pedido nuevo",
      "Revísalo y toca el botón verde «Aceptar pedido».",
    ];
  else if (!ocupada) hint = ["✅", "Mesa libre", "No hay nada que hacer aquí."];
  else if (!activos.length)
    hint = [
      "🪑",
      "Mesa ocupada sin pedido",
      "Si el cliente ya se fue, toca «Liberar mesa».",
    ];
  else if (stage === 1)
    hint = [
      "🆕",
      "Hay platos nuevos",
      "Avisa a cocina. Cuando empiecen a prepararlos, toca el botón azul.",
    ];
  else if (stage === 2)
    hint = [
      "🔥",
      "Cocina está preparando",
      "Cuando lleves todo a la mesa, toca el botón de abajo.",
    ];
  else
    hint = [
      "🍽️",
      "Todo fue entregado",
      "Cuando el cliente pague, toca «Cobrar y liberar mesa».",
    ];
  const hintHtml = `<div class="mx-hint"><div class="ic">${hint[0]}</div><div><b>${hint[1]}</b><span>${hint[2]}</span></div></div>`;

  /* ── Barra de pasos ── */
  const stepsHtml =
    activos.length && !esPendienteAceptar
      ? `<div class="mx-steps">${["Recibido", "Preparando", "Entregado"]
          .map((t, i) => {
            const k = i + 1;
            const cls = k < stage ? "done" : k === stage ? "now" : "";
            return `<div class="mx-step ${cls}"><b>${k < stage ? "✓" : k}</b>${t}</div>`;
          })
          .join("")}</div>`
      : "";

  /* ── Llamados del cliente (cuenta / mozo) ── */
  const numsLlamado = esGrupoMulti
    ? mesasDelGrupo.map((m) => Number(m.numero))
    : [Number(numeroMesa)];
  const llamadosAct = [...llamadosMap.values()].filter((l) =>
    numsLlamado.includes(Number(l.mesaNumero)),
  );
  const llamadosHtml = llamadosAct.length
    ? `<div class="mx-call">
         <div><b>${llamadosAct.map((l) => (l.motivo === "cuenta" ? "🧾 Piden la cuenta" : "🔔 Llaman al mozo")).join(" · ")}</b><span>El cliente está esperando</span></div>
         <button type="button" id="dmAtenderLlamado">✓ Ya lo atendí</button>
       </div>`
    : "";

  /* ── Notas y puntos ── */
  const notas = activos.map(([, p]) => p.nota).filter(Boolean);
  const notaHtml = notas.length
    ? `<div class="mx-nota">📝 Nota del cliente: ${escapeHtml(notas.join(" · "))}</div>`
    : "";
  const totalPuntos = activos.reduce(
    (s, [, p]) => s + (Number(p.puntos_ganados) || 0),
    0,
  );
  const puntosHtml =
    totalPuntos > 0
      ? `<div class="mx-nota">🎁 El cliente ganará +${totalPuntos} puntos al pagar</div>`
      : "";

  /* ── Voucher y comprobante (plegable) ── */
  const hayPago = activos.some(
    ([, p]) => p.comprobante || p.pago_voucher || p.comprobante_foto,
  );
  const pagoAbierto = mxEstado.pago ?? hayPago;
  const pagoHtml = activos.length
    ? `<details class="mx-more" id="mxPago" ${pagoAbierto ? "open" : ""}>
         <summary><span>🧾 Voucher y comprobante${hayPago ? "<em>● hay datos</em>" : ""}</span></summary>
         <div class="mx-more-body">${htmlComprobanteMesa(activos, numeroMesa)}</div>
       </details>`
    : "";
  const metodosAct = metodosPagoActivos();
  const mpActual =
    activos.find(([, p]) => p.pago_metodo)?.[1].pago_metodo || null;
  const metodoHtml =
    activos.length && metodosAct.length
      ? `<div class="mx-pay">
         <div class="mx-pay-t">💳 ¿Cómo pagó el cliente? ${mpActual ? `<em>✔ ${escapeHtml(mpActual.label)} · ${escapeHtml(mpActual.por || "")}</em>` : "<em class='w'>sin elegir</em>"}</div>
         <div class="mx-pay-row">
           ${metodosAct.map((m) => `<button type="button" class="mx-pay-btn${mpActual?.clave === m.clave ? " on" : ""}" data-mp="${m.clave}">${m.ico} ${escapeHtml(m.label)}</button>`).join("")}
         </div>
       </div>`
      : "";
  const nov = activos
    .map(([, p]) => p.novedad)
    .filter(Boolean)
    .sort((a, b) => b.ts - a.ts)[0];
  const novedadHtml = nov?.items?.length
    ? `<div class="mx-nov"><b>🆕 Última adición · ${escapeHtml(nov.hora || "")} · ${escapeHtml(nov.por || "")}</b>${nov.items
        .map(
          (i) =>
            `<span>+${i.cantidad} ${escapeHtml(i.nombre)}${i.opciones ? ` (${escapeHtml(i.opciones)})` : ""}${i.observacion ? ` · 📝 ${escapeHtml(i.observacion)}` : ""}</span>`,
        )
        .join("")}</div>`
    : "";
  const quitadosHtml = nov?.quitados?.length
    ? `<div class="mx-nov quit"><b>🗑️ Quitaron platos · ${escapeHtml(nov.hora || "")} · ${escapeHtml(nov.por || "")}</b>${nov.quitados
        .map(
          (i) =>
            `<span>−${i.cantidad} ${escapeHtml(i.nombre)}${i.opciones ? ` (${escapeHtml(i.opciones)})` : ""}${i.estado && i.estado !== "aceptado" ? ` · estaba ${i.estado === "en_preparacion" ? "en preparación" : "entregado"}` : ""}</span>`,
        )
        .join("")}</div>`
    : "";
  document.getElementById("dmBody").innerHTML = `
    ${llamadosHtml}
    ${quitadosHtml}
    ${novedadHtml}
    ${hintHtml}
    ${stepsHtml}
    ${activos.length ? `<div class="mx-total"><span>Total a cobrar</span><b>${fmtMoney(total)}</b></div>` : ""}
    ${metodoHtml}
    ${notaHtml}
${activos.length ? `<button type="button" class="oc-btn ghost" id="dmAgregarProd" style="width:100%;margin-bottom:12px;">➕ Agregar producto</button>` : ""}
    ${gruposHtml}
    ${puntosHtml}
    ${pagoHtml}
  `;
  document.querySelectorAll("#dmBody [data-mp]").forEach((b) =>
    b.addEventListener("click", async () => {
      const m = metodosAct.find((x) => x.clave === b.dataset.mp);
      if (!m) return;
      try {
        await escribirPedidoMesa(activos, {
          pago_metodo: {
            clave: m.clave,
            label: m.label,
            por: "Negocio",
            ts: Date.now(),
          },
        });
        showToast(`${m.ico} Pago con ${m.label}`);
      } catch (e) {
        console.error(e);
        showToast("❌ No se pudo guardar el método", true);
      }
    }),
  );
  document
    .getElementById("dmAtenderLlamado")
    ?.addEventListener("click", () => atenderLlamadosMesa(numsLlamado));
  mxRecordar(document.getElementById("mxPago"), "pago");
  if (activos.length) enlazarComprobanteMesa(activos, numeroMesa);
  if (activos.length) enlazarEditorMesa(activos);

  /* ── Botones de abajo: UN botón principal + "Más opciones" ── */
  const dmActions = document.getElementById("dmActions");
  dmActions.innerHTML = "";
  const wrap = document.createElement("div");
  wrap.className = "mx-actions";

  const btn = (txt, cls, fn, sub) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "mx-btn " + cls;
    b.innerHTML = sub ? `${txt}<small>${sub}</small>` : txt;
    b.onclick = () => fn(b);
    return b;
  };
  const cobrar = (b) => {
    const mp = activos.find(([, p]) => p.pago_metodo)?.[1].pago_metodo;
    if (metodosAct.length && activos.length && !mp)
      {
        showToast("Elige primero cómo pagó el cliente 💳", true);
        const caja = document.querySelector("#dmBody .mx-pay");
        if (caja) {
          caja.scrollIntoView({ behavior: "smooth", block: "center" });
          caja.classList.remove("mx-pay-aviso");
          void caja.offsetWidth; // reinicia la animación si se toca varias veces
          caja.classList.add("mx-pay-aviso");
        }
        return;
      }
    if (
      window.confirm(
        `¿El cliente ya pagó ${fmtMoney(total)}${mp ? ` con ${mp.label}` : ""}?\n\nSe marcará como pagado y la mesa quedará libre.`,
      )
    )
      liberarMesa(numeroMesa, b);
  };
  const cancelar = (b) => {
    if (
      window.confirm(
        "¿Seguro que quieres cancelar este pedido?\n\nNo se cobra nada y la mesa quedará libre.",
      )
    )
      rechazarPedidoMesa(numeroMesa, b);
  };
  const imprimir = async (soloNuevos) => {
    const fuente = soloNuevos
      ? porEstado.aceptado
      : [
          ...porEstado.aceptado,
          ...porEstado.en_preparacion,
          ...porEstado.entregado,
        ];
    if (!fuente.length) return showToast("No hay productos para imprimir", true);
    const r = await enviarATiquetera({
      titulo: soloNuevos ? "PEDIDO NUEVO" : "COPIA DE PEDIDO",
      mesa: nombreMesa,
      items: fuente.map((it) => ({
        cantidad: it.cantidad,
        nombre: it.nombre,
        detalle: opcionesDetalleLineas(it).join(", "),
        nota: it.observacion || "",
      })),
      nota: notas.join(" · "),
    });
    if (r.ok) return showToast("🖨️ Enviado a la tiquetera");
    if (r.codigo === "sin_agente" || r.codigo === "sin_impresora")
      return abrirConfigTiquetera();
    showToast("❌ " + (r.error || "No se pudo imprimir"), true);
  };
  if (esPendienteAceptar) {
    wrap.append(
      btn(
        "✅ Aceptar pedido",
        "green",
        (b) => aceptarPedidoMesa(numeroMesa, b),
        "Confirmas que lo vas a atender",
      ),
      btn("No aceptar este pedido", "ghost-red", cancelar),
    );
  } else if (activos.length) {
       if (stage === 1)
      wrap.append(
        btn(
          "🖨️ Enviar a tiquetera",
          "violet",
          () => imprimir(true),
          "Imprime lo que falta preparar",
        ),
        btn(
          "🔥 Ya empezaron a prepararlo",
          "blue",
          () => setEstadoMesaAdmin(numeroMesa, "en_preparacion"),
          "Toca cuando cocina empiece",
        ),
        btn("💰 Cobrar y liberar mesa", "ghost-green", cobrar),
      );
    else if (stage === 2)
      wrap.append(
        btn(
          "🍽️ Ya lo llevé a la mesa",
          "violet",
          () => setEstadoMesaAdmin(numeroMesa, "entregado"),
          "Toca cuando el cliente ya tenga su pedido",
        ),
        btn("💰 Cobrar y liberar mesa", "ghost-green", cobrar),
      );
    else
      wrap.append(
        btn(
          "💰 Cobrar y liberar mesa",
          "green",
          cobrar,
          "Hazlo cuando el cliente ya pagó",
        ),
      );
  } else if (ocupada) {
    wrap.append(
      btn(
        "🔓 Liberar mesa",
        "amber",
        (b) => liberarMesa(numeroMesa, b),
        "Esta mesa no tiene pedido",
      ),
    );
  } else {
    wrap.innerHTML = `<div class="oc-final-tag" style="width:100%;background:var(--green-soft);color:var(--green);">✅ Mesa libre</div>`;
  }

  /* ── Más opciones (lo menos usado, escondido) ── */
  const mesaEntry = [...mesasMap.entries()].find(
    ([, m]) => m.numero_mesa === numeroMesa,
  );
  const opts = [];
  if (activos.length && !esPendienteAceptar && stage < 3)
    opts.push([
      "🍽️ Marcar todo como entregado",
      "Si ya llevaste todo a la mesa",
      () => setEstadoMesaAdmin(numeroMesa, "entregado"),
    ]);
  if (mesaEntry && (ocupada || mesaEntry[1].grupoId)) {
    const [mesaDocIdTools, mTools] = mesaEntry;
    opts.push([
      "🔀 Cambiar de mesa",
      "Mover este pedido a otra mesa libre",
      () => abrirTrasladoMesas("traspasar", mesaDocIdTools),
    ]);
    opts.push([
      "🔗 Juntar con otra mesa",
      "Una sola cuenta para varias mesas",
      () => abrirTrasladoMesas("unir", mesaDocIdTools),
    ]);
    if (mTools.grupoId)
      opts.push([
        "⇱ Separar mesas",
        "Cada mesa vuelve a tener su propia cuenta",
        async () => {
          await separarGrupoConPedidos(mTools.grupoId);
          closeDetail();
        },
      ]);
  }
  if (activos.length && !esPendienteAceptar)
    opts.push([
      "🗑️ Cancelar pedido",
      "No se cobra nada y la mesa queda libre",
      () => cancelar(null),
      true,
    ]);
  if (activos.length && !esPendienteAceptar)
    opts.push([
      "🖨️ Reimprimir todo",
      "Copia completa del pedido",
      () => imprimir(false),
    ]);
  opts.push([
    "⚙️ Configurar tiquetera",
    "Descargar programa o cambiar de tiquetera",
    () => abrirConfigTiquetera(),
  ]);
  if (opts.length) {
    const det = document.createElement("details");
    det.className = "mx-more";
    if (mxEstado.mas) det.open = true;
    det.innerHTML = `<summary><span>⋯ Más opciones</span></summary><div class="mx-more-body"></div>`;
    const body = det.querySelector(".mx-more-body");
    opts.forEach(([t, sub, fn, danger]) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "mx-opt" + (danger ? " danger" : "");
      b.innerHTML = `${t}<small>${sub}</small>`;
      b.onclick = fn;
      body.appendChild(b);
    });
    mxRecordar(det, "mas");
    wrap.appendChild(det);
  }
  dmActions.appendChild(wrap);
}

export function iniciarDetalleMesa() {
  mxStyle = document.createElement("style");
  mxStyle.textContent = cssDetalleMesa();
  document.head.appendChild(mxStyle);
}
