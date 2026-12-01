import { tiendaDoc } from "../../../rutas/rutas.js";
import { renderDetail } from "../dialogos/detalle-pedido.js";
import { pedidosMap } from "../nucleo/datos.js";
import { APP } from "../nucleo/estado.js";
import { PLAN_PED } from "../nucleo/sesion.js";
import { escapeHtml, showToast } from "../nucleo/utilidades.js";
import { autorejPop } from "./auto-rechazo.js";
import { autoresPop } from "./auto-reservas.js";
import { peSyncGratis } from "./delivery-gratis.js";
import { updateDoc } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { iniciarCallesDelivery, callesCargar, mostrarCalles } from "./calles-delivery.js";
/* ══════════════ Tarifa de delivery (base + km extra) ══════════════ */
function leerNum(key, def) {
  const v = localStorage.getItem(key);
  return v !== null && v !== "" && !isNaN(Number(v)) ? Number(v) : def;
}
let deliEnabled;
let deliBase;
let deliKmIncl;
let deliPorKm;
let deliBtn;
let deliPop;
let deliToggle;
let deliBaseInput;
let deliKmInclInput;
let deliPorKmInput;
let deliVal;
let deliHace = true,
  deliModo = "distancia",
  deliFija = 5,
  deliTexto = "";
let deliHaceEl;
let deliModoEl;
let deliFijaBox;
let deliFijaEl;
let deliTextoEl;
let deliZonas = [];
let deliZonasBox;
let deliCallesBox;
function subtotalProductos(p) {
  return (Array.isArray(p.productos) ? p.productos : []).reduce(
    (s, it) => s + Number(it.subtotal ?? it.precio_unitario * it.cantidad ?? 0),
    0,
  );
}
function envioGratisPorMonto(p) {
  return (
    PLAN_PED.deliveryCfg &&
    deliHace &&
    APP.deliGratis.activo &&
    APP.deliGratis.monto > 0 &&
    subtotalProductos(p) >= APP.deliGratis.monto
  );
}
let deliRecargo = { activo: false, desde: "20:00", hasta: "06:00", monto: 2 };
let deliRecBox;

function deliPintarRecargo() {
  document.getElementById("deliRecOn").checked = deliRecargo.activo;
  document.getElementById("deliRecDesde").value = deliRecargo.desde;
  document.getElementById("deliRecHasta").value = deliRecargo.hasta;
  document.getElementById("deliRecMonto").value = deliRecargo.monto;
  document
    .getElementById("deliRecBody")
    .classList.toggle("off", !deliRecargo.activo);
  document.getElementById("deliRecHint").textContent =
    `Desde las ${hora12(deliRecargo.desde)} hasta las ${hora12(deliRecargo.hasta)} el delivery cuesta S/ ${Number(deliRecargo.monto || 0).toFixed(2)} más.`;
}

function deliPintarZonas() {
  const l = document.getElementById("deliZonasList");
  l.innerHTML =
    deliZonas
      .map(
        (z, i) => `
      <div class="deli-zona-row">
        <input class="deli-inp" type="text" data-zn="${i}" value="${escapeHtml(z.nombre)}" placeholder="Ej: Barranca centro" maxlength="40">
        <div class="deli-money"><span>S/</span>
          <input class="deli-inp" type="number" data-zp="${i}" min="0" step="0.5" value="${z.precio}">
        </div>
        <button type="button" data-zd="${i}" class="deli-trash">🗑</button>
      </div>`,
      )
      .join("") ||
    `<div style="font-size:12px;color:var(--ink-faint);padding:6px 0;">Agrega los lugares donde haces delivery y su precio.</div>`;
}
let _deliLbl;
export function actualizarVisibilidadDeli() {
  const wrap = deliBtn.closest(".autorej-wrap");
  if (wrap)
    wrap.style.display = APP.originFilter === "whatsapp" ? "block" : "none";
  if (APP.originFilter !== "whatsapp") deliPop.classList.remove("show");
}

function pintarDeliModo() {
  const m = deliModoEl.value;
  deliFijaBox.style.display = m === "fija" ? "block" : "none";
  deliZonasBox.style.display = m === "zonas" ? "block" : "none";
  mostrarCalles(m === "calles");
  [deliBaseInput, deliKmInclInput, deliPorKmInput].forEach(
    (i) =>
      (i.closest(".autorej-input-row").style.display =
        m === "distancia" ? "flex" : "none"),
  );
}

// Se llama desde cargarNegocio() con data.delivery
export function aplicarDeliveryDesdeDB(d) {
  if (!d) return;
  deliHace = d.hace !== false;
  deliEnabled = d.tarifa_activa === true;
deliModo =
  d.modo === "fija" ? "fija" : d.modo === "zonas" ? "zonas" : d.modo === "calles" ? "calles" : "distancia";
  deliZonas = Array.isArray(d.zonas)
    ? d.zonas.map((z) => ({
        nombre: z.nombre || "",
        precio: Number(z.precio) || 0,
      }))
    : [];
  deliPintarZonas();
  deliBase = Number(d.base) || 0;
  deliKmIncl = Number(d.km_incluidos) || 0;
  deliPorKm = Number(d.por_km) || 0;
  deliFija = Number(d.fija) || 0;
  deliTexto = d.texto || "";
  deliToggle.checked = deliEnabled;
  deliHaceEl.checked = deliHace;
  deliModoEl.value = deliModo;
  deliBaseInput.value = deliBase;
  deliKmInclInput.value = deliKmIncl;
  deliPorKmInput.value = deliPorKm;
  deliFijaEl.value = deliFija;
  deliTextoEl.value = deliTexto;
  const r = d.recargo || {};
  deliRecargo = {
    activo: r.activo === true,
    desde: r.desde || "20:00",
    hasta: r.hasta || "06:00",
    monto: Number(r.monto) || 0,
  };
  deliPintarRecargo();
  const g = d.gratis_desde || {};
  APP.deliGratis = { activo: g.activo === true, monto: Number(g.monto) || 50 };
  peSyncGratis();
  pintarDeliModo();
  paintDeliBtn();
}

function paintDeliBtn() {
  deliBtn.classList.toggle("on", deliHace);
deliVal.textContent = !deliHace
  ? "No"
  : deliModo === "calles"
    ? "Calles"
    : deliModo === "zonas"
      ? `${deliZonas.length} zonas`
      : deliModo === "fija"
        ? `S/${deliFija}`
        : deliEnabled
          ? `S/${deliBase}+`
          : "Off";
}
function horaAMin(s) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(s || "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}
function hora12(s) {
  const n = horaAMin(s);
  if (n == null) return s || "";
  let h = Math.floor(n / 60);
  const suf = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${h}:${String(n % 60).padStart(2, "0")} ${suf}`;
}
function minutosLimaAhora(f = new Date()) {
  const p = new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/Lima",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(f);
  return (
    Number(p.find((x) => x.type === "hour").value) * 60 +
    Number(p.find((x) => x.type === "minute").value)
  );
}
function recargoEnHora(r, f = new Date()) {
  if (!r || !r.activo) return 0;
  const monto = Number(r.monto) || 0;
  const ini = horaAMin(r.desde),
    fin = horaAMin(r.hasta);
  if (monto <= 0 || ini == null || fin == null || ini === fin) return 0;
  const now = minutosLimaAhora(f);
  const dentro = ini < fin ? now >= ini && now < fin : now >= ini || now < fin;
  return dentro ? monto : 0;
}
export function calcularPrecioDelivery(distKm) {
  if (!PLAN_PED.deliveryCfg) return null;
  if (!deliEnabled || !deliHace) return null;
  const rec = recargoEnHora(deliRecargo);
  if (deliModo === "fija") return deliFija + rec;
if (deliModo === "zonas" || deliModo === "calles") return null;
  const extra = Math.max(0, distKm - deliKmIncl);
  return Math.ceil((deliBase + extra * deliPorKm) * 2) / 2 + rec;
}

export function iniciarTarifaDelivery() {
  deliEnabled = localStorage.getItem("geinz_deli_on") === "1";
  deliBase = leerNum("geinz_deli_base", 3);
  deliKmIncl = leerNum("geinz_deli_km", 2);
  deliPorKm = leerNum("geinz_deli_perkm", 1);

  deliBtn = document.getElementById("deliBtn");
  deliPop = document.getElementById("deliPop");
  deliToggle = document.getElementById("deliToggle");
  deliBaseInput = document.getElementById("deliBase");
  deliKmInclInput = document.getElementById("deliKmIncl");
  deliPorKmInput = document.getElementById("deliPorKm");
  deliVal = document.getElementById("deliVal");
  deliHaceEl = document.getElementById("deliHace");
  deliModoEl = document.getElementById("deliModo");
  deliFijaBox = document.getElementById("deliFijaBox");
  deliFijaEl = document.getElementById("deliFija");
  deliTextoEl = document.getElementById("deliTexto");
  deliTextoEl.classList.add("deli-inp");
  if (!deliModoEl.querySelector('option[value="zonas"]'))
  deliModoEl.add(new Option("Por zonas / lugares", "zonas"));
  if (!deliModoEl.querySelector('option[value="calles"]'))
    deliModoEl.add(new Option("Por calles", "calles"));

  deliZonasBox = document.createElement("div");
  deliZonasBox.style.display = "none";
  deliZonasBox.innerHTML = `
  <div id="deliZonasList"></div>
  <button type="button" id="deliZonaAdd" class="autorej-save"
    style="background:transparent;border:1px dashed var(--line);color:var(--ink-dim);margin-top:6px;">+ Agregar zona</button>`;
deliFijaBox.after(deliZonasBox);
  deliCallesBox = iniciarCallesDelivery();
  deliZonasBox.after(deliCallesBox);
  deliRecBox = document.createElement("div");
  deliRecBox.className = "deli-rec";
  deliRecBox.innerHTML = `
  <div class="deli-rec-head"><span>🌙 Recargo por horario</span>
    <label class="switch"><input type="checkbox" id="deliRecOn"><span class="switch-track"></span></label>
  </div>
  <div class="deli-rec-body" id="deliRecBody">
    <div class="deli-rec-grid">
      <label>Desde<input type="time" id="deliRecDesde" class="deli-inp"></label>
      <label>Hasta<input type="time" id="deliRecHasta" class="deli-inp"></label>
<label>Monto extra (S/)<input type="number" id="deliRecMonto" class="deli-inp" min="0" step="0.5"></label>
    </div>
    <p class="deli-rec-hint" id="deliRecHint"></p>
  </div>`;
deliCallesBox.after(deliRecBox);
  deliRecBox.addEventListener("input", () => {
    deliRecargo = {
      activo: document.getElementById("deliRecOn").checked,
      desde: document.getElementById("deliRecDesde").value,
      hasta: document.getElementById("deliRecHasta").value,
      monto: Math.max(
        0,
        Number(document.getElementById("deliRecMonto").value) || 0,
      ),
    };
    deliPintarRecargo();
  });
  deliPintarRecargo();
  document.getElementById("deliZonasList").addEventListener("input", (e) => {
    const zn = e.target.dataset.zn,
      zp = e.target.dataset.zp;
    if (zn !== undefined) deliZonas[zn].nombre = e.target.value;
    if (zp !== undefined) deliZonas[zp].precio = e.target.value;
  });
  document.getElementById("deliZonasList").addEventListener("click", (e) => {
    const d = e.target.closest("[data-zd]");
    if (!d) return;
    deliZonas.splice(Number(d.dataset.zd), 1);
    deliPintarZonas();
  });
  document.getElementById("deliZonaAdd").addEventListener("click", () => {
    if (deliZonas.length >= 15) return showToast("Máximo 15 zonas", true);
    deliZonas.push({ nombre: "", precio: 0 });
    deliPintarZonas();
  });
  deliPintarZonas();
  deliToggle.checked = deliEnabled;
  deliBaseInput.value = deliBase;
  deliKmInclInput.value = deliKmIncl;
  deliPorKmInput.value = deliPorKm;
  _deliLbl = deliBtn.querySelector(".lbl-text");
  if (_deliLbl) _deliLbl.textContent = "Tarifa de delivery";
  paintDeliBtn();
  actualizarVisibilidadDeli();
  deliBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    deliPop.classList.toggle("show");
    autorejPop.classList.remove("show");
autoresPop.classList.remove("show");
    if (deliPop.classList.contains("show") && deliModoEl.value === "calles") callesCargar();
  });
  deliPop.addEventListener("click", (e) => e.stopPropagation());
  // captura: cierra este popover aunque otro botón haga stopPropagation
  document.addEventListener(
    "click",
    (e) => {
      if (!deliPop.contains(e.target) && !deliBtn.contains(e.target))
        deliPop.classList.remove("show");
    },
    true,
  );
deliModoEl.addEventListener("change", () => {
    pintarDeliModo();
    if (deliModoEl.value === "calles") callesCargar();
  });

  deliSave.addEventListener("click", async () => {
    const num = (el) => Math.max(0, Number(el.value) || 0);
    deliBase = num(deliBaseInput);
    deliKmIncl = num(deliKmInclInput);
    deliPorKm = num(deliPorKmInput);
    deliFija = num(deliFijaEl);
    deliTexto = deliTextoEl.value.trim();
    deliModo = deliModoEl.value;
    deliHace = deliHaceEl.checked;
    deliEnabled = deliToggle.checked;
    deliZonas = deliZonas
      .map((z) => ({
        nombre: String(z.nombre || "").trim(),
        precio: Math.max(0, Number(z.precio) || 0),
      }))
      .filter((z) => z.nombre);
    if (deliModo === "zonas" && !deliZonas.length)
      return showToast("Agrega al menos una zona", true);
    deliPintarZonas();
    paintDeliBtn();
    try {
      await updateDoc(tiendaDoc(APP.localidad, "tiendas", APP.tiendaId), {
        delivery: {
          hace: deliHace,
          tarifa_activa: deliEnabled,
          modo: deliModo,
          base: deliBase,
          km_incluidos: deliKmIncl,
          por_km: deliPorKm,
          fija: deliFija,
          texto: deliTexto,
          zonas: deliZonas,
          recargo: deliRecargo,
          gratis_desde: APP.deliGratis,
        },
      });
      deliPop.classList.remove("show");
      showToast(deliHace ? "🛵 Delivery guardado" : "🛵 Delivery desactivado");
      if (APP.activeModalId && pedidosMap.has(APP.activeModalId))
        renderDetail(APP.activeModalId);
    } catch (e) {
      console.error(e);
      showToast("❌ No se pudo guardar el delivery", true);
    }
  });
}
