// Página principal de la carta digital: planes, facturación y entrada al panel.
import { PLANES_BASE, INCLUYE, planesVigentes, waGeinz, soles } from "./planes.js";

const $ = (s) => document.querySelector(s);
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const local = /^(localhost|127\.|\[::1\])/.test(location.host);

// Enlaces (en local no hay URLs limpias ni la ruta /c/)
const login = local ? "/carta/login.html" : "/carta/login";
for (const id of ["#btn-entrar", "#btn-entrar-2"]) $(id).href = login;
$("#cta-demo").href = local ? "/carta/ver.html?r=demo" : "/c/demo";
$("#cta-prueba").href = waGeinz("Hola Geinz, quiero mi carta digital con 15 días de prueba gratis");
$("#cta-cierre").href = waGeinz("Hola Geinz, quiero mi carta digital");
$("#incluye-lista").innerHTML = INCLUYE.map((t) => `<li>${esc(t)}</li>`).join("");

function pintarPlanes(planes) {
  $("#precio-desde").textContent = soles(Math.min(...planes.map((p) => p.precio)));
  $("#planes-lista").innerHTML = planes.map((p) => `
    <article class="plan ${p.destacado ? "plan-dest" : ""}">
      ${p.destacado ? '<span class="plan-cinta">Más elegido</span>' : ""}
      <h3>${esc(p.nombre)}</h3>
      <p class="plan-para">${esc(p.detalle || "")}</p>
      <div class="plan-precio">${soles(p.precio)}<small> / ${p.meses > 1 ? `${p.meses} meses` : "mes"}</small></div>
      <p class="plan-limite"><b>Hasta ${Number(p.productos)} productos</b></p>
      <a class="boton ${p.destacado ? "" : "boton-sec"} boton-ancho" target="_blank" rel="noopener"
        href="${waGeinz(`Hola Geinz, quiero el plan ${p.nombre} (${soles(p.precio)}) de la carta digital`)}">Elegir ${esc(p.nombre)}</a>
    </article>`).join("");
}

pintarPlanes(planesVigentes(PLANES_BASE));
// Si guardaste otros planes desde tu dashboard, se muestran esos.
import("./datos.js")
  .then((D) => D.obtenerPlanesGuardados())
  .then((g) => { const p = planesVigentes(g); if (p.length) pintarPlanes(p); })
  .catch(() => {});
