import { setFaviconCircular } from "../favicon/favicon.js";
import { registrarTokenWeb } from "../../notificaciones.js";
import { montarTarjetaFidelizacion } from "../../tarjeta_fidelizacion_desing/tarjeta.js";
import {
  mostrarBienvenidaRegistro,
  completarRegistroPendiente,
} from "../share/registra_bievenida.js";
import { abrirComoLlegar } from "../../modales/modal_google_maps.js";
// ══════════════════════════════════════════
//  PANTALLA: PERFIL NO ENCONTRADO
// ══════════════════════════════════════════
// ═══════════ SIN SELECCIÓN DE TEXTO (arrastrar / mantener presionado) ═══════════
if (!document.getElementById("noSelectStyle")) {
  const s = document.createElement("style");
  s.id = "noSelectStyle";
  s.textContent = `
    html, body, body *{
      -webkit-user-select:none; user-select:none;
      -webkit-touch-callout:none;            /* iOS: sin menú de copiar al mantener */
      -webkit-tap-highlight-color:transparent;
    }
    /* Solo donde el usuario necesita escribir */
    input, textarea, [contenteditable="true"]{
      -webkit-user-select:text; user-select:text;
      -webkit-touch-callout:default;
    }
    img, svg{ -webkit-user-drag:none; user-drag:none; }
  `;
  document.head.appendChild(s);
}

// Respaldo para Android: evita el menú contextual al mantener presionado
document.addEventListener("contextmenu", (e) => {
  if (e.target.closest?.("input, textarea, [contenteditable='true']")) return;
  e.preventDefault();
});
// Evita que se inicie una selección arrastrando fuera de los campos
document.addEventListener("selectstart", (e) => {
  const t = e.target.nodeType === 1 ? e.target : e.target.parentElement;
  if (t?.closest?.("input, textarea, [contenteditable='true']")) return;
  e.preventDefault();
});
// ═══════════ EMOJI → IMAGEN (automático) ═══════════
let _cartaSelNombre = null;
const ICON_BASE = "/img/iconos_perfil/";
const EMOJI_MAP = {
  "🎁": "caja_regalo.webp",
  "➕": "flowwe_icon.png",
  "✅": "sigueindo_icon.webp",
  "🔥": "fuego_icon.png",
  "⭐": "estrella_icon.webp",
  "🌿": "ambiente_icon.webp",
  "📖": "libro.webp",
  "💳": "metodo_pago.webp",
  "🚚": "camion.webp",
  "⚠️": "alerta_icon.png",
  "🛒": "carrito_3d.png",
  "📤": "compartir_icon.png",
  "🏷️": "categorias_icon.png",
  "🔹": "punto_verde_icon.webp",
  "🛋️": "sofa.webp",
  "🎨": "paleta.webp",
  "❌": "cruz.webp",
  "⏳": "reloj_arena.webp",
  "⏱️": "cronometro.webp",
  "👋": "saludo_icon.png",
  "📋": "copiar_icon.png",
  "🔔": "campana_icon.png",
  "♾️": "punto_verde_icon.png",
  "💬": "mensaje.webp",
  "🗓️": "calendario.webp",
  "🛍️": "bolsa.webp",
  "🔒": "candado.webp",
  "👀": "ojos.webp",
  "📷": "camara.webp",
  "🚻": "banos.webp",
  "📶": "wifi.webp",
  "🅿️": "parking.webp",
  "🔌": "enchufe.webp",
  "❄️": "aire.webp",
  "🐾": "mascota.webp",
  "🏢": "edificio.webp",
  "👶": "bebe.webp",
  "🎮": "juegos.webp",
};

// Normaliza quitando el selector de variación (FE0F) para que "⚠" y "⚠️" coincidan
const _norm = (e) => e.replace(/\uFE0F/g, "");
const _MAP = Object.fromEntries(
  Object.entries(EMOJI_MAP).map(([k, v]) => [_norm(k), v]),
);
const _EMOJI_RE = new RegExp(
  "(" +
  Object.keys(_MAP)
    .sort((a, b) => b.length - a.length)
    .map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|") +
  ")\\uFE0F?",
  "g",
);

const _SKIP = new Set(["SCRIPT", "STYLE", "TEXTAREA", "INPUT", "NOSCRIPT"]);
const _BAD_ICONS = new Set();

function _swapTextNode(node) {
  const txt = node.nodeValue;
  if (!txt || !_EMOJI_RE.test(txt)) return;
  _EMOJI_RE.lastIndex = 0;

  const frag = document.createDocumentFragment();
  let last = 0,
    m,
    changed = false;
  while ((m = _EMOJI_RE.exec(txt))) {
    const emoji = m[1];
    const key = _norm(emoji);
    if (_BAD_ICONS.has(key)) continue;

    if (m.index > last) frag.append(txt.slice(last, m.index));
    const img = document.createElement("img");
    img.alt = emoji;
    img.className = "geinz-ico";
    img.draggable = false;
    img.onerror = () => {
      _BAD_ICONS.add(key);
      img.replaceWith(document.createTextNode(emoji));
    };
    img.src = ICON_BASE + _MAP[key];
    frag.append(img);
    last = m.index + m[0].length;
    changed = true;
  }
  if (!changed) return;
  if (last < txt.length) frag.append(txt.slice(last));
  node.replaceWith(frag);
}

function reemplazarEmojis(root) {
  if (!root) return;
  if (root.nodeType === 3) {
    if (!_SKIP.has(root.parentNode?.nodeName)) _swapTextNode(root);
    return;
  }
  if (root.nodeType !== 1 || _SKIP.has(root.nodeName)) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) =>
      _SKIP.has(n.parentNode?.nodeName)
        ? NodeFilter.FILTER_REJECT
        : NodeFilter.FILTER_ACCEPT,
  });
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach(_swapTextNode);
}

// CSS: se comporta como un emoji (toma el tamaño de la letra)
if (!document.getElementById("geinzIcoStyle")) {
  const s = document.createElement("style");
  s.id = "geinzIcoStyle";
  s.textContent = `
      .geinz-ico{display:inline-block;width:1.15em;height:1.15em;object-fit:contain;
        vertical-align:-0.2em;flex-shrink:0;pointer-events:none;user-select:none;}
    `;
  document.head.appendChild(s);
}

// Primera pasada + vigilar todo lo que se cree/cambie después
reemplazarEmojis(document.body);
new MutationObserver((muts) => {
  for (const m of muts) {
    if (m.type === "characterData") reemplazarEmojis(m.target);
    else m.addedNodes.forEach((n) => reemplazarEmojis(n));
  }
}).observe(document.body, {
  childList: true,
  subtree: true,
  characterData: true,
});

let _heroFlipBound = false;
let _heroFlipToggle = null;
let _currentUid = null; // NUEVO
let _fidelizacionActiva = false;
let _bannerShown = false;
let _bienvenidaMostrada = false;
let _fidelizacionMensajeInactivo =
  "Este negocio no tiene el programa de fidelización activo por el momento.";

function capitalizarPrimeraLetra(texto) {
  if (!texto) return "";
  const t = String(texto).trim().toLowerCase();
  return t.charAt(0).toUpperCase() + t.slice(1);
}
function escapeHtml(str) {
  if (str === null || str === undefined) return "";
  return String(str).replace(/[&<>"']/g, (m) => {
    switch (m) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      case "'":
        return "&#39;";
      default:
        return m;
    }
  });
}
let _reservasActivas = false;
let _reservaFloatData = null;
let _reservaFloatUnsub = null;

function showNotFoundScreen(message = "") {
  hideBizLoader();
  document.body.innerHTML = "";
  document.body.style.cssText = `
      margin: 0;
      padding: 0;
      background: radial-gradient(circle at 20% 30%, #0a0418, #000000);
      min-height: 100vh;
      font-family: 'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, sans-serif;
      display: flex;
      align-items: center;
      justify-content: center;
      position: relative;
    `;

  // Obtener alias desde la URL
  // Obtener alias desde la URL
  const aliasAttempted = window.location.pathname.split("/perfil/")[1] || "";
  const cleanAlias = aliasAttempted
    ? decodeURIComponent(aliasAttempted).split(/[?#]/)[0]
    : "";

  const escapedAlias = escapeHtml(cleanAlias);

  const escapedMessage = escapeHtml(message);

  const errorDescription = escapedAlias
    ? `El perfil <strong style="color:#c084fc;">/${escapedAlias}</strong> no existe o fue eliminado.`
    : "El negocio o perfil que buscas no existe o fue eliminado.";

  const extraMessage = escapedMessage
    ? `<div style="margin-top: 1rem; font-size: 0.85rem; background: rgba(139, 92, 246, 0.12); backdrop-filter: blur(4px); padding: 0.6rem 1rem; border-radius: 2rem; color: #d9c6ff;">${escapedMessage}</div>`
    : "";

  const html = `
      <div style="max-width: 520px; width: 90%; margin: 1rem; z-index: 2;">
        <!-- Card principal con efecto glass + borde morado -->
        <div style="background: rgba(8, 5, 20, 0.75); backdrop-filter: blur(12px); border-radius: 3rem; border: 1px solid rgba(139, 92, 246, 0.35); box-shadow: 0 25px 45px -12px rgba(0, 0, 0, 0.7), 0 0 0 1px rgba(139, 92, 246, 0.1); padding: 2.2rem 1.8rem; text-align: center; transition: transform 0.25s ease;">
          
          <!-- Icono animado sutil -->
                  <!-- 404 con gradiente morado -->
          <h1 style="font-size: 4.2rem; font-weight: 800; margin: 0 0 0.2rem 0; background: linear-gradient(135deg, #e9d5ff, #c084fc, #8b5cf6); background-clip: text; -webkit-background-clip: text; color: transparent; letter-spacing: -0.02em;">404</h1>
          
          <p style="font-size: 1.6rem; font-weight: 600; margin: 0 0 0.5rem 0; color: #f3e8ff;">Perfil no encontrado</p>
          
          <div style="font-size: 0.95rem; color: #c4b5fd; line-height: 1.5; margin: 1.2rem 0 0; border-top: 1px solid rgba(139, 92, 246, 0.25); padding-top: 1.2rem;">
            ${errorDescription}
            <div style="font-size: 0.8rem; color: #a78bfa; margin-top: 0.5rem;">🔗 El enlace puede estar desactualizado o el contenido fue removido</div>
          </div>
          
          ${extraMessage}
          
          <!-- Botón único sin "volver" -->
          <div style="margin: 2rem 0 0.8rem;">
            <a href="https://geinztech.com" class="geinz-purple-btn" style="display: inline-block; padding: 0.85rem 2rem; background: linear-gradient(100deg, #8b5cf6, #6d28d9); border-radius: 60px; color: white; font-weight: 600; text-decoration: none; font-size: 0.95rem; letter-spacing: 0.3px; box-shadow: 0 6px 14px -4px rgba(109, 40, 217, 0.5); transition: all 0.2s ease; border: none; cursor: pointer;">Explorar Geinz</a>
          </div>
          
          <p style="font-size: 0.7rem; color: #6b4e9e; margin: 0.8rem 0 0;">✨ ¿Buscas algo específico? Revisa la URL o regresa al inicio</p>
        </div>
      </div>

      <!-- Partículas o decoración de fondo con morado -->
      <div style="position: fixed; bottom: 0; left: 0; width: 100%; height: 100%; pointer-events: none; z-index: 1;">
        <div style="position: absolute; top: 15%; left: -10%; width: 300px; height: 300px; background: #7c3aed; filter: blur(100px); opacity: 0.2; border-radius: 50%;"></div>
        <div style="position: absolute; bottom: 10%; right: -5%; width: 250px; height: 250px; background: #a855f7; filter: blur(90px); opacity: 0.15; border-radius: 50%;"></div>
        <div style="position: absolute; top: 60%; left: 20%; width: 180px; height: 180px; background: #4c1d95; filter: blur(80px); opacity: 0.2; border-radius: 50%;"></div>
      </div>

      <style>
        .geinz-purple-btn:hover {
          transform: scale(1.02);
          background: linear-gradient(100deg, #a67cff, #7c3aed);
          box-shadow: 0 8px 20px -6px #7c3aed;
        }
        @keyframes fadeSlideUp {
          0% { opacity: 0; transform: translateY(12px); }
          100% { opacity: 1; transform: translateY(0); }
        }
        body > div:first-child {
          animation: fadeSlideUp 0.5s ease-out;
        }
      </style>
    `;

  document.body.innerHTML = html;
}
function getDominantColor(imgEl) {
  return new Promise((resolve) => {
    const canvas = document.createElement("canvas");
    const SIZE = 100;
    canvas.width = SIZE;
    canvas.height = SIZE;
    const ctx = canvas.getContext("2d");

    const tryExtract = () => {
      try {
        ctx.drawImage(imgEl, 0, 0, SIZE, SIZE);
        const data = ctx.getImageData(0, 0, SIZE, SIZE).data;
        const buckets = {};

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i],
            g = data[i + 1],
            b = data[i + 2],
            a = data[i + 3];
          if (a < 128) continue;

          const rn = r / 255,
            gn = g / 255,
            bn = b / 255;
          const max = Math.max(rn, gn, bn),
            min = Math.min(rn, gn, bn);
          const l = (max + min) / 2;
          const s =
            max === min
              ? 0
              : l > 0.5
                ? (max - min) / (2 - max - min)
                : (max - min) / (max + min);

          if (l > 0.72) continue; // blanco y colores claros (bajado de 0.92)
          if (l < 0.1) continue; // negro
          if (s < 0.28) continue;

          // Cubo más grande = menos fragmentación
          // Naranja y verde caen en cubos distintos
          const br = r >> 4,
            bg = g >> 4,
            bb = b >> 4;
          const key = `${br},${bg},${bb}`;
          if (!buckets[key]) buckets[key] = { count: 0, r: 0, g: 0, b: 0 };

          // Peso por área pura — sin bonus de saturación
          buckets[key].count++;
          buckets[key].r += r;
          buckets[key].g += g;
          buckets[key].b += b;
        }

        const sorted = Object.values(buckets).sort((a, b) => b.count - a.count);
        if (!sorted.length) {
          resolve(null);
          return;
        }

        const top = sorted[0];
        resolve({
          r: Math.round(top.r / top.count),
          g: Math.round(top.g / top.count),
          b: Math.round(top.b / top.count),
        });
      } catch (e) {
        console.warn("getDominantColor CORS:", e.message);
        resolve(null);
      }
    };

    if (imgEl.complete && imgEl.naturalWidth > 0) tryExtract();
    else {
      imgEl.onload = tryExtract;
      imgEl.onerror = () => resolve(null);
    }
  });
}

/**
 * Aplica { r, g, b } a todas las variables CSS --dr, --dg, --db
 * con una transición suave en el body.
 */
function applyDominantColor({ r, g, b }) {
  const root = document.documentElement;
  root.style.setProperty("--dr", r);
  root.style.setProperty("--dg", g);
  root.style.setProperty("--db", b);

  // Actualizar el blob de fondo del hero directamente
  const heroBlobBg = document.getElementById("heroBlobBg");
  if (heroBlobBg) {
    heroBlobBg.style.background = `rgba(${r},${g},${b},0.2)`;
  }

  // CTA gradients
  const ctaGradient = document.getElementById("ctaGradient");
  if (ctaGradient) {
    ctaGradient.style.background = `linear-gradient(135deg, rgba(${r},${g},${b},.55) 0%, #0a0010 60%, #000 100%)`;
  }
  const ctaGlow = document.getElementById("ctaGlow");
  if (ctaGlow) {
    ctaGlow.style.background = `rgba(${r},${g},${b},.3)`;
  }
}
let _brandAng = 135;
/** Marca actual del perfil, leída de las variables CSS ya aplicadas (0 consultas) */
function marcaActual() {
  const cs = getComputedStyle(document.documentElement);
  const n = (v) => parseInt(cs.getPropertyValue(v), 10);
  const r = n("--dr"),
    g = n("--dg"),
    b = n("--db");
  if ([r, g, b].some(Number.isNaN)) return null;
  const r2 = n("--d2r"),
    g2 = n("--d2g"),
    b2 = n("--d2b");
  const c2 = [r2, g2, b2].some(Number.isNaN) ? null : { r: r2, g: g2, b: b2 };
  return { c1: { r, g, b }, c2, ang: _brandAng };
}
/** Aplica color 1 + (opcional) color 2 como degradado en todo el perfil */
function aplicarMarca(cm) {
  const c1 = { r: cm.r, g: cm.g, b: cm.b };
  const g = cm.degradado;
  const c2 =
    g?.activo === true && g.r != null ? { r: g.r, g: g.g, b: g.b } : null;
  applyDominantColor(c1);
  aplicarDegradado(c1, c2, Number(g?.angulo) || 135);
}
function aplicarDegradado(c1, c2, ang = 135) {
  _brandAng = c2 ? ang : 135;
  const root = document.documentElement;
  let st = document.getElementById("brandGradStyle");

  if (!c2) {
    ["--d2r", "--d2g", "--d2b", "--brand-grad"].forEach((v) =>
      root.style.removeProperty(v),
    );
    st?.remove();
    return;
  }

  root.style.setProperty("--d2r", c2.r);
  root.style.setProperty("--d2g", c2.g);
  root.style.setProperty("--d2b", c2.b);
  root.style.setProperty(
    "--brand-grad",
    `linear-gradient(${ang}deg, rgb(${c1.r},${c1.g},${c1.b}), rgb(${c2.r},${c2.g},${c2.b}))`,
  );

  // Fondos decorativos que applyDominantColor pinta con un solo color
  const blob = document.getElementById("heroBlobBg");
  if (blob)
    blob.style.background = `linear-gradient(${ang}deg, rgba(${c1.r},${c1.g},${c1.b},.28), rgba(${c2.r},${c2.g},${c2.b},.28))`;
  const grad = document.getElementById("ctaGradient");
  if (grad)
    grad.style.background = `linear-gradient(135deg, rgba(${c1.r},${c1.g},${c1.b},.55) 0%, rgba(${c2.r},${c2.g},${c2.b},.4) 55%, #000 100%)`;
  const glow = document.getElementById("ctaGlow");
  if (glow) glow.style.background = `rgba(${c2.r},${c2.g},${c2.b},.3)`;

  if (!st) {
    st = document.createElement("style");
    st.id = "brandGradStyle";

    document.head.appendChild(st);
  }
  st.textContent = `
      .btn-primary, .follow-btn.following, .reviews-cta-btn, .mesas-multi-btn,
      .mesa-reserva-submit, .login-prompt-btn-primary, .pcp-btn-go, .up-btn,
      .perfil-cart-float-btn, .mesa-reserva-float-btn,
      .reviews-filter-chip.active, .pv-chip.active, .carta-filter-chip.active,
      .review-avatar, .wl-user-avatar, .share-opt-ico[style*="--dr"] {
        background: var(--brand-grad) !important;
      }
      .promo-icon-share, .promo-icon-share-circle,
      .promo-card-price, .promo-active-price-badge {
        background: var(--brand-grad) !important;
      }
    `;
}
/**
 * Fallback: color derivado del nombre (cuando el logo no carga o
 * no se puede leer por CORS).
 */
function colorFromName(name) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash << 5) - hash + name.charCodeAt(i);
    hash |= 0;
  }
  const hue = Math.abs(hash % 360);
  // Convertir HSL → RGB (saturación fija 65%, luminosidad 55%)
  const s = 0.65,
    l = 0.55;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0,
    g = 0,
    b = 0;
  if (hue < 60) {
    r = c;
    g = x;
    b = 0;
  } else if (hue < 120) {
    r = x;
    g = c;
    b = 0;
  } else if (hue < 180) {
    r = 0;
    g = c;
    b = x;
  } else if (hue < 240) {
    r = 0;
    g = x;
    b = c;
  } else if (hue < 300) {
    r = x;
    g = 0;
    b = c;
  } else {
    r = c;
    g = 0;
    b = x;
  }
  return {
    r: Math.round((r + m) * 255),
    g: Math.round((g + m) * 255),
    b: Math.round((b + m) * 255),
  };
}

// ── Nuevo CSS (agrégalo junto a LOGIN_PROMPT_CSS) ──
const LOGOUT_OVERLAY_CSS = `
  .logout-overlay{
    position:fixed;inset:0;z-index:10010;
    background:rgba(3,3,3,.92);
    backdrop-filter:blur(10px);
    display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;
    opacity:0;visibility:hidden;
    transition:opacity .35s ease, visibility .35s ease;
  }
  .logout-overlay.open{opacity:1;visibility:visible;}
  .logout-spinner{
    width:42px;height:42px;border-radius:50%;
    border:3px solid rgba(var(--dr),var(--dg),var(--db),.25);
    border-top-color:rgba(var(--dr),var(--dg),var(--db),.95);
    animation:logout-spin .8s linear infinite;
  }
  @keyframes logout-spin{to{transform:rotate(360deg);}}
  .logout-overlay .logout-text{color:#fff;font-size:13.5px;font-weight:600;letter-spacing:.02em;}
  `;

function injectLogoutOverlayStyles() {
  if (document.getElementById("logoutOverlayStyle")) return;
  const style = document.createElement("style");
  style.id = "logoutOverlayStyle";
  style.textContent = LOGOUT_OVERLAY_CSS;
  document.head.appendChild(style);
}

function mostrarLogoutOverlay() {
  injectLogoutOverlayStyles();
  let overlay = document.getElementById("logoutOverlay");
  if (!overlay) {
    overlay = document.createElement("div");
    overlay.id = "logoutOverlay";
    overlay.className = "logout-overlay";
    overlay.innerHTML = `<div class="logout-spinner"></div><div class="logout-text">Cerrando sesión…</div>`;
    document.body.appendChild(overlay);
  }
  requestAnimationFrame(() => overlay.classList.add("open"));
}
function formato12h(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  const periodo = h >= 12 ? "PM" : "AM";
  let h12 = h % 12;
  if (h12 === 0) h12 = 12;
  return `${h12}:${String(m).padStart(2, "0")} ${periodo}`;
}

// ══════════════════════════════════════════
//  LOADER
// ══════════════════════════════════════════
const LOADER_CSS = `
      .geinz-loader {
          position: fixed;
          inset: 0;
          z-index: 9999;
          background: #030303;
          display: flex;
          flex-direction: column;
          overflow-y: auto;
          padding: 20px 16px 40px;
      }
      /* Contenedor principal del contenido simulado */
      .sk-container {
          max-width: 1400px;
          margin: 0 auto;
          width: 100%;
      }
      /* Hero skeleton (logo + texto) */
      .sk-hero {
          display: flex;
          flex-direction: column;
          gap: 24px;
          margin-bottom: 48px;
      }
      @media (min-width: 1024px) {
          .sk-hero {
              flex-direction: row;
              align-items: center;
              justify-content: space-between;
          }
          .sk-hero-left {
              flex: 1;
          }
          .sk-hero-right {
              flex: 0.9;
          }
      }
      .sk-title {
          height: 68px;
          width: 80%;
          border-radius: 20px;
          background: #121212;
          margin-bottom: 24px;
      }
      .sk-status {
          height: 48px;
          width: 160px;
          border-radius: 40px;
          background: #121212;
          margin-bottom: 28px;
      }
      .sk-tags {
          display: flex;
          gap: 12px;
          flex-wrap: wrap;
          margin-bottom: 32px;
      }
      .sk-tag {
          height: 42px;
          width: 100px;
          border-radius: 40px;
          background: #121212;
      }
      .sk-desc {
          height: 100px;
          width: 100%;
          border-radius: 28px;
          background: #121212;
          margin-bottom: 32px;
      }
      .sk-buttons {
          display: flex;
          gap: 16px;
          flex-wrap: wrap;
      }
      .sk-btn {
          height: 56px;
          width: 160px;
          border-radius: 28px;
          background: #121212;
      }
      .sk-hero-right .sk-image {
          width: 100%;
          height: 320px;
          border-radius: 32px;
          background: #121212;
      }
      /* Secciones skeleton */
      .sk-section {
          margin-bottom: 48px;
      }
      .sk-section-header {
          height: 32px;
          width: 200px;
          border-radius: 20px;
          background: #121212;
          margin-bottom: 24px;
      }
      .sk-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
          gap: 20px;
      }
      .sk-card {
          height: 220px;
          border-radius: 28px;
          background: #121212;
      }
      /* Ajustes desktop */
      @media (min-width: 768px) {
          .sk-grid {
              grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
          }
          .sk-card {
              height: 300px;
          }
          .sk-hero-right .sk-image {
              height: 460px;
          }
          .sk-title {
              height: 88px;
          }
      }
      @media (min-width: 1200px) {
          .sk-grid {
              grid-template-columns: repeat(3, 1fr);
          }
          .sk-card {
              height: 360px;
          }
      }
      /* Efecto shimmer moderno */
      .sk-title, .sk-status, .sk-tag, .sk-desc, .sk-btn, .sk-image, .sk-section-header, .sk-card {
          position: relative;
          overflow: hidden;
          background: #141414;
      }
      .sk-title::after, .sk-status::after, .sk-tag::after, .sk-desc::after, 
      .sk-btn::after, .sk-image::after, .sk-section-header::after, .sk-card::after {
          content: '';
          position: absolute;
          inset: 0;
          background: linear-gradient(
              90deg,
              transparent 0%,
              rgba(255, 255, 255, 0.04) 40%,
              rgba(255, 255, 255, 0.08) 50%,
              rgba(255, 255, 255, 0.04) 60%,
              transparent 100%
          );
          background-size: 200% 100%;
          animation: sk-shimmer 1.8s infinite;
      }
      @keyframes sk-shimmer {
          0% { background-position: 200% 0; }
          100% { background-position: -200% 0; }
      }
      /* Ocultar loader con animación */
      .geinz-loader.hide {
          opacity: 0;
          transition: opacity 0.4s ease;
          pointer-events: none;
      }
  `;

function hideBizLoader() {
  const loader = document.getElementById("geinzLoader");
  document.documentElement.classList.remove("geinz-loading");
  if (loader) {
    loader.classList.add("hide");
    setTimeout(() => loader.remove(), 420);
  }
}

import {
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  serverTimestamp,
  onSnapshot,
  collection,
  getDocs,
  query,
  where,
  limit,
  orderBy,
  startAfter,
  increment,
  updateDoc,
  getAggregateFromServer,
  sum,
  count,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import {
  ref as storageRef,
  uploadBytes,
  getDownloadURL,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-storage.js";
import { db, auth, storage } from "../db/db.js";
import { getApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import {
  getFunctions,
  httpsCallable,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-functions.js";

// Cloud Functions v2 (misma región que en functions/index.js)
const _functions = getFunctions(getApp(), "southamerica-east1");
async function cf(nombre, data) {
  const r = await httpsCallable(_functions, nombre)(data);
  return r.data;
}
const _msgErr = (e, def) =>
  e?.code?.startsWith("functions/") && e.message ? e.message : def;
import {
  tiendaDoc,
  tiendaCol,
  tiendaSubCol,
  tiendaSubDoc,
  data_user_logeado,
  tiendaServiciosDoc,
  clienteHistorialCol,
  setUbicacion,
  registradoDoc,
  tiendaDescuentosCol, // ← nuevo
} from "../rutas/rutas.js";
import {
  onAuthStateChanged,
  signInWithCustomToken,
  signOut,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
const AUTH_ORIGIN = "https://geinztech.com";
let _dominioRegistrado = false;
let _loginVolver = null;

// ═══ WHITE LABEL: detecta si el dominio es propio de Geinz o personalizado ═══
const _hostname = window.location.hostname;
const _esDominioPersonalizado =
  _hostname !== "geinztech.com" && _hostname !== "www.geinztech.com";
const _baseShareUrl = _esDominioPersonalizado
  ? `https://${_hostname}`
  : "https://geinztech.com";
function rutaNegocio(sufijo, alias) {
  if (_esDominioPersonalizado) return `/${sufijo}`;
  if (alias)
    return `https://geinztech.com/perfil/${encodeURIComponent(alias)}/${sufijo}`;
  return null;
}
// URL base del perfil: dominio propio → "/" ; geinz → "/perfil/alias"
function urlPerfilCompartir(alias) {
  if (_esDominioPersonalizado) return `${_baseShareUrl}`;
  if (alias) return `${_baseShareUrl}/perfil/${encodeURIComponent(alias)}`;
  return null;
}
// URL para compartir la carta digital (termina en -carta)
function urlCompartirCarta(alias) {
  if (_esDominioPersonalizado) return `${_baseShareUrl}/-carta`;
  if (alias)
    return `${_baseShareUrl}/perfil/${encodeURIComponent(alias)}-carta`;
  return null;
}

// URL a la que vuelve el usuario después del login (reabre el diálogo de registro)
function urlVolverRegistro() {
  if (_esDominioPersonalizado) return `${window.location.origin}/-registro`;
  const a = _params.alias || _bizAliasKey;
  return a
    ? `${window.location.origin}/perfil/${encodeURIComponent(a)}-registro`
    : window.location.href.split("#")[0];
}
// URL para compartir una promo (activa o normal) → lleva al carrito con la oferta
function urlCompartirPromo(alias, promoId, { activa = false } = {}) {
  const base = _esDominioPersonalizado
    ? `${_baseShareUrl}/carrito`
    : alias
      ? `${_baseShareUrl}/perfil/${encodeURIComponent(alias)}/carrito-oferta`
      : null;
  if (!base) return null;
  const id = activa ? `activa_${promoId}` : promoId;
  return `${base}?oferta=${encodeURIComponent(id)}&v=1`;
}
// ══════════ NAVEGACIÓN RÁPIDA ══════════
function mostrarNavOverlay() {
  injectLogoutOverlayStyles();
  let ov = document.getElementById("navOverlay");
  if (!ov) {
    ov = document.createElement("div");
    ov.id = "navOverlay";
    ov.className = "logout-overlay";
    ov.innerHTML = `<div class="logout-spinner"></div><div class="logout-text">Cargando…</div>`;
    document.body.appendChild(ov);
  }
  requestAnimationFrame(() => ov.classList.add("open"));
}

function irRapido(url) {
  mostrarNavOverlay();
  window.location.href = url;
}

const _prefetched = new Set();
function prefetchUrl(url) {
  if (!url || _prefetched.has(url)) return;
  _prefetched.add(url);
  const l = document.createElement("link");
  l.rel = "prefetch";
  l.href = url;
  document.head.appendChild(l);
}

// Cualquier <a data-nav> navega con overlay inmediato + prefetch al acercarse
document.addEventListener("click", (e) => {
  const a = e.target.closest?.("a[data-nav]");
  if (!a || e.ctrlKey || e.metaKey || e.shiftKey || a.target === "_blank")
    return;
  e.preventDefault();
  irRapido(a.href);
});
["pointerover", "touchstart"].forEach((ev) =>
  document.addEventListener(
    ev,
    (e) => {
      const a = e.target.closest?.("a[data-nav]");
      if (a) prefetchUrl(a.href);
    },
    { capture: true, passive: true },
  ),
);

// Si el usuario vuelve con "atrás", quita el overlay
window.addEventListener("pageshow", () =>
  document.getElementById("navOverlay")?.classList.remove("open"),
);
// ═══ Progreso mientras se prepara el diálogo de bienvenida ═══
const REG_PROGRESS_CSS = `
  .reg-prog{position:fixed;inset:0;z-index:10050;background:#030303;display:flex;flex-direction:column;
    align-items:center;justify-content:center;gap:16px;opacity:1;transition:opacity .4s ease;}
  .reg-prog.hide{opacity:0;pointer-events:none;}
  .reg-prog-text{color:#fff;font-size:13.5px;font-weight:600;letter-spacing:.02em;}
  .reg-prog-bar{width:min(260px,70vw);height:5px;border-radius:99px;background:rgba(255,255,255,.1);overflow:hidden;}
  .reg-prog-fill{height:100%;width:0;border-radius:inherit;
    background:linear-gradient(90deg,rgba(var(--dr),var(--dg),var(--db),.95),rgba(var(--dr),var(--dg),var(--db),.5));
    transition:width .5s cubic-bezier(.22,.85,.32,1);}
`;
let _regProgTimer = null;

function mostrarProgresoRegistro(texto = "Preparando tu bienvenida…") {
  if (document.getElementById("regProg")) return;
  if (!document.getElementById("regProgStyle")) {
    const st = document.createElement("style");
    st.id = "regProgStyle";
    st.textContent = REG_PROGRESS_CSS;
    document.head.appendChild(st);
  }
  const ov = document.createElement("div");
  ov.id = "regProg";
  ov.className = "reg-prog";
  ov.innerHTML = `<div class="reg-prog-text">${texto}</div>
    <div class="reg-prog-bar"><div class="reg-prog-fill" id="regProgFill"></div></div>`;
  document.body.appendChild(ov);

  // avanza hasta 90% y espera; se completa al ocultar
  let p = 8;
  const fill = ov.querySelector("#regProgFill");
  requestAnimationFrame(() => (fill.style.width = p + "%"));
  _regProgTimer = setInterval(() => {
    p = Math.min(90, p + (90 - p) * 0.18);
    fill.style.width = p + "%";
  }, 350);
  setTimeout(ocultarProgresoRegistro, 10000); // seguro anti-bloqueo
}

function ocultarProgresoRegistro() {
  const ov = document.getElementById("regProg");
  if (!ov) return;
  clearInterval(_regProgTimer);
  const fill = ov.querySelector("#regProgFill");
  if (fill) fill.style.width = "100%";
  setTimeout(() => {
    ov.classList.add("hide");
    setTimeout(() => ov.remove(), 420);
  }, 250);
}
// Va directo al login, sin abrir el diálogo intermedio
function irALoginDirecto(volverA = null) {
  const volver = volverA || window.location.href.split("#")[0];
  mostrarNavOverlay(); // feedback inmediato, sin pantalla muerta

  if (_dominioRegistrado) {
    _loginVolver = volver;
    abrirLoginPopup(true); // replace: el perfil no queda en la pila
    return;
  }
  // geinztech.com
  window.location.replace(
    `/logindata/login.html?volver=${encodeURIComponent(volver)}`,
  );
}
function abrirLoginPopup(replaceHist = false) {
  const root = document.documentElement.style;
  const r = root.getPropertyValue("--dr").trim();
  const g = root.getPropertyValue("--dg").trim();
  const b = root.getPropertyValue("--db").trim();
  const rgb = r && g && b ? `${r},${g},${b}` : "139,92,246";

  const u = new URL(`${AUTH_ORIGIN}/auth-popup.html`);
  u.searchParams.set("o", window.location.origin);
  u.searchParams.set("r", _loginVolver || window.location.href.split("#")[0]);
  u.searchParams.set("n", _bizNombre || "");
  if (_bizLogoUrl) u.searchParams.set("l", _bizLogoUrl);
  u.searchParams.set("c", rgb);
  if (replaceHist) window.location.replace(u.toString());
  else window.location.href = u.toString();
}
// Botón "Cerrar sesión": solo dominio personalizado + usuario logueado
const WL_USER_HEADER_CSS = `
  .wl-user-wrap{ position:relative; flex:none; }
  .wl-user-btn{
    width:44px; height:44px; padding:0; border-radius:50%; cursor:pointer;
    display:grid; place-items:center; background:rgba(20,12,12,.55);
    border:1px solid rgba(255,255,255,.14); -webkit-tap-highlight-color:transparent;
    transition:transform .12s ease, box-shadow .2s ease;
  }
  .wl-user-btn:active{ transform:scale(.94); }
  .wl-user-btn[aria-expanded="true"]{ box-shadow:0 0 0 3px rgba(var(--dr),var(--dg),var(--db),.45); }
  .wl-user-avatar{
    width:34px; height:34px; border-radius:50%; overflow:hidden;
    display:flex; align-items:center; justify-content:center;
    font-weight:800; font-size:14px; color:#fff;
    background:linear-gradient(135deg,rgba(var(--dr),var(--dg),var(--db),.95),rgba(var(--dr),var(--dg),var(--db),.55));
  }
  .wl-user-avatar img{ width:100%; height:100%; object-fit:cover; display:block; }
  .wl-user-menu{
    position:absolute; top:calc(100% + 10px); left:0; z-index:9600; width:240px;
    padding:8px; border-radius:20px; color:#FBF4EF;
    background:rgba(23,14,13,.92); -webkit-backdrop-filter:blur(20px) saturate(160%); backdrop-filter:blur(20px) saturate(160%);
    border:1px solid rgba(255,255,255,.12);
    box-shadow:0 18px 40px -12px rgba(0,0,0,.6);
    transform-origin:top left; animation:wl-menu-in .18s ease both;
  }
  .wl-user-menu[hidden]{ display:none; }
  @keyframes wl-menu-in{ from{opacity:0;transform:scale(.94);} to{opacity:1;transform:scale(1);} }
  .wl-user-menu-head{ padding:10px 12px 12px; border-bottom:1px solid rgba(255,255,255,.08); margin-bottom:6px; }
  .wl-user-hello{ font-size:15px; font-weight:800; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .wl-user-sub{ font-size:12px; color:#C9B5AC; margin-top:2px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .wl-user-item{
    width:100%; display:flex; align-items:center; gap:10px; padding:12px; border:0; border-radius:12px;
    background:transparent; color:inherit; font:600 14px Inter,sans-serif; text-align:left; cursor:pointer;
  }
  .wl-user-item:hover, .wl-user-item:focus-visible{ background:rgba(255,255,255,.07); outline:none; }
  .wl-user-item:active{ transform:scale(.98); }
  .wl-user-salir{ color:#FF8A80; }
  html[data-tema="claro"] .wl-user-menu{ color:#1A1212; background:rgba(255,255,255,.95); border-color:#ECE4E0; box-shadow:0 18px 40px -14px rgba(26,18,18,.25); }
  html[data-tema="claro"] .wl-user-menu-head{ border-bottom-color:#ECE4E0; }
  html[data-tema="claro"] .wl-user-sub{ color:#5E504B; }
  html[data-tema="claro"] .wl-user-item:hover{ background:#F3EEEB; }
  html[data-tema="claro"] .wl-user-salir{ color:#C62828; }
  html.pf-con-usuario .pf-topbar .pf-pill{ display:none; }
  .pf-top-pc .wl-user-btn{ background:var(--s2,rgba(255,255,255,.08)); border-color:var(--b1,rgba(255,255,255,.12)); }
  .pf-top-pc .wl-user-menu{ top:calc(100% + 14px); }
  .pf-top-pc:has(.wl-user-wrap){ position:relative; z-index:60; }
  @media (prefers-reduced-motion:reduce){ .wl-user-menu{ animation:none; } }
  `;
function injectUserHeaderStyles() {
  if (document.getElementById("wlUserHeaderStyle")) return;
  const st = document.createElement("style");
  st.id = "wlUserHeaderStyle";
  st.textContent = WL_USER_HEADER_CSS;
  document.head.appendChild(st);
}

async function actualizarHeaderUsuario(user) {
  // El saludo ya no es una barra: es el avatar del usuario en la barra de
  // arriba (en lugar del logo del negocio) y abre un menú con sus accesos.
  document.getElementById("wlUserHeader")?.remove();
  let btn = document.getElementById("wlUserBtn");

  if (!_esDominioPersonalizado || !user) {
    btn?.closest(".wl-user-wrap")?.remove();
    document.documentElement.classList.remove("pf-con-usuario");
    return;
  }
  if (btn) return;

  injectUserHeaderStyles();
  injectUserPanelStyles();

  const wrap = document.createElement("div");
  wrap.className = "wl-user-wrap";
  wrap.innerHTML = `
      <button class="wl-user-btn" id="wlUserBtn" type="button" aria-haspopup="menu" aria-expanded="false" aria-label="Mi cuenta">
        <span class="wl-user-avatar" id="wlUserAvatar"></span>
      </button>
      <div class="wl-user-menu" id="wlUserMenu" role="menu" hidden>
        <div class="wl-user-menu-head">
          <div class="wl-user-hello" id="wlUserHello">Bienvenido 👋</div>
          <div class="wl-user-sub" id="wlUserSub"></div>
        </div>
        <button class="wl-user-item" id="wlUserCuenta" type="button" role="menuitem">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0116 0"/></svg>
          Mi cuenta y pedidos
        </button>
        <button class="wl-user-item wl-user-salir" id="wlLogoutBtn" type="button" role="menuitem">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9"/></svg>
          Cerrar sesión
        </button>
      </div>`;

  // Celular: arriba a la izquierda (en lugar del logo del negocio).
  // PC: en la barra superior, a la izquierda del logo del negocio.
  const mqPc = window.matchMedia("(min-width:1024px)");
  const ubicarAvatar = () => {
    const pc = document.getElementById("pfTopPc");
    const topbar = document.querySelector(".pf-topbar");
    const destino = mqPc.matches && pc ? pc : topbar || document.body;
    if (wrap.parentElement !== destino) destino.prepend(wrap);
  };
  ubicarAvatar();
  mqPc.addEventListener?.("change", ubicarAvatar);
  document.documentElement.classList.add("pf-con-usuario");

  btn = wrap.querySelector("#wlUserBtn");
  const menu = wrap.querySelector("#wlUserMenu");
  const cerrarMenu = () => {
    menu.hidden = true;
    btn.setAttribute("aria-expanded", "false");
  };
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    const abrir = menu.hidden;
    menu.hidden = !abrir;
    btn.setAttribute("aria-expanded", String(abrir));
  });
  document.addEventListener("click", (e) => {
    if (!wrap.contains(e.target)) cerrarMenu();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") cerrarMenu();
  });
  wrap.querySelector("#wlUserCuenta").addEventListener("click", () => {
    cerrarMenu();
    abrirUserPanel();
  });
  wrap.querySelector("#wlLogoutBtn").addEventListener("click", () => {
    cerrarMenu();
    abrirConfirmarCerrarSesion();
  });

  document.getElementById("wlUserSub").textContent =
    `Bienvenido a ${_bizNombre || "este negocio"}`;

  const perfil = await getUserProfile(user.uid);

  if (
    !document.getElementById("wlUserBtn") ||
    auth.currentUser?.uid !== user.uid
  )
    return;

  const primerNombre = capitalizarPrimeraLetra(
    (perfil.nombre || "").split(" ")[0],
  );
  document.getElementById("wlUserHello").textContent = primerNombre
    ? `Hola, ${primerNombre} 👋`
    : "Bienvenido 👋";

  const avatar = document.getElementById("wlUserAvatar");
  const inicial = (primerNombre || "?").charAt(0).toUpperCase();
  if (perfil.foto) {
    const img = document.createElement("img");
    img.alt = primerNombre || "Usuario";
    img.onerror = () => {
      avatar.textContent = inicial;
    };
    img.src = perfil.foto;
    avatar.appendChild(img);
  } else {
    avatar.textContent = inicial;
  }
}
// ── Confirmar cierre de sesión (dominio personalizado) ──
let _cerrandoSesion = false; // ← agrégala junto a las otras variables globales (_currentUid, _fidelizacionActiva, etc.)

function abrirConfirmarCerrarSesion() {
  injectLoginPromptStyles();
  let modal = document.getElementById("logoutConfirmModal");

  if (!modal) {
    modal = document.createElement("div");
    modal.id = "logoutConfirmModal";
    modal.className = "login-prompt-modal";
    modal.innerHTML = `
        <div class="login-prompt-box">
          <div class="login-prompt-glow"></div>
          <button class="login-prompt-close" id="logoutConfirmClose" type="button">✕</button>
          <h3 class="login-prompt-title">¿Cerrar sesión?</h3>
          <p class="login-prompt-desc">Vas a salir de tu cuenta en <b id="logoutConfirmBiz"></b>. Podrás volver a entrar cuando quieras.</p>
          <div class="login-prompt-actions">
            <button class="login-prompt-btn-primary" id="logoutConfirmAccept" type="button">Sí, cerrar sesión</button>
            <button class="login-prompt-btn-secondary" id="logoutConfirmCancel" type="button">Cancelar</button>
          </div>
        </div>`;
    document.body.appendChild(modal);

    // ── AQUÍ van los 4 listeners con el guard de _cerrandoSesion ──
    modal.addEventListener("click", (e) => {
      if (_cerrandoSesion) return;
      if (e.target === modal) cerrarConfirmarCerrarSesion();
    });
    modal.querySelector("#logoutConfirmClose").addEventListener("click", () => {
      if (_cerrandoSesion) return;
      cerrarConfirmarCerrarSesion();
    });
    modal
      .querySelector("#logoutConfirmCancel")
      .addEventListener("click", () => {
        if (_cerrandoSesion) return;
        cerrarConfirmarCerrarSesion();
      });
    document.addEventListener("keydown", (e) => {
      if (
        e.key === "Escape" &&
        modal.classList.contains("open") &&
        !_cerrandoSesion
      )
        cerrarConfirmarCerrarSesion();
    });
    // ── fin de los 4 listeners ──

    const accept = modal.querySelector("#logoutConfirmAccept");
    accept.addEventListener("click", async () => {
      if (_cerrandoSesion) return;
      _cerrandoSesion = true;

      modal.classList.remove("open");
      document.body.style.overflow = "hidden";
      mostrarLogoutOverlay();

      try {
        await signOut(auth);
        setTimeout(() => window.location.reload(), 450);
      } catch (e) {
        console.error("signOut:", e);
        document.getElementById("logoutOverlay")?.classList.remove("open");
        document.body.style.overflow = "";
        _cerrandoSesion = false;
        showToast("No se pudo cerrar sesión, intenta de nuevo");
      }
    });
  }

  modal.querySelector("#logoutConfirmBiz").textContent =
    _bizNombre || "este negocio";
  requestAnimationFrame(() => modal.classList.add("open"));
  document.body.style.overflow = "hidden";
}

function cerrarConfirmarCerrarSesion() {
  document.getElementById("logoutConfirmModal")?.classList.remove("open");
  document.body.style.overflow = "";
}
// Recibe el custom token que manda el pop-up y abre sesión en ESTE dominio
window.addEventListener("message", async (e) => {
  if (e.origin !== AUTH_ORIGIN) return; // solo tu dominio neutral
  if (e.data?.type !== "wl-auth" || !e.data.token) return;
  try {
    await signInWithCustomToken(auth, e.data.token);
    closeLoginPromptModal();
    showToast("Sesión iniciada");
    // onAuthStateChanged (en bindFollowButton) se dispara solo y actualiza todo
  } catch (err) {
    console.error("signInWithCustomToken:", err);
    showToast("No se pudo iniciar sesión, intenta de nuevo");
  }
});
// Al volver del login por redirección: la URL trae #wl_token=...
(async () => {
  const p = new URLSearchParams(window.location.hash.slice(1));
  const t = p.get("wl_token");
  if (!t) return;
  // limpiar el token de la URL de inmediato
  history.replaceState(
    null,
    "",
    window.location.pathname + window.location.search,
  );
  try {
    await signInWithCustomToken(auth, t);
    showToast("Sesión iniciada");
  } catch (err) {
    console.error("signInWithCustomToken:", err);
    showToast("No se pudo iniciar sesión, intenta de nuevo");
  }
})();
const _cGet = (k, ttl = 6 * 3600e3) => {
  try {
    const o = JSON.parse(localStorage.getItem(k) || "null");
    return o && Date.now() - o.t < ttl ? o.d : null;
  } catch {
    return null;
  }
};
const _cSet = (k, d) => {
  try {
    localStorage.setItem(k, JSON.stringify({ t: Date.now(), d }));
  } catch { }
};
function aplicarManifest({ alias, id, localidad }) {
  // Dominio propio: el host va en la URL para que la caché del CDN nunca
  // le dé a un negocio el manifest o el ícono de otro.
  const q = _esDominioPersonalizado
    ? `h=${encodeURIComponent(window.location.hostname)}`
    : alias
      ? `a=${encodeURIComponent(alias)}`
      : `id=${encodeURIComponent(id)}&l=${encodeURIComponent(localidad)}`;
  const url = (path, extra = "") =>
    `${path}?${[q, extra].filter(Boolean).join("&")}`.replace(/\?$/, "");

  // 1) manifest (Android / Chrome)
  let m = document.querySelector('link[rel="manifest"]');
  if (!m) {
    m = document.createElement("link");
    m.rel = "manifest";
    document.head.appendChild(m);
  }
  const nuevo = url("/api/manifest");
  if (m.getAttribute("href") !== nuevo) m.href = nuevo;

  // 2) icono de iPhone (iOS ignora el manifest y usa apple-touch-icon)
  let a = document.querySelector('link[rel="apple-touch-icon"]');
  if (!a) {
    a = document.createElement("link");
    a.rel = "apple-touch-icon";
    document.head.appendChild(a);
  }
  a.href = url("/api/icon", "s=180");
}
async function getParams() {
  // ═══ Detectar dominio conectado ═══
  const hostname = window.location.hostname;
  // Solo para probar en la PC: localhost:PUERTO/perfil.html?alias=xxx
  const esLocal = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(hostname);
  const aliasDev = esLocal
    ? new URLSearchParams(window.location.search).get("alias")
    : null;
  const esDominioPropio =
    !esLocal &&
    hostname !== "geinztech.com" &&
    hostname !== "www.geinztech.com";

  if (esDominioPropio) {
    const key = `geinz_dom_${hostname}`;
    let data = _cGet(key);
    if (!data) {
      const domSnap = await getDoc(doc(db, "dominio_web_tiendas", hostname));
      if (!domSnap.exists()) throw new Error("Dominio no configurado");
      data = domSnap.data();
      _cSet(key, data);
    }
    _dominioRegistrado = true;
    const { id, localidad, categoria, alias, departamento, provincia } = data;
    setUbicacion({ departamento, provincia });
    const promoId =
      new URLSearchParams(window.location.search).get("p") || null;

    const pathLimpio = window.location.pathname.replace(/\/+$/, "");
    const wantsCarta =
      new URLSearchParams(window.location.search).get("carta") === "1" ||
      pathLimpio === "/-carta";
    const wantsReviews =
      new URLSearchParams(window.location.search).get("reviews") === "1" ||
      pathLimpio === "/-reviews";
    const wantsRegistro =
      new URLSearchParams(window.location.search).get("registro") === "1" ||
      pathLimpio === "/-registro";

    return {
      localidad: (localidad || "").trim().toLowerCase(),
      subcol: (categoria || "").replace(/\+/g, " "),
      id,
      alias: alias || null,
      promoIndex: null,
      promoId,
      wantsCarta,
      wantsReviews,
      wantsRegistro,
      mesaToken: null,
    };
  }

  const path = window.location.pathname;
  const desdePath = path.startsWith("/perfil/") || !!aliasDev;

  if (desdePath) {
    let alias = (aliasDev || path.split("/perfil/")[1] || "").trim();
    if (!alias) throw new Error("Alias inválido");

    let wantsCarta = false;
    let wantsReviews = false;
    let wantsRegistro = false;
    if (alias.endsWith("-carta")) {
      wantsCarta = true;
      alias = alias.replace(/-carta$/, "");
    } else if (alias.endsWith("-reviews")) {
      wantsReviews = true;
      alias = alias.replace(/-reviews$/, "");
    } else if (alias.endsWith("-registro")) {
      wantsRegistro = true;
      alias = alias.replace(/-registro$/, "");
    }

    // Detecta sufijo de mesa: alias-mesa-{token}
    let mesaToken = null;
    const mesaMatch = alias.match(/-mesa-([a-zA-Z0-9]+)$/);
    if (mesaMatch) {
      mesaToken = mesaMatch[1];
      alias = alias.slice(0, mesaMatch.index);
    }

    const akey = `geinz_alias_${alias}`;
    let adata = _cGet(akey);
    if (!adata) {
      const aliasSnap = await getDoc(doc(db, "alias_tiendas", alias));
      if (!aliasSnap.exists()) throw new Error("Perfil no encontrado");
      adata = aliasSnap.data();
      _cSet(akey, adata);
    }
    const { id, localidad, categoria, departamento, provincia } = adata;
    setUbicacion({ departamento, provincia });

    const promoId =
      new URLSearchParams(window.location.search).get("p") || null;

    return {
      localidad: localidad.trim().toLowerCase(),
      subcol: (categoria || "").replace(/\+/g, " "),
      id,
      alias,
      promoIndex: null,
      promoId,
      wantsCarta,
      wantsReviews,
      wantsRegistro,
      mesaToken,
    };
  }

  // ── Fallback URL vieja con ?id=&l= ──
  const p = new URLSearchParams(window.location.search);
  const localidad = (p.get("localidad") || p.get("l") || "barranca")
    .trim()
    .toLowerCase();
  let subcol = (p.get("subcol") || p.get("c") || "").trim().toLowerCase();
  subcol = subcol.replace(/\+/g, " ");
  subcol = decodeURIComponent(subcol);
  const id = (p.get("id") || "JHgbs7ttVXRnsIqsEGWS").trim();
  const promoIndex = p.get("i") || null;

  return {
    localidad,
    subcol,
    id,
    alias: null,
    promoIndex,
    wantsCarta: false,
    wantsReviews: false,
    wantsRegistro: false,
    mesaToken: null,
  };
}

async function resolveMesaYRedirigir({ localidad, id, alias }, mesaToken) {
  try {
    const mesasRef = tiendaSubCol(localidad, "tiendas", id, "mesas");
    const snap = await getDocs(mesasRef);
    let mesaDoc = null;
    snap.forEach((d) => {
      if (mesaDoc) return;
      const data = d.data();
      if (data.token_seguridad === mesaToken) mesaDoc = { id: d.id, ...data };
    });

    if (!mesaDoc) {
      showNotFoundScreen("La mesa escaneada no es válida o ya no existe.");
      return true;
    }

    const base = _esDominioPersonalizado
      ? "/carrito"
      : alias
        ? `/perfil/${encodeURIComponent(alias)}/carrito`
        : "/carrito/carrito.html";

    const url = new URL(base, window.location.origin);
    url.searchParams.set("mesa", mesaDoc.id);
    url.searchParams.set("numero_mesa", mesaDoc.numero_mesa ?? "");
    if (!alias && !_esDominioPersonalizado) {
      url.searchParams.set("localidad", localidad);
      url.searchParams.set("id", id);
    }

    window.location.href = url.toString();
    return true;
  } catch (e) {
    console.error("Error resolviendo mesa:", e);
    showNotFoundScreen(
      "No se pudo verificar la mesa. Escanea el código de nuevo.",
    );
    return true;
  }
}
async function loadBusiness({ localidad, id }) {
  const ref = tiendaDoc(localidad, "tiendas", id);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error("Negocio no encontrado");
  return { id: snap.id, ...snap.data() };
}

// ══════════════════════════════════════════
//  PROMOCIONES ACTIVAS
// ══════════════════════════════════════════

async function loadCarta({ localidad, id }) {
  try {
    const ref = tiendaSubCol(localidad, "tiendas", id, "carta");
    const snap = await getDocs(ref);
    const secciones = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      const imgs = (data.imagenes || []).filter(Boolean);
      if (imgs.length)
        secciones.push({
          nombre: data.nombre || docSnap.id,
          imagenes: imgs,
          texto: data.texto || "",
        });
    });
    return secciones;
  } catch (e) {
    console.warn("No se pudo cargar la carta:", e.message);
    return [];
  }
}

function listenCartaRealtime(
  { localidad, id },
  categoria,
  aliasKey,
  nombreNegocio,
  onFirstLoad,
) {
  try {
    const ref = tiendaSubCol(localidad, "tiendas", id, "carta");
    let isFirst = true;
    return onSnapshot(ref, (snap) => {
      const secciones = [];
      snap.forEach((docSnap) => {
        const data = docSnap.data();
        const imgs = (data.imagenes || []).filter(Boolean);
        if (imgs.length)
          secciones.push({
            nombre: data.nombre || docSnap.id,
            imagenes: imgs,
            texto: data.texto || "",
          });
      });
      renderCarta(secciones, categoria, aliasKey, nombreNegocio);
      if (isFirst) {
        isFirst = false;
        if (typeof onFirstLoad === "function") onFirstLoad(secciones);
      }
    });
  } catch (e) {
    console.warn("No se pudo escuchar la carta en tiempo real:", e.message);
  }
}

function listenActivePromosRealtime({ localidad, id }) {
  try {
    const ref = tiendaSubCol(localidad, "tiendas", id, "promociones_geinz");
    return onSnapshot(ref, (snap) => {
      const now = Date.now();
      const promos = [];


      snap.forEach((docSnap) => {
        const data = docSnap.data();
        const fh = data.datos_hora_fecha || {};


        if (data.desactivada === true) {
          return;
        }
        if (!_diaOk(data)) {
          return;
        }
        const estadoOk = data.estado === "activo";
        const activoOk = fh.activo !== false;
        if (!estadoOk || !activoOk) {
          return;
        }

        const inicioMs = fh.timestamp_inicio?.toMillis
          ? fh.timestamp_inicio.toMillis()
          : null;
        if (inicioMs && inicioMs > now) {
          return;
        }

        let finMs = fh.timestamp_fin?.toMillis
          ? fh.timestamp_fin.toMillis()
          : null;

        if (finMs === null && fh.fecha_fin) {
          finMs = parseFechaHoraLima(fh.fecha_fin, fh.hora_fin);
        }

        if (finMs === null) {
          return;
        }

        if (finMs < now) {
          return;
        }

        promos.push({ id: docSnap.id, ...data, _finMs: finMs });
      });

      promos.sort((a, b) => (a._finMs || Infinity) - (b._finMs || Infinity));
      renderActivePromos(promos.slice(0, 5), localidad);
      _promosReady = true;
      tryHideLoader();
    });
  } catch (e) {
    console.warn("No se pudieron escuchar promociones activas:", e.message);
  }
}
/* Convierte "dd/mm/yyyy" + "HH:mm" (hora de Lima, UTC-5 fijo) a milisegundos UTC.
  Lima no tiene horario de verano, así que el offset es siempre -5. */
function parseFechaHoraLima(fechaStr, horaStr) {
  const [d, m, y] = (fechaStr || "").split("/").map(Number);
  if (!d || !m || !y) return null;
  const [hh, mm] = (horaStr || "23:59").split(":").map(Number);
  const limaOffsetMs = -5 * 60 * 60 * 1000;
  const fechaUTC = Date.UTC(y, m - 1, d, hh || 0, mm || 0, 0);
  return fechaUTC - limaOffsetMs;
}
function renderCarta(secciones, categoria, aliasKey, nombreNegocio) {
  const sec = document.getElementById("secCarta");
  const filtersEl = document.getElementById("cartaFilters");
  const gridEl = document.getElementById("cartaGrid");
  if (!sec || !filtersEl || !gridEl) return;

  secciones = [...secciones].sort(
    (a, b) => b.imagenes.length - a.imagenes.length,
  );

  injectCartaTextStyles();

  const esComida = (categoria || "").toLowerCase().includes("comida");
  _navState.carta = esComida && secciones.length > 0;
  updateQuickNav();

  if (!_navState.carta) {
    sec.style.display = "none";
    return;
  }
  sec.style.display = "";
  filtersEl.innerHTML = "";
  gridEl.innerHTML = "";

  // ── Caja de descripción (se inserta una sola vez, antes del grid) ──
  let descBox = document.getElementById("cartaDescBox");
  if (!descBox) {
    descBox = document.createElement("p");
    descBox.id = "cartaDescBox";
    descBox.className = "carta-desc-box";
    filtersEl.insertAdjacentElement("afterend", descBox);
  }

  function paintDesc(idx) {
    const texto = (secciones[idx].texto || "").trim();
    if (!texto) {
      descBox.textContent = "";
      descBox.classList.remove("show");
      descBox.classList.add("hidden");
      return;
    }
    descBox.classList.remove("show");
    descBox.classList.remove("hidden");
    // pequeño delay para que la transición se note al cambiar de filtro
    requestAnimationFrame(() => {
      descBox.textContent = texto;
      requestAnimationFrame(() => descBox.classList.add("show"));
    });
  }

  function paintGrid(idx) {
    gridEl.innerHTML = "";
    const imgs = secciones[idx].imagenes;
    imgs.forEach((src, i) => {
      const card = document.createElement("div");
      card.className = "gallery-card";
      card.style.cursor = "pointer";
      const imgWrap = createImageWithPlaceholder({
        src,
        alt: secciones[idx].nombre,
        onError: () => {
          card.style.display = "none";
        },
      });
      card.appendChild(imgWrap);
      card.addEventListener("click", () => openLightbox(imgs, i));
      gridEl.appendChild(card);
    });
    paintDesc(idx);
  }

  let activo = secciones.findIndex((s) => s.nombre === _cartaSelNombre);
  if (activo < 0) activo = 0;

  secciones.forEach((s, idx) => {
    const chip = document.createElement("button");
    chip.className = "carta-filter-chip" + (idx === activo ? " active" : "");
    chip.textContent = s.nombre;
    chip.addEventListener("click", () => {
      filtersEl
        .querySelectorAll(".carta-filter-chip")
        .forEach((el) => el.classList.remove("active"));
      chip.classList.add("active");
      _cartaSelNombre = s.nombre;
      paintGrid(idx);
    });
    filtersEl.appendChild(chip);
  });

  paintGrid(activo); // ← solo este, borra el paintGrid(0)

  const shareBtn = document.getElementById("cartaShareBtn");
  if (shareBtn) {
    shareBtn.onclick = () => {
      const shareUrl = urlCompartirCarta(aliasKey) || window.location.href;
      compartirNativo({
        title: `Carta de ${nombreNegocio}`,
        text: `Mira la carta digital de ${nombreNegocio} 📖`,
        url: shareUrl,
      });
    };
  }
}

function normalizarCategoria(cat) {
  return (cat || "")
    .normalize("NFKC")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

let _mesasCtx = null;
let _mesasSnapLast = null;

function listenMesasRealtime(params, categoria, esPresencial) {
  _mesasCtx = { params, categoria, esPresencial };
  refrescarMesas();
}

function refrescarMesas() {
  if (!_mesasCtx) return;
  const {
    params: { localidad, id },
    categoria,
    esPresencial,
  } = _mesasCtx;
  const sec = document.getElementById("secMesas");
  injectMesasStyles();

  const esComida = normalizarCategoria(categoria) === "comida y restaurantes";
  const verMesas = esComida && _F.presencial && _F.mesas;
  _reservasActivas = verMesas && _F.reserva;

  if (!verMesas) {
    _mesasUnsub?.();
    _mesasUnsub = null;
    if (sec) sec.style.display = "none";
    return;
  }
  if (_mesasUnsub) {
    // ya escuchando: solo repinta con los flags nuevos
    if (_mesasSnapLast) renderMesas(_mesasSnapLast);
    return;
  }
  const ref = tiendaSubCol(localidad, "tiendas", id, "mesas");
  _mesasUnsub = onSnapshot(ref, (snap) => {
    _mesasSnapLast = snap;
    renderMesas(snap);
  });
}

function renderMesas(snap) {
  const sec = document.getElementById("secMesas");
  const grid = document.getElementById("mesasGrid");
  if (!sec || !grid) return;
  if (snap.empty) {
    sec.style.display = "none";
    return;
  }
  injectMesasStyles();
  let mesas = [];
  snap.forEach((d) => mesas.push({ id: d.id, ...d.data() }));
  mesas.sort((a, b) => (a.numero_mesa || 0) - (b.numero_mesa || 0));
  if (_F.mesasMax > 0) mesas = mesas.slice(0, _F.mesasMax);
  _mesasCache = mesas;
  sec.style.display = "";
  grid.innerHTML = "";

  const multi = document.getElementById("mesasMultiWrap");
  if (multi) multi.style.display = _reservasActivas ? "" : "none";

  mesas.forEach((m) => {
    const esOcupada = m.estado === "ocupado";
    const esReservada = m.estado === "reservada";
    const esPendienteReserva = m.estado === "reserva_pendiente";
    const libre = !esOcupada && !esReservada && !esPendienteReserva;
    const claseEstado = esOcupada
      ? "mesa-ocupada"
      : esReservada
        ? "mesa-reservada"
        : esPendienteReserva
          ? "mesa-pendiente-reserva"
          : "mesa-libre";
    const textoEstado = esOcupada
      ? "Ocupada"
      : esReservada
        ? "Reservada"
        : esPendienteReserva
          ? "Solicitud enviada"
          : "Libre";
    const chip = document.createElement("div");
    chip.className = "mesa-chip " + claseEstado;
    if (libre && !_reservasActivas) chip.style.cursor = "default";
    chip.innerHTML = `<span class="mesa-num">${m.numero_mesa ?? m.mesaNumero ?? "-"}</span><span class="mesa-estado">${textoEstado}</span>`;
    if (libre && _reservasActivas) {
      chip.addEventListener("click", () => openMesaReservaModal(m));
    }
    grid.appendChild(chip);
  });
  sincronizarMiReservaDesdeMesas();
}

function minutosHastaHora(hhmm) {
  if (!hhmm) return null;
  const [h, m] = hhmm.split(":").map(Number);
  const target = new Date();
  target.setHours(h, m, 0, 0);
  return Math.round((target - new Date()) / 60000);
}
function formatDuracionMin(mins) {
  const abs = Math.abs(mins);
  const h = Math.floor(abs / 60),
    m = abs % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m} min`;
}
function restarMinutos(hhmm, minutos) {
  if (!hhmm) return null;
  const [h, m] = hhmm.split(":").map(Number);
  let total = h * 60 + m - minutos;
  if (total < 0) total = 0;
  const hh = String(Math.floor(total / 60)).padStart(2, "0");
  const mm = String(total % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

let _horaSeleccionada = null;

function generarHoraSlots(min, max) {
  if (!min || !max) return [];
  const [h1, m1] = min.split(":").map(Number);
  const [h2, m2] = max.split(":").map(Number);
  let start = h1 * 60 + m1;
  const end = h2 * 60 + m2;
  // redondea el inicio al siguiente múltiplo de 15
  start = Math.ceil(start / 15) * 15;

  const slots = [];
  for (let t = start; t <= end; t += 15) {
    const hh = String(Math.floor(t / 60)).padStart(2, "0");
    const mm = String(t % 60).padStart(2, "0");
    slots.push(`${hh}:${mm}`);
  }
  return slots;
}

function pintarHoraChips(rango, maxPermitido) {
  const cont = document.getElementById("mesaReservaHoraChips");
  if (!cont) return;
  cont.innerHTML = "";
  _horaSeleccionada = null;

  const ahoraMin = new Date().getHours() * 60 + new Date().getMinutes();
  const slots = generarHoraSlots(rango.min, maxPermitido);

  // Solo horas que todavía no pasaron hoy
  const slotsFuturos = slots.filter((s) => {
    const [h, m] = s.split(":").map(Number);
    return h * 60 + m > ahoraMin;
  });

  if (!slotsFuturos.length) {
    cont.innerHTML = `<span class="mesa-reserva-hora-vacio">No quedan horarios disponibles hoy</span>`;
    return;
  }

  slotsFuturos.forEach((hora) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "mesa-reserva-hora-chip";
    chip.textContent = formato12h(hora); // ← antes decía: chip.textContent = hora;
    chip.addEventListener("click", () => {
      cont
        .querySelectorAll(".mesa-reserva-hora-chip")
        .forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      _horaSeleccionada = hora; // ← esto se queda igual, guarda en 24h internamente
      document.getElementById("mesaReservaError")?.classList.remove("show");
    });
    cont.appendChild(chip);
  });
}
function getHorarioHoyRange() {
  if (!_horarioHoy || _horarioHoy.cerrado || !_horarioHoy.bloques?.length)
    return null;
  const bloques = _horarioHoy.bloques;
  return {
    min: bloques[0].h_apertura,
    max: bloques[bloques.length - 1].h_cierre,
  };
}
function openMesaReservaModal(mesaOMesas) {
  if (!_reservasActivas) return;
  if (!auth.currentUser) {
    openLoginPromptModal();
    return;
  }
  const rango = getHorarioHoyRange();
  if (!rango) {
    showToast("El negocio está cerrado hoy, no se puede reservar");
    return;
  }
  _mesaSeleccionada = mesaOMesas;
  _horaMaxReserva = restarMinutos(rango.max, 30);

  const listaMesas = Array.isArray(mesaOMesas) ? mesaOMesas : [mesaOMesas];
  const tituloMesas = listaMesas
    .map((m) => m.nombre_alias || m.mesaNombre || `Mesa ${m.numero_mesa}`)
    .join(", ");

  const modal = document.getElementById("mesaReservaModal");
  const horaInput = document.getElementById("mesaReservaHora");
  const errorEl = document.getElementById("mesaReservaError");
  document.getElementById("mesaReservaTitle").textContent =
    `Reservar ${tituloMesas}`;

  const nombreInput = document.getElementById("mesaReservaNombre");
  const nombreLoader = document.getElementById("mesaReservaNombreLoader");
  nombreInput.value = "";
  nombreInput.placeholder = "Cargando tu nombre...";
  nombreInput.readOnly = true;
  nombreLoader?.classList.add("show");

  getUserDisplayName(auth.currentUser.uid)
    .then((n) => {
      nombreInput.value = n;
    })
    .finally(() => {
      nombreLoader?.classList.remove("show");
    });
  document.getElementById("mesaReservaPersonas").value = "";
  if (errorEl) {
    errorEl.textContent = "";
    errorEl.classList.remove("show");
  }
  // ✅ AHORA
  pintarHoraChips(rango, _horaMaxReserva);
  document.body.style.overflow = "hidden";
  modal?.classList.add("open");
}

function closeMesaReservaModal() {
  document.getElementById("mesaReservaModal")?.classList.remove("open");
  document.body.style.overflow = "";
  document.getElementById("mesaReservaNombreLoader")?.classList.remove("show"); // ← nuevo
  _mesaSeleccionada = null;
  const multiInput = document.getElementById("mesasMultiInput");
  if (multiInput) multiInput.value = "";
}

function iniciarProgresoReserva(btn) {
  if (!btn) return;
  injectMesaFloatStyles();
  if (btn.dataset.origHtml === undefined) btn.dataset.origHtml = btn.innerHTML;
  btn.classList.add("mesa-reserva-progress-wrap");
  btn.innerHTML = `<span class="mesa-reserva-progress-fill"></span><span class="mesa-reserva-progress-label">Enviando reserva…</span>`;
  const fill = btn.querySelector(".mesa-reserva-progress-fill");
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      fill.style.width = "90%";
    }),
  );
}

function finalizarProgresoReserva(btn, ok = true) {
  if (!btn) return;
  const fill = btn.querySelector(".mesa-reserva-progress-fill");
  if (fill) fill.style.width = ok ? "100%" : "0%";
  setTimeout(
    () => {
      btn.classList.remove("mesa-reserva-progress-wrap");
      if (btn.dataset.origHtml !== undefined)
        btn.innerHTML = btn.dataset.origHtml;
    },
    ok ? 380 : 150,
  );
}

/* ══════════════ Reserva de mesa: botón flotante + popup "Mi reserva" ══════════════
  Solo aplica a "comida y restaurantes" presencial (_reservasActivas).
  El estado se deriva de la colección de mesas que YA se escucha en tiempo real,
  así no hay un segundo listener que pueda quedar desfasado. */

function mostrarBotonFlotanteReserva(data) {
  if (!_reservasActivas) return;
  injectMesaFloatStyles();
  _reservaFloatData = { ...data, estado: data.estado || "pendiente" };

  let btn = document.getElementById("mesaReservaFloatBtn");
  if (!btn) {
    btn = document.createElement("button");
    btn.id = "mesaReservaFloatBtn";
    btn.type = "button";
    btn.className = "mesa-reserva-float-btn";
    btn.innerHTML = `<span class="mrfb-dot"></span><span id="mrfbText">Mi reserva</span>`;
    btn.addEventListener("click", abrirVerReservaModal);
    document.body.appendChild(btn);
    void btn.offsetWidth; // fuerza el primer cálculo de estilos: sin esto la entrada sale "seca"
  }
  pintarBotonFlotanteReserva();
  btn.classList.add("show");
}

function pintarBotonFlotanteReserva() {
  const btn = document.getElementById("mesaReservaFloatBtn");
  const txt = document.getElementById("mrfbText");
  const d = _reservaFloatData;
  if (!btn || !txt || !d) return;

  btn.classList.remove("aceptada", "rechazada");
  if (d.estado === "aceptada") {
    btn.classList.add("aceptada");
    txt.textContent = "Reserva confirmada";
  } else if (d.estado === "rechazada") {
    btn.classList.add("rechazada");
    txt.textContent = "Solicitud no aceptada";
  } else {
    txt.textContent = "Mi reserva";
  }
}

function quitarBotonFlotanteReserva() {
  _reservaFloatData = null;
  document.getElementById("mesaReservaFloatBtn")?.classList.remove("show");
}

function sincronizarMiReservaDesdeMesas() {
  if (!_reservasActivas) return;
  const uid = auth.currentUser?.uid;
  if (!uid || !_mesasCache.length) return;

  // 1) Ya sigo una reserva → recalcular su estado con lo que dice la BD
  if (_reservaFloatData) {
    const ids = new Set((_reservaFloatData.mesas || []).map((m) => m.id));
    const mias = _mesasCache.filter(
      (m) => ids.has(m.id) && m.reserva?.uid === uid,
    );

    let nuevo;
    if (mias.some((m) => m.estado === "reservada")) nuevo = "aceptada";
    else if (mias.some((m) => m.estado === "reserva_pendiente"))
      nuevo = "pendiente";
    else {
      // Ya no está vigente: si estaba aceptada y la mesa pasó a ocupada, el cliente ya llegó
      const llego = _mesasCache.some(
        (m) =>
          ids.has(m.id) &&
          (m.estado === "ocupado" || m.estado === "pedido_pendiente"),
      );
      nuevo =
        _reservaFloatData.estado === "aceptada" && llego
          ? "finalizada"
          : "rechazada";
    }

    actualizarEstadoReservaFloat(nuevo);
    return;
  }

  // 2) No sigo ninguna → ¿tengo una vigente en la BD? (ej: recargué la página)
  const vigentes = _mesasCache.filter(
    (m) =>
      m.reserva?.uid === uid &&
      (m.estado === "reserva_pendiente" || m.estado === "reservada"),
  );
  if (!vigentes.length) return;

  const primera = vigentes[0];
  const implicadas = primera.grupoId
    ? _mesasCache.filter((m) => m.grupoId === primera.grupoId)
    : [primera];

  mostrarBotonFlotanteReserva({
    nombre: primera.reserva.nombre,
    personas: primera.reserva.personas,
    hora: primera.reserva.hora,
    creadoEn: primera.reserva.creado_en,
    estado: vigentes.some((m) => m.estado === "reservada")
      ? "aceptada"
      : "pendiente",
    mesas: implicadas.map((m) => ({
      id: m.id,
      nombre: m.nombre_alias || m.mesaNombre || `Mesa ${m.numero_mesa}`,
      numero_mesa: m.numero_mesa,
    })),
    grupoId: primera.grupoId || null,
  });
}

function actualizarEstadoReservaFloat(estado) {
  if (!_reservaFloatData || _reservaFloatData.estado === estado) return;

  // El cliente ya llegó y la mesa pasó a ocupada → se despide el botón
  if (estado === "finalizada") {
    cerrarVerReservaModal();
    quitarBotonFlotanteReserva();
    return;
  }

  _reservaFloatData.estado = estado;
  pintarBotonFlotanteReserva();

  const btn = document.getElementById("mesaReservaFloatBtn");
  if (btn) {
    btn.classList.remove("pulse");
    void btn.offsetWidth;
    btn.classList.add("pulse");
  }

  if (estado === "aceptada") showToast("✅ ¡Tu reserva fue confirmada!");
  else if (estado === "rechazada")
    showToast("❌ El negocio no pudo aceptar tu reserva");

  // Si el popup está abierto, el contenido cambia con animación
  if (
    document.getElementById("mesaReservaVerModal")?.classList.contains("open")
  ) {
    renderVerReservaModal(true);
  }
}

function abrirVerReservaModal() {
  if (!_reservasActivas || !_reservaFloatData) return;
  injectMesaFloatStyles();

  let modal = document.getElementById("mesaReservaVerModal");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "mesaReservaVerModal";
    modal.className = "mesa-reserva-ver-modal";
    modal.innerHTML = `
        <div class="mesa-reserva-ver-box">
          <button class="mesa-reserva-ver-close" id="mesaReservaVerClose" type="button" aria-label="Cerrar">✕</button>
          <div id="mesaReservaVerContent"></div>
        </div>`;
    document.body.appendChild(modal);

    modal.addEventListener("click", (e) => {
      if (e.target === modal) cerrarVerReservaModal();
    });
    modal
      .querySelector("#mesaReservaVerClose")
      .addEventListener("click", cerrarVerReservaModal);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && modal.classList.contains("open"))
        cerrarVerReservaModal();
    });
  }

  renderVerReservaModal();
  void modal.offsetWidth; // ← clave: sin esto, la primera vez el popup aparece de golpe
  modal.classList.add("open");
  document.body.style.overflow = "hidden";

  // Refresca el contador/estado cada 30s mientras el popup está abierto
  clearInterval(_reservaVerInterval);
  _reservaVerInterval = setInterval(() => renderVerReservaModal(), 30000);
}
function cerrarVerReservaModal() {
  document.getElementById("mesaReservaVerModal")?.classList.remove("open");
  document.body.style.overflow = "";
  clearInterval(_reservaVerInterval);
  if (_reservaFloatData?.estado === "rechazada") quitarBotonFlotanteReserva();
}

function renderVerReservaModal(animar = false) {
  const content = document.getElementById("mesaReservaVerContent");
  const d = _reservaFloatData;
  if (!content || !d) return;

  const estados = {
    pendiente: {
      icono: "⏳",
      label: "Esperando confirmación",
      msg: "El negocio está revisando tu solicitud. Esta pantalla se actualiza sola, no necesitas recargar.",
    },
    aceptada: {
      icono: "✓",
      label: "Reserva confirmada",
      msg: "¡Listo! Tu mesa te espera a la hora indicada.",
    },
    rechazada: {
      icono: "✕",
      label: "No fue aceptada",
      msg: "El negocio no pudo confirmar tu reserva. Puedes intentar con otra mesa u otra hora.",
    },
  };
  const e = estados[d.estado] || estados.pendiente;
  const nombresMesas = (d.mesas || [])
    .map((m) => m.nombre || m.mesaNombre || `Mesa ${m.numero_mesa ?? m.numero}`)
    .join(", ");

  // ── Cuenta regresiva ──
  const minsRestantes = minutosHastaHora(d.hora);
  let countdownHTML = "";
  if (d.estado === "aceptada" && minsRestantes !== null) {
    countdownHTML =
      minsRestantes > 0
        ? `<div class="mrv-countdown">⏱️ Faltan <b>${formatDuracionMin(minsRestantes)}</b> para tu hora de llegada</div>`
        : `<div class="mrv-countdown late">⚠️ Ya pasó tu hora de llegada (hace ${formatDuracionMin(minsRestantes)})</div>`;
  }

  // ── Hora en que se envió la solicitud ──
  const solicitadaHTML = d.creadoEn?.toDate
    ? `<div class="mrv-row"><span class="mrv-label">Solicitada a las</span><span class="mrv-val">${d.creadoEn.toDate().toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" })}</span></div>`
    : "";

  content.innerHTML = `
      <div class="mrv-body${animar ? " mrv-swap" : ""}">
        <span class="mrv-estado-badge ${d.estado}">${e.icono} ${e.label}</span>
        <div class="mrv-hora-big">${escapeHtml(d.hora || "—")}</div>
        <div class="mrv-hora-sub">Hora de llegada solicitada</div>
        ${countdownHTML}
        ${solicitadaHTML}
        <div class="mrv-row"><span class="mrv-label">Reservado a nombre de</span><span class="mrv-val">${escapeHtml(d.nombre || "—")}</span></div>
        <div class="mrv-row"><span class="mrv-label">Personas</span><span class="mrv-val">${escapeHtml(String(d.personas || "—"))}</span></div>
        <div class="mrv-row"><span class="mrv-label">Mesa(s)</span><span class="mrv-val">${escapeHtml(nombresMesas || "—")}</span></div>
        <p class="mrv-msg">${e.msg}</p>
      </div>`;
}

async function ensureClienteRecord({ localidad, id }, uid) {
  try {
    const clientesRef = tiendaSubCol(localidad, "tiendas", id, "clientes");
    const q = query(clientesRef, where("id_usuario", "==", uid), limit(1));
    const snap = await getDocs(q);
    if (!snap.empty) return; // ya existe, no duplicar

    const newDocRef = doc(clientesRef);
    await setDoc(newDocRef, {
      id: newDocRef.id,
      id_usuario: uid,
      fecha_inicio: serverTimestamp(),
      ultimo_consumo: serverTimestamp(), // arranca igual a fecha_inicio, el SAS lo va actualizando después
    });
  } catch (e) {
    console.warn("No se pudo crear el registro de cliente:", e.message);
  }
}
async function loadPuntosCliente({ localidad, id }, uid) {
  try {
    if (!_F.fidel) return renderPuntosBadge(0);
    const clienteRef = doc(
      tiendaSubCol(localidad, "tiendas", id, "clientes"),
      uid,
    );
    const snap = await getDoc(clienteRef);
    if (!snap.exists()) return renderPuntosBadge(0);

    if (!_siguiendoNegocio) {
      _siguiendoNegocio = true;
      document.getElementById("followBtn")?.classList.add("following");
      const ic = document.getElementById("followIcon");
      const tx = document.getElementById("followText");
      if (ic) ic.textContent = "✅";
      if (tx) tx.textContent = "Siguiendo";
    }
    renderPuntosBadge(Number(snap.data().puntos) || 0);
  } catch (e) {
    console.warn("No se pudieron cargar los puntos:", e.message);
  } finally {
    _puntosReady = true;
    tryHideLoader();
  }
}
function renderPuntosBadge(puntos) {
  _currentPuntos = Number(puntos) || 0;
  window.dispatchEvent(
    new CustomEvent("pf:puntos", {
      detail: { puntos: _currentPuntos, siguiendo: _siguiendoNegocio },
    }),
  );
  const badge = document.getElementById("puntosBadge");
  if (!badge) return;
  if (!_fidelizacionActiva || !_siguiendoNegocio || _currentPuntos <= 0) {
    badge.style.display = "none";
    return;
  }
  badge.style.display = "inline-flex";
  badge.innerHTML = `<span class="puntos-badge-icon">🎁</span> Tienes ${_currentPuntos} puntos en ${_bizNombre || "este negocio"} · mostrar tarjeta `;
}

document.getElementById("puntosBadge")?.addEventListener("click", () => {
  if (!_fidelizacionActiva) {
    showToast(_fidelizacionMensajeInactivo);
    return;
  }
  irAFidelizacion();
});
const NOTIF_SKIP_DIAS = 7;

async function asegurarNotificaciones(uid, { gesto = false } = {}) {
  if (!uid || !("Notification" in window)) return "no-soportado";
  const permiso = Notification.permission;

  if (permiso === "granted") {
    // silencioso: refresca/guarda el token de ESTE dispositivo
    registrarTokenWeb(uid).catch((e) => console.warn("FCM:", e.message));
    return "granted";
  }
  if (permiso === "denied") return "denied";

  // permiso === "default"
  if (gesto) {
    // viene de un clic (seguir, comprar, botón del banner): se puede pedir directo
    await registrarTokenWeb(uid).catch((e) => console.warn("FCM:", e.message));
    return Notification.permission;
  }
  mostrarBannerNotificaciones(uid); // sin clic: banner con botón propio
  return "default";
}

function mostrarBannerNotificaciones(uid) {
  if (document.getElementById("notifBanner")) return;
  try {
    const t = Number(localStorage.getItem(`geinz_notif_skip_${uid}`)) || 0;
    if (Date.now() - t < NOTIF_SKIP_DIAS * 864e5) return; // dijo "ahora no" hace poco
  } catch { }

  if (!document.getElementById("notifBannerStyle")) {
    const st = document.createElement("style");
    st.id = "notifBannerStyle";
    st.textContent = `
      .notif-banner{position:fixed;left:50%;top:16px;transform:translate(-50%,-20px);z-index:10040;
        width:min(420px,calc(100vw - 24px));padding:14px 16px;border-radius:18px;
        background:#0b0b0d;border:1px solid rgba(var(--dr),var(--dg),var(--db),.45);
        box-shadow:0 20px 50px -14px rgba(0,0,0,.8);opacity:0;
        transition:opacity .35s ease,transform .45s cubic-bezier(.22,.85,.32,1);}
      .notif-banner.show{opacity:1;transform:translate(-50%,0);}
      .notif-banner p{margin:0 0 12px;font-size:13.5px;line-height:1.5;color:#e4e4e7;}
      .notif-banner-actions{display:flex;gap:8px;}
      .notif-banner button{flex:1;padding:11px;border-radius:12px;border:none;font-weight:700;font-size:13px;cursor:pointer;color:#fff;}
      .notif-yes{background:linear-gradient(135deg,rgb(var(--dr),var(--dg),var(--db)),rgba(var(--dr),var(--dg),var(--db),.7));}
      .notif-no{background:rgba(255,255,255,.08);}
    `;
    document.head.appendChild(st);
  }

  const b = document.createElement("div");
  b.id = "notifBanner";
  b.className = "notif-banner";
  b.innerHTML = `
    <p>🔔 Activa las notificaciones para enterarte del estado de tus pedidos y promos de <b>${escapeHtml(_bizNombre || "este negocio")}</b>.</p>
    <div class="notif-banner-actions">
      <button class="notif-no" type="button">Ahora no</button>
      <button class="notif-yes" type="button">Activar</button>
    </div>`;
  document.body.appendChild(b);
  requestAnimationFrame(() =>
    requestAnimationFrame(() => b.classList.add("show")),
  );

  const cerrar = () => {
    b.classList.remove("show");
    setTimeout(() => b.remove(), 400);
  };
  b.querySelector(".notif-no").onclick = () => {
    try {
      localStorage.setItem(`geinz_notif_skip_${uid}`, String(Date.now()));
    } catch { }
    cerrar();
  };
  b.querySelector(".notif-yes").onclick = async () => {
    cerrar();
    await asegurarNotificaciones(uid, { gesto: true }); // aquí sí sale el diálogo del navegador
  };
}
function bindFollowButton({ localidad, id }, biz) {
  const btn = document.getElementById("followBtn");
  const icon = document.getElementById("followIcon");
  const text = document.getElementById("followText");
  if (!btn) return;

  let isFollowing = false;
  let isBusy = false;

  function setFollowUI(following) {
    const cambio = _siguiendoNegocio !== following;
    isFollowing = following;
    _siguiendoNegocio = following;
    btn.classList.toggle("following", following);
    icon.textContent = following ? "✅" : "➕";
    text.textContent = following ? "Siguiendo" : "Seguir";
    if (cambio) {
      _upState = null; // el caché del panel ya no sirve
      refrescarUserPanelSiAbierto(); // si está abierto, se repinta solo
    }
    renderPuntosBadge(_currentPuntos);
  }
  onAuthStateChanged(auth, async (user) => {
    const uid = user?.uid || null;
    _currentUid = uid;
    actualizarHeaderUsuario(user);
    iniciarPedidoActual(uid);
    renderBannerCumple(_bizRef);
    if (!uid) {
      btn.onclick = () => {
        openLoginPromptModal();
      };
      _followChecked = true;
      _followReady = true;
      _puntosReady = true; // sin usuario no hay puntos que esperar
      tryHideLoader();
      return;
    }

    const clienteRef = doc(
      tiendaSubCol(localidad, "tiendas", id, "clientes"),
      uid,
    );
    const snap = await getDoc(clienteRef);
    setFollowUI(snap.exists());
    _followChecked = true;
    if (snap.exists()) asegurarNotificaciones(uid);
    _followReady = true;
    tryHideLoader();

    sincronizarMiReservaDesdeMesas();
    loadPuntosCliente({ localidad, id }, uid);

    btn.onclick = async () => {
      if (isBusy) return;
      const nextState = !isFollowing;

      // Si deja de seguir y tiene puntos, confirmar primero
      if (!nextState && _currentPuntos > 0) {
        openUnfollowConfirmModal(() => ejecutarToggle(false));
        return;
      }
      await ejecutarToggle(nextState);

      async function ejecutarToggle(next) {
        isBusy = true;
        setFollowUI(next);
        if (next) {
          btn.classList.add("pulse");
          setTimeout(() => btn.classList.remove("pulse"), 500);
          asegurarNotificaciones(uid, { gesto: true });
        }
        try {
          await cf("seguirNegocio", { localidad, id, seguir: next });
          if (!next) renderPuntosBadge(0);
        } catch (e) {
          console.error("seguirNegocio:", e);
          setFollowUI(!next);
          showToast(_msgErr(e, "No se pudo actualizar, intenta de nuevo"));
        } finally {
          isBusy = false;
        }
      }
    };
  });
}
function bindMesaReservaEvents() {
  document
    .getElementById("mesaReservaClose")
    ?.addEventListener("click", closeMesaReservaModal);
  document
    .getElementById("mesaReservaModal")
    ?.addEventListener("click", (e) => {
      if (e.target.id === "mesaReservaModal") closeMesaReservaModal();
    });
  document
    .getElementById("mesaReservaSubmit")
    ?.addEventListener("click", async () => {
      const errorEl = document.getElementById("mesaReservaError");
      const setError = (msg) => {
        if (errorEl) {
          errorEl.textContent = msg;
          errorEl.classList.add("show");
        } else {
          showToast(msg);
        }
      };

      if (!auth.currentUser) {
        closeMesaReservaModal();
        openLoginPromptModal();
        return;
      }

      const nombre = document.getElementById("mesaReservaNombre").value.trim();

      const personas = document
        .getElementById("mesaReservaPersonas")
        .value.trim();
      // ✅ AHORA
      const hora = _horaSeleccionada || "";
      const rango = getHorarioHoyRange();

      if (!nombre || !personas || !hora) {
        setError("Completa nombre, personas y hora");
        return;
      }
      const maxPermitido = _horaMaxReserva || rango?.max;
      if (!rango || hora < rango.min || hora > maxPermitido) {
        setError(
          `Elige una hora entre ${rango?.min ?? "-"} y ${maxPermitido ?? "-"}`,
        );
        return;
      }
      if (errorEl) {
        errorEl.textContent = "";
        errorEl.classList.remove("show");
      }

      const submitBtn = document.getElementById("mesaReservaSubmit");
      if (submitBtn) submitBtn.disabled = true;
      iniciarProgresoReserva(submitBtn);

      const listaMesas = Array.isArray(_mesaSeleccionada)
        ? _mesaSeleccionada
        : [_mesaSeleccionada];
      let grupoIdUsado = null;

      try {
        const r = await cf("reservarMesa", {
          localidad: _params.localidad,
          id: _params.id,
          mesaIds: listaMesas.map((m) => m.id),
          hora,
          personas,
        });
        grupoIdUsado = r.grupoId || null;

        finalizarProgresoReserva(submitBtn, true);
        showToast(
          "Solicitud de reserva enviada, espera la confirmación del negocio",
        );
        closeMesaReservaModal();

        mostrarBotonFlotanteReserva({
          nombre: r.nombre || nombre,
          personas,
          hora,
          creadoEn: { toDate: () => new Date() },
          mesas: r.mesas,
          grupoId: grupoIdUsado,
        });
        setTimeout(abrirVerReservaModal, 320);
      } catch (err) {
        console.error("Error al enviar solicitud de reserva:", err);
        finalizarProgresoReserva(submitBtn, false);
        setError(
          _msgErr(err, "No se pudo enviar la solicitud, intenta de nuevo"),
        );
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    });
  document.getElementById("mesasMultiBtn")?.addEventListener("click", () => {
    const input = document.getElementById("mesasMultiInput");
    const raw = input?.value.trim() || "";
    if (!raw) {
      showToast("Escribe los números de mesa, ej: 4,3,2,1");
      return;
    }
    const numeros = raw
      .split(",")
      .map((n) => parseInt(n.trim(), 10))
      .filter((n) => !isNaN(n));

    if (!numeros.length) {
      showToast("Formato inválido, usa: 4,3,2,1");
      return;
    }

    const invalidas = [];
    const ocupadas = [];
    const reservadas = [];
    numeros.forEach((num) => {
      const mesa = _mesasCache.find((m) => (m.numero_mesa || 0) === num);
      if (!mesa) invalidas.push(num);
      else if (mesa.estado === "ocupado") ocupadas.push(num);
      else if (
        mesa.estado === "reservada" ||
        mesa.estado === "reserva_pendiente"
      )
        reservadas.push(num);
    });

    if (invalidas.length) {
      showToast(`Mesa(s) inexistente(s): ${invalidas.join(", ")}`);
      return;
    }
    if (ocupadas.length) {
      showToast(`Mesa(s) ocupada(s): ${ocupadas.join(", ")}`);
      return;
    }
    if (reservadas.length) {
      showToast(
        `Mesa(s) ya reservada(s) o con solicitud pendiente: ${reservadas.join(", ")}`,
      );
      return;
    }

    const mesasObjs = numeros.map((num) =>
      _mesasCache.find((m) => (m.numero_mesa || 0) === num),
    );

    openMesaReservaModal(mesasObjs);
  });
}
function formatExpiry(finMs) {
  if (!finMs) return { text: "Promo activa", cls: "exp-green" };

  const diffMs = finMs - Date.now();
  if (diffMs <= 0) return { text: "Expirada", cls: "exp-red" };

  const diffH = diffMs / 3600000;
  const diffD = diffH / 24;

  // Más de 11 meses (330 días) → no se muestra nada
  if (diffD > 330) return null;

  let cls = "exp-green";
  if (diffH <= 24) cls = "exp-red";
  else if (diffD <= 3) cls = "exp-yellow";

  let text;
  if (diffD >= 30) {
    const meses = Math.floor(diffD / 30);
    text = `Vence en ${meses} mes${meses !== 1 ? "es" : ""}`;
  } else if (diffD >= 1) {
    const d = Math.floor(diffD);
    text = `Vence en ${d} día${d !== 1 ? "s" : ""}`;
  } else {
    const h = Math.floor(diffH);
    text = h > 0 ? `Vence en ${h}h` : "Vence en minutos";
  }
  return { text, cls };
}
/* ═════════ ESTADÍSTICAS POR PROMO ═════════ */
const _authReady = new Promise((res) => {
  const un = onAuthStateChanged(auth, () => {
    un();
    res();
  });
});
const _slug = (s) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "") || "sin_dato";

function _rangoEdad(fnac) {
  // "dd/mm/yyyy"
  const [d, m, y] = String(fnac || "")
    .split("/")
    .map(Number);
  if (!y) return "sin_dato";
  const h = new Date();
  let e = h.getFullYear() - y;
  if (h.getMonth() + 1 < m || (h.getMonth() + 1 === m && h.getDate() < d)) e--;
  return e < 18
    ? "menor_18"
    : e <= 24
      ? "18_24"
      : e <= 34
        ? "25_34"
        : e <= 44
          ? "35_44"
          : e <= 54
            ? "45_54"
            : "55_mas";
}

let _segCache = null;
async function _getSegmento() {
  await _authReady;
  const uid = auth.currentUser?.uid;
  if (!uid)
    return {
      logeado: false,
      genero: "anonimo",
      edad: "anonimo",
      localidad: "anonimo",
    };
  if (_segCache?.uid === uid) return _segCache;
  let d = {};
  try {
    const s = await getDoc(data_user_logeado(uid));
    if (s.exists()) d = s.data();
  } catch { }
  _segCache = {
    uid,
    logeado: true,
    esDueno: d.tienda_propietario?.id_negocio === _params.id,
    genero: _slug(d.genero),
    edad: _rangoEdad(d.fecha_nac),
    localidad: _slug(d.localida || d.localidad), // tu campo viene como "localida"
  };
  return _segCache;
}

/* evento: vistas | clics_detalle | clics_comprar | clics_whatsapp | clics_compartir | clics_carrito */
const _statBuf = new Map(); // promoId -> { evento: n }
let _statTimer = null;
let _statPending = 0;
const STAT_FLUSH_MS = 60000;
const STAT_FLUSH_MAX = 25;

/* evento: vistas | clics_detalle | clics_comprar | clics_whatsapp | clics_compartir | clics_carrito
   El segmento (género, edad, hora, día) lo calcula el SERVIDOR. */
async function trackPromo(promoId, evento) {
  if (!promoId || !_params?.id) return;

  if (evento === "vistas") {
    const hoy = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Lima",
    }).format(new Date());
    const k = `geinz_pv_${promoId}_${hoy}`;
    try {
      if (localStorage.getItem(k)) return;
      localStorage.setItem(k, "1");
    } catch { }
  }

  const entry = _statBuf.get(promoId) || {};
  entry[evento] = (entry[evento] || 0) + 1;
  _statBuf.set(promoId, entry);
  _statPending++;

  if (_statPending >= STAT_FLUSH_MAX) flushStats();
  else if (!_statTimer) _statTimer = setTimeout(flushStats, STAT_FLUSH_MS);
}

function flushStats() {
  clearTimeout(_statTimer);
  _statTimer = null;
  if (!_statBuf.size || !_params?.id) return;

  const lote = [..._statBuf.entries()].map(([promoId, eventos]) => ({
    promoId,
    eventos,
  }));
  _statBuf.clear();
  _statPending = 0;

  cf("registrarEstadisticasPromo", {
    localidad: _params.localidad,
    id: _params.id,
    lote,
  }).catch((e) => console.warn("track:", e.message));
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") flushStats();
});
window.addEventListener("pagehide", flushStats);
const OFERTAS_EXTRA_CSS = `

  .promo-active-card.promo-destacado{
    border-color:transparent !important;
    box-shadow:0 14px 34px -12px var(--de-c1), 0 0 26px -10px var(--de-c2);
  }
  .promo-active-card.promo-destacado::before{
    content:"";position:absolute;inset:0;padding:2px;border-radius:inherit;pointer-events:none;z-index:5;
    background:var(--de-grad);
    -webkit-mask:linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
    -webkit-mask-composite:xor;mask-composite:exclude;
  }
  .promo-active-card .promo-destacado-badge{
    position:absolute;top:44px;left:12px;z-index:3;
    padding:4px 11px;border-radius:999px;font-size:10px;font-weight:900;letter-spacing:.03em;color:#fff;
    text-shadow:0 0 3px #000,0 1px 3px #000;
    background:linear-gradient(rgba(0,0,0,.42),rgba(0,0,0,.42)), var(--de-grad);
    box-shadow:0 6px 16px -4px var(--de-c1);border:1px solid rgba(0,0,0,.35);
  }
`;

function renderActivePromos(promos, localidad) {
  const sec = document.getElementById("secPromosActivas");
  const grid = document.getElementById("promosActivasGrid");
  if (!sec || !grid) return;

  if (!promos.length) {
    sec.style.display = "none";
    _navState.ofertas = false;
    updateQuickNav();
    return;
  }

  sec.style.display = "";
  ensurePromosActivasHeader();
  grid.innerHTML = "";
  _navState.ofertas = true;
  updateQuickNav();
  injectPromoBuyStyles();
  if (!document.getElementById("ofertasExtraStyle")) {
    const st = document.createElement("style");
    st.id = "ofertasExtraStyle";
    st.textContent = OFERTAS_EXTRA_CSS;
    document.head.appendChild(st);
  }

  const esp = diaEspecialHoyPerfil(_bizRef);
  const g = esp ? gradienteDiaEspecialPerfil(esp) : null;
  const esDest = (p) => !!esp && p.destacarEspecial === true;
  promos = [...promos].sort(
    (a, b) => (esDest(b) ? 1 : 0) - (esDest(a) ? 1 : 0),
  );

  promos.forEach((p) => {
    const info = p.informacion || p;
    const img =
      p.img_container?.lista_img?.[0] || p.img_container?.logo_img || "";
    const expiry = formatExpiry(p._finMs);
    const aliasKey = _params.alias || _bizAliasKey;
    const shareUrl =
      urlCompartirPromo(aliasKey, p.id, { activa: true }) ||
      `${_baseShareUrl}/api/share?t=prms&l=${encodeURIComponent(localidad)}&pi=${p.id}`;

    const whatsappAllowed = info.contactar && info.numero;
    const shareAllowed = info.compartir;
    const precio = Number(p.precio_publicacion) || 0;
    const waMsg =
      p.mensaje_predeterminado?.whatsapp?.msje_predermindo ||
      "Hola, quiero esta oferta que vi en Geinz";
    const shareMsg =
      p.mensaje_predeterminado?.compartir?.msje_predermindo ||
      "Mira esta promo en Geinz 🎁";
    const waLink = whatsappAllowed
      ? `https://wa.me/51${info.numero.replace(/\D/g, "")}?text=${encodeURIComponent(`${waMsg}: ${shareUrl}`)}`
      : null;

    // ── Modo avanzado (igual que las promos) ──
    const cp = promoCondiciones(p.condiciones);
    const agotado = cp.agotado || (typeof p.stock === "number" && p.stock <= 0);
    const promoObj = {
      id: `activa_${p.id}`,
      precio,
      condiciones: cp.condiciones,
      sugerencias: Array.isArray(p.sugerencias) ? p.sugerencias : [],
    };
    const tieneOpc = cp.condiciones.length > 0;
    const desde = tieneOpc ? cpDesde(promoObj) : { varia: false, precio };
    const titulo = String(p.nombre || "").trim() || info.titulo || "";
    const destacado = esDest(p);
    const puedeComprarPromo = precio > 0 && _F.carrito && !agotado;

    const card = document.createElement("div");
    card.className =
      "promo-active-card" + (destacado ? " promo-destacado" : "");
    if (destacado) {
      card.style.setProperty("--de-grad", g.css);
      card.style.setProperty("--de-c1", g.c1);
      card.style.setProperty("--de-c2", g.c2);
    }
    card.innerHTML = `
      <div class="promo-active-img-wrap">
        ${expiry ? `<span class="promo-expiry-badge ${expiry.cls}">${expiry.text}</span>` : ""}
        ${destacado ? `<span class="promo-destacado-badge">Destacado por hoy</span>` : ""}
        <div class="promo-active-top-actions">
          ${puedeComprarPromo
        ? `<button type="button" class="promo-icon-btn promo-icon-buy" data-buy-promo aria-label="Comprar">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.7 12.4a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6"/></svg>
          </button>`
        : ""
      }
          ${waLink ? `<a class="promo-icon-btn promo-icon-wa" href="${waLink}" target="_blank" rel="noopener" aria-label="WhatsApp"><i class="fa-brands fa-whatsapp"></i></a>` : ""}
          ${shareAllowed
        ? `<button class="promo-icon-btn promo-icon-share-circle" data-share-url="${shareUrl}" data-share-msg="${shareMsg.replace(/"/g, "&quot;")}" aria-label="Compartir">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 3.9M15.4 6.6L8.6 10.5"/></svg>
          </button>`
        : ""
      }
        </div>
        <div class="promo-active-bottom-overlay">
          ${precio > 0 ? `<span class="promo-active-price-badge">${desde.varia ? "Desde " : ""}S/ ${desde.precio.toFixed(2)}</span>` : ""}
          <h3 class="promo-active-title">${escapeHtml(titulo)}</h3>
          ${p.deliveryGratis === true ? `<span class="promo-delivery-chip">🚚 Delivery gratis</span>` : ""}
        </div>
      </div>`;

    const imgWrapContainer = card.querySelector(".promo-active-img-wrap");
    imgWrapContainer.prepend(
      createImageWithPlaceholder({
        src: img,
        alt: titulo || "Promoción",
        onError: () => {
          imgWrapContainer.style.display = "none";
        },
      }),
    );

    const onComprarEstaPromo = puedeComprarPromo
      ? () => {
        if (bloquearSiCerrado()) return;
        trackPromo(p.id, "clics_comprar");
        agregarAlCarritoPerfil({
          promoId: `activa_${p.id}`,
          nombre: titulo,
          precio,
          imagen: img,
        });
      }
      : null;

    const datosDetalle = {
      deliveryGratis: p.deliveryGratis === true,
      img,
      titulo,
      descripcion: info.descripcion,
      precio,
      shareUrl,
      shareMsg,
      promo: promoObj, // ← activa variantes + "También puedes agregar"
      onComprar: onComprarEstaPromo,
    };

    const io = new IntersectionObserver(
      (es) => {
        if (es.some((e) => e.isIntersecting)) {
          io.disconnect();
          trackPromo(p.id, "vistas");
        }
      },
      { threshold: 0.6 },
    );
    io.observe(card);

    card
      .querySelector(".promo-icon-wa")
      ?.addEventListener("click", () => trackPromo(p.id, "clics_whatsapp"));
    card
      .querySelector(".promo-icon-share-circle")
      ?.addEventListener("click", () => trackPromo(p.id, "clics_compartir"));
    card.querySelector("[data-buy-promo]")?.addEventListener("click", (e) => {
      e.stopPropagation();
      // con opciones: primero se eligen en el diálogo
      if (tieneOpc || promoObj.sugerencias.length)
        openPromoDetailModal(datosDetalle);
      else onComprarEstaPromo();
    });

    card.style.cursor = "pointer";
    card.addEventListener("click", (e) => {
      if (e.target.closest("a, button")) return;
      openPromoDetailModal(datosDetalle);
    });
    grid.appendChild(card);
  });

  grid.querySelectorAll(".promo-icon-share-circle").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      compartirNativo({
        title: "Oferta en Geinz",
        text: btn.dataset.shareMsg || "Mira esta promo en Geinz 🎁",
        url: btn.dataset.shareUrl,
      });
    });
  });
  setupHoverCarousel("promosActivasCarouselWrap", "promosActivasGrid");
}
function urlCarritoFiltro(filtro) {
  const aliasKey = _params.alias || _bizAliasKey;
  const base = _esDominioPersonalizado
    ? "/carrito"
    : aliasKey
      ? `/perfil/${encodeURIComponent(aliasKey)}/carrito`
      : `../carrito/carrito.html?localidad=${encodeURIComponent(_params.localidad)}&id=${encodeURIComponent(_params.id)}`;
  return `${base}${base.includes("?") ? "&" : "?"}filtro=${encodeURIComponent(filtro)}`;
}

function ensurePromosActivasHeader() {
  const sec = document.getElementById("secPromosActivas");
  if (!sec || document.getElementById("promosActivasVerTodas")) return;
  if (!_F.carrito) return;

  injectPromoBuyStyles();

  let heading = [...sec.querySelectorAll("h1,h2,h3,h4,p")].find((el) =>
    el.textContent.trim().toLowerCase().includes("ofertas del momento"),
  );
  if (!heading) heading = sec.querySelector("h2, h3") || sec.firstElementChild;
  if (!heading) return;

  let headerRow = heading.parentElement;
  if (
    !headerRow ||
    !headerRow.classList.contains("promos-activas-header-row")
  ) {
    headerRow = document.createElement("div");
    headerRow.className = "promos-activas-header-row";
    heading.parentElement.insertBefore(headerRow, heading);
    headerRow.appendChild(heading);
  }

  const verTodas = document.createElement("a");
  verTodas.id = "promosActivasVerTodas";
  verTodas.className = "promos-activas-ver-todas";
  verTodas.innerHTML = `Ver todas <span aria-hidden="true">→</span>`;
  verTodas.href = urlCarritoFiltro("ofertas");
  headerRow.appendChild(verTodas);
}
// ══════════════════════════════════════════
//  NORMALIZADORES
// ══════════════════════════════════════════
const DAY_KEYS = [
  { key: "lunes", label: "Lunes" },
  { key: "martes", label: "Martes" },
  { key: "miércoles", label: "Miércoles" },
  { key: "jueves", label: "Jueves" },
  { key: "viernes", label: "Viernes" },
  { key: "sábado", label: "Sábado" },
  { key: "domingo", label: "Domingo" },
];
const FX_CSS = `
  .fx-wrap{display:flex;justify-content:center;align-items:flex-start}
  .fx-tarjeta-slot{width:100%;max-width:300px}
  `;
function ensureFidelizacionUI() {
  const sec = document.getElementById("secFidelizacion");
  if (!sec || sec.dataset.fx === "1") return;

  if (!document.getElementById("fxStyle")) {
    const st = document.createElement("style");
    st.id = "fxStyle";
    st.textContent = FX_CSS;
    document.head.appendChild(st);
  }

  sec.classList.remove("section", "glass");
  sec.classList.add("fx-wrap");
  sec.innerHTML = `<div id="fidelizacionTarjetaSlot" class="fx-tarjeta-slot"></div>`;
  sec.dataset.fx = "1";
}
function renderFidelizacion(f) {
  const meta = document.getElementById("fidelizacionMeta");
  if (!meta) return;

  const chips = [];
  if (f.vencimientoActivo) {
    chips.push(
      `<span class="fx-chip">⏳ Puntos válidos por ${f.diasVencimiento} días</span>`,
    );
    chips.push(
      `<span class="fx-chip warn">🔔 Aviso ${f.diasAviso} días antes de vencer</span>`,
    );
  } else {
    chips.push(`<span class="fx-chip">♾️ Tus puntos no vencen</span>`);
  }
  meta.innerHTML = chips.join("");
}
let _tarjetaDestroy = null;

function urlFidelizacion() {
  if (_esDominioPersonalizado) return `${_baseShareUrl}/fidelizacion`;
  const aliasKey = _params.alias || _bizAliasKey;
  const uid = _currentUid || auth.currentUser?.uid || "invitado";
  if (aliasKey)
    return `${_baseShareUrl}/perfil/${encodeURIComponent(aliasKey)}/fidelizacion/${encodeURIComponent(uid)}`;
  const url = new URL(
    "../../fidelizacion/fidelizacion_client.html",
    window.location.href,
  );
  url.searchParams.set("localidad", _params.localidad);
  url.searchParams.set("id", _params.id);
  if (uid !== "invitado") url.searchParams.set("uid", uid);
  return url.toString();
}

function irAFidelizacion() {
  irRapido(urlFidelizacion());
}

function setupHeroFlip(activa) {
  const flip = document.getElementById("heroFlip");
  const front = document.getElementById("heroFlipFront");
  const slot = document.getElementById("heroCardSlot");
  if (!flip || !front || !slot) return;

  flip.classList.toggle("has-card", activa);
  if (!activa) {
    flip.classList.remove("is-flipped");
    front.removeAttribute("role");
    front.removeAttribute("tabindex");
    desmontarTarjetaEnPerfil();
    return;
  }
  front.setAttribute("role", "button");
  front.setAttribute("aria-label", "Ver mi tarjeta de fidelización");
  front.tabIndex = 0;

  if (_heroFlipBound) return;
  _heroFlipBound = true;

  // La tarjeta se monta solo al primer giro (ahorra lecturas a Firestore)
  _heroFlipToggle = (abrir) => {
    if (abrir && !_tarjetaDestroy) {
      _tarjetaDestroy = montarTarjetaFidelizacion(slot, {
        negocioId: _params.id,
        localidad: _params.localidad,
        logoUrl: logoSrc(),
        marca: marcaActual(), // ← logo ya cargado
        fondo: "#0b0b0d",
        favicon: false,
        soloFrente: true,
        llenar: true,
        onVerTarjeta: irAFidelizacion,
      });
    }
    flip.classList.toggle("is-flipped", abrir);
  };

  front.addEventListener("click", () => _heroFlipToggle(true));
  front.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      _heroFlipToggle(true);
    }
  });
  document
    .getElementById("heroFlipBack")
    .addEventListener("click", () => _heroFlipToggle(false));
}
function desmontarTarjetaEnPerfil() {
  _tarjetaDestroy?.();
  _tarjetaDestroy = null;
}
function normalizeFidelizacion(f) {
  if (!f || f.activo !== true) return null;
  return {
    diasAviso: f.diasAviso ?? 4,
    diasVencimiento: f.diasVencimiento ?? 100,
    vencimientoActivo: f.vencimientoActivo === true,
    mensajeInactivo: f.mensajeInactivo || "",
  };
}

// Reemplaza normalizeSchedule en el archivo 2
function normalizeSchedule(h) {
  return DAY_KEYS.map(({ key, label }) => {
    const diaData = h?.[key];

    // Día marcado como cerrado
    if (!diaData || diaData.cerrado === true) {
      return {
        dia: label,
        cerrado: true,
        motivo: diaData?.motivo || null,
        bloques: [],
      };
    }

    const bloques = (diaData.bloques || []).filter(
      (b) => b.h_apertura && b.h_cierre,
    );

    return {
      dia: label,
      cerrado: false,
      motivo: null,
      bloques, // puede tener 1 (corrido) o 2 (con descanso)
    };
  });
}
function normalizeContactos(mc = {}) {
  const c = [];
  if (mc.whatsapp?.estado && mc.whatsapp.numero)
    c.push({ tipo: "whatsapp", valor: mc.whatsapp.numero, label: "WhatsApp" });
  if (mc.llamada?.estado && mc.llamada.numero)
    c.push({ tipo: "telefono", valor: mc.llamada.numero, label: "Teléfono" });
  if (mc.facebook?.estado && mc.facebook.url)
    c.push({
      tipo: "facebook",
      valor: mc.facebook.url,
      label: "Facebook",
      nombre: mc.facebook.nombre,
    });
  if (mc.instagram?.estado && mc.instagram.url)
    c.push({
      tipo: "instagram",
      valor: mc.instagram.url,
      label: "Instagram",
      nombre: mc.instagram.nombre,
    });
  if (mc.tiktok?.estado && mc.tiktok.url)
    c.push({
      tipo: "tiktok",
      valor: mc.tiktok.url,
      label: "TikTok",
      nombre: mc.tiktok.nombre,
    });
  if (mc.sitio_web?.estado && mc.sitio_web.url)
    c.push({
      tipo: "web",
      valor: mc.sitio_web.url,
      label: "Sitio Web",
      nombre: mc.sitio_web.nombre,
    });
  return c;
}
const PAYMENT_LABELS = {
  efectivo: "Efectivo",
  yape: "Yape",
  plin: "Plin",
  visa_mastercard: "Visa / Mastercard",
  agora: "Agora",
};
const PAYMENT_ICONS = {
  efectivo: "../img/efectivo_logo.webp",
  yape: "../img/yape_logo.webp",
  plin: "../img/logo_plin.webp",
  visa_mastercard: "../img/visa_logo.webp",
  agora: "../img/logo_agora.webp",
};
function normalizePagos(mp) {
  return Object.entries(mp || {})
    .filter(([, v]) => v?.enable)
    .map(([key]) => ({
      key,
      label: PAYMENT_LABELS[key] || key,
      icon: PAYMENT_ICONS[key] || "💳",
    }));
}
const _imgValida = (u) =>
  typeof u === "string" && /^(https?:|data:image|blob:)/i.test(u.trim());

function normalizeImages(it) {
  const lista = it?.lista_img || {};
  const toArr = (v) =>
    Array.isArray(v) ? v : v && typeof v === "object" ? Object.values(v) : [];
  const ambi = toArr(lista.ambientales).filter(_imgValida);
  const productos = toArr(lista.servicios_productos).filter(_imgValida);
  return { ambientales: ambi, productos, todas: [...ambi, ...productos] };
}
// Oculta la sección si no queda ninguna imagen visible
function revisarSeccionVacia(secId, gridId, navKey) {
  const sec = document.getElementById(secId);
  const grid = document.getElementById(gridId);
  if (!sec || !grid) return;
  const hayVisibles = [...grid.children].some(
    (c) => c.style.display !== "none",
  );
  sec.style.display = hayVisibles ? "" : "none";
  if (navKey) {
    _navState[navKey] = hayVisibles;
    updateQuickNav();
  }
}
const _DIA_CORTO = {
  lunes: "Lun",
  martes: "Mar",
  miercoles: "Mié",
  jueves: "Jue",
  viernes: "Vie",
  sabado: "Sáb",
  domingo: "Dom",
};
const _diaOk = (it) => !it?.dias?.length || it.dias.includes(diaHoyLima());

// Banner nuevo (items) o viejo (campos sueltos = "principal")
function bannerItemsDe(b) {
  if (!b) return {};
  if (b.items && typeof b.items === "object" && Object.keys(b.items).length)
    return b.items;
  return b.imagen ? { principal: b } : {};
}
// Primer banner que toca HOY según sus días
// Todos los banners que tocan HOY según los días del dashboard
// Todos los banners que tocan HOY según los días del dashboard
function bannersDeHoy(biz) {
  const b = biz?.banner;
  if (b?.activo !== true) return [];
  return Object.entries(bannerItemsDe(b))
    .filter(([, it]) => it?.imagen && _diaOk(it))
    .map(([id, it]) => ({ id, ...it }));
}
function diaHoyLima() {
  const en = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Lima",
    weekday: "long",
  })
    .format(new Date())
    .toLowerCase();
  return {
    sunday: "domingo",
    monday: "lunes",
    tuesday: "martes",
    wednesday: "miercoles",
    thursday: "jueves",
    friday: "viernes",
    saturday: "sabado",
  }[en];
}

// Día especial de HOY (si está activo en el perfil) o null
function diaEspecialHoyPerfil(biz) {
  const cfg = biz?.dias_especiales;
  if (!cfg || cfg.activo !== true) return null;
  const d = cfg.dias?.[diaHoyLima()];
  if (!d || d.activo !== true) return null;
  return d;
}
function gradienteDiaEspecialPerfil(d) {
  const cols =
    Array.isArray(d?.colores) && d.colores.length >= 2
      ? d.colores
      : [d?.color1 || "#f97316", d?.color2 || "#e11d48"];
  const ang = Number(d?.angulo) || 135;
  return {
    css: `linear-gradient(${ang}deg, ${cols.join(",")})`,
    c1: cols[0],
    c2: cols[cols.length - 1],
  };
}
function promoCondiciones(raw) {
  const grupos = (Array.isArray(raw) ? raw : []).map((c) => {
    const multiple = c.tipo === "multiple";
    return {
      nombre: c.nombre,
      multiple,
      obligatoria: c.obligatoria !== false,
      conCantidad: multiple && c.conCantidad === true,
      max: Number(c.max) > 0 ? Math.floor(Number(c.max)) : null,
      opciones: (c.opciones || [])
        .filter(
          (o) =>
            o.activo !== false && (typeof o.stock !== "number" || o.stock > 0),
        )
        .map((o) => ({
          exclusiva: o.exclusiva === true,
          todas: o.todas === true,
          nombre: o.nombre,
          descripcion: String(o.descripcion || "").trim(),
          imagen: "",
          costoAdicional: Number(o.costoAdicional) || 0,
          stock: typeof o.stock === "number" ? o.stock : null,
        })),
    };
  });
  const agotado = grupos.some(
    (g) => g.nombre && g.obligatoria && !g.opciones.length,
  );
  return {
    condiciones: grupos.filter((g) => g.nombre && g.opciones.length),
    agotado,
  };
}

function normalizePromos(it, biz) {
  const p = it?.lista_img?.promociones || {};
  const hoy = diaHoyLima();
  const esp = diaEspecialHoyPerfil(biz);
  const g = esp ? gradienteDiaEspecialPerfil(esp) : null;
  const lista = Object.entries(p)
    .filter(([, val]) => {
      const dias = val && typeof val === "object" ? val.dias : null;
      return !dias?.length || dias.includes(hoy);
    })
    .map(([id, val], idx) => {
      const o = typeof val === "string" ? { imagen: val } : val || {};
      if (!o.imagen) return null;
      const cp = promoCondiciones(o.condiciones);
      return {
        id,
        url: o.imagen,
        titulo: String(o.nombre || "").trim() || `Promoción ${idx + 1}`,
        descripcion: String(o.descripcion || "").trim(),
        precio: Number(o.precio) || 0,
        condiciones: cp.condiciones,
        sugerencias: Array.isArray(o.sugerencias) ? o.sugerencias : [],
        agotado: cp.agotado || (typeof o.stock === "number" && o.stock <= 0),
        destacado: !!esp && o.destacarEspecial === true,
        destacadoTexto: esp ? String(esp.titulo || "").trim() : "",
        destacadoGrad: g?.css || "",
        destacadoC1: g?.c1 || "",
        destacadoC2: g?.c2 || "",
        deliveryGratis: o.deliveryGratis === true,
      };
    })
    .filter(Boolean);
  return lista.sort((a, b) => (b.destacado ? 1 : 0) - (a.destacado ? 1 : 0));
}
const AMENITY_ICONS = {
  "zona expandida": "🏢",
  "camaras de seguridad": "📷",
  "servicios higenicos": "🚻",
  wifi: "📶",
  "sala de espera": "🛋️",
  "mesa para niños": "👶",
  "sala de juegos": "🎮",
  estacionamiento: "🅿️",
  enchufe: "🔌",
  "aire acondicionado": "❄️",
  "ingreso con mascotas": "🐾",
};
function normalizeAmenities(sc) {
  const r = [];
  (sc || []).forEach((obj) => {
    Object.entries(obj).forEach(([name, en]) => {
      if (en) r.push({ name, icon: AMENITY_ICONS[name.toLowerCase()] || "✅" });
    });
  });
  return r;
}

// ══════════════════════════════════════════
//  HELPERS
// ══════════════════════════════════════════
function copyToClipboard(txt) {
  navigator.clipboard
    .writeText(txt)
    .then(() => showToast())
    .catch(() => {
      const t = document.createElement("textarea");
      t.value = txt;
      t.style.cssText = "position:fixed;opacity:0";
      document.body.appendChild(t);
      t.select();
      document.execCommand("copy");
      document.body.removeChild(t);
      showToast();
    });
}
// ══════════════════════════════════════════
//  COMPARTIR (nativo + panel de respaldo)
// ══════════════════════════════════════════
const SHARE_SHEET_CSS = `
  .share-sheet{
    position:fixed;inset:0;z-index:10020;
    background:rgba(3,3,3,.55);
    -webkit-backdrop-filter:blur(0px);backdrop-filter:blur(0px);
    display:flex;align-items:flex-end;justify-content:center;
    opacity:0;visibility:hidden;
    transition:opacity .3s ease, visibility .3s ease, backdrop-filter .4s ease, -webkit-backdrop-filter .4s ease;
  }
  .share-sheet.open{opacity:1;visibility:visible;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);}
  .share-sheet-box{
    width:100%;max-width:440px;background:#0b0b0d;
    border:1px solid rgba(var(--dr),var(--dg),var(--db),.3);border-bottom:none;
    border-radius:26px 26px 0 0;
    padding:12px 20px calc(22px + env(safe-area-inset-bottom,0px));
    transform:translateY(40px);opacity:0;
    transition:transform .42s cubic-bezier(.22,.85,.32,1), opacity .3s ease;
    box-shadow:0 -25px 60px -14px rgba(0,0,0,.7), 0 0 40px -10px rgba(var(--dr),var(--dg),var(--db),.3);
  }
  .share-sheet.open .share-sheet-box{transform:translateY(0);opacity:1;}
  .share-sheet-handle{width:40px;height:4px;border-radius:999px;background:rgba(255,255,255,.22);margin:0 auto 16px;}
  .share-sheet-title{font-size:16px;font-weight:800;color:#fff;margin:0 0 4px;text-align:center;}
  .share-sheet-sub{font-size:12.5px;color:#9c9ca3;margin:0 0 20px;text-align:center;
    white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
  .share-sheet-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:16px 8px;}
  .share-opt{
    display:flex;flex-direction:column;align-items:center;gap:8px;
    background:none;border:none;cursor:pointer;text-decoration:none;color:#d4d4d8;
    font-size:11.5px;font-weight:600;padding:0;
  }
  .share-opt-ico{
    width:54px;height:54px;border-radius:50%;display:flex;align-items:center;justify-content:center;
    font-size:22px;color:#fff;transition:transform .2s cubic-bezier(.34,1.4,.4,1), filter .2s ease;
    box-shadow:0 8px 18px -6px rgba(0,0,0,.6);
  }
  .share-opt:hover .share-opt-ico{transform:translateY(-3px) scale(1.06);filter:brightness(1.1);}
  .share-opt:active .share-opt-ico{transform:scale(.94);}
  .share-sheet-cancel{
    width:100%;margin-top:22px;padding:13px;border-radius:14px;cursor:pointer;
    background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1);
    color:#d4d4d8;font-weight:700;font-size:13.5px;
  }
  @media (min-width:768px){
    .share-sheet{align-items:center;padding:24px;}
    .share-sheet-box{border-radius:26px;border-bottom:1px solid rgba(var(--dr),var(--dg),var(--db),.3);transform:translateY(18px) scale(.95);}
    .share-sheet.open .share-sheet-box{transform:none;}
  }
  `;

function injectShareSheetStyles() {
  if (document.getElementById("shareSheetStyle")) return;
  const st = document.createElement("style");
  st.id = "shareSheetStyle";
  st.textContent = SHARE_SHEET_CSS;
  document.head.appendChild(st);
}

function cerrarShareSheet() {
  document.getElementById("shareSheet")?.classList.remove("open");
  document.body.style.overflow = "";
}

function abrirShareSheet({ title, text, url }) {
  injectShareSheetStyles();
  let sheet = document.getElementById("shareSheet");
  if (!sheet) {
    sheet = document.createElement("div");
    sheet.id = "shareSheet";
    sheet.className = "share-sheet";
    sheet.innerHTML = `
        <div class="share-sheet-box">
          <div class="share-sheet-handle"></div>
          <h3 class="share-sheet-title">Compartir</h3>
          <p class="share-sheet-sub" id="shareSheetSub"></p>
          <div class="share-sheet-grid" id="shareSheetGrid"></div>
          <button type="button" class="share-sheet-cancel" id="shareSheetCancel">Cancelar</button>
        </div>`;
    document.body.appendChild(sheet);
    sheet.addEventListener("click", (e) => {
      if (e.target === sheet) cerrarShareSheet();
    });
    sheet
      .querySelector("#shareSheetCancel")
      .addEventListener("click", cerrarShareSheet);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && sheet.classList.contains("open"))
        cerrarShareSheet();
    });
  }

  const full = `${text}\n${url}`.trim();
  const enc = encodeURIComponent;
  document.getElementById("shareSheetSub").textContent = title || url;

  const opciones = [
    {
      label: "WhatsApp",
      icon: "fa-brands fa-whatsapp",
      bg: "#25D366",
      href: `https://wa.me/?text=${enc(full)}`,
    },
    {
      label: "Facebook",
      icon: "fa-brands fa-facebook-f",
      bg: "#1877F2",
      href: `https://www.facebook.com/sharer/sharer.php?u=${enc(url)}`,
    },
    {
      label: "X",
      icon: "fa-brands fa-x-twitter",
      bg: "#111",
      href: `https://twitter.com/intent/tweet?text=${enc(text)}&url=${enc(url)}`,
    },
    {
      label: "Telegram",
      icon: "fa-brands fa-telegram",
      bg: "#229ED9",
      href: `https://t.me/share/url?url=${enc(url)}&text=${enc(text)}`,
    },
    {
      label: "Correo",
      icon: "fa-solid fa-envelope",
      bg: "#6b7280",
      href: `mailto:?subject=${enc(title || text)}&body=${enc(full)}`,
    },
    {
      label: "Copiar enlace",
      icon: "fa-solid fa-link",
      bg: "rgba(var(--dr),var(--dg),var(--db),.95)",
      copy: true,
    },
  ];

  const grid = document.getElementById("shareSheetGrid");
  grid.innerHTML = "";
  opciones.forEach((o) => {
    const el = document.createElement(o.copy ? "button" : "a");
    el.className = "share-opt";
    if (o.copy) {
      el.type = "button";
      el.addEventListener("click", () => {
        copyToClipboard(full);
        cerrarShareSheet();
      });
    } else {
      el.href = o.href;
      el.target = "_blank";
      el.rel = "noopener";
      el.addEventListener("click", () => setTimeout(cerrarShareSheet, 150));
    }
    el.innerHTML = `<span class="share-opt-ico" style="background:${o.bg}"><i class="${o.icon}"></i></span>${o.label}`;
    grid.appendChild(el);
  });

  sheet.classList.remove("open");
  void sheet.offsetHeight;
  requestAnimationFrame(() =>
    requestAnimationFrame(() => sheet.classList.add("open")),
  );
  document.body.style.overflow = "hidden";
}

/* Llamar SIEMPRE directo desde un click (sin await antes). */
async function compartirNativo({ title = "", text = "", url = "" }) {
  const payload = { title, text, url };
  if (navigator.share) {
    try {
      if (!navigator.canShare || navigator.canShare(payload)) {
        await navigator.share(payload);
        return;
      }
    } catch (e) {
      if (e && e.name === "AbortError") return; // el usuario cerró el diálogo: no hacer nada
      // otro error → cae al panel de respaldo
    }
  }
  abrirShareSheet({ title, text, url });
}
function createImageWithPlaceholder({
  src,
  alt = "",
  onError,
  onClick,
  useLogoFallback = false,
}) {
  const wrap = document.createElement("div");
  wrap.className = "img-ph-wrap";

  // No hay imagen desde el inicio (producto sin foto) → placeholder de logo directo
  if (!src && useLogoFallback) {
    wrap.appendChild(createLogoPlaceholder(alt));
    wrap.classList.add("loaded");
    if (onClick) wrap.addEventListener("click", onClick);
    return wrap;
  }

  const img = document.createElement("img");
  img.alt = alt;
  img.loading = "lazy";
  img.decoding = "async";

  img.onload = () => {
    img.classList.add("loaded");
    wrap.classList.add("loaded");
  };
  img.onerror = () => {
    if (useLogoFallback) {
      wrap.innerHTML = "";
      wrap.appendChild(createLogoPlaceholder(alt));
      wrap.classList.add("loaded");
      return;
    }
    if (onError) onError(wrap, img);
    else wrap.remove();
  };

  img.src = src;
  wrap.appendChild(img);

  if (onClick) wrap.addEventListener("click", onClick);
  return wrap;
}

function showToast(msg) {
  const el = document.getElementById("toast");
  if (!el) return;
  if (msg) el.textContent = msg;
  el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 2400);
}
function ocultarNumero(n) {
  const l = n.replace(/\D/g, "");
  return l.length <= 3 ? l : l.slice(0, 3) + "******";
}

// ══════════════════════════════════════════
//  RENDER CONTACTOS
// ══════════════════════════════════════════
const CONTACT_META = {
  whatsapp: {
    icon: "/img/whatsapp_icon.png",
    getHref: (c) => `https://wa.me/${c.valor.replace(/\D/g, "")}`,
  },
  telefono: {
    icon: "/img/llamada_icon.png",
    getHref: (c) => `tel:${c.valor}`,
  },
  facebook: { icon: "/img/facebook_icon.webp", getHref: (c) => c.valor },
  instagram: { icon: "/img/instagram_icon.webp", getHref: (c) => c.valor },
  tiktok: { icon: "/img/tik_tok_icon.webp", getHref: (c) => c.valor },
  web: { icon: "/img/sitio-web.webp", getHref: (c) => c.valor },
};
function pintarContactoModal() {
  const list = document.getElementById("contactoList");
  if (!list) return;
  list.innerHTML = "";

  _contactosCache.forEach((c) => {
    const meta = CONTACT_META[c.tipo] || { icon: "", getHref: (x) => x.valor };
    const displayVal =
      c.tipo === "whatsapp" || c.tipo === "telefono"
        ? ocultarNumero(c.valor)
        : c.nombre || c.valor;

    const row = document.createElement("div");
    row.style.cssText =
      "display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:12px;border:1px solid var(--border,rgba(255,255,255,.08));background:var(--surface,rgba(255,255,255,.03));margin-bottom:8px;";
    row.innerHTML = `
        <img src="${meta.icon}" alt="${escapeHtml(c.tipo)}"
          style="width:30px;height:30px;object-fit:cover;border-radius:50%;flex-shrink:0;">
        <div style="flex:1;min-width:0;overflow:hidden">
          <div style="font-size:11px;color:var(--muted);text-transform:uppercase;letter-spacing:.06em;font-weight:600">${escapeHtml(c.label)}</div>
          <div style="font-size:14px;font-weight:500;margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(displayVal)}</div>
        </div>
        <button type="button" class="copy-btn" data-copy="${escapeHtml(c.valor)}"
          style="width:34px;height:34px;border:none;border-radius:10px;cursor:pointer;background:#1d1633;display:flex;align-items:center;justify-content:center;flex-shrink:0;">📋</button>
        <a href="${escapeHtml(meta.getHref(c))}" target="_blank" rel="noopener"
          style="padding:6px 14px;border-radius:99px;background:linear-gradient(135deg,rgb(var(--dr),var(--dg),var(--db)),rgba(var(--dr),var(--dg),var(--db),.7));color:#fff;font-size:12.5px;font-weight:700;text-decoration:none;white-space:nowrap;border:1px solid rgba(255,255,255,.06);box-shadow:0 0 20px rgba(var(--dr),var(--dg),var(--db),.28);">ir</a>
      `;
    list.appendChild(row);
  });

  list.querySelectorAll(".copy-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const value = btn.dataset.copy;
      try {
        await navigator.clipboard.writeText(value);
      } catch {
        const t = document.createElement("textarea");
        t.value = value;
        t.style.cssText = "position:fixed;opacity:0";
        document.body.appendChild(t);
        t.select();
        document.execCommand("copy");
        document.body.removeChild(t);
      }
      btn.textContent = "✅";
      setTimeout(() => (btn.textContent = "📋"), 1400);
    });
  });
}

function abrirContactoModal() {
  injectMetodosModalStyles();
  let modal = document.getElementById("contactoModal");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "contactoModal";
    modal.className = "metodos-modal";
    modal.innerHTML = `
        <div class="metodos-modal-box">
          <div class="metodos-modal-header">
            <h3 class="metodos-modal-title">Contacto</h3>
            <button class="metodos-modal-close" id="contactoModalClose" aria-label="Cerrar">✕</button>
          </div>
          <div id="contactoList"></div>
        </div>`;
    document.body.appendChild(modal);

    modal.addEventListener("click", (e) => {
      if (e.target.id === "contactoModal") cerrarContactoModal();
    });
    document
      .getElementById("contactoModalClose")
      .addEventListener("click", cerrarContactoModal);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && modal.classList.contains("open"))
        cerrarContactoModal();
    });
  }

  pintarContactoModal();

  modal.classList.remove("open");
  void modal.offsetHeight;
  requestAnimationFrame(() =>
    requestAnimationFrame(() => modal.classList.add("open")),
  );
  document.body.style.overflow = "hidden";
}

function cerrarContactoModal() {
  document.getElementById("contactoModal")?.classList.remove("open");
  document.body.style.overflow = "";
}

function updateQuickNav() {
  const row = document.getElementById("quickNavRow");
  if (!row) return;
  row.innerHTML = "";
  const items = [
    _navState.ofertas && {
      emoji: "🔥",
      label: "Ofertas",
      target: "secPromosActivas",
    },
    _navState.productos && {
      emoji: "⭐",
      label: "Lo mejor",
      target: "secProductos",
    },
    _navState.ambientes && {
      emoji: "🌿",
      label: "Ambientes",
      target: "secAmbientes",
    },
    _navState.carta && {
      emoji: "📖",
      label: "Carta digital",
      target: "secCarta",
    },
    _navState.metodos && {
      emoji: "💳",
      label: "Métodos y más",
      target: "__metodos",
    },
  ].filter(Boolean);

  items.forEach(({ emoji, label, target }) => {
    const btn = document.createElement("button");
    btn.className = "nav-chip";
    btn.innerHTML = `<span class="emoji">${emoji}</span> ${label}`;
    btn.addEventListener("click", () => {
      if (target === "__metodos") return abrirMetodosModal();
      document
        .getElementById(target)
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    row.appendChild(btn);
  });
}
// ══════════════════════════════════════════
//  STATUS BADGE
// ══════════════════════════════════════════
// ══════════════════════════════════════════
//  STATUS BADGE (compatible con nuevo formato de bloques)
// ══════════════════════════════════════════
const _hMin = (t) => {
  if (!t) return null;
  const [h, m] = String(t).split(":").map(Number);
  return h * 60 + (m || 0);
};

// Si está abierto ahora devuelve { cierraEn (min), hCierre }, si no null.
// Incluye horarios que pasan la medianoche (hoy y los de ayer que siguen vigentes).
function estadoAbiertoAhora(horario) {
  if (!horario) return null;
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const idxHoy = [6, 0, 1, 2, 3, 4, 5][now.getDay()];
  const idxAyer = (idxHoy + 6) % 7;

  const hoy = horario[idxHoy];
  if (hoy && !hoy.cerrado) {
    for (const b of hoy.bloques || []) {
      const a = _hMin(b.h_apertura);
      let c = _hMin(b.h_cierre);
      if (a === null || c === null) continue;
      if (c <= a) c += 1440; // cierra pasada la medianoche
      if (nowMin >= a && nowMin < c)
        return { cierraEn: c - nowMin, hCierre: b.h_cierre };
    }
  }

  const ayer = horario[idxAyer];
  if (ayer && !ayer.cerrado) {
    for (const b of ayer.bloques || []) {
      const a = _hMin(b.h_apertura);
      const c = _hMin(b.h_cierre);
      if (a === null || c === null) continue;
      if (c <= a && nowMin < c)
        return { cierraEn: c - nowMin, hCierre: b.h_cierre };
    }
  }
  return null;
}
function calcStatus(horario) {
  const now = new Date();
  const DIAS_ES = [
    "domingo",
    "lunes",
    "martes",
    "miércoles",
    "jueves",
    "viernes",
    "sábado",
  ];
  const diaKey = DIAS_ES[now.getDay()]; // clave directa en el objeto horario_atencion

  const badge = document.getElementById("statusBadge");
  const stxt = document.getElementById("statusText");

  // Buscar el día de hoy en el array normalizado (que viene de normalizeSchedule)
  // horario aquí ya es el resultado de normalizeSchedule → array de 7 elementos
  const DAY_KEYS_ORDER = [
    "lunes",
    "martes",
    "miércoles",
    "jueves",
    "viernes",
    "sábado",
    "domingo",
  ];
  const map = [6, 0, 1, 2, 3, 4, 5]; // getDay() → índice en el array normalizado
  const todayIdx = map[now.getDay()];
  const today = horario[todayIdx];

  const toMin = (t) => {
    if (!t) return null;
    const [h, m] = t.split(":").map(Number);
    return h * 60 + m;
  };

  const nowMin = now.getHours() * 60 + now.getMinutes();

  const formatDur = (mins) => {
    const h = Math.floor(mins / 60),
      m = mins % 60;
    if (h > 0 && m > 0) return `${h}h ${m}m`;
    if (h > 0) return `${h}h`;
    return `${m}m`;
  };
  const abierto = estadoAbiertoAhora(horario);
  if (abierto) {
    badge.className = "status-badge open";
    stxt.textContent =
      abierto.cierraEn <= 30
        ? `Cierra pronto · ${abierto.hCierre}`
        : `Cierra en ${formatDur(abierto.cierraEn)} · ${abierto.hCierre}`;
    return;
  }
  // Día cerrado
  if (!today || today.cerrado || !today.bloques?.length) {
    const motivoTexto = today?.motivo ? ` · ${today.motivo}` : "";

    // Buscar próxima apertura
    for (let i = 1; i <= 7; i++) {
      const next = horario[(todayIdx + i) % 7];
      if (!next?.cerrado && next?.bloques?.length) {
        const label = i === 1 ? "mañana" : next.dia;
        badge.className = "status-badge closed";
        stxt.textContent = `Cerrado${motivoTexto} · Abre ${i === 1 ? "mañana" : "el " + label} a las ${next.bloques[0].h_apertura}`;
        return;
      }
    }
    badge.className = "status-badge closed";
    stxt.textContent = `Cerrado${motivoTexto}`;
    return;
  }

  // Aún no abre (primer bloque futuro de hoy)
  for (const bloque of today.bloques) {
    const apertura = toMin(bloque.h_apertura);
    if (apertura !== null && apertura > nowMin) {
      const diff = apertura - nowMin;
      badge.className = "status-badge closed";
      stxt.textContent = `Abre hoy en ${formatDur(diff)} · ${bloque.h_apertura}`;
      return;
    }
  }

  // Ya cerró hoy — buscar próximo día
  for (let i = 1; i <= 7; i++) {
    const next = horario[(todayIdx + i) % 7];
    if (!next?.cerrado && next?.bloques?.length) {
      const label = i === 1 ? "mañana" : `el ${next.dia}`;
      badge.className = "status-badge closed";
      stxt.textContent = `Abre ${label} a las ${next.bloques[0].h_apertura}`;
      return;
    }
  }

  badge.className = "status-badge closed";
  stxt.textContent = "Cerrado temporalmente";
}

// ══════════════════════════════════════════
//  CARRUSEL COMPLETO
// ══════════════════════════════════════════
let fullCurrentSlide = 0,
  fullTotalSlides = 0,
  fullAutoTimer = null;
function buildFullGallery(images) {
  const track = document.getElementById("fullGalleryTrack");
  const dotsContainer = document.getElementById("fullGalleryDots");
  if (!track || !dotsContainer) return;
  track.innerHTML = "";
  dotsContainer.innerHTML = "";
  if (!images.length) return;
  fullTotalSlides = images.length;
  images.forEach((src, i) => {
    const slide = document.createElement("div");
    slide.className = "full-gallery-slide";
    const imgWrap = createImageWithPlaceholder({
      src,
      alt: `Galería ${i + 1}`,
      onError: () => {
        slide.style.display = "none";
      },
    });
    slide.appendChild(imgWrap);
    track.appendChild(slide);
    const dot = document.createElement("div");
    dot.className = "full-gallery-dot" + (i === 0 ? " active" : "");
    dot.addEventListener("click", () => {
      goFullSlide(i);
      resetFullAuto();
    });
    dotsContainer.appendChild(dot);
  });
  goFullSlide(0);
  startFullAuto();
}
function goFullSlide(n) {
  if (!fullTotalSlides) return;
  fullCurrentSlide =
    ((n % fullTotalSlides) + fullTotalSlides) % fullTotalSlides;
  document.getElementById("fullGalleryTrack").style.transform =
    `translateX(-${fullCurrentSlide * 100}%)`;
  document
    .querySelectorAll(".full-gallery-dot")
    .forEach((d, i) => d.classList.toggle("active", i === fullCurrentSlide));
}
function startFullAuto() {
  if (fullAutoTimer) clearInterval(fullAutoTimer);
  fullAutoTimer = setInterval(() => goFullSlide(fullCurrentSlide + 1), 4000);
}
function resetFullAuto() {
  clearInterval(fullAutoTimer);
  startFullAuto();
}

function showSnackbar(msg) {
  let sb = document.getElementById("snackbar-geinz");
  if (!sb) {
    sb = document.createElement("div");
    sb.id = "snackbar-geinz";
    sb.style.cssText = `
        position:fixed;bottom:32px;left:50%;transform:translateX(-50%) translateY(80px);
        background:#111;color:#fff;padding:14px 22px;border-radius:10px;
        font-size:14px;font-weight:500;box-shadow:0 4px 20px rgba(0,0,0,0.4);
        z-index:9999;transition:transform .3s cubic-bezier(.4,0,.2,1),opacity .3s;
        opacity:0;max-width:320px;text-align:center;line-height:1.4;
      `;
    document.body.appendChild(sb);
  }
  sb.textContent = msg;
  sb.style.transform = "translateX(-50%) translateY(0)";
  sb.style.opacity = "1";
  clearTimeout(sb._timer);
  sb._timer = setTimeout(() => {
    sb.style.transform = "translateX(-50%) translateY(80px)";
    sb.style.opacity = "0";
  }, 3500);
}
// ══════════════════════════════════════════
//  RENDER PRINCIPAL
// ══════════════════════════════════════════

// ══════════════════════════════════════════
//  LIGHTBOX / CARRUSEL ESTILO IG
// ══════════════════════════════════════════
const LIGHTBOX_CSS = `
  .lightbox-modal {
      position: fixed;
      inset: 0;
      z-index: 10000;
      background: rgba(3,3,3,0.94);
      backdrop-filter: blur(6px);
      display: flex;
      align-items: center;
      justify-content: center;
      opacity: 0;
      visibility: hidden;
  transition: opacity 0.28s ease, visibility 0.28s ease;
      touch-action: none;
      overscroll-behavior: contain;
  }
    .lightbox-modal.open {
      opacity: 1;
      visibility: visible;
    }
  .lightbox-stage {
      width: 100%;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 40px;
      box-sizing: border-box;
      overflow: hidden;
      touch-action: none;
  }
  .lightbox-stage img {
      max-width: 90vw;
      max-height: 85vh;
      object-fit: contain;
      border-radius: 18px;
      box-shadow: 0 30px 80px rgba(0,0,0,0.6);
      opacity: 0;
      transform: scale(0.96);
      transition: opacity 0.32s ease, transform 0.32s cubic-bezier(.2,.8,.2,1);
      touch-action: none;
      cursor: zoom-in;
  }
      .lightbox-stage img.zoomed {
      cursor: grab;
  }
    .lightbox-stage img.show {
      opacity: 1;
      transform: scale(1);
    }
    .lightbox-close {
      position: absolute;
      top: 20px;
      right: 24px;
      width: 44px;
      height: 44px;
      border-radius: 50%;
      border: none;
      background: rgba(255,255,255,0.08);
      color: #fff;
      font-size: 18px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: background 0.2s ease, transform 0.15s ease;
    }
    .lightbox-close:hover { background: rgba(255,255,255,0.18); transform: scale(1.05); }
    .lightbox-nav {
      position: absolute;
      top: 50%;
      transform: translateY(-50%);
      width: 52px;
      height: 52px;
      border-radius: 50%;
      border: none;
      background: rgba(255,255,255,0.08);
      color: #fff;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: background 0.2s ease, transform 0.15s ease;
    }
    .lightbox-nav:hover { background: rgba(255,255,255,0.2); transform: translateY(-50%) scale(1.08); }
    .lightbox-prev { left: 20px; }
    .lightbox-next { right: 20px; }
    .lightbox-counter {
      position: absolute;
      bottom: 24px;
      left: 50%;
      transform: translateX(-50%);
      color: rgba(255,255,255,0.75);
      font-size: 13px;
      font-weight: 600;
      letter-spacing: 0.04em;
      background: rgba(255,255,255,0.08);
      padding: 6px 14px;
      border-radius: 20px;
    }
        .lightbox-close,
    .lightbox-nav,
    .lightbox-counter {
      z-index: 10;
    }
    @media (max-width: 640px) {
      .lightbox-nav { width: 44px; height: 44px; }
      .lightbox-prev { left: 8px; }
      .lightbox-next { right: 8px; }
      .lightbox-stage { padding: 16px; }
    }
  `;

const CARTA_TEXT_CSS = `
  .carta-desc-box {
      max-width: 780px;
      margin: 0 0 28px;
      padding: 16px 20px;
      border-radius: 18px;
      background: var(--surface, rgba(255,255,255,0.03));
      border: 1px solid var(--border, rgba(255,255,255,0.08));
      border-left: 3px solid rgb(var(--dr), var(--dg), var(--db));
      color: #d4d4d8;
      font-size: 14.5px;
      line-height: 1.6;
      opacity: 0;
      transform: translateY(-6px);
      transition: opacity 0.28s ease, transform 0.28s ease;
  }
  .carta-desc-box.show {
      opacity: 1;
      transform: translateY(0);
  }
  .carta-desc-box:empty,
  .carta-desc-box.hidden {
      display: none;
  }
      .lightbox-stage{ position:relative; }

  .lightbox-loader{
    position:absolute; inset:0;
    display:flex; align-items:center; justify-content:center;
    pointer-events:none;
    opacity:0; visibility:hidden;
    transition:opacity .25s ease, visibility .25s ease;
  }
  .lightbox-loader.show{ opacity:1; visibility:visible; }

  .lightbox-loader-card{
    position:relative; overflow:hidden;
    width:min(72vw,460px); height:min(52vh,460px);
    border-radius:18px;
    display:flex; flex-direction:column; align-items:center; justify-content:center; gap:14px;
    background:linear-gradient(135deg, rgba(var(--dr),var(--dg),var(--db),.24), rgba(var(--dr),var(--dg),var(--db),.06));
    border:1px solid rgba(255,255,255,.06);
  }
  .lightbox-loader-card::after{
    content:""; position:absolute; inset:0;
    background:linear-gradient(90deg, transparent 0%, rgba(255,255,255,.05) 45%, rgba(255,255,255,.12) 50%, rgba(255,255,255,.05) 55%, transparent 100%);
    background-size:200% 100%;
    animation:lb-shimmer 1.6s infinite;
  }
  .lightbox-loader-spinner{
    position:relative; z-index:1;
    width:40px; height:40px; border-radius:50%;
    border:3px solid rgba(var(--dr),var(--dg),var(--db),.25);
    border-top-color:rgba(var(--dr),var(--dg),var(--db),.95);
    animation:lb-spin .75s linear infinite;
  }
  .lightbox-loader-msg{
    display:none; position:relative; z-index:1;
    font-size:13px; font-weight:600; color:rgba(255,255,255,.75);
  }
  .lightbox-loader.error .lightbox-loader-spinner{ display:none; }
  .lightbox-loader.error .lightbox-loader-msg{ display:block; }
  .lightbox-loader.error .lightbox-loader-card::after{ animation:none; opacity:0; }

  @keyframes lb-spin{ to{ transform:rotate(360deg); } }
  @keyframes lb-shimmer{ 0%{background-position:200% 0;} 100%{background-position:-200% 0;} }

  /* Lightbox de reseñas: tarjeta ajustada a su stage + fade de la imagen al cargar */
  .rv-lightbox-stage .lightbox-loader-card{ width:min(80%,460px); height:min(80%,460px); }
  .rv-lightbox-stage img{ opacity:0; transition:opacity .3s ease; }
  .rv-lightbox-stage img.show{ opacity:1; }
  `;

function injectCartaTextStyles() {
  if (document.getElementById("cartaTextStyle")) return;
  const style = document.createElement("style");
  style.id = "cartaTextStyle";
  style.textContent = CARTA_TEXT_CSS;
  document.head.appendChild(style);
}

let _lightboxImages = [];
let _lightboxIndex = 0;
let _lightboxBound = false;
let _panzoomInstance = null;

const MESAS_CSS = `
  .mesa-chip.mesa-pendiente-reserva{cursor:not-allowed;opacity:.65;border-color:rgba(251,191,36,.55);background:rgba(251,191,36,.1);}
  .mesas-grid{display:flex;flex-wrap:wrap;gap:12px;}
  .mesas-multi-wrap{display:flex;gap:10px;flex-wrap:wrap;margin-top:16px;}
  .mesas-multi-wrap input{flex:1;min-width:160px;padding:12px 14px;border-radius:12px;border:1px solid var(--border,rgba(255,255,255,.1));background:var(--surface,rgba(255,255,255,.04));color:#fff;font-size:14px;}
  .mesas-multi-btn{padding:12px 18px;border:none;border-radius:12px;font-weight:700;font-size:13px;color:#fff;cursor:pointer;background:linear-gradient(135deg,rgb(var(--dr),var(--dg),var(--db)),rgba(var(--dr),var(--dg),var(--db),.7));white-space:nowrap;}
  .mesa-reserva-error{font-size:12px;color:#ff6b6b;margin:-6px 0 10px;min-height:14px;display:none;}
  .mesa-reserva-error.show{display:block;}
  .mesa-chip{min-width:84px;padding:14px 18px;border-radius:16px;text-align:center;font-weight:700;font-size:13px;border:1px solid var(--border,rgba(255,255,255,.08));background:var(--surface,rgba(255,255,255,.03));transition:transform .18s ease,box-shadow .18s ease,border-color .18s ease;user-select:none;}
  .mesa-chip .mesa-num{display:block;font-size:20px;font-weight:900;margin-bottom:4px;}
  .mesa-chip .mesa-estado{display:block;font-size:10px;text-transform:uppercase;letter-spacing:.08em;opacity:.75;}
  .mesa-chip.mesa-libre{cursor:pointer;border-color:rgba(var(--dr),var(--dg),var(--db),.55);background:rgba(var(--dr),var(--dg),var(--db),.12);}
  .mesa-chip.mesa-libre:hover{transform:translateY(-2px);box-shadow:0 0 18px rgba(var(--dr),var(--dg),var(--db),.35);border-color:rgba(var(--dr),var(--dg),var(--db),.8);}
  .mesa-chip.mesa-ocupada,.mesa-chip.mesa-reservada{cursor:not-allowed;opacity:.45;}
  .mesa-reserva-modal{position:fixed;inset:0;z-index:10001;background:rgba(3,3,3,.75);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;opacity:0;visibility:hidden;transition:opacity .25s ease, visibility .25s ease;padding:20px;}
  .mesa-reserva-modal.open{opacity:1;visibility:visible;}
  .mesa-reserva-box{width:100%;max-width:340px;background:#0b0b0d;border:1px solid rgba(var(--dr),var(--dg),var(--db),.35);border-radius:24px;padding:24px 22px;position:relative;transform:scale(.96);transition:transform .25s ease;}
  .mesa-reserva-modal.open .mesa-reserva-box{transform:scale(1);}
  .mesa-reserva-close{position:absolute;top:14px;right:14px;width:32px;height:32px;border:none;border-radius:50%;background:rgba(255,255,255,.08);color:#fff;cursor:pointer;}
  .mesa-reserva-box h3{font-size:18px;font-weight:800;margin:0 0 4px;color:#fff;}
  .mesa-reserva-sub{font-size:12px;color:#9c9ca3;margin:0 0 18px;}
  .mesa-reserva-box input{width:100%;padding:12px 14px;margin-bottom:12px;border-radius:12px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.04);color:#fff;font-size:14px;box-sizing:border-box;}
  .mesa-reserva-box input:focus{outline:none;border-color:rgba(var(--dr),var(--dg),var(--db),.6);}
  .mesa-reserva-hora-label{display:block;font-size:11px;color:#9c9ca3;margin:-4px 0 6px;text-transform:uppercase;letter-spacing:.06em;}
  .mesa-reserva-submit{width:100%;padding:13px;border:none;border-radius:12px;font-weight:700;font-size:14px;color:#fff;cursor:pointer;background:linear-gradient(135deg,rgb(var(--dr),var(--dg),var(--db)),rgba(var(--dr),var(--dg),var(--db),.7));}
  .mesa-reserva-nombre-loader{
    width:100%;
    height:4px;
    border-radius:4px;
    background:rgba(255,255,255,.08);
    overflow:hidden;
    margin:-8px 0 12px;
    display:none;
  }
  .mesa-reserva-nombre-loader.show{ display:block; }
  .mesa-reserva-nombre-loader-fill{
    width:40%;
    height:100%;
    border-radius:4px;
    background:linear-gradient(90deg, rgba(var(--dr),var(--dg),var(--db),.9), rgba(var(--dr),var(--dg),var(--db),.4));
    animation: mesa-nombre-indeterminate 1.1s ease-in-out infinite;
  }
  @keyframes mesa-nombre-indeterminate{
    0%{ transform:translateX(-100%); }
    50%{ transform:translateX(60%); }
    100%{ transform:translateX(220%); }
  }
    /* ── Popup de reserva de mesa: entrada suave ── */
  #mesaReservaModal.mesa-reserva-modal{
    background:rgba(3,3,3,.55);
    -webkit-backdrop-filter:blur(0px); backdrop-filter:blur(0px);
    transition:opacity .3s ease, visibility .3s ease, backdrop-filter .4s ease, -webkit-backdrop-filter .4s ease;
  }
  #mesaReservaModal.mesa-reserva-modal.open{ -webkit-backdrop-filter:blur(8px); backdrop-filter:blur(8px); }
  #mesaReservaModal .mesa-reserva-box{
    max-height:calc(100dvh - 40px); overflow-y:auto;
    opacity:0; transform:translateY(26px) scale(.94);
    transition:transform .45s cubic-bezier(.22,.85,.32,1), opacity .3s ease;
  }
  #mesaReservaModal.open .mesa-reserva-box{ opacity:1; transform:translateY(0) scale(1); }

  .mesa-reserva-hora-chips{
    display:flex; flex-wrap:wrap; gap:8px;
    margin-bottom:14px; max-height:160px; overflow-y:auto;
  }
  .mesa-reserva-hora-chip{
    padding:9px 14px; border-radius:12px; cursor:pointer;
    font-size:13px; font-weight:700; color:#d4d4d8;
    background:rgba(255,255,255,.04);
    border:1px solid rgba(255,255,255,.1);
    transition:background .18s ease, border-color .18s ease, color .18s ease, transform .15s ease;
  }
  .mesa-reserva-hora-chip:hover{ transform:translateY(-1px); border-color:rgba(var(--dr),var(--dg),var(--db),.5); }
  .mesa-reserva-hora-chip.active{
    background:linear-gradient(135deg,rgb(var(--dr),var(--dg),var(--db)),rgba(var(--dr),var(--dg),var(--db),.7));
    border-color:transparent; color:#fff;
    box-shadow:0 6px 16px -6px rgba(var(--dr),var(--dg),var(--db),.5);
  }
  .mesa-reserva-hora-vacio{
    font-size:13px; color:var(--muted,#9c9ca3); padding:8px 0;
  }
  `;
const PROMO_DETAIL_CSS = `
  .promo-detail-modal{
    position:fixed;inset:0;z-index:10006;
    background:rgba(2,2,4,.88);
    backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);
    display:flex;align-items:flex-end;justify-content:center;
    opacity:0;visibility:hidden;
    transition:opacity .3s ease, visibility .3s ease;
    padding:0;
  }
  .promo-detail-modal.open{opacity:1;visibility:visible;}

  .promo-detail-box{
    position:relative;
    width:100%;max-width:560px;max-height:90vh;
    background:#0b0b0d;
    border:1px solid rgba(var(--dr),var(--dg),var(--db),.28);
    border-bottom:none;
    border-radius:28px 28px 0 0;
    overflow:hidden;display:flex;flex-direction:column;
    transform:translateY(100%);
    transition:transform .42s cubic-bezier(.22,.85,.32,1);
    box-shadow:0 -30px 80px -16px rgba(0,0,0,.85), 0 0 60px -14px rgba(var(--dr),var(--dg),var(--db),.4);
  }
  .promo-detail-modal.open .promo-detail-box{transform:translateY(0);}

  /* glow decorativo arriba, como el resto de tus popups */
  .promo-detail-box::before{
    content:"";position:absolute;top:-80px;left:50%;transform:translateX(-50%);
    width:280px;height:200px;border-radius:50%;
    background:radial-gradient(circle, rgba(var(--dr),var(--dg),var(--db),.35), transparent 70%);
    filter:blur(20px);pointer-events:none;z-index:0;
  }

  .promo-detail-handle{
    width:40px;height:4px;border-radius:999px;
    background:rgba(255,255,255,.22);
    margin:12px auto 0;flex-shrink:0;position:relative;z-index:2;
  }
  .promo-detail-scroll{overflow-y:auto;flex:1;position:relative;z-index:1;}

  .promo-detail-close{
    position:absolute;top:16px;right:16px;z-index:3;
    width:38px;height:38px;border-radius:50%;border:1px solid rgba(255,255,255,.18);
    background:rgba(0,0,0,.5);color:#fff;font-size:14px;cursor:pointer;
    display:flex;align-items:center;justify-content:center;
    backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);
    transition:background .2s ease, transform .15s ease;
  }
  .promo-detail-close:hover{background:rgba(0,0,0,.75);transform:scale(1.08) rotate(90deg);}

  .promo-detail-media{position:relative;width:100%;aspect-ratio:4/3;background:#0d0d0d;flex-shrink:0;margin-top:14px;padding:0 14px;}
  .promo-detail-media-inner{position:relative;width:100%;height:100%;border-radius:20px;overflow:hidden;}
  .promo-detail-media-inner img{
    width:100%;height:100%;object-fit:cover;display:block;
    opacity:0; transition:opacity .35s ease;
  }
  .promo-detail-media-inner img.show{ opacity:1; }
  .promo-detail-media-inner::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg, rgba(0,0,0,0) 50%, rgba(0,0,0,.55) 100%);pointer-events:none;z-index:1;}

  /* Skeleton/loader mientras carga la imagen del modal */
  .promo-detail-loader{
    position:absolute; inset:0; z-index:2;
    display:flex; align-items:center; justify-content:center;
    background:#0d0d0d;
    opacity:1; visibility:visible;
    transition:opacity .25s ease, visibility .25s ease;
  }
  .promo-detail-loader.hide{ opacity:0; visibility:hidden; }
  .promo-detail-loader-card{
    position:relative; overflow:hidden;
    width:100%; height:100%;
    display:flex; align-items:center; justify-content:center;
    background:linear-gradient(135deg, rgba(var(--dr),var(--dg),var(--db),.18), rgba(var(--dr),var(--dg),var(--db),.05));
  }
  .promo-detail-loader-card::after{
    content:""; position:absolute; inset:0;
    background:linear-gradient(90deg, transparent 0%, rgba(255,255,255,.05) 40%, rgba(255,255,255,.1) 50%, rgba(255,255,255,.05) 60%, transparent 100%);
    background-size:200% 100%;
    animation:promoDetailShimmer 1.6s infinite;
  }
  @keyframes promoDetailShimmer{ 0%{background-position:200% 0;} 100%{background-position:-200% 0;} }
  .promo-detail-loader-spinner{
    position:relative; z-index:1;
    width:34px;height:34px;border-radius:50%;
    border:3px solid rgba(var(--dr),var(--dg),var(--db),.25);
    border-top-color:rgba(var(--dr),var(--dg),var(--db),.95);
    animation:promoDetailSpin .75s linear infinite;
  }
  @keyframes promoDetailSpin{ to{ transform:rotate(360deg); } }

  .promo-detail-expiry{
    position:absolute;top:14px;left:14px;z-index:3;display:none;
    padding:.45rem .9rem;border-radius:999px;font-size:.72rem;font-weight:700;
    backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);
    align-items:center;gap:6px;
  }
  .promo-detail-expiry::before{content:"";width:6px;height:6px;border-radius:50%;background:currentColor;flex-shrink:0;}
  .promo-detail-expiry.exp-green{background:rgba(15,20,15,.6);color:#86efac;border:1px solid rgba(134,239,172,.35);}
  .promo-detail-expiry.exp-yellow{background:rgba(20,18,10,.6);color:#fde047;border:1px solid rgba(253,224,71,.35);}
  .promo-detail-expiry.exp-red{background:rgba(20,12,12,.6);color:#fca5a5;border:1px solid rgba(252,165,165,.4);}

  /* Precio: esquina inferior izquierda, sobre la imagen */
  .promo-detail-price{
    position:absolute;
    left:14px; bottom:14px;
    z-index:3;
    display:none;
    align-items:center;
    font-size:20px;font-weight:900;color:#fff;letter-spacing:-.01em;
    padding:.5rem 1.15rem;border-radius:999px;
    background:rgba(8,8,10,.55);
    backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);
    border:1px solid rgba(255,255,255,.18);
    box-shadow:0 8px 24px -6px rgba(0,0,0,.6), inset 0 1px 0 rgba(255,255,255,.12);
  }
  .promo-detail-price::before{
    content:"";width:7px;height:7px;border-radius:50%;
    background:rgb(var(--dr),var(--dg),var(--db));
    margin-right:8px;flex-shrink:0;
    box-shadow:0 0 8px rgb(var(--dr),var(--dg),var(--db));
  }

  /* WhatsApp: bolita flotando en la esquina inferior DERECHA de la imagen */
  .promo-detail-wa-float{
    position:absolute;
    right:14px; bottom:14px;
    z-index:3;
    width:46px;height:46px;border-radius:50%;
    display:flex;align-items:center;justify-content:center;
    background:#25D366;color:#fff;text-decoration:none;cursor:pointer;
    border:2px solid rgba(255,255,255,.18);
    box-shadow:0 8px 20px -6px rgba(37,211,102,.55), inset 0 1px 0 rgba(255,255,255,.2);
    transition:transform .18s ease, filter .18s ease;
  }
  .promo-detail-wa-float:hover{transform:translateY(-2px) scale(1.06);filter:brightness(1.05);}
  .promo-detail-wa-float svg{width:22px;height:22px;}

  .promo-detail-body{padding:22px 24px 26px;position:relative;z-index:1;}
  .promo-detail-title{font-size:21px;font-weight:800;color:#fff;line-height:1.3;letter-spacing:-.01em;margin:0 0 12px;}

  .promo-detail-desc{font-size:14.5px;line-height:1.7;color:#b0b3bc;white-space:pre-wrap;margin:0 0 20px;}

  .promo-detail-tags{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:22px;}
  .promo-detail-tag{
    font-size:11.5px;font-weight:700;color:#fff;padding:5px 13px;border-radius:999px;
    background:rgba(var(--dr),var(--dg),var(--db),.16);border:1px solid rgba(var(--dr),var(--dg),var(--db),.4);
  }

  /* Acciones: solo Comprar + Compartir, mitad y mitad */
  .promo-detail-actions{
    display:flex;
    align-items:center;
    gap:10px;
  }
  .promo-detail-btn{
    flex:1;
    position:relative;overflow:hidden;
    display:flex;align-items:center;justify-content:center;gap:8px;
    padding:14px 16px;border-radius:16px;
    font-size:14px;font-weight:800;letter-spacing:.01em;color:#fff;
    text-decoration:none;cursor:pointer;border:none;
    transition:transform .18s ease, filter .18s ease;
  }
  .promo-detail-btn::after{
    content:"";position:absolute;top:0;left:-60%;width:40%;height:100%;
    background:linear-gradient(100deg, transparent, rgba(255,255,255,.3), transparent);
    transform:skewX(-20deg);animation:promoDetailShine 3.6s ease-in-out 1s infinite;
  }
  @keyframes promoDetailShine{0%{left:-60%;}55%,100%{left:130%;}}
  .promo-detail-btn:hover{transform:translateY(-2px);filter:brightness(1.06);}
  .promo-detail-btn:active{transform:scale(.96);}
  .promo-detail-btn-buy{background:linear-gradient(135deg,#34d399,#10b981);box-shadow:0 10px 24px -8px rgba(16,185,129,.5), inset 0 1px 0 rgba(255,255,255,.15);}
  .promo-detail-btn-share{
    background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.14);
    box-shadow:none;backdrop-filter:blur(8px);
  }
  .promo-detail-btn-share::after{display:none;}
  .promo-detail-foot{
    flex-shrink:0;position:relative;z-index:2;
    padding:12px 20px calc(16px + env(safe-area-inset-bottom,0px));
    background:#0b0b0d;
    border-top:1px solid rgba(255,255,255,.08);
    box-shadow:0 -14px 24px -14px rgba(0,0,0,.7);
  }
  @media (min-width:768px){
    .promo-detail-foot{padding:14px 34px 20px;}
  }
  @media (min-width:768px){
    .promo-detail-modal{align-items:center;padding:28px;}
    .promo-detail-box{
      border-radius:30px;max-height:86vh;border-bottom:1px solid rgba(var(--dr),var(--dg),var(--db),.28);
      transform:scale(.9) translateY(18px);
    }
    .promo-detail-modal.open .promo-detail-box{transform:scale(1) translateY(0);}
    .promo-detail-handle{display:none;}
    .promo-detail-media{aspect-ratio:16/8;margin-top:0;padding:0;}
    .promo-detail-media-inner{border-radius:0;}
    .promo-detail-body{padding:30px 34px 34px;}
    .promo-detail-title{font-size:24px;}
  }
  `;
const MESA_RESERVA_FLOAT_CSS = `
  .mesa-reserva-progress-wrap{ position:relative; overflow:hidden; pointer-events:none; }
  .mesa-reserva-progress-fill{
    position:absolute; inset:0; width:0%;
    background:linear-gradient(90deg, rgba(var(--dr),var(--dg),var(--db),.9), rgba(var(--dr),var(--dg),var(--db),.55));
    transition:width .9s cubic-bezier(.22,.85,.32,1);
    border-radius:inherit; z-index:0;
  }
  .mrv-countdown{
    text-align:center; font-size:13px; font-weight:700; color:#4ade80;
    background:rgba(34,197,94,.1); border:1px solid rgba(34,197,94,.3);
    padding:9px 14px; border-radius:12px; margin:0 0 14px;
  }
  .mrv-countdown.late{
    color:#fbbf24; background:rgba(251,191,36,.1); border-color:rgba(251,191,36,.3);
  }
  .mesa-reserva-progress-label{ position:relative; z-index:1; }

  .mesa-reserva-float-btn{
    position:fixed; bottom:24px; right:24px; z-index:9500;
    display:flex; align-items:center; gap:8px;
    padding:14px 20px; border-radius:999px; border:none; cursor:pointer;
    font-weight:800; font-size:13.5px; color:#fff;
    background:linear-gradient(135deg,rgb(var(--dr),var(--dg),var(--db)),rgba(var(--dr),var(--dg),var(--db),.7));
    box-shadow:0 10px 30px -6px rgba(var(--dr),var(--dg),var(--db),.55);
    opacity:0; transform:translateY(20px) scale(.9);
    transition:opacity .35s ease, transform .35s cubic-bezier(.22,.85,.32,1);
  }
  .mesa-reserva-float-btn.show{ opacity:1; transform:translateY(0) scale(1); }
  .mesa-reserva-float-btn .mrfb-dot{ width:8px; height:8px; border-radius:50%; background:#fbbf24; animation:mrfb-pulse 1.4s ease-in-out infinite; }
  .mesa-reserva-float-btn.aceptada .mrfb-dot{ background:#22c55e; animation:none; }
  .mesa-reserva-float-btn.rechazada .mrfb-dot{ background:#f87171; animation:none; }
  @keyframes mrfb-pulse{ 0%,100%{opacity:1;} 50%{opacity:.3;} }

  .mesa-reserva-ver-modal{
    position:fixed; inset:0; z-index:10004;
    background:rgba(3,3,3,.78); backdrop-filter:blur(8px);
    display:flex; align-items:center; justify-content:center;
    opacity:0; visibility:hidden; transition:opacity .25s ease, visibility .25s ease; padding:20px;
  }
  .mesa-reserva-ver-modal.open{ opacity:1; visibility:visible; }
  .mesa-reserva-ver-box{
    width:100%; max-width:360px; background:#0b0b0d;
    border:1px solid rgba(var(--dr),var(--dg),var(--db),.35);
    border-radius:26px; padding:26px 24px; position:relative;
    transform:scale(.94); transition:transform .28s cubic-bezier(.2,.8,.2,1);
  }
  .mesa-reserva-ver-modal.open .mesa-reserva-ver-box{ transform:scale(1); }
  .mesa-reserva-ver-close{
    position:absolute; top:14px; right:14px; width:32px; height:32px; border:none;
    border-radius:50%; background:rgba(255,255,255,.08); color:#fff; cursor:pointer;
  }
  .mrv-estado-badge{ display:inline-flex; align-items:center; gap:6px; padding:6px 14px; border-radius:999px; font-size:12px; font-weight:800; margin-bottom:16px; }
  .mrv-estado-badge.pendiente{ background:rgba(251,191,36,.15); color:#fbbf24; border:1px solid rgba(251,191,36,.35); }
  .mrv-estado-badge.aceptada{ background:rgba(34,197,94,.15); color:#4ade80; border:1px solid rgba(34,197,94,.35); }
  .mrv-estado-badge.rechazada{ background:rgba(248,113,113,.15); color:#f87171; border:1px solid rgba(248,113,113,.35); }
  .mrv-row{ display:flex; justify-content:space-between; padding:10px 0; border-bottom:1px solid rgba(255,255,255,.06); font-size:13.5px; }
  .mrv-row:last-child{ border-bottom:none; }
  .mrv-row .mrv-label{ color:var(--muted,#9c9ca3); }
  .mrv-row .mrv-val{ color:#fff; font-weight:700; }
  .mrv-hora-big{ text-align:center; font-size:38px; font-weight:900; color:#fff; margin:4px 0 2px; }
  .mrv-hora-sub{ text-align:center; font-size:12px; color:var(--muted,#9c9ca3); margin-bottom:18px; }
  /* ── Entrada/salida suave + estados en vivo ── */
  .mesa-reserva-float-btn{
    bottom:calc(24px + env(safe-area-inset-bottom, 0px));
    right:calc(24px + env(safe-area-inset-right, 0px));
    pointer-events:none;
  }
  .mesa-reserva-float-btn.show{ pointer-events:auto; }
  .mesa-reserva-float-btn.pulse{ animation:mrfb-pop .6s cubic-bezier(.22,.85,.32,1); }
  @keyframes mrfb-pop{ 0%{transform:scale(1);} 35%{transform:scale(1.12);} 100%{transform:scale(1);} }

  .mesa-reserva-ver-modal{
    background:rgba(3,3,3,.55);
    -webkit-backdrop-filter:blur(0px); backdrop-filter:blur(0px);
    transition:opacity .3s ease, visibility .3s ease, backdrop-filter .4s ease, -webkit-backdrop-filter .4s ease;
  }
  .mesa-reserva-ver-modal.open{ -webkit-backdrop-filter:blur(8px); backdrop-filter:blur(8px); }
  .mesa-reserva-ver-box{
    max-height:calc(100dvh - 40px); overflow-y:auto;
    opacity:0; transform:translateY(26px) scale(.94);
    transition:transform .45s cubic-bezier(.22,.85,.32,1), opacity .3s ease;
    box-shadow:0 30px 80px -20px rgba(0,0,0,.8), 0 0 50px -14px rgba(var(--dr),var(--dg),var(--db),.35);
  }
  .mesa-reserva-ver-modal.open .mesa-reserva-ver-box{ opacity:1; transform:translateY(0) scale(1); }
  .mrv-estado-badge{ transition:background .3s ease, color .3s ease, border-color .3s ease; }
  .mrv-swap{ animation:mrv-swap .5s cubic-bezier(.22,.85,.32,1); }
  @keyframes mrv-swap{ from{opacity:0; transform:translateY(10px) scale(.98);} to{opacity:1; transform:none;} }
  .mrv-msg{ font-size:12.5px; line-height:1.55; color:var(--muted,#9c9ca3); text-align:center; margin:16px 0 0; }
  `;
function injectPromoDetailStyles() {
  if (document.getElementById("promoDetailStyle")) return;
  const st = document.createElement("style");
  st.id = "promoDetailStyle";
  st.textContent = PROMO_DETAIL_CSS;
  document.head.appendChild(st);
}

function bindPromoDetailModal() {
  if (document.getElementById("promoDetailModal")) return;
  injectPromoDetailStyles();
  const modal = document.createElement("div");
  modal.id = "promoDetailModal";
  modal.className = "promo-detail-modal";
  modal.innerHTML = `
    <div class="promo-detail-box">
      <div class="promo-detail-handle"></div>
      <div class="promo-detail-scroll">
        <div class="promo-detail-media">
          <div class="promo-detail-media-inner">
            <div class="promo-detail-loader" id="promoDetailLoader">
              <div class="promo-detail-loader-card">
                <span class="promo-detail-loader-spinner"></span>
              </div>
            </div>
            <span class="promo-detail-expiry" id="promoDetailExpiry"></span>
            <img id="promoDetailImg" src="" alt="">
            <span class="promo-detail-price" id="promoDetailPrice"></span>
            <a class="promo-detail-wa-float" id="promoDetailWaFloat" href="#" target="_blank" rel="noopener" aria-label="WhatsApp" style="display:none">
              <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.39 1.26 4.81L2 22l5.4-1.35a9.87 9.87 0 0 0 4.64 1.18h.01c5.46 0 9.9-4.45 9.9-9.91 0-2.65-1.03-5.14-2.9-7.01A9.87 9.87 0 0 0 12.04 2zm5.8 14.16c-.24.68-1.4 1.3-1.93 1.38-.5.08-1.12.11-1.8-.12-.42-.13-.95-.31-1.64-.6-2.9-1.25-4.79-4.16-4.93-4.35-.14-.19-1.18-1.57-1.18-3 0-1.43.75-2.13 1.02-2.42.27-.29.58-.36.78-.36h.56c.18 0 .42-.03.65.5.24.55.82 1.9.89 2.04.07.14.12.31.02.5-.09.19-.14.31-.28.48-.14.17-.29.37-.42.5-.14.14-.28.28-.12.55.16.27.71 1.17 1.53 1.9 1.05.94 1.94 1.23 2.21 1.37.27.14.43.12.58-.07.16-.19.68-.79.86-1.06.18-.27.36-.22.6-.13.24.09 1.55.73 1.81.86.27.13.44.19.51.3.07.11.07.63-.17 1.31z"/></svg>
            </a>
          </div>
          <button class="promo-detail-close" id="promoDetailClose" aria-label="Cerrar">✕</button>
        </div>
        <div class="promo-detail-body">
          <h3 class="promo-detail-title" id="promoDetailTitle"></h3>
          <p class="promo-detail-desc" id="promoDetailDesc"></p>
          <p class="promo-detail-delivery" id="promoDetailDelivery">🚚 ¡Cómpralo con delivery gratis!</p>
          <div class="promo-detail-tags" id="promoDetailTags"></div>
                 <div id="pdOpts"></div>
        </div>
      </div>
      <div class="promo-detail-foot">
        <div class="promo-detail-actions" id="promoDetailActions"></div>
      </div>
    </div>`;
  document.body.appendChild(modal);

  document
    .getElementById("promoDetailClose")
    .addEventListener("click", closePromoDetailModal);
  modal.addEventListener("click", (e) => {
    if (e.target.id === "promoDetailModal") closePromoDetailModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modal.classList.contains("open"))
      closePromoDetailModal();
  });
}

function closePromoDetailModal() {
  document.getElementById("promoDetailModal")?.classList.remove("open");
  document.body.style.overflow = "";
  _cpModoPromo = false;
  _cpPrev = null;
}
let _promoDetailLoadToken = 0;

let _cpModoPromo = false; // true = las opciones se dibujan dentro del diálogo de la promo
let _cpPrev = null;

const PD_EXTRA_CSS = `
.pd-sug{margin:6px 0 18px;}
.pd-sug-title{margin:0 0 10px;font-size:15px;font-weight:800;color:#fff;}
.pd-sug-track{display:flex;gap:10px;overflow-x:auto;padding:2px 2px 8px;scrollbar-width:none;}
.pd-sug-track::-webkit-scrollbar{display:none;}
.pd-sug-card{flex:0 0 130px;border-radius:18px;padding:8px;background:rgba(255,255,255,.04);border:1.5px solid rgba(255,255,255,.08);display:flex;flex-direction:column;gap:6px;}
.pd-sug-img{width:100%;aspect-ratio:1/1;border-radius:12px;background:#111 center/cover no-repeat;}
.pd-sug-name{margin:0;font-size:12.5px;font-weight:700;color:#fff;line-height:1.25;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:31px;}
.pd-sug-price{margin:0;font-size:12px;font-weight:800;color:#d4d4d8;}
.pd-sug-btn{margin-top:auto;height:30px;border:none;border-radius:10px;cursor:pointer;font-weight:800;font-size:12px;color:#fff;background:rgb(var(--dr),var(--dg),var(--db));}
#promoDetailBuyBtn.pend{opacity:.55;}
`;

function cpInjectStyles() {
  if (!document.getElementById("cpdStyle")) {
    const st = document.createElement("style");
    st.id = "cpdStyle";
    st.textContent = CPD_CSS;
    document.head.appendChild(st);
  }
  if (!document.getElementById("pdExtraStyle")) {
    const st = document.createElement("style");
    st.id = "pdExtraStyle";
    st.textContent = PD_EXTRA_CSS;
    document.head.appendChild(st);
  }
}

function promoSugeridos(promo) {
  const cats = new Set(promo?.sugerencias || []);
  if (!cats.size) return [];
  return _catalogoPerfil.filter((p) => cats.has(p.categoriaId) && !p.agotado);
}

function pdPintarSugeridos(cont, lista) {
  const sec = document.createElement("div");
  sec.className = "pd-sug";
  sec.innerHTML = `<p class="pd-sug-title">También puedes agregar</p><div class="pd-sug-track"></div>`;
  const track = sec.querySelector(".pd-sug-track");
  lista.forEach((p) => {
    const des = cpDesde(p);
    const card = document.createElement("div");
    card.className = "pd-sug-card";
    const img = document.createElement("div");
    img.className = "pd-sug-img";
    if (p.imagen)
      img.style.backgroundImage = `url("${p.imagen.replace(/"/g, "%22")}")`;
    const nom = document.createElement("p");
    nom.className = "pd-sug-name";
    nom.textContent = capitalizarPrimeraLetra(p.nombre);
    const pr = document.createElement("p");
    pr.className = "pd-sug-price";
    pr.textContent = `${des.varia ? "Desde " : ""}S/ ${des.precio.toFixed(2)}`;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "pd-sug-btn";
    btn.textContent = p.condiciones.length ? "Elegir opciones" : "Agregar";
    btn.onclick = () => {
      if (p.condiciones.length) return cpAbrirDialog(p);
      agregarAlCarritoPerfil({
        promoId: `prod_${p.id}`,
        productoId: p.id,
        seleccion: null,
        detalle: "",
        nombre: capitalizarPrimeraLetra(p.nombre),
        precio: cpPrecio(p, null),
        imagen: p.imagen,
      });
    };
    card.append(img, nom, pr, btn);
    track.appendChild(card);
  });
  cont.appendChild(sec);
}
function openPromoDetailModal(data) {
  if (bloquearSiCerrado()) return;
  bindPromoDetailModal();
  const modal = document.getElementById("promoDetailModal");
  const img = document.getElementById("promoDetailImg");
  const loader = document.getElementById("promoDetailLoader");
  const token = ++_promoDetailLoadToken;

  img.classList.remove("show");
  img.src = "";
  loader.classList.remove("hide");
  img.onload = () => {
    if (token !== _promoDetailLoadToken) return;
    loader.classList.add("hide");
    img.classList.add("show");
  };
  img.onerror = () => {
    if (token !== _promoDetailLoadToken) return;
    loader.classList.add("hide");
  };
  img.alt = data.titulo || "Promoción";
  img.src = data.img || "";

  document.getElementById("promoDetailTitle").textContent = data.titulo || "";
  document.getElementById("promoDetailDesc").textContent =
    data.descripcion || "";
  document.getElementById("promoDetailDelivery").style.display =
    data.deliveryGratis ? "flex" : "none";
  const promo = data.promo || null;
  const tieneOpc = !!(promo && promo.condiciones?.length);

  const priceEl = document.getElementById("promoDetailPrice");
  let precioTxt = data.precio;
  let desdeTxt = "";
  if (tieneOpc) {
    const d = cpDesde(promo);
    precioTxt = d.precio;
    desdeTxt = d.varia ? "Desde " : "";
  }
  if (precioTxt > 0) {
    priceEl.textContent = `${desdeTxt}S/ ${precioTxt.toFixed(2)}`;
    priceEl.style.display = "inline-flex";
  } else {
    priceEl.style.display = "none";
  }

  const expiryEl = document.getElementById("promoDetailExpiry");
  if (data.expiry) {
    expiryEl.textContent = data.expiry.text;
    expiryEl.className = `promo-detail-expiry ${data.expiry.cls}`;
    expiryEl.style.display = "inline-flex";
  } else {
    expiryEl.style.display = "none";
  }

  const waFloat = document.getElementById("promoDetailWaFloat");
  if (data.waLink) {
    waFloat.href = data.waLink;
    waFloat.style.display = "flex";
  } else {
    waFloat.style.display = "none";
  }

  document.getElementById("promoDetailTags").innerHTML = (data.tags || [])
    .map((t) => `<span class="promo-detail-tag">${t}</span>`)
    .join("");

  /* ── Opciones + "También puedes agregar" ── */
  _cpModoPromo = false;
  _cpPrev = null;
  const optsEl = document.getElementById("pdOpts");
  optsEl.innerHTML = "";
  const sugs = promo ? promoSugeridos(promo) : [];

  if (tieneOpc || sugs.length) cpInjectStyles();

  if (tieneOpc) {
    _cpModoPromo = true;
    _cpProd = promo;
    _cpSel = {};
    _cpGrupos = [...promo.condiciones].sort(
      (a, b) => (b.obligatoria ? 1 : 0) - (a.obligatoria ? 1 : 0),
    );
    _cpGrupos.forEach((c) => {
      if (!c.multiple && c.obligatoria && c.opciones.length === 1)
        _cpSel[c.nombre] = c.opciones[0].nombre;
    });
    _cpGrupos.forEach((c) => {
      const sec = cpMk("div", "opt-grp");
      sec.dataset.grp = c.nombre;
      const head = cpMk("div", "opt-grp-head");
      const t = cpMk("div");
      t.appendChild(cpMk("p", "opt-grp-title", c.nombre));
      t.appendChild(cpMk("p", "opt-grp-rule", cpRegla(c)));
      head.append(t, cpMk("span", "opt-badge"));
      sec.append(head, cpMk("div", "opt-list"));
      optsEl.appendChild(sec);
      cpPintarGrupo(c, sec);
    });
  }
  if (sugs.length) pdPintarSugeridos(optsEl, sugs);
  if (tieneOpc) {
    const res = cpMk("div", "cpd-resumen");
    res.id = "pdResumen";
    res.style.marginBottom = "18px";
    optsEl.appendChild(res);
  }

  /* ── Botones ── */
  const actionsEl = document.getElementById("promoDetailActions");
  actionsEl.innerHTML = `
      ${data.onComprar ? `<button type="button" class="promo-detail-btn promo-detail-btn-buy" id="promoDetailBuyBtn">🛒 Comprar</button>` : ""}
      ${data.shareUrl ? `<button class="promo-detail-btn promo-detail-btn-share" id="promoDetailShareBtn">📤 Compartir</button>` : ""}
    `;

  document
    .getElementById("promoDetailBuyBtn")
    ?.addEventListener("click", () => {
      if (!tieneOpc) {
        data.onComprar();
        closePromoDetailModal();
        return;
      }
      const falta = cpFalta();
      if (falta) {
        const sec = [...document.querySelectorAll("#pdOpts .opt-grp")].find(
          (s) => s.dataset.grp === falta.nombre,
        );
        if (sec) {
          sec.scrollIntoView({ behavior: "smooth", block: "center" });
          sec.classList.remove("shake");
          void sec.offsetWidth;
          sec.classList.add("shake");
        }
        showToast(`Elige una opción en "${falta.nombre}"`);
        return;
      }
      const sel = JSON.parse(JSON.stringify(_cpSel));
      const k = cpKeySel(sel);
      agregarAlCarritoPerfil({
        promoId: `${promo.id}${k ? "__" + k : ""}`,
        promoRealId: promo.id,
        seleccion: Object.keys(sel).length ? sel : null,
        detalle: cpDetalle(sel),
        nombre: data.titulo,
        precio: cpPrecio(promo, sel),
        imagen: data.img,
      });
      closePromoDetailModal();
    });

  document
    .getElementById("promoDetailShareBtn")
    ?.addEventListener("click", () => {
      compartirNativo({
        title: data.titulo || "Promoción en Geinz",
        text: data.shareMsg || "Mira esta promo en Geinz 🎁",
        url: data.shareUrl,
      });
    });

  if (tieneOpc) cpResumen();
  modal.classList.add("open");
  document.body.style.overflow = "hidden";
}
function injectMesaFloatStyles() {
  if (document.getElementById("mesaFloatStyle")) return;
  const style = document.createElement("style");
  style.id = "mesaFloatStyle";
  style.textContent = MESA_RESERVA_FLOAT_CSS;
  document.head.appendChild(style);
}
const LOGIN_PROMPT_CSS = `
  .login-prompt-modal{
    position:fixed;inset:0;z-index:10002;
    background:rgba(3,3,3,.75);
    backdrop-filter:blur(8px);
    display:flex;align-items:center;justify-content:center;
    opacity:0;visibility:hidden;
    transition:opacity .28s ease;
    padding:20px;
  }
  .login-prompt-modal.open{opacity:1;visibility:visible;}
  .login-prompt-box{
    width:100%;max-width:360px;
    background:#0b0b0d;
    border:1px solid rgba(var(--dr),var(--dg),var(--db),.4);
    border-radius:28px;
    padding:32px 26px 26px;
    position:relative;
    text-align:center;
    overflow:hidden;
    transform:scale(.94);
    transition:transform .28s cubic-bezier(.2,.8,.2,1);
    box-shadow:0 25px 60px -12px rgba(0,0,0,.7), 0 0 40px -10px rgba(var(--dr),var(--dg),var(--db),.35);
  }
  .login-prompt-modal.open .login-prompt-box{transform:scale(1);}
  .login-prompt-close{
    position:absolute;top:14px;right:14px;
    width:32px;height:32px;border:none;border-radius:50%;
    background:rgba(255,255,255,.08);color:#fff;cursor:pointer;
    display:flex;align-items:center;justify-content:center;
  }
  .login-prompt-glow{
    position:absolute;top:-60px;left:50%;transform:translateX(-50%);
    width:220px;height:220px;border-radius:50%;
    background:radial-gradient(circle, rgba(var(--dr),var(--dg),var(--db),.45), transparent 70%);
    filter:blur(10px);
    pointer-events:none;
  }
  .login-prompt-logo{
    width:88px;height:88px;border-radius:50%;
    object-fit:cover;margin:0 auto 18px;
    border:2px solid rgba(var(--dr),var(--dg),var(--db),.6);
    box-shadow:0 0 25px rgba(var(--dr),var(--dg),var(--db),.4);
    position:relative;z-index:1;background:#111;display:block;
  }
  .login-prompt-letter{
    width:88px;height:88px;border-radius:50%;margin:0 auto 18px;
    display:flex;align-items:center;justify-content:center;
    font-size:2rem;font-weight:800;
    color:rgba(var(--dr),var(--dg),var(--db),.95);
    background:rgba(var(--dr),var(--dg),var(--db),.15);
    border:2px solid rgba(var(--dr),var(--dg),var(--db),.5);
    position:relative;z-index:1;
  }
  .login-prompt-title{font-size:19px;font-weight:800;color:#fff;margin:0 0 8px;position:relative;z-index:1;}
  .login-prompt-desc{font-size:13.5px;color:#9c9ca3;line-height:1.55;margin:0 0 24px;position:relative;z-index:1;}
  .login-prompt-actions{display:flex;flex-direction:column;gap:10px;position:relative;z-index:1;}
  .login-prompt-btn-primary{
    padding:13px;border:none;border-radius:14px;font-weight:700;font-size:14px;color:#fff;
    cursor:pointer;text-decoration:none;display:block;
    background:linear-gradient(135deg,rgb(var(--dr),var(--dg),var(--db)),rgba(var(--dr),var(--dg),var(--db),.7));
    box-shadow:0 8px 20px -6px rgba(var(--dr),var(--dg),var(--db),.5);
  }
  .login-prompt-btn-secondary{
    padding:13px;border-radius:14px;font-weight:600;font-size:13.5px;cursor:pointer;
    background:rgba(255,255,255,.06);color:#d4d4d8;border:1px solid rgba(255,255,255,.1);
  }
  `;

function injectLoginPromptStyles() {
  if (document.getElementById("loginPromptStyle")) return;
  const style = document.createElement("style");
  style.id = "loginPromptStyle";
  style.textContent = LOGIN_PROMPT_CSS;
  document.head.appendChild(style);
}

function openUnfollowConfirmModal(onConfirm) {
  injectLoginPromptStyles();
  const modal = document.getElementById("unfollowConfirmModal");
  const desc = document.getElementById("unfollowConfirmDesc");
  if (!modal) return;

  desc.textContent = `Tienes ${_currentPuntos} puntos en ${_bizNombre || "este negocio"}. Si dejas de seguir, tus puntos se eliminarán permanentemente.`;

  const acceptBtn = document.getElementById("unfollowConfirmAccept");
  const newAccept = acceptBtn.cloneNode(true); // limpia listeners viejos
  acceptBtn.replaceWith(newAccept);
  newAccept.addEventListener("click", () => {
    closeUnfollowConfirmModal();
    onConfirm();
  });

  modal.classList.add("open");
  document.body.style.overflow = "hidden";
}

function closeUnfollowConfirmModal() {
  document.getElementById("unfollowConfirmModal")?.classList.remove("open");
  document.body.style.overflow = "";
}

function bindUnfollowConfirmEvents() {
  document
    .getElementById("unfollowConfirmClose")
    ?.addEventListener("click", closeUnfollowConfirmModal);
  document
    .getElementById("unfollowConfirmCancel")
    ?.addEventListener("click", closeUnfollowConfirmModal);
  document
    .getElementById("unfollowConfirmModal")
    ?.addEventListener("click", (e) => {
      if (e.target.id === "unfollowConfirmModal") closeUnfollowConfirmModal();
    });
}
function openLoginPromptModal(volverA = null) {
  injectLoginPromptStyles();
  _loginVolver = volverA;
  const modal = document.getElementById("loginPromptModal");
  if (!modal) return;

  const loginBtn = document.getElementById("loginPromptLoginBtn");
  if (loginBtn) {
    const volver = volverA || window.location.href.split("#")[0];
    loginBtn.href = `/logindata/login.html?volver=${encodeURIComponent(volver)}`;
  }

  const logoWrap = document.getElementById("loginPromptLogoWrap");
  const nameSpan = document.getElementById("loginPromptBizName");
  if (nameSpan) nameSpan.textContent = _bizNombre || "este negocio";

  if (logoWrap) {
    logoWrap.innerHTML = "";
    if (_bizLogoUrl) {
      const img = document.createElement("img");
      img.src = logoSrc();
      img.decoding = "async";
      img.alt = _bizNombre || "Logo";
      img.className = "login-prompt-logo";
      logoWrap.appendChild(img);
    } else {
      const letter = document.createElement("div");
      letter.className = "login-prompt-letter";
      letter.textContent = (_bizNombre || "?").trim().charAt(0).toUpperCase();
      logoWrap.appendChild(letter);
    }
  }

  modal.classList.add("open");
  document.body.style.overflow = "hidden";
}

function closeLoginPromptModal() {
  document.getElementById("loginPromptModal")?.classList.remove("open");
  document.body.style.overflow = "";
}

function showPromoBanner(biz) {
  if (_bannerShown) return Promise.resolve();
  const bannerModal = document.getElementById("bannerModal");
  const bannerImg = document.getElementById("bannerImg");
  const bannerBg = document.getElementById("bannerBg");
  if (!bannerModal || !bannerImg) return Promise.resolve();

  const lista = bannersDeHoy(biz);
  if (!lista.length) return Promise.resolve();

  const box = bannerModal.querySelector(".banner-modal-box");
  const media = bannerModal.querySelector(".banner-modal-media");
  const aplicarAr = () => {
    if (!bannerImg.naturalWidth) return;
    const ar = Math.min(
      1.91,
      Math.max(0.8, bannerImg.naturalWidth / bannerImg.naturalHeight),
    );
    box?.style.setProperty("--banner-ar", ar);
    media?.style.setProperty("--banner-ar", ar);
  };

  // cambia de banner (cuando hay varios para hoy)
  const irA = (i) => {
    const b = lista[i];
    bannerImg.onload = aplicarAr;
    if (bannerBg) bannerBg.src = b.imagen;
    bannerImg.src = b.imagen;
    renderBannerCta(b, biz, bannerModal, { lista, indice: i, irA });
  };

  _bannerReady = false;
  renderBannerCta(lista[0], biz, bannerModal, { lista, indice: 0, irA });

  return new Promise((resolve) => {
    let abierto = false;
    const abrir = () => {
      if (abierto || _bannerShown) return;
      abierto = true;
      aplicarAr();
      bannerModal.classList.add("open");
      document.body.style.overflow = "hidden";
      _bannerShown = true;
    };
    const liberarLoader = () => {
      if (_bannerReady) return;
      _bannerReady = true;
      resolve();
    };
    const timer = setTimeout(liberarLoader, 4000);

    bannerImg.onload = () => {
      clearTimeout(timer);
      abrir();
      liberarLoader();
    };
    bannerImg.onerror = () => {
      clearTimeout(timer);
      liberarLoader();
    };
    if (bannerBg) bannerBg.src = lista[0].imagen;
    bannerImg.src = lista[0].imagen;
  });
}
const BANNER_CTA_CSS = `
  .banner-modal-box.has-cta{aspect-ratio:auto !important;height:auto !important;display:flex;flex-direction:column;overflow:hidden;}
  .banner-cta{
    flex-shrink:0;display:flex;flex-direction:column;gap:12px;
    padding:14px 16px calc(14px + env(safe-area-inset-bottom,0px));
    background:#0b0b0d;border-top:1px solid rgba(255,255,255,.08);
  }
  .banner-modal.open .banner-cta{animation:bannerCtaIn .45s cubic-bezier(.22,.85,.32,1) both;}
  @keyframes bannerCtaIn{from{opacity:0;transform:translateY(8px);}to{opacity:1;transform:none;}}

  .banner-cta-info{display:flex;align-items:center;gap:10px;min-width:0;}
  .banner-cta-desc{
    flex:1;min-width:0;margin:0;font-size:13px;font-weight:600;color:#e4e4e7;
    white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
  }
  .banner-cta-price{
    flex-shrink:0;padding:4px 11px;border-radius:999px;font-size:12px;font-weight:800;color:#fff;
    background:rgba(var(--dr),var(--dg),var(--db),.18);
    border:1px solid rgba(var(--dr),var(--dg),var(--db),.5);
  }
  .banner-cta-days{display:flex;flex-wrap:wrap;align-items:center;gap:5px;}
  .banner-cta-days-lbl{font-size:10px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#71717a;margin-right:2px;}
  .banner-cta-day{
    padding:2px 8px;border-radius:999px;font-size:10px;font-weight:700;color:#a1a1aa;
    border:1px solid rgba(255,255,255,.12);
  }
  .banner-cta-day.hoy{
    color:#fff;border-color:rgba(var(--dr),var(--dg),var(--db),.7);
    background:rgba(var(--dr),var(--dg),var(--db),.22);
  }
  .banner-cta-tag{font-size:10px;font-weight:700;color:#a1a1aa;}
  .banner-cta-btn{
    display:flex;align-items:center;justify-content:center;gap:8px;
    width:100%;height:42px;border-radius:14px;border:none;cursor:pointer;text-decoration:none;
    font-size:13.5px;font-weight:700;letter-spacing:.01em;color:#fff;
    background:var(--brand-grad,linear-gradient(135deg,rgb(var(--dr),var(--dg),var(--db)),rgba(var(--dr),var(--dg),var(--db),.7)));
    box-shadow:0 8px 20px -8px rgba(var(--dr),var(--dg),var(--db),.55);
    transition:transform .15s ease, filter .15s ease;
  }
  .banner-cta-btn:hover{transform:translateY(-1px);filter:brightness(1.07);}
  .banner-cta-btn:active{transform:scale(.98);}
  .banner-cta-btn svg{width:16px;height:16px;flex-shrink:0;}
  .banner-cta-btn .arrow{transition:transform .2s ease;}
  .banner-cta-btn:hover .arrow{transform:translateX(3px);}
  .banner-cta-dots{display:flex;justify-content:center;gap:6px;}
  .banner-cta-dot{
    width:7px;height:7px;border-radius:50%;border:none;padding:0;cursor:pointer;
    background:rgba(255,255,255,.22);transition:background .2s ease, width .2s ease;
  }
  .banner-cta-dot.on{width:20px;border-radius:99px;background:rgb(var(--dr),var(--dg),var(--db));}
`;

function renderBannerCta(banner, biz, bannerModal, ctx = {}) {
  const box = bannerModal.querySelector(".banner-modal-box");
  if (!box) return;
  box.querySelector("#bannerCta")?.remove();
  box.classList.remove("has-cta");

  const { lista = [], indice = 0, irA = null } = ctx;
  const hayVarios = lista.length > 1;

  // ¿tiene botón? (clickeable + carrito activo + datos válidos)
  const desc = String(banner.descripcion || "").trim();
  const tipo = banner.tipo || "producto";
  let precioLabel = "",
    href = null;

  if (banner.clickeable === true && _F.carrito && desc) {
    if (tipo === "producto") {
      const precio = Number(banner.precio) || 0;
      if (precio > 0) {
        const cp = promoCondiciones(banner.condiciones);
        const base = cp.condiciones.length
          ? cpDesde({ precio, condiciones: cp.condiciones, descuento: null })
          : { precio, varia: false };
        precioLabel = `${base.varia ? "Desde " : ""}S/ ${base.precio.toFixed(2)}`;
        href = urlCarritoPromo(
          banner.id === "principal" ? "banner" : `banner_${banner.id}`,
          biz,
        );
      }
    } else if (tipo === "descuento") {
      const valor = Number(banner.descuentoValor) || 0;
      if (valor > 0) {
        precioLabel =
          banner.descuentoTipo === "monto"
            ? `-S/ ${valor.toFixed(2)}`
            : `-${valor}%`;
        href = urlCarritoBannerCupon(biz, banner.id);
      }
    } else if (tipo === "envio_gratis") {
      precioLabel = "🚚 Envío gratis";
      href = urlCarritoBannerCupon(biz, banner.id);
    }
  }

  // sin botón y sin varios banners: no se dibuja nada debajo
  if (!href && !hayVarios) return;

  injectBannerCtaStyles();

  // días programados en el dashboard (el de hoy resaltado)
  const hoy = diaHoyLima();
  const dias = Array.isArray(banner.dias) ? banner.dias : [];
  const diasHTML = dias.length
    ? `<div class="banner-cta-days">
         <span class="banner-cta-days-lbl">Días</span>
         ${DAY_ORDER_CORTO.filter(([k]) => dias.includes(k))
      .map(
        ([k, l]) =>
          `<span class="banner-cta-day${k === hoy ? " hoy" : ""}">${l}</span>`,
      )
      .join("")}
         ${banner.soloSeguidores ? `<span class="banner-cta-tag">· Solo seguidores</span>` : ""}
       </div>`
    : banner.soloSeguidores
      ? `<div class="banner-cta-days"><span class="banner-cta-tag">Solo seguidores</span></div>`
      : "";

  const cta = document.createElement("div");
  cta.id = "bannerCta";
  cta.className = "banner-cta";
  cta.innerHTML = `
    ${href
      ? `<div class="banner-cta-info">
      <p class="banner-cta-desc">${escapeHtml(desc)}</p>
      <span class="banner-cta-price">${precioLabel}</span>
    </div>`
      : ""
    }
    ${href ? diasHTML : ""}
    ${href
      ? `<a class="banner-cta-btn" id="bannerCtaBtn" href="${href}">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.7 12.4a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6"/></svg>
      <span>Ir al carrito</span>
      <svg class="arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
    </a>`
      : ""
    }
    ${hayVarios
      ? `<div class="banner-cta-dots">${lista
        .map(
          (_, i) =>
            `<button type="button" class="banner-cta-dot${i === indice ? " on" : ""}" data-i="${i}" aria-label="Banner ${i + 1}"></button>`,
        )
        .join("")}</div>`
      : ""
    }`;

  cta
    .querySelectorAll(".banner-cta-dot")
    .forEach((d) =>
      d.addEventListener("click", () => irA?.(Number(d.dataset.i))),
    );

  cta.querySelector("#bannerCtaBtn")?.addEventListener("click", async (e) => {
    e.preventDefault();
    if (banner.soloSeguidores) {
      if (!auth.currentUser) return openLoginPromptModal();
      const snap = await getDoc(
        doc(
          tiendaSubCol(_params.localidad, "tiendas", _params.id, "clientes"),
          auth.currentUser.uid,
        ),
      );
      if (!snap.exists()) {
        showToast("🔒 Debes seguir este negocio para reclamar esta promo");
        return;
      }
    }
    bannerModal.classList.remove("open");
    document.body.style.overflow = "";
    window.location.href = href;
  });

  box.classList.add("has-cta");
  box.appendChild(cta); // ← debajo de la imagen, NO encima
}

const DAY_ORDER_CORTO = [
  ["lunes", "Lun"],
  ["martes", "Mar"],
  ["miercoles", "Mié"],
  ["jueves", "Jue"],
  ["viernes", "Vie"],
  ["sabado", "Sáb"],
  ["domingo", "Dom"],
];

// ahora recibe el id del banner
function urlCarritoBannerCupon(biz, bannerId) {
  const aliasKey = _params.alias || biz?.alias_key;
  const base = _esDominioPersonalizado
    ? "/carrito"
    : aliasKey
      ? `/perfil/${encodeURIComponent(aliasKey)}/carrito`
      : `../carrito/carrito.html?localidad=${encodeURIComponent(_params.localidad)}&id=${encodeURIComponent(_params.id)}`;
  return `${base}${base.includes("?") ? "&" : "?"}bannerCupon=${encodeURIComponent(bannerId || "1")}`;
}

function injectBannerCtaStyles() {
  if (document.getElementById("bannerCtaStyle")) return;
  const st = document.createElement("style");
  st.id = "bannerCtaStyle";
  st.textContent = BANNER_CTA_CSS;
  document.head.appendChild(st);
}

function bindBannerModalEvents() {
  const modal = document.getElementById("bannerModal");
  const closeBanner = () => {
    modal?.classList.remove("open");
    document.body.style.overflow = "";
  };
  document
    .getElementById("bannerModalClose")
    ?.addEventListener("click", closeBanner);
  modal?.addEventListener("click", (e) => {
    if (e.target.id === "bannerModal") closeBanner();
  });
}
function bindLoginPromptEvents() {
  document
    .getElementById("loginPromptClose")
    ?.addEventListener("click", closeLoginPromptModal);
  document
    .getElementById("loginPromptCancel")
    ?.addEventListener("click", closeLoginPromptModal);
  document
    .getElementById("loginPromptModal")
    ?.addEventListener("click", (e) => {
      if (e.target.id === "loginPromptModal") closeLoginPromptModal();
    });

  document
    .getElementById("loginPromptLoginBtn")
    ?.addEventListener("click", (e) => {
      // Solo si el dominio está registrado en dominio_web_tiendas → pop-up.
      // Si no (geinztech.com, tus subdominios, etc.) → el link normal a login.html.
      if (!_dominioRegistrado) return;
      e.preventDefault();
      abrirLoginPopup(); // (debe ejecutarse directo en el click)
    });
}

const LOGO_PLACEHOLDER_CSS = `
  .geinz-logo-placeholder {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    background: radial-gradient(circle, rgba(var(--dr),var(--dg),var(--db),.18), rgba(var(--dr),var(--dg),var(--db),.05));
  }
  .geinz-logo-placeholder img {
    width: 90px;
    height: 90px;
    object-fit: cover;
    border-radius: 50%;
    background: #111;
    box-shadow: 0 4px 14px rgba(0,0,0,.4), 0 0 0 1px rgba(255,255,255,.06);
    opacity: .95;
  }
  .geinz-logo-placeholder .ph-letter {
    width: 90px;
    height: 90px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 1.8rem;
    font-weight: 800;
    color: rgba(var(--dr),var(--dg),var(--db),.95);
    background: rgba(var(--dr),var(--dg),var(--db),.12);
    border: 1px solid rgba(var(--dr),var(--dg),var(--db),.3);
  }
  `;

function injectLogoPlaceholderStyles() {
  if (document.getElementById("logoPhStyle")) return;
  const style = document.createElement("style");
  style.id = "logoPhStyle";
  style.textContent = LOGO_PLACEHOLDER_CSS;
  document.head.appendChild(style);
}

function createLogoPlaceholder(alt = "") {
  injectLogoPlaceholderStyles();
  const wrap = document.createElement("div");
  wrap.className = "geinz-logo-placeholder";
  if (_bizLogoUrl) {
    const img = document.createElement("img");
    img.src = logoSrc(); // ← copia en memoria
    img.alt = alt || _bizNombre || "Logo";
    img.decoding = "async";
    wrap.appendChild(img);
  } else {
    const letter = document.createElement("span");
    letter.className = "ph-letter";
    letter.textContent = (_bizNombre || "?").trim().charAt(0).toUpperCase();
    wrap.appendChild(letter);
  }
  return wrap;
}
function injectMesasStyles() {
  if (document.getElementById("mesasStyle")) return;
  const style = document.createElement("style");
  style.id = "mesasStyle";
  style.textContent = MESAS_CSS;
  document.head.appendChild(style);
}
function injectLightboxStyles() {
  if (document.getElementById("lightboxStyle")) return;
  const style = document.createElement("style");
  style.id = "lightboxStyle";
  style.textContent = LIGHTBOX_CSS;
  document.head.appendChild(style);
  injectCartaTextStyles(); // ← AÑADE: aquí vive el CSS del loader
}
function bindLightboxEvents() {
  if (_lightboxBound) return;
  _lightboxBound = true;

  document
    .getElementById("lightboxClose")
    ?.addEventListener("click", closeLightbox);
  document
    .getElementById("lightboxNext")
    ?.addEventListener("click", lightboxNext);
  document
    .getElementById("lightboxPrev")
    ?.addEventListener("click", lightboxPrev);

  document.getElementById("lightboxModal")?.addEventListener("click", (e) => {
    if (e.target.id === "lightboxModal") closeLightbox();
  });

  document.addEventListener("keydown", (e) => {
    const modal = document.getElementById("lightboxModal");
    if (!modal?.classList.contains("open")) return;
    if (e.key === "Escape") closeLightbox();
    if (e.key === "ArrowRight") lightboxNext();
    if (e.key === "ArrowLeft") lightboxPrev();
  });

  // Swipe táctil
  // Swipe táctil (solo si la imagen no está ampliada)
  let touchStartX = 0;
  const stage = document.querySelector(".lightbox-stage");
  stage?.addEventListener(
    "touchstart",
    (e) => {
      if (_panzoomInstance && _panzoomInstance.getScale() > 1) return;
      touchStartX = e.touches[0].clientX;
    },
    { passive: true },
  );
  stage?.addEventListener(
    "touchend",
    (e) => {
      if (_panzoomInstance && _panzoomInstance.getScale() > 1) return;
      const diff = e.changedTouches[0].clientX - touchStartX;
      if (Math.abs(diff) > 50) diff > 0 ? lightboxPrev() : lightboxNext();
    },
    { passive: true },
  );
}

function openLightbox(images, index) {
  if (!images?.length) return;
  injectLightboxStyles();
  bindLightboxEvents();
  _lightboxImages = images;
  _lightboxIndex = index;

  const modal = document.getElementById("lightboxModal");
  const nav = document.querySelectorAll(".lightbox-nav");
  nav.forEach(
    (b) => (b.style.display = _lightboxImages.length > 1 ? "flex" : "none"),
  );

  renderLightboxImage();
  modal.classList.add("open");
  document.body.style.overflow = "hidden";
}

function closeLightbox() {
  document.getElementById("lightboxModal")?.classList.remove("open");
  document.body.style.overflow = "";
  if (_panzoomInstance) {
    _panzoomInstance.destroy();
    _panzoomInstance = null;
  }
}

let _lbLoadToken = 0;

function getLightboxLoader() {
  const stage = document.querySelector(".lightbox-stage");
  if (!stage) return null;
  let loader = document.getElementById("lightboxLoader");
  if (!loader) {
    loader = document.createElement("div");
    loader.id = "lightboxLoader";
    loader.className = "lightbox-loader";
    loader.innerHTML = `
        <div class="lightbox-loader-card">
          <span class="lightbox-loader-spinner"></span>
          <span class="lightbox-loader-msg">No se pudo cargar la imagen</span>
        </div>`;
    stage.appendChild(loader);
  }
  return loader;
}

function preloadLightboxNeighbors() {
  const n = _lightboxImages.length;
  if (n < 2) return;
  [1, -1].forEach((d) => {
    const i = (_lightboxIndex + d + n) % n;
    const pre = new Image();
    pre.src = _lightboxImages[i];
  });
}

function renderLightboxImage() {
  const img = document.getElementById("lightboxImg");
  const counter = document.getElementById("lightboxCounter");
  const loader = getLightboxLoader();
  const token = ++_lbLoadToken;

  if (_panzoomInstance) {
    _panzoomInstance.destroy();
    _panzoomInstance = null;
    img.classList.remove("zoomed");
  }

  img.classList.remove("show");
  loader?.classList.remove("error");
  loader?.classList.add("show");

  img.onload = () => {
    if (token !== _lbLoadToken) return;
    loader?.classList.remove("show");
    img.classList.add("show");
    initLightboxZoom(img);
    preloadLightboxNeighbors();
  };
  img.onerror = () => {
    if (token !== _lbLoadToken) return;
    loader?.classList.add("error");
  };
  img.src = _lightboxImages[_lightboxIndex];

  counter.textContent = `${_lightboxIndex + 1} / ${_lightboxImages.length}`;
  counter.style.display = _lightboxImages.length > 1 ? "block" : "none";
}
let _panzoomWheelHandler = null;
let _lastTapTime = 0;

function initLightboxZoom(img) {
  if (typeof Panzoom === "undefined") return;

  _panzoomInstance = Panzoom(img, {
    maxScale: 4,
    minScale: 1,
    startScale: 1,
    canvas: false,
    cursor: "zoom-in",
    step: 0.5,
    touchAction: "none",
  });

  if (_panzoomWheelHandler) {
    img.parentElement.removeEventListener("wheel", _panzoomWheelHandler);
  }
  _panzoomWheelHandler = (e) => _panzoomInstance.zoomWithWheel(e);
  img.parentElement.addEventListener("wheel", _panzoomWheelHandler, {
    passive: false,
  });

  const toggleZoom = () => {
    if (_panzoomInstance.getScale() > 1) {
      _panzoomInstance.reset();
      img.classList.remove("zoomed");
    } else {
      _panzoomInstance.zoomIn();
      img.classList.add("zoomed");
    }
  };

  // Doble clic (desktop)
  img.ondblclick = toggleZoom;

  // Doble tap manual (móvil) — dblclick no siempre dispara en touch
  img.ontouchend = (e) => {
    const now = Date.now();
    if (now - _lastTapTime < 300) {
      e.preventDefault();
      toggleZoom();
    }
    _lastTapTime = now;
  };

  img.onpanzoomzoom = () => {
    if (_panzoomInstance.getScale() > 1) img.classList.add("zoomed");
    else img.classList.remove("zoomed");
  };
}

function lightboxNext() {
  _lightboxIndex = (_lightboxIndex + 1) % _lightboxImages.length;
  renderLightboxImage();
}
function lightboxPrev() {
  _lightboxIndex =
    (_lightboxIndex - 1 + _lightboxImages.length) % _lightboxImages.length;
  renderLightboxImage();
}

// ── Variables globales ──
let _params = {};
let _perfilCarritoItems = []; // [{promoId, nombre, precio, imagen, cantidad}]
let _pagosCache = [];
let _amenitiesCache = [];
let _categoriaCache = "";
let _subcategoriasCache = [];
const PERFIL_CART_CSS = `
  .perfil-cart-float-btn{
    position:fixed; bottom:calc(24px + env(safe-area-inset-bottom,0px)); left:calc(24px + env(safe-area-inset-left,0px));
    z-index:9500; display:flex; align-items:center; gap:8px;
    padding:14px 20px; border-radius:999px; border:none; cursor:pointer;
    font-weight:800; font-size:13.5px; color:#fff;
    background:linear-gradient(135deg,rgb(var(--dr),var(--dg),var(--db)),rgba(var(--dr),var(--dg),var(--db),.7));
    box-shadow:0 10px 30px -6px rgba(var(--dr),var(--dg),var(--db),.55);
  }
  .perfil-cart-popup{
    position:fixed; inset:0; z-index:10007;
    background:rgba(3,3,3,.55);
    -webkit-backdrop-filter:blur(0px); backdrop-filter:blur(0px);
    display:flex; align-items:flex-end; justify-content:center;
    opacity:0; visibility:hidden;
    transition:opacity .3s ease, visibility .3s ease, backdrop-filter .4s ease, -webkit-backdrop-filter .4s ease;
    will-change:opacity, backdrop-filter;
    padding:0;
  }
  .perfil-cart-popup.open{
    opacity:1; visibility:visible;
    -webkit-backdrop-filter:blur(8px); backdrop-filter:blur(8px);
  }
  .perfil-cart-box{
    width:100%; max-width:480px; max-height:calc(100dvh - 40px); background:#0b0b0d;
    border:1px solid rgba(var(--dr),var(--dg),var(--db),.3);
    border-radius:26px 26px 0 0; padding:20px 20px calc(20px + env(safe-area-inset-bottom,0px));
    opacity:0;
    transform:translateY(26px) scale(.97);
    transition:transform .42s cubic-bezier(.22,.85,.32,1), opacity .3s ease;
    will-change:transform;
    overflow-y:auto;
    box-shadow:0 -25px 60px -14px rgba(0,0,0,.7), 0 0 40px -10px rgba(var(--dr),var(--dg),var(--db),.3);
  }
  .perfil-cart-popup.open .perfil-cart-box{ opacity:1; transform:translateY(0) scale(1); }
  .pcp-item{ display:flex; align-items:center; gap:10px; padding:10px 0; border-bottom:1px solid rgba(255,255,255,.06); }
  .pcp-item img{ width:44px; height:44px; border-radius:10px; object-fit:cover; flex-shrink:0; background:#111; }
    .pcp-item .pcp-thumb{ width:44px; height:44px; border-radius:10px; overflow:hidden; flex-shrink:0; background:#111; }
  .pcp-item .pcp-thumb img{ width:100%; height:100%; object-fit:cover; display:block; }
  .pcp-item .pcp-thumb .geinz-logo-placeholder img,
  .pcp-item .pcp-thumb .geinz-logo-placeholder .ph-letter{ width:30px; height:30px; font-size:.95rem; }
  .pcp-item-info{ flex:1; min-width:0; }
  .pcp-item-info .nombre{ font-size:13.5px; font-weight:700; color:#fff; }
  .pcp-item-info .precio{ font-size:12px; color:var(--muted,#9c9ca3); }
  .pcp-qty{ display:flex; align-items:center; gap:8px; }
  .pcp-qty button{ width:26px; height:26px; border-radius:8px; border:none; background:rgba(255,255,255,.08); color:#fff; cursor:pointer; font-weight:700; }
  .pcp-total-row{ display:flex; justify-content:space-between; font-weight:800; color:#fff; padding:14px 0; border-top:1px solid rgba(255,255,255,.08); margin-top:6px; }
  .pcp-btn-go{ width:100%; padding:14px; border:none; border-radius:14px; font-weight:800; color:#fff; cursor:pointer; background:linear-gradient(135deg,rgb(var(--dr),var(--dg),var(--db)),rgba(var(--dr),var(--dg),var(--db),.7)); }
  .pcp-btn-vaciar{ width:100%; padding:11px; margin-top:8px; border-radius:12px; border:1px solid rgba(255,107,107,.4); background:rgba(255,107,107,.08); color:#ff6b6b; font-weight:700; cursor:pointer; }

  /* ── PC / desktop: sidebar lateral en vez de bottom sheet ── */
  @media (min-width:1024px){
    .perfil-cart-popup{
      align-items:stretch;
      justify-content:flex-end;
    }
    .perfil-cart-box{
      width:100%;
      max-width:400px;
      max-height:100vh;
      height:100%;
      border-radius:24px 0 0 24px;
      padding:24px 22px calc(24px + env(safe-area-inset-bottom,0px));
      transform:translateX(40px) scale(1);
      box-shadow:-25px 0 60px -14px rgba(0,0,0,.7), 0 0 40px -10px rgba(var(--dr),var(--dg),var(--db),.3);
    }
    .perfil-cart-popup.open .perfil-cart-box{
      transform:translateX(0) scale(1);
    }
  }
  `;

const METODOS_MODAL_CSS = `
  .metodos-modal{
    position:fixed;inset:0;z-index:10008;
    background:rgba(3,3,3,.55);
    -webkit-backdrop-filter:blur(0px); backdrop-filter:blur(0px);
    display:flex;align-items:flex-end;justify-content:center;
    opacity:0;visibility:hidden;
    transition:opacity .3s ease, visibility .3s ease, backdrop-filter .4s ease, -webkit-backdrop-filter .4s ease;
    padding:0;
  }
  .metodos-modal.open{
    opacity:1;visibility:visible;
    -webkit-backdrop-filter:blur(8px); backdrop-filter:blur(8px);
  }
  .metodos-modal-box{
    width:100%;max-width:560px;max-height:calc(100dvh - 40px);
    background:#0b0b0d;
    border:1px solid rgba(var(--dr),var(--dg),var(--db),.28);
    border-radius:26px 26px 0 0;
    overflow-y:auto;
    opacity:0;
    transform:translateY(26px) scale(.97);
    transition:transform .42s cubic-bezier(.22,.85,.32,1), opacity .3s ease;
    will-change:transform;
    box-shadow:0 -25px 60px -14px rgba(0,0,0,.7), 0 0 40px -10px rgba(var(--dr),var(--dg),var(--db),.3);
    padding:24px 24px calc(22px + env(safe-area-inset-bottom,0px));
  }
  .metodos-modal.open .metodos-modal-box{ opacity:1; transform:translateY(0) scale(1); }

  .metodos-modal-header{
    display:flex; align-items:center; justify-content:space-between;
    margin-bottom:22px;
  }
  .metodos-modal-title{ font-size:19px; font-weight:800; color:#fff; margin:0; }
  .metodos-modal-close{
    width:34px;height:34px;border:none;border-radius:50%;
    background:rgba(255,255,255,.08);color:#fff;cursor:pointer;font-size:14px;
    display:flex;align-items:center;justify-content:center;flex-shrink:0;
    transition:background .2s ease, transform .15s ease;
  }
  .metodos-modal-close:hover{ background:rgba(255,255,255,.16); transform:scale(1.06); }

  .metodos-modal-section{ margin-bottom:26px; }
  .metodos-modal-section:last-child{ margin-bottom:0; }
  .metodos-modal-subtitle{
    font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:.08em;
    color:rgba(var(--dr),var(--dg),var(--db),.95);
    margin:0 0 14px;
  }

  @media (min-width:768px){
    .metodos-modal{ align-items:center; padding:28px; }
    .metodos-modal-box{
      border-radius:28px;
      transform:translateY(18px) scale(.94);
      box-shadow:0 30px 80px -20px rgba(0,0,0,.8), 0 0 50px -12px rgba(var(--dr),var(--dg),var(--db),.35);
      padding:28px 30px 30px;
    }
    .metodos-modal.open .metodos-modal-box{ transform:translateY(0) scale(1); }
  }
  `;

function injectMetodosModalStyles() {
  if (document.getElementById("metodosModalStyle")) return;
  const st = document.createElement("style");
  st.id = "metodosModalStyle";
  st.textContent = METODOS_MODAL_CSS;
  document.head.appendChild(st);
}

function pintarMetodosModal() {
  // ── Categorías ──
  const catsWrap = document.getElementById("metodosCatsGrid");
  const catsSection = document.getElementById("metodosCatsSection");
  if (catsWrap && catsSection) {
    catsWrap.innerHTML = "";
    if (_categoriaCache || _subcategoriasCache.length) {
      catsSection.style.display = "";

      if (_categoriaCache) {
        const chip = document.createElement("div");
        chip.className = "pay-chip";
        chip.innerHTML = `<span>🏷️</span> ${escapeHtml(_categoriaCache)}`;
        catsWrap.appendChild(chip);
      }

      _subcategoriasCache.forEach((s) => {
        const chip = document.createElement("div");
        chip.className = "pay-chip";
        chip.innerHTML = `<span>🔹</span> ${escapeHtml(s)}`;
        catsWrap.appendChild(chip);
      });
    } else {
      catsSection.style.display = "none";
    }
  }

  // ── Métodos de pago + comodidades ──
  const payWrap = document.getElementById("metodosPayGrid");
  const amenWrap = document.getElementById("metodosAmenitiesGrid");
  const paySection = document.getElementById("metodosPaySection");
  const amenSection = document.getElementById("metodosAmenitiesSection");
  if (!payWrap || !amenWrap) return;

  payWrap.innerHTML = "";
  if (_pagosCache.length) {
    paySection.style.display = "";
    _pagosCache.forEach(({ label, icon }) => {
      const chip = document.createElement("div");
      chip.className = "pay-chip";
      chip.innerHTML = `<img src="${icon}" alt="${label}" style="width:30px;height:30px;object-fit:cover;border-radius:50%;margin-right:6px;vertical-align:middle;"> ${label}`;
      payWrap.appendChild(chip);
    });
  } else {
    paySection.style.display = "none";
  }

  amenWrap.innerHTML = "";
  if (_amenitiesCache.length) {
    amenSection.style.display = "";
    _amenitiesCache.forEach(({ name, icon }) => {
      const chip = document.createElement("div");
      chip.className = "pay-chip";
      chip.innerHTML = `<span>${icon}</span> ${name}`;
      amenWrap.appendChild(chip);
    });
  } else {
    amenSection.style.display = "none";
  }
}

function abrirMetodosModal() {
  injectMetodosModalStyles();
  let modal = document.getElementById("metodosModal");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "metodosModal";
    modal.className = "metodos-modal";
    modal.innerHTML = `
        <div class="metodos-modal-box">
          <div class="metodos-modal-header">
            <h3 class="metodos-modal-title">Métodos y servicios</h3>
            <button class="metodos-modal-close" id="metodosModalClose" aria-label="Cerrar">✕</button>
          </div>
          <div id="metodosPaySection" class="metodos-modal-section">
            <h4 class="metodos-modal-subtitle">💳 Métodos de pago</h4>
            <div id="metodosPayGrid" class="flex flex-wrap gap-4"></div>
          </div>
          <div id="metodosAmenitiesSection" class="metodos-modal-section">
            <h4 class="metodos-modal-subtitle">🛋️ Servicios y comodidades</h4>
            <div id="metodosAmenitiesGrid" class="flex flex-wrap gap-4"></div>
          </div>
          <div id="metodosCatsSection" class="metodos-modal-section">
    <h4 class="metodos-modal-subtitle">🏷️ Categorías</h4>
    <div id="metodosCatsGrid" class="flex flex-wrap gap-4"></div>
  </div>
        </div>`;
    document.body.appendChild(modal);

    modal.addEventListener("click", (e) => {
      if (e.target.id === "metodosModal") cerrarMetodosModal();
    });
    document
      .getElementById("metodosModalClose")
      .addEventListener("click", cerrarMetodosModal);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && modal.classList.contains("open"))
        cerrarMetodosModal();
    });
  }

  pintarMetodosModal();

  modal.classList.remove("open");
  void modal.offsetHeight;
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      modal.classList.add("open");
    });
  });

  document.body.style.overflow = "hidden";
}

function cerrarMetodosModal() {
  document.getElementById("metodosModal")?.classList.remove("open");
  document.body.style.overflow = "";
}
function injectPerfilCartStyles() {
  if (document.getElementById("perfilCartStyle")) return;
  const st = document.createElement("style");
  st.id = "perfilCartStyle";
  st.textContent = PERFIL_CART_CSS;
  document.head.appendChild(st);
}

function agregarAlCarritoPerfil({ promoId, nombre, precio, imagen, ...extra }) {
  if (bloquearSiCerrado()) return;
  const existente = _perfilCarritoItems.find((i) => i.promoId === promoId);
  if (existente) existente.cantidad += 1;
  else
    _perfilCarritoItems.push({
      promoId,
      nombre,
      precio,
      imagen,
      cantidad: 1,
      ...extra,
    });
  renderPerfilCartFloat();
  volarAlCarrito(imagen);
  showToast(`${nombre || "Producto"} agregado 🛒`);
}

function renderPerfilCartFloat() {
  const count = _perfilCarritoItems.reduce((s, i) => s + i.cantidad, 0);
  let btn = document.getElementById("perfilCartFloatBtn");
  if (!count) {
    btn?.remove();
    return;
  }
  injectPerfilCartStyles();
  if (!btn) {
    btn = document.createElement("button");
    btn.id = "perfilCartFloatBtn";
    btn.type = "button";
    btn.className = "perfil-cart-float-btn";
    btn.addEventListener("click", abrirPerfilCartPopup);
    document.body.appendChild(btn);
  }
  const total = _perfilCarritoItems.reduce(
    (s, i) => s + i.cantidad * i.precio,
    0,
  );
  btn.innerHTML = `🛒 ${count} · S/ ${total.toFixed(2)}`;
}

function abrirPerfilCartPopup() {
  injectPerfilCartStyles();
  let modal = document.getElementById("perfilCartPopup");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "perfilCartPopup";
    modal.className = "perfil-cart-popup";
    modal.innerHTML = `<div class="perfil-cart-box" id="perfilCartBox"></div>`;
    document.body.appendChild(modal);
    modal.addEventListener("click", (e) => {
      if (e.target.id === "perfilCartPopup") cerrarPerfilCartPopup();
    });
  }
  pintarPerfilCartPopup();

  // Aseguramos que arranque en estado "cerrado" pintado de verdad
  modal.classList.remove("open");
  void modal.offsetHeight; // fuerza reflow/paint del estado inicial

  // Doble rAF: el primero espera al próximo frame,
  // el segundo garantiza que ese frame YA se pintó antes de animar
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      modal.classList.add("open");
    });
  });

  document.body.style.overflow = "hidden";
}

function cerrarPerfilCartPopup() {
  document.getElementById("perfilCartPopup")?.classList.remove("open");
  document.body.style.overflow = "";
}

function pintarPerfilCartPopup() {
  const box = document.getElementById("perfilCartBox");
  if (!box) return;
  const total = _perfilCarritoItems.reduce(
    (s, i) => s + i.cantidad * i.precio,
    0,
  );
  box.innerHTML = `
      <h3 style="color:#fff;font-weight:800;font-size:17px;margin:0 0 14px;">Tu selección</h3>
      <div id="pcpItems"></div>
      <div class="pcp-total-row"><span>Total</span><span>S/ ${total.toFixed(2)}</span></div>
      <button class="pcp-btn-go" id="pcpBtnGo">Ir al carrito a pagar</button>
      <button class="pcp-btn-vaciar" id="pcpBtnVaciar">Vaciar selección</button>
    `;
  const itemsWrap = box.querySelector("#pcpItems");
  _perfilCarritoItems.forEach((it, idx) => {
    const row = document.createElement("div");
    row.className = "pcp-item";
    row.innerHTML = `
        <div class="pcp-thumb"></div>
        <div class="pcp-item-info">
          <div class="nombre">${escapeHtml(it.nombre)}</div>
          ${it.detalle ? `<div class="precio">${escapeHtml(it.detalle)}</div>` : ""}
          <div class="precio">S/ ${it.precio.toFixed(2)} c/u</div>
        </div>
        <div class="pcp-qty">
          <button data-minus>−</button>
          <span>${it.cantidad}</span>
          <button data-plus>+</button>
        </div>`;

    // Miniatura: foto si existe y carga; si no, logo del negocio
    const thumb = row.querySelector(".pcp-thumb");
    const mostrarLogo = () => {
      thumb.innerHTML = "";
      thumb.appendChild(createLogoPlaceholder(it.nombre));
    };
    if (it.imagen) {
      const im = document.createElement("img");
      im.alt = "";
      im.onerror = mostrarLogo;
      im.src = it.imagen;
      thumb.appendChild(im);
    } else {
      mostrarLogo();
    }

    row.querySelector("[data-minus]").addEventListener("click", () => {
      it.cantidad -= 1;
      if (it.cantidad <= 0) _perfilCarritoItems.splice(idx, 1);
      renderPerfilCartFloat();
      pintarPerfilCartPopup();
      if (!_perfilCarritoItems.length) cerrarPerfilCartPopup();
    });
    row.querySelector("[data-plus]").addEventListener("click", () => {
      it.cantidad += 1;
      renderPerfilCartFloat();
      pintarPerfilCartPopup();
    });
    itemsWrap.appendChild(row);
  });

  box.querySelector("#pcpBtnGo").addEventListener("click", irACarritoConPerfil);
  box.querySelector("#pcpBtnVaciar").addEventListener("click", () => {
    _perfilCarritoItems = [];
    renderPerfilCartFloat();
    cerrarPerfilCartPopup();
  });
}

function urlCarritoBase() {
  const aliasKey = _params.alias || _bizAliasKey;
  return _esDominioPersonalizado
    ? "/carrito"
    : aliasKey
      ? `/perfil/${encodeURIComponent(aliasKey)}/carrito`
      : `../carrito/carrito.html?localidad=${encodeURIComponent(_params.localidad)}&id=${encodeURIComponent(_params.id)}`;
}

function irACarritoConPerfil() {
  if (!_perfilCarritoItems.length) return;

  // Estadísticas: se disparan pero NO se espera
  _perfilCarritoItems.forEach((i) => {
    const real = String(i.promoRealId || i.promoId);
    if (real.startsWith("activa_")) trackPromo(real.slice(7), "clics_carrito");
  });
  try {
    sessionStorage.setItem(
      `geinz_perfil_cart_pending_${_params.id}`,
      JSON.stringify({
        items: _perfilCarritoItems.map((i) => ({
          promoId: i.promoRealId || i.promoId,
          productoId: i.productoId || null,
          seleccion: i.seleccion || null,
          cantidad: i.cantidad,
        })),
        ts: Date.now(),
      }),
    );
  } catch (e) {
    console.warn(e.message);
  }
  flushStats(); // alcanza a salir con keepalive de la red; pagehide también lo llama
  irRapido(urlCarritoBase());
}
let _navState = {
  ofertas: false,
  productos: false,
  ambientes: false,
  carta: false,
  metodos: false,
};
let _contactosCache = [];

let _schedInterval = null; // evitar setInterval duplicados
let _mesasUnsub = null;
let _mesaSeleccionada = null;
let _waNumeroNegocio = "";
let _horarioHoy = null;
let _horarioSemana = null; // horario normalizado de los 7 días (null = sin horario configurado)

function negocioAbiertoAhora() {
  if (!_horarioSemana) return true; // sin horario configurado: no se bloquea
  return !!estadoAbiertoAhora(_horarioSemana);
}
// true = está cerrado y ya avisó al cliente (quien llama debe hacer return)
function bloquearSiCerrado() {
  if (negocioAbiertoAhora()) return false;
  const estado = document.getElementById("statusText")?.textContent?.trim();
  showToast(
    `🔒 ${estado || "El negocio está cerrado ahora"}. No se puede pedir en este momento`,
  );
  return true;
}

// Atenúa visualmente los botones de compra cuando está cerrado
function actualizarEstadoCerrado() {
  if (!document.getElementById("cerradoStyle")) {
    const st = document.createElement("style");
    st.id = "cerradoStyle";
    st.textContent = `
      body.neg-cerrado [data-buy-promo],
      body.neg-cerrado .promo-icon-buy,
      body.neg-cerrado #promoDetailBuyBtn,
      body.neg-cerrado .pd-sug-btn{opacity:.4;filter:grayscale(1);}
    `;
    document.head.appendChild(st);
  }
  document.body.classList.toggle("neg-cerrado", !negocioAbiertoAhora());
}
let _reservaVerInterval = null;
let _mesasCache = [];
let _horaMaxReserva = null;
// ═══ LOGO ÚNICO: se descarga 1 vez y todos usan la misma copia ═══
let _bizLogoUrl = null;
let _bizLogoSrc = null; // objectURL en memoria (o la URL original si falló)
let _logoPromise = null;
let _logoUrlOrigen = null;

function precargarLogo(url) {
  if (!url) return Promise.resolve(null);
  if (_logoPromise && _logoUrlOrigen === url) return _logoPromise;

  if (_bizLogoSrc?.startsWith("blob:")) URL.revokeObjectURL(_bizLogoSrc);
  _logoUrlOrigen = url;

  _logoPromise = (async () => {
    try {
      const res = await fetch(url, { mode: "cors", cache: "force-cache" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const blobUrl = URL.createObjectURL(await res.blob());
      const img = new Image();
      img.src = blobUrl;
      await img.decode(); // ya decodificada: se pinta al instante
      _bizLogoSrc = blobUrl;
    } catch (e) {
      console.warn("Logo: uso URL directa:", e.message);
      _bizLogoSrc = url; // respaldo: URL original
    }
    return _bizLogoSrc;
  })();
  return _logoPromise;
}

const logoSrc = () => _bizLogoSrc || _bizLogoUrl;
let _bizNombre = "";
let _bizAliasKey = null;
let _colorReady = false; // ya existe más arriba, no la dupliques si ya está
let _marcaSig = null;
let _followReady = false;
let _promosReady = false;
let _catalogoReady = false;
let _puntosReady = false;
let _pedidosReady = false;
let _serviciosReady = false;
let _cartaReady = false;
let _reviewsReady = false;
let _bannerReady = true;
let _currentPuntos = 0; // NUEVO: true cuando ya sabemos si el user sigue o no
let _F = {
  esBasico: true,
  mesas: false,
  reserva: false,
  carta: false,
  carrito: false,
  fidel: false,
  bannerGeinz: false,
  reviews: false,
};
function tryHideLoader() {
  // Solo se espera lo visual crítico: logo/color de marca y banner promo (si hay).
  // Lo demás (promos, catálogo, reseñas, carta, mesas, pedidos, puntos) entra progresivo.
  if (_colorReady && _bannerReady) hideBizLoader();
  // Avisa a perfil_v2.js qué bloques ya cargaron (quita sus skeletons)
  window.dispatchEvent(
    new CustomEvent("pf:progreso", {
      detail: {
        promos: _promosReady,
        catalogo: _catalogoReady,
        carta: _cartaReady,
        servicios: _serviciosReady,
      },
    }),
  );
}
async function loadServicios({ localidad, id }) {
  try {
    const s = await getDoc(tiendaServiciosDoc(localidad, id));
    return s.exists() ? s.data() : {};
  } catch (e) {
    console.warn(
      "No se pudo cargar tiendas_servicios_geinz_activos:",
      e.message,
    );
    return {};
  }
}

const PV = "operacion_ventas.pedidos_vivos.activo";
// Busca "carrito" activo en cualquier parte del árbol (tolera cambios de estructura)
function _carritoActivoEn(obj, depth = 0) {
  if (!obj || typeof obj !== "object" || depth > 6) return false;
  for (const [k, v] of Object.entries(obj)) {
    if (k === "carrito" && (v === true || v?.activo === true)) return true;
    if (_carritoActivoEn(v, depth + 1)) return true;
  }
  return false;
}
function calcFlags(s = {}) {
  const get = (p) => p.split(".").reduce((a, k) => a?.[k], s);
  const on = (...paths) => paths.some((p) => get(p) === true);
  const num = (...paths) => {
    for (const p of paths) {
      const v = Number(get(p));
      if (v > 0) return v;
    }
    return 0;
  };
  // footer_cabezero: primero dentro de panel_admin, luego en la raíz
  const fcGet = (k) =>
    get(`panel_admin.footer_cabezero.${k}`) ?? get(`footer_cabezero.${k}`);
  const plan = String(
    get("panel_admin.plan") ?? s.plan ?? "basico",
  ).toLowerCase();

  return {
    plan,
    esBasico: plan === "basico",
    presencial:
      String(get("panel_admin.tipo_tienda") ?? get("tipo_tienda") ?? "")
        .toLowerCase()
        .trim() === "fisica",
    // mesas / reservas
    mesas: on(`${PV}.mesa.activo`, "modulos.pedidos_vivos.mesas"),
    reserva: on(`${PV}.mesa.reservas`, "mesa.reserva"),
    mesasMax: num(
      `${PV}.mesa.cantidad_max`,
      `${PV}.mesa.maximo_mesas`,
      `${PV}.mesa.max_mesas`,
    ),
    // módulos (con respaldo a la estructura vieja)
    carta: on(
      "operacion_ventas.produtos.carta.activo",
      "cliente_y_fidelizacion.miqr.carta",
      "cliente_y_fidelizacion.carta",
      "modulos.productos.cartas",
    ),
    carrito:
      on(`${PV}.carrito.activo`, "modulos.pedidos_vivos.carrito") ||
      _carritoActivoEn(s.operacion_ventas),
    fidel: on(
      "cliente_y_fidelizacion.cupones_puntos.activo",
      "apartados_dasboard.fidelizacion",
    ),
    // footer / marca Geinz
    footer: fcGet("footer_geinz") === true,
    cabezero: fcGet("cabezero_geinz") === true,
    derechosGeinz: fcGet("derechos_autor_geinz") === true,
    bannerGeinz: fcGet("baner_descuble_mas_negocios_geinz") === true,
    columnaGeinz: fcGet("columnaexplora_soporte_registra_geinz") === true,
    // legal
    legalTerminos: get("mi_negocio.legal.terminos") === true,
    legalPoliticas: get("mi_negocio.legal.politicas") === true,
    legalLibro: get("mi_negocio.legal.libro_reclamaciones") === true,
  };
}

// ── Aplicación de flags a la UI (se llama en render y en cada cambio del doc) ──
let _bizRef = null;
let _serviciosUnsub = null;

function setDisp(id, show) {
  const el = document.getElementById(id);
  if (!el) return;
  if (show) el.style.removeProperty("display");
  else el.style.setProperty("display", "none", "important");
}

let _reviewsCargadas = false;
function aplicarReviewsVisibles() {
  const ver = _F.reviews;
  setDisp("secReviews", ver);
  setDisp("secReputacion", ver);
  setDisp("secBannerCumple", ver);
  if (ver && !_reviewsCargadas && _params?.id) {
    _reviewsCargadas = true;
    cargarResumenReviews(_params);
    cargarReviewsPagina(_params, true);
  }
}

function aplicarBrandingGeinz() {
  const verHeader = _F.cabezero && !_esDominioPersonalizado;
  setDisp("geinzHeader", verHeader);
  setDisp("secCtaExplore", _F.bannerGeinz);
  document
    .getElementById("mainContent")
    ?.style.setProperty("padding-top", verHeader ? "" : "1.55rem");
}

function setLegalLink(id, activo, sufijo, rutaVieja, biz) {
  const a = document.getElementById(id);
  if (!a) return;
  (a.closest("li") || a).style.display = activo ? "" : "none";
  if (!activo) return;
  const ruta = rutaNegocio(sufijo, biz.alias_key);
  if (ruta) {
    a.href = ruta;
  } else {
    const u = new URL(rutaVieja, window.location.href);
    u.searchParams.set("id", biz.id || _params.id);
    u.searchParams.set("localidad", _params.localidad);
    a.href = u.toString();
  }
}

function aplicarFooterYLegal(biz) {
  const legalActivo = _F.legalTerminos || _F.legalPoliticas || _F.legalLibro;
  const footerVisible = _F.footer || legalActivo;

  setDisp("geinzFooter", footerVisible);
  setDisp("legalFooterCol", legalActivo);
  setDisp("geinzFooterCol", _F.footer && _F.columnaGeinz);
  setDisp("footerPoweredRow", _F.footer && _F.derechosGeinz);
  setDisp("footerCopyRow", footerVisible);

  setLegalLink(
    "linkLibroReclamaciones",
    _F.legalLibro,
    "libro_reclamaciones",
    "../../legal/libro_reclamaciones.html",
    biz,
  );
  setLegalLink(
    "linkSeguimientoReclamo",
    _F.legalLibro,
    "seguimiento_reclamaciones",
    "../../legal/seguimiento_reclamaciones.html",
    biz,
  );
  setLegalLink(
    "linkTerminos",
    _F.legalTerminos,
    "terminos_condiciones",
    "../../legal/terminos_condiciones.html",
    biz,
  );
  setLegalLink(
    "linkPrivacidad",
    _F.legalPoliticas,
    "politicas_privacidad",
    "../../legal/politicas_privacidad.html",
    biz,
  );

  // Seguimiento de pedidos (siempre visible)
  // Seguimiento de pedidos (siempre visible)
  setLegalLink(
    "linkSeguimientoPedido",
    true,
    "seguimiento_pedido",
    "../../seguimiento/seguimiento_pedido.html",
    biz,
  );

  // Historial de pedidos (siempre visible)
  setLegalLink(
    "linkHistorialPedidos",
    true,
    "historial_pedidos",
    "../../seguimiento/historial_pedidos.html",
    biz,
  );
}

function aplicarServicios() {
  const biz = _bizRef;
  if (!biz) return;
  aplicarReviewsVisibles();
  aplicarFooterYLegal(biz);
  aplicarBrandingGeinz();
  refrescarMesas();
  renderProductosCatalogo(
    biz.carritoPerfil || [],
    _params.localidad,
    _params.id,
    _params.alias || biz.alias_key,
  );
}

function listenServiciosRealtime({ localidad, id }, cacheKey) {
  _serviciosUnsub?.();
  _serviciosUnsub = onSnapshot(
    tiendaServiciosDoc(localidad, id),
    (snap) => {
      const s = snap.exists() ? snap.data() : {};
      _F = calcFlags(s);
      aplicarServicios();
      window.dispatchEvent(new CustomEvent("pf:flags", { detail: { ..._F } }));
      _serviciosReady = true;
      tryHideLoader();
      const c = _cGet(cacheKey, 24 * 3600e3);
      if (c) _cSet(cacheKey, { ...c, servicios: s });
    },
    (e) => {
      console.warn("servicios realtime:", e.message);
      _serviciosReady = true;
      tryHideLoader();
    },
  );
}

function actualizarLayoutContactoFidel() {
  const wrap = document.getElementById("contactFidelWrap");
  const contact = document.getElementById("secContact");
  const fidel = document.getElementById("secFidelizacion");
  if (!wrap || !contact || !fidel) return;

  const visible = (el) => el.style.display !== "none";
  wrap.classList.toggle("two-cols", visible(contact) && visible(fidel));
}
const setText = (id, value) => {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
};

async function render(biz, isInitial = true) {
  const nombre = biz.nombre_tienda || biz.nombre || "—";
  _bizRef = biz;
  const categoria = biz.categoria_tienda || "—";
  const subcategorias = Array.isArray(biz.subcategoria) ? biz.subcategoria : [];
  const descripcion = biz.descripcion || "—";
  const ubicacion = biz.ubicacion || {};
  const horario = normalizeSchedule(biz.horario_atencion);
  const mapDiaHoy = [6, 0, 1, 2, 3, 4, 5];
  _horarioHoy = horario[mapDiaHoy[new Date().getDay()]];
  _horarioSemana =
    biz.horario_atencion && Object.keys(biz.horario_atencion).length
      ? horario
      : null;
  actualizarEstadoCerrado();
  const esPresencial = _F.presencial;
  const plan = (biz.plan_seleccionado || "basico").toLowerCase();
  const esPremium = plan === "emprendedor" || plan === "empresa";
  const contactos = normalizeContactos(biz.metodo_contacto);
  const waContacto = contactos.find((c) => c.tipo === "whatsapp");
  _waNumeroNegocio = waContacto ? waContacto.valor.replace(/\D/g, "") : "";
  const pagos = normalizePagos(biz.metodos_pago);
  const { ambientales, productos, todas } = normalizeImages(biz.img_tienda);
  const promoImages = normalizePromos(biz.img_tienda, biz);
  const amenities = normalizeAmenities(biz.servicios_comodidades);
  const logoUrl = biz.img_tienda?.logo_tienda || null;

  _bizLogoUrl = logoUrl;
  precargarLogo(logoUrl); // no hace nada si ya está cargado
  _bizNombre = nombre;
  _bizAliasKey = biz.alias_key || null;

  // ── Footer dinámico ──
  const footerBizName = document.getElementById("footerBizName");
  const footerCopyName = document.getElementById("footerCopyName");
  const footerYear = document.getElementById("footerYear");
  const footerLogoImg = document.getElementById("footerLogoImg");

  if (footerBizName) footerBizName.textContent = nombre;
  if (footerCopyName) footerCopyName.textContent = nombre;
  if (footerYear) footerYear.textContent = new Date().getFullYear();
  if (footerLogoImg) {
    if (logoUrl) {
      footerLogoImg.src = logoSrc(); // ← copia en memoria
      footerLogoImg.style.display = "block";
    } else {
      footerLogoImg.style.display = "none";
    }
  }

  // Redes sociales en el footer (reutiliza los contactos ya normalizados)
  const footerSocialRow = document.getElementById("footerSocialRow");
  if (footerSocialRow) {
    footerSocialRow.innerHTML = "";
    const socialIcons = {
      whatsapp: "fa-brands fa-whatsapp",
      facebook: "fa-brands fa-facebook-f",
      instagram: "fa-brands fa-instagram",
      tiktok: "fa-brands fa-tiktok",
      web: "fa-solid fa-globe",
    };
    contactos.forEach((c) => {
      if (!socialIcons[c.tipo]) return;
      const meta = CONTACT_META[c.tipo];
      const a = document.createElement("a");
      a.href = meta ? meta.getHref(c) : c.valor;
      a.target = "_blank";
      a.rel = "noopener";
      a.innerHTML = `<i class="${socialIcons[c.tipo]}"></i>`;
      footerSocialRow.appendChild(a);
    });
  }

  // ── COLOR + LOGO: solo la primera vez ──
  const _cm = biz.color_marca;
  const _tieneColor = _cm?.activo === true && _cm.r != null;
  const _sig = _tieneColor
    ? JSON.stringify([_cm.r, _cm.g, _cm.b, _cm.degradado || null])
    : "";
  const COLOR_NEUTRO = { r: 135, g: 135, b: 135 };
  if (!_colorReady) {
    const colKey = logoUrl ? `geinz_color_${logoUrl}` : null;
    const colCached = colKey ? _cGet(colKey, 30 * 24 * 3600e3) : null;

    if (_tieneColor) {
      aplicarMarca(_cm);
      _marcaSig = _sig;
    } else applyDominantColor(colCached || colorFromName(nombre));

    const heroImg = document.getElementById("bizLogoHero");
    const heroPlaceholder = document.getElementById("bizLogoPlaceholderHero");
    if (logoUrl && heroImg) {
      heroImg.onload = () => {
        if (heroImg.naturalWidth && heroImg.naturalHeight) {
          document
            .getElementById("heroFlip")
            ?.style.setProperty(
              "--logo-ar",
              (heroImg.naturalWidth / heroImg.naturalHeight).toFixed(4),
            );
        }
      };

      heroImg.src = logoSrc(); // ← copia en memoria
      heroImg.style.display = "block";
      const avatarImg = document.getElementById("pfAvatarImg");
      if (avatarImg) {
        avatarImg.src = logoSrc();
        avatarImg.alt = nombre;
        avatarImg.closest(".pf-avatar")?.classList.add("has-img");
      }
      if (heroPlaceholder) heroPlaceholder.style.display = "none";
      setFaviconCircular(logoUrl);
      if (_tieneColor || colCached) {
        _colorReady = true;
        tryHideLoader();
      } else {
        const tempImg = new Image();
        tempImg.crossOrigin = "anonymous";
        tempImg.onload = () => {
          getDominantColor(tempImg).then((color) => {
            applyDominantColor(color || COLOR_NEUTRO);
            _cSet(colKey, color || COLOR_NEUTRO);
            _colorReady = true;
            tryHideLoader();
          });
        };
        tempImg.onerror = () => {
          _colorReady = true;
          tryHideLoader();
        };
        tempImg.src = logoSrc(); // ← copia en memoria
      }
    } else {
      _colorReady = true;
      tryHideLoader();
    }
  } else if (_tieneColor) {
    aplicarMarca(_cm);
    _tarjetaDestroy?.setBrand?.(marcaActual()); // ← antes: (_cm)
    if (_marcaSig && _marcaSig !== _sig) showToast("🎨 Colores actualizados");
    _marcaSig = _sig;
  } else {
    aplicarDegradado(null, null);
    _tarjetaDestroy?.setBrand?.(marcaActual()); // ← antes: (null)
  }
  // ── CONTENIDO: siempre se actualiza ──
  setText("bizName", nombre);
  document
    .getElementById("pfAvatar")
    ?.setAttribute("data-ini", nombre.trim().charAt(0).toUpperCase());
  setText(
    "pfCategoria",
    [
      categoria !== "—" ? capitalizarPrimeraLetra(categoria) : "",
      esPresencial ? ubicacion.zona || "" : "Solo delivery",
    ]
      .filter(Boolean)
      .join(" · "),
  );
  {
    // Portada del hero: primera foto de productos (o de ambientes)
    const fotos = [...productos, ...ambientales].filter(Boolean);
    const cover = document.getElementById("pfCoverImg");
    if (cover && fotos.length && !fotos.includes(cover.getAttribute("src"))) {
      let i = 0;
      cover.onload = () => cover.closest(".pf-cover")?.classList.add("loaded");
      cover.onerror = () => {
        if (++i < fotos.length) cover.src = fotos[i];
      };
      cover.src = fotos[0];
    }
  }
  renderBlackFriday(biz);
  document.title = nombre;
  setText("productosTitle", `Lo mejor de ${nombre}`);
  if (esPresencial) {
    setText("ambientesEyebrow", "AMBIENTES");
    setText("ambientesTitle", "Espacios y experiencia");
  } else {
    setText("ambientesEyebrow", "GALERÍA");
    setText("ambientesTitle", "Nuestros productos");
  }

  // Categorías para el modal "Métodos y más"
  _categoriaCache = categoria !== "—" ? categoria : "";
  _subcategoriasCache = subcategorias;

  // Status badge
  if (
    document.getElementById("statusBadge") &&
    document.getElementById("statusText")
  ) {
    calcStatus(horario);
    if (_schedInterval) clearInterval(_schedInterval);
    _schedInterval = setInterval(() => {
      calcStatus(horario);
      actualizarEstadoCerrado();
    }, 30000);
  }

  setText("descText", descripcion);

  // ── UBICACIÓN: solo en la carga inicial ──
  if (isInitial) {
    const addrReal = document.getElementById("addrRealContent");
    const addrVirtual = document.getElementById("addrVirtualContent");

    if (esPresencial) {
      if (addrReal) addrReal.style.display = "";
      if (addrVirtual) addrVirtual.style.display = "none";

      setText("addrText", ubicacion.dirección || "—");
      setText("refText", ubicacion.referencia || "—");

      const zonaSection = document.getElementById("zonaSection");
      if (zonaSection) {
        const aforoMax = biz.aforo_max;
        const zonaTexto = ubicacion.zona
          ? aforoMax
            ? `${ubicacion.zona} / Aforo máx. ${aforoMax} personas`
            : ubicacion.zona
          : aforoMax
            ? `Aforo máx. ${aforoMax} personas`
            : null;

        if (zonaTexto) {
          setText("zonaText", zonaTexto);
          zonaSection.style.display = "";
        } else {
          zonaSection.style.display = "none";
        }
      }
    } else {
      if (addrReal) addrReal.style.display = "none";
      if (addrVirtual) addrVirtual.style.display = "flex";

      const buyBtn = document.getElementById("addrVirtualBuyBtn");
      if (buyBtn) {
        buyBtn.style.display = _F.carrito ? "" : "none";
        buyBtn.href = urlCarritoBase();
        buyBtn.onclick = (e) => {
          if (e.ctrlKey || e.metaKey || e.shiftKey) return;
          e.preventDefault();
          if (_perfilCarritoItems.length) irACarritoConPerfil();
          else irRapido(urlCarritoBase());
        };
      }
    }
  }

  // Horario (SÍ tiempo real)
  const gridSched = document.getElementById("schedGrid");
  if (gridSched) {
    gridSched.innerHTML = "";
    const todayIdx = [6, 0, 1, 2, 3, 4, 5][new Date().getDay()];
    const deDias =
      biz.dias_especiales?.activo === true
        ? biz.dias_especiales.dias || {}
        : {};
    horario.forEach((h, i) => {
      const div = document.createElement("div");
      div.className = "sched-row" + (i === todayIdx ? " today" : "");
      const esp = deDias[DE_KEYS[i]];
      const diaHTML =
        esp?.activo === true && String(esp.titulo || "").trim()
          ? `<span class="day-name de-day"><span class="de-underline">${h.dia}</span><span class="de-day-tag">${escapeHtml(esp.titulo)}</span></span>`
          : `<span class="day-name">${h.dia}</span>`;
      if (h.cerrado) {
        const motivoText = h.motivo ? ` · ${h.motivo}` : "";
        div.innerHTML = `${diaHTML}<span class="closed-day">Cerrado${motivoText}</span>`;
      } else if (h.bloques.length === 2) {
        div.innerHTML = `
            ${diaHTML}
            <span class="hours">
              ${h.bloques[0].h_apertura} – ${h.bloques[0].h_cierre}
              <span style="color:var(--muted);margin:0 4px">·</span>
              ${h.bloques[1].h_apertura} – ${h.bloques[1].h_cierre}
            </span>`;
      } else if (h.bloques.length === 1) {
        div.innerHTML = `${diaHTML}<span class="hours">${h.bloques[0].h_apertura} – ${h.bloques[0].h_cierre}</span>`;
      } else {
        div.innerHTML = `${diaHTML}<span class="closed-day">Sin horario</span>`;
      }
      gridSched.appendChild(div);
    });
  }

  // Contactos (NO tiempo real)
  if (isInitial) {
    _contactosCache = contactos;
    renderBannerRedes();
  }
  // Métodos de pago + servicios/comodidades
  _pagosCache = pagos;
  if (isInitial) _amenitiesCache = esPresencial ? amenities : [];
  _navState.metodos =
    _pagosCache.length > 0 ||
    _amenitiesCache.length > 0 ||
    !!_categoriaCache ||
    _subcategoriasCache.length > 0;
  updateQuickNav();
  if (document.getElementById("metodosModal")?.classList.contains("open")) {
    pintarMetodosModal();
  }

  // Carrito de perfil
  renderProductosCatalogo(
    biz.carritoPerfil || [],
    _params.localidad,
    _params.id,
    _params.alias || biz.alias_key,
  );

  // Productos Grid
  const prodGrid = document.getElementById("productosGrid");
  if (isInitial && prodGrid && productos.length) {
    prodGrid.innerHTML = "";

    const isMobile =
      window.matchMedia("(max-width: 767px)").matches &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches; // con animaciones se muestran todas (carrusel al hacer scroll)
    const maxVisible = isMobile ? 4 : productos.length;
    const realCount = Math.min(productos.length, maxVisible);

    if (realCount === 1) {
      prodGrid.className = "grid grid-cols-1 gap-5 max-w-xs";
    } else if (realCount === 2) {
      prodGrid.className = "grid grid-cols-2 gap-5";
    } else {
      prodGrid.className = "grid grid-cols-2 md:grid-cols-3 gap-5";
    }

    const hidden = productos.length - maxVisible;
    productos.forEach((src, idx) => {
      if (idx >= maxVisible) return;
      const card = document.createElement("div");
      card.className = "gallery-card";
      card.style.cursor = "pointer";
      if (isMobile && idx === 3 && hidden > 0) {
        card.style.cssText = "position:relative;cursor:pointer;";
        card.innerHTML = `<img src="${src}" loading="lazy" style="width:100%;height:100%;object-fit:cover;"><div style="position:absolute;inset:0;background:rgba(0,0,0,.65);display:flex;align-items:center;justify-content:center;border-radius:30px;"><span style="font-size:32px;font-weight:900;color:white;">+${hidden}</span></div>`;
      } else {
        const imgWrap = createImageWithPlaceholder({
          src,
          alt: "Producto",
          onError: () => {
            card.style.display = "none";
            revisarSeccionVacia("secProductos", "productosGrid", "productos");
          },
        });
        card.appendChild(imgWrap);
      }
      card.addEventListener("click", () => openLightbox(productos, idx));
      prodGrid.appendChild(card);
    });
  }

  // Ambientes Grid
  const ambGrid = document.getElementById("ambientesGrid");
  if (isInitial && ambGrid && ambientales.length) {
    ambGrid.innerHTML = "";

    const isMobileAmb =
      window.matchMedia("(max-width: 767px)").matches &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const maxVisibleAmb = isMobileAmb ? 4 : ambientales.length;
    const realCountAmb = Math.min(ambientales.length, maxVisibleAmb);

    if (realCountAmb === 1) {
      ambGrid.className = "grid grid-cols-1 gap-5 max-w-xs";
    } else if (realCountAmb === 2) {
      ambGrid.className = "grid grid-cols-2 gap-5";
    } else {
      ambGrid.className = "grid grid-cols-2 md:grid-cols-3 gap-5";
    }

    const hiddenAmb = ambientales.length - maxVisibleAmb;
    ambientales.forEach((src, idx) => {
      if (idx >= maxVisibleAmb) return;
      const card = document.createElement("div");
      card.className = "gallery-card";
      card.style.cursor = "pointer";
      if (isMobileAmb && idx === 3 && hiddenAmb > 0) {
        card.style.cssText = "position:relative;cursor:pointer;";
        card.innerHTML = `<img src="${src}" loading="lazy" style="width:100%;height:100%;object-fit:cover;"><div style="position:absolute;inset:0;background:rgba(0,0,0,.65);display:flex;align-items:center;justify-content:center;border-radius:30px;"><span style="font-size:32px;font-weight:900;color:white;">+${hiddenAmb}</span></div>`;
      } else {
        const imgWrap = createImageWithPlaceholder({
          src,
          alt: "Ambiente",
          onError: () => {
            card.style.display = "none";
            revisarSeccionVacia("secAmbientes", "ambientesGrid", "ambientes");
          },
        });
        card.appendChild(imgWrap);
      }
      card.addEventListener("click", () => openLightbox(ambientales, idx));
      ambGrid.appendChild(card);
    });
  }

  // Carrusel completo
  if (isInitial && todas.length) buildFullGallery(todas);

  // Promociones (SÍ tiempo real)
  const promosSec = document.getElementById("secPromos");
  const promoCarousel = document.getElementById("promoCarousel");
  if (promoImages.length && promosSec && promoCarousel) {
    promosSec.style.display = "";
    promoCarousel.innerHTML = "";
    setText("promoTitle", `Promos de ${nombre}`);
    const wa = contactos.find((c) => c.tipo === "whatsapp");
    const waNum = wa ? wa.valor.replace(/\D/g, "") : "";
    const catFormatted = (_params.subcol || "")
      .toLowerCase()
      .replace(/\s+/g, "+");
    const promoIdParam = new URLSearchParams(window.location.search).get("p");
    if (promoIdParam) {
      const promoExiste = promoImages.some((p) => p.id === promoIdParam);
      if (!promoExiste) {
        showSnackbar("Esta promo ya no está disponible");
      }
    }
    injectPromoBuyStyles();
    promoImages.forEach((promo) => {
      const shareBase =
        urlCompartirPromo(biz.alias_key || _params.alias, promo.id) ||
        `${_baseShareUrl}/api/share?t=p&id=${_params.id}&l=${_params.localidad}&c=${catFormatted}&i=${promo.id}`;
      const puedeComprarPromo =
        promo.precio > 0 && _F.carrito && !promo.agotado;

      const card = document.createElement("div");
      card.className = "promo-card";
      if (promo.destacado) {
        card.classList.add("promo-destacado");
        card.style.setProperty("--de-grad", promo.destacadoGrad);
        card.style.setProperty("--de-c1", promo.destacadoC1);
        card.style.setProperty("--de-c2", promo.destacadoC2);
      }
      card.innerHTML = `
          <div class="promo-card-img-wrap">
                                ${promo.destacado ? `<span class="promo-destacado-badge">Destacado por hoy</span>` : ""}
            <div class="promo-card-top-actions">
              ${puedeComprarPromo
          ? `<button type="button" class="promo-icon-btn promo-icon-buy" data-buy-promo aria-label="Comprar">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/>
                  <path d="M2 3h3l2.7 12.4a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6"/>
                </svg>
              </button>`
          : ""
        }
              <button class="promo-icon-btn promo-icon-share" data-share-url="${shareBase}" aria-label="Compartir">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/>
                  <path d="M8.6 13.5l6.8 3.9M15.4 6.6L8.6 10.5"/>
                </svg>
              </button>
            </div>
            ${promo.precio > 0 || promo.descripcion
          ? `
            <div class="promo-card-bottom-overlay">
                       ${promo.precio > 0 ? `<span class="promo-card-price">${promo.condiciones?.length && cpDesde(promo).varia ? "Desde " : ""}S/ ${(promo.condiciones?.length ? cpDesde(promo).precio : promo.precio).toFixed(2)}</span>` : ""}
                       ${promo.deliveryGratis ? `<span class="promo-delivery-chip">🚚 Delivery gratis</span>` : ""}
              ${promo.descripcion ? `<p class="promo-card-desc">${escapeHtml(promo.descripcion)}</p>` : ""}
                                         ${promo.destacado && promo.destacadoTexto ? `<p class="promo-destacado-txt">${escapeHtml(promo.destacadoTexto)}</p>` : ""}
            </div>`
          : ""
        }
          </div>`;
      const imgWrapContainer = card.querySelector(".promo-card-img-wrap");
      const imgWrap = createImageWithPlaceholder({
        src: promo.url,
        alt: promo.titulo,
      });
      imgWrapContainer.prepend(imgWrap);

      const datosDetalle = {
        deliveryGratis: promo.deliveryGratis === true,

        img: promo.url,
        titulo: promo.titulo,
        descripcion: promo.descripcion,
        precio: promo.precio,
        shareUrl: shareBase,
        shareMsg: `Mira lo que encontre en ${nombre} 👀🔥`,
        promo,
      };

      const onComprarEstaPromo = puedeComprarPromo
        ? () =>
          agregarAlCarritoPerfil({
            promoId: promo.id,
            nombre: promo.titulo,
            precio: promo.precio,
            imagen: promo.url,
          })
        : null;

      card.querySelector("[data-buy-promo]")?.addEventListener("click", (e) => {
        e.stopPropagation();
        // si la promo tiene opciones, primero se eligen en el diálogo
        if (promo.condiciones?.length) {
          openPromoDetailModal({
            ...datosDetalle,
            onComprar: onComprarEstaPromo,
          });
        } else {
          onComprarEstaPromo();
        }
      });

      card.style.cursor = "pointer";
      card.addEventListener("click", (e) => {
        if (e.target.closest("a, button")) return;
        openPromoDetailModal({
          ...datosDetalle,
          onComprar: onComprarEstaPromo,
        });
      });
      promoCarousel.appendChild(card);
    });
    promoCarousel.querySelectorAll(".promo-icon-share").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        compartirNativo({
          title: `Promo de ${nombre}`,
          text: `Mira lo que encontré en ${nombre} 👀🔥`,
          url: btn.dataset.shareUrl,
        });
      });
    });
  }

  // Botones
  const routeBtn = document.getElementById("routeBtn");
  if (routeBtn)
    routeBtn.onclick = async () => {
      const ok = await abrirComoLlegar({
        lat: ubicacion.latitud,
        lng: ubicacion.longitud,
        nombre,
        direccion: ubicacion.dirección,
        referencia: ubicacion.referencia,
      });
      if (!ok) showToast("Ubicación no disponible");
    };

  const shareBtn = document.getElementById("shareBtn");
  if (shareBtn)
    shareBtn.onclick = () => {
      const shareUrl =
        urlPerfilCompartir(biz.alias_key) ||
        `${_baseShareUrl}/api/share?t=ti&id=${biz.id}&l=${_params.localidad}&c=${(biz.categoria_tienda || "").toLowerCase().replace(/\s+/g, "+")}`;

      compartirNativo({
        title: nombre,
        text: `Mira ${nombre} en Geinz 🔥`,
        url: shareUrl,
      });
    };

  // Ocultar secciones vacías (solo carga inicial)
  // Ocultar secciones vacías (solo carga inicial)
  if (isInitial) {
    setDisp("secProductos", productos.length > 0);
    setDisp("secAmbientes", ambientales.length > 0);
    _navState.productos = productos.length > 0;
    _navState.ambientes = ambientales.length > 0;
    updateQuickNav();
    if (!contactos.length)
      document
        .getElementById("secContact")
        ?.style.setProperty("display", "none");
  }

  const exploreBtn = document.getElementById("exploreBtn");
  if (exploreBtn) {
    const cat = (biz.categoria_tienda || "").toLowerCase().replace(/\s+/g, "+");
    exploreBtn.href = `${_baseShareUrl}/scree/negocios?localidad=${_params.localidad}&categoria=${cat}`;
  }

  // ── Reglas por plan y modelo de negocio ──
  const fidelizacionRaw = biz.fidelizacion || {};
  const fidelizacion = _F.fidel ? normalizeFidelizacion(fidelizacionRaw) : null;
  _fidelizacionActiva = !!fidelizacion;
  _fidelizacionMensajeInactivo =
    fidelizacionRaw.mensajeInactivo ||
    "Este negocio no tiene el programa de fidelización activo por el momento.";
  setupHeroFlip(!!fidelizacion);
  renderPuntosBadge(_currentPuntos);
  aplicarBrandingGeinz();
  renderDiasEspeciales(biz);
  renderBannerCumple(biz);
  renderBlackFriday(biz);
  document
    .getElementById("secAmenities")
    ?.style.setProperty("display", esPresencial ? "" : "none");
  document
    .getElementById("routeBtn")
    ?.style.setProperty("display", esPresencial ? "" : "none");

  const fidelCard = document.getElementById("fidelizacionCard");
  if (fidelCard) {
    fidelCard.onclick = irAFidelizacion;
    fidelCard.onkeydown = (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        irAFidelizacion();
      }
    };
  }
}

// ── Reglas por plan y modlo de negocio ──
// ══════════════════════════════════════════
//  REALTIME
// ══════════════════════════════════════════
function listenBusinessRealtime({ localidad, id }) {
  const ref = tiendaDoc(localidad, "tiendas", id);
  return onSnapshot(ref, (snap) => {
    if (snap.exists()) {
      const changed = snap.metadata.hasPendingWrites === false; // vino del server
      render({ id: snap.id, ...snap.data() }, false);
    }
  });
}
// ══════════════════════════════════════════
//  RESEÑAS
// ══════════════════════════════════════════
let _reviewsCache = [];
let _misReview = null;
let _reviewsFiltroEstrellas = "todas";
let _reviewsLastDoc = null;
let _reviewsHayMasServer = true;
let _reviewsCargandoServer = false;
let _reviewImagesData = [null, null, null, null, null];
let _reviewSelectedSlot = null;
let _reviewCalificacion = 0;
let _reviewUserNameCache = {};
let _galleryLoadedOnce = false; // la galería de fotos de la comunidad solo se carga una vez (no en tiempo real)
const REVIEWS_CSS = `
  .reviews-summary{display:flex;align-items:stretch;gap:28px;flex-wrap:wrap;padding:26px 28px;border-radius:22px;background:linear-gradient(135deg, rgba(var(--dr),var(--dg),var(--db),.08), rgba(255,255,255,.02));border:1px solid rgba(var(--dr),var(--dg),var(--db),.25);margin-bottom:22px;}
  .reviews-avg{font-weight:900;font-size:44px;color:#fff;line-height:1;}
  .reviews-summary-right{display:flex;flex-direction:column;gap:5px;}
  .reviews-stars-display{font-size:16px;letter-spacing:2px;color:#2c2c33;}
  .reviews-stars-display .star-fill{color:#fbbf24;}
  .reviews-count{font-size:12.5px;color:var(--muted,#9c9ca3);}
  .reviews-cta-btn{margin-left:auto;display:flex;align-items:center;gap:8px;padding:12px 20px;border:none;border-radius:14px;font-weight:700;font-size:13.5px;color:#fff;cursor:pointer;background:linear-gradient(135deg,rgb(var(--dr),var(--dg),var(--db)),rgba(var(--dr),var(--dg),var(--db),.7));box-shadow:0 8px 20px -6px rgba(var(--dr),var(--dg),var(--db),.5);white-space:nowrap;}

  .reviews-filters{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:18px;transition:opacity .2s ease;}
  .reviews-filters.disabled{opacity:.5;pointer-events:none;}
  .reviews-filter-chip{padding:9px 16px;border-radius:999px;border:1px solid var(--border,rgba(255,255,255,.1));background:var(--surface,rgba(255,255,255,.03));color:#d4d4d8;font-size:12.5px;font-weight:700;cursor:pointer;transition:background .2s ease,border-color .2s ease,color .2s ease,transform .15s ease;}
  .reviews-filter-chip .star-ico{color:#fbbf24;}
  .reviews-filter-chip:hover{transform:translateY(-1px);border-color:rgba(var(--dr),var(--dg),var(--db),.5);}
  .reviews-filter-chip.active{background:linear-gradient(135deg,rgb(var(--dr),var(--dg),var(--db)),rgba(var(--dr),var(--dg),var(--db),.7));border-color:transparent;color:#fff;box-shadow:0 6px 16px -6px rgba(var(--dr),var(--dg),var(--db),.5);}

  .reviews-loading{display:flex;align-items:center;justify-content:center;gap:10px;padding:34px 0;color:var(--muted,#9c9ca3);font-size:13.5px;font-weight:600;}
  .reviews-spinner{width:18px;height:18px;border-radius:50%;border:2.5px solid rgba(var(--dr),var(--dg),var(--db),.25);border-top-color:rgba(var(--dr),var(--dg),var(--db),.95);animation:reviews-spin .7s linear infinite;flex-shrink:0;}
  @keyframes reviews-spin{to{transform:rotate(360deg);}}

  .reviews-list{transition:opacity .22s ease;}
  .reviews-list.fading{opacity:0;}
  .review-item-delete{margin-top:12px;background:none;border:none;padding:0;font-size:12px;font-weight:700;cursor:pointer;color:#ff6b6b;}
  .review-item-delete:hover{text-decoration:underline;}
  .review-delete-btn{width:100%;margin-top:10px;padding:11px;border-radius:12px;border:1px solid rgba(255,107,107,.4);background:rgba(255,107,107,.08);color:#ff6b6b;font-weight:700;font-size:13px;cursor:pointer;}
  .review-delete-btn:hover{background:rgba(255,107,107,.16);}

  .reviews-list{display:flex;flex-direction:column;gap:14px;}
  .review-item-reply{
    margin-top:14px;
    padding:14px 16px;
    border-radius:14px;
    background:rgba(var(--dr),var(--dg),var(--db),.08);
    border-left:3px solid rgba(var(--dr),var(--dg),var(--db),.6);
  }
  .review-item-reply-header{
    display:flex;
    align-items:center;
    gap:8px;
    margin-bottom:6px;
    font-size:12.5px;
    font-weight:700;
    color:rgba(var(--dr),var(--dg),var(--db),.95);
  }
  .review-item-reply-date{
    font-size:11px;
    font-weight:500;
    color:var(--muted,#9c9ca3);
    margin-left:auto;
  }
  .review-item-reply-text{
    font-size:13.5px;
    line-height:1.6;
    color:#d4d4d8;
    white-space:pre-wrap;
    margin:0;
  }
  .review-item{
    padding:20px 22px;
    border-radius:18px;
    background:var(--surface,rgba(255,255,255,.02));
    border:1px solid var(--border,rgba(255,255,255,.06));
    opacity:0;
    transform:translateY(10px);
    transition: opacity .4s ease, transform .4s cubic-bezier(.22,.85,.32,1), border-color .25s ease, background .25s ease;
  }
    .review-item.in{
    opacity:1;
    transform:translateY(0);
  }
    .reviews-list-more-wrap{ display:flex; justify-content:center; margin-top:8px; }
  .reviews-list-more-btn{
      margin-top: 20px;
    padding:11px 22px;border-radius:999px;
    border:1px solid rgba(var(--dr),var(--dg),var(--db),.4);
    background:rgba(var(--dr),var(--dg),var(--db),.1);
    color:#fff;font-weight:700;font-size:13px;cursor:pointer;
    transition:background .2s ease, border-color .2s ease, transform .15s ease;
  }
  .reviews-list-more-btn:hover{
    background:rgba(var(--dr),var(--dg),var(--db),.22);
    transform:translateY(-1px);
  }
  .review-item:hover,
  .review-item:focus-within{
    border-color:rgba(var(--dr),var(--dg),var(--db),.35);
    background:rgba(255,255,255,.035);
  }

  .review-item-top{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:14px;}
  .review-item-who{display:flex;align-items:center;gap:11px;min-width:0;}
  .review-avatar{width:38px;height:38px;border-radius:50%;flex-shrink:0;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:13.5px;color:#fff;background:linear-gradient(135deg,rgba(var(--dr),var(--dg),var(--db),.9),rgba(var(--dr),var(--dg),var(--db),.4));}
  .review-item-name{font-size:13.5px;font-weight:700;color:#fff;line-height:1.3;}
  .review-item-date{font-size:11.5px;color:var(--muted,#9c9ca3);margin-top:1px;}

  .review-item-badge{
    flex-shrink:0;
    display:inline-flex;align-items:center;gap:6px;
    padding:6px 11px;border-radius:999px;
    background:rgba(var(--dr),var(--dg),var(--db),.13);
    border:1px solid rgba(var(--dr),var(--dg),var(--db),.35);
    color:#fff;font-size:12.5px;font-weight:700;
  }
  .review-item-badge .badge-star{color:#fbbf24;font-size:12px;}

  .review-item-desc{
    font-size:14px;line-height:1.65;color:#d4d4d8;
    margin:0 0 14px;white-space:pre-wrap;
  }
  .review-item-desc.clamped{
    display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;
  }
  .review-item-more{
    background:none;border:none;padding:0;margin:-8px 0 14px;
    font-size:12.5px;font-weight:700;cursor:pointer;
    color:rgba(var(--dr),var(--dg),var(--db),.95);
  }

  .reviews-empty{font-size:13px;color:var(--muted,#9c9ca3);text-align:center;padding:28px 0;}
  .review-modal-box{max-width:400px;}
  .review-stars-picker{display:flex;gap:10px;justify-content:center;margin:6px 0 18px;}
  .review-star{font-size:34px;color:#2c2c33;cursor:pointer;transition:color .15s ease,transform .15s ease;user-select:none;}
  .review-star.active{color:#fbbf24;transform:scale(1.08);}
  #reviewDescInput{width:100%;min-height:90px;padding:12px 14px;border-radius:12px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.04);color:#fff;font-size:13.5px;font-family:inherit;resize:vertical;margin-bottom:14px;box-sizing:border-box;}
  .review-img-grid{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin-bottom:14px;}
  .review-img-slot{aspect-ratio:1;border-radius:12px;border:1.5px dashed rgba(255,255,255,.15);display:flex;align-items:center;justify-content:center;cursor:pointer;position:relative;overflow:hidden;background:rgba(255,255,255,.03);}
  .review-img-slot img{width:100%;height:100%;object-fit:cover;display:none;}
  .review-img-slot.filled img{display:block;}
  .review-img-slot.filled .review-img-plus{display:none;}
  .review-img-plus{font-size:16px;color:var(--muted,#9c9ca3);}
  .review-img-remove{position:absolute;top:2px;right:2px;width:18px;height:18px;border-radius:50%;background:rgba(0,0,0,.65);color:#fff;border:none;font-size:10px;cursor:pointer;display:none;align-items:center;justify-content:center;}
  .review-img-slot.filled .review-img-remove{display:flex;}

  /* ── Galería de reseñas — estilo premium tipo TripAdvisor ── */
  .reviews-gallery-title{
    font-size:14px;
    font-weight:700;
    color:#fff;
    margin:2px 0 16px;
    display:flex;
    align-items:center;
    gap:8px;
    letter-spacing:.01em;
  }
  .reviews-gallery-title{ display:flex; align-items:center; gap:10px; flex-wrap:wrap; margin-top: 20px;}
  .reviews-gallery-count{ color:var(--muted,#9c9ca3); font-weight:600; font-size:13px; }
  .reviews-gallery-seeall{
    margin-left:auto;
    display:inline-flex;
    align-items:center;
    gap:6px;
    padding:7px 16px;
    border-radius:999px;
    border:1px solid rgba(var(--dr),var(--dg),var(--db),.4);
    background:rgba(var(--dr),var(--dg),var(--db),.1);
    cursor:pointer;
    font-size:12.5px;
    font-weight:700;
    color:#fff;
    letter-spacing:.01em;
    transition:background .2s ease, border-color .2s ease, transform .15s ease;
  }
  /* Fila horizontal tipo TripAdvisor */
  .reviews-gallery-row{
    display:flex;
    gap:10px;
    overflow-x:auto;
    scroll-snap-type:x proximity;
    padding-bottom:2px;
    margin-bottom:28px;
    scrollbar-width:none;
    -ms-overflow-style:none;
    margin-top: 20px;
  }
  .reviews-gallery-row::-webkit-scrollbar{ display:none; }
  .reviews-gallery-row::-webkit-scrollbar-thumb{ background:rgba(255,255,255,.15); border-radius:10px; }

  .reviews-gallery-item{
    position:relative;
    flex:0 0 140px;
    width:140px;
    height:140px;
    scroll-snap-align:start;
    cursor:pointer;
    overflow:hidden;
    border-radius:18px;
    border:1px solid rgba(255,255,255,.08);
    background:#0b0b0d;
    transition:transform .25s ease, border-color .25s ease;
  }
  .reviews-gallery-item:hover{
    transform:translateY(-3px);
    border-color:rgba(var(--dr),var(--dg),var(--db),.55);
  }
  .reviews-gallery-item img{ width:100%; height:100%; object-fit:cover; display:block; }
  .reviews-gallery-more{
    position:absolute; inset:0;
    background:rgba(4,4,6,.68);
    backdrop-filter:blur(4px);
    display:flex; flex-direction:column; align-items:center; justify-content:center;
    gap:2px; font-size:20px; font-weight:800; color:#fff;
  }
  .reviews-gallery-more span{ font-size:11px; font-weight:600; opacity:.85; }

  @media (max-width:640px){
    .reviews-gallery-item{ flex-basis:104px; width:104px; height:104px; border-radius:14px; }
  }

  /* Modal "ver todas" — grid responsive elegante */
  .reviews-gallery-modal{
    position:fixed; inset:0; z-index:10003;
    background:rgba(3,3,3,.85);
    backdrop-filter:blur(8px);
    display:flex; align-items:center; justify-content:center;
    opacity:0; visibility:hidden;
  transition:opacity .25s ease, visibility .25s ease;
    padding:24px;
  }
    .reviews-gallery-seeall:hover{
    background:rgba(var(--dr),var(--dg),var(--db),.22);
    border-color:rgba(var(--dr),var(--dg),var(--db),.7);
    transform:translateY(-1px);
  }
  .reviews-gallery-modal.open{ opacity:1; visibility:visible; }
  .reviews-gallery-modal-box{
    width:100%; max-width:960px; max-height:86vh;
    background:#0b0b0d;
    border:1px solid rgba(var(--dr),var(--dg),var(--db),.3);
    border-radius:24px;
    display:flex; flex-direction:column;
    overflow:hidden;
    transform:scale(.96);
    transition:transform .25s ease;
  }
  .reviews-gallery-modal.open .reviews-gallery-modal-box{ transform:scale(1); }
  .reviews-gallery-modal-header{
    display:flex; align-items:center; justify-content:space-between;
    padding:18px 22px; border-bottom:1px solid rgba(255,255,255,.08);
  }
  .reviews-gallery-modal-header h3{ margin:0; font-size:16px; font-weight:800; color:#fff; }
  #reviewsGalleryModalCount{ color:var(--muted,#9c9ca3); font-weight:600; font-size:13px; margin-left:6px; }
  .reviews-gallery-modal-close{
    width:34px; height:34px; border:none; border-radius:50%;
    background:rgba(255,255,255,.08); color:#fff; cursor:pointer; font-size:14px;
  }
  .reviews-gallery-modal-grid{
    padding:20px 22px; overflow-y:auto;
    display:grid;
    grid-template-columns:repeat(auto-fill, minmax(150px,1fr));
    gap:10px;
  }
  .reviews-gallery-modal-item{
    aspect-ratio:1; border-radius:14px; overflow:hidden; cursor:pointer;
    border:1px solid rgba(255,255,255,.06);
    transition:transform .2s ease, border-color .2s ease;
  }
    .reviews-gallery-modal-item{
    opacity: 0;
    transform: scale(.94) translateY(8px);
  }
  .reviews-gallery-modal-item.in{
    opacity: 1;
    transform: scale(1) translateY(0);
  }
  .reviews-gallery-modal-item:hover{ transform:scale(1.03); border-color:rgba(var(--dr),var(--dg),var(--db),.5); }
  .reviews-gallery-modal-item img{ width:100%; height:100%; object-fit:cover; display:block; }

  @media (max-width:640px){
    .reviews-gallery-modal{ padding:0; }
    .reviews-gallery-modal-box{ max-width:100%; max-height:100vh; border-radius:0; height:100%; }
    .reviews-gallery-modal-grid{ grid-template-columns:repeat(3,1fr); }
  }.rv-lightbox{
    position:fixed;inset:0;z-index:10005;
    background:#000;
    display:flex;flex-direction:column;
    opacity:0;visibility:hidden;
    transition:opacity .25s ease, visibility .25s ease;
  }
  .rv-lightbox.open{opacity:1;visibility:visible;}
  .rv-lightbox-topbar{
    display:flex;align-items:center;justify-content:space-between;
    padding:14px 18px;
    background:#0b0b0d;
    border-bottom:1px solid rgba(255,255,255,.08);
    flex-shrink:0;
  }
  .rv-lightbox-back{
    background:none;border:1px solid rgba(255,255,255,.15);color:#fff;
    padding:8px 16px;border-radius:999px;font-size:13px;font-weight:600;cursor:pointer;
    display:flex;align-items:center;gap:6px;
  }
  .rv-lightbox-back:hover{background:rgba(255,255,255,.08);}
  .rv-lightbox-close{
    width:36px;height:36px;border-radius:50%;border:none;
    background:rgba(255,255,255,.08);color:#fff;cursor:pointer;font-size:15px;
    flex-shrink:0;
  }
  .rv-lightbox-body{ flex:1;display:flex;overflow:hidden; }
  .rv-lightbox-sidebar{
    width:340px;flex-shrink:0;
    padding:26px 24px;
    overflow-y:auto;
    border-right:1px solid rgba(255,255,255,.08);
    background:#0b0b0d;
  }
  .rv-lightbox-avatar{
    width:44px;height:44px;border-radius:50%;
    display:flex;align-items:center;justify-content:center;
    font-weight:800;font-size:16px;color:#fff;
    background:linear-gradient(135deg,rgba(var(--dr),var(--dg),var(--db),.9),rgba(var(--dr),var(--dg),var(--db),.4));
    margin-bottom:12px;
  }
  .rv-lightbox-name{font-size:15px;font-weight:700;color:#fff;margin-bottom:8px;}
  .rv-lightbox-stars{color:#2c2c33;font-size:15px;letter-spacing:2px;margin-bottom:14px;}
  .rv-lightbox-stars .star-fill{color:#fbbf24;}
  .rv-lightbox-desc{font-size:14px;line-height:1.65;color:#d4d4d8;margin:0 0 6px;white-space:pre-wrap;}
  .rv-lightbox-desc.clamped{display:-webkit-box;-webkit-line-clamp:5;-webkit-box-orient:vertical;overflow:hidden;}
  .rv-lightbox-readmore{
    background:none;border:none;padding:0;margin-bottom:16px;
    font-size:12.5px;font-weight:700;cursor:pointer;
    color:rgba(var(--dr),var(--dg),var(--db),.95);
  }
  .rv-lightbox-date{font-size:12px;color:var(--muted,#9c9ca3);}
  .rv-lightbox-stage{
    flex:1;position:relative;display:flex;align-items:center;justify-content:center;
    background:#000;padding:20px;
  }
  .rv-lightbox-stage img{max-width:100%;max-height:100%;object-fit:contain;border-radius:8px;}
  .rv-lightbox-counter{
    position:absolute;top:16px;left:50%;transform:translateX(-50%);
    font-size:12.5px;font-weight:600;color:rgba(255,255,255,.8);
    background:rgba(255,255,255,.08);padding:5px 14px;border-radius:20px;
  }
  .rv-lightbox-nav{
    position:absolute;top:50%;transform:translateY(-50%);
    width:46px;height:46px;border-radius:50%;border:none;
    background:rgba(255,255,255,.08);color:#fff;cursor:pointer;font-size:20px;
    display:flex;align-items:center;justify-content:center;
  }
  .rv-lightbox-nav:hover{background:rgba(255,255,255,.18);}
  .rv-lightbox-prev{left:16px;}
  .rv-lightbox-next{right:16px;}

  @media (max-width:767px){
    .rv-lightbox-body{flex-direction:column;}
    .rv-lightbox-sidebar{
      width:100%;order:2;border-right:none;
      border-top:1px solid rgba(255,255,255,.08);
      padding:16px 18px 24px;
    }
    .rv-lightbox-stage{order:1;flex:0 0 auto;height:44vh;padding:0;}
    .rv-lightbox-nav{width:38px;height:38px;font-size:16px;}
    .rv-lightbox-back span{display:none;}
    .rv-lightbox-topbar{padding:12px 14px;}
  }
    .reviews-summary{align-items:center;gap:32px}
  .reviews-summary-score{display:flex;flex-direction:column;gap:6px}
  .reviews-word{font-size:13px;font-weight:700;color:rgba(var(--dr),var(--dg),var(--db),.95)}
  .reviews-breakdown{flex:1;min-width:240px;max-width:380px;display:flex;flex-direction:column;gap:8px}
  .reviews-breakdown-row{display:grid;grid-template-columns:72px 1fr 28px;align-items:center;gap:10px;font-size:12px}
  .reviews-breakdown-label{color:#d4d4d8;font-weight:600}
  .reviews-breakdown-bar{height:7px;border-radius:99px;background:rgba(255,255,255,.08);overflow:hidden}
  .reviews-breakdown-fill{height:100%;border-radius:99px;background:linear-gradient(90deg,#fbbf24,#f59e0b);transition:width .6s cubic-bezier(.22,.85,.32,1)}
  .reviews-breakdown-count{text-align:right;color:var(--muted,#9c9ca3);font-weight:700}
  .reviews-cta-btn{align-self:center;height:auto}

  .reviews-empty-hero{display:none}
  #secReviews.is-empty .reviews-summary{flex-direction:column;justify-content:center;text-align:center;gap:10px;padding:44px 24px}
  #secReviews.is-empty .reviews-summary-score,
  #secReviews.is-empty .reviews-summary-right,
  #secReviews.is-empty .reviews-breakdown,
  #secReviews.is-empty .reviews-filters,
  #secReviews.is-empty #reviewsEmpty{display:none !important}
  #secReviews.is-empty .reviews-empty-hero{display:block}
  #secReviews.is-empty .reviews-empty-hero::before{content:"★";display:flex;align-items:center;justify-content:center;width:64px;height:64px;margin:0 auto 14px;border-radius:50%;font-size:30px;color:#fbbf24;background:rgba(251,191,36,.1);border:1px solid rgba(251,191,36,.3)}
  .reviews-empty-title{font-size:18px;font-weight:800;color:#fff}
  .reviews-empty-sub{font-size:13px;color:var(--muted,#9c9ca3);margin-top:4px}
  #secReviews.is-empty .reviews-cta-btn{margin:10px 0 0}

  @media (max-width:640px){
    .reviews-summary{padding:20px;gap:20px}
    .reviews-breakdown{max-width:none;width:100%}
    .reviews-cta-btn{margin-left:0;width:100%;justify-content:center}
  }
  `;
let _rvPhotos = [];
let _rvIndex = 0;
let _rvBackContext = null;
let _rvLoadToken = 0;
function bindReviewsLightboxEvents() {
  if (document.getElementById("reviewsLightboxModal")) return;
  injectReviewsStyles();
  injectLightboxStyles();
  const modal = document.createElement("div");
  modal.id = "reviewsLightboxModal";
  modal.className = "rv-lightbox";
  modal.innerHTML = `
      <div class="rv-lightbox-topbar">
        <button class="rv-lightbox-back" id="rvLightboxBack">‹ <span>Volver a la galería</span></button>
        <button class="rv-lightbox-close" id="rvLightboxClose">✕</button>
      </div>
      <div class="rv-lightbox-body">
        <div class="rv-lightbox-sidebar">
          <div class="rv-lightbox-avatar" id="rvLightboxAvatar"></div>
          <div class="rv-lightbox-name" id="rvLightboxName"></div>
          <div class="rv-lightbox-stars" id="rvLightboxStars"></div>
          <p class="rv-lightbox-desc" id="rvLightboxDesc"></p>
          <button class="rv-lightbox-readmore" id="rvLightboxReadMore" style="display:none">Leer más</button>
          <div class="rv-lightbox-date" id="rvLightboxDate"></div>
        </div>
        <div class="rv-lightbox-stage">
          <div class="rv-lightbox-counter" id="rvLightboxCounter"></div>
          <div class="lightbox-loader" id="rvLightboxLoader">
    <div class="lightbox-loader-card">
      <span class="lightbox-loader-spinner"></span>
      <span class="lightbox-loader-msg">No se pudo cargar la imagen</span>
    </div>
  </div>
          <button class="rv-lightbox-nav rv-lightbox-prev" id="rvLightboxPrev">‹</button>
          <img id="rvLightboxImg" alt="">
          <button class="rv-lightbox-nav rv-lightbox-next" id="rvLightboxNext">›</button>
        </div>
      </div>
    `;
  document.body.appendChild(modal);

  document
    .getElementById("rvLightboxClose")
    .addEventListener("click", closeReviewsLightbox);
  document.getElementById("rvLightboxBack").addEventListener("click", () => {
    closeReviewsLightbox();
    if (_rvBackContext) _rvBackContext();
  });
  document
    .getElementById("rvLightboxPrev")
    .addEventListener("click", () => rvGoTo(_rvIndex - 1));
  document
    .getElementById("rvLightboxNext")
    .addEventListener("click", () => rvGoTo(_rvIndex + 1));

  document.addEventListener("keydown", (e) => {
    if (!modal.classList.contains("open")) return;
    if (e.key === "Escape") closeReviewsLightbox();
    if (e.key === "ArrowRight") rvGoTo(_rvIndex + 1);
    if (e.key === "ArrowLeft") rvGoTo(_rvIndex - 1);
  });

  let touchStartX = 0;
  const stage = modal.querySelector(".rv-lightbox-stage");
  stage.addEventListener(
    "touchstart",
    (e) => {
      touchStartX = e.touches[0].clientX;
    },
    { passive: true },
  );
  stage.addEventListener(
    "touchend",
    (e) => {
      const diff = e.changedTouches[0].clientX - touchStartX;
      if (Math.abs(diff) > 50)
        diff > 0 ? rvGoTo(_rvIndex - 1) : rvGoTo(_rvIndex + 1);
    },
    { passive: true },
  );
}

function openReviewsLightbox(photos, index, backContext = null) {
  bindReviewsLightboxEvents();
  _rvPhotos = photos;
  _rvIndex = index;
  _rvBackContext = backContext;

  const modal = document.getElementById("reviewsLightboxModal");
  modal
    .querySelectorAll(".rv-lightbox-nav")
    .forEach((b) => (b.style.display = photos.length > 1 ? "flex" : "none"));

  rvRender();
  modal.classList.add("open");
  document.body.style.overflow = "hidden";
}

function closeReviewsLightbox() {
  document.getElementById("reviewsLightboxModal")?.classList.remove("open");
  document.body.style.overflow = "";
}

function rvGoTo(n) {
  if (!_rvPhotos.length) return;
  _rvIndex = ((n % _rvPhotos.length) + _rvPhotos.length) % _rvPhotos.length;
  rvRender();
}

function rvRender() {
  const photo = _rvPhotos[_rvIndex];
  if (!photo) return;
  const rvImg = document.getElementById("rvLightboxImg");
  const rvLoader = document.getElementById("rvLightboxLoader");
  const rvToken = ++_rvLoadToken;

  rvImg.classList.remove("show");
  rvLoader?.classList.remove("error");
  rvLoader?.classList.add("show");

  rvImg.onload = () => {
    if (rvToken !== _rvLoadToken) return;
    rvLoader?.classList.remove("show");
    rvImg.classList.add("show");
  };
  rvImg.onerror = () => {
    if (rvToken !== _rvLoadToken) return;
    rvLoader?.classList.add("error");
  };
  rvImg.src = photo.url;
  document.getElementById("rvLightboxCounter").textContent =
    `${_rvIndex + 1} de ${_rvPhotos.length}`;

  document.getElementById("rvLightboxAvatar").textContent = (
    photo.nombre || "?"
  )
    .trim()
    .charAt(0)
    .toUpperCase();
  document.getElementById("rvLightboxName").textContent =
    photo.nombre || "Usuario Geinz";
  document.getElementById("rvLightboxStars").innerHTML = starsHTML(
    photo.calificacion || 0,
  );

  const descEl = document.getElementById("rvLightboxDesc");
  const moreBtn = document.getElementById("rvLightboxReadMore");
  const esLarga = (photo.descripcion || "").length > 240;

  descEl.textContent = photo.descripcion || "";
  descEl.classList.toggle("clamped", esLarga);
  moreBtn.style.display = esLarga ? "inline-block" : "none";
  moreBtn.textContent = "Leer más";
  moreBtn.onclick = () => {
    const expandido = !descEl.classList.contains("clamped");
    descEl.classList.toggle("clamped", expandido);
    moreBtn.textContent = expandido ? "Leer más" : "Leer menos";
  };

  const fecha = photo.timestamp?.toDate
    ? photo.timestamp
      .toDate()
      .toLocaleDateString("es-PE", { year: "numeric", month: "long" })
    : "";
  document.getElementById("rvLightboxDate").textContent = fecha;
}
function renderReviewsBreakdown(reviews) {
  let container = document.getElementById("reviewsBreakdown");
  if (!container) {
    container = document.createElement("div");
    container.id = "reviewsBreakdown";
    container.className = "reviews-breakdown";
    const summaryRight = document.querySelector(".reviews-summary-right");
    if (summaryRight) summaryRight.after(container);
  }

  const buckets = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  reviews.forEach((r) => {
    const n = Math.round(Number(r.calificacion) || 0);
    if (buckets[n] !== undefined) buckets[n]++;
  });

  const labels = {
    5: "Excelente",
    4: "Bueno",
    3: "Promedio",
    2: "Malo",
    1: "Terrible",
  };

  const total = reviews.length || 1;

  container.innerHTML = [5, 4, 3, 2, 1]
    .map((n) => {
      const count = buckets[n];
      const pct = Math.round((count / total) * 100);
      return `
          <div class="reviews-breakdown-row">
            <span class="reviews-breakdown-label">${labels[n]}</span>
            <div class="reviews-breakdown-bar">
              <div class="reviews-breakdown-fill" style="width:${pct}%"></div>
            </div>
            <span class="reviews-breakdown-count">${count}</span>
          </div>`;
    })
    .join("");
}
function injectReviewsStyles() {
  if (document.getElementById("reviewsStyle")) return;
  const style = document.createElement("style");
  style.id = "reviewsStyle";
  style.textContent = REVIEWS_CSS;
  document.head.appendChild(style);
}

function comprimirImagenReview(dataURL, maxPx = 1024, calidad = 0.82) {
  return new Promise((resolve, reject) => {
    const imgEl = new Image();
    imgEl.onload = () => {
      let { width, height } = imgEl;
      if (width > maxPx || height > maxPx) {
        if (width >= height) {
          height = Math.round((height * maxPx) / width);
          width = maxPx;
        } else {
          width = Math.round((width * maxPx) / height);
          height = maxPx;
        }
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      canvas.getContext("2d").drawImage(imgEl, 0, 0, width, height);
      resolve(canvas.toDataURL("image/jpeg", calidad));
    };
    imgEl.onerror = () => reject(new Error("No se pudo leer imagen"));
    imgEl.src = dataURL;
  });
}

function dataURLtoBlobReview(dataURL) {
  const [header, base64] = dataURL.split(",");
  const mime = header.match(/:(.*?);/)[1];
  const binary = atob(base64);
  const arr = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) arr[i] = binary.charCodeAt(i);
  return new Blob([arr], { type: mime });
}
let _userProfileCache = {};

async function getUserProfile(uid) {
  if (_userProfileCache[uid]) return _userProfileCache[uid];
  try {
    const snap = await getDoc(data_user_logeado(uid));
    const d = snap.exists() ? snap.data() : {};
    const perfil = {
      nombre: d.nombre || d.nombre_user || auth.currentUser?.displayName || "",
      apellido: d.apellido || "",
      foto: d.foto || auth.currentUser?.photoURL || "",
    };
    _userProfileCache[uid] = perfil;
    return perfil;
  } catch (e) {
    console.warn("No se pudo cargar el perfil del usuario:", e.message);
    return { nombre: "", apellido: "", foto: "" };
  }
}
// ⚠️ Ajusta los nombres de campo si tu doc de usuario usa otro nombre
async function getUserDisplayName(uid) {
  if (_reviewUserNameCache[uid]) return _reviewUserNameCache[uid];
  try {
    const snap = await getDoc(data_user_logeado(uid));
    const d = snap.exists() ? snap.data() : {};
    const nombre =
      d.nombre_completo ||
      d.nombre ||
      d.displayName ||
      auth.currentUser?.displayName ||
      "Usuario Geinz";
    _reviewUserNameCache[uid] = nombre;
    return nombre;
  } catch {
    return "Usuario Geinz";
  }
}

function tiltFromId(id = "") {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 1000;
  return (h % 9) - 4; // rango -4° a 4°
}
function starsHTML(rating, max = 5) {
  let html = "";
  for (let i = 1; i <= max; i++) {
    html += `<span class="${i <= Math.round(rating) ? "star-fill" : ""}">★</span>`;
  }
  return html;
}
// ── Resumen (promedio, total, galería, "mi reseña") ──
// Se trae UNA sola vez (no realtime) para no pagar lecturas continuas.
async function cargarResumenReviews({ localidad, id }) {
  try {
    const ref = tiendaSubCol(localidad, "tiendas", id, "review");
    const snap = await getDocs(
      query(ref, orderBy("timestamp", "desc"), limit(300)),
    );
    const reviews = [];
    snap.forEach((d) => reviews.push({ id: d.id, ...d.data() }));

    const uid = auth.currentUser?.uid;
    _misReview = uid ? reviews.find((r) => r.id === uid) || null : null;

    _reviewsCache = reviews;
    renderReviewsSummary(reviews);
    if (!_galleryLoadedOnce) {
      renderReviewsGallery(reviews);
      _galleryLoadedOnce = true;
    }
  } catch (e) {
    console.warn("No se pudo cargar el resumen de reseñas:", e.message);
  }
}

// ── Lista de reseñas filtrable por estrellas (usa tus índices de Firestore) ──
function construirReviewsQuery({ localidad, id }, cursor) {
  const ref = tiendaSubCol(localidad, "tiendas", id, "review");
  const condiciones = [orderBy("timestamp", "desc")];
  if (_reviewsFiltroEstrellas !== "todas") {
    condiciones.unshift(
      where("calificacion", "==", Number(_reviewsFiltroEstrellas)),
    );
  }
  condiciones.push(limit(REVIEWS_LIST_BATCH));
  if (cursor) condiciones.push(startAfter(cursor));
  return query(ref, ...condiciones);
}

async function cargarReviewsPagina(params, reset = false) {
  if (_reviewsCargandoServer) return;
  _reviewsCargandoServer = true;

  const listEl = document.getElementById("reviewsList");
  const emptyEl = document.getElementById("reviewsEmpty");
  const loadingEl = document.getElementById("reviewsLoading");
  const filtersEl = document.getElementById("reviewsFilters");

  if (reset) {
    _reviewsLastDoc = null;
    _reviewsHayMasServer = true;
    _reviewsAllData = [];
    document.getElementById("reviewsListMoreWrap")?.remove();
    if (emptyEl) emptyEl.style.display = "none";
    if (filtersEl) filtersEl.classList.add("disabled");

    if (listEl) {
      listEl.classList.add("fading");
      // pequeña pausa para que se note el fade antes de vaciar
      await new Promise((r) => setTimeout(r, 180));
      listEl.innerHTML = "";
    }
    if (loadingEl) loadingEl.style.display = "flex";
  }

  try {
    const snap = await getDocs(construirReviewsQuery(params, _reviewsLastDoc));
    const nuevas = [];
    snap.forEach((d) => nuevas.push({ id: d.id, ...d.data() }));

    _reviewsAllData = _reviewsAllData.concat(nuevas);
    _reviewsLastDoc = snap.docs[snap.docs.length - 1] || _reviewsLastDoc;
    _reviewsHayMasServer = snap.docs.length === REVIEWS_LIST_BATCH;

    if (emptyEl) {
      emptyEl.style.display = _reviewsAllData.length ? "none" : "block";
      emptyEl.textContent =
        _reviewsFiltroEstrellas === "todas"
          ? "Sé el primero en dejar una reseña de este negocio ⭐"
          : `Este negocio no tiene reseñas de ${_reviewsFiltroEstrellas} estrellas`;
    }

    if (loadingEl) loadingEl.style.display = "none";
    if (listEl) listEl.classList.remove("fading");

    await pintarReviewsNuevas(nuevas);
    renderReviewsMoreButtonServer(params);
  } catch (e) {
    console.warn("No se pudieron cargar las reseñas:", e.message);
    if (loadingEl) loadingEl.style.display = "none";
    if (listEl) listEl.classList.remove("fading");
  } finally {
    _reviewsCargandoServer = false;
    if (filtersEl) filtersEl.classList.remove("disabled");
  }
}

function bindReviewsFilterEvents(params) {
  document
    .querySelectorAll("#reviewsFilters .reviews-filter-chip")
    .forEach((btn) => {
      btn.addEventListener("click", () => {
        if (btn.classList.contains("active")) return;
        document
          .querySelectorAll("#reviewsFilters .reviews-filter-chip")
          .forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        _reviewsFiltroEstrellas = btn.dataset.estrellas;
        cargarReviewsPagina(params, true);
      });
    });
}

let _galleryModalKeyBound = false;

const REVIEWS_GALLERY_BATCH = 24;
let _galleryAllImages = [];
let _galleryRenderedCount = 0;
let _galleryObserver = null;

function openReviewsGalleryModal(images) {
  injectReviewsStyles();
  let modal = document.getElementById("reviewsGalleryModal");

  if (!modal) {
    modal = document.createElement("div");
    modal.id = "reviewsGalleryModal";
    modal.className = "reviews-gallery-modal";
    modal.innerHTML = `
        <div class="reviews-gallery-modal-box">
          <div class="reviews-gallery-modal-header">
            <h3>Fotos de la comunidad <span id="reviewsGalleryModalCount"></span></h3>
            <button class="reviews-gallery-modal-close" id="reviewsGalleryModalClose">✕</button>
          </div>
          <div class="reviews-gallery-modal-grid" id="reviewsGalleryModalGrid"></div>
          <div id="reviewsGalleryModalSentinel" style="height:1px;"></div>
        </div>
      `;
    document.body.appendChild(modal);

    modal.addEventListener("click", (e) => {
      if (e.target.id === "reviewsGalleryModal") closeReviewsGalleryModal();
    });
    document
      .getElementById("reviewsGalleryModalClose")
      .addEventListener("click", closeReviewsGalleryModal);
  }

  if (!_galleryModalKeyBound) {
    _galleryModalKeyBound = true;
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && modal.classList.contains("open")) {
        closeReviewsGalleryModal();
      }
    });
  }

  document.getElementById("reviewsGalleryModalCount").textContent =
    `(${images.length})`;

  _galleryAllImages = images;
  _galleryRenderedCount = 0;
  document.getElementById("reviewsGalleryModalGrid").innerHTML = "";

  appendGalleryBatch();
  setupGalleryObserver();

  modal.classList.add("open");
  document.body.style.overflow = "hidden";
}

function appendGalleryBatch() {
  const gridModal = document.getElementById("reviewsGalleryModalGrid");
  if (!gridModal) return;
  const start = _galleryRenderedCount;
  const end = Math.min(start + REVIEWS_GALLERY_BATCH, _galleryAllImages.length);

  for (let idx = start; idx < end; idx++) {
    const photo = _galleryAllImages[idx];
    const card = document.createElement("div");
    card.className = "reviews-gallery-modal-item";
    const imgWrap = createImageWithPlaceholder({
      src: photo.url,
      alt: `Foto de ${photo.nombre || "usuario"}`,
      onError: () => {
        card.style.display = "none";
      },
    });
    card.appendChild(imgWrap);
    card.addEventListener("click", () =>
      openReviewsLightbox(_galleryAllImages, idx, () =>
        openReviewsGalleryModal(_galleryAllImages),
      ),
    );
    gridModal.appendChild(card);

    // Entrada escalonada, no todo de golpe
    const delay = (idx - start) * 25;
    requestAnimationFrame(() => {
      setTimeout(() => card.classList.add("in"), delay);
    });
  }

  _galleryRenderedCount = end;
}

function setupGalleryObserver() {
  const sentinel = document.getElementById("reviewsGalleryModalSentinel");
  if (!sentinel) return;
  if (_galleryObserver) _galleryObserver.disconnect();

  _galleryObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (
          entry.isIntersecting &&
          _galleryRenderedCount < _galleryAllImages.length
        ) {
          appendGalleryBatch();
        }
      });
    },
    {
      root: document.querySelector(".reviews-gallery-modal-box"),
      rootMargin: "200px",
    },
  );

  _galleryObserver.observe(sentinel);
}

function closeReviewsGalleryModal() {
  document.getElementById("reviewsGalleryModal")?.classList.remove("open");
  document.body.style.overflow = "";
  if (_galleryObserver) {
    _galleryObserver.disconnect();
    _galleryObserver = null;
  }
}

function renderReviewsGallery(reviews) {
  const wrap = document.getElementById("reviewsGalleryWrap");
  const grid = document.getElementById("reviewsGalleryGrid");
  if (!wrap || !grid) return;

  const photoMap = new Map();
  reviews.forEach((r) => {
    (r.lista_img_url || []).forEach((url) => {
      if (!url || photoMap.has(url)) return;
      photoMap.set(url, {
        url,
        nombre: r.nombre_usuario || "Usuario Geinz",
        id_user: r.id_user,
        timestamp: r.timestamp,
        calificacion: r.calificacion || 0,
        descripcion: r.descripcion || "",
      });
    });
  });
  const allPhotos = [...photoMap.values()];

  if (!allPhotos.length) {
    wrap.style.display = "none";
    return;
  }
  wrap.style.display = "block";

  const titleEl = wrap.querySelector(".reviews-gallery-title");
  if (titleEl) {
    titleEl.innerHTML = `Fotos de la comunidad <span class="reviews-gallery-count">(${allPhotos.length})</span>`;
    let seeAllBtn = wrap.querySelector(".reviews-gallery-seeall");
    if (!seeAllBtn) {
      seeAllBtn = document.createElement("button");
      seeAllBtn.className = "reviews-gallery-seeall";
      seeAllBtn.textContent = "Ver todas";
      titleEl.after(seeAllBtn);
    }
    seeAllBtn.onclick = () => openReviewsGalleryModal(allPhotos);
  }

  grid.className = "reviews-gallery-row";
  grid.innerHTML = "";

  const MAX_ROW = 10;
  const visible = allPhotos.slice(0, MAX_ROW);
  const hiddenCount = allPhotos.length - MAX_ROW;

  visible.forEach((photo, idx) => {
    const card = document.createElement("div");
    card.className = "reviews-gallery-item";
    card.title = photo.nombre;

    const imgWrap = createImageWithPlaceholder({
      src: photo.url,
      alt: `Foto de ${photo.nombre}`,
      onError: () => {
        card.style.display = "none";
      },
    });
    card.appendChild(imgWrap);

    const isLastWithMore = idx === visible.length - 1 && hiddenCount > 0;
    if (isLastWithMore) {
      const overlay = document.createElement("div");
      overlay.className = "reviews-gallery-more";
      overlay.innerHTML = `+${hiddenCount}<span>Ver todas</span>`;
      card.appendChild(overlay);
      card.addEventListener("click", () => openReviewsGalleryModal(allPhotos));
    } else {
      card.addEventListener("click", () =>
        openReviewsLightbox(allPhotos, idx, () =>
          openReviewsGalleryModal(allPhotos),
        ),
      );
    }

    grid.appendChild(card);
  });
}
const REVIEWS_LIST_BATCH = 3;
let _reviewsAllData = [];

function renderReviewsSummary(reviews) {
  const secReviews = document.getElementById("secReviews");
  secReviews.style.visibility = "visible";
  secReviews.classList.toggle("is-empty", !reviews.length);

  const avgEl = document.getElementById("reviewsAvgNum");
  const starsEl = document.getElementById("reviewsAvgStars");
  const countEl = document.getElementById("reviewsCountText");
  const btnLabel = document.getElementById("btnAbrirReviewLabel");
  const wordEl = document.getElementById("reviewsWordLabel");

  if (btnLabel)
    btnLabel.textContent = _misReview ? "Editar mi reseña" : "Dejar una reseña";

  if (!reviews.length) {
    if (avgEl) avgEl.textContent = "0.0";
    if (starsEl) starsEl.innerHTML = starsHTML(0);
    if (countEl) countEl.textContent = "0 reseñas";
    if (wordEl) wordEl.textContent = "";
    renderReviewsBreakdown(reviews);
    updateHeroRatingBadge(0, 0);
    return;
  }

  const avg =
    reviews.reduce((s, r) => s + (Number(r.calificacion) || 0), 0) /
    reviews.length;
  if (avgEl) avgEl.textContent = avg.toFixed(1);
  if (wordEl) {
    wordEl.textContent =
      avg >= 4.5
        ? "Excelente"
        : avg >= 3.5
          ? "Muy bueno"
          : avg >= 2.5
            ? "Bueno"
            : avg >= 1.5
              ? "Regular"
              : "Malo";
  }
  if (starsEl) starsEl.innerHTML = starsHTML(avg);
  if (countEl)
    countEl.textContent = `${reviews.length} reseña${reviews.length !== 1 ? "s" : ""}`;

  renderReviewsBreakdown(reviews);
  updateHeroRatingBadge(avg, reviews.length);
}

// ══════════════════════════════════════════
//  BADGE DE REPUTACIÓN (debajo de "Sobre el negocio")
// ══════════════════════════════════════════
function updateHeroRatingBadge(avg, count) {
  const wrap = document.getElementById("secReputacion");
  if (!wrap) return;
  const starsEl = document.getElementById("reputacionStars");
  const avgEl = document.getElementById("reputacionAvg");
  const countEl = document.getElementById("reputacionCount");

  if (!_F.reviews || !count) {
    wrap.style.display = "none";
    return;
  }
  wrap.style.display = "";
  if (starsEl) starsEl.innerHTML = starsHTML(avg);
  if (avgEl) avgEl.textContent = avg.toFixed(1);
  if (countEl) countEl.textContent = `${count} reseña${count !== 1 ? "s" : ""}`;
}

function bindReputacionBadgeClick() {
  document.getElementById("secReputacion")?.addEventListener("click", () => {
    document
      .getElementById("secReviews")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
}

async function pintarReviewsNuevas(nuevas) {
  const listEl = document.getElementById("reviewsList");
  if (!listEl) return;

  for (let i = 0; i < nuevas.length; i++) {
    const r = nuevas[i];
    const nombre = r.nombre_usuario || (await getUserDisplayName(r.id_user));
    const fecha = r.timestamp?.toDate
      ? r.timestamp.toDate().toLocaleDateString("es-PE")
      : "";
    const desc = (r.descripcion || "").replace(/</g, "&lt;");
    const esLarga = desc.length > 220;

    const respuesta = r.respuesta_tienda || null;
    const respuestaTexto = respuesta?.texto
      ? String(respuesta.texto).replace(/</g, "&lt;")
      : "";
    const respuestaFecha = respuesta?.fecha?.toDate
      ? respuesta.fecha.toDate().toLocaleDateString("es-PE", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
      : "";
    const respuestaHTML = respuestaTexto
      ? `
        <div class="review-item-reply">
          <div class="review-item-reply-header">
            <span>💬 Respuesta del negocio</span>
            ${respuestaFecha ? `<span class="review-item-reply-date">${respuestaFecha}</span>` : ""}
          </div>
          <p class="review-item-reply-text">${respuestaTexto}</p>
        </div>`
      : "";

    const esMia = auth.currentUser?.uid && r.id === auth.currentUser.uid;

    const item = document.createElement("div");
    item.className = "review-item";
    item.dataset.reviewId = r.id;
    item.tabIndex = 0;
    item.innerHTML = `
        <div class="review-item-top">
          <div class="review-item-who">
            <div class="review-avatar">${nombre.trim().charAt(0).toUpperCase()}</div>
            <div>
              <div class="review-item-name">${nombre}</div>
              <div class="review-item-date">${fecha}</div>
            </div>
          </div>
          <div class="review-item-badge">${(r.calificacion || 0).toFixed(1)} <span class="badge-star">★</span></div>
        </div>
        <p class="review-item-desc${esLarga ? " clamped" : ""}">${desc}</p>
        ${esLarga ? `<button class="review-item-more">Leer más</button>` : ""}
        ${respuestaHTML}
        ${esMia ? `<button class="review-item-delete" data-delete-review>Eliminar mi reseña</button>` : ""}
      `;

    if (esLarga) {
      const descEl = item.querySelector(".review-item-desc");
      const btn = item.querySelector(".review-item-more");
      btn.addEventListener("click", () => {
        const expandido = !descEl.classList.contains("clamped");
        descEl.classList.toggle("clamped", expandido);
        btn.textContent = expandido ? "Leer más" : "Leer menos";
      });
    }

    if (esMia) {
      item
        .querySelector("[data-delete-review]")
        ?.addEventListener("click", () => eliminarMiReview());
    }

    listEl.appendChild(item);

    const delay = i * 40;
    requestAnimationFrame(() =>
      setTimeout(() => item.classList.add("in"), delay),
    );
  }
}
function renderReviewsMoreButtonServer(params) {
  const listEl = document.getElementById("reviewsList");
  let wrap = document.getElementById("reviewsListMoreWrap");

  if (!_reviewsHayMasServer) {
    wrap?.remove();
    return;
  }

  if (!wrap) {
    wrap = document.createElement("div");
    wrap.id = "reviewsListMoreWrap";
    wrap.className = "reviews-list-more-wrap";
    listEl.after(wrap);
  }
  wrap.innerHTML = `<button class="reviews-list-more-btn" id="reviewsListMoreBtn">Ver más reseñas</button>`;
  document
    .getElementById("reviewsListMoreBtn")
    .addEventListener("click", () => cargarReviewsPagina(params, false));
}
function buildReviewImgSlots() {
  const grid = document.getElementById("reviewImgGrid");
  if (!grid) return;
  grid.innerHTML = "";
  for (let i = 0; i < 5; i++) {
    const slot = document.createElement("div");
    slot.className = "review-img-slot";
    slot.dataset.index = i;
    slot.innerHTML = `<span class="review-img-plus">+</span><img><button class="review-img-remove">✕</button>`;
    slot.addEventListener("click", (e) => {
      if (e.target.classList.contains("review-img-remove")) return;
      if (_reviewImagesData[i]) return;
      _reviewSelectedSlot = i;
      document.getElementById("reviewImgInput").click();
    });
    slot.querySelector(".review-img-remove").addEventListener("click", (e) => {
      e.stopPropagation();
      _reviewImagesData[i] = null;
      paintReviewSlot(i);
    });
    grid.appendChild(slot);
  }
}

function paintReviewSlot(i) {
  const slot = document.querySelector(`.review-img-slot[data-index="${i}"]`);
  if (!slot) return;
  const data = _reviewImagesData[i];
  const img = slot.querySelector("img");
  if (data) {
    slot.classList.add("filled");
    img.src = typeof data === "string" ? data : data.data;
  } else {
    slot.classList.remove("filled");
    img.src = "";
  }
}

function setReviewStars(n) {
  _reviewCalificacion = n;
  document.querySelectorAll("#reviewStarsPicker .review-star").forEach((s) => {
    s.classList.toggle("active", Number(s.dataset.val) <= n);
  });
}

function openReviewModal() {
  if (!_F.reviews) return;
  if (!auth.currentUser) {
    openLoginPromptModal();
    return;
  }
  injectReviewsStyles();
  const modal = document.getElementById("reviewModal");
  if (!modal) return;

  buildReviewImgSlots();
  _reviewImagesData = [null, null, null, null, null];

  const deleteBtn = document.getElementById("reviewDeleteBtn");

  if (_misReview) {
    document.getElementById("reviewModalTitle").textContent =
      "Editar tu reseña";
    document.getElementById("reviewDescInput").value =
      _misReview.descripcion || "";
    setReviewStars(_misReview.calificacion || 0);
    (_misReview.lista_img_url || []).slice(0, 5).forEach((url, i) => {
      _reviewImagesData[i] = url;
      paintReviewSlot(i);
    });
    if (deleteBtn) deleteBtn.style.display = "block";
  } else {
    document.getElementById("reviewModalTitle").textContent = "Deja tu reseña";
    document.getElementById("reviewDescInput").value = "";
    setReviewStars(0);
    for (let i = 0; i < 5; i++) paintReviewSlot(i);
    if (deleteBtn) deleteBtn.style.display = "none";
  }
  document.getElementById("reviewModalError").textContent = "";
  document.getElementById("reviewModalError").textContent = "";
  modal.classList.add("open");
  document.body.style.overflow = "hidden";
}

function closeReviewModal() {
  document.getElementById("reviewModal")?.classList.remove("open");
  document.body.style.overflow = "";
}

function bindReviewEvents() {
  document
    .getElementById("btnAbrirReview")
    ?.addEventListener("click", openReviewModal);
  document
    .getElementById("reviewModalClose")
    ?.addEventListener("click", closeReviewModal);
  document.getElementById("reviewModal")?.addEventListener("click", (e) => {
    if (e.target.id === "reviewModal") closeReviewModal();
  });

  document.querySelectorAll("#reviewStarsPicker .review-star").forEach((s) => {
    s.addEventListener("click", () => setReviewStars(Number(s.dataset.val)));
  });

  document
    .getElementById("reviewImgInput")
    ?.addEventListener("change", function () {
      const file = this.files[0];
      if (!file || _reviewSelectedSlot === null) return;
      const reader = new FileReader();
      reader.onload = (e) => {
        _reviewImagesData[_reviewSelectedSlot] = { data: e.target.result };
        paintReviewSlot(_reviewSelectedSlot);
        _reviewSelectedSlot = null;
        this.value = "";
      };
      reader.readAsDataURL(file);
    });

  document
    .getElementById("reviewSubmitBtn")
    ?.addEventListener("click", submitReview);

  document
    .getElementById("reviewDeleteBtn")
    ?.addEventListener("click", eliminarMiReview);
}
async function submitReview() {
  if (!_F.reviews) return;
  const errorEl = document.getElementById("reviewModalError");
  const btn = document.getElementById("reviewSubmitBtn");
  const desc = document.getElementById("reviewDescInput").value.trim();
  const uid = auth.currentUser?.uid;

  if (!uid) {
    openLoginPromptModal();
    return;
  }
  if (_reviewCalificacion < 1) {
    errorEl.textContent = "Selecciona una calificación en estrellas";
    return;
  }
  if (desc.length < 5) {
    errorEl.textContent = "Escribe una breve descripción de tu experiencia";
    return;
  }

  errorEl.textContent = "";
  btn.disabled = true;
  btn.textContent = "Publicando...";

  try {
    const nombre = await getUserDisplayName(uid);
    const urls = [];

    for (let i = 0; i < _reviewImagesData.length; i++) {
      const item = _reviewImagesData[i];
      if (!item) continue;
      if (typeof item === "string") {
        urls.push(item);
        continue;
      }
      const comprimida = await comprimirImagenReview(item.data);
      const blob = dataURLtoBlobReview(comprimida);
      const nombreImg = crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}_${i}`;
      const sRef = storageRef(
        storage,
        `tiendas/${_params.id}/review/${uid}/${nombreImg}`,
      );
      await uploadBytes(sRef, blob, { contentType: "image/jpeg" });
      const url = await getDownloadURL(sRef);
      urls.push(url);
    }

    const res = await cf("enviarReview", {
      localidad: _params.localidad,
      id: _params.id,
      calificacion: _reviewCalificacion,
      descripcion: desc,
      urls,
    });
    const nuevaReviewData = {
      calificacion: _reviewCalificacion,
      descripcion: desc,
      id_user: uid,
      nombre_usuario: res.nombre_usuario || nombre,
      lista_img_url: urls,
    };

    // Se refleja al instante solo para este usuario (sin realtime global)
    const reviewLocal = {
      id: uid,
      ...nuevaReviewData,
      timestamp: { toDate: () => new Date() },
    };
    _misReview = reviewLocal;
    _reviewsCache = [reviewLocal, ..._reviewsCache.filter((r) => r.id !== uid)];
    _reviewsAllData = _reviewsAllData.filter((r) => r.id !== uid);
    if (
      _reviewsFiltroEstrellas === "todas" ||
      Number(_reviewsFiltroEstrellas) === _reviewCalificacion
    ) {
      _reviewsAllData = [reviewLocal, ..._reviewsAllData];
    }
    renderReviewsSummary(_reviewsCache);
    document.getElementById("reviewsList").innerHTML = "";
    document.getElementById("reviewsListMoreWrap")?.remove();
    await pintarReviewsNuevas(_reviewsAllData);

    closeReviewModal();
    showToast("¡Gracias por tu reseña! ⭐");
  } catch (e) {
    console.error("Error publicando reseña:", e);
    errorEl.textContent = "No se pudo publicar tu reseña, intenta de nuevo";
  } finally {
    btn.disabled = false;
    btn.textContent = "Publicar reseña";
  }
}

async function eliminarMiReview() {
  const uid = auth.currentUser?.uid;
  if (!uid || !_misReview) return;

  if (
    !confirm(
      "¿Seguro que quieres eliminar tu reseña? Esta acción no se puede deshacer.",
    )
  )
    return;

  const btn = document.getElementById("reviewDeleteBtn");
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Eliminando...";
  }

  try {
    await cf("eliminarReview", {
      localidad: _params.localidad,
      id: _params.id,
    });

    // Se actualiza al instante solo para este usuario (sin realtime global)
    _misReview = null;
    _reviewsCache = _reviewsCache.filter((r) => r.id !== uid);
    _reviewsAllData = _reviewsAllData.filter((r) => r.id !== uid);

    renderReviewsSummary(_reviewsCache);
    document.getElementById("reviewsList").innerHTML = "";
    document.getElementById("reviewsListMoreWrap")?.remove();
    await pintarReviewsNuevas(_reviewsAllData);

    closeReviewModal();
    showToast("Tu reseña fue eliminada");
  } catch (e) {
    console.error("Error eliminando reseña:", e);
    showToast("No se pudo eliminar tu reseña, intenta de nuevo");
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = "Eliminar mi reseña";
    }
  }
}
function irAReviews() {
  const sec = document.getElementById("secReviews");
  if (!sec) return;
  sec.style.scrollMarginTop = "90px"; // deja espacio para el header
  const ir = () => sec.scrollIntoView({ behavior: "smooth", block: "start" });
  ir();
  setTimeout(ir, 900); // reajusta cuando terminan de cargar las imágenes
}
// ══════════════════════════════════════════
//  INIT
// ══════════════════════════════════════════
// ══════════════════════════════════════════
//  INIT (rápido: loader se quita apenas hay contenido)
// ══════════════════════════════════════════

// ═══ Bienvenida / reseña rápida ═══
async function cargarOpcionesCaptura() {
  try {
    const s = await getDoc(
      tiendaSubDoc(
        _params.localidad,
        "tiendas",
        _params.id,
        "captura_datos",
        "opciones",
      ),
    );
    return s.exists() ? s.data() : null;
  } catch {
    return null;
  }
}
async function cargarProductosCanje() {
  try {
    const snap = await getDocs(
      tiendaDescuentosCol(_params.localidad, _params.id),
    );
    return (
      snap.docs
        .map((d) => {
          const x = d.data();
          return {
            nombre: x.nombre || "",
            imagen: x.imagenUrl || "",
            puntos: Number(x.costoPuntos) || 0,
          };
        })
        .filter((p) => p.nombre)
        // primero los que tienen foto, y entre ellos los más baratos (se sienten alcanzables)
        .sort(
          (a, b) =>
            (b.imagen ? 1 : 0) - (a.imagen ? 1 : 0) || a.puntos - b.puntos,
        )
        .slice(0, 6)
    );
  } catch {
    return [];
  }
}

async function enviarReviewRapida({
  calificacion,
  descripcion,
  foto,
  anonimo,
  nombre,
  telefono,
}) {
  const uid = auth.currentUser?.uid;
  const rid = crypto.randomUUID ? crypto.randomUUID() : String(Date.now());
  const logeado = !!uid && !anonimo;
  const urls = [];
  if (foto) {
    const blob = dataURLtoBlobReview(
      await comprimirImagenReview(foto, 900, 0.8),
    );
    const ruta = logeado
      ? `tiendas/${_params.id}/review/${uid}/${rid}`
      : `tiendas/${_params.id}/review_pendientes/${rid}`;
    const sRef = storageRef(storage, ruta);
    await uploadBytes(sRef, blob, { contentType: "image/jpeg" });
    urls.push(await getDownloadURL(sRef));
  }

  const base = { localidad: _params.localidad, id: _params.id };

  if (logeado) {
    const r = await cf("enviarReview", {
      ...base,
      calificacion,
      descripcion,
      telefono,
      urls,
    });
    const darBonus = r.esNueva === true;
    if (darBonus) {
      const antes = _currentPuntos;
      [3000, 7000, 12000, 20000].forEach((ms) =>
        setTimeout(() => {
          if (_currentPuntos > antes) return; // ya llegaron
          loadPuntosCliente(
            { localidad: _params.localidad, id: _params.id },
            uid,
          );
        }, ms),
      );
    }
    cargarResumenReviews(_params);
    cargarReviewsPagina(_params, true);
    return { bonus: darBonus };
  }

  await cf("enviarReviewAnonima", {
    ...base,
    rid,
    calificacion,
    descripcion,
    nombre: nombre || "Anónimo",
    telefono,
    urls,
  });
  return { bonus: false };
}

function diaEspecialProximo() {
  const cfg = _bizRef?.dias_especiales ?? null;
  if (cfg?.activo !== true) return null;
  const hoy = Math.max(0, DE_KEYS.indexOf(diaHoyLima()));
  for (let i = 0; i < 7; i++) {
    const key = DE_KEYS[(hoy + i) % 7];
    const x = cfg.dias?.[key];
    if (x?.activo === true && String(x.titulo || "").trim())
      return {
        etiqueta: i === 0 ? "Hoy" : i === 1 ? "Mañana" : `El ${DE_LABELS[key]}`,
        titulo: x.titulo,
      };
  }
  return null;
}
(async () => {
  try {
    const params = await getParams();
    _params = params;
    aplicarManifest(params);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js")
        .catch((e) => console.warn("SW:", e));
    }
    if (params.mesaToken) {
      await resolveMesaYRedirigir(params, params.mesaToken);
      return;
    }

    const ck = `geinz_biz_${params.id}`;
    const cached = _cGet(ck, 24 * 3600e3);
    let biz, servicios;
    if (cached) {
      ({ biz, servicios } = cached);
      Promise.all([loadBusiness(params), loadServicios(params)])
        .then(([b, s]) => _cSet(ck, { biz: b, servicios: s }))
        .catch(() => { });
    } else {
      [biz, servicios] = await Promise.all([
        loadBusiness(params),
        loadServicios(params),
      ]);
      _cSet(ck, { biz, servicios });
    }
    _F = calcFlags(servicios);

    listenBusinessRealtime(params);
    listenMesasRealtime(params, biz.categoria_tienda, _F.presencial);
    bindFollowButton(params, biz);
    listenActivePromosRealtime(params);
    listenCatalogoPerfil(params);
    const bannerPromise = params.wantsRegistro
      ? Promise.resolve()
      : showPromoBanner(biz);

    // Logo: se descarga una vez (máx. 2.5 s de espera, el skeleton sigue visible)
    await Promise.race([
      precargarLogo(biz.img_tienda?.logo_tienda),
      new Promise((r) => setTimeout(r, 2500)),
    ]);

    await render(biz, true);
    renderInstallBanner();
    listenServiciosRealtime(params, ck);

    // ya no se bloquea el resto del init esperando al banner
    bannerPromise.then(tryHideLoader);

    if (params.wantsRegistro) {
      setTimeout(hideBizLoader, 300); // el progreso ya cubre la pantalla
    } else {
      tryHideLoader();
      setTimeout(hideBizLoader, 3500); // seguro anti-bloqueo
    }

    injectReviewsStyles();
    bindReputacionBadgeClick();
    bindReviewsFilterEvents(params);

    (async () => {
      await esperarFollowReady(6000);
      if (!auth.currentUser) return;
      const ok = await completarRegistroPendiente({
        auth,
        registradoDoc,
        getUserData: async (uid) => {
          const s = await getDoc(data_user_logeado(uid));
          return s.exists() ? s.data() : {};
        },
        negocio: {
          id: params.id,
          localidad: params.localidad,
          nombre: _bizNombre,
          alias: params.alias || _bizAliasKey,
        },
      });
      if (ok) showToast("¡Tus preferencias quedaron guardadas! ✅");
    })();

    // ═══ Diálogo de bienvenida al entrar por "-registro" (solo una vez) ═══
    if (params.wantsRegistro) {
      mostrarProgresoRegistro();
      _bizNombre = biz.nombre_tienda || biz.nombre || "";
      _bizAliasKey = biz.alias_key || null;
      _bizRef = biz;
      if (biz.color_marca?.activo === true && biz.color_marca.r != null)
        aplicarMarca(biz.color_marca);

      const abrirBienvenida = (opciones) =>
        mostrarBienvenidaRegistro({
          auth,
          registradoDoc,
          showToast,
          getUserData: async (uid) => {
            const s = await getDoc(data_user_logeado(uid));
            return s.exists() ? s.data() : {};
          },
          puntos: 10,
          opciones,
          getCanje: cargarProductosCanje,
          onEnviarReview: enviarReviewRapida,
          onNecesitaLogin: () => irALoginDirecto(urlVolverRegistro()),
          negocio: {
            id: params.id,
            localidad: params.localidad,
            nombre: _bizNombre,
            alias: params.alias || _bizAliasKey,
            logoSrc: biz.img_tienda?.logo_tienda || null,
            diaEspecial: diaEspecialProximo(),
          },
        });

      // Espera a que Firebase diga si hay sesión (máx. 3 s) y recién ahí abre el diálogo
      Promise.all([
        Promise.race([_authReady, new Promise((r) => setTimeout(r, 3000))]),
        cargarOpcionesCaptura(),
      ])
        .then(([, opciones]) => abrirBienvenida(opciones))
        .catch((e) => console.warn("bienvenida:", e.message))
        .finally(() => setTimeout(ocultarProgresoRegistro, 450));
    }
    setTimeout(() => {
      if (!_F.reviews) { _reviewsReady = true; tryHideLoader(); return; }
      _reviewsCargadas = true;
      Promise.all([
        cargarResumenReviews(params),
        cargarReviewsPagina(params, true),
      ])
        .catch((e) => console.warn("reseñas:", e.message))
        .finally(() => {
          _reviewsReady = true;
          tryHideLoader();
          if (params.wantsReviews) irAReviews();

          // Volvió del login con ?resena=1 → abre el formulario de reseña
          if (
            new URLSearchParams(window.location.search).get("resena") === "1"
          ) {
            (async () => {
              await _authReady;
              history.replaceState(null, "", window.location.pathname);
              if (auth.currentUser) setTimeout(openReviewModal, 1100);
            })();
          }
        });
    }, 250);

    if (_F.carta) {
      listenCartaRealtime(
        params,
        biz.categoria_tienda,
        biz.alias_key,
        biz.nombre_tienda || biz.nombre,
        (secciones) => {
          _cartaReady = true;
          tryHideLoader();
          if (!params.wantsCarta) return;
          const esComida = (biz.categoria_tienda || "")
            .toLowerCase()
            .includes("comida");
          if (esComida && secciones.length > 0) {
            const irACarta = () =>
              document
                .getElementById("secCarta")
                ?.scrollIntoView({ behavior: "smooth", block: "start" });
            setTimeout(irACarta, 350);
            setTimeout(irACarta, 1500);
          } else {
            const nombreNegocio =
              biz.nombre_tienda || biz.nombre || "Este negocio";
            showSnackbar(`${nombreNegocio} no tiene carta digital disponible`);
          }
        },
      );
    } else {
      _navState.carta = false;
      _cartaReady = true;
      updateQuickNav();
      document.getElementById("secCarta")?.style.setProperty("display", "none");
      if (params.wantsCarta) {
        showSnackbar("Este negocio no tiene carta digital disponible");
      }
    }
  } catch (err) {
    console.error(err);
    showNotFoundScreen(err.message);
  }
})();
injectLightboxStyles();
(function injectProgressiveStyles() {
  if (document.getElementById("progStyle")) return;
  const st = document.createElement("style");
  st.id = "progStyle";
  st.textContent = `
    @keyframes progIn{from{opacity:0;transform:translateY(12px);}to{opacity:1;transform:none;}}
    #secPromosActivas, #secCatalogo, #secCarta, #secMesas, #secPromos,
    #secReviews, #reviewsGalleryWrap, #pedidoActualWidget .pw-pill,
    #secRedes, #secDiasEspeciales, #secBannerCumple, #secBlackFriday{
      animation:progIn .5s cubic-bezier(.22,.85,.32,1) both;
    }
    #reviewsList .review-item{will-change:opacity,transform;}
    @media (prefers-reduced-motion:reduce){
      #secPromosActivas,#secCatalogo,#secCarta,#secMesas,#secPromos,#secReviews,
      #reviewsGalleryWrap,#secRedes,#secDiasEspeciales,#secBannerCumple,#secBlackFriday{animation:none;}
    }
  `;
  document.head.appendChild(st);
})();
injectMesasStyles();
bindMesaReservaEvents();
bindLoginPromptEvents();
bindBannerModalEvents();
bindUnfollowConfirmEvents();
bindReviewEvents();
document
  .getElementById("linkContactoFooter")
  ?.addEventListener("click", (e) => {
    e.preventDefault();
    if (_contactosCache.length) abrirContactoModal();
  });
// Footer: los enlaces internos hacen scroll suave sin salir de la página
document.getElementById("geinzFooter")?.addEventListener("click", (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  e.preventDefault(); // evita que cambie la URL o abra otra pestaña

  const id = a.getAttribute("href").slice(1);
  if (!id) return; // "Contacto" usa href="#" y lo maneja su propio listener

  const el = document.getElementById(id);
  if (!el || el.offsetParent === null) {
    showToast("Esta sección no está disponible");
    return;
  }
  el.style.scrollMarginTop = "90px"; // deja aire arriba
  el.scrollIntoView({ behavior: "smooth", block: "start" });
});
// REVEAL ANIMATION
const reveal = document.querySelectorAll(".reveal");
const observer = new IntersectionObserver(
  (entries) =>
    entries.forEach((e) => {
      if (e.isIntersecting) e.target.classList.add("active");
    }),
  { threshold: 0.12 },
);
reveal.forEach((el) => observer.observe(el));

// ══════════════════════════════════════════
//  CARRUSEL HORIZONTAL POR HOVER (solo PC)
// ══════════════════════════════════════════
function setupHoverCarousel(wrapId, trackId) {
  const wrap = document.getElementById(wrapId);
  const track = document.getElementById(trackId);
  if (!wrap || !track) return;

  let rafId = null;
  let direction = 0;
  const MAX_SPEED = 9;

  const isDesktop = () => window.matchMedia("(min-width: 1024px)").matches;

  function step() {
    if (direction !== 0) track.scrollLeft += direction;
    rafId = requestAnimationFrame(step);
  }

  wrap.addEventListener("mouseenter", () => {
    if (!isDesktop()) return;
    wrap.classList.add("scrolling");
    if (!rafId) rafId = requestAnimationFrame(step);
  });

  wrap.addEventListener("mousemove", (e) => {
    if (!isDesktop()) return;
    const rect = wrap.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const edgeZone = Math.min(160, rect.width * 0.28);

    if (x < edgeZone) {
      direction = -MAX_SPEED * (1 - x / edgeZone);
    } else if (x > rect.width - edgeZone) {
      direction = MAX_SPEED * (1 - (rect.width - x) / edgeZone);
    } else {
      direction = 0;
    }
  });

  wrap.addEventListener("mouseleave", () => {
    direction = 0;
    wrap.classList.remove("scrolling");
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  });
}

function urlCarritoPromo(promoId, biz) {
  const aliasKey = _params.alias || biz?.alias_key;
  const base = _esDominioPersonalizado
    ? "/carrito"
    : aliasKey
      ? `/perfil/${encodeURIComponent(aliasKey)}/carrito`
      : `../carrito/carrito.html?localidad=${encodeURIComponent(_params.localidad)}&id=${encodeURIComponent(_params.id)}`;
  return `${base}${base.includes("?") ? "&" : "?"}promo=${encodeURIComponent(promoId)}`;
}

function injectPromoBuyStyles() {
  if (document.getElementById("promoBuyStyle")) return;
  const st = document.createElement("style");
  st.id = "promoBuyStyle";
  st.textContent = `
      .promo-card-img-wrap{ position:relative; }
      .promo-card-img-wrap::before{
        content:"";
        position:absolute; inset:0; z-index:1;
        background:rgba(0,0,0,.22);
        pointer-events:none;
      }
      .promo-card-top-actions{
        position:absolute; top:14px; right:14px; z-index:3;
        display:flex; gap:8px;
      }
      .promo-icon-btn{
        width:38px;height:38px;border-radius:50%;flex-shrink:0;
        display:flex;align-items:center;justify-content:center;
        border:none;cursor:pointer;color:#fff;text-decoration:none;
        backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);
        box-shadow:0 6px 16px -4px rgba(0,0,0,.5);
        transition:transform .2s cubic-bezier(.34,1.4,.4,1), filter .2s ease;
      }
      .promo-icon-btn:hover{ transform:translateY(-2px) scale(1.06); filter:brightness(1.1); }
      .promo-icon-btn:active{ transform:scale(.94); }
      .promo-icon-buy{ background:linear-gradient(135deg,#34d399,#10b981); }
      .promo-icon-share{ background:rgba(var(--dr),var(--dg),var(--db),.92); }
      .promo-card-bottom-overlay{
        position:absolute; left:0; right:0; bottom:0; z-index:2;
        padding:36px 16px 16px;
        display:flex; flex-direction:column; gap:8px; align-items:flex-start;
        background:linear-gradient(to top, rgba(0,0,0,.92) 0%, rgba(0,0,0,.65) 45%, rgba(0,0,0,0) 100%);
      }
      .promo-card-price{
        align-self:flex-start;
        font-size:12.5px;font-weight:800;color:#fff;letter-spacing:-.01em;
        padding:5px 13px;border-radius:999px;
        background:rgba(var(--dr),var(--dg),var(--db),.92);
        box-shadow:0 4px 14px -4px rgba(var(--dr),var(--dg),var(--db),.5);
      }
      .promo-card-desc{
        margin:0;font-size:14.5px;font-weight:700;color:#fff;line-height:1.35;
        text-shadow:0 1px 4px rgba(0,0,0,.5);
        display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;
      }

      /* ══ Ofertas del momento: título/desc 1 línea, precio sobre la img, botones circulares ══ */
      .promo-active-img-wrap{ position:relative; }
      .promo-active-price-badge{
        position:absolute;
        bottom:12px; left:12px;
        z-index:2;
        font-size:13px;font-weight:800;color:#fff;
        padding:6px 14px;border-radius:999px;
        background:rgba(var(--dr),var(--dg),var(--db),.92);
        box-shadow:0 4px 14px -4px rgba(var(--dr),var(--dg),var(--db),.5);
      }
      .promo-active-title{
        font-size:15px;font-weight:800;color:#fff;
        white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
        margin:0 0 4px;
      }
      .promo-active-desc{
        font-size:12.5px;color:var(--muted,#9c9ca3);
        white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
        margin:0 0 12px;
      }
      .promo-active-actions{
        display:flex;
        align-items:center;
        gap:10px;
      }
      .promo-btn-buy-icon{
        display:inline-flex;align-items:center;gap:6px;
        padding:10px 16px;border-radius:999px;
        font-weight:800;font-size:13px;color:#fff;text-decoration:none;cursor:pointer;
        background:linear-gradient(135deg,#34d399,#10b981);
        box-shadow:0 6px 16px -4px rgba(16,185,129,.5);
        transition:transform .18s ease, filter .18s ease;
        flex-shrink:0;
      }
      .promo-btn-buy-icon:hover{ transform:translateY(-2px); filter:brightness(1.05); }
      .promo-icon-circle{
        width:38px;height:38px;border-radius:50%;flex-shrink:0;
        display:flex;align-items:center;justify-content:center;
        border:none;cursor:pointer;color:#fff;text-decoration:none;
        transition:transform .18s ease, filter .18s ease;
      }
      .promo-icon-circle:hover{ transform:translateY(-2px) scale(1.05); filter:brightness(1.08); }
      .promo-icon-wa{ background:#25D366; }
      .promo-icon-share-circle{ background:rgba(255,255,255,.08); border:1px solid rgba(255,255,255,.14); }
          /* ══ Ofertas del momento: todo dentro de la imagen ══ */
      .promos-activas-scroll-row .promo-active-card{
        position:relative;
        padding:0 !important;
        overflow:hidden;
        border-radius:28px;
        border:1px solid rgba(255,255,255,.08);
        background:#0b0b0d;
        box-shadow:0 14px 34px -14px rgba(0,0,0,.7);
        transition:transform .25s ease, border-color .25s ease;
      }
      .promos-activas-scroll-row .promo-active-card:hover{
        transform:translateY(-4px);
        border-color:rgba(var(--dr),var(--dg),var(--db),.5);
      }
      .promo-active-card .promo-active-img-wrap{
        position:relative;
        width:100%;
        aspect-ratio:4/5;
        overflow:hidden;
      }
      .promo-active-card .promo-active-img-wrap .img-ph-wrap{
        position:absolute; inset:0; width:100%; height:100%;
      }
      .promo-active-card .promo-active-img-wrap img{
        width:100%; height:100%; object-fit:cover; display:block;
      }
      /* oscurece un poco toda la foto para que se lean los textos */
      .promo-active-card .promo-active-img-wrap::before{
        content:""; position:absolute; inset:0; z-index:1;
        background:rgba(0,0,0,.18); pointer-events:none;
      }
      .promo-active-card .promo-expiry-badge{
        position:absolute; top:12px; left:12px; z-index:3;
      }
      /* botones arriba a la derecha, en columna para que no choquen con "Vence en..." */
      .promo-active-top-actions{
        position:absolute; top:12px; right:12px; z-index:3;
        display:flex; flex-direction:column; gap:8px;
      }
      .promo-icon-btn{
        width:36px;height:36px;border-radius:50%;flex-shrink:0;
        display:flex;align-items:center;justify-content:center;
        border:none;cursor:pointer;color:#fff;text-decoration:none;
        backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);
        box-shadow:0 6px 16px -4px rgba(0,0,0,.5);
        transition:transform .2s cubic-bezier(.34,1.4,.4,1), filter .2s ease;
      }
      .promo-icon-wa{ background:#25D366; }
      .promo-icon-share-circle{ background:rgba(var(--dr),var(--dg),var(--db),.92); }

      /* precio + título abajo, sobre la imagen */
      .promo-active-bottom-overlay{
        position:absolute; left:0; right:0; bottom:0; z-index:2;
        padding:48px 16px 16px;
        display:flex; flex-direction:column; align-items:flex-start; gap:8px;
        background:linear-gradient(to top, rgba(0,0,0,.92) 0%, rgba(0,0,0,.6) 50%, rgba(0,0,0,0) 100%);
      }
      .promo-active-card .promo-active-price-badge{
        position:static;
        font-size:12.5px;font-weight:800;color:#fff;
        padding:5px 13px;border-radius:999px;
        background:rgba(var(--dr),var(--dg),var(--db),.92);
        box-shadow:0 4px 14px -4px rgba(var(--dr),var(--dg),var(--db),.5);
      }
      .promo-active-card .promo-active-title{
        margin:0; font-size:14.5px; font-weight:700; color:#fff; line-height:1.3;
        text-shadow:0 1px 4px rgba(0,0,0,.5);
        white-space:normal;
        display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden;
      }
      .promos-activas-header-row{
    display:flex;
    align-items:center;
    justify-content:space-between;
    gap:12px;
    flex-wrap:wrap;
  }
  .promos-activas-ver-todas{
    flex-shrink:0;
    display:inline-flex;
    align-items:center;
    gap:4px;
    font-size:13px;
    font-weight:700;
    color:rgb(var(--dr),var(--dg),var(--db));
    text-decoration:none;
    padding:6px 4px;
    transition:transform .15s ease, opacity .15s ease;
  }
  .promos-activas-ver-todas:hover{
    transform:translateX(3px);
    opacity:.85;
  }
    /* ══ Chip "Delivery gratis" elegante ══ */
.promo-delivery-chip{
  align-self:flex-start;
  display:inline-flex;align-items:center;gap:6px;
  padding:5px 13px 5px 9px;border-radius:999px;
  font-size:11px;font-weight:800;letter-spacing:.02em;color:#eafff2;
  background:linear-gradient(135deg,rgba(34,197,94,.6),rgba(16,185,129,.28));
  border:1px solid rgba(134,239,172,.55);
  -webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);
  box-shadow:0 6px 18px -6px rgba(34,197,94,.7), inset 0 1px 0 rgba(255,255,255,.25);
  text-shadow:0 1px 3px rgba(0,0,0,.55);
  position:relative;overflow:hidden;
}
.promo-delivery-chip::after{
  content:"";position:absolute;top:0;left:-60%;width:40%;height:100%;
  background:linear-gradient(100deg,transparent,rgba(255,255,255,.35),transparent);
  transform:skewX(-20deg);animation:dgShine 3.8s ease-in-out 1s infinite;
}
@keyframes dgShine{0%{left:-60%;}55%,100%{left:140%;}}
.promo-delivery-chip .geinz-ico{width:1.3em;height:1.3em;}

/* Línea dentro del diálogo de detalle (antes se perdía) */
.promo-detail-delivery{
  display:none;align-items:center;gap:8px;margin:0 0 18px;padding:11px 14px;border-radius:14px;
  font-size:13.5px;font-weight:800;color:#4ade80;
  background:linear-gradient(135deg,rgba(34,197,94,.14),rgba(34,197,94,.04));
  border:1px dashed rgba(74,222,128,.5);
}
    `;
  document.head.appendChild(st);
}
function injectCatalogoStyles() {
  if (document.getElementById("catalogoFixStyle")) return;
  const st = document.createElement("style");
  st.id = "catalogoFixStyle";
  st.textContent = `
    #secCatalogo.reveal{opacity:1 !important;transform:none !important;visibility:visible !important;}

    /* quita la sombra vieja que oscurecía la 1ra card */
    #catalogoCarouselWrap{-webkit-mask-image:none !important;mask-image:none !important;box-shadow:none !important;}
    #catalogoCarouselWrap::before,#catalogoCarouselWrap::after{display:none !important;content:none !important;}

    /* difuminado nuevo: solo aparece en el lado donde hay más contenido */
    @property --fl{syntax:'<length>';inherits:false;initial-value:0px;}
    @property --fr{syntax:'<length>';inherits:false;initial-value:0px;}
    #catalogoList{
      box-shadow:none !important;
      transition:--fl .3s ease,--fr .3s ease;
      -webkit-mask-image:linear-gradient(to right,transparent 0,#000 var(--fl),#000 calc(100% - var(--fr)),transparent 100%);
      mask-image:linear-gradient(to right,transparent 0,#000 var(--fl),#000 calc(100% - var(--fr)),transparent 100%);
    }

    #catalogoList{
      display:flex !important;flex-direction:row !important;align-items:flex-start !important;gap:16px !important;
      overflow-x:auto !important;padding:4px 2px 12px !important;
      scrollbar-width:none;min-height:200px;
    }
    #catalogoList::-webkit-scrollbar{display:none;}
    #catalogoList .catalogo-row{
      position:relative !important;flex:0 0 220px !important;width:220px !important;
      height:280px !important;border-radius:24px !important;overflow:hidden !important;
      background:#0b0b0d !important;border:1px solid rgba(255,255,255,.08) !important;
      display:block !important;box-shadow:none !important;filter:none !important;
    }
    #catalogoList .catalogo-row-overlay{
      position:absolute !important;left:0;right:0;bottom:0;z-index:2;
      padding:26px 14px 14px;display:flex !important;flex-direction:column;gap:4px;
      background:linear-gradient(to top,rgba(0,0,0,.8) 0%,rgba(0,0,0,.4) 55%,rgba(0,0,0,0) 100%) !important;
    }
    #catalogoList .catalogo-row-nombre{color:#fff;font-weight:700;font-size:14px;line-height:1.3;}
    #catalogoList .catalogo-row-precio{color:#fff;font-weight:800;font-size:13px;}
    #catalogoList .promo-card-top-actions{
      position:absolute !important;top:12px !important;right:12px !important;
      z-index:3 !important;display:flex;gap:8px;
    }
    #catalogoList .promo-icon-btn{
      width:38px;height:38px;border-radius:50%;
      display:flex;align-items:center;justify-content:center;
      border:none;cursor:pointer;color:#fff;
    }
    #catalogoList .promo-icon-buy{background:linear-gradient(135deg,#34d399,#10b981) !important;}
    @media (min-width:768px){
      #catalogoList .catalogo-row{flex-basis:260px !important;width:260px !important;height:340px !important;}
    }
            /* ══ Promo destacada por día especial ══ */
      .promo-card.promo-destacado{
        position:relative;
        border-color:transparent !important;
        box-shadow:0 14px 34px -12px var(--de-c1), 0 0 26px -10px var(--de-c2);
      }
      .promo-card.promo-destacado::before{
        content:"";position:absolute;inset:0;padding:2px;border-radius:inherit;pointer-events:none;z-index:5;
        background:var(--de-grad);
        -webkit-mask:linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
        -webkit-mask-composite:xor;mask-composite:exclude;
      }
    .promo-destacado-badge{
        position:absolute;top:14px;left:14px;z-index:3;
        padding:5px 12px;border-radius:999px;font-size:10.5px;font-weight:900;
        letter-spacing:.03em;color:#fff;
        text-shadow:0 0 3px #000, 0 1px 3px #000, 0 0 8px rgba(0,0,0,.9);
        background:linear-gradient(rgba(0,0,0,.42),rgba(0,0,0,.42)), var(--de-grad);
        box-shadow:0 6px 16px -4px var(--de-c1);
        border:1px solid rgba(0,0,0,.35);
      }
     .promo-destacado-txt{
        margin:0;font-size:11.5px;font-weight:700;color:#fff;
        text-shadow:0 0 3px #000, 0 1px 3px #000, 0 0 8px rgba(0,0,0,.9);
      }
   .promo-card.promo-destacado .promo-card-price,
      .promo-card.promo-destacado .promo-icon-buy,
      .promo-card.promo-destacado .promo-icon-share{
        background:linear-gradient(rgba(0,0,0,.42),rgba(0,0,0,.42)), var(--de-grad) !important;
        color:#fff !important;
        text-shadow:0 0 3px #000, 0 1px 3px #000;
        box-shadow:0 6px 16px -4px var(--de-c1) !important;
      }
          .promo-card.promo-destacado .promo-icon-buy svg,
      .promo-card.promo-destacado .promo-icon-share svg{
        filter:drop-shadow(0 0 2px #000) drop-shadow(0 1px 2px #000);
      }
              .promo-destacado-badge .geinz-ico,
      .promo-destacado-txt .geinz-ico{
        width:1.1em;height:1.1em;
        background:none !important;
        border-radius:0;
        display:inline-block;
        vertical-align:-0.2em;
      }
  `;
  document.head.appendChild(st);
}
function setupEdgeFade(el) {
  if (!el) return;
  const update = () => {
    const max = el.scrollWidth - el.clientWidth;
    el.style.setProperty("--fl", el.scrollLeft > 4 ? "56px" : "0px");
    el.style.setProperty("--fr", el.scrollLeft < max - 4 ? "56px" : "0px");
  };
  if (!el.dataset.fade) {
    el.dataset.fade = "1";
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
  }
  requestAnimationFrame(update);
}
// ═══════════════════════════════════════════════════════════════
//  CATÁLOGO DEL PERFIL  (colección productos_perfil_carrito)
// ═══════════════════════════════════════════════════════════════
let _catalogoPerfil = [];
let _catalogoPerfilUnsub = null;

function listenCatalogoPerfil({ localidad, id }) {
  _catalogoPerfilUnsub?.();
  _catalogoPerfilUnsub = onSnapshot(
    tiendaSubCol(localidad, "tiendas", id, "productos_perfil_carrito"),
    (snap) => {
      _catalogoPerfil = snap.docs.map((d) =>
        cpNormalizar({ id: d.id, ...d.data() }),
      );
      renderProductosCatalogo(
        null,
        localidad,
        id,
        _params.alias || _bizAliasKey,
      );
      _catalogoReady = true;
      tryHideLoader();
      // si el diálogo está abierto y el producto cambió en el dashboard, se cierra
      if (
        _cpProd &&
        document.getElementById("cpdModal")?.classList.contains("open")
      ) {
        cpCerrar();
        showToast("Este producto se actualizó, ábrelo de nuevo");
      }
    },
    (e) => {
      console.warn("catálogo perfil:", e.message);
      _catalogoReady = true;
      tryHideLoader();
    },
  );
}

function cpNormalizar(d) {
  const grupos = (d.condiciones || []).map((c) => ({
    nombre: c.nombre,
    multiple: c.tipo === "multiple",
    obligatoria: c.obligatoria !== false,
    conCantidad: c.tipo === "multiple" && c.conCantidad === true,
    max: Number(c.max) > 0 ? Math.floor(Number(c.max)) : null,
    opciones: (c.opciones || [])
      .filter((o) => o.activo && (typeof o.stock !== "number" || o.stock > 0))
      .map((o) => ({
        exclusiva: o.exclusiva === true,
        todas: o.todas === true,
        nombre: o.nombre,
        descripcion: String(o.descripcion || "").trim(),
        imagen: o.imagen?.url || "",
        costoAdicional: Number(o.costoAdicional) || 0,
        stock: typeof o.stock === "number" ? o.stock : null,
      })),
  }));
  const grupoAgotado = grupos.some(
    (g) => g.nombre && g.obligatoria && !g.opciones.length,
  );
  return {
    id: d.productoId || d.id,
    categoriaId: d.categoriaId || null,
    nombre: d.nombre || "Producto",
    descripcion: d.descripcion || "",
    precio: Number(d.precio) || 0,
    imagen: d.imagenUrl || d.imagenes?.[0]?.url || "",
    descuento: d.descuento || null,
    agotado:
      d.disponible === false ||
      grupoAgotado ||
      (typeof d.stock === "number" && d.stock <= 0),
    condiciones: grupos.filter((g) => g.nombre && g.opciones.length),
  };
}

/* ---------- precios ---------- */
function cpDescuentoVigente(d, ahora = new Date()) {
  if (!d || !d.activo) return null;
  const pct = Number(d.porcentaje) || 0;
  if (pct <= 0) return null;
  const lima = -5 * 3600e3;
  const ms = (f, h) => {
    if (!f) return null;
    const [y, m, dd] = f.split("-").map(Number);
    const [hh, mm] = (h || "23:59").split(":").map(Number);
    return Date.UTC(y, m - 1, dd, hh || 0, mm || 0) - lima;
  };
  if (d.modo === "dias_semana")
    return (d.dias || []).includes(diaHoyLima()) ? { pct } : null;
  if (d.modo === "duracion") {
    const e = Number(d.expiraEn) || 0;
    return e && ahora.getTime() < e ? { pct } : null;
  }
  if (d.modo === "fecha") {
    const fin = ms(d.fechaFin, d.horaFin);
    if (!fin || ahora.getTime() >= fin) return null;
    if (d.fechaInicio) {
      const i = ms(d.fechaInicio, "00:00");
      if (i && ahora.getTime() < i) return null;
    }
    return { pct };
  }
  return null;
}
const cpEntradas = (v) =>
  v && typeof v === "object" && !Array.isArray(v)
    ? Object.entries(v).filter(([, c]) => (c || 0) > 0)
    : (Array.isArray(v) ? v : v ? [v] : []).map((n) => [n, 1]);

function cpPrecio(p, sel, sinDesc = false) {
  const d = sinDesc ? null : cpDescuentoVigente(p.descuento);
  let t = p.precio;
  if (d) t = +(t * (1 - d.pct / 100)).toFixed(2);
  p.condiciones.forEach((c) =>
    cpEntradas(sel?.[c.nombre]).forEach(([n, q]) => {
      const o = c.opciones.find((x) => x.nombre === n);
      if (o) t += o.costoAdicional * q;
    }),
  );
  return +t.toFixed(2);
}
function cpDesde(p, sinDesc = false) {
  const sel = {};
  let varia = false;
  p.condiciones.forEach((c) => {
    if (!c.obligatoria) return;
    const costos = c.opciones
      .filter((o) => !o.todas)
      .map((o) => o.costoAdicional);
    const min = Math.min(...costos);
    if (min !== Math.max(...costos)) varia = true;
    const o = c.opciones.find((x) => !x.todas && x.costoAdicional === min);
    sel[c.nombre] = c.conCantidad
      ? { [o.nombre]: 1 }
      : c.multiple
        ? [o.nombre]
        : o.nombre;
  });
  return { varia, precio: cpPrecio(p, sel, sinDesc) };
}
function cpKeySel(sel) {
  const o = {};
  Object.keys(sel || {})
    .sort()
    .forEach((k) => {
      const e = cpEntradas(sel[k]).sort((a, b) => a[0].localeCompare(b[0]));
      if (e.length) o[k] = e;
    });
  return Object.keys(o).length ? JSON.stringify(o) : "";
}
function cpDetalle(sel) {
  return Object.entries(sel || {})
    .map(([k, v]) => {
      const e = cpEntradas(v);
      return e.length
        ? `${k}: ${e.map(([n, q]) => (q > 1 ? `${n} x${q}` : n)).join(", ")}`
        : null;
    })
    .filter(Boolean)
    .join(" · ");
}

/* ---------- diálogo de variantes ---------- */
const CPD_CSS = `
.cpd-overlay{position:fixed;inset:0;z-index:10012;background:rgba(3,3,3,.6);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);display:flex;align-items:flex-end;justify-content:center;opacity:0;visibility:hidden;transition:opacity .3s ease,visibility .3s ease;}
.cpd-overlay.open{opacity:1;visibility:visible;}
.cpd-box{width:100%;max-width:520px;max-height:90dvh;display:flex;flex-direction:column;background:#0b0b0d;border:1px solid rgba(var(--dr),var(--dg),var(--db),.3);border-bottom:none;border-radius:26px 26px 0 0;transform:translateY(40px);transition:transform .42s cubic-bezier(.22,.85,.32,1);box-shadow:0 -25px 60px -14px rgba(0,0,0,.7),0 0 40px -10px rgba(var(--dr),var(--dg),var(--db),.3);}
.cpd-overlay.open .cpd-box{transform:none;}
.cpd-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:18px 20px 10px;}
.cpd-head h3{margin:0;font-size:17px;font-weight:800;color:#fff;}
.cpd-head button{width:34px;height:34px;border:none;border-radius:50%;background:rgba(255,255,255,.08);color:#fff;cursor:pointer;flex-shrink:0;}
.cpd-body{overflow-y:auto;padding:6px 20px 12px;flex:1;overscroll-behavior:contain;}
.cpd-foot{padding:12px 20px calc(16px + env(safe-area-inset-bottom,0px));}
.cpd-confirm{width:100%;padding:14px;border:none;border-radius:14px;font-weight:800;font-size:14px;color:#fff;cursor:pointer;background:linear-gradient(135deg,rgb(var(--dr),var(--dg),var(--db)),rgba(var(--dr),var(--dg),var(--db),.7));box-shadow:0 8px 20px -6px rgba(var(--dr),var(--dg),var(--db),.5);}
.cpd-confirm.pend{opacity:.55;}
@media(min-width:768px){.cpd-overlay{align-items:center;padding:24px;}.cpd-box{border-radius:28px;border-bottom:1px solid rgba(var(--dr),var(--dg),var(--db),.3);}}
.opt-grp{margin-bottom:18px;}
.opt-grp-head{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;margin-bottom:10px;}
.opt-grp-title{margin:0;font-size:15px;font-weight:800;color:#fff;text-transform:capitalize;}
.opt-grp-rule{margin:2px 0 0;font-size:11.5px;color:#9c9ca3;}
.opt-badge{font-size:10px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;padding:4px 10px;border-radius:999px;white-space:nowrap;background:rgba(255,255,255,.08);color:#c9c9d1;}
.opt-grp.req .opt-badge{background:rgba(251,191,36,.14);color:#fcd34d;}
.opt-grp.ok .opt-badge{background:rgba(var(--dr),var(--dg),var(--db),.2);color:rgb(var(--dr),var(--dg),var(--db));}
.opt-list{display:flex;flex-direction:column;gap:8px;}
.opt-row{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:16px;cursor:pointer;background:rgba(255,255,255,.03);border:1.5px solid rgba(255,255,255,.08);transition:border-color .15s,background .15s;}
.opt-row.sel{border-color:rgb(var(--dr),var(--dg),var(--db));background:rgba(var(--dr),var(--dg),var(--db),.1);}
.opt-row.off{opacity:.4;cursor:not-allowed;}
.opt-row.blk{opacity:.4;cursor:not-allowed;}
.opt-row.qty{cursor:default;}
.opt-mark{width:20px;height:20px;flex-shrink:0;border:2px solid rgba(255,255,255,.3);display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:900;color:#fff;}
.opt-mark.radio{border-radius:50%;}.opt-mark.check{border-radius:6px;}
.opt-row.sel .opt-mark{background:rgb(var(--dr),var(--dg),var(--db));border-color:rgb(var(--dr),var(--dg),var(--db));}
.opt-info{flex:1;min-width:0;}
.opt-name{margin:0;font-size:14px;font-weight:700;color:#fff;}
.opt-desc{margin:3px 0 0;font-size:12px;line-height:1.4;color:#9c9ca3;}
.opt-price{font-size:12.5px;font-weight:800;color:#d4d4d8;white-space:nowrap;}
.opt-step{display:flex;align-items:center;gap:8px;flex-shrink:0;}
.opt-step button{width:30px;height:30px;border-radius:10px;border:none;cursor:pointer;font-weight:900;font-size:15px;color:#fff;background:rgba(255,255,255,.1);}
.opt-step button.add{width:auto;padding:0 14px;font-size:12px;background:rgb(var(--dr),var(--dg),var(--db));}
.opt-step button:disabled{opacity:.35;cursor:not-allowed;}
.opt-step b{min-width:18px;text-align:center;font-size:14px;color:#fff;}
.opt-thumb{width:52px;height:52px;flex-shrink:0;border-radius:12px;object-fit:cover;background:rgba(255,255,255,.05);}
.opt-hero{position:relative;width:100%;max-width:300px;aspect-ratio:1/1;margin:0 auto 14px;border-radius:18px;overflow:hidden;background:rgba(255,255,255,.04);}
.opt-hero img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity .4s ease;}
.opt-hero img.show{opacity:1;}
.opt-prod-desc{margin:0 0 16px;font-size:13px;line-height:1.55;color:#a1a1aa;white-space:pre-wrap;}
.opt-grp.shake{animation:optShake .45s;}
@keyframes optShake{0%,100%{transform:translateX(0)}20%{transform:translateX(-7px)}40%{transform:translateX(7px)}60%{transform:translateX(-5px)}80%{transform:translateX(5px)}}
.cpd-resumen{border-radius:14px;padding:12px 14px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);font-size:13px;line-height:1.6;color:#e4e4e7;}
.cpd-resumen div{display:flex;justify-content:space-between;gap:8px;}
`;

let _cpProd = null,
  _cpSel = {},
  _cpGrupos = [],
  _cpImg = "";

const cpMk = (tag, cls, txt) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (txt != null) e.textContent = txt;
  return e;
};
const cpCant = (c, n) => {
  const e = cpEntradas(_cpSel[c.nombre]).find(([x]) => x === n);
  return e ? e[1] : 0;
};
const cpTotal = (c) =>
  cpEntradas(_cpSel[c.nombre]).reduce((s, [, q]) => s + q, 0);
const cpFalta = () =>
  _cpGrupos.find((c) => c.obligatoria && !cpEntradas(_cpSel[c.nombre]).length);
const cpRegla = (c) =>
  !c.multiple
    ? c.obligatoria
      ? "Elige 1"
      : "Opcional · elige 1"
    : c.obligatoria
      ? c.max
        ? `Elige de 1 a ${c.max}`
        : "Elige al menos 1"
      : c.max
        ? `Opcional · hasta ${c.max}`
        : "Opcional · las que quieras";

function cpExcl(c) {
  const nombres = cpEntradas(_cpSel[c.nombre]).map(([x]) => x);
  return (
    c.opciones.find((o) => o.exclusiva && nombres.includes(o.nombre)) || null
  );
}
const cpReales = (c) => c.opciones.filter((o) => !o.todas && !o.exclusiva);

function cpTodasMarcadas(c) {
  const reales = cpReales(c);
  if (!reales.length) return false;
  const marcadas = cpEntradas(_cpSel[c.nombre]).map(([n]) => n);
  return reales.every((o) => marcadas.includes(o.nombre));
}

function cpAlternarTodas(c) {
  const k = c.nombre;
  if (cpTodasMarcadas(c)) {
    delete _cpSel[k];
    return true;
  }
  const reales = cpReales(c);
  if (c.max && reales.length > c.max) {
    showToast(`Son más de ${c.max}, elige a mano en "${c.nombre}"`);
    return false;
  }
  _cpSel[k] = c.conCantidad
    ? Object.fromEntries(reales.map((o) => [o.nombre, 1]))
    : reales.map((o) => o.nombre);
  return true;
}
function cpAlternar(c, n) {
  const k = c.nombre;
  if (!c.multiple) {
    if (_cpSel[k] === n && !c.obligatoria) delete _cpSel[k];
    else _cpSel[k] = n;
    return true;
  }
  const opE = c.opciones.find((o) => o.nombre === n);
  if (opE?.todas) return cpAlternarTodas(c);
  const exE = cpExcl(c);
  if (opE?.exclusiva) {
    if (exE?.nombre === n) delete _cpSel[k];
    else _cpSel[k] = [n]; // limpia las demás
    return true;
  }
  if (exE) return false; // hay una excluyente elegida: las demás bloqueadas
  const act = Array.isArray(_cpSel[k]) ? [..._cpSel[k]] : [];
  const i = act.indexOf(n);
  if (i >= 0) act.splice(i, 1);
  else {
    if (c.max && act.length >= c.max) {
      showToast(`Máximo ${c.max} en "${c.nombre}"`);
      return false;
    }
    act.push(n);
  }
  if (act.length) _cpSel[k] = act;
  else delete _cpSel[k];
  return true;
}
function cpSetCant(c, n, q) {
  const k = c.nombre;
  const opx = c.opciones.find((o) => o.nombre === n);
  if (opx?.exclusiva && q > 0) {
    _cpSel[k] = { [n]: 1 };
    return;
  }
  let o = _cpSel[k];
  if (!o || typeof o !== "object" || Array.isArray(o)) o = {};
  if (q <= 0) delete o[n];
  else o[n] = q;
  if (Object.keys(o).length) _cpSel[k] = o;
  else delete _cpSel[k];
}

function cpPintarGrupo(c, sec) {
  const total = cpTotal(c);
  const tope = !!c.max && total >= c.max;
  const excl = c.multiple ? cpExcl(c) : null;
  const eligio = cpEntradas(_cpSel[c.nombre]).length > 0;
  sec.classList.toggle("ok", eligio);
  sec.classList.toggle("req", c.obligatoria && !eligio);
  sec.querySelector(".opt-badge").textContent = eligio
    ? c.multiple
      ? `✓ ${total} elegido${total === 1 ? "" : "s"}`
      : "✓ Listo"
    : c.obligatoria
      ? "Obligatorio"
      : "Opcional";

  const refrescar = () => {
    cpPintarGrupo(c, sec);
    cpResumen();
  };
  const list = sec.querySelector(".opt-list");
  list.innerHTML = "";

  c.opciones.forEach((op) => {
    const q = op.todas ? (cpTodasMarcadas(c) ? 1 : 0) : cpCant(c, op.nombre);
    const cap = typeof op.stock === "number" ? op.stock : Infinity;
    const bloq = !!excl && !op.exclusiva && !op.todas;
    const row = cpMk("div", "opt-row" + (q > 0 ? " sel" : ""));
    if (bloq) row.classList.add("blk");
    let thumb = null;
    if (op.imagen) {
      thumb = cpMk("img", "opt-thumb");
      thumb.src = op.imagen;
      thumb.alt = op.nombre;
      thumb.loading = "lazy";
      thumb.onerror = () => thumb.remove();
    }
    const info = cpMk("div", "opt-info");
    info.appendChild(cpMk("p", "opt-name", op.nombre));
    if (op.descripcion) info.appendChild(cpMk("p", "opt-desc", op.descripcion));
    const precio = op.costoAdicional
      ? cpMk(
        "span",
        "opt-price",
        `+S/ ${op.costoAdicional.toFixed(2)}${c.conCantidad ? " c/u" : ""}`,
      )
      : null;

    if (c.conCantidad && !op.todas) {
      row.classList.add("qty");
      if (thumb) row.appendChild(thumb);
      row.appendChild(info);
      if (precio) row.appendChild(precio);
      const step = cpMk("div", "opt-step");
      if (q === 0) {
        const b = cpMk("button", "add", "Agregar");
        b.type = "button";
        b.disabled = tope || cap < 1 || bloq;
        b.onclick = () => {
          cpSetCant(c, op.nombre, 1);
          refrescar();
        };
        step.appendChild(b);
      } else {
        const menos = cpMk("button", "", "−");
        menos.type = "button";
        menos.onclick = () => {
          cpSetCant(c, op.nombre, q - 1);
          refrescar();
        };
        const mas = cpMk("button", "", "+");
        mas.type = "button";
        mas.disabled = tope || q >= cap || bloq || !!op.exclusiva;
        mas.onclick = () => {
          cpSetCant(c, op.nombre, q + 1);
          refrescar();
        };
        step.append(menos, cpMk("b", "", String(q)), mas);
      }
      row.appendChild(step);
    } else {
      if (c.multiple && tope && q === 0 && !op.todas && !op.exclusiva)
        row.classList.add("off");
      row.appendChild(
        cpMk(
          "span",
          "opt-mark " + (c.multiple ? "check" : "radio"),
          q > 0 ? "✓" : "",
        ),
      );
      if (thumb) row.appendChild(thumb);
      row.appendChild(info);
      if (precio) row.appendChild(precio);
      row.onclick = () => {
        if (cpAlternar(c, op.nombre)) refrescar();
      };
    }
    list.appendChild(row);
  });
}

function cpHero() {
  const h = document.getElementById("cpdHero");
  if (!h) return;
  let src = _cpProd.imagen;
  _cpGrupos.forEach((c) =>
    cpEntradas(_cpSel[c.nombre]).forEach(([n]) => {
      const o = c.opciones.find((x) => x.nombre === n);
      if (o?.imagen) src = o.imagen;
    }),
  );
  _cpImg = src;
  if (!src) {
    h.style.display = "none";
    return;
  }
  h.style.display = "";
  const im = h.querySelector("img");
  if (im.dataset.src === src) return;
  im.dataset.src = src;
  im.classList.remove("show");
  im.onload = () => im.classList.add("show");
  im.src = src;
}

function cpResumen() {
  cpHero();
  const p = _cpProd;
  const box = document.getElementById(
    _cpModoPromo ? "pdResumen" : "cpdResumen",
  );
  if (box) {
    const filas = [];
    _cpGrupos.forEach((c) =>
      cpEntradas(_cpSel[c.nombre]).forEach(([n, q]) => {
        const o = c.opciones.find((x) => x.nombre === n);
        const ex = o?.costoAdicional
          ? `+S/ ${(o.costoAdicional * q).toFixed(2)}`
          : "Incluido";
        filas.push(
          `<div><span>• ${escapeHtml(c.nombre)}: ${escapeHtml(n)}${q > 1 ? " x" + q : ""}</span><span style="color:#9c9ca3">${ex}</span></div>`,
        );
      }),
    );
    box.innerHTML =
      `<div><span>Precio base</span><span>S/ ${cpPrecio(p, null).toFixed(2)}</span></div>` +
      filas.join("") +
      `<div style="font-weight:800;margin-top:8px;padding-top:8px;border-top:1px solid rgba(255,255,255,.08)"><span>Precio final (c/u)</span><span>S/ ${cpPrecio(p, _cpSel).toFixed(2)}</span></div>`;
  }
  const btn = document.getElementById(
    _cpModoPromo ? "promoDetailBuyBtn" : "cpdConfirm",
  );
  if (!btn) return;
  const falta = cpFalta();
  btn.classList.toggle("pend", !!falta);
  btn.textContent = falta
    ? `Elige ${falta.nombre} para continuar`
    : `${_cpModoPromo ? "🛒 " : ""}Agregar · S/ ${cpPrecio(p, _cpSel).toFixed(2)}`;
}

function cpAbrirDialog(p) {
  if (bloquearSiCerrado()) return;
  // si venimos del diálogo de una promo, guardamos su estado para restaurarlo al cerrar
  if (_cpModoPromo) _cpPrev = { prod: _cpProd, sel: _cpSel, grupos: _cpGrupos };
  _cpModoPromo = false;
  const m = cpEnsureModal();
  _cpProd = p;
  _cpSel = {};
  _cpGrupos = [...p.condiciones].sort(
    (a, b) => (b.obligatoria ? 1 : 0) - (a.obligatoria ? 1 : 0),
  );
  document.getElementById("cpdTitle").textContent = p.nombre;
  const body = document.getElementById("cpdBody");
  body.innerHTML = `<div class="opt-hero" id="cpdHero"><img alt=""></div>`;
  if (p.descripcion)
    body.appendChild(cpMk("p", "opt-prod-desc", p.descripcion));
  _cpGrupos.forEach((c) => {
    const sec = cpMk("div", "opt-grp");
    sec.dataset.grp = c.nombre;
    const head = cpMk("div", "opt-grp-head");
    const t = cpMk("div");
    t.appendChild(cpMk("p", "opt-grp-title", c.nombre));
    t.appendChild(cpMk("p", "opt-grp-rule", cpRegla(c)));
    head.append(t, cpMk("span", "opt-badge"));
    sec.append(head, cpMk("div", "opt-list"));
    body.appendChild(sec);
    cpPintarGrupo(c, sec);
  });
  const res = cpMk("div", "cpd-resumen");
  res.id = "cpdResumen";
  body.appendChild(res);
  cpResumen();
  m.classList.remove("open");
  void m.offsetHeight;
  requestAnimationFrame(() =>
    requestAnimationFrame(() => m.classList.add("open")),
  );
  document.body.style.overflow = "hidden";
}

function cpCerrar() {
  document.getElementById("cpdModal")?.classList.remove("open");
  if (_cpPrev) {
    // volvemos al diálogo de la promo con su selección intacta
    _cpProd = _cpPrev.prod;
    _cpSel = _cpPrev.sel;
    _cpGrupos = _cpPrev.grupos;
    _cpPrev = null;
    _cpModoPromo = true;
    cpResumen();
    document.body.style.overflow = "hidden";
  } else {
    document.body.style.overflow = "";
  }
}
function cpEnsureModal() {
  let m = document.getElementById("cpdModal");
  if (m) return m;
  if (!document.getElementById("cpdStyle")) {
    const st = document.createElement("style");
    st.id = "cpdStyle";
    st.textContent = CPD_CSS;
    document.head.appendChild(st);
  }
  m = cpMk("div", "cpd-overlay");
  m.id = "cpdModal";
  m.innerHTML = `<div class="cpd-box">
    <div class="cpd-head"><h3 id="cpdTitle"></h3><button type="button" id="cpdClose" aria-label="Cerrar">✕</button></div>
    <div class="cpd-body" id="cpdBody"></div>
    <div class="cpd-foot"><button type="button" id="cpdConfirm" class="cpd-confirm" data-buy-promo></button></div>
  </div>`;
  document.body.appendChild(m);
  m.addEventListener("click", (e) => {
    if (e.target === m) cpCerrar();
  });
  m.querySelector("#cpdClose").onclick = cpCerrar;
  m.querySelector("#cpdConfirm").onclick = cpConfirmar;
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && m.classList.contains("open")) cpCerrar();
  });
  return m;
}

function cpConfirmar() {
  if (!_cpProd) return;
  const falta = cpFalta();
  if (falta) {
    const sec = [...document.querySelectorAll("#cpdBody .opt-grp")].find(
      (s) => s.dataset.grp === falta.nombre,
    );
    if (sec) {
      sec.scrollIntoView({ behavior: "smooth", block: "center" });
      sec.classList.remove("shake");
      void sec.offsetWidth;
      sec.classList.add("shake");
    }
    showToast(`Elige una opción en "${falta.nombre}"`);
    return;
  }
  const p = _cpProd;
  const sel = JSON.parse(JSON.stringify(_cpSel));
  const k = cpKeySel(sel);
  agregarAlCarritoPerfil({
    promoId: `prod_${p.id}${k ? "__" + k : ""}`,
    productoId: p.id,
    seleccion: Object.keys(sel).length ? sel : null,
    detalle: cpDetalle(sel),
    nombre: capitalizarPrimeraLetra(p.nombre),
    precio: cpPrecio(p, sel),
    imagen: _cpImg || p.imagen,
  });
  cpCerrar();
}

/* ---------- tarjetas del catálogo ---------- */
function renderProductosCatalogo(_ignorado, localidad, id, aliasKey) {
  const sec = document.getElementById("secCatalogo");
  const btnWrap = document.getElementById("catalogoBtnWrap");
  const list = document.getElementById("catalogoList");
  if (!sec || !list) return;

  const lista = _catalogoPerfil;
  if (!lista.length) {
    sec.style.display = "none";
    return;
  }

  injectCatalogoStyles();
  injectPromoBuyStyles();
  sec.style.display = "";
  sec.classList.add("active");

  if (btnWrap) {
    const cartHref = _esDominioPersonalizado
      ? "/carrito"
      : aliasKey
        ? `/perfil/${encodeURIComponent(aliasKey)}/carrito`
        : `../carrito/carrito.html?localidad=${encodeURIComponent(localidad)}&id=${encodeURIComponent(id)}`;
    btnWrap.innerHTML = `
      <a href="${cartHref}" class="btn-primary px-6 py-3 rounded-2xl font-bold inline-flex items-center gap-2">
        🛒 Ver productos
      </a>`;
  }

  list.innerHTML = "";
  lista.slice(0, 20).forEach((p) => {
    const row = document.createElement("div");
    row.className = "catalogo-row";

    const foto = document.createElement("div");
    foto.style.cssText =
      "position:absolute;inset:0;background-size:cover;background-position:center;background-repeat:no-repeat;background-color:#111;";
    if (p.agotado) foto.style.filter = "grayscale(.8) brightness(.7)";
    if (p.imagen) {
      foto.style.backgroundImage = `url("${p.imagen.replace(/"/g, "%22")}")`;
      const test = new Image();
      test.onerror = () => {
        foto.style.backgroundImage = "none";
        foto.appendChild(createLogoPlaceholder(p.nombre));
      };
      test.src = p.imagen;
    } else {
      foto.appendChild(createLogoPlaceholder(p.nombre));
    }
    row.appendChild(foto);

    const dd = cpDescuentoVigente(p.descuento);
    const des = cpDesde(p);
    let precioHTML;
    if (p.agotado) precioHTML = "Agotado";
    else {
      const tachado = dd
        ? `<s style="color:#d1d5db;font-weight:600;margin-right:6px;font-size:11.5px;text-decoration-color:#fb7185;text-decoration-thickness:2px">S/ ${cpDesde(p, true).precio.toFixed(2)}</s>`
        : "";
      precioHTML = `${tachado}${des.varia ? "Desde " : ""}S/ ${des.precio.toFixed(2)}`;
    }

    const overlay = document.createElement("div");
    overlay.className = "catalogo-row-overlay";
    overlay.innerHTML = `
      <span class="catalogo-row-nombre">${escapeHtml(capitalizarPrimeraLetra(p.nombre))}</span>
      <span class="catalogo-row-precio">${precioHTML}</span>`;
    row.appendChild(overlay);

    if (dd && !p.agotado) {
      const b = document.createElement("span");
      b.textContent = `-${Math.round(dd.pct)}%`;
      b.style.cssText =
        "position:absolute;top:12px;left:12px;z-index:3;padding:4px 10px;border-radius:999px;font-size:11px;font-weight:800;color:#fff;background:#e11d48;";
      row.appendChild(b);
    }

    if (_F.carrito && !p.agotado) {
      row.style.cursor = "pointer";
      row.addEventListener("click", () => cpAbrirDialog(p));

      const acciones = document.createElement("div");
      acciones.className = "promo-card-top-actions";
      acciones.innerHTML = `
        <button type="button" class="promo-icon-btn promo-icon-buy" data-buy-promo aria-label="Agregar al carrito">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/>
            <path d="M2 3h3l2.7 12.4a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6"/>
          </svg>
        </button>`;
      acciones.querySelector("button").addEventListener("click", (e) => {
        e.stopPropagation();
        if (p.condiciones.length) return cpAbrirDialog(p);
        agregarAlCarritoPerfil({
          promoId: `prod_${p.id}`,
          productoId: p.id,
          seleccion: null,
          detalle: "",
          nombre: capitalizarPrimeraLetra(p.nombre),
          precio: cpPrecio(p, null),
          imagen: p.imagen,
        });
      });
      row.appendChild(acciones);
    }
    list.appendChild(row);
  });
  setupEdgeFade(list);
}
// ═══════════ BLACK FRIDAY ═══════════
const BF_ICON_BASE = "/img/iconos_perfil/";
const BF_CSS = `
  body.bf-on #secCatalogo .accent{color:#f5c451 !important;}
  body.bf-on #catalogoList .catalogo-row{border-color:rgba(245,196,81,.35) !important;}
  body.bf-on #catalogoList .catalogo-row-precio{background:linear-gradient(135deg,#f5c451,#d4a017) !important;color:#1a1200 !important;padding:4px 12px;border-radius:999px;align-self:flex-start;}
  body.bf-on #catalogoList .promo-icon-buy{background:linear-gradient(135deg,#f5c451,#d4a017) !important;color:#1a1200 !important;}

  .bf-banner{position:relative;margin-bottom:56px;border-radius:30px;padding:1.5px;
    background:linear-gradient(135deg,#fff1b8,#d4a017 35%,#5a4410 60%,#f5c451);
    animation:bfIn .6s cubic-bezier(.22,.85,.32,1) both;}
  @keyframes bfIn{from{opacity:0;transform:translateY(14px);}to{opacity:1;transform:none;}}

  .bf-inner{position:relative;overflow:hidden;border-radius:29px;min-height:150px;padding:26px 24px;
    background:radial-gradient(120% 160% at 15% 0%,#241a05 0%,#0a0a0a 55%,#000 100%);
    display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;text-align:center;}
  .bf-glow{position:absolute;top:-110px;left:50%;width:380px;height:260px;margin-left:-190px;border-radius:50%;
    background:radial-gradient(circle,rgba(245,196,81,.32),transparent 70%);filter:blur(12px);pointer-events:none;}
  .bf-inner::after{content:"";position:absolute;top:0;left:-60%;width:30%;height:100%;
    background:linear-gradient(100deg,transparent,rgba(255,225,140,.10),transparent);
    transform:skewX(-20deg);animation:bfShine 6s ease-in-out 1s infinite;pointer-events:none;}
  @keyframes bfShine{0%{left:-60%;}55%,100%{left:140%;}}

  .bf-copy{position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;gap:8px;max-width:560px;}
  .bf-tag{display:inline-flex;align-items:center;gap:8px;padding:5px 13px;border-radius:999px;
    font-size:10.5px;font-weight:800;letter-spacing:.28em;text-transform:uppercase;color:#f5c451;
    background:rgba(245,196,81,.08);border:1px solid rgba(245,196,81,.4);}
  .bf-tag::before{content:"";width:6px;height:6px;border-radius:50%;background:#f5c451;box-shadow:0 0 10px #f5c451;}
  .bf-title{margin:0;font-size:clamp(26px,5.2vw,46px);font-weight:900;line-height:1.02;letter-spacing:-.03em;
    background:linear-gradient(180deg,#fff7d6 0%,#f5c451 55%,#b8860b 100%);
    -webkit-background-clip:text;background-clip:text;color:transparent;}
  .bf-text{margin:0;font-size:14px;line-height:1.5;color:#d6d0bd;}
  .bf-cta{margin-top:4px;display:inline-flex;align-items:center;gap:10px;padding:12px 24px;border-radius:14px;
    font-weight:800;font-size:13.5px;text-decoration:none;color:#1a1200;cursor:pointer;
    background:linear-gradient(135deg,#fff1b8,#f5c451 45%,#d4a017);
    box-shadow:0 12px 30px -10px rgba(245,196,81,.6),inset 0 1px 0 rgba(255,255,255,.5);
    transition:transform .18s ease,filter .18s ease;}
  .bf-cta:hover{transform:translateY(-2px);filter:brightness(1.06);}

  /* ── iconos 3D flotando ── */
  .bf-ico{position:absolute;z-index:1;pointer-events:none;user-select:none;object-fit:contain;
    filter:drop-shadow(0 14px 18px rgba(0,0,0,.55));will-change:transform;
    animation:bfFloat var(--d,6s) ease-in-out var(--dl,0s) infinite;}
  @keyframes bfFloat{
    0%,100%{transform:translate3d(0,0,0) rotate(var(--r0,-8deg));}
    50%{transform:translate3d(var(--dx,0),var(--dy,-14px),0) rotate(var(--r1,8deg));}
  }
  .bf-ico.i-regalo{width:84px;left:-10px;top:-14px;--r0:-14deg;--r1:-4deg;--dy:-12px;--d:6.2s;}
  .bf-ico.i-pct{width:78px;right:-8px;top:8px;--r0:12deg;--r1:22deg;--dy:-16px;--dx:-6px;--d:7s;--dl:-1.5s;}
  .bf-ico.i-heart{width:62px;right:14%;bottom:-16px;--r0:-6deg;--r1:8deg;--dy:-12px;--d:5.6s;--dl:-2.5s;}
  .bf-ico.i-pct2{width:50px;left:13%;bottom:-12px;--r0:-20deg;--r1:-8deg;--dy:-10px;--d:6.6s;--dl:-3.5s;opacity:.9;}
  .bf-ico.i-star{width:56px;left:30%;top:-18px;--r0:-10deg;--r1:14deg;--dy:-12px;--dx:6px;--d:5.8s;--dl:-1s;}
  @media (min-width:900px){
    .bf-inner{min-height:170px;padding:30px 160px;}
    .bf-ico.i-regalo{width:140px;left:34px;top:50%;margin-top:-80px;}
    .bf-ico.i-pct{width:130px;right:40px;top:-14px;}
    .bf-ico.i-heart{width:92px;right:22%;bottom:-18px;}
    .bf-ico.i-pct2{width:70px;left:22%;bottom:-14px;}    .bf-ico.i-star{width:84px;left:31%;top:-22px;}
  }

  @media (prefers-reduced-motion:reduce){.bf-ico,.bf-inner::after{animation:none;}}
`;

function urlCarritoBlackFriday() {
  const b = urlCarritoBase();
  return `${b}${b.includes("?") ? "&" : "?"}blackfriday=1`;
}

// ═══════════ BANNER "NUESTRAS REDES" ═══════════
const REDES_CSS = `
  .rs-banner{position:relative;margin-bottom:56px;border-radius:30px;padding:1.5px;
    background:linear-gradient(120deg,#1877F2,#833AB4 28%,#E1306C 50%,#F77737 72%,#25D366);
    animation:rsIn .6s cubic-bezier(.22,.85,.32,1) both;}
  @keyframes rsIn{from{opacity:0;transform:translateY(14px);}to{opacity:1;transform:none;}}

  .rs-inner{position:relative;overflow:hidden;border-radius:29px;min-height:170px;padding:28px 24px;
    background:
      linear-gradient(rgba(8,8,12,.80),rgba(8,8,12,.80)),
      linear-gradient(120deg,#1877F2,#833AB4 28%,#E1306C 50%,#F77737 72%,#25D366);
    display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;text-align:center;}
  .rs-inner::after{content:"";position:absolute;top:0;left:-60%;width:30%;height:100%;
    background:linear-gradient(100deg,transparent,rgba(255,255,255,.10),transparent);
    transform:skewX(-20deg);animation:rsShine 6s ease-in-out 1s infinite;pointer-events:none;}
  @keyframes rsShine{0%{left:-60%;}55%,100%{left:140%;}}

  .rs-copy{position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;gap:8px;max-width:560px;}
  .rs-tag{display:inline-flex;align-items:center;gap:8px;padding:5px 13px;border-radius:999px;
    font-size:10.5px;font-weight:800;letter-spacing:.24em;text-transform:uppercase;color:#fff;
    background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.35);}
  .rs-tag::before{content:"";width:6px;height:6px;border-radius:50%;background:#fff;box-shadow:0 0 10px #fff;}
  .rs-title{margin:0;font-size:clamp(26px,5.2vw,44px);font-weight:900;line-height:1.05;letter-spacing:-.03em;color:#fff;}
  .rs-text{margin:0;font-size:14px;line-height:1.5;color:#d4d4d8;}
  .rs-cta{margin-top:4px;display:inline-flex;align-items:center;gap:10px;padding:12px 24px;border:none;border-radius:14px;
    font-weight:800;font-size:13.5px;color:#fff;cursor:pointer;font-family:inherit;
    background:linear-gradient(120deg,#833AB4,#E1306C 55%,#F77737);
    box-shadow:0 12px 30px -10px rgba(225,48,108,.6),inset 0 1px 0 rgba(255,255,255,.3);
    transition:transform .18s ease,filter .18s ease;}
  .rs-cta:hover{transform:translateY(-2px);filter:brightness(1.07);}
  .rs-cta:active{transform:scale(.97);}

  /* iconos flotando: SOLO transform → corre en GPU compositor, sin repintar */
  .rs-ico{position:absolute;z-index:0;pointer-events:none;user-select:none;object-fit:cover;
    width:var(--s,60px);height:var(--s,60px);border-radius:50%;
    opacity:.35;
    box-shadow:0 8px 14px -6px rgba(0,0,0,.6);
    will-change:transform;backface-visibility:hidden;
    animation:rsFloat var(--d,6s) ease-in-out var(--dl,0s) infinite;}
  @keyframes rsFloat{
    0%,100%{transform:translate3d(0,0,0) rotate(var(--r0,-8deg));}
    50%{transform:translate3d(var(--dx,0),var(--dy,-8px),0) rotate(var(--r1,8deg));}
  }
  /* móvil: pequeños, tenues y pegados a las esquinas */
  .rs-ico.p1{left:-12px;top:-12px;--s:46px;--r0:-12deg;--r1:-2deg;--d:6.2s;}
  .rs-ico.p2{left:-8px;bottom:-12px;--s:40px;--r0:10deg;--r1:20deg;--d:5.6s;--dl:-2s;}
  .rs-ico.p3{right:-12px;top:-12px;--s:48px;--r0:12deg;--r1:22deg;--d:7s;--dl:-1.5s;}
  .rs-ico.p4{right:-8px;bottom:-12px;--s:42px;--r0:-6deg;--r1:8deg;--d:6.6s;--dl:-3s;}
  .rs-ico.p5{display:none;}

  @media (min-width:900px){
    .rs-inner{min-height:190px;padding:32px 170px;}
    .rs-ico{opacity:.9;z-index:1;}
    .rs-ico.p1{left:5%;top:50%;margin-top:-50px;--s:100px;}
    .rs-ico.p2{left:19%;bottom:-14px;--s:68px;}
    .rs-ico.p3{right:5%;top:-8px;--s:96px;}
    .rs-ico.p4{right:20%;bottom:-14px;--s:72px;}
    .rs-ico.p5{display:block;left:33%;top:-18px;--s:60px;}
  }
  @media (prefers-reduced-motion:reduce){.rs-ico,.rs-inner::after{animation:none;}}
`;

function renderBannerRedes() {
  let sec = document.getElementById("secRedes");
  const redes = _contactosCache || [];
  if (!redes.length) {
    sec?.remove();
    return;
  }

  if (!document.getElementById("rsStyle")) {
    const st = document.createElement("style");
    st.id = "rsStyle";
    st.textContent = REDES_CSS;
    document.head.appendChild(st);
  }

  // 5 posiciones: si hay menos redes, se repiten para llenar el banner
  const icos = ["p1", "p2", "p3", "p4", "p5"]
    .map((pos, i) => {
      const meta = CONTACT_META[redes[i % redes.length].tipo];
      return meta?.icon
        ? `<img class="rs-ico ${pos}" src="${meta.icon}" alt="" draggable="false" loading="lazy" onerror="this.remove()">`
        : "";
    })
    .join("");

  const html = `
    <div class="rs-inner">
      ${icos}
      <div class="rs-copy">
        <span class="rs-tag">Conecta con nosotros</span>
        <h2 class="rs-title">Nuestras redes sociales</h2>
        <p class="rs-text">Escríbenos y síguenos: promos, novedades y atención directa.</p>
        <button type="button" class="rs-cta" id="rsBtn">Ver redes <span aria-hidden="true">→</span></button>
      </div>
    </div>`;

  if (!sec) {
    sec = document.createElement("section");
    sec.id = "secRedes";
    sec.className = "rs-banner";
    sec.addEventListener("click", (e) => {
      if (e.target.closest("#rsBtn")) abrirContactoModal();
    });
  }
  if (sec.dataset.sig !== html) {
    sec.innerHTML = html;
    sec.dataset.sig = html;
  }

  // debajo de promos, antes de "Instalar app" / CTA Explorar (casi en el footer)
  const anchor =
    document.getElementById("secInstalarApp") ||
    document.getElementById("secCtaExplore");
  if (anchor) {
    if (sec.nextElementSibling !== anchor) anchor.before(sec);
  } else if (!sec.parentElement) {
    document.getElementById("mainContent")?.appendChild(sec);
  }
}
function renderBlackFriday(biz) {
  const bf = biz?.black_friday;
  const activo = bf?.activo === true && String(bf.titulo || "").trim();
  let sec = document.getElementById("secBlackFriday");

  document.body.classList.toggle("bf-on", !!activo);
  if (!activo) {
    sec?.remove();
    return;
  }

  if (!document.getElementById("bfStyle")) {
    const st = document.createElement("style");
    st.id = "bfStyle";
    st.textContent = BF_CSS;
    document.head.appendChild(st);
  }

  const titulo = escapeHtml(bf.titulo);
  const hipertitulo = escapeHtml(
    String(bf.hipertitulo || "").trim() || "Black Friday",
  );
  const texto = escapeHtml(bf.texto || "");
  const cta = _F.carrito
    ? `<a class="bf-cta" data-nav href="${urlCarritoBlackFriday()}">Ver ofertas <span aria-hidden="true">→</span></a>`
    : "";
  const ic = (cls, f) =>
    `<img class="bf-ico ${cls}" src="${BF_ICON_BASE}${f}" alt="" draggable="false" onerror="this.remove()">`;
  const html = `
    <div class="bf-inner">
      <div class="bf-glow"></div>
      ${ic("i-regalo", "caja_regalo_icon.webp")}
      ${ic("i-pct", "porcentaje_icon.webp")}
      ${ic("i-heart", "corazon_emoji_icon.webp")}
            ${ic("i-star", "estrella_icon.webp")}
      ${ic("i-pct2", "porcentaje_icon.webp")}
      <div class="bf-copy">
<span class="bf-tag">${hipertitulo}</span>
        <h2 class="bf-title">${titulo}</h2>
        ${texto ? `<p class="bf-text">${texto}</p>` : ""}
        ${cta}
      </div>
    </div>`;

  if (!sec) {
    sec = document.createElement("section");
    sec.id = "secBlackFriday";
    sec.className = "bf-banner";
    document.getElementById("secCatalogo")?.before(sec);
  }
  if (sec.dataset.sig !== html) {
    sec.innerHTML = html;
    sec.dataset.sig = html;
  }
}
// ═══════════ DÍAS ESPECIALES ═══════════
const DE_KEYS = [
  "lunes",
  "martes",
  "miercoles",
  "jueves",
  "viernes",
  "sabado",
  "domingo",
];
const DE_LABELS = {
  lunes: "Lunes",
  martes: "Martes",
  miercoles: "Miércoles",
  jueves: "Jueves",
  viernes: "Viernes",
  sabado: "Sábado",
  domingo: "Domingo",
};
const DE_CSS = `
  .de-banner{position:relative;margin-bottom:56px;border-radius:30px;animation:deIn .6s cubic-bezier(.22,.85,.32,1) both;}
  @keyframes deIn{from{opacity:0;transform:translateY(14px);}to{opacity:1;transform:none;}}
  .de-inner{position:relative;overflow:hidden;border-radius:30px;min-height:170px;padding:28px 24px;
    display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;text-align:center;
    border:1px solid rgba(255,255,255,.18);box-shadow:0 24px 50px -20px rgba(0,0,0,.7);}
  .de-inner::before{content:"";position:absolute;inset:0;background:radial-gradient(120% 140% at 50% 0%,rgba(255,255,255,.18),rgba(0,0,0,.28));pointer-events:none;}
  .de-inner::after{content:"";position:absolute;top:0;left:-60%;width:30%;height:100%;
    background:linear-gradient(100deg,transparent,rgba(255,255,255,.16),transparent);
    transform:skewX(-20deg);animation:deShine 6s ease-in-out 1s infinite;pointer-events:none;}
  @keyframes deShine{0%{left:-60%;}55%,100%{left:140%;}}
  .de-copy{position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;gap:8px;max-width:560px;width:100%;text-align:center;}
  .de-tag{display:inline-flex;align-items:center;gap:8px;padding:5px 14px;border-radius:999px;font-size:10.5px;font-weight:800;
    letter-spacing:.24em;text-transform:uppercase;color:#fff;background:rgba(0,0,0,.28);border:1px solid rgba(255,255,255,.35);
    backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);}
  .de-tag::before{content:"";width:6px;height:6px;border-radius:50%;background:#fff;box-shadow:0 0 10px #fff;}
  .de-title{margin:0;width:100%;text-align:center;align-self:center;font-size:clamp(26px,5.2vw,44px);font-weight:900;line-height:1.05;letter-spacing:-.03em;color:#fff;text-shadow:0 4px 18px rgba(0,0,0,.45);}
  .de-text{margin:0;width:100%;text-align:center;align-self:center;font-size:14.5px;line-height:1.5;color:rgba(255,255,255,.92);text-shadow:0 1px 8px rgba(0,0,0,.4);}

  /* Reloj */
  .de-clock{position:relative;z-index:2;margin-top:6px;display:inline-flex;flex-direction:row;align-items:center;justify-content:center;gap:12px;
    padding:8px 16px;border-radius:14px;color:#fff;
    background:rgba(0,0,0,.3);border:1px solid rgba(255,255,255,.3);
    backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);}
  .de-clock-label{font-size:10.5px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;opacity:.9;white-space:nowrap;}
  .de-clock-time{display:flex;flex-direction:row;gap:8px;font-variant-numeric:tabular-nums;}
  .de-clock-unit{display:flex;flex-direction:column;align-items:center;min-width:34px;}
  .de-clock-unit b{font-size:20px;font-weight:900;line-height:1;}
  .de-clock-unit span{font-size:9px;font-weight:700;text-transform:uppercase;opacity:.8;margin-top:2px;}
  .de-clock.live{border-color:#4ade80;}
  .de-clock.live .de-clock-label{color:#4ade80;}
  @media (max-width:520px){
    .de-clock{flex-direction:column;gap:6px;}
  }

  .de-ico{position:absolute;z-index:1;pointer-events:none;user-select:none;object-fit:contain;
    filter:drop-shadow(0 14px 18px rgba(0,0,0,.5));will-change:transform;
    animation:deFloat var(--d,6s) ease-in-out var(--dl,0s) infinite;}
  @keyframes deFloat{0%,100%{transform:translate3d(0,0,0) rotate(var(--r0,-8deg));}50%{transform:translate3d(var(--dx,0),var(--dy,-14px),0) rotate(var(--r1,8deg));}}
  .de-ico.i1{width:84px;height:84px;left:-6px;top:-10px;--r0:-14deg;--r1:-4deg;--d:6.2s;}
  .de-ico.i2{width:78px;height:78px;right:-6px;top:6px;--r0:12deg;--r1:22deg;--dx:-6px;--d:7s;--dl:-1.5s;}
  .de-ico.i3{width:64px;height:64px;right:16%;bottom:-14px;--r0:-6deg;--r1:8deg;--d:5.6s;--dl:-2.5s;}
  @media (min-width:900px){
    .de-inner{min-height:190px;padding:32px 170px;}
    .de-ico.i1{width:140px;height:140px;left:34px;top:50%;margin-top:-80px;}
    .de-ico.i2{width:130px;height:130px;right:40px;top:-10px;}
    .de-ico.i3{width:100px;height:100px;right:22%;bottom:-16px;}
  }
  /* Horario: día subrayado + nombre del día especial */
  .de-day{display:flex;flex-direction:column;gap:2px;}
  .de-underline{text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:4px;
    text-decoration-color:rgb(var(--dr),var(--dg),var(--db));}
  .de-day-tag{font-size:11px;font-weight:700;color:rgb(var(--dr),var(--dg),var(--db));}
  @media (prefers-reduced-motion:reduce){.de-ico,.de-inner::after{animation:none;}}
`;

let _deTimer = null;

// Calcula el instante (ms UTC) de una hora "HH:mm" en `offsetDias` desde hoy, hora de Lima
function _deMsLima(offsetDias, hhmm) {
  const [h, m] = String(hhmm || "00:00")
    .split(":")
    .map(Number);
  const hoyLima = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Lima",
  }).format(new Date()); // yyyy-mm-dd
  const [y, mo, d] = hoyLima.split("-").map(Number);
  return Date.UTC(y, mo - 1, d + offsetDias, (h || 0) + 5, m || 0, 0); // Lima = UTC-5
}

// Devuelve { modo: "abre" | "abierto", target } según el horario real de ese día
function _deEstado(horarioDia, offset) {
  if (!horarioDia || horarioDia.cerrado || !horarioDia.bloques?.length)
    return null;
  const now = Date.now();
  for (const b of horarioDia.bloques) {
    const ini = _deMsLima(offset, b.h_apertura);
    let fin = _deMsLima(offset, b.h_cierre);
    if (fin <= ini) fin += 86400000; // cierra después de medianoche
    if (now < ini) return { modo: "abre", target: ini };
    if (now >= ini && now < fin) return { modo: "abierto", target: fin };
  }
  return null; // ya cerró ese día
}

function _deFmt(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const u = (v, l) =>
    `<div class="de-clock-unit"><b>${String(v).padStart(2, "0")}</b><span>${l}</span></div>`;
  return (
    (d > 0 ? u(d, "días") : "") +
    u(h, "hrs") +
    u(m, "min") +
    (d === 0 ? u(sec, "seg") : "")
  );
}

function iniciarRelojDiaEspecial(horarioDia, offset) {
  clearInterval(_deTimer);
  const box = document.getElementById("deClock");
  if (!box) return;
  const label = box.querySelector(".de-clock-label");
  const time = box.querySelector(".de-clock-time");

  const tick = () => {
    const est = _deEstado(horarioDia, offset);
    if (!est) {
      box.style.display = "none";
      clearInterval(_deTimer);
      return;
    }
    box.style.display = "";
    box.classList.toggle("live", est.modo === "abierto");
    label.textContent =
      est.modo === "abierto" ? "Abierto · cierra en" : "Abre en";
    time.innerHTML = _deFmt(est.target - Date.now());
  };
  tick();
  _deTimer = setInterval(tick, 1000);
}
function renderDiasEspeciales(biz) {
  let sec = document.getElementById("secDiasEspeciales");
  const cfg = biz?.dias_especiales;
  const dias = cfg?.activo === true ? cfg.dias || {} : {};
  // Busca hoy o el próximo día especial activo
  const hoy = Math.max(0, DE_KEYS.indexOf(diaHoyLima()));
  let k = null,
    d = null,
    offset = 0;
  for (let i = 0; i < 7; i++) {
    const key = DE_KEYS[(hoy + i) % 7];
    const x = dias[key];
    if (x?.activo === true && String(x.titulo || "").trim()) {
      k = key;
      d = x;
      offset = i;
      break;
    }
  }
  if (!d) {
    sec?.remove();
    return;
  }

  if (!document.getElementById("deStyle")) {
    const st = document.createElement("style");
    st.id = "deStyle";
    st.textContent = DE_CSS;
    document.head.appendChild(st);
  }

  const hex = (v, def) => (/^#[0-9a-f]{6}$/i.test(v || "") ? v : def);
  let cols = (Array.isArray(d.colores) ? d.colores : [])
    .filter((c) => /^#[0-9a-f]{6}$/i.test(c))
    .slice(0, 5);
  if (cols.length < 2)
    cols = [hex(d.color1, "#f97316"), hex(d.color2, "#e11d48")];
  const ang = Number(d.angulo) || 135;
  const fondo = `linear-gradient(${ang}deg,${cols.join(",")})`;
  const etiqueta =
    offset === 0 ? "Hoy" : offset === 1 ? "Mañana" : `El ${DE_LABELS[k]}`;
  const imgs = (Array.isArray(d.imagenes) ? d.imagenes : [])
    .filter(_imgValida)
    .slice(0, 3);
  const icos = imgs
    .map(
      (u, i) =>
        `<img class="de-ico i${i + 1}" src="${escapeHtml(u)}" alt="" draggable="false" onerror="this.remove()">`,
    )
    .join("");
  const texto = String(d.texto || "").trim();

  const html = `
<div class="de-inner" style="background:${fondo}">
      ${icos}
      <div class="de-copy">
        <span class="de-tag">${escapeHtml(etiqueta)} · ${DE_LABELS[k]}</span>
        <h2 class="de-title">${escapeHtml(d.titulo)}</h2>
        ${texto ? `<p class="de-text">${escapeHtml(texto)}</p>` : ""}
        <div class="de-clock" id="deClock">
          <span class="de-clock-label"></span>
          <div class="de-clock-time"></div>
        </div>
      </div>
    </div>`;

  // el <section> que envuelve Ubicación + Horario (secAddr está dentro)
  const bloqueUbicacion = document.getElementById("secAddr")?.parentElement;
  if (!bloqueUbicacion) return;
  if (!sec) {
    sec = document.createElement("section");
    sec.id = "secDiasEspeciales";
    sec.className = "de-banner";
  }
  // siempre justo arriba de Ubicación y Horario
  if (sec.nextElementSibling !== bloqueUbicacion) bloqueUbicacion.before(sec);
  if (sec.dataset.sig !== html) {
    sec.innerHTML = html;
    sec.dataset.sig = html;
  }
  // Horario real de ese día (misma fuente que la sección de horarios)
  const horarioNorm = normalizeSchedule(biz.horario_atencion);
  const idxDia = DE_KEYS.indexOf(k); // DE_KEYS y DAY_KEYS tienen el mismo orden (lunes..domingo)
  iniciarRelojDiaEspecial(horarioNorm[idxDia], offset);
}
// ═══════════ BANNER CUMPLEAÑOS ═══════════
const BC_MESES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];
const BC_CSS = `
  .bc-banner{position:relative;margin-bottom:56px;border-radius:30px;animation:bcIn .6s cubic-bezier(.22,.85,.32,1) both;}
  @keyframes bcIn{from{opacity:0;transform:translateY(14px);}to{opacity:1;transform:none;}}
  .bc-inner{position:relative;overflow:hidden;border-radius:30px;padding:28px 24px;display:flex;flex-direction:column;gap:22px;
    background:radial-gradient(120% 140% at 0% 0%,rgba(var(--dr),var(--dg),var(--db),.28),#0b0b0d 60%);
    border:1px solid rgba(var(--dr),var(--dg),var(--db),.4);
    box-shadow:0 24px 50px -24px rgba(0,0,0,.8),0 0 50px -20px rgba(var(--dr),var(--dg),var(--db),.45);}
  .bc-glow{position:absolute;top:-90px;right:-60px;width:300px;height:300px;border-radius:50%;
    background:radial-gradient(circle,rgba(var(--dr),var(--dg),var(--db),.35),transparent 70%);filter:blur(14px);pointer-events:none;}
  .bc-cake{position:absolute;right:18px;bottom:-14px;font-size:92px;opacity:.07;pointer-events:none;transform:rotate(-12deg);user-select:none;}
  .bc-copy,.bc-form{position:relative;z-index:2;}
  .bc-copy{display:flex;flex-direction:column;align-items:flex-start;gap:10px;max-width:520px;}
  .bc-tag{display:inline-flex;align-items:center;gap:8px;padding:5px 13px;border-radius:999px;font-size:10.5px;font-weight:800;
    letter-spacing:.2em;text-transform:uppercase;color:#fff;background:rgba(var(--dr),var(--dg),var(--db),.18);border:1px solid rgba(var(--dr),var(--dg),var(--db),.5);}
  .bc-title{margin:0;font-size:clamp(22px,4.4vw,34px);font-weight:900;line-height:1.1;letter-spacing:-.02em;color:#fff;}
  .bc-text{margin:0;font-size:14px;line-height:1.6;color:#c4c4cc;}
  .bc-perk{font-size:12px;font-weight:700;color:rgb(var(--dr),var(--dg),var(--db));letter-spacing:.04em;}
  .bc-box{padding:18px;border-radius:20px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.1);
    -webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);}
  .bc-label{display:block;font-size:11px;color:#9c9ca3;margin-bottom:6px;text-transform:uppercase;letter-spacing:.06em;}
  .bc-input{width:100%;padding:12px 14px;border-radius:12px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.05);
    color:#fff;font-size:14px;box-sizing:border-box;font-family:inherit;color-scheme:dark;margin-bottom:12px;}
  .bc-input:focus{outline:none;border-color:rgba(var(--dr),var(--dg),var(--db),.7);}
  .bc-btn{width:100%;padding:13px;border:none;border-radius:14px;font-weight:800;font-size:13.5px;color:#fff;cursor:pointer;
    background:var(--brand-grad,linear-gradient(135deg,rgb(var(--dr),var(--dg),var(--db)),rgba(var(--dr),var(--dg),var(--db),.7)));
    box-shadow:0 10px 24px -8px rgba(var(--dr),var(--dg),var(--db),.55);transition:transform .18s ease,filter .18s ease;}
  .bc-btn:hover{transform:translateY(-2px);filter:brightness(1.07);}
  .bc-btn:disabled{opacity:.6;cursor:default;transform:none;}
  .bc-link{background:none;border:none;padding:0;margin-top:10px;font-size:12.5px;font-weight:700;color:#d4d4d8;cursor:pointer;text-decoration:underline;}
  .bc-err{display:none;font-size:12px;color:#ff6b6b;margin:-4px 0 10px;}
  .bc-date-big{font-size:26px;font-weight:900;color:#fff;line-height:1.1;}
  .bc-days{margin-top:6px;font-size:12.5px;font-weight:700;color:rgb(var(--dr),var(--dg),var(--db));}
  .bc-ok{font-size:11px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#4ade80;margin-bottom:8px;}
  .bc-note{margin:0 0 12px;font-size:13px;line-height:1.5;color:#c4c4cc;}
  .bc-wa{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;padding:12px 14px;border-radius:14px;font-weight:800;font-size:13px;color:#fff;text-decoration:none;box-sizing:border-box;background:#25D366;box-shadow:0 10px 24px -8px rgba(37,211,102,.55);transition:transform .18s ease,filter .18s ease;}
  .bc-wa:hover{transform:translateY(-2px);filter:brightness(1.06);}
  .bc-wa i{font-size:16px;}
  @media (min-width:900px){
    .bc-inner{flex-direction:row;align-items:center;justify-content:space-between;padding:34px 40px;gap:40px;}
    .bc-form{width:340px;flex-shrink:0;}
  }
`;

const _CUMPLE_VACIO = (uid = null) => ({
  uid,
  loaded: false,
  fnac: "",
  guardado: false,
  editando: false,
  desbloqueoMs: 0,
});
let _cumple = _CUMPLE_VACIO();

function _bcFmt(fnac) {
  const [d, m] = String(fnac || "")
    .split("/")
    .map(Number);
  return d && m ? `${d} de ${BC_MESES[m - 1]}` : "";
}
function _bcDias(fnac) {
  const [d, m] = String(fnac || "")
    .split("/")
    .map(Number);
  if (!d || !m) return null;
  const [y, mo, da] = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Lima",
  })
    .format(new Date())
    .split("-")
    .map(Number);
  const hoy = Date.UTC(y, mo - 1, da);
  let prox = Date.UTC(y, m - 1, d);
  if (prox < hoy) prox = Date.UTC(y + 1, m - 1, d);
  return Math.round((prox - hoy) / 864e5);
}

async function cargarCumpleUsuario(uid) {
  _cumple = _CUMPLE_VACIO(uid);
  try {
    const c = await getDoc(
      tiendaSubDoc(_params.localidad, "tiendas", _params.id, "cumpleanos", uid),
    );
    if (c.exists()) {
      const d = c.data();
      _cumple.fnac = d.fecha_nac || "";
      _cumple.guardado = !!_cumple.fnac;
      const reg = d.registrado_en?.toMillis?.();
      _cumple.desbloqueoMs =
        d.desbloqueo_en?.toMillis?.() ?? (reg ? reg + 365 * 864e5 : Infinity); // docs viejos sin campo
    }
  } catch (e) {
    console.warn("Cumpleaños:", e.message);
  }
  _cumple.loaded = true;
}

async function guardarCumple(btn) {
  const uid = auth.currentUser?.uid;
  if (!uid) return openLoginPromptModal();
  const errEl = document.getElementById("bcErr");
  const setErr = (m) => {
    if (errEl) {
      errEl.textContent = m;
      errEl.style.display = m ? "block" : "none";
    }
  };

  const fnac = _inputToFnac(document.getElementById("bcFecha")?.value);
  const [d, m, y] = fnac.split("/").map(Number);
  if (!d || !m || !y || y < 1900 || new Date(y, m - 1, d) > new Date())
    return setErr("Elige una fecha de nacimiento válida");

  setErr("");
  btn.disabled = true;
  btn.textContent = "Guardando…";
  try {
    const r = await cf("guardarCumpleanos", {
      localidad: _params.localidad,
      id: _params.id,
      fecha_nac: fnac,
    });
    _cumple = {
      uid,
      loaded: true,
      fnac,
      guardado: true,
      editando: false,
      desbloqueoMs: r.desbloqueo_ms,
    };
    showToast("¡Cumpleaños registrado! 🎂");
    renderBannerCumple(_bizRef);
  } catch (e) {
    console.error("Guardar cumpleaños:", e);
    btn.disabled = false;
    btn.textContent = _cumple.editando
      ? "Actualizar fecha"
      : "Guardar mi cumpleaños";
    setErr(_msgErr(e, "No se pudo guardar, intenta de nuevo"));
  }
}

// Abre WhatsApp del negocio pidiendo cambiar la fecha de cumpleaños (incluye el ID del usuario)
function urlWhatsappCumple() {
  let num = String(_waNumeroNegocio || "").replace(/\D/g, "");
  if (!num) return null;
  if (num.length === 9) num = "51" + num; // Perú
  const uid = auth.currentUser?.uid || "";
  const nombre =
    _reviewUserNameCache[uid] || auth.currentUser?.displayName || "";
  const msg =
    `Hola ${_bizNombre || ""}, soy ${nombre}.\n` +
    `Mi ID de usuario es: ${uid}\n` +
    `Quiero cambiar mi fecha de cumpleaños (actualmente ${_bcFmt(_cumple.fnac)}).\n` +
    `Motivo del cambio: `;
  return `https://wa.me/${num}?text=${encodeURIComponent(msg)}`;
}

function renderBannerCumple(biz) {
  if (!biz) return;
  let sec = document.getElementById("secBannerCumple");
  const cfg = biz.banner_cumpleanos;
  if (cfg?.activo !== true) {
    sec?.remove();
    return;
  }

  const reviews = document.getElementById("secReviews");
  if (!reviews) return;

  if (!document.getElementById("bcStyle")) {
    const st = document.createElement("style");
    st.id = "bcStyle";
    st.textContent = BC_CSS;
    document.head.appendChild(st);
  }

  const user = auth.currentUser;
  if (!user && _cumple.uid) _cumple = _CUMPLE_VACIO();
  if (user && _cumple.uid !== user.uid) {
    cargarCumpleUsuario(user.uid).then(() => renderBannerCumple(_bizRef));
  }

  const hiper = escapeHtml(
    String(cfg.hipertitulo || "").trim() || "Tu día especial",
  );
  const titulo = escapeHtml(
    String(cfg.titulo || "").trim() || "Celebra tu cumpleaños con nosotros",
  );
  const texto = escapeHtml(
    String(cfg.texto || "").trim() ||
    "Registra tu fecha de nacimiento y recibe descuentos, promociones o canjes en tu día.",
  );
  const perk = escapeHtml(String(cfg.beneficio || "").trim());

  const negocio = escapeHtml(_bizNombre || "el negocio");
  let caja;
  if (!user) {
    caja = `<p class="bc-note">Inicia sesión para registrar tu fecha de nacimiento y recibir tus sorpresas de cumpleaños.</p>
      <button type="button" class="bc-btn" data-bc="login">Iniciar sesión</button>`;
  } else if (!_cumple.loaded) {
    caja = `<p class="bc-note">Cargando…</p>`;
  } else if (_cumple.guardado && !_cumple.editando) {
    const dias = _bcDias(_cumple.fnac);
    const aviso =
      dias === 0
        ? "🎉 ¡Hoy es tu cumpleaños!"
        : dias === 1
          ? "Falta 1 día"
          : `Faltan ${dias} días`;
    const puedeCambiar = Date.now() >= _cumple.desbloqueoMs;
    const waUrl = puedeCambiar ? null : urlWhatsappCumple();
    const pie = puedeCambiar
      ? `<button type="button" class="bc-link" data-bc="editar">Cambiar fecha</button>`
      : waUrl
        ? `<p class="bc-note" style="margin:10px 0 8px;font-size:12px">🔒 Tu fecha ya está registrada y no se puede cambiar desde aquí.</p>
           <a class="bc-wa" href="${escapeHtml(waUrl)}" target="_blank" rel="noopener"><i class="fa-brands fa-whatsapp"></i> Conversa con ${negocio} para cambiarla</a>`
        : `<p class="bc-note" style="margin:10px 0 0;font-size:12px">🔒 Para cambiar tu fecha de cumpleaños habla con <b>${negocio}</b>.</p>`;
    caja = `<div class="bc-ok">✓ Registrado</div>
      <div class="bc-date-big">${escapeHtml(_bcFmt(_cumple.fnac))}</div>
      <div class="bc-days">${aviso}</div>
      ${pie}`;
  } else {
    const hoy = new Date().toISOString().slice(0, 10);
    caja = `<label class="bc-label" for="bcFecha">Fecha de nacimiento</label>
      <input class="bc-input" id="bcFecha" type="date" max="${hoy}" value="${_cumple.editando ? _fnacToInput(_cumple.fnac) : ""}">
      <p class="bc-err" id="bcErr"></p>
      <button type="button" class="bc-btn" data-bc="guardar">${_cumple.editando ? "Actualizar fecha" : "Guardar mi cumpleaños"}</button>
      ${_cumple.editando ? `<button type="button" class="bc-link" data-bc="cancelar">Cancelar</button>` : ""}`;
  }

  const html = `
    <div class="bc-inner">
      <div class="bc-glow"></div><div class="bc-cake">🎂</div>
      <div class="bc-copy">
        <span class="bc-tag">🎂 ${hiper}</span>
        <h2 class="bc-title">${titulo}</h2>
        <p class="bc-text">${texto}</p>
        ${perk ? `<span class="bc-perk">${perk}</span>` : ""}
      </div>
      <div class="bc-form"><div class="bc-box">${caja}</div></div>
    </div>`;

  if (!sec) {
    sec = document.createElement("section");
    sec.id = "secBannerCumple";
    sec.className = "bc-banner";
    sec.addEventListener("click", (e) => {
      const b = e.target.closest("[data-bc]");
      if (!b) return;
      const a = b.dataset.bc;
      if (a === "login") openLoginPromptModal();
      else if (a === "guardar") guardarCumple(b);
      else if (a === "editar") {
        _cumple.editando = true;
        renderBannerCumple(_bizRef);
      } else if (a === "cancelar") {
        _cumple.editando = false;
        renderBannerCumple(_bizRef);
      }
    });
  }
  if (
    sec.parentElement !== reviews.parentElement ||
    sec.previousElementSibling !== reviews
  )
    reviews.after(sec);
  if (sec.dataset.sig !== html) {
    sec.innerHTML = html;
    sec.dataset.sig = html;
  }
}
// ═══════════ BANNER "INSTALAR COMO APP" ═══════════
let _deferredInstall = null;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  _deferredInstall = e;
});
window.addEventListener("appinstalled", () => {
  _deferredInstall = null;
  document.getElementById("secInstalarApp")?.remove();
  showToast("¡App instalada! 🎉");
});

const INSTALL_CSS = `
  .ia-banner{position:relative;margin-bottom:56px;border-radius:30px;animation:iaIn .6s cubic-bezier(.22,.85,.32,1) both;}
  @keyframes iaIn{from{opacity:0;transform:translateY(14px);}to{opacity:1;transform:none;}}
  .ia-inner{position:relative;overflow:hidden;border-radius:30px;padding:26px 24px;display:flex;flex-direction:column;gap:20px;
    background:radial-gradient(120% 160% at 100% 0%,rgba(var(--dr),var(--dg),var(--db),.3),#0b0b0d 62%);
    border:1px solid rgba(var(--dr),var(--dg),var(--db),.4);
    box-shadow:0 24px 50px -24px rgba(0,0,0,.8),0 0 50px -20px rgba(var(--dr),var(--dg),var(--db),.45);}
  .ia-glow{position:absolute;top:-80px;left:-50px;width:280px;height:280px;border-radius:50%;
    background:radial-gradient(circle,rgba(var(--dr),var(--dg),var(--db),.3),transparent 70%);filter:blur(14px);pointer-events:none;}
  .ia-inner::after{content:"";position:absolute;top:0;left:-60%;width:30%;height:100%;
    background:linear-gradient(100deg,transparent,rgba(255,255,255,.07),transparent);
    transform:skewX(-20deg);animation:iaShine 6s ease-in-out 1s infinite;pointer-events:none;}
  @keyframes iaShine{0%{left:-60%;}55%,100%{left:140%;}}
  .ia-left{position:relative;z-index:2;display:flex;align-items:center;gap:16px;min-width:0;}
  .ia-icon{width:68px;height:68px;border-radius:20px;flex-shrink:0;overflow:hidden;display:flex;align-items:center;justify-content:center;
    font-size:28px;font-weight:900;color:#fff;background:#111;
    border:1.5px solid rgba(var(--dr),var(--dg),var(--db),.6);
    box-shadow:0 10px 26px -8px rgba(var(--dr),var(--dg),var(--db),.6);}
  .ia-icon img{width:100%;height:100%;object-fit:cover;display:block;}
  .ia-copy{min-width:0;}
  .ia-tag{display:inline-block;padding:4px 11px;border-radius:999px;font-size:10px;font-weight:800;letter-spacing:.2em;text-transform:uppercase;color:#fff;
    background:rgba(var(--dr),var(--dg),var(--db),.2);border:1px solid rgba(var(--dr),var(--dg),var(--db),.5);margin-bottom:8px;}
  .ia-title{margin:0 0 4px;font-size:clamp(20px,4vw,28px);font-weight:900;line-height:1.1;letter-spacing:-.02em;color:#fff;}
  .ia-text{margin:0;font-size:13.5px;line-height:1.55;color:#c4c4cc;}
  .ia-right{position:relative;z-index:2;display:flex;flex-direction:column;gap:12px;}
  .ia-btn{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;padding:14px 22px;border:none;border-radius:16px;
    font-weight:800;font-size:14px;color:#fff;cursor:pointer;
    background:var(--brand-grad,linear-gradient(135deg,rgb(var(--dr),var(--dg),var(--db)),rgba(var(--dr),var(--dg),var(--db),.7)));
    box-shadow:0 12px 28px -8px rgba(var(--dr),var(--dg),var(--db),.6);transition:transform .18s ease,filter .18s ease;}
  .ia-btn:hover{transform:translateY(-2px);filter:brightness(1.07);}
  .ia-btn:active{transform:scale(.97);}
  .ia-steps{display:none;margin:0;padding:14px 16px;list-style:none;border-radius:16px;
    background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);font-size:13px;line-height:1.5;color:#e4e4e7;}
  .ia-steps.open{display:block;animation:iaIn .35s ease both;}
  .ia-steps li{display:flex;gap:10px;align-items:flex-start;padding:5px 0;}
  .ia-steps li b{flex-shrink:0;width:22px;height:22px;border-radius:50%;display:flex;align-items:center;justify-content:center;
    font-size:11.5px;color:#fff;background:rgb(var(--dr),var(--dg),var(--db));}
  @media (min-width:900px){
    .ia-inner{flex-direction:row;align-items:center;justify-content:space-between;padding:30px 40px;gap:40px;}
    .ia-right{width:300px;flex-shrink:0;}
  }
  @media (prefers-reduced-motion:reduce){.ia-inner::after{animation:none;}}
`;

function renderInstallBanner() {
  if (document.getElementById("secInstalarApp")) return;

  // Ya está instalada como app → no mostrar
  const instalada =
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true;
  if (instalada) return;

  const ua = navigator.userAgent;
  const esIOS =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

  if (!document.getElementById("iaStyle")) {
    const st = document.createElement("style");
    st.id = "iaStyle";
    st.textContent = INSTALL_CSS;
    document.head.appendChild(st);
  }

  const nombre = escapeHtml(_bizNombre || "este negocio");
  const icono = _bizLogoUrl
    ? `<img src="${escapeHtml(logoSrc())}" alt="" onerror="this.remove()">`
    : escapeHtml((_bizNombre || "?").trim().charAt(0).toUpperCase());

  const pasos = esIOS
    ? `<li><b>1</b><span>Toca el botón <strong>Compartir</strong> (el cuadrado con la flecha) en Safari.</span></li>
       <li><b>2</b><span>Elige <strong>"Añadir a pantalla de inicio"</strong>.</span></li>
       <li><b>3</b><span>Confirma con <strong>"Añadir"</strong> y listo.</span></li>`
    : `<li><b>1</b><span>Abre el menú del navegador (⋮).</span></li>
       <li><b>2</b><span>Elige <strong>"Instalar app"</strong> o <strong>"Añadir a pantalla de inicio"</strong>.</span></li>`;

  const sec = document.createElement("section");
  sec.id = "secInstalarApp";
  sec.className = "ia-banner";
  sec.innerHTML = `
    <div class="ia-inner">
      <div class="ia-glow"></div>
      <div class="ia-left">
        <div class="ia-icon">${icono}</div>
        <div class="ia-copy">
          <span class="ia-tag">Acceso directo</span>
          <h2 class="ia-title">Lleva ${nombre} en tu dispositivo</h2>
          <p class="ia-text">Instálalo como app en un toque: sin tiendas, sin descargas pesadas. Promos, pedidos y tu tarjeta siempre a la mano.</p>
        </div>
      </div>
      <div class="ia-right">
        <button type="button" class="ia-btn" id="iaBtn">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 3v12m0 0l-4-4m4 4l4-4M5 21h14"/>
          </svg>
          <span>Instalar acceso directo</span>
        </button>
        <ol class="ia-steps" id="iaSteps">${pasos}</ol>
      </div>
    </div>`;

  sec.querySelector("#iaBtn").addEventListener("click", async () => {
    // Android / Chrome / Edge: diálogo nativo
    if (_deferredInstall) {
      _deferredInstall.prompt();
      try {
        const { outcome } = await _deferredInstall.userChoice;
        if (outcome === "accepted") showToast("Instalando… 🎉");
      } catch { }
      _deferredInstall = null;
      return;
    }
    // iOS u otros navegadores: mostrar instrucciones
    sec.querySelector("#iaSteps").classList.toggle("open");
  });

  const anchor = document.getElementById("secCtaExplore");
  if (anchor) anchor.before(sec);
  else document.getElementById("mainContent")?.appendChild(sec);
}
setupHoverCarousel("catalogoCarouselWrap", "catalogoList");
setupHoverCarousel("promoCarouselWrap", "promoCarousel");
// ═══════════════════════════════════════════════════════════════
//  PANEL DE USUARIO (dominio propio) + ANIMACIÓN "VOLAR AL CARRITO"
// ═══════════════════════════════════════════════════════════════
let _siguiendoNegocio = false;
let _lastBuyOrigin = null;
let _upState = null;
let _upKeyBound = false;
let _upEditando = false;
const UP_BATCH = 8; // pedidos por página
let _followChecked = false;
const UP_TTL = 60000; // cache del panel (ms)

const USER_PANEL_CSS = `
  .wl-user-clickable{cursor:pointer;-webkit-tap-highlight-color:transparent;}
  .wl-user-clickable .wl-user-avatar{transition:box-shadow .2s ease,transform .15s ease;}
  .wl-user-clickable:hover .wl-user-avatar{box-shadow:0 0 0 3px rgba(var(--dr),var(--dg),var(--db),.35);}
  .wl-user-clickable:active .wl-user-avatar{transform:scale(.94);}

  .up-overlay{position:fixed;top:0;right:0;bottom:0;left:0;z-index:10009;background:rgba(3,3,3,.62);display:flex;align-items:flex-end;justify-content:center;opacity:0;visibility:hidden;transition:opacity .28s ease,visibility .28s ease;}
  .up-overlay.open{opacity:1;visibility:visible;}
  .up-box{position:relative;width:100%;max-width:520px;max-height:88vh;max-height:88dvh;display:flex;flex-direction:column;background:#0b0b0d;border:1px solid rgba(var(--dr),var(--dg),var(--db),.3);border-bottom:none;border-radius:26px 26px 0 0;transform:translate3d(0,100%,0);transition:transform .42s cubic-bezier(.22,.85,.32,1);will-change:transform;box-shadow:0 -25px 60px -14px rgba(0,0,0,.7),0 0 40px -12px rgba(var(--dr),var(--dg),var(--db),.3);}
  .up-overlay.open .up-box{transform:translate3d(0,0,0);}
  .up-handle{width:40px;height:4px;border-radius:999px;background:rgba(255,255,255,.22);margin:10px auto 0;flex-shrink:0;}
  .up-close{position:absolute;top:12px;right:14px;z-index:2;width:34px;height:34px;border:none;border-radius:50%;background:rgba(255,255,255,.08);color:#fff;font-size:14px;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:background .2s ease;}
  .up-close:hover{background:rgba(255,255,255,.16);}
  .up-scroll{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding:18px 20px calc(26px + env(safe-area-inset-bottom,0px));}
  .up-head{display:flex;align-items:center;gap:14px;margin:0 36px 20px 0;}
  .up-avatar{position:relative;width:60px;height:60px;border-radius:50%;flex-shrink:0;overflow:hidden;display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:800;color:#fff;background:linear-gradient(135deg,rgba(var(--dr),var(--dg),var(--db),.9),rgba(var(--dr),var(--dg),var(--db),.4));border:2px solid rgba(var(--dr),var(--dg),var(--db),.55);}
  .up-avatar img{position:absolute;top:0;left:0;width:100%;height:100%;object-fit:cover;}
  .up-head-txt{min-width:0;}
  .up-name{font-size:17px;font-weight:800;color:#fff;line-height:1.25;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
  .up-sub{font-size:12px;color:#9c9ca3;margin-top:3px;line-height:1.35;}
  .up-sec{margin-bottom:24px;}
  .up-sec-top{display:flex;align-items:center;justify-content:space-between;}
  .up-sec-title{font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:rgba(var(--dr),var(--dg),var(--db),.95);margin:0 0 12px;}
  .up-link{background:none;border:none;padding:0 0 12px;font-size:12.5px;font-weight:700;color:#fff;cursor:pointer;opacity:.85;}
  .up-row{display:flex;justify-content:space-between;gap:12px;padding:11px 0;border-bottom:1px solid rgba(255,255,255,.06);font-size:13.5px;}
  .up-row:last-child{border-bottom:none;}
  .up-label{color:#9c9ca3;flex-shrink:0;}
  .up-val{color:#fff;font-weight:600;text-align:right;overflow-wrap:anywhere;}
  .up-empty{font-size:13px;color:#9c9ca3;text-align:center;padding:18px 0;}
  .up-tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:14px;}
  .up-tile{padding:12px 6px;border-radius:14px;text-align:center;background:rgba(var(--dr),var(--dg),var(--db),.1);border:1px solid rgba(var(--dr),var(--dg),var(--db),.28);}
  .up-tile b{display:block;font-size:15px;font-weight:800;color:#fff;line-height:1.2;}
  .up-tile span{display:block;font-size:10px;color:#9c9ca3;margin-top:3px;text-transform:uppercase;letter-spacing:.05em;}
  .up-order{border-radius:16px;margin-bottom:8px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07);overflow:hidden;}
  .up-order-head{width:100%;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:13px 14px;background:none;border:none;color:inherit;text-align:left;cursor:pointer;font-family:inherit;}
  .up-order-date{font-size:13px;font-weight:700;color:#fff;}
  .up-order-sub{font-size:11.5px;color:#9c9ca3;margin-top:4px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;}
  .up-chip{padding:2px 8px;border-radius:999px;font-size:10.5px;font-weight:700;color:#fff;background:rgba(var(--dr),var(--dg),var(--db),.25);border:1px solid rgba(var(--dr),var(--dg),var(--db),.5);}
  .up-order-right{text-align:right;flex-shrink:0;}
  .up-order-total{font-size:14px;font-weight:800;color:#fff;}
  .up-order-pts{font-size:11px;font-weight:700;color:#4ade80;margin-top:3px;}
  .up-order-body{display:none;padding:4px 14px 12px;border-top:1px solid rgba(255,255,255,.06);}
  .up-order.open .up-order-body{display:block;animation:upFade .25s ease;}
  .up-item{display:flex;gap:8px;padding:8px 0;font-size:12.5px;color:#d4d4d8;}
  .up-item-n{color:#9c9ca3;font-weight:700;flex-shrink:0;}
  .up-item-name{flex:1;min-width:0;}
  .up-item-sub{font-weight:700;color:#fff;flex-shrink:0;}
  @keyframes upFade{from{opacity:0;transform:translateY(-4px);}to{opacity:1;transform:none;}}
  .up-btn{width:100%;padding:13px;border:none;border-radius:14px;font-weight:700;font-size:13.5px;color:#fff;cursor:pointer;background:linear-gradient(135deg,rgb(var(--dr),var(--dg),var(--db)),rgba(var(--dr),var(--dg),var(--db),.7));}
  .up-btn:disabled{opacity:.6;cursor:default;}
  .up-btn-ghost{width:100%;padding:12px;margin-top:8px;border-radius:14px;font-weight:600;font-size:13px;color:#d4d4d8;cursor:pointer;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1);}
  .up-more{margin-top:6px;}
  .up-cta{text-align:center;padding:22px 18px;border-radius:18px;background:rgba(var(--dr),var(--dg),var(--db),.08);border:1px solid rgba(var(--dr),var(--dg),var(--db),.25);}
  .up-cta-ico{font-size:30px;margin-bottom:8px;}
  .up-cta p{font-size:13.5px;line-height:1.55;color:#c8c8cf;margin:0 0 16px;}
  .up-field{display:block;margin-bottom:12px;}
  .up-field span{display:block;font-size:11px;color:#9c9ca3;margin-bottom:5px;text-transform:uppercase;letter-spacing:.06em;}
  .up-input{width:100%;padding:12px 14px;border-radius:12px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.04);color:#fff;font-size:14px;box-sizing:border-box;font-family:inherit;color-scheme:dark;}
  .up-input:focus{outline:none;border-color:rgba(var(--dr),var(--dg),var(--db),.6);}
  .up-error{display:none;font-size:12px;color:#ff6b6b;margin:0 0 10px;}
  .up-skel{border-radius:16px;margin-bottom:12px;background:rgba(255,255,255,.05);animation:upPulse 1.2s ease-in-out infinite;}
  @keyframes upPulse{0%,100%{opacity:.5;}50%{opacity:1;}}

  @media (min-width:1024px){
    .up-overlay{align-items:stretch;justify-content:flex-end;}
    .up-box{max-width:420px;max-height:none;height:100%;border-bottom:1px solid rgba(var(--dr),var(--dg),var(--db),.3);border-right:none;border-radius:24px 0 0 24px;transform:translate3d(100%,0,0);box-shadow:-25px 0 60px -14px rgba(0,0,0,.7),0 0 40px -12px rgba(var(--dr),var(--dg),var(--db),.3);}
    .up-handle{display:none;}
    .up-close{top:16px;}
    .up-scroll{padding-top:24px;}
  }
  `;

function injectUserPanelStyles() {
  if (document.getElementById("userPanelStyle")) return;
  const st = document.createElement("style");
  st.id = "userPanelStyle";
  st.textContent = USER_PANEL_CSS;
  document.head.appendChild(st);
}

// ── utilidades ──
function _edadExacta(fnac) {
  const [d, m, y] = String(fnac || "")
    .split("/")
    .map(Number);
  if (!d || !m || !y) return null;
  const h = new Date();
  let e = h.getFullYear() - y;
  if (h.getMonth() + 1 < m || (h.getMonth() + 1 === m && h.getDate() < d)) e--;
  return e >= 0 && e < 120 ? e : null;
}
const _fmtSoles = (n) => `S/ ${(Number(n) || 0).toFixed(2)}`;
function _fmtFecha(ts, conHora) {
  const d = ts?.toDate ? ts.toDate() : null;
  if (!d) return "—";
  const f = d.toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  if (!conHora) return f;
  return `${f} · ${d.toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" })}`;
}
const _fnacToInput = (f) => {
  const [d, m, y] = String(f || "").split("/");
  return d && m && y
    ? `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`
    : "";
};
const _inputToFnac = (v) => {
  const [y, m, d] = String(v || "").split("-");
  return y && m && d ? `${d}/${m}/${y}` : "";
};
async function esperarFollowReady(ms = 4000) {
  const t = Date.now();
  while (!_followChecked && Date.now() - t < ms) {
    await new Promise((r) => setTimeout(r, 120));
  }
}

// ── estructura del panel ──
function ensureUserPanel() {
  injectUserPanelStyles();
  if (!document.getElementById("paStyle")) {
    const s = document.createElement("style");
    s.id = "paStyle";
    s.textContent = PEDIDOS_ACTIVOS_CSS;
    document.head.appendChild(s);
  }
  let ov = document.getElementById("userPanel");
  if (ov) return ov;

  ov = document.createElement("div");
  ov.id = "userPanel";
  ov.className = "up-overlay";
  ov.innerHTML = `
      <div class="up-box">
        <div class="up-handle"></div>
        <button class="up-close" id="upClose" type="button" aria-label="Cerrar">✕</button>
        <div class="up-scroll" id="upScroll"></div>
      </div>`;
  document.body.appendChild(ov);

  ov.querySelector("#upClose").addEventListener("click", cerrarUserPanel);

  ov.addEventListener("click", (e) => {
    if (e.target === ov) return cerrarUserPanel();
    const el = e.target.closest("[data-act]");
    if (!el) return;
    switch (el.dataset.act) {
      case "editar":
        _upEditando = true;
        pintarUserPanel();
        break;
      case "cancelar":
        _upEditando = false;
        pintarUserPanel();
        break;
      case "guardar":
        guardarDatosUserPanel(el);
        break;
      case "orden": {
        const o = el.closest(".up-order");
        const abierto = o.classList.toggle("open");
        el.setAttribute("aria-expanded", abierto);
        break;
      }
      case "mas":
        cargarMasPedidosUserPanel(el);
        break;
      case "seguir":
        cerrarUserPanel();
        document.getElementById("followBtn")?.click();
        break;
      case "pv-filtro":
        if (!_upState) break;
        _upState.pvFiltro = el.dataset.f;
        _upState.pvVisibles = PV_BATCH;
        _upRepintarVivos();
        break;
      case "pv-mas":
        if (!_upState) break;
        _upState.pvVisibles = (_upState.pvVisibles || PV_BATCH) + PV_BATCH;
        _upRepintarVivos();
        break;
    }
  });

  if (!_upKeyBound) {
    _upKeyBound = true;
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && ov.classList.contains("open"))
        cerrarUserPanel();
    });
  }
  return ov;
}
function refrescarUserPanelSiAbierto() {
  const ov = document.getElementById("userPanel");
  if (!ov?.classList.contains("open") || !auth.currentUser) return;
  cargarUserPanel(auth.currentUser.uid)
    .then(pintarUserPanel)
    .catch((e) => console.warn("Refresco panel:", e.message));
}
function cerrarUserPanel() {
  document.getElementById("userPanel")?.classList.remove("open");
  document.body.style.overflow = "";
  _upEditando = false;
}

async function abrirUserPanel() {
  if (!_esDominioPersonalizado) return;
  const user = auth.currentUser;
  if (!user) {
    openLoginPromptModal();
    return;
  }
  const ov = ensureUserPanel();
  _upEditando = false;

  const sc = ov.querySelector("#upScroll");
  sc.scrollTop = 0;
  pintarUserPanelSkeleton(sc, user);

  ov.classList.remove("open");
  void ov.offsetHeight;
  requestAnimationFrame(() =>
    requestAnimationFrame(() => ov.classList.add("open")),
  );
  document.body.style.overflow = "hidden";

  try {
    await cargarUserPanel(user.uid);
  } catch (e) {
    console.warn("Panel de usuario:", e.message);
  }
  if (!ov.classList.contains("open") || auth.currentUser?.uid !== user.uid)
    return;
  pintarUserPanel();
}

// ── datos (pocas lecturas: perfil 1 + cliente 1 + 8 pedidos + 1 agregado, cacheado 60s) ──
async function traerPedidosUserPanel(st) {
  const { localidad, id } = _params;
  const cond = [orderBy("fecha", "desc")];
  if (st.lastDoc) cond.push(startAfter(st.lastDoc));
  cond.push(limit(UP_BATCH));
  const snap = await getDocs(
    query(clienteHistorialCol(localidad, id, st.uid), ...cond),
  );
  snap.forEach((d) => st.orders.push({ id: d.id, ...d.data() }));
  st.lastDoc = snap.docs[snap.docs.length - 1] || st.lastDoc;
  st.hayMas = snap.docs.length === UP_BATCH;
}
const PV_DIAS = 3; // días hacia atrás
const PV_MAX = 10; // máximo de pedidos

async function traerPedidosVivosUserPanel(st) {
  const { localidad, id } = _params;
  st.pvError = false;
  try {
    const snap = await getDocs(
      query(
        tiendaSubCol(localidad, "tiendas", id, "pedidos"),
        where("cliente.id_cliente", "==", st.uid),
        limit(100),
      ),
    );
    const desde = Date.now() - PV_DIAS * 864e5;
    st.pedidosVivos = snap.docs
      .map((d) => {
        const x = d.data();
        return {
          id: d.id,
          est: _paNormalizar(x.estado),
          total: Number(x.total) || 0,
          tipo: x.cliente?.tipo_entrega || "",
          ts: x.timestamp || null,
          fechaTxt: [x.fecha, x.hora].filter(Boolean).join(" · "),
        };
      })
      .filter((p) => !p.ts?.toMillis || p.ts.toMillis() >= desde)
      .sort((a, b) => (b.ts?.toMillis?.() || 0) - (a.ts?.toMillis?.() || 0))
      .slice(0, PV_MAX);
  } catch (e) {
    console.warn("Pedidos recientes:", e.code, e.message);
    st.pedidosVivos = [];
    st.pvError = true;
  }
}
async function traerAgregadoUserPanel(st) {
  try {
    const { localidad, id } = _params;
    const r = await getAggregateFromServer(
      clienteHistorialCol(localidad, id, st.uid),
      { pedidos: count(), gastado: sum("total") },
    );
    const d = r.data();
    st.agg = { pedidos: d.pedidos || 0, gastado: d.gastado || 0 };
  } catch (e) {
    console.warn("Agregado del historial:", e.message);
  }
}

async function cargarUserPanel(uid) {
  await esperarFollowReady();
  const sig = _siguiendoNegocio;

  if (
    _upState &&
    _upState.uid === uid &&
    _upState.sig === sig &&
    Date.now() - _upState.ts < UP_TTL
  ) {
    await traerPedidosVivosUserPanel(_upState).catch(() => { });
    return;
  }

  const st = {
    uid,
    sig,
    raw: {},
    cliente: null,
    pedidosVivos: [],
    ts: Date.now(),
  };
  const tareas = [
    getDoc(data_user_logeado(uid))
      .then((s) => {
        st.raw = s.exists() ? s.data() : {};
      })
      .catch((e) => console.warn("Perfil:", e.message)),
    traerPedidosVivosUserPanel(st).catch((e) =>
      console.warn("Pedidos recientes:", e.code, e.message),
    ),
  ];
  if (sig) {
    const { localidad, id } = _params;
    tareas.push(
      getDoc(tiendaSubDoc(localidad, "tiendas", id, "clientes", uid))
        .then((s) => {
          st.cliente = s.exists() ? s.data() : null;
        })
        .catch((e) => console.warn("Cliente:", e.message)),
    );
  }
  await Promise.all(tareas);
  _upState = st;
}
// ── pintado ──
function _upAvatarHTML(foto, ini) {
  return `<div class="up-avatar">${escapeHtml(ini)}${foto ? `<img src="${escapeHtml(foto)}" alt="" referrerpolicy="no-referrer">` : ""}</div>`;
}
function _upHeaderHTML({ nombre, foto, sub }) {
  const ini = (nombre || "?").trim().charAt(0).toUpperCase() || "?";
  return `<div class="up-head">${_upAvatarHTML(foto, ini)}<div class="up-head-txt"><div class="up-name">${escapeHtml(nombre || "Usuario")}</div><div class="up-sub">${escapeHtml(sub || "")}</div></div></div>`;
}
function _upBindAvatar(sc) {
  const im = sc.querySelector(".up-avatar img");
  if (im) im.addEventListener("error", () => im.remove());
}

function pintarUserPanelSkeleton(sc, user) {
  const p = _userProfileCache[user.uid] || {};
  const nombre =
    `${p.nombre || user.displayName || ""} ${p.apellido || ""}`.trim();
  sc.innerHTML =
    _upHeaderHTML({
      nombre,
      foto: p.foto || user.photoURL || "",
      sub: `Tu cuenta en ${_bizNombre || "este negocio"}`,
    }) +
    `<div class="up-skel" style="height:64px"></div><div class="up-skel" style="height:130px"></div><div class="up-skel" style="height:90px"></div>`;
  _upBindAvatar(sc);
}

function _upDatosHTML(raw, user, edad) {
  const rows = [];
  const add = (l, v) => {
    if (v !== null && v !== undefined && String(v).trim() !== "")
      rows.push(
        `<div class="up-row"><span class="up-label">${l}</span><span class="up-val">${escapeHtml(String(v))}</span></div>`,
      );
  };
  const loc = raw.localida || raw.localidad;
  add("Edad", edad !== null ? `${edad} años` : null);
  add("Fecha de nacimiento", raw.fecha_nac);
  add("Género", raw.genero ? capitalizarPrimeraLetra(raw.genero) : null);
  add("Localidad", loc ? capitalizarPrimeraLetra(loc) : null);
  add("Correo", user.email);
  return `<div class="up-sec"><div class="up-sec-top"><h4 class="up-sec-title">Mis datos</h4><button type="button" class="up-link" data-act="editar">Editar</button></div>${rows.length ? rows.join("") : `<div class="up-empty">Aún no tienes datos completos.</div>`}</div>`;
}

function _upFormHTML(raw) {
  const completo = String(raw.nombre_completo || "")
    .trim()
    .split(" ");
  const nom = String(raw.nombre || raw.nombre_user || completo[0] || "").trim();
  const ape = String(raw.apellido || completo.slice(1).join(" ") || "").trim();
  const hoy = new Date().toISOString().slice(0, 10);
  return `<div class="up-sec">
      <h4 class="up-sec-title">Editar mis datos</h4>
      <label class="up-field"><span>Nombre</span><input class="up-input" id="upEdNombre" type="text" maxlength="40" value="${escapeHtml(nom)}"></label>
      <label class="up-field"><span>Apellido</span><input class="up-input" id="upEdApellido" type="text" maxlength="40" value="${escapeHtml(ape)}"></label>
      <label class="up-field"><span>Fecha de nacimiento</span><input class="up-input" id="upEdFnac" type="date" max="${hoy}" value="${_fnacToInput(raw.fecha_nac)}"></label>
      <p class="up-error" id="upEdError"></p>
      <button type="button" class="up-btn" data-act="guardar">Guardar</button>
      <button type="button" class="up-btn-ghost" data-act="cancelar">Cancelar</button>
    </div>`;
}

function _upTilesHTML(st) {
  const pedidos = st.agg ? st.agg.pedidos : st.orders.length;
  const mas = !st.agg && st.hayMas ? "+" : "";
  const gastado = st.agg
    ? st.agg.gastado
    : st.orders.reduce((s, o) => s + (Number(o.total) || 0), 0);
  const puntos = Number(st.cliente?.puntos ?? _currentPuntos) || 0;
  return `<div class="up-tiles">
      <div class="up-tile"><b>${pedidos}${mas}</b><span>Pedidos</span></div>
      <div class="up-tile"><b>${_fmtSoles(gastado)}</b><span>Total comprado</span></div>
      <div class="up-tile"><b>${puntos}</b><span>Puntos</span></div>
    </div>`;
}

function _upOrderHTML(o) {
  const prods = Array.isArray(o.productos) ? o.productos : [];
  const n = prods.reduce((s, p) => s + (Number(p.cantidad) || 1), 0);
  const pts = Number(o.puntos_ganados) || 0;
  const items = prods
    .map((p) => {
      const cant = Number(p.cantidad) || 1;
      const sub = p.subtotal ?? (Number(p.precio_unitario) || 0) * cant;
      return `<div class="up-item"><span class="up-item-n">${cant}×</span><span class="up-item-name">${escapeHtml(capitalizarPrimeraLetra(p.nombre || "Producto"))}</span><span class="up-item-sub">${_fmtSoles(sub)}</span></div>`;
    })
    .join("");
  return `<div class="up-order">
      <button type="button" class="up-order-head" data-act="orden" aria-expanded="false">
        <div class="up-order-main">
          <div class="up-order-date">${_fmtFecha(o.fecha, true)}</div>
          <div class="up-order-sub">${o.tipo_entrega ? `<span class="up-chip">${escapeHtml(o.tipo_entrega)}</span>` : ""}<span>${n} producto${n !== 1 ? "s" : ""}</span></div>
        </div>
        <div class="up-order-right">
          <div class="up-order-total">${_fmtSoles(o.total)}</div>
          ${pts > 0 ? `<div class="up-order-pts">+${pts} pts</div>` : ""}
        </div>
      </button>
      <div class="up-order-body">${items || `<div class="up-empty">Sin detalle</div>`}</div>
    </div>`;
}

const _upMoreBtnHTML = `<button type="button" class="up-btn-ghost up-more" data-act="mas">Ver más pedidos</button>`;
const PV_BATCH = 5;
const PV_FILTROS = [
  ["todos", "Todos"],
  ["pendiente", "Pendiente"],
  ["pendiente_pago", "Pendiente de pago"],
  ["en_proceso", "En proceso"],
  ["listo", "Listo"],
  ["entregado", "Entregado"],
];
function urlHistorialPedidos() {
  const ruta = rutaNegocio("historial_pedidos", _params.alias || _bizAliasKey);
  if (ruta) return ruta;
  const u = new URL(
    "../../seguimiento/historial_pedidos.html",
    window.location.href,
  );
  u.searchParams.set("id", _params.id);
  u.searchParams.set("localidad", _params.localidad);
  return u.toString();
}

function _upVivosInnerHTML(st) {
  const todos = st.pedidosVivos || [];
  const verTodos = `<a class="up-all-link" data-nav href="${escapeHtml(urlHistorialPedidos())}">Ver todos mis pedidos →</a>`;
  const titulo = `<h4 class="up-sec-title">Mis pedidos</h4>
      <p class="up-sub" style="margin:-6px 0 12px">Últimos ${PV_DIAS} días</p>`;

  if (!todos.length) {
    const msg = st.pvError
      ? "No se pudieron cargar tus pedidos, intenta de nuevo."
      : "No tienes pedidos recientes.";
    return `${titulo}<div class="up-empty">${msg}</div>${verTodos}`;
  }

  const f = st.pvFiltro || "todos";
  const vis = st.pvVisibles || PV_BATCH;
  const lista = f === "todos" ? todos : todos.filter((p) => p.est === f);
  const mostrar = lista.slice(0, vis);
  const restantes = lista.length - mostrar.length;

  const chips = PV_FILTROS.map(([k, label]) => {
    const n =
      k === "todos" ? todos.length : todos.filter((p) => p.est === k).length;
    return `<button type="button" class="pv-chip${f === k ? " active" : ""}${n ? "" : " vacio"}" data-act="pv-filtro" data-f="${k}">${label} (${n})</button>`;
  }).join("");

  const filas = mostrar.length
    ? mostrar
      .map((p) => {
        const e = PA_ESTADOS_TODOS[p.est] || PA_ESTADOS_TODOS.pendiente;
        return `<a class="pa-row" href="${_paUrl(p.id)}" style="--c:${e.color};margin-bottom:8px">
              <span class="pa-dot"></span>
              <div class="pa-main">
                <div class="pa-code">Pedido #${escapeHtml(p.id.slice(0, 6).toUpperCase())}</div>
                <div class="pa-state">${e.label}${p.tipo ? " · " + escapeHtml(p.tipo) : ""}</div>
                <div class="pa-date">🗓️ ${p.ts ? _fmtFecha(p.ts, true) : escapeHtml(p.fechaTxt || "—")}</div>
              </div>
              <div class="pa-total">${_fmtSoles(p.total)}</div>
              <span class="pa-go">Ver →</span>
            </a>`;
      })
      .join("")
    : `<div class="up-empty">No tienes pedidos en este estado.</div>`;

  const mas =
    restantes > 0
      ? `<button type="button" class="up-btn-ghost up-more" data-act="pv-mas">Ver más (${Math.min(PV_BATCH, restantes)} de ${restantes})</button>`
      : "";

  return `${titulo}<div class="pv-chips">${chips}</div>${filas}${mas}${verTodos}`;
}

function _upPedidosVivosHTML(st) {
  return `<div class="up-sec" id="upVivos">${_upVivosInnerHTML(st)}</div>`;
}

function _upRepintarVivos() {
  const el = document.getElementById("upVivos");
  if (el && _upState) el.innerHTML = _upVivosInnerHTML(_upState);
}
function _upPedidosHTML(st) {
  const negocio = escapeHtml(_bizNombre || "este negocio");
  if (!st.sig) {
    return `<div class="up-sec"><h4 class="up-sec-title">Historial de pedidos</h4>
        <div class="up-cta"><div class="up-cta-ico">🛍️</div>
          <p>Sigue a <b>${negocio}</b> para ver tus pedidos, tus puntos y cuánto has comprado.</p>
          <button type="button" class="up-btn" data-act="seguir">Seguir negocio</button>
        </div></div>`;
  }
  return `<div class="up-sec"><h4 class="up-sec-title">Historial de pedidos</h4>
      <div id="upTiles">${_upTilesHTML(st)}</div>
      <div id="upOrders">${st.orders.length ? st.orders.map((o) => _upOrderHTML(o)).join("") : `<div class="up-empty">Todavía no tienes pedidos en ${negocio}.</div>`}</div>
      <div id="upMoreWrap">${st.hayMas ? _upMoreBtnHTML : ""}</div>
    </div>`;
}

function pintarUserPanel() {
  const sc = document.getElementById("upScroll");
  const st = _upState;
  const user = auth.currentUser;
  if (!sc || !st || !user || st.uid !== user.uid) return;
  const raw = st.raw || {};
  const nom = String(raw.nombre || raw.nombre_user || "").trim();
  const ape = String(raw.apellido || "").trim();
  const completo =
    `${nom} ${ape}`.trim() ||
    String(raw.nombre_completo || user.displayName || "").trim();
  const foto = raw.foto || user.photoURL || "";
  const edad = _edadExacta(raw.fecha_nac);
  const sub =
    st.sig && st.cliente?.fecha_inicio
      ? `Cliente de ${_bizNombre || "este negocio"} desde ${_fmtFecha(st.cliente.fecha_inicio)}`
      : `Tu cuenta en ${_bizNombre || "este negocio"}`;

  sc.innerHTML =
    _upHeaderHTML({ nombre: completo, foto, sub }) +
    (_upEditando ? _upFormHTML(raw) : _upDatosHTML(raw, user, edad)) +
    _upPedidosVivosHTML(st);
}
async function cargarMasPedidosUserPanel(btn) {
  const st = _upState;
  if (!st || btn.disabled) return;
  btn.disabled = true;
  btn.textContent = "Cargando…";
  const start = st.orders.length;
  try {
    await traerPedidosUserPanel(st);
  } catch (e) {
    console.warn("Más pedidos:", e.message);
    btn.disabled = false;
    btn.textContent = "Ver más pedidos";
    return;
  }
  document.getElementById("upOrders")?.insertAdjacentHTML(
    "beforeend",
    st.orders
      .slice(start)
      .map((o) => _upOrderHTML(o))
      .join(""),
  );
  const tiles = document.getElementById("upTiles");
  if (tiles) tiles.innerHTML = _upTilesHTML(st);
  const wrap = document.getElementById("upMoreWrap");
  if (wrap) wrap.innerHTML = st.hayMas ? _upMoreBtnHTML : "";
}

async function guardarDatosUserPanel(btn) {
  const uid = auth.currentUser?.uid;
  const st = _upState;
  if (!uid || !st) return;
  const errEl = document.getElementById("upEdError");
  const setErr = (m) => {
    if (!errEl) return;
    errEl.textContent = m;
    errEl.style.display = m ? "block" : "none";
  };

  const nombre = (document.getElementById("upEdNombre")?.value || "").trim();
  const apellido = (
    document.getElementById("upEdApellido")?.value || ""
  ).trim();
  const fnac = _inputToFnac(document.getElementById("upEdFnac")?.value);

  if (nombre.length < 2) return setErr("Escribe tu nombre");
  if (fnac) {
    const [d, m, y] = fnac.split("/").map(Number);
    if (!y || y < 1900 || new Date(y, m - 1, d) > new Date())
      return setErr("Fecha de nacimiento no válida");
  }

  setErr("");
  btn.disabled = true;
  btn.textContent = "Guardando…";
  try {
    const r = await cf("actualizarPerfil", {
      nombre,
      apellido,
      fecha_nac: fnac,
    });
    Object.assign(st.raw, r.payload);

    delete _userProfileCache[uid];
    delete _reviewUserNameCache[uid];
    _segCache = null;

    const primer = capitalizarPrimeraLetra(nombre.split(" ")[0]);
    const hello = document.getElementById("wlUserHello");
    if (hello) hello.textContent = `Hola, ${primer} 👋`;
    const av = document.getElementById("wlUserAvatar");
    if (av && !av.querySelector("img"))
      av.textContent = primer.charAt(0).toUpperCase();

    _upEditando = false;
    pintarUserPanel();
    showToast("Datos actualizados ✅");
  } catch (e) {
    console.error("Guardar datos:", e);
    btn.disabled = false;
    btn.textContent = "Guardar";
    setErr(_msgErr(e, "No se pudo guardar, intenta de nuevo"));
  }
}

// ═══════════════════════════════════════════════════════════════
//  BOLITA QUE VUELA AL CARRITO (solo transform/opacity → GPU, fluido en equipos básicos)
// ═══════════════════════════════════════════════════════════════
const FLY_CSS = `
  .fly-x{position:fixed;left:0;top:0;width:34px;height:34px;z-index:10030;pointer-events:none;will-change:transform;transition:transform .7s cubic-bezier(.45,0,.55,1);}
  .fly-y{width:100%;height:100%;will-change:transform;transition:transform .7s cubic-bezier(.5,-.75,.85,.55);}
  .fly-ball{width:100%;height:100%;box-sizing:border-box;border-radius:50%;border:2px solid #fff;background-color:rgb(var(--dr),var(--dg),var(--db));background-size:cover;background-position:center;box-shadow:0 6px 16px rgba(0,0,0,.45),0 0 14px rgba(var(--dr),var(--dg),var(--db),.8);transition:transform .7s cubic-bezier(.5,0,.9,.6),opacity .7s ease-in;}
  .fly-x.go .fly-ball{transform:scale(.4);opacity:.85;}
  @keyframes pcBump{0%{transform:scale(1);}40%{transform:scale(1.14);}100%{transform:scale(1);}}
  .perfil-cart-float-btn.bump{animation:pcBump .38s cubic-bezier(.22,.85,.32,1);}
  `;

function injectFlyStyles() {
  if (document.getElementById("flyStyle")) return;
  const st = document.createElement("style");
  st.id = "flyStyle";
  st.textContent = FLY_CSS;
  document.head.appendChild(st);
}

function bumpCartBtn() {
  const b = document.getElementById("perfilCartFloatBtn");
  if (!b) return;
  injectFlyStyles();
  b.classList.remove("bump");
  void b.offsetWidth;
  b.classList.add("bump");
  setTimeout(() => b.classList.remove("bump"), 450);
}

function volarAlCarrito(imagen) {
  const o = _lastBuyOrigin;
  _lastBuyOrigin = null;
  const target = document.getElementById("perfilCartFloatBtn");
  if (!target) return;
  injectFlyStyles();

  const reducir =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!o || Date.now() - o.t > 1500 || reducir) {
    bumpCartBtn();
    return;
  }

  const S = 34;
  const tr = target.getBoundingClientRect();
  const sx = o.x - S / 2;
  const sy = o.y - S / 2;
  const tx = tr.left + 26 - S / 2;
  const ty = tr.top + tr.height / 2 - S / 2;
  const dy = ty - sy;
  const dist = Math.hypot(tx - sx, dy);
  const dur = Math.min(0.85, Math.max(0.5, dist / 1100));

  const x = document.createElement("div");
  x.className = "fly-x";
  x.style.transform = `translate3d(${sx}px,${sy}px,0)`;
  const y = document.createElement("div");
  y.className = "fly-y";
  const ball = document.createElement("div");
  ball.className = "fly-ball";
  if (imagen)
    ball.style.backgroundImage = `url("${String(imagen).replace(/"/g, "%22")}")`;

  x.style.transitionDuration =
    y.style.transitionDuration =
    ball.style.transitionDuration =
    `${dur}s`;
  if (dy < 0) y.style.transitionTimingFunction = "cubic-bezier(.3,.7,.5,1)";

  y.appendChild(ball);
  x.appendChild(y);
  document.body.appendChild(x);
  void x.offsetWidth;

  requestAnimationFrame(() => {
    x.classList.add("go");
    x.style.transform = `translate3d(${tx}px,${sy}px,0)`;
    y.style.transform = `translate3d(0,${dy}px,0)`;
  });

  setTimeout(
    () => {
      x.remove();
      bumpCartBtn();
    },
    dur * 1000 + 80,
  );
}

// Guarda de dónde se hizo clic (promos activas, promos normales y botón "Comprar" del detalle)
document.addEventListener(
  "click",
  (e) => {
    const b =
      e.target.closest &&
      e.target.closest("[data-buy-promo], #promoDetailBuyBtn");
    if (!b) return;
    const r = b.getBoundingClientRect();
    _lastBuyOrigin = {
      x: r.left + r.width / 2,
      y: r.top + r.height / 2,
      t: Date.now(),
    };
  },
  true,
);

// ═══════════════════════════════════════════════════════════════
//  MIS PEDIDOS ACTIVOS (tiempo real, máx. 5)
//  Ruta: .../tiendas/{id}/pedidos  → cliente.id_cliente == uid
// ═══════════════════════════════════════════════════════════════
const PEDIDOS_ACTIVOS_CSS = `
  .pa-box{margin-top:18px;display:flex;flex-direction:column;gap:8px;animation:paIn .4s cubic-bezier(.22,.85,.32,1) both;}
  @keyframes paIn{from{opacity:0;transform:translateY(8px);}to{opacity:1;transform:none;}}
  .pa-title{font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:rgba(var(--dr),var(--dg),var(--db),.95);margin:0 0 2px;display:flex;align-items:center;gap:8px;}
  .pa-live{width:7px;height:7px;border-radius:50%;background:#4ade80;animation:paBlink 1.6s ease-in-out infinite;}
  @keyframes paBlink{0%,100%{opacity:1;}50%{opacity:.3;}}
  .pa-row{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:16px;text-decoration:none;color:#fff;
    background:rgba(255,255,255,.04);border:1px solid rgba(var(--dr),var(--dg),var(--db),.3);
    transition:transform .18s ease,border-color .18s ease,background .18s ease;}
  .pa-row:hover{transform:translateY(-2px);border-color:rgba(var(--dr),var(--dg),var(--db),.6);background:rgba(var(--dr),var(--dg),var(--db),.08);}
  .pa-dot{width:10px;height:10px;border-radius:50%;flex-shrink:0;background:var(--c);box-shadow:0 0 0 4px color-mix(in srgb,var(--c) 20%,transparent);}
  .pa-main{flex:1;min-width:0;}
  .pa-code{font-size:13.5px;font-weight:800;}
  .pa-state{font-size:12px;color:var(--c);font-weight:700;margin-top:2px;}
  .pa-total{font-size:13px;font-weight:800;}
  .pa-go{font-size:12px;font-weight:700;opacity:.8;}
  .pv-chips{display:flex;gap:6px;overflow-x:auto;margin-bottom:12px;scrollbar-width:none;}
  .pv-chips::-webkit-scrollbar{display:none;}
  .pv-chip{flex-shrink:0;padding:7px 12px;border-radius:999px;font-size:12px;font-weight:700;color:#d4d4d8;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);cursor:pointer;font-family:inherit;transition:background .2s ease,border-color .2s ease;}
  .pv-chip:hover{border-color:rgba(var(--dr),var(--dg),var(--db),.5);}
  .pv-chip.active{color:#fff;border-color:transparent;background:linear-gradient(135deg,rgb(var(--dr),var(--dg),var(--db)),rgba(var(--dr),var(--dg),var(--db),.7));}
  .pa-date{font-size:11px;color:var(--muted,#9c9ca3);margin-top:3px;font-weight:600;}
  .pv-chip.vacio{opacity:.5;}
  `;
const PA_ESTADOS = {
  pendiente: { label: "Pendiente", color: "#d9a441" },
  pendiente_pago: {
    label: "Por pagar · sube tu comprobante",
    color: "#fbbf24",
  },
  en_proceso: { label: "En proceso", color: "#4f9df0" },
  listo: { label: "Listo", color: "#2dd4bf" },
  en_pausa: { label: "En pausa · responde aquí", color: "#38bdf8" },
};
const PA_ESTADOS_TODOS = {
  ...PA_ESTADOS,
  entregado: { label: "Entregado", color: "#4ade80" },
  rechazado: { label: "Rechazado", color: "#f87171" },
};
// Variantes por si algún pedido viejo se guardó con otro formato
const PA_ESTADOS_QUERY = [
  "pendiente",
  "en_proceso",
  "en_pausa",
  "Pendiente",
  "En proceso",
  "En pausa",
  "en proceso",
  "en pausa",
];

function _paNormalizar(e) {
  e = (e || "").toLowerCase().trim();
  if (e.includes("rechaz")) return "rechazado";
  if (e.includes("entreg")) return "entregado";
  if (e.includes("pago")) return "pendiente_pago";
  if (e.includes("listo")) return "listo";
  if (e.includes("pausa")) return "en_pausa";
  if (e.includes("proceso")) return "en_proceso";
  return "pendiente";
}

// Va a /pedido/{id} (dominio propio) o /perfil/{alias}/{id}, igual que seguimiento
function _paUrl(pedidoId) {
  const alias = _params.alias || _bizAliasKey;
  if (_esDominioPersonalizado) return `/pedido/${encodeURIComponent(pedidoId)}`;
  if (alias)
    return `/perfil/${encodeURIComponent(alias)}/${encodeURIComponent(pedidoId)}`;
  return `/pedidos/${encodeURIComponent(_params.id)}/${encodeURIComponent(pedidoId)}`;
}

// ═══════════════════════════════════════════════════════════════
//  PEDIDO ACTUAL (solo geinztech.com) — tiempo real
//  Celular: botón + diálogo · PC: tarjeta fija sobre la página
// ═══════════════════════════════════════════════════════════════
const PW_ESTADOS_QUERY = [
  "pendiente",
  "Pendiente",
  "pendiente_pago",
  "Pendiente de pago",
  "pendiente de pago",
  "pendiente_de_pago",
  "en_proceso",
  "En proceso",
  "en proceso",
  "listo",
  "Listo",
  "en_pausa",
  "En pausa",
  "en pausa",
];

const PEDIDO_ACTUAL_CSS = `
  .pw-pill{position:fixed;left:0;right:0;margin-left:auto;margin-right:auto;width:max-content;
    bottom:calc(84px + env(safe-area-inset-bottom,0px));transform:none;
    z-index:9600;display:flex;align-items:center;gap:8px;max-width:calc(100vw - 32px);padding:12px 18px;border-radius:999px;
    cursor:pointer;font-family:inherit;font-weight:800;font-size:13px;color:#fff;white-space:nowrap;
    background:rgba(11,11,13,.92);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);
    border:1px solid rgba(var(--dr),var(--dg),var(--db),.55);
    box-shadow:0 12px 30px -8px rgba(0,0,0,.7),0 0 26px -8px rgba(var(--dr),var(--dg),var(--db),.55);}
  .pw-pill:active{transform:scale(.97);}
  .pw-pill .pw-dot{width:9px;height:9px;border-radius:50%;flex-shrink:0;background:var(--c,#4ade80);animation:paBlink 1.6s ease-in-out infinite;}
  .pw-pill .pw-state{font-weight:700;font-size:12px;color:var(--c);overflow:hidden;text-overflow:ellipsis;}
  .pw-enter .pw-pill{animation:pwIn .45s cubic-bezier(.22,.85,.32,1) both;}
  @keyframes pwIn{from{opacity:0;transform:translateY(16px);}to{opacity:1;transform:translateY(0);}}

  .pw-card{display:none;}
  .pw-card-list .pa-row,#pwDialogList .pa-row{margin-bottom:8px;}

  .pw-overlay{position:fixed;inset:0;z-index:10010;background:rgba(3,3,3,.55);
    -webkit-backdrop-filter:blur(0px);backdrop-filter:blur(0px);
    display:flex;align-items:flex-end;justify-content:center;opacity:0;visibility:hidden;
    transition:opacity .3s ease,visibility .3s ease,backdrop-filter .4s ease,-webkit-backdrop-filter .4s ease;}
  .pw-overlay.open{opacity:1;visibility:visible;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);}
  .pw-sheet{position:relative;width:100%;max-width:480px;max-height:85dvh;overflow-y:auto;background:#0b0b0d;
    border:1px solid rgba(var(--dr),var(--dg),var(--db),.3);border-bottom:none;border-radius:26px 26px 0 0;
    padding:12px 20px calc(22px + env(safe-area-inset-bottom,0px));
    transform:translateY(100%);transition:transform .42s cubic-bezier(.22,.85,.32,1);
    box-shadow:0 -25px 60px -14px rgba(0,0,0,.7),0 0 40px -10px rgba(var(--dr),var(--dg),var(--db),.3);}
  .pw-overlay.open .pw-sheet{transform:none;}
  .pw-handle{width:40px;height:4px;border-radius:999px;background:rgba(255,255,255,.22);margin:0 auto 14px;}
  .pw-close{position:absolute;top:14px;right:14px;width:34px;height:34px;border:none;border-radius:50%;
    background:rgba(255,255,255,.08);color:#fff;cursor:pointer;}
  .pw-sheet-title{margin:0 40px 4px 0;font-size:17px;font-weight:800;color:#fff;display:flex;align-items:center;gap:8px;}
  .pw-sheet-sub{margin:0 0 16px;font-size:12px;color:#9c9ca3;}
  .up-all-link{display:block;text-align:center;margin-top:14px;padding:12px;border-radius:14px;font-size:13px;font-weight:700;color:#fff;text-decoration:none;background:rgba(var(--dr),var(--dg),var(--db),.12);border:1px solid rgba(var(--dr),var(--dg),var(--db),.35);transition:background .2s ease,transform .15s ease;}
  .up-all-link:hover{background:rgba(var(--dr),var(--dg),var(--db),.22);transform:translateY(-1px);}
 @media (min-width:1024px){
  .pw-pill{display:none !important;}
  .pw-card{
    display:block;position:fixed;right:0;top:40%;z-index:9600;
    padding:14px 8px;border-radius:16px 0 0 16px;cursor:pointer;
    background:rgba(11,11,13,.94);
    border:1px solid rgba(var(--dr),var(--dg),var(--db),.4);border-right:none;
    box-shadow:0 12px 30px -8px rgba(0,0,0,.7);
  }
  .pw-card-head{
    display:flex;flex-direction:column;align-items:center;gap:10px;
    writing-mode:vertical-rl;margin:0;font-size:12.5px;color:#fff;
  }
  .pw-card-head b{font-weight:800;}
  .pw-card-list{display:none;}

  /* el diálogo ahora también se ve en PC, centrado */
  .pw-overlay{align-items:center;padding:24px;}
  .pw-sheet{
    border-radius:26px;
    border-bottom:1px solid rgba(var(--dr),var(--dg),var(--db),.3);
    transform:translateY(18px) scale(.95);
  }
  .pw-overlay.open .pw-sheet{transform:none;}
}
`;
let _pwUnsub = null;
let _pwUid = null;
let _pwPedidos = [];

function injectPedidoActualStyles() {
  if (!document.getElementById("paStyle")) {
    const s = document.createElement("style");
    s.id = "paStyle";
    s.textContent = PEDIDOS_ACTIVOS_CSS;
    document.head.appendChild(s);
  }
  if (!document.getElementById("pedidoActualStyle")) {
    const s = document.createElement("style");
    s.id = "pedidoActualStyle";
    s.textContent = PEDIDO_ACTUAL_CSS;
    document.head.appendChild(s);
  }
}

function iniciarPedidoActual(uid) {
  if (_esDominioPersonalizado || !uid) {
    _pedidosReady = true;
    tryHideLoader();
  }
  if (_esDominioPersonalizado) return; // ahí ya existe el panel de usuario
  if (_pwUid === (uid || null)) return;
  detenerPedidoActual();
  if (!uid || !_params?.id) return;
  _pwUid = uid;

  const q = query(
    tiendaSubCol(_params.localidad, "tiendas", _params.id, "pedidos"),
    where("cliente.id_cliente", "==", uid),
    where("estado", "in", PW_ESTADOS_QUERY),
    limit(10),
  );
  _pwUnsub = onSnapshot(
    q,
    (snap) => {
      _pwPedidos = snap.docs
        .map((d) => {
          const x = d.data();
          return {
            id: d.id,
            est: _paNormalizar(x.estado),
            total: Number(x.total) || 0,
            tipo: x.cliente?.tipo_entrega || "",
            ts: x.timestamp || null,
            fechaTxt: [x.fecha, x.hora].filter(Boolean).join(" · "),
          };
        })
        .filter((p) => PA_ESTADOS[p.est]) // fuera entregado / rechazado
        .sort((a, b) => (b.ts?.toMillis?.() || 0) - (a.ts?.toMillis?.() || 0))
        .slice(0, 5);
      renderPedidoActual();
      _pedidosReady = true;
      tryHideLoader();
    },
    (e) => {
      console.warn("Pedido actual:", e.code, e.message);
      _pedidosReady = true;
      tryHideLoader();
    },
  );
}

function detenerPedidoActual() {
  _pwUnsub?.();
  _pwUnsub = null;
  _pwUid = null;
  _pwPedidos = [];
  renderPedidoActual();
}

function _pwRowHTML(p) {
  const e = PA_ESTADOS_TODOS[p.est] || PA_ESTADOS_TODOS.pendiente;
  return `<a class="pa-row" data-nav href="${_paUrl(p.id)}" style="--c:${e.color}">
      <span class="pa-dot"></span>
      <div class="pa-main">
        <div class="pa-code">Pedido #${escapeHtml(p.id.slice(0, 6).toUpperCase())}</div>
        <div class="pa-state">${e.label}${p.tipo ? " · " + escapeHtml(p.tipo) : ""}</div>
        <div class="pa-date">🗓️ ${p.ts ? _fmtFecha(p.ts, true) : escapeHtml(p.fechaTxt || "—")}</div>
      </div>
      <div class="pa-total">${_fmtSoles(p.total)}</div>
      <span class="pa-go">Ver →</span>
    </a>`;
}

function renderPedidoActual() {
  let w = document.getElementById("pedidoActualWidget");

  if (!_pwPedidos.length) {
    cerrarPedidoActualDialog();
    w?.remove();
    return;
  }
  injectPedidoActualStyles();

  if (!w) {
    w = document.createElement("div");
    w.id = "pedidoActualWidget";
    w.style.display = "contents";
    w.classList.add("pw-enter"); // la animación de entrada solo corre una vez
    setTimeout(() => w.classList.remove("pw-enter"), 700);
    w.addEventListener("click", (e) => {
      const b = e.target.closest("[data-pw]");
      if (!b) return;
      if (b.dataset.pw === "abrir") abrirPedidoActualDialog();
      else if (b.dataset.pw === "min") {
        _pwMin = !_pwMin;
        renderPedidoActual();
      }
    });
    document.body.appendChild(w);
  }

  const n = _pwPedidos.length;
  const e = PA_ESTADOS_TODOS[_pwPedidos[0].est] || PA_ESTADOS_TODOS.pendiente;
  const filas = _pwPedidos.map(_pwRowHTML).join("");

  w.innerHTML = `
    <button type="button" class="pw-pill" data-pw="abrir" style="--c:${e.color}">
      <span class="pw-dot"></span>
      <span>${n > 1 ? `Ver mis pedidos (${n})` : "Ver mi pedido actual"}</span>
      ${n === 1 ? `<span class="pw-state">· ${e.label}</span>` : ""}
    </button>
    <aside class="pw-card" aria-label="Mi pedido actual">
  <div class="pw-card-head" data-pw="abrir">
    <span class="pa-live"></span>
    <b>${n > 1 ? "Mis pedidos actuales" : "Mi pedido actual"}</b>
  </div>
</aside>`;

  // Si el diálogo (celular) está abierto, se actualiza en vivo
  const list = document.getElementById("pwDialogList");
  if (list) list.innerHTML = filas;
  const tit = document.getElementById("pwDialogTitle");
  if (tit)
    tit.textContent = n > 1 ? "Mis pedidos actuales" : "Mi pedido actual";
}

function abrirPedidoActualDialog() {
  if (!_pwPedidos.length) return;
  injectPedidoActualStyles();
  let m = document.getElementById("pwDialog");
  if (!m) {
    m = document.createElement("div");
    m.id = "pwDialog";
    m.className = "pw-overlay";
    m.innerHTML = `
      <div class="pw-sheet">
        <div class="pw-handle"></div>
        <button type="button" class="pw-close" id="pwClose" aria-label="Cerrar">✕</button>
        <h3 class="pw-sheet-title"><span class="pa-live"></span><span id="pwDialogTitle"></span></h3>
        <p class="pw-sheet-sub">Se actualiza solo, no necesitas recargar</p>
        <div id="pwDialogList"></div>
      </div>`;
    document.body.appendChild(m);
    m.addEventListener("click", (e) => {
      if (e.target === m || e.target.closest("#pwClose"))
        cerrarPedidoActualDialog();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && m.classList.contains("open"))
        cerrarPedidoActualDialog();
    });
  }
  document.getElementById("pwDialogTitle").textContent =
    _pwPedidos.length > 1 ? "Mis pedidos actuales" : "Mi pedido actual";
  document.getElementById("pwDialogList").innerHTML = _pwPedidos
    .map(_pwRowHTML)
    .join("");

  m.classList.remove("open");
  void m.offsetHeight;
  requestAnimationFrame(() =>
    requestAnimationFrame(() => m.classList.add("open")),
  );
  document.body.style.overflow = "hidden";
}

function cerrarPedidoActualDialog() {
  const m = document.getElementById("pwDialog");
  if (!m?.classList.contains("open")) return;
  m.classList.remove("open");
  document.body.style.overflow = "";
}

// ══════════════════════════════════════════
//  API para perfil_v2.js (botones del diseño nuevo)
// ══════════════════════════════════════════
window.PerfilAPI = {
  flags: () => ({ ..._F }),
  nombre: () => _bizNombre,
  puntos: () => _currentPuntos,
  fidelActiva: () => _fidelizacionActiva,
  siguiendo: () => _siguiendoNegocio,
  irCarrito: () =>
    _perfilCarritoItems.length
      ? irACarritoConPerfil()
      : irRapido(urlCarritoBase()),
  contactar: () => abrirContactoModal(),
  metodos: () => abrirMetodosModal(),
  irFidelizacion: () => irAFidelizacion(),
  girarTarjeta: (abrir = true) => _heroFlipToggle?.(abrir),
  yo: () => (auth.currentUser ? abrirUserPanel() : openLoginPromptModal()),
};
window.dispatchEvent(new Event("pf:api"));
