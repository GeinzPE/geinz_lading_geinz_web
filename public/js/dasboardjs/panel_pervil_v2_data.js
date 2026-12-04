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
  updateDoc,
  arrayRemove,
  deleteField,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { db, app } from "../db/db.js";
import { tiendaDoc } from "../rutas/rutas.js";

const auth = getAuth(app);

const PWA_KEYS = ["pwa_tiendaId", "pwa_localidad", "rolActivo_pwa"];
// Copias por negocio ("clave:<idNegocio>") de cada app instalada
const PWA_POR_NEGOCIO = /^(pwa_localidad|rolActivo_pwa|departamento_pwa|provincia_pwa):/;
function limpiarSinPWA() {
  const claves = [
    ...PWA_KEYS,
    ...Object.keys(localStorage).filter((k) => PWA_POR_NEGOCIO.test(k)),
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
});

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
      await updateDoc(userRef, {
        tienda_propietario: deleteField(),
        id_tienda_propietario: deleteField(), // campo viejo, por si quedó
      });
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
