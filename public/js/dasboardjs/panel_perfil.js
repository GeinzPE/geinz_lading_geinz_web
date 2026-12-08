import { app, db, storage } from "../db/db.js";
import {
  tiendaDoc,
  tiendaSubDoc,
  tiendaSubCol,
  tiendaServiciosDoc,
} from "../rutas/rutas.js";
import {
  doc,
  onSnapshot,
  updateDoc,
  getDoc,
  getDocs,
  collection,
  deleteField,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import {
  ref as storageRef,
  uploadBytes,
  getDownloadURL,
  deleteObject,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-storage.js";

// ─────────────────────────────────────────────
//  GEOFENCING
// ─────────────────────────────────────────────
// ─────────────────────────────────────────────
//  ENVÍO DEL DOC DE SERVICIOS AL IFRAME DE PUBLICIDAD
// ─────────────────────────────────────────────
let serviciosActuales = null;

function enviarServiciosAPublicidad() {
  if (!serviciosActuales) return;
  ["iframePublicidad", "iframePedidos", "iframeLegal"].forEach((id) => {
    document
      .getElementById(id)
      ?.contentWindow?.postMessage(
        { type: "SERVICIOS_UPDATE", servicios: serviciosActuales },
        window.location.origin,
      );
  });
}

document.addEventListener("DOMContentLoaded", () => {
  ["iframePublicidad", "iframePedidos", "iframeLegal"].forEach((id) =>
    document
      .getElementById(id)
      ?.addEventListener("load", enviarServiciosAPublicidad),
  );
});
window.setServiciosParaPublicidad = (servicios) => {
  if (!servicios) return;
  serviciosActuales = servicios;
  enviarServiciosAPublicidad();
};

document.addEventListener("DOMContentLoaded", () => {
  document
    .getElementById("iframePublicidad")
    ?.addEventListener("load", enviarServiciosAPublicidad);
});
const GeofencingManager = {
  _zonaSur: [
    [-77.7586301, -10.7478916],
    [-77.764555, -10.7503904],
    [-77.7700057, -10.7526507],
    [-77.77688094997941, -10.74238012141042],
    [-77.7717891, -10.737864],
    [-77.7564977, -10.7367506],
    [-77.7542475, -10.7412584],
    [-77.7602514, -10.74427],
    [-77.7586301, -10.7478916],
  ],
  _sonaPlayera: [
    [-77.7679053252519, -10.757941967817928],
    [-77.7628337, -10.7559458],
    [-77.7613565, -10.7567195],
    [-77.75655838530102, -10.766302143389424],
    [-77.7620085, -10.7703684],
    [-77.7679053252519, -10.757941967817928],
  ],
  _sonaCentricaPanamericana: [
    [-77.76019035538333, -10.744316585480519],
    [-77.7532785, -10.7406811],
    [-77.7493425, -10.7537332],
    [-77.7558306, -10.7540662],
    [-77.76019035538333, -10.744316585480519],
  ],
  _panamericanaNorte: [
    [-77.7532395, -10.7407583],
    [-77.74811386801767, -10.738775530699925],
    [-77.7430896, -10.7504602],
    [-77.7463849, -10.7523272],
    [-77.7493232, -10.7537259],
    [-77.7532395, -10.7407583],
  ],
  _zonaCentro: [
    [-77.76538442901771, -10.750732084787856],
    [-77.7586254, -10.7478992],
    [-77.7558059, -10.7540882],
    [-77.7594191, -10.755945],
    [-77.761217, -10.7568464],
    [-77.76314511416147, -10.755942593844523],
    [-77.76538442901771, -10.750732084787856],
  ],
  _entrePlayaSurCentro: [
    [-77.76999855079166, -10.752634205967098],
    [-77.7653824, -10.7507547],
    [-77.7631347, -10.7559814],
    [-77.7650495, -10.756788],
    [-77.7680039, -10.7580106],
    [-77.76999855079166, -10.752634205967098],
  ],
  _zonaNorte: [
    [-77.7613271, -10.7568066],
    [-77.759436, -10.755962],
    [-77.7558203, -10.7541111],
    [-77.75085405255727, -10.753849853980455],
    [-77.74711030635795, -10.762560781158172],
    [-77.75658461692613, -10.76649065099977],
    [-77.7613271, -10.7568066],
  ],

  esPuntoEnPoligono(latitud, longitud, poligono) {
    let dentro = false;
    let j = poligono.length - 1;
    for (let i = 0; i < poligono.length; i++) {
      const xi = poligono[i][0];
      const yi = poligono[i][1];
      const xj = poligono[j][0];
      const yj = poligono[j][1];
      const intersecta =
        yi > latitud !== yj > latitud &&
        longitud < ((xj - xi) * (latitud - yi)) / (yj - yi) + xi;
      if (intersecta) dentro = !dentro;
      j = i;
    }
    return dentro;
  },

  obtenerNombreZona(latitud, longitud) {
    if (this.esPuntoEnPoligono(latitud, longitud, this._zonaSur))
      return "Barranca - Entrada y salida zona sur";
    if (this.esPuntoEnPoligono(latitud, longitud, this._sonaPlayera))
      return "Barranca - Zona playera";
    if (
      this.esPuntoEnPoligono(latitud, longitud, this._sonaCentricaPanamericana)
    )
      return "Barranca - Zona céntrica";
    if (this.esPuntoEnPoligono(latitud, longitud, this._panamericanaNorte))
      return "Barranca - Salida y entrada, Panamericana Norte";
    if (this.esPuntoEnPoligono(latitud, longitud, this._zonaCentro))
      return "Barranca - Zona céntrica";
    if (this.esPuntoEnPoligono(latitud, longitud, this._entrePlayaSurCentro))
      return "Barranca - Entre zona playera, salida sur y zona céntrica";
    if (this.esPuntoEnPoligono(latitud, longitud, this._zonaNorte))
      return "Barranca - Salida y entrada zona norte";
    return "";
  },
};

// ─────────────────────────────────────────────
//  PARÁMETROS DE URL / SESSION
// ─────────────────────────────────────────────

const _urlParams = new URLSearchParams(window.location.search);
let tiendaId = _urlParams.get("id") || sessionStorage.getItem("tiendaId");
let localidad =
  _urlParams.get("localidad") || sessionStorage.getItem("localidad");
let departamentoTienda =
  _urlParams.get("departamento") ||
  sessionStorage.getItem("departamento") ||
  "";
let provinciaTienda =
  _urlParams.get("provincia") || sessionStorage.getItem("provincia") || "";

if (!tiendaId || !localidad) {
  console.warn("⚠️ Parámetros inválidos, redirigiendo al login...");
  window.location.href = "../login/index";
}

// ─────────────────────────────────────────────
//  ESTADO GLOBAL
// ─────────────────────────────────────────────
window.APP_STATE = { tienda: null };

// ═════════════════════════════════════════════
//  PANEL PERFIL
// ═════════════════════════════════════════════
window.PanelPerfil = {
  // ── Estado interno ──────────────────────────
  activeSection: "inicio",
  currentData: {},
  _prevData: {},
  _firstLoad: true,
  _fieldBtnsReady: false,
  _avatarPendingDataURL: null,
  _originalValues: {},
  _originalSubcats: [],
  _pendingLat: null,
  _pendingLng: null,
  _pendingZona: null,
  _ignorarSnapshot: 0,
  saveTimer: null,
  publicidadLoaded: false,
  _qrLoaded: false,
  _notifAudio: null,
  selectedCat: "",
  selectedSubcats: [],
  categoriasDB: {},
  map: null,
  mapMarker: null,
  mapMarkerActual: null,
  _PAGO_CONFIG: {
    yape: { digits: 9 },
    plin: { digits: 9 },
    agora: { digits: 9 },
    visa_mastercard: { digits: 20 },
  },
  _pagoQrPending: {},
  // ── IDs / refs Firebase ─────────────────────
  // ── IDs / refs Firebase ─────────────────────
  TIENDA_ID: tiendaId,
  LOCALIDAD_TIENDA: localidad,
  DEPARTAMENTO_TIENDA: departamentoTienda,
  PROVINCIA_TIENDA: provinciaTienda,
  TIENDA_REF: null,
  _firebaseApp: null,

  // ── Módulos Firebase cacheados ──────────────
  db: null,
  _doc: null,
  _onSnapshot: null,
  _updateDoc: null,
  _getDoc: null,
  _getDocs: null,
  _collection: null,
  _deleteField: null,
  _storage: null,
  _storageRef: null,
  _uploadBytes: null,
  _getDownloadURL: null,
  _deleteObject: null,

  // ═══════════════════════════════════════════
  //  INIT
  // ═══════════════════════════════════════════
  init() {
    this._bindEvents();
    this._injectFieldSaveBtnStyles();
    this._initDraggableBtn();
    this._initFirebase();
    this._bindBuscadorDireccion();
    // si algún punto de notificación se prende/apaga, actualiza el grupo y el ☰
    const _obsDots = new MutationObserver(() => this._actualizarPuntosGrupos());
    document
      .querySelectorAll(".notif-dot")
      .forEach((d) =>
        _obsDots.observe(d, { attributes: true, attributeFilter: ["class"] }),
      );
    // "Calienta" el audio con el primer click del usuario (los navegadores
    // bloquean el autoplay hasta que hay interacción)
    document.addEventListener(
      "click",
      () => {
        const a = this._ensureNotifAudio();
        a.play()
          .then(() => {
            a.pause();
            a.currentTime = 0;
          })
          .catch(() => {});
        const b = this._ensureResenaAudio(); // 👈 nuevo
        b.play()
          .then(() => {
            b.pause();
            b.currentTime = 0;
          })
          .catch(() => {});
      },
      { once: true },
    );
  },
  // ═══════════════════════════════════════════
  //  COLORES DE LA MARCA
  // ═══════════════════════════════════════════

  _rgbToHex({ r, g, b }) {
    return "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
  },
  _hexToRgb(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || "");
    if (!m) return null;
    const n = parseInt(m[1], 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  },

  // Extrae hasta 8 colores distintos. Si el logo es monocromo, incluye grises.
  _extraerPaleta(src, max = 8) {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        try {
          const S = 100;
          const c = document.createElement("canvas");
          c.width = c.height = S;
          const ctx = c.getContext("2d");
          ctx.drawImage(img, 0, 0, S, S);
          const d = ctx.getImageData(0, 0, S, S).data;

          const build = (estricto) => {
            const bk = {};
            for (let i = 0; i < d.length; i += 4) {
              const r = d[i],
                g = d[i + 1],
                b = d[i + 2],
                a = d[i + 3];
              if (a < 128) continue;
              const mx = Math.max(r, g, b),
                mn = Math.min(r, g, b);
              const l = (mx + mn) / 510;
              if (l < 0.06 || l > 0.95) continue;
              const s =
                mx === mn ? 0 : (mx - mn) / (255 - Math.abs(mx + mn - 255));
              if (estricto && s < 0.25) continue;
              const k = `${r >> 4},${g >> 4},${b >> 4}`;
              const o = bk[k] || (bk[k] = { n: 0, r: 0, g: 0, b: 0 });
              o.n++;
              o.r += r;
              o.g += g;
              o.b += b;
            }
            return Object.values(bk)
              .sort((x, y) => y.n - x.n)
              .map((o) => ({
                r: Math.round(o.r / o.n),
                g: Math.round(o.g / o.n),
                b: Math.round(o.b / o.n),
              }));
          };

          let lista = build(true);
          if (lista.length < 3) lista = lista.concat(build(false));
          const out = [];
          for (const col of lista) {
            if (
              out.every(
                (o) => Math.hypot(o.r - col.r, o.g - col.g, o.b - col.b) > 50,
              )
            )
              out.push(col);
            if (out.length >= max) break;
          }
          resolve(out);
        } catch (e) {
          console.warn("No se pudo leer el logo (CORS):", e.message);
          resolve([]);
        }
      };
      img.onerror = () => resolve([]);
      img.src = src;
    });
  },

  _colorSel: null,
  _color2: null,
  _degActivo: false,
  _angulo: 135,
  _colorGuardadoSig: "",
  _colorPaleta: [],

  _colorSig() {
    const h1 = this._colorSel ? this._rgbToHex(this._colorSel) : "";
    const h2 =
      this._degActivo && this._color2 ? this._rgbToHex(this._color2) : "";
    return `${h1}|${h2}|${h2 ? this._angulo : ""}`;
  },

  async _initColorPanel(data) {
    const cm = data.color_marca || {};
    const deg = cm.degradado || {};
    const sw = document.getElementById("colorDinamicoSwitch");
    if (sw) sw.checked = cm.activo === true;

    this._colorPaleta = Array.isArray(cm.paleta) ? cm.paleta : [];
    this._colorSel = cm.r != null ? { r: cm.r, g: cm.g, b: cm.b } : null;
    this._color2 = deg.r != null ? { r: deg.r, g: deg.g, b: deg.b } : null;
    this._degActivo = deg.activo === true && !!this._color2;
    this._angulo = Number(deg.angulo) || 135;

    // Firma de lo GUARDADO (si no hay nada guardado queda vacía)
    this._colorGuardadoSig = this._colorSig();

    // Sin color guardado → arranca con el primer color de la paleta
    if (!this._colorSel && this._colorPaleta.length) {
      this._colorSel = { ...this._colorPaleta[0] };
    }

    const dsw = document.getElementById("degradadoSwitch");
    if (dsw) dsw.checked = this._degActivo;
    const ang = document.getElementById("degradadoAngulo");
    if (ang) ang.value = String(this._angulo);

    this._renderColorPanel();

    const logo = data.img_tienda?.logo_tienda;
    if (!this._colorPaleta.length && logo) {
      this._colorPaleta = await this._extraerPaleta(logo);
      if (!this._colorSel && this._colorPaleta.length) {
        this._colorSel = { ...this._colorPaleta[0] };
      }
      this._renderColorPanel();
    }
  },

  _pintarPaleta(wrapId, selHex, onPick) {
    const wrap = document.getElementById(wrapId);
    if (!wrap) return;
    wrap.innerHTML = "";
    if (!this._colorPaleta.length) {
      wrap.innerHTML =
        '<span style="font-size:12.5px;color:#888">No se pudieron leer colores del logo. Elige uno manualmente.</span>';
      return;
    }
    this._colorPaleta.forEach((c) => {
      const hex = this._rgbToHex(c);
      const b = document.createElement("button");
      b.type = "button";
      b.title = hex;
      b.style.cssText = `width:44px;height:44px;border-radius:50%;cursor:pointer;background:${hex};
        border:3px solid ${hex === selHex ? "#fff" : "rgba(255,255,255,.15)"};
        box-shadow:${hex === selHex ? "0 0 0 2px #7c4dff" : "none"};`;
      b.onclick = () => onPick(c);
      wrap.appendChild(b);
    });
  },

  _renderColorPanel() {
    const prev = document.getElementById("colorPreview");
    const man = document.getElementById("colorManual");
    const man2 = document.getElementById("colorManual2");
    const disp = document.getElementById("colorDisplay");
    const box = document.getElementById("degradadoBox");
    const degPrev = document.getElementById("degradadoPreview");

    const h1 = this._colorSel ? this._rgbToHex(this._colorSel) : "";
    const h2 = this._color2 ? this._rgbToHex(this._color2) : "";

    this._pintarPaleta("colorPaleta", h1, (c) => this._seleccionarColor(c));
    this._pintarPaleta("colorPaleta2", h2, (c) => this._seleccionarColor2(c));

    if (prev) {
      prev.style.background = h1 || "transparent";
      prev.textContent = h1 ? h1.toUpperCase() : "Sin color elegido";
    }
    if (man && h1) man.value = h1;
    if (man2 && h2) man2.value = h2;
    if (box) box.style.display = this._degActivo ? "" : "none";
    if (degPrev) {
      degPrev.style.background =
        h1 && h2
          ? `linear-gradient(${this._angulo}deg, ${h1}, ${h2})`
          : "transparent";
    }
    if (disp) {
      disp.textContent = h1
        ? this._degActivo && h2
          ? `Degradado: ${h1.toUpperCase()} → ${h2.toUpperCase()}`
          : `Color: ${h1.toUpperCase()}`
        : "Color de tu perfil público";
    }

    const btn = document.getElementById("fieldSaveBtn-color");
    if (btn && !btn.classList.contains("saving")) {
      const cambio =
        !!h1 &&
        (this._colorSig() !== this._colorGuardadoSig ||
          !this._colorGuardadoSig.startsWith("#"));
      btn.style.display = "flex";
      btn.disabled = !cambio;
      btn.style.opacity = cambio ? "1" : ".55";
      btn.innerHTML = !h1
        ? "Elige un color"
        : cambio
          ? "✓ Guardar y aplicar en mi perfil"
          : "✓ Color aplicado en tu perfil";
    }
  },

  _seleccionarColor(c) {
    this._colorSel = { r: c.r, g: c.g, b: c.b };
    this._renderColorPanel();
  },
  _seleccionarColor2(c) {
    this._color2 = { r: c.r, g: c.g, b: c.b };
    this._renderColorPanel();
  },
  elegirColorManual(hex) {
    const c = this._hexToRgb(hex);
    if (c) this._seleccionarColor(c);
  },
  elegirColor2Manual(hex) {
    const c = this._hexToRgb(hex);
    if (c) this._seleccionarColor2(c);
  },
  toggleDegradado(on) {
    this._degActivo = on;
    // primera vez: sugiere un segundo color a partir de la paleta
    if (on && !this._color2) {
      const base = this._colorSel;
      const otro = this._colorPaleta.find(
        (c) =>
          !base || Math.hypot(c.r - base.r, c.g - base.g, c.b - base.b) > 60,
      ) || { r: 124, g: 77, b: 255 };
      this._color2 = { r: otro.r, g: otro.g, b: otro.b };
    }
    this._renderColorPanel();
  },
  setAnguloDegradado(v) {
    this._angulo = Number(v) || 135;
    this._renderColorPanel();
  },

  async toggleColorMarca(enabled) {
    try {
      await this._updateDoc(this.TIENDA_REF, { "color_marca.activo": enabled });
      this.showToast(
        enabled
          ? "Colores personalizados activados"
          : "Color automático activado",
      );
      if (enabled && !this._colorGuardadoSig) {
        this.showToast("Elige un color y pulsa Guardar");
      }
    } catch (e) {
      console.error(e);
      this.showToast("Error al actualizar");
    }
  },
  async saveColorMarca() {
    if (!this._colorSel) return;
    const btn = document.getElementById("fieldSaveBtn-color");
    if (btn) {
      btn.classList.add("saving");
      btn.innerHTML = "Guardando...";
    }
    try {
      const sw = document.getElementById("colorDinamicoSwitch");
      if (sw) sw.checked = true;
      const hex = this._rgbToHex(this._colorSel);
      const conDeg = this._degActivo && !!this._color2;
      const degradado = conDeg
        ? {
            activo: true,
            r: this._color2.r,
            g: this._color2.g,
            b: this._color2.b,
            hex: this._rgbToHex(this._color2),
            angulo: this._angulo,
          }
        : { activo: false };

      await this._updateDoc(this.TIENDA_REF, {
        color_marca: {
          activo: true,
          r: this._colorSel.r,
          g: this._colorSel.g,
          b: this._colorSel.b,
          hex,
          paleta: this._colorPaleta,
          degradado,
        },
      });
      this._colorGuardadoSig = this._colorSig();
      this._hideFieldBtn(btn);
      if (btn) btn.innerHTML = "✓ Guardar color";
      this.showToast("✓ Color guardado y activado");
    } catch (e) {
      console.error(e);
      if (btn) btn.classList.remove("saving");
      this._renderColorPanel();
      this.showToast("❌ Error al guardar color");
    }
  },
  // ═══════════════════════════════════════════
  //  DÍAS ESPECIALES
  // ═══════════════════════════════════════════
  _DE_DIAS: [
    { k: "lunes", l: "Lunes" },
    { k: "martes", l: "Martes" },
    { k: "miercoles", l: "Miércoles" },
    { k: "jueves", l: "Jueves" },
    { k: "viernes", l: "Viernes" },
    { k: "sabado", l: "Sábado" },
    { k: "domingo", l: "Domingo" },
  ],
  _deDias: {},
  _deSaved: {},

  _deEsc(s) {
    return String(s ?? "").replace(
      /[&<>"']/g,
      (m) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[m],
    );
  },
  _deSig(d) {
    return JSON.stringify([d.titulo, d.texto, d.colores, d.angulo]);
  },
  _deSig(d) {
    return JSON.stringify([d.titulo, d.texto, d.color1, d.color2, d.angulo]);
  },

  _initDiasEspeciales(data) {
    const cfg = data.dias_especiales || {};
    const sw = document.getElementById("diasEspecialesSwitch");
    if (sw) sw.checked = cfg.activo === true;
    const list = document.getElementById("diasEspecialesList");
    if (list) list.style.display = cfg.activo === true ? "" : "none";

    this._deDias = {};
    this._deSaved = {};
    this._DE_DIAS.forEach(({ k }) => {
      const d = cfg.dias?.[k] || {};
      const imgs = Array.isArray(d.imagenes) ? d.imagenes.slice(0, 3) : [];
      while (imgs.length < 3) imgs.push(null);
      this._deDias[k] = {
        activo: d.activo === true,
        titulo: d.titulo || "",
        texto: d.texto || "",
        colores:
          Array.isArray(d.colores) && d.colores.length >= 2
            ? d.colores.slice(0, 5)
            : [d.color1 || "#f97316", d.color2 || "#e11d48"],
        angulo: Number(d.angulo) || 135,
        imagenes: imgs,
      };
      this._deSaved[k] = this._deSig(this._deDias[k]);
    });
    this._renderDiasEspeciales();
  },

  _renderDiasEspeciales() {
    const wrap = document.getElementById("diasEspecialesList");
    if (!wrap) return;
    wrap.innerHTML = "";
    this._DE_DIAS.forEach(({ k, l }) => {
      const d = this._deDias[k];
      const e = this._deEsc;
      const card = document.createElement("div");
      card.className = "de-card";
      card.innerHTML = `
        <div class="contact-item">
          <div class="contact-text">
            <div class="contact-name">${l}</div>
            <div id="deSub-${k}" style="font-size:12px;color:#888;margin-top:2px">${d.activo && d.titulo ? e.call(this, d.titulo) : "Sin día especial"}</div>
          </div>
          <label class="switch">
            <input type="checkbox" ${d.activo ? "checked" : ""} onchange="PanelPerfil.deToggleDia('${k}', this.checked)">
            <span class="slider"></span>
          </label>
        </div>
        <div class="de-body" id="deBody-${k}" style="display:${d.activo ? "block" : "none"}">
          <div class="form-field">
            <label class="form-label">Nombre del día especial</label>
            <input class="form-input" id="deTitulo-${k}" type="text" maxlength="40"
              placeholder="Ej: Sábado de comida mexicana" value="${e.call(this, d.titulo)}"
              oninput="PanelPerfil.deInput('${k}','titulo',this.value)">
          </div>
          <div class="form-field">
            <label class="form-label">Descripción corta (opcional)</label>
            <textarea class="form-input" id="deTexto-${k}" rows="2" maxlength="120"
              placeholder="Ej: Tacos al pastor 2x1 todo el día"
              oninput="PanelPerfil.deInput('${k}','texto',this.value)">${e.call(this, d.texto)}</textarea>
          </div>
                  <div class="form-label" style="margin:0 0 6px">Colores del degradado (de 2 a 5)</div>
          <div class="de-colors" id="deColors-${k}"></div>
          <div class="de-row">
            <select class="form-input" style="max-width:190px" onchange="PanelPerfil.deInput('${k}','angulo',this.value)">
              <option value="135" ${d.angulo === 135 ? "selected" : ""}>Diagonal ↘</option>
              <option value="45" ${d.angulo === 45 ? "selected" : ""}>Diagonal ↗</option>
              <option value="90" ${d.angulo === 90 ? "selected" : ""}>Horizontal →</option>
              <option value="180" ${d.angulo === 180 ? "selected" : ""}>Vertical ↓</option>
            </select>
          </div>
          <div class="de-prev" id="dePrev-${k}"></div>
          <p class="de-hint">Hasta 3 imágenes o íconos flotantes (mejor PNG/WebP sin fondo). Se guardan al subirlas.</p>
          <div class="de-slots" id="deSlots-${k}"></div>
          <button id="deSave-${k}" class="field-save-btn" style="width:100%;justify-content:center;padding:12px"
            onclick="PanelPerfil.deGuardar('${k}')">✓ Guardar ${l}</button>
        </div>`;
      wrap.appendChild(card);
      this._dePrev(k);
      this._deRenderColors(k);
      this._deRenderSlots(k);
    });
  },

  _dePrev(k) {
    const d = this._deDias[k];
    const el = document.getElementById(`dePrev-${k}`);
    if (!el) return;
    el.style.background = `linear-gradient(${d.angulo}deg, ${d.colores.join(",")})`;
    el.textContent = d.titulo || "Así se verá tu banner";
  },
  _deRenderColors(k) {
    const box = document.getElementById(`deColors-${k}`);
    if (!box) return;
    const cols = this._deDias[k].colores;
    box.innerHTML = "";
    cols.forEach((c, i) => {
      const chip = document.createElement("div");
      chip.className = "de-color";
      const inp = document.createElement("input");
      inp.type = "color";
      inp.value = c;
      inp.oninput = () => this.deColorChange(k, i, inp.value);
      chip.appendChild(inp);
      if (cols.length > 2) {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = "✕";
        b.onclick = () => this.deRemoveColor(k, i);
        chip.appendChild(b);
      }
      box.appendChild(chip);
    });
    if (cols.length < 5) {
      const add = document.createElement("button");
      add.type = "button";
      add.className = "de-add";
      add.textContent = "+";
      add.onclick = () => this.deAddColor(k);
      box.appendChild(add);
    }
  },

  deColorChange(k, i, val) {
    this._deDias[k].colores[i] = val;
    this._dePrev(k);
    this._deCheck(k);
  },

  deAddColor(k) {
    const cols = this._deDias[k].colores;
    if (cols.length >= 5) return;
    cols.push(cols[cols.length - 1]);
    this._deRenderColors(k);
    this._dePrev(k);
    this._deCheck(k);
  },

  deRemoveColor(k, i) {
    const cols = this._deDias[k].colores;
    if (cols.length <= 2) return;
    cols.splice(i, 1);
    this._deRenderColors(k);
    this._dePrev(k);
    this._deCheck(k);
  },

  _deRenderSlots(k) {
    const grid = document.getElementById(`deSlots-${k}`);
    if (!grid) return;
    grid.innerHTML = "";
    this._deDias[k].imagenes.forEach((url, i) => {
      const div = document.createElement("div");
      if (url) {
        div.className = "photo-item";
        div.style.cssText = "position:relative;background:#111;";
        div.innerHTML = `<img src="${url}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:contain;border-radius:16px;">
          <button style="position:absolute;top:6px;right:6px;z-index:5;background:rgba(0,0,0,.6);border:none;border-radius:8px;padding:4px 8px;cursor:pointer;font-size:13px;">🗑️</button>`;
        div.querySelector("button").onclick = (ev) => {
          ev.stopPropagation();
          this.deBorrarImg(k, i);
        };
        div.onclick = () => this.deSubirImg(k, i);
      } else {
        div.className = "photo-item photo-item-add";
        div.innerHTML = "<span>📷</span><span>Agregar</span>";
        div.onclick = () => this.deSubirImg(k, i);
      }
      grid.appendChild(div);
    });
  },

  _deCheck(k) {
    const btn = document.getElementById(`deSave-${k}`);
    if (!btn) return;
    const cambio = this._deSig(this._deDias[k]) !== this._deSaved[k];
    cambio ? this._showFieldBtn(btn) : this._hideFieldBtn(btn);
  },

  deInput(k, campo, val) {
    this._deDias[k][campo] = campo === "angulo" ? Number(val) || 135 : val;
    this._dePrev(k);
    this._deCheck(k);
  },

  async toggleDiasEspeciales(on) {
    try {
      await this._updateDoc(this.TIENDA_REF, { "dias_especiales.activo": on });
      const list = document.getElementById("diasEspecialesList");
      if (list) list.style.display = on ? "" : "none";
      this.showToast(
        on ? "Días especiales activados" : "Días especiales desactivados",
      );
    } catch (e) {
      console.error(e);
      this.showToast("Error al actualizar");
    }
  },

  async deToggleDia(k, on) {
    try {
      await this._updateDoc(this.TIENDA_REF, {
        [`dias_especiales.dias.${k}.activo`]: on,
      });
      this._deDias[k].activo = on;
      const body = document.getElementById(`deBody-${k}`);
      if (body) body.style.display = on ? "block" : "none";
      const sub = document.getElementById(`deSub-${k}`);
      if (sub)
        sub.textContent =
          on && this._deDias[k].titulo
            ? this._deDias[k].titulo
            : "Sin día especial";
      if (on && !this._deDias[k].titulo.trim())
        this.showToast("Escribe el nombre y pulsa Guardar");
    } catch (e) {
      console.error(e);
      this.showToast("Error al actualizar");
    }
  },

  async deGuardar(k) {
    const d = this._deDias[k];
    if (!d.titulo.trim()) {
      this.showToast("Escribe el nombre del día especial");
      return;
    }
    const btn = document.getElementById(`deSave-${k}`);
    const orig = btn ? btn.innerHTML : "";
    if (btn) {
      btn.classList.add("saving");
      btn.innerHTML = "Guardando...";
    }
    try {
      const p = `dias_especiales.dias.${k}`;
      await this._updateDoc(this.TIENDA_REF, {
        [`${p}.titulo`]: d.titulo.trim(),
        [`${p}.texto`]: d.texto.trim(),
        [`${p}.colores`]: d.colores,
        [`${p}.color1`]: d.colores[0],
        [`${p}.color2`]: d.colores[d.colores.length - 1],
        [`${p}.angulo`]: d.angulo,
      });
      this._deSaved[k] = this._deSig(d);
      const sub = document.getElementById(`deSub-${k}`);
      if (sub) sub.textContent = d.titulo.trim();
      if (btn) {
        this._hideFieldBtn(btn);
        btn.innerHTML = orig;
      }
      this.showToast("✓ Día especial guardado");
    } catch (e) {
      console.error(e);
      if (btn) {
        btn.classList.remove("saving");
        btn.innerHTML = orig;
      }
      this.showToast("❌ Error al guardar");
    }
  },

  deSubirImg(k, slot) {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/png,image/jpeg,image/webp";
    input.onchange = (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async (ev) => {
        this._showUploadLoading(
          "Subiendo imagen...",
          "Comprimiendo y guardando",
        );
        try {
          const blob = this._dataURLtoBlob(
            await this._comprimirImagen(ev.target.result, 600, 0.9),
          );
          const ref = this._storageRef(
            this._storage,
            `tiendas/${this.TIENDA_ID}/dias_especiales/${k}/slot_${slot}.webp`,
          );
          await this._uploadBytes(ref, blob, { contentType: "image/webp" });
          const url = await this._getDownloadURL(ref);
          this._deDias[k].imagenes[slot] = url;
          await this._updateDoc(this.TIENDA_REF, {
            [`dias_especiales.dias.${k}.imagenes`]: this._deDias[k].imagenes,
          });
          this._deRenderSlots(k);
          this.showToast("✓ Imagen guardada");
        } catch (err) {
          console.error(err);
          this.showToast("❌ Error al subir imagen");
        } finally {
          this._hideUploadLoading();
        }
      };
      reader.readAsDataURL(file);
    };
    input.click();
  },

  async deBorrarImg(k, slot) {
    if (!confirm("¿Eliminar esta imagen?")) return;
    try {
      try {
        await this._deleteObject(
          this._storageRef(
            this._storage,
            `tiendas/${this.TIENDA_ID}/dias_especiales/${k}/slot_${slot}.webp`,
          ),
        );
      } catch {}
      this._deDias[k].imagenes[slot] = null;
      await this._updateDoc(this.TIENDA_REF, {
        [`dias_especiales.dias.${k}.imagenes`]: this._deDias[k].imagenes,
      });
      this._deRenderSlots(k);
      this.showToast("✓ Imagen eliminada");
    } catch (e) {
      console.error(e);
      this.showToast("❌ Error al eliminar");
    }
  },
  _bindBuscadorDireccion() {
    const input = document.getElementById("fieldBuscarDireccion");
    const box = document.getElementById("sugerenciasDireccion");
    if (!input || !box) return;
    let timer,
      token = 0;

    input.addEventListener("input", () => {
      clearTimeout(timer);
      const q = input.value.trim();
      if (q.length < 3) {
        box.style.display = "none";
        box.innerHTML = "";
        return;
      }

      timer = setTimeout(async () => {
        if (typeof mapboxgl === "undefined" || !mapboxgl.accessToken) return;
        const my = ++token;
        const lat = this.currentData?.ubicacion?.latitud ?? -10.7594699;
        const lng = this.currentData?.ubicacion?.longitud ?? -77.7608478;
        try {
          const res = await fetch(
            `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(q)}.json` +
              `?access_token=${mapboxgl.accessToken}&autocomplete=true&country=pe&language=es&limit=5&proximity=${lng},${lat}`,
          );
          const data = await res.json();
          if (my !== token) return;
          box.innerHTML = "";
          (data.features || []).forEach((f) => {
            const item = document.createElement("div");
            item.className = "addr-suggest-item";
            item.textContent = f.place_name;
            item.onclick = () => {
              const [flng, flat] = f.center;
              input.value = f.place_name;
              box.style.display = "none";
              this._onMapPointChanged(flat, flng, false, f.place_name);
            };
            box.appendChild(item);
          });
          box.style.display = box.children.length ? "block" : "none";
        } catch (e) {
          console.error(e);
        }
      }, 350);
    });

    document.addEventListener("click", (e) => {
      if (!e.target.closest("#fieldBuscarDireccion, #sugerenciasDireccion"))
        box.style.display = "none";
    });
  },
  _ensureResenaAudio() {
    if (!this._resenaAudio) {
      this._resenaAudio = new Audio("../../sounds/nueva_review_cliente.mp3"); // 👈 ajusta el nombre real
      this._resenaAudio.volume = 0.6;
    }
    return this._resenaAudio;
  },

  playResenaSound() {
    try {
      const audio = this._ensureResenaAudio();
      audio.currentTime = 0;
      audio.play().catch(() => {});
    } catch (e) {
      console.warn("No se pudo reproducir sonido:", e);
    }
  },

  showResenaBadge() {
    document.getElementById("dot-resena")?.classList.add("show");
    document.getElementById("dot-resena-mobile")?.classList.add("show");
  },

  hideResenaBadge() {
    document.getElementById("dot-resena")?.classList.remove("show");
    document.getElementById("dot-resena-mobile")?.classList.remove("show");
  },
  aplicarVisibilidadUbicacion(esFisica) {
    const seccion = document.getElementById("expUbicacionSection");
    if (seccion) seccion.style.display = esFisica ? "" : "none";
  },
  _ensureNotifAudio() {
    if (!this._notifAudio) {
      this._notifAudio = new Audio("../../sounds/nuevo_seguidor_negocio.mp3");
      this._notifAudio.volume = 0.6;
    }
    return this._notifAudio;
  },

  playNotifSound() {
    try {
      const audio = this._ensureNotifAudio();
      audio.currentTime = 0;
      audio.play().catch(() => {});
    } catch (e) {
      console.warn("No se pudo reproducir sonido:", e);
    }
  },

  showPedidosBadge() {
    document.getElementById("dot-pedidos")?.classList.add("show");
    document.getElementById("dot-pedidos-mobile")?.classList.add("show");
  },

  hidePedidosBadge() {
    document.getElementById("dot-pedidos")?.classList.remove("show");
    document.getElementById("dot-pedidos-mobile")?.classList.remove("show");
  },
    _insumosMs: [],
  _insumosNuevos: 0,

  actualizarBadgeInsumos(creados) {
    if (Array.isArray(creados)) this._insumosMs = creados;
    const key = `insumosVisto_${this.TIENDA_ID}`;
    let visto = 0;
    try { visto = Number(localStorage.getItem(key)) || 0; } catch (e) {}

    // Si estás dentro de "Aviso insumo", todo lo que llegue ya se considera visto
    if (this.activeSection === "avisoinsumo") {
      visto = Math.max(visto, ...this._insumosMs, 0);
      try { localStorage.setItem(key, String(visto)); } catch (e) {}
    }

    const n = this._insumosMs.filter((t) => t > visto).length;
    this._insumosNuevos = n;
    ["dot-insumos", "dot-insumos-mobile"].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.textContent = n > 99 ? "99+" : String(n);
      el.classList.toggle("show", n > 0);
    });
    this._actualizarPuntosGrupos();
    this._enviarInsumosAInicio();
  },

  _enviarInsumosAInicio() {
    try {
      document
        .getElementById("iframeInicio")
        ?.contentWindow?.postMessage(
          { tipo: "INSUMOS_NUEVOS", cantidad: this._insumosNuevos || 0 },
          window.location.origin,
        );
    } catch (e) {}
  },
  setLegalBadge(n) {
    ["dot-legal", "dot-legal-mobile"].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.textContent = n > 99 ? "99+" : String(n);
      el.classList.toggle("show", n > 0);
    });
    this._actualizarPuntosGrupos();
  },
  setLegalBadge(n) {
    this._legalPend = n;
    ["dot-legal", "dot-legal-mobile"].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.textContent = n > 99 ? "99+" : String(n);
      el.classList.toggle("show", n > 0);
    });
    this._actualizarPuntosGrupos();
    this._enviarLegalAInicio();
  },

  _enviarLegalAInicio() {
    try {
      document
        .getElementById("iframeInicio")
        ?.contentWindow?.postMessage(
          { tipo: "RECLAMOS_PENDIENTES", cantidad: this._legalPend || 0 },
          window.location.origin,
        );
    } catch (e) {}
  },
  _actualizarPuntosGrupos() {
    const hayVisible = (cont) =>
      [...cont.querySelectorAll(".notif-dot.show")].some(
        (d) => d.closest("button")?.style.display !== "none",
      );
    document
      .querySelectorAll(".sidebar-group, .mobile-menu-group")
      .forEach((g) => {
        const h = g.querySelector(
          ":scope > .sidebar-group-header, :scope > .mobile-menu-group-header",
        );
        h?.classList.toggle("tiene-notif", hayVisible(g));
      });
    const menu = document.getElementById("mobileMenu");
    document
      .getElementById("mobileMenuBtn")
      ?.classList.toggle("tiene-notif", !!menu && hayVisible(menu));
  },
  showFidelizacionBadge() {
    document.getElementById("dot-fidelizacion")?.classList.add("show");
    document.getElementById("dot-fidelizacion-mobile")?.classList.add("show");
  },

  aplicarVisibilidadUbicacion(modeloNegocio) {
    const seccion = document.getElementById("expUbicacionSection");
    if (!seccion) return;
    seccion.style.display = modeloNegocio === true ? "" : "none";
  },
  hideFidelizacionBadge() {
    document.getElementById("dot-fidelizacion")?.classList.remove("show");
    document
      .getElementById("dot-fidelizacion-mobile")
      ?.classList.remove("show");
  },

  async _initFirebase() {
    try {
      const [appModule, fsModule, stModule] = await Promise.all([
        import("https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js"),
        import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js"),
        import("https://www.gstatic.com/firebasejs/10.12.0/firebase-storage.js"),
      ]);

      const firebaseConfig = {
        apiKey: "AIzaSyBFV4SF7hMFifKz45GaBiu2xwTq7T_gxBQ",
        authDomain: "geinzworkapp.firebaseapp.com",
        projectId: "geinzworkapp",
        storageBucket: "geinzworkapp.appspot.com",
        messagingSenderId: "921389328767",
        appId: "1:921389328767:web:dc6fffc43a51444f5b524a",
      };

      this._firebaseApp =
        appModule.getApps().find((a) => a.name === "[DEFAULT]") ||
        appModule.initializeApp(firebaseConfig);

      this.db = fsModule.getFirestore(this._firebaseApp);
      this._doc = fsModule.doc;
      this._onSnapshot = fsModule.onSnapshot;
      this._updateDoc = fsModule.updateDoc;
      this._getDoc = fsModule.getDoc;
      this._getDocs = fsModule.getDocs;
      this._collection = fsModule.collection;
      this._deleteField = fsModule.deleteField;

      this._storage = stModule.getStorage(this._firebaseApp);
      this._storageRef = stModule.ref;
      this._uploadBytes = stModule.uploadBytes;
      this._getDownloadURL = stModule.getDownloadURL;
      this._deleteObject = stModule.deleteObject;

      this.TIENDA_REF = tiendaSubDoc(
        this.LOCALIDAD_TIENDA,
        "tiendas",
        this.TIENDA_ID,
      );

      this._initRealtime();
    } catch (err) {
      console.error("Error cargando Firebase:", err);
      this.showToast("Error al conectar con Firebase");
    }
  },

  aplicarBloqueoPorVencimiento(diasRestantes) {
    const vencido = diasRestantes <= 0;
    document.body.classList.toggle("plan-vencido", vencido);

    // Aseguramos que la tarjeta de Cuenta quede abierta automáticamente
    if (vencido) {
      const header = document.querySelector("#card-account .exp-header");
      const body = document.querySelector("#card-account .exp-body");
      const card = document.getElementById("card-account");
      card?.classList.add("open");
      header?.classList.add("open");
      // fuerza el max-height si tu .exp-body usa max-height fijo
      if (body) body.style.maxHeight = "1000px";
    }
  },
  _geohashFromLatLng(lat, lng) {
    const PRECISION = 12;
    const BASE32 = "0123456789bcdefghjkmnpqrstuvwxyz";
    let bits = 0,
      ch = 0,
      geohash = "",
      even = true;
    let latMin = -90.0,
      latMax = 90.0,
      lngMin = -180.0,
      lngMax = 180.0;

    while (geohash.length < PRECISION) {
      if (even) {
        const mid = (lngMin + lngMax) / 2;
        if (lng >= mid) {
          ch = (ch << 1) | 1;
          lngMin = mid;
        } else {
          ch = (ch << 1) | 0;
          lngMax = mid;
        }
      } else {
        const mid = (latMin + latMax) / 2;
        if (lat >= mid) {
          ch = (ch << 1) | 1;
          latMin = mid;
        } else {
          ch = (ch << 1) | 0;
          latMax = mid;
        }
      }
      bits++;
      even = !even;
      if (bits === 5) {
        geohash += BASE32.charAt(ch);
        bits = 0;
        ch = 0;
      }
    }
    return geohash;
  },

  _initRealtime() {
    this._onSnapshot(
      tiendaServiciosDoc(this.LOCALIDAD_TIENDA, this.TIENDA_ID),
      (snap) => {
        const d = snap.exists() ? snap.data() : {};
        const esFisica =
          String(d.panel_admin?.tipo_tienda ?? d.tipo_tienda ?? "")
            .toLowerCase()
            .trim() === "fisica";
        this.aplicarVisibilidadUbicacion(esFisica);
      },
    );
    document.querySelector(".app")?.classList.add("loading-data");

    this._onSnapshot(
      this.TIENDA_REF,
      (snap) => {
        if (!snap.exists()) {
          this.showToast("⚠️ Documento no encontrado");
          return;
        }

        const next = snap.data();

        if (!this._firstLoad) {
          const diff = this._diffData(this._prevData, next);
          if (Object.keys(diff).length === 0) return;
          this._prevData = { ...next };
          this.currentData = next;
          this._patchUI(diff);
          this._updateAPPState();
          enviarPatchAFrames(diff);
          return;
        }

        this._prevData = { ...next };
        this.currentData = next;
        this._firstLoad = false;
        this._updateAPPState();

        this.populateUI(next);
        this.loadCategorias();

        document.querySelector(".app")?.classList.remove("loading-data");
      

        enviarDatosAFrames();
      },
      (err) => {
        console.error("❌ Error Firestore:", err);
        this.showToast("Error al conectar con Firestore");
        document.querySelector(".app")?.classList.remove("loading-data");
      },
    );
  },

  _diffData(prev, next, prefix = "") {
    const changed = {};
    const allKeys = new Set([
      ...Object.keys(prev || {}),
      ...Object.keys(next || {}),
    ]);

    for (const k of allKeys) {
      const key = prefix ? `${prefix}.${k}` : k;
      const pVal = prev?.[k];
      const nVal = next?.[k];

      if (
        pVal !== null &&
        nVal !== null &&
        typeof pVal === "object" &&
        typeof nVal === "object" &&
        !Array.isArray(pVal) &&
        !Array.isArray(nVal)
      ) {
        Object.assign(changed, this._diffData(pVal, nVal, key));
      } else if (JSON.stringify(pVal) !== JSON.stringify(nVal)) {
        changed[key] = nVal;
      }
    }
    return changed;
  },

  _patchUI(diff) {
    for (const key of Object.keys(diff)) {
      const val = diff[key];

      if (key === "nombre_tienda") {
        this.setField("businessName", val || "");
        this._updateNameSilent(val || "");
        this._originalValues["businessName"] = val || "";
      } else if (key === "descripcion") {
        this.setField("businessDesc", val || "");
        this._updateDescSilent(val || "");
        this._originalValues["businessDesc"] = val || "";
      } else if (key === "img_tienda.logo_tienda") {
        this.loadAvatar(val || "");
      } else if (key === "aforo_max") {
        this.setField("fieldAforo", val);
        this._originalValues["fieldAforo"] = String(val ?? "");
      } else if (key === "ubicacion.dirección") {
        this.setField("fieldDireccion", val || "");
        this._originalValues["fieldDireccion"] = val || "";
      } else if (key === "ubicacion.referencia") {
        this.setField("fieldReferencia", val || "");
        this._originalValues["fieldReferencia"] = val || "";
      } else if (key === "metodo_contacto.llamada.numero") {
        this.setField("fieldTelefono", val || "");
        this._originalValues["fieldTelefono"] = val || "";
      } else if (key === "metodo_contacto.whatsapp.numero") {
        this.setField("fieldWhatsapp", val || "");
        this._originalValues["fieldWhatsapp"] = val || "";
      } else if (key === "metodo_contacto.instagram.nombre") {
        const formatted = val ? (val.startsWith("@") ? val : "@" + val) : "";
        this.setField("fieldInstagram", formatted);
        this._originalValues["fieldInstagram"] = formatted;
      } else if (key === "metodo_contacto.facebook.url") {
        this.setField("fieldFacebook", val || "");
        this._originalValues["fieldFacebook"] = val || "";
      } else if (key === "metodo_contacto.tiktok.url") {
        this.setField("fieldTiktok", val || "");
        this._originalValues["fieldTiktok"] = val || "";
      } else if (key === "metodo_contacto.sitio_web.url") {
        this.setField("fieldWeb", val || "");
        this._originalValues["fieldWeb"] = val || "";
      } else if (key === "categoria_tienda") {
        this.selectedCat = val || "";
        this.renderCategorias();
        this.renderSubcategorias();
        this.updateCatDisplay();
      } else if (key === "subcategoria") {
        this.selectedSubcats = Array.isArray(val)
          ? val.map((s) => s.toLowerCase())
          : [];
        this._originalSubcats = [...this.selectedSubcats];
        this.renderSubcategorias();
        this.updateCatDisplay();
      } else if (key.startsWith("img_tienda.lista_img.")) {
        const tipo = key.split(".")[2];
        if (tipo === "ambientales" || tipo === "servicios_productos") {
          const gridMap = {
            ambientales: "ambienteGrid",
            servicios_productos: "productosGrid",
          };
          this.populatePhotoGrid(gridMap[tipo], val || [], 6, tipo);
        }
      } else if (key === "modelo_negocio") {
        // 👈 NUEVO
        this.aplicarVisibilidadUbicacion(val === true);
      }
    }
  },

  _updateAPPState() {
    window.APP_STATE.tienda = {
      id_tienda: this.TIENDA_ID || "",
      nombre_tienda: this.currentData?.nombre_tienda || "",
      localidad: this.currentData?.localidad || this.LOCALIDAD_TIENDA || "",
      categoria_tienda: this.currentData?.categoria_tienda || "",
      logo_tienda: this.currentData?.img_tienda?.logo_tienda || "",
      saldo_tienda: Number(window._saldoActual || 0),
      metodo_contacto: this.currentData?.metodo_contacto || {},
      metodos_pago: this.currentData?.metodos_pago || {},
      ubicacion: this.currentData?.ubicacion || {},
      modelo_negocio: this.currentData?.modelo_negocio,
    };
  },

  // ═══════════════════════════════════════════
  //  UI — CARGA INICIAL COMPLETA
  // ═══════════════════════════════════════════
  populateUI(data) {
    this.setField("businessName", data.nombre_tienda || "");
    this._updateNameSilent(data.nombre_tienda || "");

    this.setField("businessDesc", data.descripcion || "");
    this._updateDescSilent(data.descripcion || "");

    this.loadAvatar(data.img_tienda?.logo_tienda || data.logo_tienda || "");
    this.aplicarVisibilidadUbicacion(data.modelo_negocio === true);
    if (data.categoria_tienda) this.selectedCat = data.categoria_tienda;

    if (Array.isArray(data.subcategoria) && data.subcategoria.length) {
      this.selectedSubcats = data.subcategoria.map((s) => s.toLowerCase());
    }

    this.updateCatDisplay();
    this._initColorPanel(data);
    this._initDiasEspeciales(data);
    if (data.ubicacion) {
      this.setField("fieldDireccion", data.ubicacion["dirección"] || "");
      this.setField("fieldReferencia", data.ubicacion.referencia || "");
    }

    const mc = data.metodo_contacto || {};
    this.setField("fieldTelefono", mc.llamada?.numero || "");
    this.setField("fieldWhatsapp", mc.whatsapp?.numero || "");
    this.setField(
      "fieldInstagram",
      mc.instagram?.nombre
        ? mc.instagram.nombre.startsWith("@")
          ? mc.instagram.nombre
          : "@" + mc.instagram.nombre
        : "",
    );
    this.setField("fieldFacebook", mc.facebook?.url || "");
    this.setField("fieldTiktok", mc.tiktok?.url || "");
    this.setField("fieldWeb", mc.sitio_web?.url || "");
    this.setField("fieldEmail", mc.email || "");

    this._setContactSwitch("llamada", mc.llamada?.estado);
    this._setContactSwitch("whatsapp", mc.whatsapp?.estado);
    this._setContactSwitch("instagram", mc.instagram?.estado);
    this._setContactSwitch("facebook", mc.facebook?.estado);
    this._setContactSwitch("tiktok", mc.tiktok?.estado);
    this._setContactSwitch("sitio_web", mc.sitio_web?.estado);

    const mp = data.metodos_pago || {};
    this._setSwitchAuto("yape", mp.yape?.enable);
    this._setSwitchAuto("plin", mp.plin?.enable);
    this._setSwitchAuto("agora", mp.agora?.enable);
    this._setSwitchAuto("efectivo", mp.efectivo?.enable);
    this._setSwitchAuto("visa_mastercard", mp.visa_mastercard?.enable);

    if (mp.yape) {
      this.setField("fieldYapeTitular", mp.yape.nombre || "");
      this.setField("fieldYapeAlias", mp.yape.numero || "");
    }
    if (mp.plin) {
      this.setField("fieldPlinTitular", mp.plin.nombre || "");
      this.setField("fieldPlinAlias", mp.plin.numero || "");
    }
    ["yape", "plin", "agora", "visa_mastercard"].forEach((m) => {
      const info = mp[m] || {};
      this.setField(`pagoNombre-${m}`, info.nombre || "");
      this.setField(`pagoNumero-${m}`, info.numero || "");
      this._originalValues[`pagoNombre-${m}`] = info.nombre || "";
      this._originalValues[`pagoNumero-${m}`] = info.numero || "";
      this._loadQrPreview(m, info.qr || "");
      this._togglePagoDetails(m, info.enable === true);
    });
    const imgs = data.img_tienda?.lista_img;
    this.populatePhotoGrid(
      "ambienteGrid",
      imgs?.ambientales || [],
      6,
      "ambientales",
    );
    this.populatePhotoGrid(
      "productosGrid",
      imgs?.servicios_productos || [],
      6,
      "servicios_productos",
    );
    if (data.aforo_max !== undefined)
      this.setField("fieldAforo", data.aforo_max);

    this._originalValues = {
      ...this._originalValues,
      businessName: data.nombre_tienda || "",
      businessDesc: data.descripcion || "",
      fieldAforo: data.aforo_max !== undefined ? String(data.aforo_max) : "",
      fieldDireccion: data.ubicacion?.["dirección"] || "",
      fieldReferencia: data.ubicacion?.referencia || "",
      fieldTelefono: mc.llamada?.numero || "",
      fieldWhatsapp: mc.whatsapp?.numero || "",
      fieldInstagram: mc.instagram?.nombre
        ? mc.instagram.nombre.startsWith("@")
          ? mc.instagram.nombre
          : "@" + mc.instagram.nombre
        : "",
      fieldFacebook: mc.facebook?.url || "",
      fieldTiktok: mc.tiktok?.url || "",
      fieldWeb: mc.sitio_web?.url || "",
      fieldYapeTitular: mp.yape?.nombre || "",
      fieldYapeAlias: mp.yape?.numero || "",
      fieldPlinTitular: mp.plin?.nombre || "",
      fieldPlinAlias: mp.plin?.numero || "",
    };
    this._originalSubcats = [...this.selectedSubcats];

    if (!this._fieldBtnsReady) {
      this._fieldBtnsReady = true;
      setTimeout(() => this._setupFieldSaveBtns(), 100);
    }

    if (!this.map) setTimeout(() => this.initMapbox(), 400);
    setTimeout(() => this._checkVincularBtn(), 10);
  },

  // ═══════════════════════════════════════════
  //  CATEGORÍAS
  // ═══════════════════════════════════════════
  async loadCategorias() {
    try {
      const colRef = this._collection(
        this.db,
        "Tiendas",
        "categorias",
        "categorias",
      );

      const snap = await this._getDocs(colRef);
      if (snap.empty) {
        console.warn("No se encontraron categorías");
        return;
      }

      this.categoriasDB = {};
      snap.forEach((d) => {
        this.categoriasDB[d.id] = d.data();
      });

      this.renderCategorias();
      this.renderSubcategorias();
      this.updateCatDisplay();
    } catch (e) {
      console.error("Error loadCategorias:", e);
    }
  },

  askChangeCategoria(newCat) {
    if (
      !confirm("Cambiar categoría reiniciará las subcategorías.\n\n¿Continuar?")
    )
      return;
    this.selectedCat = newCat;
    this.selectedSubcats = [];
    this.renderCategorias();
    this.renderSubcategorias();
    this.updateCatDisplay();
    this.showSaveFab();
  },

  renderCategorias() {
    const main = document.getElementById("catMain");
    if (!main) return;
    main.innerHTML = "";
    const div = document.createElement("div");
    div.className = "cat-chip cat-locked selected";
    div.textContent = this.selectedCat || "Sin categoría asignada";
    main.appendChild(div);
  },

  renderSubcategorias() {
    const sub = document.getElementById("catSub");
    if (!sub) return;
    sub.innerHTML = "";
    if (!this.selectedCat) return;

    const lista = this.categoriasDB[this.selectedCat]?.subcategorias || [];
    lista.forEach((item) => {
      const div = document.createElement("div");
      div.className = "cat-chip";
      div.textContent = item;
      if (this.selectedSubcats.includes(item.toLowerCase()))
        div.classList.add("selected");
      div.onclick = () => this.toggleSubcat(item, div);
      sub.appendChild(div);
    });
  },

  toggleSubcat(sub, el) {
    const value = sub.toLowerCase();
    const index = this.selectedSubcats.indexOf(value);
    if (index >= 0) {
      this.selectedSubcats.splice(index, 1);
      el.classList.remove("selected");
    } else {
      this.selectedSubcats.push(value);
      el.classList.add("selected");
    }
    this.updateCatDisplay();
    this._checkSubcatsChanged();
  },

  updateCatDisplay() {
    let text = this.selectedCat || "Sin seleccionar";
    if (this.selectedSubcats.length)
      text += ` • ${this.selectedSubcats.length} subcategorías`;
    const d = document.getElementById("catDisplay");
    if (d) d.textContent = text;
  },

  // ═══════════════════════════════════════════
  //  EVENTOS
  // ═══════════════════════════════════════════
  _bindEvents() {
    const profileSection = document.getElementById("sec-perfil");
    const avatarInput = document.getElementById("avatarFileInputHtml");
    if (avatarInput) {
      avatarInput.addEventListener("change", (e) => {
        const file = e.target.files[0];
        if (!file) return;
        avatarInput.value = "";

        const reader = new FileReader();
        reader.onload = async (ev) => {
          if (!confirm("¿Guardar esta imagen como logo de tu negocio?")) return;

          this._showUploadLoading(
            "Subiendo imagen...",
            "Comprimiendo y guardando",
          );
          try {
            const comprimida = await this._comprimirImagen(
              ev.target.result,
              512,
              0.82,
            );
            const blob = this._dataURLtoBlob(comprimida);

            const storageRef = this._storageRef(
              this._storage,
              `tiendas/${this.TIENDA_ID}/logo/logo.webp`,
            );
            await this._uploadBytes(storageRef, blob, {
              contentType: "image/webp",
            });
            const finalURL = await this._getDownloadURL(storageRef);

            await this._updateDoc(this.TIENDA_REF, {
              "img_tienda.logo_tienda": finalURL,
            });
            const lugarRef = this._doc(this.db, "lugares", this.TIENDA_ID);
            await this._updateDoc(lugarRef, { img: finalURL });

            this.loadAvatar(finalURL);
            this._extraerPaleta(comprimida).then((p) => {
              this._colorPaleta = p;
              this._renderColorPanel();
            });
            this.showToast("✓ Logo actualizado");
          } catch (err) {
            console.error("Error subiendo logo:", err);
            this.showToast("❌ Error al subir imagen");
          } finally {
            this._hideUploadLoading();
          }
        };
        reader.readAsDataURL(file);
      });
    }

    document.addEventListener("input", (e) => {
      const id = e.target?.id;
      if (!id) return;
      if (id.startsWith("pagoNombre-") || id.startsWith("pagoNumero-")) return;
      this._checkFieldChanged(id);
    });
    document
      .querySelectorAll('.pay-methods-wrapper input[type="checkbox"]')
      .forEach((cb) => {
        cb.addEventListener("change", function () {
          if (window.PanelPerfil.activeSection !== "perfil") return;
          const method = this.dataset.method;
          if (method) window.PanelPerfil.togglePayMethod(method, this.checked);
        });
      });

    document
      .querySelectorAll('.contact-methods-wrapper input[type="checkbox"]')
      .forEach((cb) => {
        cb.addEventListener("change", function () {
          if (window.PanelPerfil.activeSection !== "perfil") return;
          const contact = this.dataset.contact;
          if (contact)
            window.PanelPerfil.toggleContactMethod(contact, this.checked);
        });
      });

    document.querySelectorAll("textarea.form-input").forEach((el) => {
      this.autoResize(el);
      el.addEventListener("input", () => this.autoResize(el));
      el.addEventListener("focus", () => this.autoResize(el)); // 👈 nuevo
    });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        document
          .querySelectorAll("textarea.form-input")
          .forEach((el) => this.autoResize(el));
      });
    }
  },

  // ═══════════════════════════════════════════
  //  BOTONES DE GUARDADO POR CAMPO
  // ═══════════════════════════════════════════
  _injectFieldSaveBtnStyles() {
    if (document.getElementById("field-save-btn-styles")) return;
    const style = document.createElement("style");
    style.id = "field-save-btn-styles";
    style.textContent = `
      .field-save-btn { display:none; margin-top:8px; padding:8px 18px; border-radius:10px;
        border:none; background:#7c4dff; color:#fff; font-size:13px; font-weight:600;
        cursor:pointer; transition:opacity .2s, transform .15s; animation:fieldBtnIn .18s ease; }
      .field-save-btn.visible { display:inline-flex; align-items:center; gap:6px; }
      .field-save-btn:active { transform:scale(0.96); opacity:.85; }
      .field-save-btn.saving { opacity:.6; pointer-events:none; }
      @keyframes fieldBtnIn { from{opacity:0;transform:translateY(-4px)} to{opacity:1;transform:translateY(0)} }
    `;
    document.head.appendChild(style);
  },

  _createFieldSaveBtn(label, onSave) {
    const btn = document.createElement("button");
    btn.className = "field-save-btn";
    btn.innerHTML = `✓ Guardar ${label}`;
    btn.onclick = async () => {
      btn.classList.add("saving");
      btn.innerHTML = "Guardando...";
      try {
        await onSave();
        if (btn) btn.classList.remove("saving");
        this._renderColorPanel();
      } catch {
        btn.classList.remove("saving");
        btn.innerHTML = `✓ Guardar ${label}`;
      }
    };
    return btn;
  },

  _showFieldBtn(btn) {
    if (!btn) return;
    btn.classList.add("visible");
    btn.style.display = "inline-flex";
  },
  _hideFieldBtn(btn) {
    if (!btn) return;
    btn.classList.remove("visible", "saving");
    btn.style.display = "none";
  },
  _sanitizeNumero(method) {
    const el = document.getElementById(`pagoNumero-${method}`);
    if (!el) return;
    let v = el.value.replace(/\D/g, "");
    if (method !== "visa_mastercard" && v.startsWith("51") && v.length > 9)
      v = v.slice(2);
    const max = this._PAGO_CONFIG[method]?.digits;
    if (max) v = v.slice(0, max);
    el.value = v;
    this._checkPagoChanged(method);
  },

  _checkPagoChanged(method) {
    const btn = document.getElementById(`fieldSaveBtn-pago-${method}`);
    if (!btn) return;
    const nombre = document.getElementById(`pagoNombre-${method}`)?.value || "";
    const numero = document.getElementById(`pagoNumero-${method}`)?.value || "";
    const changed =
      nombre !== (this._originalValues[`pagoNombre-${method}`] || "") ||
      numero !== (this._originalValues[`pagoNumero-${method}`] || "") ||
      !!this._pagoQrPending[method];
    changed ? this._showFieldBtn(btn) : this._hideFieldBtn(btn);
  },

  _togglePagoDetails(method, show) {
    document
      .getElementById(`payDetails-${method}`)
      ?.classList.toggle("open", !!show);
  },

  _loadQrPreview(method, url) {
    const img = document.getElementById(`qrImg-${method}`);
    const ph = document.getElementById(`qrPlaceholder-${method}`);
    if (!img || !ph) return;
    img.classList.remove("loaded");
    if (url) {
      img.onload = () => img.classList.add("loaded");
      img.src = url;
      ph.style.display = "none";
    } else {
      img.removeAttribute("src");
      ph.style.display = "flex";
    }
  },

  openPagoQR(method) {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/png,image/jpeg,image/webp";
    input.onchange = (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        this._pagoQrPending[method] = ev.target.result;
        const img = document.getElementById(`qrImg-${method}`);
        const ph = document.getElementById(`qrPlaceholder-${method}`);
        if (img) {
          img.classList.remove("loaded");
          img.onload = () => img.classList.add("loaded");
          img.src = ev.target.result;
        }
        if (ph) ph.style.display = "none";
        this._checkPagoChanged(method);
      };
      reader.readAsDataURL(file);
    };
    input.click();
  },

  async savePagoMethodInfo(method) {
    const btn = document.getElementById(`fieldSaveBtn-pago-${method}`);
    const labelOrig = btn ? btn.innerHTML : "";
    if (btn) {
      btn.classList.add("saving");
      btn.innerHTML = "Guardando...";
    }
    const restaurar = () => {
      if (!btn) return;
      btn.classList.remove("saving");
      btn.innerHTML = labelOrig;
    };
    try {
      const nombre =
        document.getElementById(`pagoNombre-${method}`)?.value.trim() || "";
      const numero =
        document.getElementById(`pagoNumero-${method}`)?.value.trim() || "";

      if (method !== "visa_mastercard" && numero && numero.length !== 9) {
        this.showToast("❌ El número debe tener 9 dígitos");
        restaurar();
        return;
      }

      const updateData = {
        [`metodos_pago.${method}.nombre`]: nombre,
        [`metodos_pago.${method}.numero`]: numero,
      };

      const pendingQr = this._pagoQrPending[method];
      if (pendingQr) {
        const comprimida = await this._comprimirImagen(pendingQr, 600, 0.85);
        const blob = this._dataURLtoBlob(comprimida);
        const ref = this._storageRef(
          this._storage,
          `tiendas/${this.TIENDA_ID}/qr_pagos/${method}.webp`,
        );
        await this._uploadBytes(ref, blob, { contentType: "image/webp" });
        updateData[`metodos_pago.${method}.qr`] =
          await this._getDownloadURL(ref);
      }

      await this._updateDoc(this.TIENDA_REF, updateData);

      delete this._pagoQrPending[method];
      this._originalValues[`pagoNombre-${method}`] = nombre;
      this._originalValues[`pagoNumero-${method}`] = numero;

      if (btn) {
        this._hideFieldBtn(btn);
        btn.innerHTML = labelOrig;
      }
      this.showToast("✓ Datos de pago guardados");
    } catch (e) {
      console.error("Error guardando método de pago:", e);
      restaurar();
      this.showToast("❌ Error al guardar");
    }
  },
  _checkFieldChanged(fieldId) {
    const el = document.getElementById(fieldId);
    const btn = document.getElementById("fieldSaveBtn-" + fieldId);
    if (!el || !btn) return;
    const current = el.value || "";
    const original = this._originalValues[fieldId] || "";
    current !== original ? this._showFieldBtn(btn) : this._hideFieldBtn(btn);
  },

  _checkSubcatsChanged() {
    const btn = document.getElementById("fieldSaveBtn-subcats");
    if (!btn) return;
    const orig = JSON.stringify([...this._originalSubcats].sort());
    const curr = JSON.stringify([...this.selectedSubcats].sort());
    orig !== curr ? this._showFieldBtn(btn) : this._hideFieldBtn(btn);
  },

  _insertFieldSaveBtn(fieldId, label, onSave) {
    const el = document.getElementById(fieldId);
    if (!el || document.getElementById("fieldSaveBtn-" + fieldId)) return;
    const btn = this._createFieldSaveBtn(label, onSave);
    btn.id = "fieldSaveBtn-" + fieldId;
    el.parentNode.insertBefore(btn, el.nextSibling);
  },

  _setupFieldSaveBtns() {
    const fs = this;

    const fieldDefs = [
      {
        id: "fieldTelefono",
        label: "teléfono",
        save: async (val) => {
          await fs._updateDoc(fs.TIENDA_REF, {
            "metodo_contacto.llamada.numero": val,
          });
          fs._originalValues["fieldTelefono"] = val;
          fs.showToast("✓ Teléfono guardado");
        },
      },
      {
        id: "fieldWhatsapp",
        label: "WhatsApp",
        save: async (val) => {
          await fs._updateDoc(fs.TIENDA_REF, {
            "metodo_contacto.whatsapp.numero": val,
          });
          fs._originalValues["fieldWhatsapp"] = val;
          fs.showToast("✓ WhatsApp guardado");
        },
      },
      {
        id: "fieldInstagram",
        label: "Instagram",
        save: async (val) => {
          const clean = val
            .trim()
            .replace(/^https?:\/\/(www\.)?instagram\.com\//i, "")
            .replace(/^@/, "")
            .replace(/\/$/, "");
          await fs._updateDoc(fs.TIENDA_REF, {
            "metodo_contacto.instagram.nombre": clean,
            "metodo_contacto.instagram.url": clean
              ? `https://instagram.com/${clean}`
              : "",
          });
          fs._originalValues["fieldInstagram"] = clean ? "@" + clean : "";
          fs.setField("fieldInstagram", clean ? "@" + clean : "");
          fs.showToast("✓ Instagram guardado");
        },
      },
      {
        id: "fieldFacebook",
        label: "Facebook",
        save: async (val) => {
          let url = val.trim();
          if (url && !/^https?:\/\//i.test(url)) url = "https://" + url;
          await fs._updateDoc(fs.TIENDA_REF, {
            "metodo_contacto.facebook.url": url,
          });
          fs._originalValues["fieldFacebook"] = url;
          fs.setField("fieldFacebook", url);
          fs.showToast("✓ Facebook guardado");
        },
      },
      {
        id: "fieldTiktok",
        label: "TikTok",
        save: async (val) => {
          let url = val.trim();
          if (url && !/^https?:\/\//i.test(url)) {
            const user = url
              .replace(/^(www\.)?tiktok\.com\/@?/i, "")
              .replace(/^@/, "")
              .replace(/\/$/, "");
            url = `https://www.tiktok.com/@${user}`;
          }
          await fs._updateDoc(fs.TIENDA_REF, {
            "metodo_contacto.tiktok.url": url,
          });
          fs._originalValues["fieldTiktok"] = url;
          fs.setField("fieldTiktok", url);
          fs.showToast("✓ TikTok guardado");
        },
      },
      {
        id: "fieldWeb",
        label: "sitio web",
        save: async (val) => {
          let url = val.trim();
          if (url && !/^https?:\/\//i.test(url)) url = "https://" + url;
          await fs._updateDoc(fs.TIENDA_REF, {
            "metodo_contacto.sitio_web.url": url,
          });
          fs._originalValues["fieldWeb"] = url;
          fs.setField("fieldWeb", url);
          fs.showToast("✓ Sitio web guardado");
        },
      },
      {
        id: "businessName",
        label: "nombre",
        save: async (val) => {
          if (!val.trim()) throw new Error("nombre vacío");
          await fs._updateDoc(fs.TIENDA_REF, {
            nombre_tienda: val,
            nombre_lower: val.toLowerCase(),
          });
          fs._originalValues["businessName"] = val;
          fs._updateNameSilent(val);
          fs.showToast("✓ Nombre guardado");
        },
      },
      {
        id: "businessDesc",
        label: "descripción",
        save: async (val) => {
          await fs._updateDoc(fs.TIENDA_REF, { descripcion: val });
          fs._originalValues["businessDesc"] = val;
          fs._updateDescSilent(val);
          fs.showToast("✓ Descripción guardada");
        },
      },
      {
        id: "fieldAforo",
        label: "aforo",
        save: async (val) => {
          const num = parseInt(val);
          if (isNaN(num)) throw new Error("aforo inválido");
          await fs._updateDoc(fs.TIENDA_REF, { aforo_max: num });
          fs._originalValues["fieldAforo"] = String(num);
          fs.showToast("✓ Aforo guardado");
        },
      },
      {
        id: "fieldDireccion",
        label: "dirección",
        save: async (val) => {
          await fs._updateDoc(fs.TIENDA_REF, { "ubicacion.dirección": val });
          fs._originalValues["fieldDireccion"] = val;
          fs.showToast("✓ Dirección guardada");
        },
      },
      {
        id: "fieldReferencia",
        label: "referencia",
        save: async (val) => {
          await fs._updateDoc(fs.TIENDA_REF, { "ubicacion.referencia": val });
          fs._originalValues["fieldReferencia"] = val;
          fs.showToast("✓ Referencia guardada");
        },
      },
    ];

    fieldDefs.forEach(({ id, label, save }) => {
      this._insertFieldSaveBtn(id, label, () => {
        const el = document.getElementById(id);
        return save(el?.value || "");
      });
    });

    this._insertMapSaveBtn();
    this._insertSubcatSaveBtn();
  },

  // ═══════════════════════════════════════════
  //  MAPBOX — dos pins (actual + pendiente)
  // ═══════════════════════════════════════════
  initMapbox() {
    const container = document.getElementById("mapBoxPerfil");
    if (!container || typeof mapboxgl === "undefined") return; // 👈 evita el crash cuando este script corre en panel_negocio.html (documento padre), donde no existe ni el div ni la librería de Mapbox

    mapboxgl.accessToken =
      "pk.eyJ1IjoiYmVuamFtaW5sb3BleiIsImEiOiJjbWZrajJ2NHIxOXBkMmtvZW1kMTA5NWNoIn0.7s_234BN9y0pkTIgtF6ikw";

    const lat = this.currentData?.ubicacion?.latitud || -10.7594699;
    const lng = this.currentData?.ubicacion?.longitud || -77.7608478;

    this.map = new mapboxgl.Map({
      container,
      style: "mapbox://styles/benjaminlopez/cmm9c0hlt003901s54utw9p30",
      center: [lng, lat],
      zoom: 18,
      pitch: 45,
      bearing: 0,
    });

    // ── Pin actual (DB) — morado, fijo ──────────
    const elActual = document.createElement("div");
    elActual.id = "markerActualEl";
    elActual.style.cssText =
      "display:flex;flex-direction:column;align-items:center;gap:4px;pointer-events:none;";
    elActual.innerHTML = `
      <div style="background:#7c4dff;color:#fff;font-size:11px;font-weight:600;
        padding:3px 8px;border-radius:20px;white-space:nowrap;
        box-shadow:0 2px 8px rgba(124,77,255,0.4);">Lugar actual</div>
      <div style="width:14px;height:14px;background:#7c4dff;border:2.5px solid #fff;
        border-radius:50%;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></div>`;

    this.mapMarkerActual = new mapboxgl.Marker({
      element: elActual,
      anchor: "bottom",
    })
      .setLngLat([lng, lat])
      .addTo(this.map);

    // ── Pin pendiente (naranja) — draggable, oculto al inicio ──
    // IMPORTANTE: el id está en el elemento raíz que Mapbox recibe,
    // NO en un hijo interno. Mapbox envuelve el elemento en su propio
    // container .mapboxgl-marker, pero el elemento que pasamos sigue
    // siendo accesible directamente por su id.
    const elPendiente = document.createElement("div");
    elPendiente.id = "markerPendienteEl";
    elPendiente.style.cssText =
      "display:none;flex-direction:column;align-items:center;gap:4px;";
    elPendiente.innerHTML = `
      <div style="background:#ff6d00;color:#fff;font-size:11px;font-weight:600;
        padding:3px 8px;border-radius:20px;white-space:nowrap;
        box-shadow:0 2px 8px rgba(255,109,0,0.4);">Nueva ubicación</div>
      <div style="width:14px;height:14px;background:#ff6d00;border:2.5px solid #fff;
        border-radius:50%;box-shadow:0 2px 6px rgba(0,0,0,0.35);cursor:grab;"></div>`;

    this.mapMarker = new mapboxgl.Marker({
      element: elPendiente,
      anchor: "bottom",
      draggable: true,
    })
      .setLngLat([lng, lat])
      .addTo(this.map);

    // Al soltar el drag actualizamos pending (fromDrag=true → no reposicionar el pin)
    this.mapMarker.on("dragend", () => {
      const pos = this.mapMarker.getLngLat();
      this._onMapPointChanged(pos.lat, pos.lng, true);
    });

    // Click en el mapa → mover pin naranja a ese punto
    this.map.on("click", (e) => {
      this._onMapPointChanged(e.lngLat.lat, e.lngLat.lng, false);
    });
  },

  // ═══════════════════════════════════════════
  //  _onMapPointChanged — única definición
  // ═══════════════════════════════════════════
  async _onMapPointChanged(
    lat,
    lng,
    fromDrag = false,
    direccionConocida = null,
  ) {
    const elPendiente = document.getElementById("markerPendienteEl");
    if (elPendiente) elPendiente.style.display = "flex";

    if (!fromDrag) this.mapMarker.setLngLat([lng, lat]);
    this.map.flyTo({ center: [lng, lat], zoom: 18 });

    if (direccionConocida) {
      document.getElementById("fieldDireccion").value = direccionConocida;
      this._checkFieldChanged("fieldDireccion");
    } else {
      try {
        const res = await fetch(
          `https://api.mapbox.com/geocoding/v5/mapbox.places/${lng},${lat}.json?access_token=${mapboxgl.accessToken}`,
        );
        const data = await res.json();
        const place = data.features?.[0];
        if (place) {
          document.getElementById("fieldDireccion").value = place.place_name;
          this._checkFieldChanged("fieldDireccion");
        }
      } catch (e) {
        console.error(e);
      }
    }

    this._pendingLat = lat;
    this._pendingLng = lng;
    this._pendingZona = GeofencingManager.obtenerNombreZona(lat, lng);
    this._showFieldBtn(document.getElementById("fieldSaveBtn-coordenadas"));
  },
  // ═══════════════════════════════════════════
  //  OBTENER UBICACIÓN ACTUAL (GPS del dispositivo)
  // ═══════════════════════════════════════════
  obtenerUbicacionActual() {
    if (!navigator.geolocation) {
      this.showToast("❌ Tu navegador no soporta geolocalización");
      return;
    }
    if (!this.map || !this.mapMarker) {
      this.showToast("⏳ Espera a que cargue el mapa...");
      return;
    }

    const btn = document.getElementById("btnUbicacionActual");
    const btnOrig = btn ? btn.innerHTML : "";
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = "⏳ Obteniendo ubicación...";
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        this._onMapPointChanged(latitude, longitude, false);
        this.showToast("✓ Ubicación detectada, revisa el mapa y guarda");
        if (btn) {
          btn.disabled = false;
          btn.innerHTML = btnOrig;
        }
      },
      (err) => {
        console.error("Error obteniendo ubicación:", err);
        let msg = "❌ No se pudo obtener tu ubicación";
        if (err.code === 1) msg = "❌ Permiso de ubicación denegado";
        else if (err.code === 2) msg = "❌ Ubicación no disponible";
        else if (err.code === 3) msg = "❌ Tiempo de espera agotado";
        this.showToast(msg);
        if (btn) {
          btn.disabled = false;
          btn.innerHTML = btnOrig;
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    );
  },

  // ═══════════════════════════════════════════
  //  _insertMapSaveBtn — única definición
  // ═══════════════════════════════════════════

  // ═══════════════════════════════════════════
  //  _insertMapSaveBtn — única definición
  // ═══════════════════════════════════════════
  _insertMapSaveBtn() {
    const mapWrapper = document.querySelector(".map-wrapper");
    if (!mapWrapper || document.getElementById("fieldSaveBtn-coordenadas"))
      return;

    const btn = document.createElement("button");
    btn.id = "fieldSaveBtn-coordenadas";
    btn.className = "field-save-btn";
    btn.innerHTML = "✓ Guardar nueva ubicación";

    btn.onclick = async () => {
      if (this._pendingLat === null || this._pendingLng === null) return;
      btn.classList.add("saving");
      btn.innerHTML = "Guardando...";
      try {
        const lat = this._pendingLat;
        const lng = this._pendingLng;
        const geohash = this._geohashFromLatLng(lat, lng);
        const zona =
          this._pendingZona ?? GeofencingManager.obtenerNombreZona(lat, lng);

        const dir = document.getElementById("fieldDireccion")?.value.trim();
        const upd = {
          "ubicacion.latitud": lat,
          "ubicacion.longitud": lng,
          "ubicacion.zona": zona,
          geohash,
        };
        if (dir) upd["ubicacion.dirección"] = dir;
        await this._updateDoc(this.TIENDA_REF, upd);
        const lugarRef = this._doc(this.db, "lugares", this.TIENDA_REF.id);
        await this._updateDoc(lugarRef, {
          "ubicacion.latitud": lat,
          "ubicacion.longitud": lng,
          zona: zona,
          geohash,
        });

        this.currentData.ubicacion = {
          ...this.currentData.ubicacion,
          latitud: lat,
          longitud: lng,
          zona,
        };

        // ── Reset visual ──
        // Pin morado salta a la nueva posición
        this.mapMarkerActual.setLngLat([lng, lat]);
        // Pin naranja se oculta
        const elPendiente = document.getElementById("markerPendienteEl");
        if (elPendiente) elPendiente.style.display = "none";

        this._pendingLat = null;
        this._pendingLng = null;
        this._pendingZona = null;

        if (dir) {
          this._originalValues["fieldDireccion"] = dir;
          this._hideFieldBtn(
            document.getElementById("fieldSaveBtn-fieldDireccion"),
          );
        }
        const buscador = document.getElementById("fieldBuscarDireccion");
        if (buscador) buscador.value = "";

        this._hideFieldBtn(btn);
        btn.innerHTML = "✓ Guardar nueva ubicación";
        this.showToast(
          zona ? `✓ Ubicación guardada · ${zona}` : "✓ Ubicación guardada",
        );
      } catch (e) {
        console.error(e);
        btn.classList.remove("saving");
        btn.innerHTML = "✓ Guardar nueva ubicación";
        this.showToast("❌ Error al guardar ubicación");
      }
    };

    mapWrapper.appendChild(btn);
  },

  _insertSubcatSaveBtn() {
    const expCategoria = document.getElementById("expCategoria");
    const body = expCategoria?.querySelector(".expand-body");
    if (!body || document.getElementById("fieldSaveBtn-subcats")) return;

    const btn = document.createElement("button");
    btn.id = "fieldSaveBtn-subcats";
    btn.className = "field-save-btn";
    btn.style.marginTop = "12px";
    btn.innerHTML = "✓ Guardar subcategorías";

    btn.onclick = async () => {
      btn.classList.add("saving");
      btn.innerHTML = "Guardando...";
      try {
        await this._updateDoc(this.TIENDA_REF, {
          subcategoria: this.selectedSubcats,
        });
        const lugarRef = this._doc(this.db, "lugares", this.TIENDA_REF.id);
        await this._updateDoc(lugarRef, { tag: this.selectedSubcats });
        this._originalSubcats = [...this.selectedSubcats];
        this._hideFieldBtn(btn);
        btn.innerHTML = "✓ Guardar subcategorías";
        this.showToast("✓ Subcategorías guardadas");
      } catch (e) {
        console.error(e);
        btn.classList.remove("saving");
        btn.innerHTML = "✓ Guardar subcategorías";
        this.showToast("❌ Error al guardar");
      }
    };

    body.appendChild(btn);
  },

  // ═══════════════════════════════════════════
  //  AVATAR
  // ═══════════════════════════════════════════
  loadAvatar(url) {
    const img = document.getElementById("avatarImg");
    const skeleton = document.getElementById("avatarSkeleton");
    const placeholder = document.getElementById("avatarPlaceholder");
    if (!img || !skeleton || !placeholder) return;

    skeleton.style.display = "block";
    placeholder.style.display = "none";
    img.classList.remove("loaded");

    if (!url) {
      skeleton.style.display = "none";
      placeholder.style.display = "flex";
      return;
    }

    img.src = url;
    img.onload = () => {
      skeleton.style.display = "none";
      placeholder.style.display = "none";
      img.classList.add("loaded");
    };
    img.onerror = () => {
      skeleton.style.display = "none";
      placeholder.style.display = "flex";
    };
  },

  openModal(id) {
    const modal = document.getElementById(id);
    if (!modal) return;
    modal.classList.add("open");
    modal.querySelector(".modal-sheet")?.classList.add("open");
    if (id === "modalFotoPerfil") this._prepareAvatarModal();
  },

  closeModal(id) {
    const modal = document.getElementById(id);
    if (!modal) return;
    modal.classList.remove("open");
    modal.querySelector(".modal-sheet")?.classList.remove("open");
  },

  _prepareAvatarModal() {
    const preview = document.getElementById("avatarModalPreview");
    const placeholder = document.getElementById("avatarModalPlaceholder");
    const btnSave = document.getElementById("btnSaveAvatarImg");

    if (preview) {
      preview.src = "";
      preview.style.display = "none";
    }
    if (placeholder) placeholder.style.display = "flex";
    if (btnSave) {
      btnSave.style.display = "none";
      btnSave.disabled = false;
      btnSave.textContent = "✓ Guardar foto";
    }

    this._avatarPendingDataURL = null;

    const input = document.getElementById("avatarFileInputHtml");
    if (!input) return;
    input.onchange = null;
    input.value = "";

    input.onchange = (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        this._avatarPendingDataURL = ev.target.result;
        this._showAvatarPreview(ev.target.result);
      };
      reader.readAsDataURL(file);
      input.value = "";
    };

    document.getElementById("btnSaveAvatarImg").onclick = () =>
      this.applyProfileImg();
  },

  _showAvatarPreview(dataURL) {
    const preview = document.getElementById("avatarModalPreview");
    const placeholder = document.getElementById("avatarModalPlaceholder");
    const btnSave = document.getElementById("btnSaveAvatarImg");

    if (preview) {
      preview.src = dataURL;
      preview.style.display = "block";
    }
    if (placeholder) placeholder.style.display = "none";
    if (btnSave) btnSave.style.display = "flex";
  },

  async applyProfileImg() {
    if (!confirm("¿Guardar esta imagen como logo de tu negocio?")) return;

    const dataURL = this._avatarPendingDataURL;
    if (!dataURL) {
      this.showToast("Selecciona una imagen primero");
      return;
    }

    const btnSave = document.getElementById("btnSaveAvatarImg");
    if (btnSave) {
      btnSave.disabled = true;
      btnSave.textContent = "Subiendo...";
    }

    try {
      const comprimida = await this._comprimirImagen(dataURL, 512, 0.82);
      const blob = this._dataURLtoBlob(comprimida);

      const storageRef = this._storageRef(
        this._storage,
        `tiendas/${this.TIENDA_ID}/logo/logo.webp`,
      );
      await this._uploadBytes(storageRef, blob, { contentType: "image/webp" });
      const finalURL = await this._getDownloadURL(storageRef);

      await this._updateDoc(this.TIENDA_REF, {
        "img_tienda.logo_tienda": finalURL,
      });
      const lugarRef = this._doc(this.db, "lugares", this.TIENDA_ID);
      await this._updateDoc(lugarRef, { img: finalURL });

      this.loadAvatar(finalURL);
      this._extraerPaleta(comprimida).then((p) => {
        this._colorPaleta = p;
        this._renderColorPanel();
      });
      this._avatarPendingDataURL = null;
      this.closeModal("modalFotoPerfil");
      this.showToast("✓ Logo actualizado");
    } catch (e) {
      console.error("Error subiendo logo:", e);
      this.showToast("❌ Error al subir imagen");
    } finally {
      if (btnSave) {
        btnSave.disabled = false;
        btnSave.textContent = "Guardar";
      }
    }
  },

  // ═══════════════════════════════════════════
  //  PHOTO GRID
  // ═══════════════════════════════════════════
  populatePhotoGrid(gridId, urls, maxSlots, gridTipo) {
    const grid = document.getElementById(gridId);
    if (!grid) return;

    grid.innerHTML = "";
    const urlArray = [...(Array.isArray(urls) ? urls : [])].slice(0, maxSlots);
    while (urlArray.length < maxSlots) urlArray.push(null);

    for (let i = 0; i < maxSlots; i++) {
      const url = urlArray[i];
      if (url) {
        const wrap = document.createElement("div");
        wrap.className = "photo-item";
        wrap.style.position = "relative";

        const sk = document.createElement("div");
        sk.style.cssText =
          "position:absolute;inset:0;background:linear-gradient(90deg,#1a1030 0%,#2a1850 50%,#1a1030 100%);background-size:200% 100%;animation:skeleton-loading 1.2s infinite;z-index:1;border-radius:16px;";
        wrap.appendChild(sk);

        const img = document.createElement("img");
        img.style.cssText =
          "position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity .35s ease;z-index:2;border-radius:16px;";
        img.onload = () => {
          sk.style.display = "none";
          requestAnimationFrame(() => {
            img.style.opacity = "1";
          });
        };
        img.onerror = () => {
          sk.style.display = "none";
          wrap.innerHTML =
            '<span style="font-size:20px;opacity:0.25;position:absolute;inset:0;display:flex;align-items:center;justify-content:center">🖼️</span>';
        };
        img.src = url;
        wrap.appendChild(img);

        if (gridTipo) {
          const btnDel = document.createElement("button");
          btnDel.innerHTML = "🗑️";
          btnDel.style.cssText =
            "position:absolute;top:6px;right:6px;z-index:10;background:rgba(0,0,0,0.6);border:none;border-radius:8px;padding:4px 8px;cursor:pointer;font-size:13px;";
          btnDel.onclick = (e) => {
            e.stopPropagation();
            this.deleteFotoGrid(gridTipo, i);
          };
          wrap.onclick = () => this.openFotoGrid(gridTipo, i);
          wrap.appendChild(btnDel);
        }

        grid.appendChild(wrap);
      } else {
        const div = document.createElement("div");
        div.className = "photo-item photo-item-add";
        div.innerHTML = "<span>📷</span><span>Agregar</span>";
        div.onclick = () => this.openFotoGrid(gridTipo, i);
        grid.appendChild(div);
      }
    }
  },

  openFotoGrid(tipo, slotIndex) {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/png,image/jpeg,image/webp";

    input.onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;

      const currentGrid = document.getElementById(
        tipo === "ambientales" ? "ambienteGrid" : "productosGrid",
      );
      const slots = currentGrid
        ? currentGrid.querySelectorAll(".photo-item")
        : [];
      const tieneImagen =
        slots[slotIndex] &&
        !slots[slotIndex].classList.contains("photo-item-add");
      const msg = tieneImagen
        ? "¿Reemplazar esta foto?"
        : "¿Subir esta imagen al panel?";
      if (!confirm(msg)) return;

      const reader = new FileReader();
      reader.onload = async (ev) => {
        this._showUploadLoading("Subiendo foto...", "Comprimiendo y guardando");
        try {
          const blob = this._dataURLtoBlob(
            await this._comprimirImagen(ev.target.result, 1024, 0.85),
          );
          const path = `tiendas/${this.TIENDA_ID}/imagenes/${tipo}/slot_${slotIndex}.webp`;

          const storageRef = this._storageRef(this._storage, path);
          await this._uploadBytes(storageRef, blob, {
            contentType: "image/webp",
          });
          const finalURL = await this._getDownloadURL(storageRef);

          const snap = await this._getDoc(this.TIENDA_REF);
          const rawLista = snap.data()?.img_tienda?.lista_img?.[tipo] || [];
          const lista = this._buildSlotArray(rawLista, 6);
          lista[slotIndex] = finalURL;

          this._ignorarSnapshot++;
          await this._updateDoc(this.TIENDA_REF, {
            [`img_tienda.lista_img.${tipo}`]: lista,
          });

          const gridMap = {
            ambientales: "ambienteGrid",
            servicios_productos: "productosGrid",
          };
          this.populatePhotoGrid(gridMap[tipo], lista, 6, tipo);
          this.showToast("✓ Foto guardada");
        } catch (err) {
          console.error("Error subiendo foto:", err);
          this.showToast("❌ Error al subir foto");
        } finally {
          this._hideUploadLoading();
        }
      };
      reader.readAsDataURL(file);
    };
    input.click();
  },

  async deleteFotoGrid(tipo, slotIndex) {
    if (!confirm("¿Eliminar esta foto?")) return;
    this.showToast("⏳ Eliminando...");

    try {
      const path = `tiendas/${this.TIENDA_ID}/imagenes/${tipo}/slot_${slotIndex}.webp`;
      try {
        await this._deleteObject(this._storageRef(this._storage, path));
      } catch {
        /* no existía */
      }

      const snap = await this._getDoc(this.TIENDA_REF);
      const rawLista = snap.data()?.img_tienda?.lista_img?.[tipo] || [];
      const lista = this._buildSlotArray(rawLista, 6);
      lista[slotIndex] = null;

      this._ignorarSnapshot++;
      await this._updateDoc(this.TIENDA_REF, {
        [`img_tienda.lista_img.${tipo}`]: lista,
      });

      const gridMap = {
        ambientales: "ambienteGrid",
        servicios_productos: "productosGrid",
      };
      this.populatePhotoGrid(gridMap[tipo], lista, 6, tipo);
      this.showToast("✓ Foto eliminada");
    } catch (err) {
      console.error(err);
      this.showToast("❌ Error al eliminar");
    }
  },

  // ═══════════════════════════════════════════
  //  VINCULAR CUENTA
  // ═══════════════════════════════════════════
  async _checkVincularBtn() {
    try {
      const { getAuth } =
        await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js");
      const { arrayUnion } =
        await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js");
      this._arrayUnion = arrayUnion;

      const auth = getAuth(this._firebaseApp);
      const user = auth.currentUser;

      if (!user) {
        this._mostrarBtnVincular(true);
        return;
      }

      const uid = user.uid;
      const propietarios = this.currentData?.propietario_id || [];
      const yaVinculado = propietarios.includes(uid);
      this._mostrarBtnVincular(!yaVinculado);
    } catch (e) {
      console.error("Error _checkVincularBtn:", e);
    }
  },

  _mostrarBtnVincular(mostrar) {
    // Menú lateral (computadora) y menú hamburguesa (celular)
    document.querySelectorAll(".sidebar-vincular-wrap").forEach(
      (w) => (w.style.display = mostrar ? "flex" : "none"),
    );
    document.querySelectorAll(".mobile-vincular-wrap").forEach(
      (w) => (w.style.display = mostrar ? "block" : "none"),
    );
  },

  async vincularCuenta(btnPulsado) {
    // El "Vinculando..." se muestra en el botón que tocaste (celular o PC)
    const btn = btnPulsado || document.querySelector(".sidebar-vincular-btn");
    const btnOrig = btn ? btn.innerHTML : "";

    try {
      const { getAuth } =
        await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js");
      const { arrayUnion, doc, getDoc, setDoc } =
        await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js");

      const auth = getAuth(this._firebaseApp);
      const user = auth.currentUser;

      if (!user) {
        this.showToast("⚠️ Debes iniciar sesión primero");
        return;
      }

      const uid = user.uid;
      const userRef = doc(
        this.db,
        "Trabajadores_Usuarios_Drivers",
        "users",
        "users",
        uid,
      );

      // Datos de ESTE negocio para la lista "mis_negocios" del usuario
      const esteNegocio = {
        id_negocio: this.TIENDA_ID,
        departamento: this.DEPARTAMENTO_TIENDA || "",
        provincia: this.PROVINCIA_TIENDA || "",
        distrito: this.LOCALIDAD_TIENDA || "",
        nombre: this.currentData?.nombre_tienda || "",
      };

      const propietarios = this.currentData?.propietario_id || [];
      if (propietarios.includes(uid)) {
        // Cuentas vinculadas antes de la lista: se agrega sin preguntar
        setDoc(
          userRef,
          { mis_negocios: { [this.TIENDA_ID]: esteNegocio } },
          { merge: true },
        ).catch((e) => console.warn("No se pudo guardar mis_negocios:", e));
        this.showToast("✅ Ya estás vinculado a este negocio");
        this._mostrarBtnVincular(false);
        return;
      }

      const userSnap = await getDoc(userRef);
      const userData = userSnap.exists() ? userSnap.data() : {};
      const principal = userData?.tienda_propietario;

      const confirmar = confirm(
        principal?.id_negocio && principal.id_negocio !== this.TIENDA_ID
          ? "¿Agregar este negocio a tu cuenta?\n\nTus otros negocios siguen vinculados. Podrás elegir a cuál entrar desde el login."
          : "¿Vincular tu cuenta actual a este negocio?\n\nPodrás acceder sin necesidad del enlace la próxima vez.",
      );
      if (!confirmar) return;

      // ── Estado de carga en el botón ──
      this._injectVincularSpinnerStyles();
      if (btn) {
        btn.disabled = true;
        btn.innerHTML = `<span class="vincular-spinner"></span> Vinculando...`;
      }

      // Ya no basta con estar en el panel: el servidor agrega tu cuenta como propietaria
      // SOLO si entraste con el rol de ADMINISTRADOR. Un trabajador común no se vuelve dueño.
      const { negocio: _negRol, negocioVincular } = await import("../sesion/roles_api.js");
      const _r = await negocioVincular(_negRol(this.TIENDA_ID, this.LOCALIDAD_TIENDA));
      if (!_r.propietario) this.showToast("ℹ️ Negocio agregado a tu lista (sin permisos de propietario)");

      // ── Se SUMA a la lista; ya no se desvincula el negocio anterior ──
      // tienda_propietario queda como negocio principal (lo leen Android y
      // las Functions): solo se llena si aún no hay uno.
      const mis_negocios = { [this.TIENDA_ID]: esteNegocio };
      if (principal?.id_negocio && !userData?.mis_negocios?.[principal.id_negocio]) {
        mis_negocios[principal.id_negocio] = { ...principal };
      }
      const cambios = { mis_negocios };
      if (!principal?.id_negocio) {
        const { nombre, ...soloUbicacion } = esteNegocio;
        cambios.tienda_propietario = soloUbicacion;
      }
      await setDoc(userRef, cambios, { merge: true });

      if (_r.propietario) {
        if (!this.currentData.propietario_id) this.currentData.propietario_id = [];
        this.currentData.propietario_id.push(uid);
      }

      this._mostrarBtnVincular(false);
      this.showToast("🔗 Cuenta vinculada correctamente");
    } catch (e) {
      console.error("Error vincularCuenta:", e);
      this.showToast("❌ Error al vincular cuenta");
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = btnOrig;
      }
    }
  },

  _injectVincularSpinnerStyles() {
    if (document.getElementById("vincular-spinner-styles")) return;
    const style = document.createElement("style");
    style.id = "vincular-spinner-styles";
    style.textContent = `
      .vincular-spinner {
        display: inline-block;
        width: 13px;
        height: 13px;
        border: 2px solid rgba(255,255,255,0.35);
        border-top-color: #fff;
        border-radius: 50%;
        animation: vincularSpin .7s linear infinite;
        vertical-align: middle;
        margin-right: 4px;
      }
      @keyframes vincularSpin { to { transform: rotate(360deg); } }
    `;
    document.head.appendChild(style);
  },

  // ═══════════════════════════════════════════
  //  SWITCHES
  // ═══════════════════════════════════════════
  async togglePayMethod(method, enabled) {
    try {
      await this._updateDoc(this.TIENDA_REF, {
        [`metodos_pago.${method}.enable`]: enabled,
      });
      this._togglePagoDetails(method, enabled);
      if (enabled) this._checkPagoChanged(method);
      this.showToast(
        `${method.toUpperCase()} ${enabled ? "activado" : "desactivado"}`,
      );
    } catch (e) {
      console.error("Error togglePayMethod:", e);
      this.showToast("Error al actualizar método de pago");
    }
  },

  async toggleContactMethod(method, enabled) {
    try {
      await this._updateDoc(this.TIENDA_REF, {
        [`metodo_contacto.${method}.estado`]: enabled,
      });
      this.showToast(
        `${this._getContactName(method)} ${enabled ? "activado" : "desactivado"}`,
      );
      const fieldId = {
        llamada: "fieldTelefono",
        whatsapp: "fieldWhatsapp",
        instagram: "fieldInstagram",
        facebook: "fieldFacebook",
        tiktok: "fieldTiktok",
        sitio_web: "fieldWeb",
      }[method];
      const el = document.getElementById(fieldId);
      if (enabled && el && !el.value.trim()) {
        this.showToast("Escribe el dato y pulsa Guardar");
        el.focus();
      }
    } catch (e) {
      console.error("Error toggleContactMethod:", e);
      this.showToast("Error al actualizar");
    }
  },

  _getContactName(method) {
    return (
      {
        llamada: "Teléfono",
        whatsapp: "WhatsApp",
        instagram: "Instagram",
        facebook: "Facebook",
        tiktok: "TikTok",
        sitio_web: "Sitio web",
      }[method] || method
    );
  },

  // ═══════════════════════════════════════════
  //  SECCIONES
  // ═══════════════════════════════════════════
  showSection(name) {
    this.activeSection = name;
        if (name === "avisoinsumo") setTimeout(() => this.actualizarBadgeInsumos(), 0);
    document.getElementById("saveFab")?.classList.remove("visible");
    document.getElementById("sidebarSaveBtn")?.classList.remove("visible");

    document
      .querySelectorAll(".section")
      .forEach((s) => s.classList.remove("active"));
    document.getElementById(`sec-${name}`)?.classList.add("active");

    document
      .querySelectorAll(".bar-btn, .sidebar-btn, .mobile-menu-item")
      .forEach((b) => b.classList.remove("active"));
    document.getElementById(`bb-${name}`)?.classList.add("active");
    document.getElementById(`sbb-${name}`)?.classList.add("active");
    document.getElementById(`mmb-${name}`)?.classList.add("active");
    requestAnimationFrame(() => {
      document
        .querySelectorAll(`#sec-${name} textarea.form-input`)
        .forEach((el) => this.autoResize(el));
    });
  },

  // ═══════════════════════════════════════════
  //  MI QR
  // ═══════════════════════════════════════════
  loadQr() {
    this.showSection("qr");
    // el iframe ya trae su src desde el HTML, no hace falta setearlo aquí
  },
  loadFormularios() {
    this.showSection("formularios");
  },

  loadProductos() {
    this.showSection("productos");
    // el iframe ya trae su src desde el HTML, no hace falta setearlo aquí
  },

  loadHistorial() {
    this.showSection("historial");
  },

  loadHistorial_gastos() {
    this.showSection("historialgasto_tienda");
  },
  load_pedidos_vivos() {
    this.showSection("pedidos");
    this.hidePedidosBadge();
  },

  loadMisPublicaciones() {
    this.showSection("mispublicaciones");
    this.hideResenaBadge(); // 👈 nuevo
  },

   loadLegal() {
    this.showSection("legal");
  },
  loadHistorialGasto() {
    this.showSection("historialgasto");
    // el iframe ya trae su src desde el HTML, no hace falta setearlo aquí
  },

  loadFidelizacion() {
    this.showSection("fidelizacion");
    this.hideFidelizacionBadge();
  },
  // ═══════════════════════════════════════════
  //  PUBLICIDAD
  // ═══════════════════════════════════════════
  async loadPublicidad() {
    this.showSection("publicidad");
    const container = document.getElementById("publicidadContainer");
    if (!container || this.publicidadLoaded) return;

    this.publicidadLoaded = true;
    container.innerHTML =
      '<div style="padding:20px;display:flex;flex-direction:column;gap:16px;">' +
      '<div class="sk-block" style="height:70px;border-radius:18px"></div>' +
      '<div class="sk-block" style="height:200px;border-radius:18px"></div>' +
      '<div class="sk-block" style="height:200px;border-radius:18px"></div></div>';

    try {
      const html = await fetch("publicaicones").then((r) => r.text());
      container.innerHTML = html;
      container.querySelectorAll("script").forEach((old) => {
        const s = document.createElement("script");
        if (old.src) {
          s.src = old.src;
          s.type = old.type || "text/javascript";
        } else s.textContent = old.textContent;
        document.body.appendChild(s);
        old.remove();
      });
    } catch (e) {
      console.error(e);
      container.innerHTML =
        '<div style="padding:40px;text-align:center;color:white;font-size:15px;">❌ Error cargando publicaciones</div>';
    }
  },

  // ═══════════════════════════════════════════
  //  HELPERS GENERALES
  // ═══════════════════════════════════════════
  setField(id, val) {
    const el = document.getElementById(id);
    if (!el) return;
    el.value = val ?? "";
    if (el.tagName === "TEXTAREA") {
      this._resizeSafely(el);
      // doble rAF: espera a que el navegador termine el layout
      // antes de medir scrollHeight (evita medir "a medias")
      requestAnimationFrame(() => {
        requestAnimationFrame(() => this._resizeSafely(el));
      });
    }
  },

  _resizeSafely(el) {
    if (el.offsetParent === null) return; // oculto, no medir
    el.style.height = "auto";
    el.style.height = el.scrollHeight + "px";
  },

  _updateNameSilent(val) {
    const v = val || "Mi Negocio";
    document.getElementById("heroName")?.textContent !== undefined &&
      (document.getElementById("heroName").textContent = v);
    document.getElementById("sidebarName")?.textContent !== undefined &&
      (document.getElementById("sidebarName").textContent = v);
  },

  _updateDescSilent(val) {
    const el = document.getElementById("heroDesc");
    if (el)
      el.textContent =
        val ||
        "Toca aquí para agregar una descripción atractiva de tu negocio...";
  },

  _setSwitchAuto(switchId, isEnabled) {
    const el = document.querySelector(`input[data-method="${switchId}"]`);
    if (el) el.checked = isEnabled === true;
  },

  _setContactSwitch(contactId, isEnabled) {
    const el = document.querySelector(`input[data-contact="${contactId}"]`);
    if (el) el.checked = isEnabled === true;
  },

  _buildSlotArray(rawLista, size) {
    const lista = new Array(size).fill(null);
    rawLista.forEach((url) => {
      if (!url) return;
      const match = url.match(/slot_(\d+)\.webp/);
      if (match) lista[parseInt(match[1])] = url;
    });
    return lista;
  },

  showToast(msg) {
    const t = document.getElementById("toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => t.classList.remove("show"), 2500);
  },

  showSaveFab() {
    if (this.activeSection === "perfil") {
      document.getElementById("saveFab")?.classList.add("visible");
      document.getElementById("sidebarSaveBtn")?.classList.add("visible");
    }
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => {
      document.getElementById("saveFab")?.classList.remove("visible");
      document.getElementById("sidebarSaveBtn")?.classList.remove("visible");
    }, 6000);
  },

  _showUploadLoading(msg, subMsg) {
    const el = document.getElementById("uploadLoadingOverlay");
    if (!el) return;
    el.style.display = "flex";
    document.getElementById("uploadLoadingMsg").textContent =
      msg || "Subiendo imagen...";
    document.getElementById("uploadLoadingSubMsg").textContent =
      subMsg || "Por favor espera";
  },

  _hideUploadLoading() {
    const el = document.getElementById("uploadLoadingOverlay");
    if (el) el.style.display = "none";
  },

  _comprimirImagen(dataURL, maxPx, calidad) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        let { width: w, height: h } = img;
        if (w > maxPx || h > maxPx) {
          if (w >= h) {
            h = Math.round((h * maxPx) / w);
            w = maxPx;
          } else {
            w = Math.round((w * maxPx) / h);
            h = maxPx;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        canvas.getContext("2d").drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/webp", calidad));
      };
      img.onerror = () => reject(new Error("No se pudo leer imagen"));
      img.src = dataURL;
    });
  },

  _dataURLtoBlob(dataURL) {
    const [header, data] = dataURL.split(",");
    const mime = header.match(/:(.*?);/)[1];
    const raw = atob(data);
    const arr = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
    return new Blob([arr], { type: mime });
  },

  toggleExpand(header) {
    const open = header.classList.contains("open");
    header.classList.toggle("open", !open);
    header.nextElementSibling?.classList.toggle("open", !open);
  },

  openExpandable(id) {
    const sec = document.getElementById(id);
    if (!sec) return;
    const h = sec.querySelector(".expand-header");
    const b = sec.querySelector(".expand-body");
    if (h && !h.classList.contains("open")) {
      h.classList.add("open");
      b?.classList.add("open");
    }
    sec.scrollIntoView({ behavior: "smooth", block: "start" });
  },

  updateName(val) {
    this._updateNameSilent(val);
    this._checkFieldChanged("businessName");
  },
  updateDesc(val) {
    this._updateDescSilent(val);
    this._checkFieldChanged("businessDesc");
  },
  focusField(id) {
    document.getElementById(id)?.focus();
  },
  autoResize(el) {
    if (el.offsetParent === null) return; // no medir si está oculto
    el.style.height = "auto";
    el.style.height = el.scrollHeight + "px";
  },
  toggleSidebar() {
    const sb = document.querySelector(".sidebar");
    const btn = document.getElementById("sidebarToggle");
    sb?.classList.toggle("collapsed");
    if (btn) btn.textContent = sb?.classList.contains("collapsed") ? "▶" : "◀";
  },

  toggleMobileMenu() {
    document.getElementById("mobileMenu")?.classList.toggle("open");
    document.getElementById("mobileMenuOverlay")?.classList.toggle("show");
  },

  toggleSidebarGroup(header) {
    const body = header.nextElementSibling;
    const isOpen = header.classList.contains("open");
    header.classList.toggle("open", !isOpen);
    body?.classList.toggle("open", !isOpen);
  },

  toggleMobileGroup(header) {
    const body = header.nextElementSibling;
    const isOpen = header.classList.contains("open");
    header.classList.toggle("open", !isOpen);
    body?.classList.toggle("open", !isOpen);
  },

  // ═══════════════════════════════════════════
  //  BOTÓN MÓVIL DRAGGABLE
  // ═══════════════════════════════════════════
  _initDraggableBtn() {
    const btn = document.getElementById("mobileMenuBtn");
    if (!btn) return;

    let isDragging = false,
      hasMoved = false;
    let startX, startY, startLeft, startTop;

    const clampToScreen = () => {
      const currentLeft = parseFloat(btn.style.left);
      const currentTop = parseFloat(btn.style.top);
      if (isNaN(currentLeft) || isNaN(currentTop)) {
        btn.style.left = window.innerWidth - btn.offsetWidth - 16 + "px";
        btn.style.top = window.innerHeight - btn.offsetHeight - 24 + "px";
        return;
      }
      btn.style.left =
        Math.max(
          8,
          Math.min(window.innerWidth - btn.offsetWidth - 8, currentLeft),
        ) + "px";
      btn.style.top =
        Math.max(
          8,
          Math.min(window.innerHeight - btn.offsetHeight - 8, currentTop),
        ) + "px";
      btn.style.right = "auto";
      btn.style.bottom = "auto";
    };

    clampToScreen();
    window.addEventListener("resize", clampToScreen);

    const onStart = (clientX, clientY) => {
      isDragging = true;
      hasMoved = false;
      const rect = btn.getBoundingClientRect();
      startX = clientX;
      startY = clientY;
      startLeft = rect.left;
      startTop = rect.top;
      btn.style.left = startLeft + "px";
      btn.style.right = "auto";
      btn.style.top = startTop + "px";
      btn.style.bottom = "auto";
      btn.style.transition = "none";
    };

    const onMove = (clientX, clientY) => {
      if (!isDragging) return;
      const dx = clientX - startX,
        dy = clientY - startY;
      if (Math.abs(dx) > 5 || Math.abs(dy) > 5) hasMoved = true;
      if (!hasMoved) return;
      btn.style.left =
        Math.max(
          8,
          Math.min(window.innerWidth - btn.offsetWidth - 8, startLeft + dx),
        ) + "px";
      btn.style.top =
        Math.max(
          8,
          Math.min(window.innerHeight - btn.offsetHeight - 8, startTop + dy),
        ) + "px";
    };

    const onEnd = () => {
      if (!isDragging) return;
      isDragging = false;
      btn.style.transition = "left 0.2s ease";
      const rect = btn.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const snapLeft =
        centerX < window.innerWidth / 2
          ? 16
          : window.innerWidth - rect.width - 16;
      btn.style.left = snapLeft + "px";
      btn.style.right = "auto";
    };

    btn.addEventListener(
      "touchstart",
      (e) => {
        const t = e.touches[0];
        onStart(t.clientX, t.clientY);
      },
      { passive: true },
    );
    document.addEventListener(
      "touchmove",
      (e) => {
        const t = e.touches[0];
        onMove(t.clientX, t.clientY);
      },
      { passive: true },
    );
    document.addEventListener("touchend", () => onEnd());
    btn.addEventListener("mousedown", (e) => {
      e.preventDefault();
      onStart(e.clientX, e.clientY);
    });
    document.addEventListener("mousemove", (e) => onMove(e.clientX, e.clientY));
    document.addEventListener("mouseup", () => onEnd());

    btn.addEventListener("click", (e) => {
      if (!hasMoved) {
        e.preventDefault();
        e.stopPropagation();
        this.toggleMobileMenu();
      }
    });
  },
};

// ═══════════════════════════════════════════
//  ARRANQUE
// ═══════════════════════════════════════════
document.addEventListener("DOMContentLoaded", () => PanelPerfil.init());

// ═══════════════════════════════════════════
//  SYNC A IFRAMES
// ═══════════════════════════════════════════
function enviarDatosAFrames() {
  const payload = window.APP_STATE?.tienda;
  if (!payload) return;

  const params = new URLSearchParams(window.location.search);
  const id = params.get("id");
  const localidad = params.get("localidad");

  const message = { type: "DATOS_TIENDA", payload, id, localidad };
  window._datosParaIframe = message;

  document.querySelectorAll("iframe").forEach((frame) => {
    frame.contentWindow?.postMessage(message, window.location.origin);
  });
}

function enviarPatchAFrames(diff) {
  if (!diff || !Object.keys(diff).length) return;
  document.querySelectorAll("iframe").forEach((frame) => {
    frame.contentWindow?.postMessage(
      { type: "PATCH_TIENDA", payload: diff },
      window.location.origin,
    );
  });
}

// ═══════════════════════════════════════════
//  ESCUCHAR MENSAJES DESDE IFRAMES
// ═══════════════════════════════════════════
window.addEventListener("message", (e) => {
  if (e.origin !== window.location.origin) return;

  if (e.data?.type === "VOLVER_PANEL") {
    const iframe = document.getElementById("iframeRecargas");
    if (iframe) iframe.src = "recargas";
  }
  if (e.data?.type === "PEDIR_DATOS_TIENDA") {
    if (window._datosParaIframe) {
      e.source?.postMessage(window._datosParaIframe, window.location.origin);
    }
    enviarServiciosAPublicidad();
  }
  if (e.data?.type === "NUEVO_CLIENTE_FIDELIZACION") {
    if (window.PanelPerfil.activeSection !== "fidelizacion") {
      window.PanelPerfil.showFidelizacionBadge();
    }
    window.PanelPerfil.playNotifSound();
  }
    if (e.data?.tipo === "PEDIR_RECLAMOS_PENDIENTES") {
    window.PanelPerfil._enviarLegalAInicio();
  }
    if (e.data?.type === "INSUMOS_PENDIENTES") {
    window.PanelPerfil.actualizarBadgeInsumos(e.data.creados);
  }
  if (e.data?.type === "RECLAMOS_PENDIENTES") {
    window.PanelPerfil.setLegalBadge(Number(e.data.cantidad) || 0);
  }
  if (e.data?.type === "NUEVA_RESENA") {
    if (window.PanelPerfil.activeSection !== "mispublicaciones") {
      window.PanelPerfil.showResenaBadge();
    }
    window.PanelPerfil.playResenaSound();
  }

  // 👇 nuevo — solo badge, sin audio
  if (e.data?.type === "NUEVO_PEDIDO_VIVO") {
    if (window.PanelPerfil.activeSection !== "pedidos") {
      window.PanelPerfil.showPedidosBadge();
    }
  }
});
// ═══════════════════════════════════════════
//  MODALES GLOBALES (compatibilidad)
// ═══════════════════════════════════════════
function cerrarModal() {
  document.getElementById("modal-renovacion")?.classList.remove("open");
}
