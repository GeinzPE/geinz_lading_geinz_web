import { app, auth } from "../../js/db/db.js";
import { getFunctions, httpsCallable } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-functions.js";

export { app, auth };
export const REGION = "southamerica-east1";
export const $ = (s, r = document) => r.querySelector(s);
export const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const money = (n, m = "PEN") => (m === "USD" ? "US$ " : "S/ ") + Number(n || 0).toFixed(2);
export const WHATSAPP_SOPORTE = "51958120920";

export const state = { user: null, esAdmin: false, tiendas: [], tiendaId: localStorage.getItem("fac_tienda") || "", estado: null };

export const llamar = (nombre, data = {}) => httpsCallable(getFunctions(app, REGION), nombre)(data).then((r) => r.data);
export const llamarTienda = (nombre, data = {}) => llamar(nombre, { tiendaId: state.tiendaId, ...data });

export function mensajeError(e) {
  const m = String(e?.message || e || "Ocurrió un error");
  return m.replace(/^(FirebaseError: )?/, "").replace(/^functions\//, "");
}

let tt;
export function toast(texto, mal = false) {
  const t = $("#toast");
  t.textContent = texto; t.className = "ver" + (mal ? " mal" : "");
  clearTimeout(tt); tt = setTimeout(() => (t.className = ""), 3200);
}

export const b64Blob = (b64, tipo) => {
  const bin = atob(b64), u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return new Blob([u], { type: tipo });
};

export function descargarBlob(blob, nombre) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = nombre; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

export const formatoPref = () => localStorage.getItem("fac_formato") || "ticket";

/** Visor de PDF a pantalla completa con Compartir / Imprimir / Descargar. */
export async function verPdf(comp, formato = formatoPref()) {
  const visor = document.createElement("div");
  visor.className = "visor";
  visor.innerHTML = `<div class="bar"><button class="sec sm" data-x="cerrar">✕ Cerrar</button>
    <button class="sec sm" data-x="fmt">${formato === "a4" ? "Ver ticket" : "Ver A4"}</button>
    <button class="sm" data-x="wa">WhatsApp</button><button class="sec sm" data-x="imp">Imprimir</button>
    <button class="sec sm" data-x="desc">Descargar</button></div><p class="cargando" style="margin:auto;color:#fff">Generando PDF…</p>`;
  document.body.appendChild(visor);
  const cerrar = () => visor.remove();
  visor.querySelector('[data-x="cerrar"]').onclick = cerrar;
  try {
    const r = await llamarTienda("pdfComprobante", { id: comp.id, formato });
    const blob = b64Blob(r.base64, "application/pdf"), url = URL.createObjectURL(blob);
    const nombre = `${comp.numero || "comprobante"}.pdf`;
    visor.querySelector(".cargando").replaceWith(Object.assign(document.createElement("iframe"), { src: url }));
    visor.querySelector('[data-x="cerrar"]').onclick = () => { URL.revokeObjectURL(url); cerrar(); };
    visor.querySelector('[data-x="fmt"]').onclick = () => { const f = formato === "a4" ? "ticket" : "a4"; localStorage.setItem("fac_formato", f); cerrar(); verPdf(comp, f); };
    visor.querySelector('[data-x="desc"]').onclick = () => descargarBlob(blob, nombre);
    visor.querySelector('[data-x="imp"]').onclick = () => { const f = visor.querySelector("iframe"); try { f.contentWindow.focus(); f.contentWindow.print(); } catch { window.open(url); } };
    visor.querySelector('[data-x="wa"]').onclick = async () => {
      const file = new File([blob], nombre, { type: "application/pdf" });
      const texto = `Tu comprobante ${comp.numero || ""} por ${money(comp.total, comp.moneda)}`;
      if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], text: texto }); return; } catch (e) { if (e.name === "AbortError") return; } }
      descargarBlob(blob, nombre);
      window.open("https://wa.me/?text=" + encodeURIComponent(texto + " (adjunta el PDF descargado)"), "_blank");
    };
  } catch (e) { cerrar(); toast(mensajeError(e), true); }
}

export const estadoVisual = (c) => {
  if (c.baja_status === "anulado") return ["Anulado", "gris"];
  if (c.status === "aceptado") return ["Aceptado", "ok"];
  if (c.status === "observado") return ["Aceptado c/obs.", "warn"];
  if (c.status === "rechazado") return ["Rechazado", "bad"];
  return ["Pendiente", "warn"];
};
