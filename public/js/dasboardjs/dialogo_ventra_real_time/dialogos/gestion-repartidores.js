import { dlvMensaje } from "../delivery/mensaje-repartidor.js";
import {
  dlvAvatar,
  dlvComprimirFoto,
  dlvGuardar,
  dlvLeer,
  dlvNumero,
} from "../delivery/repartidores.js";
import { renderMesaGrid } from "../mesas/grid.js";
import { APP } from "../nucleo/estado.js";
import { escapeHtml, showToast } from "../nucleo/utilidades.js";

let dlvManage;
let dlvPick;

/* ── Gestión ── */
let dlvEditId = null;
let dlvFotoTmp = null;

export function dlvPintarContador() {
  const el = document.getElementById("deliverysVal");
  if (el) el.textContent = `${dlvLeer().length}/${APP.DLV_MAX}`;
}
function dlvResetForm() {
  dlvEditId = null;
  dlvFotoTmp = null;
  document.getElementById("dlvNombre").value = "";
  document.getElementById("dlvNumero").value = "";
  document.getElementById("dlvFoto").value = "";
  document.getElementById("dlvFotoPrev").innerHTML = "<span>📷</span>";
  document.getElementById("dlvGuardarBtn").textContent = "Agregar delivery";
  document.getElementById("dlvCancelarEdit").style.display = "none";
}
export function dlvPintarLista() {
  const lista = dlvLeer();
  const cont = document.getElementById("dlvList");
  cont.innerHTML = lista.length
    ? lista
        .map(
          (c) => `
      <div class="dlv-item">
        <div class="dlv-av">${dlvAvatar(c)}</div>
        <div class="dlv-info"><b>${escapeHtml(c.nombre)}</b><small>+${escapeHtml(c.numero)}</small></div>
        <button type="button" class="dlv-mini" data-edit="${c.id}" title="Editar">✎</button>
        <button type="button" class="dlv-mini danger" data-del="${c.id}" title="Eliminar">🗑</button>
      </div>`,
        )
        .join("")
    : `<div class="dlv-empty">Aún no agregaste deliverys.</div>`;
  const lleno = lista.length >= APP.DLV_MAX && !dlvEditId;
  document.getElementById("dlvForm").style.display = lleno ? "none" : "flex";
  dlvPintarContador();
}
function dlvAbrirGestion() {
  dlvTab("contactos");
  dlvResetForm();
  dlvPintarLista();
  if (APP.originFilter === "mesa") renderMesaGrid();
  dlvManage.classList.add("show");
}
/* ── Configuración del mensaje para el delivery ── */
const DLV_CAMPOS = [
  { k: "codigo", ico: "🧾", label: "Código del pedido", def: true },
  { k: "cliente", ico: "👤", label: "Nombre del cliente", def: true },
  { k: "celular", ico: "📱", label: "Celular del cliente", def: true },
  { k: "direccion", ico: "📍", label: "Dirección / referencia", def: true },
  {
    k: "pin",
    ico: "📌",
    label: "Ubicación del cliente (pin en Maps)",
    def: false,
  },
  { k: "ruta", ico: "🗺️", label: "Link de ruta en Google Maps", def: true },
  { k: "productos", ico: "🛍️", label: "Lista de productos", def: false },
  { k: "total", ico: "💰", label: "Total del pedido", def: false },
  { k: "costoDelivery", ico: "🛵", label: "Costo de delivery", def: false },
  { k: "pago", ico: "💳", label: "Método de pago / vuelto", def: false },
  { k: "nota", ico: "📝", label: "Nota del cliente", def: false },
];
const dlvCfgKey = () => `geinz_dlv_cfg_${APP.tiendaId}`;

export function dlvCfgLeer() {
  let guardado = {};
  try {
    guardado = JSON.parse(localStorage.getItem(dlvCfgKey()) || "{}");
  } catch {}
  const cfg = { intro: guardado.intro || "" };
  DLV_CAMPOS.forEach((c) => {
    cfg[c.k] = typeof guardado[c.k] === "boolean" ? guardado[c.k] : c.def;
  });
  return cfg;
}
function dlvCfgGuardar(cfg) {
  try {
    localStorage.setItem(dlvCfgKey(), JSON.stringify(cfg));
  } catch {}
}

const DLV_EJEMPLO = {
  cliente: {
    nombre: "María Pérez",
    whatsapp: "987654321",
    direccion: "Av. Grau 123, frente al parque",
    tipo_entrega: "Delivery",
    ubicacion: { lat: -11.1067, lng: -77.6053 },
  },
  productos: [
    {
      nombre: "Pollo a la brasa",
      cantidad: 1,
      subtotal: 45,
      opciones: { Presa: "Pecho" },
    },
    { nombre: "Chicha morada", cantidad: 2, subtotal: 12 },
  ],
  total: 57,
  pago: { metodo: "Efectivo", vuelto: "100" },
  nota: "Sin ají por favor",
};

function dlvPintarPreview() {
  const el = document.getElementById("dlvPrev");
  if (!el) return;
  el.textContent =
    dlvMensaje("ABC123XYZ", DLV_EJEMPLO, dlvCfgLeer(), true) ||
    "Activa al menos un dato para armar el mensaje.";
}

function dlvPintarConfig() {
  const cfg = dlvCfgLeer();
  document.getElementById("dlvCfgIntro").value = cfg.intro;
  document.getElementById("dlvCfgList").innerHTML = DLV_CAMPOS.map(
    (c) => `
    <div class="dlv-cfg-row">
      <span class="l"><span>${c.ico}</span>${c.label}</span>
      <label class="switch">
        <input type="checkbox" data-cfg="${c.k}" ${cfg[c.k] ? "checked" : ""}>
        <span class="switch-track"></span>
      </label>
    </div>`,
  ).join("");
  dlvPintarPreview();
}

/* ── Tabs del diálogo ── */
function dlvTab(t) {
  dlvManage
    .querySelectorAll("[data-tab]")
    .forEach((b) => b.classList.toggle("active", b.dataset.tab === t));
  document.getElementById("dlvTabContactos").style.display =
    t === "contactos" ? "block" : "none";
  document.getElementById("dlvTabMensaje").style.display =
    t === "mensaje" ? "block" : "none";
  if (t === "mensaje") dlvPintarConfig();
}

/* ── Selector dentro del pedido ── */
export function dlvAbrirSelector(id, p) {
  const lista = dlvLeer();
  const cont = document.getElementById("dlvPickList");
  if (!lista.length) {
    cont.innerHTML = `<div class="dlv-empty">Aún no tienes deliverys.</div>
      <button type="button" class="np-confirmar-btn" id="dlvIrGestion">Agregar mi primer delivery</button>`;
    cont.querySelector("#dlvIrGestion").onclick = () => {
      dlvPick.classList.remove("show");
      dlvAbrirGestion();
    };
  } else {
    cont.innerHTML = lista
      .map(
        (c) => `
      <div class="dlv-item pick" data-pick="${c.id}">
        <div class="dlv-av">${dlvAvatar(c)}</div>
        <div class="dlv-info"><b>${escapeHtml(c.nombre)}</b><small>+${escapeHtml(c.numero)}</small></div>
        <span style="color:#25d366;font-weight:800;">Enviar →</span>
      </div>`,
      )
      .join("");
    cont.querySelectorAll("[data-pick]").forEach((row) => {
      row.onclick = () => {
        const c = lista.find((x) => x.id === row.dataset.pick);
        if (!c) return;
        window.open(
          `https://wa.me/${c.numero}?text=${encodeURIComponent(dlvMensaje(id, p))}`,
          "_blank",
          "noopener",
        );
        dlvPick.classList.remove("show");
      };
    });
  }
  dlvPick.classList.add("show");
}

export function iniciarGestionRepartidores() {
  /* ── Diálogos (se inyectan una sola vez) ── */
  dlvManage = document.createElement("div");
  dlvManage.className = "dlv-ov dlv-nuevo";
  dlvManage.innerHTML = `
  <div class="dlv-box">
    <div class="dlv-head"><span>🏍️ Mis deliverys</span><button type="button" data-x>✕</button></div>

    <div class="dlv-tabs">
      <button type="button" class="dlv-tab active" data-tab="contactos">👥 Contactos</button>
      <button type="button" class="dlv-tab" data-tab="mensaje">💬 Mensaje</button>
    </div>

    <div id="dlvTabContactos">
      <div id="dlvList"></div>
      <div class="dlv-form" id="dlvForm">
        <input type="text" id="dlvNombre" placeholder="Nombre" maxlength="40" autocomplete="off">
        <input type="tel" id="dlvNumero" placeholder="WhatsApp (ej: 987654321)" inputmode="numeric" autocomplete="off">
        <div class="dlv-foto-row">
          <div class="dlv-av" id="dlvFotoPrev"><span>📷</span></div>
          <label for="dlvFoto">Foto (opcional)</label>
          <input type="file" id="dlvFoto" accept="image/*" style="display:none">
        </div>
        <button type="button" class="np-confirmar-btn" id="dlvGuardarBtn">Agregar delivery</button>
        <button type="button" class="oc-btn ghost" id="dlvCancelarEdit" style="display:none;width:100%;">Cancelar edición</button>
      </div>
    </div>

    <div id="dlvTabMensaje" style="display:none;">
      <div class="dlv-cfg-sub">Elige qué datos se envían al delivery por WhatsApp. El mensaje se arma solo según lo que actives.</div>
      <input type="text" id="dlvCfgIntro" class="dlv-cfg-intro" maxlength="80" placeholder="Saludo inicial (opcional). Ej: Hola, nuevo pedido:">
      <div id="dlvCfgList"></div>
      <div class="dlv-prev-title">Vista previa</div>
      <div class="dlv-prev" id="dlvPrev"></div>
    </div>
  </div>`;
  document.body.appendChild(dlvManage);

  dlvPick = document.createElement("div");
  dlvPick.className = "dlv-ov dlv-nuevo";
  dlvPick.innerHTML = `
  <div class="dlv-box">
    <div class="dlv-head"><span>🏍️ Enviar a…</span><button type="button" data-x>✕</button></div>
    <div id="dlvPickList"></div>
  </div>`;
  document.body.appendChild(dlvPick);

  [dlvManage, dlvPick].forEach((ov) => {
    ov.addEventListener("click", (e) => {
      if (e.target === ov || e.target.hasAttribute("data-x"))
        ov.classList.remove("show");
    });
  });

  document
    .getElementById("deliverysBtn")
    ?.addEventListener("click", dlvAbrirGestion);

  document.getElementById("dlvList").addEventListener("click", (e) => {
    const lista = dlvLeer();
    const del = e.target.closest("[data-del]");
    const edit = e.target.closest("[data-edit]");
    if (del) {
      dlvGuardar(lista.filter((c) => c.id !== del.dataset.del));
      if (dlvEditId === del.dataset.del) dlvResetForm();
      dlvPintarLista();
    } else if (edit) {
      const c = lista.find((x) => x.id === edit.dataset.edit);
      if (!c) return;
      dlvEditId = c.id;
      dlvFotoTmp = null;
      document.getElementById("dlvNombre").value = c.nombre;
      document.getElementById("dlvNumero").value = c.numero;
      document.getElementById("dlvFotoPrev").innerHTML = dlvAvatar(c);
      document.getElementById("dlvGuardarBtn").textContent = "Guardar cambios";
      document.getElementById("dlvCancelarEdit").style.display = "block";
      document.getElementById("dlvForm").style.display = "flex";
    }
  });

  document.getElementById("dlvFoto").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      dlvFotoTmp = await dlvComprimirFoto(file);
      document.getElementById("dlvFotoPrev").innerHTML =
        `<img src="${dlvFotoTmp}" alt="">`;
    } catch {
      showToast("⚠️ No se pudo leer la imagen", true);
    }
  });

  document.getElementById("dlvCancelarEdit").addEventListener("click", () => {
    dlvResetForm();
    dlvPintarLista();
  });

  document.getElementById("dlvGuardarBtn").addEventListener("click", () => {
    const nombre = document.getElementById("dlvNombre").value.trim();
    const numero = dlvNumero(document.getElementById("dlvNumero").value);
    if (!nombre) return showToast("Falta el nombre", true);
    if (!numero) return showToast("WhatsApp no válido", true);

    const lista = dlvLeer();
    if (dlvEditId) {
      const c = lista.find((x) => x.id === dlvEditId);
      if (!c) return;
      c.nombre = nombre;
      c.numero = numero;
      if (dlvFotoTmp) c.foto = dlvFotoTmp;
    } else {
      if (lista.length >= APP.DLV_MAX)
        return showToast(`Máximo ${APP.DLV_MAX} deliverys`, true);
      lista.push({
        id: "d" + Date.now().toString(36),
        nombre,
        numero,
        foto: dlvFotoTmp || null,
      });
    }
    if (!dlvGuardar(lista)) return;
    showToast("✅ Delivery guardado");
    dlvResetForm();
    dlvPintarLista();
  });
  dlvPintarContador();

  document.getElementById("dlvCfgList").addEventListener("change", (e) => {
    const k = e.target.dataset.cfg;
    if (!k) return;
    const cfg = dlvCfgLeer();
    cfg[k] = e.target.checked;
    dlvCfgGuardar(cfg);
    dlvPintarPreview();
  });
  document.getElementById("dlvCfgIntro").addEventListener("input", (e) => {
    const cfg = dlvCfgLeer();
    cfg.intro = e.target.value.trim();
    dlvCfgGuardar(cfg);
    dlvPintarPreview();
  });
  dlvManage
    .querySelectorAll("[data-tab]")
    .forEach((b) => b.addEventListener("click", () => dlvTab(b.dataset.tab)));
}
