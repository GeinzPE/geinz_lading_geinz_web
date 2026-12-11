import { db } from "../../../db/db.js";
import {
  data_user_logeado,
  tiendaSubCol,
  tiendaSubDoc,
} from "../../../rutas/rutas.js";
import { APP } from "../nucleo/estado.js";
import { escapeHtml, fmtMoney, showToast } from "../nucleo/utilidades.js";
import { getDateFilterRange, labelDateFilter } from "./filtro-fechas.js";
import { calcularPuntosItems } from "./puntos.js";
import { descontarStockPedido } from "./stock.js";
import {
  doc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

/* ══════════ MODO "SOLO WHATSAPP" ══════════
   Cuando el negocio eligió recibir pedidos solo por WhatsApp, el Kanban y el
   buscador por código no se usan. En su lugar se muestran tarjetas con los
   pedidos que los clientes enviaron (subcolección tiendas/{id}/pedidos_whatsapp).
   Cada tarjeta se marca como Entregado o Rechazado. Al ENTREGAR un pedido de
   un cliente registrado se le acreditan sus puntos de fidelización.

   Seguridad de los puntos:
   - Los puntos se calculan aquí, con la config actual de cada producto en el
     catálogo. Nunca se usa un número enviado por el cliente.
   - Entregar + acreditar ocurre en UNA transacción: el pedido debe seguir
     "pendiente", así que no se pueden dar dos veces ni entregar y rechazar.
   - Si la cuenta del cliente ya no existe, el pedido se entrega sin puntos. */

export const modoSoloWhatsapp = () =>
  APP.bizDataGlobal?.pedidos_por_whatsapp === true;

const ESTADOS = [
  ["pendiente", "⏳ Pendientes"],
  ["entregado", "✅ Entregados"],
  ["rechazado", "❌ Rechazados"],
  ["todos", "Todos"],
];

let wrap;
let lista;
let barra;
let unsub = null;
let claveEscucha = "";
let pedidos = []; // [{ id, ...datos }]
let filtroEstado = "pendiente";
const puntosPrevios = new Map(); // id -> puntos que daría (se calcula una vez)
const ocupados = new Set(); // ids con una acción en curso

const colPedidos = () =>
  tiendaSubCol(APP.localidad, "tiendas", APP.tiendaId, "pedidos_whatsapp");

function crearPanel() {
  if (wrap) return;
  wrap = document.createElement("div");
  wrap.id = "waSoloWrap";
  wrap.className = "vista-oculta";
  wrap.innerHTML = `
    <style>
      #waSoloWrap{padding:14px 16px 90px;}
      #waSoloWrap .ws-nota{font-size:12.5px;color:#a1a1aa;margin:0 0 10px;}
      #waSoloWrap .ws-barra{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 14px;}
      #waSoloWrap .ws-chip{padding:8px 14px;border-radius:999px;font-size:12.5px;font-weight:800;cursor:pointer;color:#e4e4e7;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12);}
      #waSoloWrap .ws-chip.on{color:#fff;background:rgb(var(--dr,124),var(--dg,58),var(--db,237));border-color:transparent;}
      #waSoloWrap .ws-grid{display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));}
      #waSoloWrap .ws-card{background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.1);border-radius:16px;padding:14px;}
      #waSoloWrap .ws-card.entregado{border-color:rgba(74,222,128,.4);}
      #waSoloWrap .ws-card.rechazado{border-color:rgba(248,113,113,.4);opacity:.8;}
      #waSoloWrap .ws-top{display:flex;justify-content:space-between;gap:8px;align-items:baseline;}
      #waSoloWrap .ws-nom{font-weight:800;font-size:15px;color:#fff;}
      #waSoloWrap .ws-hora{font-size:11.5px;color:#a1a1aa;white-space:nowrap;}
      #waSoloWrap .ws-meta{font-size:12.5px;color:#c4c4cc;margin:6px 0;line-height:1.4;}
      #waSoloWrap .ws-items{margin:8px 0;padding:8px 0;border-top:1px dashed rgba(255,255,255,.12);border-bottom:1px dashed rgba(255,255,255,.12);font-size:13px;color:#e4e4e7;}
      #waSoloWrap .ws-items small{display:block;color:#a1a1aa;margin-left:12px;}
      #waSoloWrap .ws-total{display:flex;justify-content:space-between;font-weight:900;font-size:15px;color:#fff;}
      #waSoloWrap .ws-pts{margin-top:8px;font-size:12.5px;font-weight:800;color:#fcd34d;}
      #waSoloWrap .ws-est{margin-top:8px;font-size:12.5px;font-weight:800;}
      #waSoloWrap .ws-est.entregado{color:#4ade80;}
      #waSoloWrap .ws-est.rechazado{color:#f87171;}
      #waSoloWrap .ws-acc{display:flex;gap:8px;margin-top:10px;}
      #waSoloWrap .ws-btn{flex:1;padding:10px;border-radius:12px;font-weight:800;font-size:13px;cursor:pointer;border:1px solid rgba(255,255,255,.14);color:#fff;background:rgba(255,255,255,.06);}
      #waSoloWrap .ws-btn.ok{background:#16a34a;border-color:transparent;}
      #waSoloWrap .ws-btn.no{background:rgba(239,68,68,.18);border-color:rgba(239,68,68,.5);}
      #waSoloWrap .ws-btn:disabled{opacity:.5;cursor:wait;}
      #waSoloWrap .ws-vacio{grid-column:1/-1;text-align:center;color:#a1a1aa;padding:40px 10px;font-size:14px;}
      #waSoloWrap .ws-wa{display:inline-block;margin-top:8px;font-size:12.5px;font-weight:800;color:#4ade80;text-decoration:none;}
    </style>
    <p class="ws-nota" id="waSoloNota"></p>
    <div class="ws-barra" id="waSoloBarra"></div>
    <div class="ws-grid" id="waSoloLista"></div>`;
  const board = document.getElementById("board");
  board?.parentElement?.insertBefore(wrap, board);
  lista = wrap.querySelector("#waSoloLista");
  barra = wrap.querySelector("#waSoloBarra");

  barra.addEventListener("click", (e) => {
    const b = e.target.closest("[data-est]");
    if (!b) return;
    filtroEstado = b.dataset.est;
    pintar();
  });
  lista.addEventListener("click", (e) => {
    const b = e.target.closest("[data-acc]");
    if (!b) return;
    resolverPedido(b.dataset.id, b.dataset.acc === "entregar");
  });
}

function fechaTxt(ts) {
  const d = ts?.toDate ? ts.toDate() : null;
  if (!d) return "";
  return d.toLocaleString("es-PE", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const estadoDe = (p) => p.estado || "pendiente";

function pintar() {
  if (!wrap) return;
  wrap.querySelector("#waSoloNota").textContent =
    `💬 Pedidos enviados por WhatsApp · ${labelDateFilter()}. Marca cada uno como entregado o rechazado.`;

  const cuenta = (e) =>
    e === "todos"
      ? pedidos.length
      : pedidos.filter((p) => estadoDe(p) === e).length;
  barra.innerHTML = ESTADOS.map(
    ([k, l]) =>
      `<button type="button" class="ws-chip${k === filtroEstado ? " on" : ""}" data-est="${k}">${l} (${cuenta(k)})</button>`,
  ).join("");

  const visibles =
    filtroEstado === "todos"
      ? pedidos
      : pedidos.filter((p) => estadoDe(p) === filtroEstado);

  if (!visibles.length) {
    lista.innerHTML = `<div class="ws-vacio">No hay pedidos en esta vista.</div>`;
    return;
  }

  lista.innerHTML = visibles
    .map((p) => {
      const est = estadoDe(p);
      const wa = String(p.whatsapp || "").replace(/\D/g, "");
      const items = (p.items || [])
        .map(
          (i) =>
            `<div>${Number(i.cantidad) || 1} x ${escapeHtml(i.nombre || "")}${
              i.opciones ? `<small>${escapeHtml(i.opciones)}</small>` : ""
            }</div>`,
        )
        .join("");

      let puntosHtml = "";
      if (est === "entregado" && p.puntos_acreditados) {
        puntosHtml = `<div class="ws-pts">⭐ ${Number(p.puntos_ganados) || 0} puntos acreditados</div>`;
      } else if (est === "pendiente" && p.id_cliente) {
        const pts = puntosPrevios.get(p.id);
        if (pts > 0)
          puntosHtml = `<div class="ws-pts">⭐ Cliente registrado · recibirá ${pts} puntos al entregar</div>`;
        else if (pts === undefined) {
          puntosPrevios.set(p.id, null);
          calcularPuntosItems(p.items).then((n) => {
            puntosPrevios.set(p.id, n);
            if (n > 0) pintar();
          });
        }
      }

      const ocupado = ocupados.has(p.id) ? " disabled" : "";
      const acciones =
        est === "pendiente"
          ? `<div class="ws-acc">
              <button type="button" class="ws-btn ok" data-acc="entregar" data-id="${p.id}"${ocupado}>✅ Entregado</button>
              <button type="button" class="ws-btn no" data-acc="rechazar" data-id="${p.id}"${ocupado}>❌ Rechazado</button>
            </div>`
          : `<div class="ws-est ${est}">${est === "entregado" ? "✅ Entregado" : "❌ Rechazado"}</div>`;

      return `
      <div class="ws-card ${est}">
        <div class="ws-top"><span class="ws-nom">${escapeHtml(p.nombre || "Cliente")}${p.id_cliente ? " ⭐" : ""}</span><span class="ws-hora">${escapeHtml(fechaTxt(p.fecha))}</span></div>
        <div class="ws-meta">
          🛵 ${escapeHtml(p.tipo_entrega || "")}${p.direccion ? ` · 📍 ${escapeHtml(p.direccion)}` : ""}<br>
          💳 ${escapeHtml(p.pago || "")}${p.vuelto ? ` · paga con S/ ${escapeHtml(p.vuelto)}` : ""}
          ${p.nota ? `<br>📝 ${escapeHtml(p.nota)}` : ""}
        </div>
        <div class="ws-items">${items}</div>
        <div class="ws-total"><span>Total</span><span>${fmtMoney(p.total || 0)}</span></div>
        ${puntosHtml}
        ${acciones}
        ${wa ? `<a class="ws-wa" href="https://wa.me/${wa}" target="_blank" rel="noopener">💬 Escribir al cliente</a>` : ""}
      </div>`;
    })
    .join("");
}

function escuchar() {
  if (!APP.tiendaId) return;
  const [ini, fin] = getDateFilterRange();
  const clave = `${APP.tiendaId}|${ini.getTime()}|${fin.getTime()}`;
  if (unsub && clave === claveEscucha) return;
  unsub?.();
  claveEscucha = clave;
  const q = query(
    colPedidos(),
    where("fecha", ">=", ini),
    where("fecha", "<=", fin),
    orderBy("fecha", "desc"),
    limit(200),
  );
  unsub = onSnapshot(
    q,
    (snap) => {
      pedidos = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      pintar();
    },
    (e) => {
      console.error("pedidos_whatsapp:", e);
      showToast("❌ No se pudieron cargar los pedidos", true);
    },
  );
}

/* Entrega o rechaza UN pedido. Todo en una transacción. */
async function resolverPedido(id, entregar) {
  const p = pedidos.find((x) => x.id === id);
  if (!p || ocupados.has(id)) return;
  const pregunta = entregar
    ? `¿Marcar como ENTREGADO el pedido de ${p.nombre || "este cliente"}?${p.id_cliente ? "\nSe le acreditarán sus puntos." : ""}`
    : `¿RECHAZAR el pedido de ${p.nombre || "este cliente"}?`;
  if (!window.confirm(pregunta)) return;

  ocupados.add(id);
  pintar();
  try {
    const uid = entregar ? p.id_cliente || null : null;
    // Puntos calculados con el catálogo del negocio (nunca con datos del cliente)
    const puntos = uid ? await calcularPuntosItems(p.items) : 0;
    const pedRef = doc(colPedidos(), id);
    let dados = 0;

    await runTransaction(db, async (tx) => {
      const snap = await tx.get(pedRef);
      if (!snap.exists() || (snap.data().estado || "pendiente") !== "pendiente")
        throw new Error("YA_ATENDIDO");

      const cambios = {
        estado: entregar ? "entregado" : "rechazado",
        resuelto_en: serverTimestamp(),
      };

      if (uid && puntos > 0) {
        const userRef = data_user_logeado(uid);
        const clienteRef = tiendaSubDoc(
          APP.localidad,
          "tiendas",
          APP.tiendaId,
          "clientes",
          uid,
        );
        const [userSnap, clienteSnap] = [
          await tx.get(userRef),
          await tx.get(clienteRef),
        ];
        // Todas las lecturas ya se hicieron: desde aquí solo escrituras
        if (userSnap.exists()) {
          tx.update(userRef, {
            [`puntos.${APP.tiendaId}`]: increment(puntos),
          });
          const cliente = {
            id: uid,
            id_usuario: uid,
            puntos: increment(puntos),
            ultimo_consumo: serverTimestamp(),
          };
          if (!clienteSnap.exists()) cliente.fecha_inicio = serverTimestamp();
          tx.set(clienteRef, cliente, { merge: true });
          tx.set(
            doc(
              tiendaSubCol(
                APP.localidad,
                "tiendas",
                APP.tiendaId,
                "clientes",
                uid,
                "historial",
              ),
            ),
            {
              tipo: "ganado",
              pedidoId: id,
              origen: "whatsapp",
              fecha: serverTimestamp(),
              total: Number(p.total) || 0,
              puntos_ganados: puntos,
              tipo_entrega: p.tipo_entrega || null,
              productos: (p.items || []).map((it) => ({
                id: it.id || null,
                nombre: it.nombre || "",
                categoria: it.categoria || null,
                cantidad: it.cantidad || 0,
                precio_unitario: Number(it.precio) || 0,
                subtotal: (Number(it.precio) || 0) * (Number(it.cantidad) || 0),
              })),
            },
          );
          cambios.puntos_ganados = puntos;
          cambios.puntos_acreditados = true;
          dados = puntos;
        }
      }
      tx.update(pedRef, cambios);
    });

    // Descuenta el stock (la transacción de arriba garantiza que esto corre una sola vez por pedido)
    if (entregar) {
      try {
        await descontarStockPedido(
          {
            id: pedRef.id,
            productos: (p.items || []).map((it) => ({
              id: it.id || null,
              categoria: it.categoria || null,
              nombre: it.nombre || "",
              cantidad: Number(it.cantidad) || 0,
              opciones: it.seleccion || null,
              esPromo: it.esPromo === true,
            })),
          },
          { pedidoRef: pedRef, lanzar: true },
        );
      } catch (err) {
        console.warn("No se pudo descontar el stock del pedido WhatsApp:", err);
      }
    }

    showToast(
      !entregar
        ? "❌ Pedido rechazado"
        : dados > 0
          ? `✅ Entregado · ⭐ ${dados} puntos acreditados`
          : "✅ Pedido entregado",
    );
  } catch (e) {
    if (e?.message === "YA_ATENDIDO") {
      showToast("Este pedido ya fue atendido", true);
    } else {
      console.error("resolverPedido:", e);
      showToast("❌ No se pudo actualizar el pedido, intenta de nuevo", true);
    }
  } finally {
    ocupados.delete(id);
    pintar();
  }
}

/* Muestra u oculta el panel. */
export function mostrarPanelSoloWa(mostrar) {
  if (!mostrar) {
    wrap?.classList.add("vista-oculta");
    return false;
  }
  crearPanel();
  wrap.classList.remove("vista-oculta");
  escuchar();
  pintar();
  return true;
}

// Al cambiar el filtro de días del dashboard, se vuelve a consultar
window.addEventListener("geinz:filtro-fecha", () => {
  if (wrap && !wrap.classList.contains("vista-oculta")) escuchar();
});
