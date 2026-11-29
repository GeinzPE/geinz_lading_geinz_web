import {
  ESTADOS,
  SND_NUEVO_PEDIDO,
  mesasMap,
  pedidosMap,
} from "../nucleo/datos.js";
import { APP } from "../nucleo/estado.js";
import { getTipoCuponPedido } from "../pedidos/origen-cupones.js";
import {
  PREFIJO_PEDIDO_MESA_URL,
  RESERVA_PREFIJO_URL,
  RESERVA_Y_URL,
  SND_CANJE_PUNTOS,
  SND_NUEVO_PEDIDO_CUPON_DESCUENTO,
  SND_NUEVO_PEDIDO_DELIVERY,
  SND_NUEVO_PEDIDO_DESCUENTO,
  SND_NUEVO_PEDIDO_RECOJO,
  urlAudioMesa,
} from "./sonidos.js";

const SND_PEDIDO_CANCELADO = "../../sounds/se_cancelo_un_pedido.mp3";
const SND_PEDIDO_CANCELADO_PAUSA = "../../sounds/cancelo_pedido_pausa.mp3";
const SND_CLIENTE_CANCELO_PEDIDO = "../../sounds/cliente_cancelo_pedido.mp3"; // cliente canceló estando en pausa
const SND_PEDIDO_CONTESTADO = "../../sounds/modifico_pedido_pausa.mp3"; // cliente respondió (reemplazo / continuar)
/* ══════════════ Cola global de alarmas de pedidos (evita que se crucen) ══════════════
   Solo suena UN audio de alarma a la vez. Cada pedido pendiente que necesita alarma
   se encola y espera su turno. Cuando le toca, se repite 4 VECES COMPLETAS (nunca
   se corta un audio a la mitad, porque se espera el evento "ended", no un timeout).
   Si el pedido cambia de estado (lo acepta el negocio, lo pausa, lo rechaza, o el
   cliente lo cancela desde su seguimiento) antes de terminar sus 4 repeticiones,
   se corta al toque y pasa al siguiente pedido en cola. */
const REPETICIONES_ALARMA = 4;
const colaAlarmasMesa = [];
let alarmaMesaActual = null;
export const colaAlarmas = [];
const reservaAlertadas = new Set();

const colaAlarmasReserva = [];
let alarmaReservaActual = null;

function buildSecuenciaAudiosReserva(numeros) {
  const secuencia = [];
  numeros.forEach((n, i) => {
    if (i > 0 && i === numeros.length - 1 && numeros.length > 1) {
      secuencia.push(RESERVA_Y_URL);
    }
    secuencia.push(urlAudioMesa(n));
  });
  return secuencia;
}
export function encolarAlarmaReserva(numeros) {
  if (!APP.soundEnabled || !numeros?.length) return;
  const key = numeros.join(",");
  if (alarmaReservaActual === key) return;
  if (colaAlarmasReserva.some((r) => r.key === key)) return;
  colaAlarmasReserva.push({ key, numeros });
  if (!alarmaReservaActual) reproducirSiguienteAlarmaReserva();
}

function reproducirSiguienteAlarmaReserva() {
  if (!colaAlarmasReserva.length) {
    alarmaReservaActual = null;
    return;
  }
  const item = colaAlarmasReserva.shift();
  alarmaReservaActual = item.key;
  const cola = [
    RESERVA_PREFIJO_URL,
    ...buildSecuenciaAudiosReserva(item.numeros),
  ];
  let idx = 0;
  function playNext() {
    if (idx >= cola.length) {
      reproducirSiguienteAlarmaReserva();
      return;
    }
    const audio = new Audio(cola[idx]);
    idx++;
    audio.addEventListener("ended", playNext);
    audio.play().catch(playNext);
  }
  playNext();
}

export function detenerSoundLoopParaReserva(numeros) {
  if (!numeros?.length) return;
  const key = numeros.join(",");
  const idx = colaAlarmasReserva.findIndex((r) => r.key === key);
  if (idx !== -1) colaAlarmasReserva.splice(idx, 1);
  if (alarmaReservaActual === key) {
    alarmaReservaActual = null;
    reproducirSiguienteAlarmaReserva();
  }
}
function encolarAlarmaMesa(numero) {
  if (!APP.soundEnabled || !numero) return;
  if (alarmaMesaActual === numero) return;
  if (colaAlarmasMesa.includes(numero)) return;
  colaAlarmasMesa.push(numero);
  if (!alarmaMesaActual) reproducirSiguienteAlarmaMesa();
}

function reproducirSiguienteAlarmaMesa() {
  if (!colaAlarmasMesa.length) {
    alarmaMesaActual = null;
    return;
  }
  const numero = colaAlarmasMesa.shift();

  const mesa = [...mesasMap.values()].find((m) => m.numero_mesa === numero);
  if (!mesa || mesa.estado !== "pedido_pendiente") {
    reproducirSiguienteAlarmaMesa();
    return;
  }

  alarmaMesaActual = numero;
  const prefijo = new Audio(PREFIJO_PEDIDO_MESA_URL);

  function reproducirNumeroMesa() {
    const url = urlAudioMesa(numero); // ← numero viene del closure, no de un argumento
    const numAudio = new Audio(url);
    numAudio.addEventListener("ended", reproducirSiguienteAlarmaMesa);
    numAudio.play().catch((err) => {
      console.warn(`⚠️ Falló mesa ${numero} (${url}):`, err);
      reproducirSiguienteAlarmaMesa();
    });
  }

  // OJO: se usa una arrow function () => reproducirNumeroMesa(),
  // NO reproducirNumeroMesa directo, para que no reciba el Event como argumento
  prefijo.addEventListener("ended", () => reproducirNumeroMesa());
  prefijo.play().catch((err) => {
    console.warn(
      `⚠️ No se pudo reproducir el prefijo para mesa ${numero}:`,
      err,
    );
    reproducirNumeroMesa();
  });
}

export function detenerSoundLoopParaPedidoMesa(numero) {
  const idx = colaAlarmasMesa.indexOf(numero);
  if (idx !== -1) colaAlarmasMesa.splice(idx, 1);
  if (alarmaMesaActual === numero) {
    alarmaMesaActual = null;
    reproducirSiguienteAlarmaMesa();
  }
} // { pedidoId, audio, repeticionesRestantes }

function encolarAlarma(pedidoId, url) {
  if (!APP.soundEnabled) return;
  if (APP.alarmaActual?.pedidoId === pedidoId) return; // ya está sonando
  if (colaAlarmas.some((a) => a.pedidoId === pedidoId)) return; // ya está en cola
  colaAlarmas.push({ pedidoId, url });
  if (!APP.alarmaActual) reproducirSiguienteAlarma();
}

function reproducirSiguienteAlarma() {
  if (!colaAlarmas.length) {
    APP.alarmaActual = null;
    return;
  }
  const { pedidoId, url } = colaAlarmas.shift();

  // Si mientras esperaba en cola el pedido ya dejó de estar "pendiente", se salta
  const pedido = pedidosMap.get(pedidoId);
  const estado = pedido
    ? ESTADOS.includes(pedido.estado)
      ? pedido.estado
      : "pendiente"
    : null;
  if (!pedido || estado !== "pendiente") {
    reproducirSiguienteAlarma();
    return;
  }

  const audio = new Audio(url);
  APP.alarmaActual = {
    pedidoId,
    audio,
    repeticionesRestantes: REPETICIONES_ALARMA,
  };

  audio.addEventListener("ended", () => {
    if (!APP.alarmaActual || APP.alarmaActual.pedidoId !== pedidoId) return;
    APP.alarmaActual.repeticionesRestantes -= 1;
    if (APP.alarmaActual.repeticionesRestantes > 0) {
      audio.currentTime = 0;
      audio.play().catch(() => {});
    } else {
      reproducirSiguienteAlarma();
    }
  });

  audio.play().catch((err) => {
    console.warn("No se pudo reproducir el audio:", err);
    reproducirSiguienteAlarma();
  });
}

/* Corta la alarma de UN pedido específico: si está sonando ahora, la detiene
   y pasa a la siguiente en cola; si todavía esperaba su turno, se saca de la cola. */
export function detenerSoundLoopParaPedido(pedidoId) {
  const idx = colaAlarmas.findIndex((a) => a.pedidoId === pedidoId);
  if (idx !== -1) colaAlarmas.splice(idx, 1);

  if (APP.alarmaActual?.pedidoId === pedidoId) {
    APP.alarmaActual.audio.pause();
    APP.alarmaActual.audio.currentTime = 0;
    APP.alarmaActual = null;
    reproducirSiguienteAlarma();
  }
}

export function playSoundOnce(url) {
  if (!APP.soundEnabled) return;
  try {
    new Audio(url)
      .play()
      .catch((err) => console.warn("No se pudo reproducir el audio:", err));
  } catch (e) {
    console.warn("Error reproduciendo sonido:", e);
  }
}

/* ══════════════ Sonido de notificación (Web Audio, sin archivos externos) ══════════════ */
let audioDesbloqueado = false;

export function ensureAudio() {
  if (!audioDesbloqueado) return null; // todavía no hubo toque del usuario
  if (!APP.audioCtx) {
    try {
      APP.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      return null;
    }
  }
  if (APP.audioCtx.state === "suspended") APP.audioCtx.resume();
  return APP.audioCtx;
}

export function playChime(pedidoId, data) {
  const tipo = getTipoCuponPedido(data);
  let url = SND_NUEVO_PEDIDO;

  if (tipo === "canje_puntos") {
    url = SND_CANJE_PUNTOS;
  } else if (tipo === "descuento_fidelizacion") {
    url = SND_NUEVO_PEDIDO_DESCUENTO;
  } else if (tipo === "cupon_descuento") {
    url = SND_NUEVO_PEDIDO_CUPON_DESCUENTO;
  } else {
    // Sin cupón especial: el sonido depende del tipo de entrega
    const tipoEntrega = data?.cliente?.tipo_entrega;
    if (tipoEntrega === "Delivery") {
      url = SND_NUEVO_PEDIDO_DELIVERY;
    } else if (
      tipoEntrega === "Recojo en local" ||
      tipoEntrega === "Recojo en punto"
    ) {
      url = SND_NUEVO_PEDIDO_RECOJO;
    }
    // Si es otro valor o no viene, se queda con SND_NUEVO_PEDIDO (genérico)
  }

  encolarAlarma(pedidoId, url);
}
/* Alarma distinta y más urgente para el auto-rechazo por tiempo agotado */
export function playAutoRejectAlarm() {
  playSoundOnce(SND_PEDIDO_CANCELADO);
}

/* Alarma cuando el cliente responde un pedido en pausa (reemplazo o continuar) */
export function playRespuestaClienteAlarm() {
  playSoundOnce(SND_PEDIDO_CONTESTADO);
}

/* Alarma cuando el cliente cancela su propio pedido estando en pausa */
export function playCanceladoPorClienteAlarm() {
  playSoundOnce(SND_PEDIDO_CANCELADO_PAUSA);
}

/* Alarma cuando el cliente cancela su propio pedido ANTES de que estuviera en pausa (pendiente) */
export function playClienteCanceloPedidoAlarm() {
  playSoundOnce(SND_CLIENTE_CANCELO_PEDIDO);
}

/* Alarma para reservas vencidas (auto-liberación) — dos tonos suaves alternando, distinta a las otras */
export function playAutoResAlarm() {
  if (!APP.soundEnabled) return;
  const ctx = ensureAudio();
  if (!ctx) return;
  const now = ctx.currentTime;
  const notas = [740, 622, 740, 622];
  notas.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.value = freq;
    const start = now + i * 0.22;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(0.18, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.2);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.22);
  });
}

export function iniciarAlarmas() {
  // Se desbloquea en la primera interacción real (clic, toque o tecla)
  ["click", "touchstart", "keydown"].forEach((ev) =>
    document.addEventListener(
      ev,
      () => {
        audioDesbloqueado = true;
        ensureAudio();
      },
      { once: true, capture: true },
    ),
  );
}
