import { tiendaDoc } from "../../../rutas/rutas.js";
import { recalcularOrigenRuta } from "../delivery/mapa.js";
import { importarCss } from "../nucleo/css.js";
import { pedidosMap } from "../nucleo/datos.js";
import { APP } from "../nucleo/estado.js";
import { showToast } from "../nucleo/utilidades.js";
import { renderDetail } from "./detalle-pedido.js";
import { peCargarLeaflet } from "../dialogos/punto-entrega.js";
import { updateDoc } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

const cssDireccionNegocio = importarCss(
  import.meta.url,
  "./direccion-negocio.css",
);

let rnStyle;
let rnOv;

let rnMap = null,
  rnMarker = null,
  rnPos = null;

function rnPintarCoords() {
  document.getElementById("rnCoords").textContent = rnPos
    ? `📍 ${rnPos.lat.toFixed(6)}, ${rnPos.lng.toFixed(6)}`
    : "Toca el mapa o arrastra el pin.";
}
function rnColocarPin(lat, lng, centrar = true) {
  rnPos = { lat, lng };
  if (!rnMarker) {
    rnMarker = L.marker([lat, lng], { draggable: true }).addTo(rnMap);
    rnMarker.on("dragend", () => {
      const p = rnMarker.getLatLng();
      rnPos = { lat: p.lat, lng: p.lng };
      rnPintarCoords();
    });
  } else rnMarker.setLatLng([lat, lng]);
  if (centrar) rnMap.setView([lat, lng], Math.max(rnMap.getZoom(), 17));
  rnPintarCoords();
}

export async function rnAbrir() {
  const saved = APP.bizDataGlobal?.ubicacion_ruta;
  const tieneSaved =
    saved &&
    Number.isFinite(Number(saved.lat)) &&
    Number.isFinite(Number(saved.lng));
  rnPos = null;
  document.getElementById("rnBuscar").value = "";
  document.getElementById("rnQuitar").style.display = tieneSaved
    ? "block"
    : "none";
  document.getElementById("cfgPanel")?.classList.remove("show");
  rnOv.classList.add("show");
  try {
    await peCargarLeaflet();
  } catch {
    return showToast("❌ No se pudo cargar el mapa", true);
  }
  const centro = tieneSaved
    ? [Number(saved.lat), Number(saved.lng)]
    : APP.bizLat != null
      ? [APP.bizLat, APP.bizLng]
      : [-12.0464, -77.0428];
  if (!rnMap) {
    rnMap = L.map("rnMap").setView(centro, 16);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "© OpenStreetMap",
    }).addTo(rnMap);
    rnMap.on("click", (e) => rnColocarPin(e.latlng.lat, e.latlng.lng, false));
  } else rnMap.setView(centro, 16);
  if (rnMarker) {
    rnMarker.remove();
    rnMarker = null;
  }
  if (tieneSaved) rnColocarPin(centro[0], centro[1]);
  else rnPintarCoords();
  setTimeout(() => rnMap.invalidateSize(), 250);
}

async function rnGuardarEnDB(valor) {
  await updateDoc(tiendaDoc(APP.localidad, "tiendas", APP.tiendaId), {
    ubicacion_ruta: valor,
  });
  APP.bizDataGlobal = { ...(APP.bizDataGlobal || {}), ubicacion_ruta: valor };
  recalcularOrigenRuta();
  rnSync();
  // si hay un pedido abierto, la ruta aparece al instante
  if (APP.activeModalId && pedidosMap.has(APP.activeModalId))
    renderDetail(APP.activeModalId);
}

function rnSync() {
  const el = document.getElementById("rnEstado");
  if (!el) return;
  const ur = APP.bizDataGlobal?.ubicacion_ruta;
  if (ur && Number.isFinite(Number(ur.lat))) {
    el.textContent = `✅ Guardada: ${Number(ur.lat).toFixed(5)}, ${Number(ur.lng).toFixed(5)}`;
    el.style.color = "#4ade80";
  } else if (APP.bizLat != null) {
    el.textContent = "Usando la ubicación del perfil del negocio";
    el.style.color = "";
  } else {
    el.textContent = "⚠️ Sin ubicación: no se puede trazar la ruta";
    el.style.color = "#fbbf24";
  }
}

export function iniciarDireccionNegocio() {
  /* ══════════════ DIRECCIÓN DEL NEGOCIO (solo para la ruta del delivery) ══════════════
   Se guarda en tienda.ubicacion_ruta, NO toca tienda.ubicacion */
  rnStyle = document.createElement("style");
  rnStyle.textContent = cssDireccionNegocio();
  document.head.appendChild(rnStyle);

  rnOv = document.createElement("div");
  rnOv.className = "dlv-ov";
  rnOv.innerHTML = `
  <div class="dlv-box">
    <div class="dlv-head"><span>🏠 Dirección del negocio</span><button type="button" data-x>✕</button></div>
    <p class="dlv-cfg-sub">Es el punto de partida de la ruta hacia el cliente en los pedidos delivery. Si estás en el negocio, toca 🎯. Desde PC el GPS puede fallar por metros: ajusta el pin arrastrándolo.</p>
    <div class="pe-search">
      <input type="text" id="rnBuscar" placeholder="Buscar dirección o lugar…">
      <button type="button" class="oc-btn ghost" id="rnBuscarBtn">🔍</button>
      <button type="button" class="oc-btn ghost" id="rnGpsBtn" title="Usar mi ubicación actual">🎯</button>
    </div>
    <div id="rnMap"></div>
    <div class="pe-coords" id="rnCoords">Toca el mapa o arrastra el pin.</div>
    <button type="button" class="np-confirmar-btn" id="rnGuardar">Guardar dirección del negocio</button>
    <button type="button" class="oc-btn ghost danger" id="rnQuitar" style="width:100%;margin-top:8px;display:none;">Quitar ubicación guardada</button>
  </div>`;
  document.body.appendChild(rnOv);
  rnOv.addEventListener("click", (e) => {
    if (e.target === rnOv || e.target.hasAttribute("data-x"))
      rnOv.classList.remove("show");
  });

  document.getElementById("rnBuscarBtn").addEventListener("click", async () => {
    const q = document.getElementById("rnBuscar").value.trim();
    if (!q || !rnMap) return;
    try {
      const r = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=pe&q=${encodeURIComponent(q)}`,
      );
      const j = await r.json();
      if (!j.length) return showToast("No se encontró ese lugar", true);
      rnColocarPin(Number(j[0].lat), Number(j[0].lon));
    } catch {
      showToast("❌ No se pudo buscar", true);
    }
  });
  document.getElementById("rnBuscar").addEventListener("keydown", (e) => {
    if (e.key === "Enter") document.getElementById("rnBuscarBtn").click();
  });
  document.getElementById("rnGpsBtn").addEventListener("click", () => {
    if (!navigator.geolocation || !rnMap)
      return showToast("Sin geolocalización", true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        rnColocarPin(pos.coords.latitude, pos.coords.longitude);
        showToast(
          `🎯 Ubicación obtenida (±${Math.round(pos.coords.accuracy)} m)`,
        );
      },
      () =>
        showToast("No se pudo obtener tu ubicación (revisa el permiso)", true),
      { enableHighAccuracy: true, timeout: 12000 },
    );
  });

  document.getElementById("rnGuardar").addEventListener("click", async () => {
    if (!rnPos) return showToast("Marca el pin en el mapa o usa 🎯", true);
    try {
      await rnGuardarEnDB({
        lat: rnPos.lat,
        lng: rnPos.lng,
        actualizado: Date.now(),
      });
      rnOv.classList.remove("show");
      showToast("🏠 Dirección del negocio guardada");
    } catch (e) {
      console.error(e);
      showToast("❌ No se pudo guardar", true);
    }
  });
  document.getElementById("rnQuitar").addEventListener("click", async () => {
    try {
      await rnGuardarEnDB(null);
      rnOv.classList.remove("show");
      showToast("Ubicación para ruta eliminada");
    } catch (e) {
      console.error(e);
      showToast("❌ No se pudo quitar", true);
    }
  });

  (function () {
    const panel = document.getElementById("cfgPanel");
    if (!panel) return;
    const row = document.createElement("div");
    row.className = "autorej-wrap";
    row.style.gridColumn = "1 / -1";
    row.innerHTML = `
    <div class="dlv-cfg-row"><span class="l">🏠 Dirección del negocio (origen de la ruta)</span></div>
    <div id="rnEstado" class="dlv-cfg-sub" style="margin:6px 0;"></div>
    <button type="button" class="oc-btn ghost" id="rnEdit" style="width:100%;">📍 Configurar ubicación</button>`;
    panel.appendChild(row);
    document.getElementById("rnEdit").addEventListener("click", rnAbrir);
    document.getElementById("cfgBtn")?.addEventListener("click", rnSync);
    rnSync();
  })();
}
