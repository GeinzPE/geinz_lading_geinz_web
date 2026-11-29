import { bellBtn } from "../controles/campana.js";
import { APP } from "../nucleo/estado.js";
import { fmtMoney } from "../nucleo/utilidades.js";
import { ensureAudio } from "../sonidos/alarmas.js";

/* ══════════════ Notificación del navegador (con imagen del producto) ══════════════ */
export function notificarPedidoNuevo(p) {
  const cliente = p.cliente || {};
  const productos = Array.isArray(p.productos) ? p.productos : [];
  const totalItems =
    p.total_items ?? productos.reduce((s, i) => s + (i.cantidad || 0), 0);
  const imagenProducto = productos.find((it) => it.imagen)?.imagen || "";

  if (!window.Notification || Notification.permission !== "granted") return;
  if (document.visibilityState === "visible") return; // ya lo están viendo en pantalla, no saturamos

  try {
    const n = new Notification(
      `🛎️ Nuevo pedido · ${cliente.nombre || "Cliente"}`,
      {
        body: `${totalItems} item${totalItems === 1 ? "" : "s"} · ${fmtMoney(p.total)} · ${cliente.tipo_entrega || ""}`,
        icon: APP.bizLogoUrl || undefined,
        image: imagenProducto || undefined,
        badge: APP.bizLogoUrl || undefined,
        tag: "geinz-pedido-" + Date.now(),
        requireInteraction: false,
      },
    );
    n.onclick = () => {
      window.focus();
      n.close();
    };
  } catch (e) {
    console.warn("No se pudo mostrar la notificación:", e);
  }
}

/* Sonido distintivo para pedidos que llegan desde una MESA (distinto al de WhatsApp) */
export function playMesaChime() {
  if (!APP.soundEnabled) return;
  const ctx = ensureAudio();
  if (!ctx) return;
  const now = ctx.currentTime;
  const notas = [660, 880]; // dos notas tipo "campanita de mesa"
  notas.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "square";
    osc.frequency.value = freq;
    const start = now + i * 0.16;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(0.16, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.5);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.52);
  });
}

/* Notificación del navegador para pedidos de mesa (distinta a la de WhatsApp) */
export function notificarPedidoMesa(nombreMesa, pedido) {
  if (!window.Notification || Notification.permission !== "granted") return;
  if (document.visibilityState === "visible") return;
  try {
    const totalItems = pedido?.total_items ?? 0;
    const n = new Notification(`🍽️ Pedido en ${nombreMesa}`, {
      body: `${totalItems} item${totalItems === 1 ? "" : "s"} · ${fmtMoney(pedido?.total)}`,
      icon: APP.bizLogoUrl || undefined,
      badge: APP.bizLogoUrl || undefined,
      tag: "geinz-mesa-" + Date.now(),
      requireInteraction: false,
    });
    n.onclick = () => {
      window.focus();
      n.close();
    };
  } catch (e) {
    console.warn("No se pudo mostrar la notificación de mesa:", e);
  }
}

export function notificarRespuestaCliente(p) {
  if (!window.Notification || Notification.permission !== "granted") return;
  if (document.visibilityState === "visible") return;
  try {
    const cliente = p.cliente || {};
    const n = new Notification(
      `💬 Respuesta de ${cliente.nombre || "Cliente"}`,
      {
        body: "Respondió el pedido en pausa, revisa y confirma.",
        icon: APP.bizLogoUrl || undefined,
        badge: APP.bizLogoUrl || undefined,
        tag: "geinz-respuesta-pausa-" + Date.now(),
        requireInteraction: false,
      },
    );
    n.onclick = () => {
      window.focus();
      n.close();
    };
  } catch (e) {
    console.warn("No se pudo mostrar la notificación:", e);
  }
}

export function notificarPedidoCanceladoPorCliente(p) {
  if (!window.Notification || Notification.permission !== "granted") return;
  if (document.visibilityState === "visible") return;
  try {
    const cliente = p.cliente || {};
    const n = new Notification(`🚫 Pedido cancelado`, {
      body: `${cliente.nombre || "Cliente"} canceló su pedido desde el seguimiento.`,
      icon: APP.bizLogoUrl || undefined,
      badge: APP.bizLogoUrl || undefined,
      tag: "geinz-cancelado-cliente-" + Date.now(),
      requireInteraction: false,
    });
    n.onclick = () => {
      window.focus();
      n.close();
    };
  } catch (e) {
    console.warn("No se pudo mostrar la notificación:", e);
  }
}

export function notificarAutoRechazo(p) {
  if (!window.Notification || Notification.permission !== "granted") return;
  if (document.visibilityState === "visible") return;
  try {
    const cliente = p.cliente || {};
    const n = new Notification(`⏱️ Pedido rechazado automáticamente`, {
      body: `${cliente.nombre || "Cliente"} · superó ${APP.autoRejectMinutes} min sin confirmarse`,
      icon: APP.bizLogoUrl || undefined,
      badge: APP.bizLogoUrl || undefined,
      tag: "geinz-autorechazo-" + Date.now(),
      requireInteraction: false,
    });
    n.onclick = () => {
      window.focus();
      n.close();
    };
  } catch (e) {
    console.warn("No se pudo mostrar la notificación:", e);
  }
}

export function notificarAutoLiberacionReserva(nombres) {
  if (!window.Notification || Notification.permission !== "granted") return;
  if (document.visibilityState === "visible") return;
  try {
    const n = new Notification(`🔔 Reserva vencida`, {
      body: `${nombres} · superó ${APP.autoResMinutes} min sin ocuparse, la reserva se quitó`,
      icon: APP.bizLogoUrl || undefined,
      badge: APP.bizLogoUrl || undefined,
      tag: "geinz-autores-" + Date.now(),
      requireInteraction: false,
    });
    n.onclick = () => {
      window.focus();
      n.close();
    };
  } catch (e) {
    console.warn("No se pudo mostrar la notificación:", e);
  }
}

export function actualizarBadgeWhatsapp() {
  const badge = document.getElementById("waBadge");
  if (!badge) return;
  badge.textContent =
    APP.whatsappUnseen > 9 ? "9+" : String(APP.whatsappUnseen);
  badge.classList.toggle("show", APP.whatsappUnseen > 0);
}
export function bellRingFeedback() {
  bellBtn.classList.remove("ring");
  void bellBtn.offsetWidth;
  bellBtn.classList.add("ring");
  const dot = document.getElementById("bellDot");
  if (dot) {
    dot.classList.add("show");
    setTimeout(() => dot.classList.remove("show"), 2500);
  }
}
