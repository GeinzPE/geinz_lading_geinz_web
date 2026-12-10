/* ══════ Registrar una venta de un día anterior (⋮ en "Pedido actual") ══════ */
import { escapeHtml, fmtMoney, totalLinea } from "../nucleo/utilidades.js";
import { registrarHoja } from "../ui/hojas-movil.js";

const CSS = `
#nuevoPedidoWrap .np-cart-head{display:flex;align-items:center;justify-content:space-between;gap:8px;}
#npMasBtn{width:32px;height:32px;flex-shrink:0;border-radius:9px;border:1px solid var(--line);background:transparent;color:#fff;font-size:18px;font-weight:900;cursor:pointer;}
#npAtrasOverlay{z-index:9999;}
#npAtrasOverlay label{display:block;font-size:12px;font-weight:700;color:var(--ink-dim);margin-bottom:10px;}
#npAtrasOverlay input[type=date],#npAtrasOverlay input[type=time]{display:block;width:100%;box-sizing:border-box;margin-top:5px;height:44px;padding:0 10px;border-radius:10px;border:1px solid var(--line);background:var(--bg,#0a0a0f);color:#fff;color-scheme:dark;font-size:16px;}
.npa-resumen{font-size:12.5px;line-height:1.6;margin:4px 0 12px;}
.npa-error{font-size:12px;font-weight:700;color:#f87171;margin-bottom:8px;}
@media (max-width:820px){
  /* deja libre la ✕ del panel en celular */
  #nuevoPedidoWrap .np-cart-head{padding-right:48px;}
  /* hoja que sube desde abajo */
  #npAtrasOverlay{align-items:flex-end;}
  #npAtrasOverlay .np-opt-modal{width:100%;max-width:100%;max-height:88dvh;box-sizing:border-box;border-radius:24px 24px 0 0;animation:npaSube .35s cubic-bezier(.22,1,.36,1);}
}
@keyframes npaSube{from{transform:translateY(100%);}to{transform:none;}}
`;

/* Ayer en hora de Lima, formato YYYY-MM-DD */
const ayerLima = () =>
  new Date(Date.now() - (5 + 24) * 3600000).toISOString().slice(0, 10);

export function iniciarVentaAtrasada(pos) {
  const head = document.querySelector("#nuevoPedidoWrap .np-cart-head");
  if (!head || document.getElementById("npMasBtn")) return;

  const style = document.createElement("style");
  style.textContent = CSS;
  document.head.appendChild(style);

  const mas = document.createElement("button");
  mas.type = "button";
  mas.id = "npMasBtn";
  mas.title = "Registrar venta de otra fecha";
  mas.textContent = "⋮";
  head.appendChild(mas);

  const ov = document.createElement("div");
  ov.id = "npAtrasOverlay";
  ov.className = "np-opt-overlay";
  ov.innerHTML = `
    <div class="np-opt-modal">
      <div class="np-opt-head"><span>🗓️ Venta de otra fecha</span><button type="button" id="npAtrasClose">✕</button></div>
      <label>Fecha de la venta<input type="date" id="npAtrasFecha"></label>
      <label>Hora aproximada<input type="time" id="npAtrasHora" value="12:00"></label>
      <div class="npa-resumen" id="npAtrasResumen"></div>
      <label><input type="checkbox" id="npAtrasImprimir"> Imprimir comprobante</label>
      <div class="npa-error" id="npAtrasError"></div>
      <button type="button" class="np-confirmar-btn" id="npAtrasOk">Registrar venta</button>
    </div>`;
  const $ = (id) => document.getElementById(id);
  const cerrar = () => ov.classList.remove("show");
  registrarHoja(ov, cerrar); // "atrás" y deslizar hacia abajo la cierran
  document.body.appendChild(ov);

  mas.addEventListener("click", () => {
    const items = [...pos.carrito.values()];
    const total = items.reduce((s, i) => s + totalLinea(i), 0);
    $("npAtrasFecha").max = ayerLima();
    $("npAtrasFecha").value = ayerLima();
    $("npAtrasImprimir").checked = false;
    $("npAtrasError").textContent = "";
    $("npAtrasResumen").innerHTML = items.length
      ? items
          .map((i) => `${i.cantidad} × ${escapeHtml(i.nombre)}`)
          .join("<br>") +
        `<br><b>Total: ${fmtMoney(total)} · ${escapeHtml(pos.metodoPago)}</b>`
      : "Primero agrega los productos al pedido actual.";
    $("npAtrasOk").disabled = !items.length;
    ov.classList.add("show");
  });

  $("npAtrasClose").addEventListener("click", cerrar);
  ov.addEventListener("click", (e) => e.target === ov && cerrar());

  $("npAtrasOk").addEventListener("click", async () => {
    const dia = $("npAtrasFecha").value;
    const hora = $("npAtrasHora").value;
    if (!dia || !hora || dia > ayerLima()) {
      $("npAtrasError").textContent = "Elige una fecha anterior a hoy y una hora.";
      return;
    }
    const btn = $("npAtrasOk");
    btn.disabled = true;
    btn.textContent = "Registrando…";
    const ok = await pos.confirmar(
      new Date(`${dia}T${hora}:00-05:00`),
      $("npAtrasImprimir").checked,
    );
    btn.textContent = "Registrar venta";
    btn.disabled = false;
    if (ok) cerrar();
    else
      $("npAtrasError").textContent =
        "No se pudo registrar. Revisa el stock y la conexión.";
  });
}
