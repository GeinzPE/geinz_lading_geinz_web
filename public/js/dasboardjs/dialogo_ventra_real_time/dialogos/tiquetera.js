const AGENTE = "http://127.0.0.1:9101";
const URL_DESCARGA = "https://firebasestorage.googleapis.com/v0/b/geinzwork.appspot.com/o/agente-tiquetera.exe?alt=media&token=df2762d5-9166-4201-8748-5c8da2e1a3da";
import { renderComprobante } from "../../comprobantes.js";
import { showToast } from "../nucleo/utilidades.js";
const get = async (p) => (await fetch(AGENTE + p)).json();
const post = async (p, body) =>
  (await fetch(AGENTE + p, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })).json();

export async function agenteActivo() {
  try { return (await fetch(AGENTE + "/estado")).ok; } catch { return false; }
}

export async function enviarATiquetera(datos) {
  if (!(await agenteActivo()))
    return { ok: false, codigo: "sin_agente", error: "El agente de tiquetera no está activo." };
  try { return await post("/imprimir", { destino: "cocina", ...datos }); }
  catch { return { ok: false, error: "No se pudo imprimir." }; }
}

/* ── Pantalla de configuración ── */
let timer = null;

export function abrirConfigTiquetera() {
  document.getElementById("tqOv")?.remove();
  const ov = document.createElement("div");
  ov.id = "tqOv";
  ov.style.cssText =
    "position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;";
  ov.innerHTML = `<div style="background:#1c1c1e;color:#fff;border-radius:16px;padding:20px;width:100%;max-width:420px;max-height:90vh;overflow:auto;font-family:inherit;">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
      <b style="font-size:17px;">🖨️ Tiquetera</b>
      <button id="tqX" style="background:none;border:0;color:#fff;font-size:20px;cursor:pointer;">✕</button>
    </div>
    <div id="tqBody"></div></div>`;
  document.body.appendChild(ov);
  const cerrar = () => { clearInterval(timer); ov.remove(); };
  ov.querySelector("#tqX").onclick = cerrar;
  ov.addEventListener("click", (e) => { if (e.target === ov) cerrar(); });

  const body = ov.querySelector("#tqBody");
  const btnCss =
    "width:100%;padding:12px;border:0;border-radius:10px;font-weight:700;font-size:14px;cursor:pointer;margin-top:8px;";

  async function pintar() {
    if (!(await agenteActivo())) {
      body.innerHTML = `
        <p style="font-size:14px;line-height:1.5;">Para imprimir en la tiquetera, descarga el programa y ábrelo <b>una sola vez</b>. Después arranca solo con la PC.</p>
        <a href="${URL_DESCARGA}" download style="${btnCss}background:#22c55e;color:#fff;display:block;text-align:center;text-decoration:none;box-sizing:border-box;">⬇️ Descargar programa</a>
        <p style="font-size:12px;opacity:.7;margin-top:10px;">Si Windows muestra un aviso azul, toca «Más información» → «Ejecutar de todas formas». Esta pantalla se actualiza sola cuando el programa esté activo.</p>`;
      timer = setTimeout(pintar, 2000);
      return;
    }
    const est = await get("/estado");
     if (est.impresoras?.length) {
      const imps = est.impresoras;
      const dest = est.destinos || {};
      const selCss = "width:100%;padding:10px;border-radius:10px;border:0;background:#2c2c2e;color:#fff;margin:4px 0 10px;";
          const sel = (clave, ninguna) =>
        `<select data-dest="${clave}" style="${selCss}">${
          ninguna ? `<option value="none" ${dest[clave] === "none" ? "selected" : ""}>🚫 No usar tiquetera (imprimir normal)</option>` : ""
        }${imps
          .map((i) => `<option value="${i.id}" ${(dest[clave] || imps[0].id) === i.id ? "selected" : ""}>${i.nombre} · ${i.ip}</option>`)
          .join("")}</select>`;
      body.innerHTML = `
        <p style="font-size:14px;">✅ Agente activo</p>
        <label style="font-size:12px;opacity:.8;">🍳 Pedidos de mesa van a:</label>${sel("cocina")}
        <label style="font-size:12px;opacity:.8;">🧾 Comprobantes y tickets de venta van a:</label>${sel("comprobante", true)}
        <button id="tqPrueba" style="${btnCss}background:#3b82f6;color:#fff;">Imprimir ticket de prueba</button>
        <button id="tqOtra" style="${btnCss}background:#2c2c2e;color:#fff;">➕ Buscar / agregar otra tiquetera</button>`;
      body.querySelectorAll("[data-dest]").forEach((s) => {
        s.onchange = async () => {
          const d = { ...dest };
          body.querySelectorAll("[data-dest]").forEach((x) => (d[x.dataset.dest] = x.value));
          await post("/config", { impresoras: imps, destinos: d });
          showToast("✔ Guardado");
        };
      });
      body.querySelector("#tqPrueba").onclick = async () => {
        const r = await enviarATiquetera({ titulo: "PRUEBA", mesa: "Tiquetera OK", items: [{ cantidad: 1, nombre: "Ticket de prueba" }] });
        alert(r.ok ? "Enviado ✔" : r.error);
      };
      body.querySelector("#tqOtra").onclick = buscar;
      return;
    }
    buscar();
  }

  async function buscar() {
    body.innerHTML = `<p style="font-size:14px;">🔎 Buscando tiqueteras en tu red…</p>`;
    let ips = [];
    try { ips = (await get("/escanear")).ips; } catch {}
    if (!ips.length) {
      body.innerHTML = `<p style="font-size:14px;">No encontré tiqueteras. Revisa que esté encendida y en el mismo Wi-Fi que esta PC.</p>
        <button id="tqRe" style="${btnCss}background:#3b82f6;color:#fff;">Buscar de nuevo</button>`;
      body.querySelector("#tqRe").onclick = buscar;
      return;
    }
       const guardar = async (ip) => {
      const est = await get("/estado");
      const lista = est.impresoras || [];
      if (!lista.some((i) => i.ip === ip)) {
        const nombre = lista.length
          ? prompt("Nombre de esta tiquetera (ej. Caja, Barra):", "Tiquetera " + (lista.length + 1)) || "Tiquetera"
          : "Cocina";
        lista.push({ id: "imp" + Date.now(), nombre, ip, puerto: 9100 });
      }
      await post("/config", { impresoras: lista, destinos: est.destinos || {} });
      pintar();
    };
    if (ips.length === 1) return guardar(ips[0]);
    body.innerHTML = `<p style="font-size:14px;">Elige la tiquetera:</p>` +
      ips.map((ip) => `<button data-ip="${ip}" style="${btnCss}background:#2c2c2e;color:#fff;">🖨️ ${ip}</button>`).join("");
    body.querySelectorAll("[data-ip]").forEach((b) => (b.onclick = () => guardar(b.dataset.ip)));
  }

  pintar();
}

/* ── Comprobante con su diseño real, como imagen ── */
let _h2c;
function cargarH2C() {
  if (window.html2canvas) return Promise.resolve();
  return (_h2c ||= new Promise((ok, no) => {
    const s = document.createElement("script");
    s.src = "https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js";
    s.onload = ok;
    s.onerror = () => { _h2c = null; no(new Error("html2canvas")); };
    document.head.appendChild(s);
  }));
}

async function aRaster(pedido, cfg, opciones) {
  await cargarH2C();
  const dots = String(cfg.papel) === "58" ? 384 : 576;
  const host = document.createElement("div");
  host.style.cssText = "position:fixed;left:-10000px;top:0;background:#fff;";
  document.body.appendChild(host);
  try {
    await renderComprobante(host, pedido, cfg, opciones);
    const el = host.firstElementChild;
    try { await document.fonts?.ready; } catch {}
    await Promise.all(
      [...host.querySelectorAll("img")].map((i) =>
        i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; setTimeout(r, 2000); }),
      ),
    );
    const escala = dots / el.getBoundingClientRect().width;
    const cv = await window.html2canvas(el, {
      backgroundColor: "#fff", scale: escala, useCORS: true, logging: false,
    });
    const alto = Math.round((cv.height * dots) / cv.width);
    const out = document.createElement("canvas");
    out.width = dots;
    out.height = alto;
    const ctx = out.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, dots, alto);
    ctx.drawImage(cv, 0, 0, dots, alto);
    const { data } = ctx.getImageData(0, 0, dots, alto);
    const bpf = dots / 8;
    const buf = new Uint8Array(bpf * alto);
    for (let y = 0; y < alto; y++)
      for (let x = 0; x < dots; x++) {
        const i = (y * dots + x) * 4;
        const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        if (data[i + 3] > 0 && lum < 160) buf[y * bpf + (x >> 3)] |= 0x80 >> (x & 7);
      }
    let bin = "";
    for (let i = 0; i < buf.length; i += 8192)
      bin += String.fromCharCode.apply(null, buf.subarray(i, i + 8192));
    return { ancho: dots, alto, datos: btoa(bin) };
  } finally {
    host.remove();
  }
}

export async function imprimirComprobanteTiquetera(pedido, cfg, opciones = {}) {
  try {
    if (String(cfg.papel).toLowerCase() === "a4") {
      showToast("ℹ️ Papel A4: se imprime por el navegador");
      return false;
    }
    if (!(await agenteActivo())) {
      showToast("ℹ️ Agente no activo", true);
      return false;
    }
    const est = await get("/estado");
    if (!est.impresoras?.length) {
      showToast("ℹ️ No hay tiquetera configurada", true);
      return false;
    }
    if (est.destinos?.comprobante === "none") {
      showToast("ℹ️ Comprobantes configurados como 'No usar tiquetera'");
      return false;
    }
    const img = await aRaster(pedido, cfg, opciones);
    const r = await post("/imprimir-imagen", { destino: "comprobante", ...img });
    if (r.ok) showToast("🖨️ Comprobante enviado a la tiquetera");
    else showToast("❌ " + (r.error || "No se pudo imprimir"), true);
    return !!r.ok;
  } catch (e) {
    console.warn("Tiquetera:", e);
    showToast("⚠️ Tiquetera: " + (e.message || e), true);
    return false;
  }
}