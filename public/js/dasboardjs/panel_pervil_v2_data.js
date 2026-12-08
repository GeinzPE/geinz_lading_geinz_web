// ============================================================
// panel_scripts.js
// Todo el JS del panel_perfil.html unificado en un solo archivo
// IMPORTANTE: debe cargarse con <script type="module"> porque
// usa imports de Firebase.
// ============================================================

import {
  getAuth,
  signOut,
  onAuthStateChanged,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  arrayRemove,
  deleteField,
  collection,
  query,
  where,
  getDocs,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { db, app } from "../db/db.js";
import { tiendaDoc } from "../rutas/rutas.js";
import { avisarCerrado } from "../sesion/un_dispositivo.js";

const auth = getAuth(app);

const PWA_KEYS = ["pwa_tiendaId", "pwa_localidad", "rolActivo_pwa"];
// Copias por negocio ("clave:<idNegocio>") de cada app instalada
const PWA_POR_NEGOCIO = /^(pwa_localidad|rolActivo_pwa|departamento_pwa|provincia_pwa):/;
function limpiarSinPWA() {
  const claves = [
    ...PWA_KEYS,
    ...Object.keys(localStorage).filter((k) => PWA_POR_NEGOCIO.test(k)),
    // La sesión de Firebase la maneja Firebase: nunca se borra a mano
    ...Object.keys(localStorage).filter((k) => k.startsWith("firebase:")),
  ];
  const guardado = claves.map((k) => [k, localStorage.getItem(k)]);
  StorageCleaner.limpiarTodo();
  guardado.forEach(([k, v]) => v !== null && localStorage.setItem(k, v));
}

onAuthStateChanged(auth, (user) => {
  if (!user) {
    limpiarSinPWA();
    window.location.replace("../index");
    return;
  }
  pintarMisNegocios(user.uid).catch((e) =>
    console.warn("No se pudo cargar Mis negocios:", e),
  );
});

// Desde Ajustes (inicio) se puede vincular otro negocio sin volver al login
window.addEventListener("message", (e) => {
  if (e.origin !== location.origin || !e.data) return;
  const uid = auth.currentUser?.uid;
  if (e.data.tipo === "MIS_NEGOCIOS_ACTUALIZAR" && uid) {
    pintarMisNegocios(uid).catch((err) =>
      console.warn("No se pudo actualizar Mis negocios:", err),
    );
  }
  if (e.data.tipo === "CAMBIAR_NEGOCIO" && e.data.negocio?.id_negocio) {
    // REGLA: solo el administrador puede cambiar de negocio
    if (!esAdminActivo()) return;
    cambiarDeNegocio(e.data.negocio, negocioActual());
  }
  // Otro dispositivo abrió este usuario: se bloquea TODO el panel de ESTE negocio
  if (e.data.tipo === "SESION_CERRADA_OTRO") {
    kickAdmin = !!e.data.esAdmin;
    bloquearSeccionesPanel();
    repintarMisNegocios();
    avisarCerrado(e.data.otro);
  }
  // Cambió el rol (entró, salió o cambió de usuario): el menú se repinta
  if (e.data.type === "ROL_ACTIVO_UPDATE") {
    rolPanel = e.data.rol || null;
    if (rolPanel) {
      window.__panelBloqueado = false; // entró otra vez: las secciones se vuelven a cargar al abrirlas
      kickAdmin = false;
    }
    repintarMisNegocios();
  }
});

// Sesión cerrada por otro dispositivo: descarga todas las secciones (menos Inicio) para que
// dejen de leer datos, y vuelve a Inicio, que pide usuario y contraseña de nuevo.
// Solo afecta a este negocio: los demás negocios vinculados siguen disponibles.
let kickAdmin = false;
function bloquearSeccionesPanel() {
  window.__panelBloqueado = true;
  document.querySelectorAll("iframe").forEach((f) => {
    if (f.id === "iframeInicio") return;
    const src = f.getAttribute("src");
    if (src && src !== "about:blank") {
      f.setAttribute("data-src", src); // al volver a entrar, se cargan de nuevo al abrirlas
      f.removeAttribute("data-pf");
      f.setAttribute("src", "about:blank");
    }
  });
  try { window.PanelPerfil?.showSection?.("inicio"); } catch (e) {}
}

// ===== MIS NEGOCIOS: cambiar de negocio sin cerrar sesión =====
// REGLA FIJA: solo un rol ADMINISTRADOR ve "Cambiar de negocio" y
// "Ver todos los negocios". Otros roles o sin sesión: no se ve nada.
let rolPanel = (() => {
  try {
    return JSON.parse(sessionStorage.getItem("rolActivo") || "null");
  } catch (e) {
    return null;
  }
})();
const esAdminActivo = () => !!rolPanel?.esAdmin || kickAdmin;
const negocioActual = () =>
  new URLSearchParams(location.search).get("id") ||
  sessionStorage.getItem("tiendaId");

let misNegocios = []; // todos los negocios de la cuenta (incluye el actual)

async function pintarMisNegocios(uid) {
  const snap = await getDoc(
    doc(db, "Trabajadores_Usuarios_Drivers", "users", "users", uid),
  );
  const data = snap.exists() ? snap.data() : {};

  // Principal + lista, sin repetidos (igual que en el login)
  const lista = [];
  for (const n of [data.tienda_propietario, ...Object.values(data.mis_negocios || {})]) {
    if (!n?.id_negocio) continue;
    const ya = lista.find((x) => x.id_negocio === n.id_negocio);
    if (!ya) lista.push({ ...n });
    else if (!ya.nombre && n.nombre) ya.nombre = n.nombre;
  }

  await completarNombres(uid, lista);
  misNegocios = lista;
  repintarMisNegocios();
}

const capNeg = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "");
const nombreNeg = (n) => n.nombre || "Negocio " + n.id_negocio.slice(0, 6);

function repintarMisNegocios() {
  const actual = negocioActual();
  const otros = misNegocios.filter((n) => n.id_negocio !== actual);
  const cajas = document.querySelectorAll("[data-mis-negocios]");
  // Sin negocios vinculados o sin rol de administrador: no se muestra
  if (!otros.length || !esAdminActivo()) {
    cajas.forEach((c) => (c.style.display = "none"));
    if (!esAdminActivo()) ResumenNegocios.cerrar();
    return;
  }

  cajas.forEach((caja) => {
    caja.textContent = "";
    const titulo = document.createElement("div");
    titulo.className = "mis-negocios-titulo";
    titulo.textContent = "Cambiar de negocio";
    caja.appendChild(titulo);

    for (const n of otros) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "mis-negocios-item";
      b.title = [n.distrito, n.provincia].filter(Boolean).map(capNeg).join(" · ");
      const icono = document.createElement("span");
      icono.textContent = "🏪";
      const nombre = document.createElement("span");
      nombre.className = "mn-nombre";
      nombre.textContent = nombreNeg(n);
      const flecha = document.createElement("span");
      flecha.textContent = "›";
      b.append(icono, nombre, flecha);
      b.onclick = () => {
        if (esAdminActivo()) cambiarDeNegocio(n, actual);
      };
      caja.appendChild(b);
    }

    // Resumen de hoy de TODOS los negocios juntos
    const ver = document.createElement("button");
    ver.type = "button";
    ver.className = "mis-negocios-vertodos";
    const total = otros.length + 1;
    ver.innerHTML = `
      <span class="mnv-ico" aria-hidden="true">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <rect x="4" y="11" width="4" height="9" rx="1.2"/><rect x="10" y="5" width="4" height="15" rx="1.2"/><rect x="16" y="14" width="4" height="6" rx="1.2"/>
        </svg>
      </span>
      <span class="mnv-txt">
        <span class="mnv-tit">Ver todos los negocios</span>
        <span class="mnv-sub">Hoy · ${total} negocios</span>
      </span>
      <span class="mnv-flecha" aria-hidden="true">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>
      </span>`;
    ver.onclick = () => {
      const menu = document.getElementById("mobileMenu");
      if (!menu?.classList.contains("open")) return ResumenNegocios.abrir();
      // En celular el menú se cierra primero para que la hoja quede sola.
      // Si estás en Inicio, el panel quita su guarda del historial con un
      // "atrás": se espera a que termine antes de poner la de la hoja.
      const enInicio =
        (document.querySelector(".content > .section.active")?.id || "sec-inicio") ===
        "sec-inicio";
      window.PanelPerfil?.toggleMobileMenu?.();
      if (!enInicio) return ResumenNegocios.abrir();
      let listo = false;
      const seguir = () => {
        if (listo) return;
        listo = true;
        clearTimeout(t);
        setTimeout(() => ResumenNegocios.abrir(), 0);
      };
      const t = setTimeout(seguir, 700);
      window.addEventListener("popstate", seguir, { once: true });
    };
    caja.appendChild(ver);

    caja.style.display = "flex";
  });
}

// ══════════════════════════════════════════════════════════════
//  RESUMEN DE TODOS LOS NEGOCIOS (solo administrador)
//  Ventas, atendidos y anulados de HOY, por negocio y sumados.
//  No es en tiempo real: se lee una vez y con el botón "Actualizar".
//  Celular: hoja que sube desde abajo · Escritorio: diálogo centrado
// ══════════════════════════════════════════════════════════════
const ResumenNegocios = (() => {
  let raiz = null;
  let abierto = false;
  let cargando = false;
  let guardaHistorial = false;
  let atrasPropio = false; // el "atrás" lo hizo la hoja al cerrarse con ×

  const fmtSoles = (n) =>
    "S/ " +
    Number(n || 0).toLocaleString("es-PE", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  const hoyStr = () => {
    const d = new Date();
    return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
  };
  const escH = (s) =>
    String(s ?? "").replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
    );

  // Lista completa: los de la cuenta + el actual (por si no está guardado)
  function negociosParaResumen() {
    const actual = negocioActual();
    const lista = misNegocios.map((n) => ({ ...n }));
    if (actual && !lista.some((n) => n.id_negocio === actual)) {
      lista.unshift({
        id_negocio: actual,
        departamento: sessionStorage.getItem("departamento") || "",
        provincia: sessionStorage.getItem("provincia") || "",
        distrito: sessionStorage.getItem("localidad") || "",
        nombre: "",
      });
    }
    // El negocio en el que estás va primero
    return lista.sort(
      (a, b) => (b.id_negocio === actual) - (a.id_negocio === actual),
    );
  }

  // Mismas reglas que las tarjetas del inicio
  async function leerHoy(n) {
    const dist = n.distrito || (n.id_negocio === negocioActual() ? sessionStorage.getItem("localidad") : "");
    const dep = n.departamento || (n.id_negocio === negocioActual() ? sessionStorage.getItem("departamento") : "");
    const prov = n.provincia || (n.id_negocio === negocioActual() ? sessionStorage.getItem("provincia") : "");
    if (!dep || !prov || !dist) throw new Error("sin-ubicacion");

    const tiendaPath = ["Tiendas", "peru", "departamento", dep, "provincia", prov,
      "distrito", dist, "tiendas", n.id_negocio];
    const col = collection(db, ...tiendaPath, "pedidos");
    const hoy = hoyStr();

    // Pedidos normales guardan "fecha" arriba; los de mesa dentro de "pedido"
    const [a, b, tienda] = await Promise.all([
      getDocs(query(col, where("fecha", "==", hoy))),
      getDocs(query(col, where("pedido.fecha", "==", hoy))).catch(() => null),
      n.nombre ? null : getDoc(doc(db, ...tiendaPath)).catch(() => null),
    ]);
    const docs = new Map();
    a.forEach((d) => docs.set(d.id, d.data()));
    b?.forEach((d) => docs.set(d.id, d.data()));

    let ventas = 0, atendidos = 0, anulados = 0;
    docs.forEach((raw) => {
      const p = raw.pedido
        ? {
            ...raw.pedido,
            anulada: raw.anulada ?? raw.pedido.anulada,
            estado: raw.estado ?? raw.pedido.estado,
            fecha: raw.fecha ?? raw.pedido.fecha,
          }
        : raw;
      if (p.fecha !== hoy) return;
      const estado = String(p.estado || "").toLowerCase();
      if (p.anulada || estado === "anulado") {
        anulados++;
        return;
      }
      if (estado.includes("rechaz") || estado.includes("cancel")) return;
      if (estado === "entregado") {
        atendidos++;
        ventas += Number(p.total) || 0;
      }
    });

    const nombre = n.nombre || (tienda?.exists() ? tienda.data()?.nombre_tienda : "") || "";
    return { ventas, atendidos, anulados, nombre };
  }

  function estilos() {
    if (document.getElementById("rn-estilos")) return;
    const st = document.createElement("style");
    st.id = "rn-estilos";
    st.textContent = `

      .rn-fondo{position:fixed;inset:0;z-index:10050;background:rgba(0,0,0,.62);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);
        display:flex;align-items:center;justify-content:center;padding:24px;opacity:0;transition:opacity .22s ease}
        .rn-fondo.rn-on{opacity:1}
      .rn-fondo[hidden]{display:none}
      .rn-fondo:not(.rn-on){pointer-events:none}
      .rn-caja{width:min(720px,100%);max-height:min(86vh,820px);display:flex;flex-direction:column;background:#0B0B0F;color:#F5F5F7;
        border:1px solid #23232B;border-radius:24px;box-shadow:0 30px 80px -20px rgba(0,0,0,.8),0 0 0 1px rgba(124,58,237,.08);
        font-family:'DM Sans',system-ui,sans-serif;transform:translateY(14px) scale(.98);transition:transform .26s cubic-bezier(.22,1,.36,1);overflow:hidden}
      .rn-fondo.rn-on .rn-caja{transform:none}
      .rn-asa{display:none}
      .rn-cab{display:flex;align-items:flex-start;gap:12px;padding:20px 22px 14px}
      .rn-cab-txt{flex:1;min-width:0}
      .rn-titulo{margin:0;font-family:'Sora',sans-serif;font-size:19px;font-weight:700;letter-spacing:-.01em}
      .rn-sub{margin:4px 0 0;font-size:12.5px;color:#A1A1AA}
      .rn-btn{display:inline-flex;align-items:center;gap:7px;height:38px;padding:0 14px;border-radius:12px;border:1px solid #2A2040;
        background:#111114;color:#F5F5F7;font:inherit;font-size:13px;font-weight:600;cursor:pointer;transition:background .15s,border-color .15s}
      .rn-btn:hover{border-color:#7C3AED;background:rgba(124,58,237,.14)}
      .rn-btn:disabled{opacity:.6;cursor:default}
      .rn-btn.rn-x{width:38px;padding:0;justify-content:center;font-size:20px;line-height:1}
      .rn-btn svg{transition:transform .2s}
      .rn-btn.rn-girando svg{animation:rnGiro .8s linear infinite}
      @keyframes rnGiro{to{transform:rotate(360deg)}}
      .rn-cuerpo{overflow-y:auto;overscroll-behavior:contain;padding:0 22px 22px}
      .rn-total{border-radius:18px;padding:16px;margin-bottom:16px;border:1px solid rgba(159,103,245,.35);
        background:radial-gradient(120% 140% at 0% 0%,rgba(124,58,237,.28),rgba(124,58,237,.06) 60%,transparent)}
      .rn-total-tit{font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#C4B5FD;margin:0 0 10px}
      .rn-kpis{display:grid;grid-template-columns:1.4fr 1fr 1fr;gap:10px}
      .rn-kpi{background:rgba(5,5,5,.45);border:1px solid #1C1C22;border-radius:14px;padding:12px}
      .rn-kpi b{display:block;font-family:'Sora',sans-serif;font-size:20px;font-weight:700;line-height:1.15;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .rn-kpi span{display:block;margin-top:4px;font-size:11.5px;color:#A1A1AA}
      .rn-kpi.v b{color:#fff}.rn-kpi.a b{color:#34D399}.rn-kpi.n b{color:#A1A1AA}
      .rn-lista-tit{display:flex;justify-content:space-between;align-items:center;font-size:11px;font-weight:700;letter-spacing:.08em;
        text-transform:uppercase;color:#71717A;margin:0 2px 10px}
      .rn-lista{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
      .rn-neg{background:#111114;border:1px solid #1C1C22;border-radius:16px;padding:14px;display:flex;flex-direction:column;gap:10px;
        animation:rnEntra .3s cubic-bezier(.22,1,.36,1) backwards}
      @keyframes rnEntra{from{opacity:0;transform:translateY(8px)}}
      .rn-neg.rn-actual{border-color:rgba(159,103,245,.5)}
      .rn-neg-cab{display:flex;align-items:center;gap:10px;min-width:0}
      .rn-neg-ico{width:34px;height:34px;flex:none;border-radius:10px;background:rgba(124,58,237,.14);display:grid;place-items:center;font-size:17px}
      .rn-neg-nom{flex:1;min-width:0}
      .rn-neg-nom b{display:block;font-size:14px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .rn-neg-nom small{display:block;font-size:11.5px;color:#71717A;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .rn-tag{font-size:10px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;padding:3px 8px;border-radius:999px;background:#7C3AED;color:#fff;flex:none}
      .rn-ir{flex:none;height:30px;padding:0 10px;border-radius:9px;border:1px solid #2A2040;background:transparent;color:#C4B5FD;
        font:inherit;font-size:12px;font-weight:700;cursor:pointer}
      .rn-ir:hover{background:rgba(124,58,237,.16)}
      .rn-mini{display:grid;grid-template-columns:1.3fr 1fr 1fr;gap:6px}
      .rn-mini div{background:#0B0B0F;border:1px solid #1C1C22;border-radius:10px;padding:8px}
      .rn-mini b{display:block;font-size:14px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .rn-mini span{display:block;font-size:10.5px;color:#71717A;margin-top:2px}
      .rn-mini .a b{color:#34D399}.rn-mini .n b{color:#A1A1AA}
      .rn-err{font-size:12px;color:#FCA5A5;background:rgba(229,72,77,.08);border:1px solid rgba(229,72,77,.25);border-radius:10px;padding:8px 10px}
      .rn-sk{display:block;height:14px;border-radius:6px;background:linear-gradient(90deg,#16161b 25%,#22222a 50%,#16161b 75%);
        background-size:200% 100%;animation:rnSk 1.2s ease-in-out infinite}
      @keyframes rnSk{to{background-position:-200% 0}}
      .rn-nota{margin:14px 2px 0;font-size:11.5px;color:#71717A;text-align:center}

      @media (max-width:767px){
        .rn-fondo{align-items:flex-end;padding:0}
        .rn-caja{width:100%;max-height:92vh;border-radius:24px 24px 0 0;border-bottom:none;transform:translateY(100%);
          padding-bottom:env(safe-area-inset-bottom)}
        .rn-fondo.rn-on .rn-caja{transform:translateY(var(--rn-arrastre,0px))}
        .rn-caja.rn-arrastrando{transition:none}
        .rn-asa{display:block;width:42px;height:5px;border-radius:99px;background:#3A3A44;margin:10px auto 0;flex:none}
        .rn-cab{padding:12px 16px 12px;touch-action:none}
        .rn-cuerpo{padding:0 16px 20px}
        .rn-titulo{font-size:17px}
        .rn-btn .rn-btn-txt{display:none}
        .rn-btn{width:38px;padding:0;justify-content:center}
        .rn-kpis{grid-template-columns:1fr 1fr}
        .rn-kpi.v{grid-column:1/-1}
        .rn-kpi.v b{font-size:24px}
        .rn-lista{grid-template-columns:1fr}
      }
      @media (prefers-reduced-motion:reduce){.rn-fondo,.rn-caja,.rn-neg{transition:none!important;animation:none!important}}
    `;
    document.head.appendChild(st);
  }

  function construir() {
    if (raiz) return raiz;
    estilos();
    raiz = document.createElement("div");
    raiz.className = "rn-fondo";
    raiz.hidden = true;
    raiz.innerHTML = `
      <section class="rn-caja" role="dialog" aria-modal="true" aria-labelledby="rnTitulo">
        <div class="rn-asa" aria-hidden="true"></div>
        <header class="rn-cab">
          <div class="rn-cab-txt">
            <h2 class="rn-titulo" id="rnTitulo">Todos mis negocios</h2>
            <p class="rn-sub" id="rnSub">Resumen de hoy</p>
          </div>
          <button type="button" class="rn-btn" id="rnActualizar" title="Actualizar">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M20 12A8 8 0 1 1 17.66 6.34" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
              <path d="M20 4V9H15" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg><span class="rn-btn-txt">Actualizar</span>
          </button>
          <button type="button" class="rn-btn rn-x" id="rnCerrar" aria-label="Cerrar">×</button>
        </header>
        <div class="rn-cuerpo">
          <div class="rn-total">
            <p class="rn-total-tit" id="rnTotalTit">Total de hoy</p>
            <div class="rn-kpis">
              <div class="rn-kpi v"><b id="rnVentas">S/ 0.00</b><span>Ventas de hoy</span></div>
              <div class="rn-kpi a"><b id="rnAtendidos">0</b><span>Atendidos hoy</span></div>
              <div class="rn-kpi n"><b id="rnAnulados">0</b><span>Anulados hoy</span></div>
            </div>
          </div>
          <div class="rn-lista-tit"><span>Por negocio</span><span id="rnCant"></span></div>
          <div class="rn-lista" id="rnLista"></div>
          <p class="rn-nota">No se actualiza solo: toca «Actualizar» para ver lo último.</p>
        </div>
      </section>`;
    document.body.appendChild(raiz);

    raiz.addEventListener("click", (e) => {
      if (e.target === raiz) cerrar();
    });
    raiz.querySelector("#rnCerrar").onclick = () => cerrar();
    raiz.querySelector("#rnActualizar").onclick = () => cargar();
    raiz.querySelector("#rnLista").addEventListener("click", (e) => {
      const b = e.target.closest("[data-ir]");
      if (!b || !esAdminActivo()) return;
      const n = misNegocios.find((x) => x.id_negocio === b.dataset.ir);
      if (n) cambiarDeNegocio(n, negocioActual());
    });
    document.addEventListener("keydown", (e) => {
      if (abierto && e.key === "Escape") cerrar();
    });
    arrastreParaCerrar();
    return raiz;
  }

  // Celular: deslizar la hoja hacia abajo la cierra
  function arrastreParaCerrar() {
    const caja = raiz.querySelector(".rn-caja");
    const zona = [raiz.querySelector(".rn-asa"), raiz.querySelector(".rn-cab")];
    let y0 = null, dy = 0;
    const mover = (e) => {
      if (y0 === null) return;
      dy = Math.max(0, e.clientY - y0);
      caja.style.setProperty("--rn-arrastre", dy + "px");
    };
    const soltar = () => {
      if (y0 === null) return;
      y0 = null;
      caja.classList.remove("rn-arrastrando");
      caja.style.removeProperty("--rn-arrastre");
      if (dy > 110) cerrar();
      dy = 0;
    };
    zona.forEach((z) =>
      z.addEventListener("pointerdown", (e) => {
        if (!matchMedia("(max-width:767px)").matches || e.target.closest("button")) return;
        y0 = e.clientY;
        dy = 0;
        caja.classList.add("rn-arrastrando");
        z.setPointerCapture?.(e.pointerId);
      }),
    );
    zona.forEach((z) => {
      z.addEventListener("pointermove", mover);
      z.addEventListener("pointerup", soltar);
      z.addEventListener("pointercancel", soltar);
    });
  }

  function tarjetaHTML(n, i) {
    const actual = n.id_negocio === negocioActual();
    const ubic = [n.distrito, n.provincia].filter(Boolean).map(capNeg).join(" · ");
    return `<article class="rn-neg${actual ? " rn-actual" : ""}" data-id="${escH(n.id_negocio)}" style="animation-delay:${Math.min(i, 12) * 40}ms">
      <div class="rn-neg-cab">
        <span class="rn-neg-ico" aria-hidden="true">🏪</span>
        <div class="rn-neg-nom"><b data-nom>${escH(nombreNeg(n))}</b><small>${escH(ubic || "—")}</small></div>
        ${actual ? '<span class="rn-tag">Actual</span>' : `<button type="button" class="rn-ir" data-ir="${escH(n.id_negocio)}">Entrar ›</button>`}
      </div>
      <div class="rn-mini" data-mini>
        <div><i class="rn-sk"></i><span>Ventas</span></div>
        <div><i class="rn-sk"></i><span>Atendidos</span></div>
        <div><i class="rn-sk"></i><span>Anulados</span></div>
      </div>
    </article>`;
  }

  async function cargar() {
    if (!raiz || cargando) return;
    cargando = true;
    const btn = raiz.querySelector("#rnActualizar");
    btn.disabled = true;
    btn.classList.add("rn-girando");

    const lista = negociosParaResumen();
    const $ = (id) => raiz.querySelector(id);
    $("#rnCant").textContent = `${lista.length} negocio${lista.length === 1 ? "" : "s"}`;
    $("#rnLista").innerHTML = lista.map(tarjetaHTML).join("");
    $("#rnSub").textContent = "Cargando…";

    const total = { ventas: 0, atendidos: 0, anulados: 0 };
    let fallidos = 0;
    await Promise.all(
      lista.map(async (n) => {
        const card = [...$("#rnLista").children].find((c) => c.dataset.id === n.id_negocio);
        const mini = card?.querySelector("[data-mini]");
        try {
          const r = await leerHoy(n);
          total.ventas += r.ventas;
          total.atendidos += r.atendidos;
          total.anulados += r.anulados;
          if (r.nombre && !n.nombre && card) card.querySelector("[data-nom]").textContent = r.nombre;
          if (mini)
            mini.innerHTML = `
              <div><b>${fmtSoles(r.ventas)}</b><span>Ventas</span></div>
              <div class="a"><b>${r.atendidos}</b><span>Atendidos</span></div>
              <div class="n"><b>${r.anulados}</b><span>Anulados</span></div>`;
        } catch (err) {
          fallidos++;
          console.warn("Resumen de negocio:", n.id_negocio, err);
          if (mini)
            mini.outerHTML = `<p class="rn-err">${
              err?.message === "sin-ubicacion"
                ? "Falta la ubicación de este negocio. Entra una vez para completarla."
                : "No se pudieron leer las ventas de hoy. Toca «Actualizar»."
            }</p>`;
        }
      }),
    );

    $("#rnVentas").textContent = fmtSoles(total.ventas);
    $("#rnAtendidos").textContent = String(total.atendidos);
    $("#rnAnulados").textContent = String(total.anulados);
    $("#rnTotalTit").textContent =
      fallidos ? `Total de hoy · ${lista.length - fallidos} de ${lista.length} negocios` : `Total de hoy · ${lista.length} negocios juntos`;
    const h = new Date().toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" });
    $("#rnSub").textContent = `Resumen de hoy · actualizado a las ${h}`;

    btn.disabled = false;
    btn.classList.remove("rn-girando");
    cargando = false;
  }

  function abrir() {
    if (!esAdminActivo()) return; // REGLA: solo el administrador
    construir();
    if (abierto) return;
    abierto = true;
    raiz.hidden = false;
    document.documentElement.style.overflow = "hidden";
    requestAnimationFrame(() => raiz.classList.add("rn-on"));
    // Botón "atrás" del celular: cierra la hoja en vez de salir
    try {
      history.pushState({ rnResumen: true }, "");
      guardaHistorial = true;
    } catch (e) {}
    cargar();
  }

  function cerrar(desdeAtras = false) {
    if (!abierto || !raiz) return;
    abierto = false;
    raiz.classList.remove("rn-on");
    document.documentElement.style.overflow = "";
    setTimeout(() => {
      if (!abierto) raiz.hidden = true;
    }, 260);
    if (guardaHistorial && !desdeAtras && history.state?.rnResumen) {
      atrasPropio = true;
      history.back();
    }
    guardaHistorial = false;
  }

  window.addEventListener("popstate", () => {
    if (atrasPropio) {
      atrasPropio = false;
      return;
    }
    if (abierto) cerrar(true);
  });

  // La guarda del panel (botón atrás en celular) pregunta esto para no
  // mandar a Inicio cuando el "atrás" era solo para cerrar la hoja
  const bloqueaAtras = () => abierto || atrasPropio;

  return { abrir, cerrar, bloqueaAtras };
})();
window.ResumenNegocios = ResumenNegocios;

// Negocios guardados sin nombre (vinculados antes de "mis_negocios"):
// se lee el nombre real de la tienda y se guarda para la próxima vez.
async function completarNombres(uid, lista) {
  const sinNombre = lista.filter((n) => !n.nombre && n.distrito);
  if (!sinNombre.length) return;
  const arreglados = {};
  await Promise.all(
    sinNombre.map(async (n) => {
      try {
        const s = await getDoc(
          doc(db, "Tiendas", "peru", "departamento", n.departamento || "",
            "provincia", n.provincia || "", "distrito", n.distrito,
            "tiendas", n.id_negocio),
        );
        const nombre = s.exists() ? s.data()?.nombre_tienda : "";
        if (nombre) {
          n.nombre = nombre;
          arreglados[n.id_negocio] = { ...n };
        }
      } catch (e) {
        console.warn("No se pudo leer el nombre del negocio:", e);
      }
    }),
  );
  if (Object.keys(arreglados).length) {
    setDoc(
      doc(db, "Trabajadores_Usuarios_Drivers", "users", "users", uid),
      { mis_negocios: arreglados },
      { merge: true },
    ).catch((e) => console.warn("No se pudo guardar el nombre:", e));
  }
}

// Abre otro negocio en esta misma ventana (navegador o PWA).
// La sesión de Firebase NO se toca; solo cambia el negocio activo.
let cambiandoNegocio = false;
window.addEventListener("pageshow", () => {
  cambiandoNegocio = false; // volvió con "atrás": permite cambiar otra vez
  document.getElementById("cambioNegocioOverlay")?.remove();
});
function cambiarDeNegocio(n, actual) {
  // Evita doble toque: el segundo guardaría el rol del negocio nuevo como si fuera del actual
  if (cambiandoNegocio || !n?.id_negocio || n.id_negocio === actual) return;
  cambiandoNegocio = true;
  if (!document.getElementById("cambioNegocioOverlay")) {
    const ov = document.createElement("div");
    ov.id = "cambioNegocioOverlay";
    ov.setAttribute("role", "status");
    ov.style.cssText =
      "position:fixed;inset:0;z-index:99999;display:grid;place-items:center;background:rgba(8,8,12,.88);color:#fff;font:600 15px system-ui,sans-serif";
    ov.textContent = `Cambiando a ${n.nombre || "otro negocio"}…`;
    document.body.appendChild(ov);
  }
  const dep = n.departamento || "";
  const prov = n.provincia || "";
  const dist = n.distrito || "";
  // El rol (usuario del dashboard) es de cada negocio: se guarda el de este
  // negocio y se recupera el del otro si ya entraste antes; si no, lo pide.
  const rolActual = sessionStorage.getItem("rolActivo");
  if (actual) {
    if (rolActual) sessionStorage.setItem(`rolActivo:${actual}`, rolActual);
    else sessionStorage.removeItem(`rolActivo:${actual}`);
  }
  const rolOtro = sessionStorage.getItem(`rolActivo:${n.id_negocio}`);
  sessionStorage.removeItem(`rolActivo:${n.id_negocio}`); // se consume: ya es el activo
  if (rolOtro) sessionStorage.setItem("rolActivo", rolOtro);
  else sessionStorage.removeItem("rolActivo");
  sessionStorage.removeItem("serviciosActivos");
  sessionStorage.setItem("tiendaId", n.id_negocio);
  sessionStorage.setItem("departamento", dep);
  sessionStorage.setItem("provincia", prov);
  sessionStorage.setItem("localidad", dist);
  window.location.assign(
    "/dasboard/panel_perfil.html?" +
      new URLSearchParams({
        id: n.id_negocio,
        departamento: dep,
        provincia: prov,
        localidad: dist,
        // La PWA instalada lee el negocio de ?t=&l= (ver panel_perfil.html);
        // sin esto volvía a abrir el último negocio guardado.
        t: n.id_negocio,
        l: dist,
      }),
  );
}

window.cerrarSesionPanel = async () => {
  const uid = auth.currentUser?.uid;

  const ok = confirm(
    "⚠️ ¿Salir de este negocio?\n\nTu cuenta será desvinculada de este negocio.\nPodrás volver a ingresar con el ID del negocio desde el login.",
  );
  if (!ok) return;

  if (uid) {
    // 1) Quitar el negocio del usuario (esto es lo que lee el login)
    try {
      const userRef = doc(
        db,
        "Trabajadores_Usuarios_Drivers",
        "users",
        "users",
        uid,
      );
      // Solo se quita ESTE negocio; los demás de "mis_negocios" se quedan
      const idSalir =
        window.PanelPerfil?.TIENDA_ID || sessionStorage.getItem("tiendaId");
      const snapUser = await getDoc(userRef);
      const datosUser = snapUser.exists() ? snapUser.data() : {};
      const restantes = Object.values(datosUser.mis_negocios || {}).filter(
        (n) => n?.id_negocio && n.id_negocio !== idSalir,
      );
      const cambios = {};
      if (idSalir) cambios[`mis_negocios.${idSalir}`] = deleteField();
      const principal = datosUser.tienda_propietario?.id_negocio;
      if (!idSalir || !principal || principal === idSalir) {
        // El principal pasa a otro negocio de la lista, o se borra si no hay
        if (restantes.length) {
          const { nombre, ...soloUbicacion } = restantes[0];
          cambios.tienda_propietario = soloUbicacion;
        } else {
          cambios.tienda_propietario = deleteField();
        }
        cambios.id_tienda_propietario = deleteField(); // campo viejo, por si quedó
      }
      await updateDoc(userRef, cambios);
    } catch (e) {
      console.error("Error quitando tienda_propietario:", e);
    }

    // 2) Quitar al usuario de los propietarios de la tienda
    try {
      const tiendaRef = window.PanelPerfil?.TIENDA_REF;
      if (tiendaRef) {
        await updateDoc(tiendaRef, { propietario_id: arrayRemove(uid) });
      }
    } catch (e) {
      console.error("Error quitando propietario_id:", e);
    }
  }

  // 3) Limpiar datos del negocio (sin cerrar Firebase)
  // Solo las copias de ESTE negocio; las otras apps instaladas siguen igual
  const tSalir = sessionStorage.getItem("tiendaId");
  if (tSalir) {
    ["pwa_localidad", "rolActivo_pwa", "departamento_pwa", "provincia_pwa"].forEach(
      (k) => localStorage.removeItem(`${k}:${tSalir}`),
    );
  }
  [
    "tiendaId",
    "localidad",
    "departamento",
    "provincia",
    "rolActivo",
    "serviciosActivos",
    "esPWA",
  ].forEach((k) => sessionStorage.removeItem(k));
  ["pwa_tiendaId", "pwa_localidad", "rolActivo_pwa"].forEach((k) =>
    localStorage.removeItem(k),
  );
sessionStorage.setItem("negocioCerrado", "1");
  window.location.replace("/logindata/login");
};

// ===== ACTUALIZAR APP: trae la última versión publicada (firebase deploy) =====
// Solo renueva ARCHIVOS guardados por el navegador (html, js, css, imágenes).
// NO toca sesiones: localStorage, sessionStorage, IndexedDB (Firebase Auth)
// y cookies quedan exactamente igual.
window.actualizarAppPanel = async (btn) => {
  if (window.__actualizandoApp) return;
  window.__actualizandoApp = true;
  btn?.classList.add("actualizando");
  const label = btn?.querySelector(".collapse-label");
  if (label) label.textContent = "Actualizando…";

  try {
    // 1) Archivos que usan esta página y sus iframes (mismo dominio)
    const urls = new Set();
    const juntar = (w) => {
      try {
        [
          ...w.performance.getEntriesByType("navigation"),
          ...w.performance.getEntriesByType("resource"),
        ].forEach((e) => urls.add(e.name));
        for (let i = 0; i < w.frames.length; i++) juntar(w.frames[i]);
      } catch (e) {} // iframe de otro dominio: se ignora
    };
    juntar(window);

    const propios = [...urls].filter((u) => {
      try {
        const x = new URL(u);
        return (
          x.origin === location.origin &&
          !x.pathname.startsWith("/api/") && // funciones (datos), no archivos
          !x.pathname.startsWith("/__/") && // internos de Firebase
          !/\.(mp4|webm|mov|mp3|wav|ogg)$/i.test(x.pathname) // videos/audios pesados
        );
      } catch (e) {
        return false;
      }
    });

    // 2) Pedirlos de nuevo al servidor: reemplaza la copia vieja del navegador
    const recargar = Promise.allSettled(
      propios.map((u) =>
        fetch(u, { cache: "reload", credentials: "same-origin" }),
      ),
    );
    // Máximo 15 s; con internet lento igual recarga
    await Promise.race([recargar, new Promise((r) => setTimeout(r, 15000))]);

    // 3) Caché de la app (Cache Storage) y service worker
    if ("caches" in window) {
      const claves = await caches.keys();
      await Promise.all(claves.map((k) => caches.delete(k)));
    }
    if ("serviceWorker" in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.update().catch(() => {})));
    }
  } catch (e) {
    console.warn("[actualizar app]", e);
  }

  // 4) Recargar con la versión nueva
  window.location.reload();
};
// ===== IFRAME RECARGAS: volver / reenviar datos =====
window._datosParaIframe = null;

function volverDesdeIframe() {
  const iframe = document.querySelector("#sec-recargas iframe");
  if (!iframe) return;

  document.getElementById("iframeBackBtn")?.classList.remove("visible");

  iframe.src = "recargas";

  iframe.addEventListener(
    "load",
    function reenviar() {
      iframe.removeEventListener("load", reenviar);
      reenviarDatosAlIframe(iframe);
    },
    { once: true },
  );
}
window.volverDesdeIframe = volverDesdeIframe;

function reenviarDatosAlIframe(iframe) {
  if (!window._datosParaIframe) return;

  setTimeout(() => {
    try {
      iframe.contentWindow.postMessage(window._datosParaIframe, "*");
    } catch (e) {
      console.warn("No se pudo reenviar datos:", e);
    }
  }, 300);
}

(function () {
  const sec = document.getElementById("sec-recargas");
  const btn = document.getElementById("iframeBackBtn");
  if (!sec || !btn) return;

  const iframe = sec.querySelector("iframe");
  if (!iframe) return;

  iframe.addEventListener("load", function () {
    try {
      const iframeHref = iframe.contentWindow.location.href;
      const esRecargas =
        iframeHref.includes("recargas") || iframeHref === "about:blank";
      if (!esRecargas) btn.classList.add("visible");
      else btn.classList.remove("visible");
    } catch (e) {
      btn.classList.add("visible");
    }
  });
})();

// ============================================================
//  VISIBILIDAD DEL SIDEBAR / MENÚ MÓVIL  (plan + rol)
//
//  Regla:
//   - Plan (DB): solo existe lo que está en true en apartados_dasboard
//   - Admin: ve todo lo que el plan tiene activo
//   - Rol no admin: ve solo lo del plan que el admin le marcó
//   - Sin sesión: solo se ve "Inicio"
//
//  Las claves son las mismas de los ids: sbb-<clave> / mmb-<clave>
// ============================================================
(function () {
  const SECCIONES = [
    "perfil",
    "comprobantes",
    "trabajadores",
    "legal",
    "pedidos",
    "productos",
    "historial",
    "historialgasto_tienda",
    "avisoinsumo",
    "usuarios",
    "fidelizacion",
    "publicidad",
    "mispublicaciones",
    "qr",
    "formularios",
    "recargas",
  ];
  function leer(k) {
    try {
      return JSON.parse(sessionStorage.getItem(k) || "null");
    } catch (e) {
      return null;
    }
  }

  // Estado inicial desde sessionStorage (mismo origen que el iframe de inicio)
  let _sesion = leer("rolActivo");
  let _servicios = leer("serviciosActivos");

  function puedeVer(key) {
    if (!SECCIONES.includes(key)) return true; // "inicio" u otras sin control
    const okPlan = _servicios?.secciones?.[key] === true;
    const okRol =
      !!_sesion &&
      (!!_sesion.esAdmin || (_sesion.permisos || []).includes(key));
    return okPlan && okRol;
  }
  const ID_BOTON = { comprobantes: "comprobante" };
  function aplicar() {
    SECCIONES.forEach((key) => {
      const ver = puedeVer(key);
      const sufijo = ID_BOTON[key] || key;
      [`sbb-${sufijo}`, `mmb-${sufijo}`].forEach((id) => {
        const btn = document.getElementById(id);
        if (btn) btn.style.display = ver ? "" : "none";
      });
    });

    // Ocultar grupos que quedaron sin botones visibles (ignora los "Pronto")
    document
      .querySelectorAll(".sidebar-group, .mobile-menu-group")
      .forEach((g) => {
        const hijos = [
          ...g.querySelectorAll(
            ".sidebar-btn, .mobile-menu-item:not(.mobile-menu-item-disabled)",
          ),
        ];
        g.style.display = hijos.some((b) => b.style.display !== "none")
          ? ""
          : "none";
      });

    // Si la sección abierta ya no está permitida, volver a Inicio
    if (_servicios !== null && window.PanelPerfil?.showSection) {
      const activa = document.querySelector(".section.active");
      let key = activa?.id?.replace(/^sec-/, "");
      if (key === "comprobante") key = "comprobantes";
      if (key && SECCIONES.includes(key) && !puedeVer(key)) {
        window.PanelPerfil.showSection("inicio");
      }
    }
  }

  window.PanelVisibilidad = { aplicar, puedeVer };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", aplicar);
  } else {
    aplicar();
  }

  window.addEventListener("message", (e) => {
    if (e.origin !== window.location.origin) return;
    if (e.data?.type === "ROL_ACTIVO_UPDATE") {
      _sesion = e.data.rol;
      aplicar();
    }
    if (e.data?.type === "SERVICIOS_UPDATE") {
      _servicios = e.data.servicios;
      window.setServiciosParaPublicidad?.(
        e.data.servicios_completo || e.data.servicios,
      );
      aplicar();
    }
  });
})();
// ids reales de los frames cuando no coinciden con la clave del plan
const SECCION_DOM = { comprobantes: "comprobante" };
const LOADERS = {
  publicidad: "loadPublicidad",
  fidelizacion: "loadFidelizacion",
  mispublicaciones: "loadMisPublicaciones",
  qr: "loadQr",
  historialgasto: "loadHistorial_gastos",
  productos: "loadProductos",
  historial: "loadHistorial",
  pedidos: "load_pedidos_vivos",
  legal: "loadLegal",
  formularios: "loadFormularios",
};

window.addEventListener("message", function (e) {
  if (e.origin !== window.location.origin) return;
  const { tipo, seccion } = e.data || {};
  if (tipo !== "NAVEGAR") return;

  const destino = seccion || "perfil";
  let destinoKey = destino === "comprobante" ? "comprobantes" : destino;
  if (destinoKey === "historialgasto") destinoKey = "historialgasto_tienda";

  // Bloqueo final: si plan o rol no lo permiten, no se abre
  if (window.PanelVisibilidad && !window.PanelVisibilidad.puedeVer(destinoKey))
    return;

  const P = window.PanelPerfil;
  if (P) {
    const fn = LOADERS[destino];
    if (fn && typeof P[fn] === "function") P[fn]();
    else if (typeof P.showSection === "function")
      P.showSection(SECCION_DOM[destino] || destino);
  }

  if (destino === "recargas") {
    const iframe = document.querySelector("#sec-recargas iframe");
    if (iframe) {
      iframe.src = "about:blank";
      setTimeout(() => {
        iframe.src = "recargas";
        iframe.addEventListener(
          "load",
          function () {
            setTimeout(() => {
              if (window._datosParaIframe) {
                iframe.contentWindow.postMessage(window._datosParaIframe, "*");
              }
            }, 300);
          },
          { once: true },
        );
      }, 50);
    }
  }
});

// ===== SINCRONIZAR SALDO / PUBLICIDAD / PLANES ENTRE IFRAMES =====
window.addEventListener("message", function (e) {
  const tipo = e.data?.type;
  if (!["SALDO_UPDATE", "PUBLICIDAD_UPDATE", "PLANES_UPDATE"].includes(tipo))
    return;

  if (tipo === "SALDO_UPDATE") {
    window._saldoActual = e.data.saldo;
  }

  document.querySelectorAll("iframe").forEach((iframe) => {
    try {
      iframe.contentWindow.postMessage(e.data, "*");
    } catch (err) {}
  });
});

// ===== SERVICIOS → todos los iframes =====
window._serviciosCompleto = window._serviciosCompleto || null;

function enviarServicios(iframe) {
  if (!iframe || !window._serviciosCompleto) return;
  try {
    iframe.contentWindow.postMessage(
      { type: "SERVICIOS_UPDATE", servicios: window._serviciosCompleto },
      window.location.origin,
    );
  } catch (e) {}
}

// Cada iframe que termine de cargar recibe el último plan guardado
document
  .querySelectorAll("iframe")
  .forEach((f) => f.addEventListener("load", () => enviarServicios(f)));

window.addEventListener("message", (e) => {
  if (e.origin !== window.location.origin) return;

  if (e.data?.type === "SERVICIOS_UPDATE") {
    window._serviciosCompleto =
      e.data.servicios_completo || e.data.servicios || null;
    document.querySelectorAll("iframe").forEach(enviarServicios);
  }
  if (e.data?.type === "PEDIR_DATOS_TIENDA") {
    const origen = [...document.querySelectorAll("iframe")].find(
      (f) => f.contentWindow === e.source,
    );
    enviarServicios(origen);
  }
});

// ===== PERMISOS → iframe fidelización =====
function enviarPermisosFidelizacion() {
  const f = document.getElementById("iffidelizacion");
  const cp =
    window._serviciosCompleto?.cliente_y_fidelizacion?.cupones_puntos || {};
  const max = Number(cp.maximo_cupones);
  try {
    f?.contentWindow?.postMessage(
      {
        type: "permisos_fidelizacion",
        programa: cp.activo === true,
        cupones: cp.creacion_cupones === true,
        maximo: Number.isFinite(max) ? max : null,
      },
      window.location.origin,
    );
  } catch (e) {}
}

document
  .getElementById("iffidelizacion")
  ?.addEventListener("load", enviarPermisosFidelizacion);

window.addEventListener("message", (e) => {
  if (e.origin !== window.location.origin) return;
  if (
    e.data?.type === "SERVICIOS_UPDATE" ||
    e.data?.type === "PEDIR_PERMISOS_FIDELIZACION"
  ) {
    enviarPermisosFidelizacion();
  }
});

(function () {
  const esIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone =
    matchMedia("(display-mode: standalone)").matches ||
    navigator.standalone === true;
  let promptInstalar = window.__pwaPrompt || null;

  const estado = () => ({
    tipo: "PWA_ESTADO",
    instalable: !!promptInstalar,
    ios: esIOS && !standalone && !promptInstalar,
    instalada: standalone,
  });
  const avisar = () => {
    try {
      document
        .getElementById("iframeInicio")
        ?.contentWindow?.postMessage(estado(), window.location.origin);
    } catch (e) {}
  };

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    promptInstalar = e;
    avisar();
  });
  window.addEventListener("appinstalled", () => {
    promptInstalar = null;
    avisar();
  });
  document.getElementById("iframeInicio")?.addEventListener("load", avisar);

  function configurarPWA() {
    const t = sessionStorage.getItem("tiendaId");
    const l = sessionStorage.getItem("localidad");
    if (!t || !l) return;

    const params = new URLSearchParams(location.search);
    const dep = params.get("departamento") || "";
    const prov = params.get("provincia") || "";

    document.getElementById("pwaManifest").href =
      `/api/manifest?id=${encodeURIComponent(t)}` +
      `&l=${encodeURIComponent(l)}` +
      (dep ? `&d=${encodeURIComponent(dep)}` : "") +
      (prov ? `&pv=${encodeURIComponent(prov)}` : "") +
      `&panel=1&s=${encodeURIComponent(location.pathname)}`;
  }
  configurarPWA();

  window.addEventListener("message", async (e) => {
    if (e.origin !== window.location.origin) return;
    const d = e.data || {};
    if (d.tipo === "DATOS_PWA") configurarPWA();
    if (d.tipo === "PEDIR_PWA_ESTADO") avisar();
    if (d.tipo === "INSTALAR_APP" && promptInstalar) {
      promptInstalar.prompt();
      await promptInstalar.userChoice;
      promptInstalar = null;
      avisar();
    }
  });
})();
