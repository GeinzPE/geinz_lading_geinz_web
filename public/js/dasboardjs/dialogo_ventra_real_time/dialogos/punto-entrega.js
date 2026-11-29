import { tiendaDoc } from "../../../rutas/rutas.js";
import { importarCss } from "../nucleo/css.js";
import { APP } from "../nucleo/estado.js";
import { escapeHtml, showToast } from "../nucleo/utilidades.js";
import { updateDoc } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

const cssPuntoEntrega = importarCss(import.meta.url, "./punto-entrega.css");

/* ══════════════ PUNTO DE ENTREGA ══════════════ */
export function puntoEntregaDetalleHTML(p) {
  const pe = p.punto_entrega;
  if (p.cliente?.tipo_entrega !== "Recojo en punto" || !pe) return "";
  const url = `https://www.google.com/maps?q=${pe.lat},${pe.lng}&z=17&output=embed`;
  return `
    <div class="dm-meta-item full">
      <div class="dm-meta-label">📍 Recojo en punto destinado</div>
      <div class="dm-meta-value">${escapeHtml(pe.nombre || "")}${pe.referencia ? " · " + escapeHtml(pe.referencia) : ""}</div>
      <div class="mapa-delivery-mini" data-maps-url="${escapeHtml(url)}">
        <iframe src="${url}" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe>
        <div class="mapa-delivery-click-layer">🔍 Toca para ver el mapa completo</div>
      </div>
    </div>`;
}
let peStyle;

export function peCargarLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  return new Promise((res, rej) => {
    if (!document.getElementById("peLeafletCss")) {
      const l = document.createElement("link");
      l.id = "peLeafletCss";
      l.rel = "stylesheet";
      l.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
      document.head.appendChild(l);
    }
    const s = document.createElement("script");
    s.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
    s.onload = () => res(window.L);
    s.onerror = rej;
    document.head.appendChild(s);
  });
}
let peOv;

let peMap = null,
  peMarker = null,
  pePos = null;

function pePintarCoords() {
  document.getElementById("peCoords").textContent = pePos
    ? `📍 ${pePos.lat.toFixed(5)}, ${pePos.lng.toFixed(5)}`
    : "Toca el mapa o arrastra el pin para marcar el punto.";
}
function peColocarPin(lat, lng, centrar = true) {
  pePos = { lat, lng };
  if (!peMarker) {
    peMarker = L.marker([lat, lng], { draggable: true }).addTo(peMap);
    peMarker.on("dragend", () => {
      const p = peMarker.getLatLng();
      pePos = { lat: p.lat, lng: p.lng };
      pePintarCoords();
    });
  } else peMarker.setLatLng([lat, lng]);
  if (centrar) peMap.setView([lat, lng], Math.max(peMap.getZoom(), 17));
  pePintarCoords();
}

async function peAbrir() {
  const saved = APP.bizDataGlobal?.punto_entrega || {};
  document.getElementById("peNombre").value = saved.nombre || "";
  document.getElementById("peReferencia").value = saved.referencia || "";
  document.getElementById("peBuscar").value = "";
  pePos = null;
  document.getElementById("cfgPanel")?.classList.remove("show");
  peOv.classList.add("show");
  try {
    await peCargarLeaflet();
  } catch {
    return showToast("❌ No se pudo cargar el mapa", true);
  }
  const tieneSaved =
    saved.lat != null &&
    saved.lng != null &&
    Number.isFinite(Number(saved.lat));
  const centro = tieneSaved
    ? [Number(saved.lat), Number(saved.lng)]
    : APP.bizLat != null
      ? [APP.bizLat, APP.bizLng]
      : [-12.0464, -77.0428];
  if (!peMap) {
    peMap = L.map("peMap").setView(centro, 16);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "© OpenStreetMap",
    }).addTo(peMap);
    peMap.on("click", (e) => peColocarPin(e.latlng.lat, e.latlng.lng, false));
  } else peMap.setView(centro, 16);
  if (peMarker) {
    peMarker.remove();
    peMarker = null;
  }
  if (tieneSaved) peColocarPin(centro[0], centro[1]);
  else pePintarCoords();
  setTimeout(() => peMap.invalidateSize(), 250);
}

function peSync() {
  const pe = APP.bizDataGlobal?.punto_entrega;
  const t = document.getElementById("peToggle");
  if (t) t.checked = pe?.activo === true;
  const ed = document.getElementById("peEdit");
  if (ed) ed.style.display = pe && pe.lat != null ? "block" : "none";
}

export function iniciarPuntoEntrega() {
  peStyle = document.createElement("style");
  peStyle.textContent = cssPuntoEntrega();
  document.head.appendChild(peStyle);

  peOv = document.createElement("div");
  peOv.className = "dlv-ov";
  peOv.innerHTML = `
  <div class="dlv-box">
    <div class="dlv-head"><span>📍 Dirección de entrega</span><button type="button" data-x>✕</button></div>
    <p class="dlv-cfg-sub">Marca en el mapa el lugar donde entregas los pedidos (recojo en punto destinado).</p>
    <input type="text" id="peNombre" class="pe-field" maxlength="60" placeholder="Nombre (ej: Plaza de Armas)" style="margin-bottom:8px;">
    <input type="text" id="peReferencia" class="pe-field" maxlength="100" placeholder="Referencia (opcional)" style="margin-bottom:10px;">
    <div class="pe-search">
      <input type="text" id="peBuscar" placeholder="Buscar dirección o lugar…">
      <button type="button" class="oc-btn ghost" id="peBuscarBtn">🔍</button>
      <button type="button" class="oc-btn ghost" id="peGpsBtn" title="Mi ubicación">🎯</button>
    </div>
    <div id="peMap"></div>
    <div class="pe-coords" id="peCoords">Toca el mapa o arrastra el pin para marcar el punto.</div>
    <button type="button" class="np-confirmar-btn" id="peGuardar">Guardar punto de entrega</button>
  </div>`;
  document.body.appendChild(peOv);
  peOv.addEventListener("click", (e) => {
    if (e.target === peOv || e.target.hasAttribute("data-x"))
      peOv.classList.remove("show");
  });

  document.getElementById("peBuscarBtn").addEventListener("click", async () => {
    const q = document.getElementById("peBuscar").value.trim();
    if (!q || !peMap) return;
    try {
      const r = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=pe&q=${encodeURIComponent(q)}`,
      );
      const j = await r.json();
      if (!j.length) return showToast("No se encontró ese lugar", true);
      peColocarPin(Number(j[0].lat), Number(j[0].lon));
    } catch {
      showToast("❌ No se pudo buscar", true);
    }
  });
  document.getElementById("peBuscar").addEventListener("keydown", (e) => {
    if (e.key === "Enter") document.getElementById("peBuscarBtn").click();
  });
  document.getElementById("peGpsBtn").addEventListener("click", () => {
    if (!navigator.geolocation || !peMap)
      return showToast("Sin geolocalización", true);
    navigator.geolocation.getCurrentPosition(
      (pos) => peColocarPin(pos.coords.latitude, pos.coords.longitude),
      () => showToast("No se pudo obtener tu ubicación", true),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  });

  document.getElementById("peGuardar").addEventListener("click", async () => {
    const nombre = document.getElementById("peNombre").value.trim();
    const referencia = document.getElementById("peReferencia").value.trim();
    if (!nombre) return showToast("Falta el nombre del punto", true);
    if (!pePos) return showToast("Marca el pin en el mapa", true);
    const data = {
      activo: true,
      nombre,
      referencia,
      lat: pePos.lat,
      lng: pePos.lng,
    };
    try {
      await updateDoc(tiendaDoc(APP.localidad, "tiendas", APP.tiendaId), {
        punto_entrega: data,
      });
      APP.bizDataGlobal = { ...(APP.bizDataGlobal || {}), punto_entrega: data };
      peOv.classList.remove("show");
      peSync();
      showToast("📍 Punto de entrega guardado");
    } catch (e) {
      console.error(e);
      showToast("❌ No se pudo guardar", true);
    }
  });

  (function () {
    const panel = document.getElementById("cfgPanel");
    if (!panel) return;
    const row = document.createElement("div");
    row.className = "autorej-wrap";
    row.style.gridColumn = "1 / -1";
    row.innerHTML = `
    <div class="dlv-cfg-row">
      <span class="l">📍 Dirección de entrega (recojo en punto)</span>
      <label class="switch"><input type="checkbox" id="peToggle"><span class="switch-track"></span></label>
    </div>
    <button type="button" class="oc-btn ghost" id="peEdit" style="margin-top:6px;display:none;">✎ Editar punto en el mapa</button>`;
    panel.appendChild(row);

    document.getElementById("peEdit").addEventListener("click", peAbrir);
    document
      .getElementById("peToggle")
      .addEventListener("change", async (e) => {
        const on = e.target.checked;
        const pe = APP.bizDataGlobal?.punto_entrega;
        const tieneCoords =
          pe && pe.lat != null && Number.isFinite(Number(pe.lat));
        if (on && !tieneCoords) {
          e.target.checked = false;
          return peAbrir();
        }
        try {
          await updateDoc(tiendaDoc(APP.localidad, "tiendas", APP.tiendaId), {
            "punto_entrega.activo": on,
          });
          APP.bizDataGlobal = {
            ...(APP.bizDataGlobal || {}),
            punto_entrega: { ...(pe || {}), activo: on },
          };
          showToast(
            on
              ? "📍 Punto de entrega activado"
              : "📍 Punto de entrega desactivado",
          );
        } catch (err) {
          console.error(err);
          e.target.checked = !on;
          showToast("❌ No se pudo guardar", true);
        }
        peSync();
      });
    document.getElementById("cfgBtn")?.addEventListener("click", peSync);
  })();
}
