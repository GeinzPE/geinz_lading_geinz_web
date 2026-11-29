import { pintarTimersReserva } from "../mesas/grid.js";
import { APP } from "./estado.js";
import { timeAgo } from "./utilidades.js";

/* ══════════════ Reloj en vivo ══════════════ */
function tickClock() {
  const now = new Date();
  document.getElementById("clockTime").textContent = now.toLocaleTimeString(
    "es-PE",
    { hour: "2-digit", minute: "2-digit" },
  );
  document.getElementById("clockDate").textContent = now.toLocaleDateString(
    "es-PE",
    { weekday: "long", day: "numeric", month: "long" },
  );
}

function tickTimeAgo() {
  document.querySelectorAll("[data-ts]").forEach((el) => {
    const ts = Number(el.dataset.ts);
    if (!ts) return;
    const date = new Date(ts);
    const label = timeAgo(date);
    const target = el.querySelector(".ts-label") || el;
    target.textContent = label;
    const diffMin = Math.floor((Date.now() - ts) / 60000);
    el.classList.toggle("stale", diffMin >= 20);
  });
  if (APP.originFilter === "mesa") pintarTimersReserva();
}

export function iniciarReloj() {
  tickClock();
  setInterval(tickClock, 15000);
  setInterval(tickTimeAgo, 20000);
}
