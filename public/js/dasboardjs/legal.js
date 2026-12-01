// ══════════════════════════════════════════
//  LEGAL.JS — conexión real a Firestore
//  Usa las rutas de ../rutas/rutas.js
// ══════════════════════════════════════════
import {
  getDoc,
  setDoc,
  updateDoc,
  onSnapshot,
  serverTimestamp,
  query,
  orderBy,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { db, auth } from "../db/db.js";
// Import con "* as" para que, si todavía no creaste cookiesWebDoc en rutas.js,
// la página NO se rompa (usa un respaldo automático).
import * as RUTAS from "../rutas/rutas.js";

const {
  tiendaDoc,
  data_user_logeado,
  libroReclamacionesConfigDoc,
  reclamacionesCol,
  reclamacionDoc,
  politicasPrivacidadDoc,
  terminosCondicionesDoc,
} = RUTAS;

// Documento de cookies: usa RUTAS.cookiesWebDoc si existe; si no, lo crea
// como "hermano" del documento de políticas (misma carpeta, id "cookies_web").
function cookiesDocRef(localidad, negocioId) {
  if (typeof RUTAS.cookiesWebDoc === "function") {
    return RUTAS.cookiesWebDoc(localidad, negocioId);
  }
  return politicasPrivacidadDoc(localidad, negocioId).parent.doc("cookies_web");
}

// ══════════════════════════════════════════
//  ESTADO GLOBAL DEL MÓDULO
// ══════════════════════════════════════════
let _localidad = null;
let _negocioId = null;
const _editorLegalRefs = {}; // se llena dentro de initEditorLegalTexto

// ══════════════════════════════════════════
//  SKELETON: mientras <body> tenga "cargando", se ven barras con brillo
// ══════════════════════════════════════════
function mostrarSkeleton() {
  document.body.classList.add("cargando");
}
function ocultarSkeleton() {
  document.body.classList.remove("cargando");
}

// ══════════════════════════════════════════
//  PLAN: qué ítems de Legal están activos en la DB
//  (Cookies web es obligatoria: no depende del plan)
// ══════════════════════════════════════════
const RUTAS_LEGAL = {
  libro: "mi_negocio.legal.libro_reclamaciones",
  politicas: "mi_negocio.legal.politicas",
  terminos: "mi_negocio.legal.terminos",
};
const PLAN_LEGAL = { libro: false, politicas: false, terminos: false };

const _nodo = (obj, ruta) => ruta.split(".").reduce((o, k) => o?.[k], obj);
const _on = (v, def) => (v === undefined ? def : v === true);
const _flag = (s, ruta, def = false) => _on(_nodo(s, ruta), def);

const ELEMENTOS_LEGAL = {
  libro: () => [
    document.getElementById("tabBtnLibro"),
    document.getElementById("tabBtnReclamos"),
    document.getElementById("panelLibro"),
    document.getElementById("panelReclamos"),
    document.getElementById("toggleLibro")?.closest(".sub-toggle-row"),
  ],
  politicas: () => [
    document.getElementById("tabBtnPoliticas"),
    document.getElementById("panelPoliticas"),
    document.getElementById("togglePoliticas")?.closest(".sub-toggle-row"),
  ],
  terminos: () => [
    document.getElementById("tabBtnTerminos"),
    document.getElementById("panelTerminos"),
    document.getElementById("toggleTerminos")?.closest(".sub-toggle-row"),
  ],
};

function activarTab(tab) {
  document
    .querySelectorAll(".legal-tab")
    .forEach((b) => b.classList.remove("active"));
  document
    .querySelectorAll(".tab-panel")
    .forEach((p) => p.classList.remove("active"));
  document
    .querySelector(`.legal-tab[data-tab="${tab}"]`)
    ?.classList.add("active");
  document
    .getElementById("panel" + tab.charAt(0).toUpperCase() + tab.slice(1))
    ?.classList.add("active");
}

function aplicarPlanLegal(servicios) {
  if (!servicios) return;

  Object.keys(RUTAS_LEGAL).forEach((k) => {
    PLAN_LEGAL[k] = _flag(servicios, RUTAS_LEGAL[k], false);
    ELEMENTOS_LEGAL[k]().forEach((el) =>
      el?.classList.toggle("plan-oculto", !PLAN_LEGAL[k]),
    );
  });

  // si la pestaña activa quedó oculta, abrir la primera visible
  const tabs = [...document.querySelectorAll(".legal-tab")];
  const activa = tabs.find((b) => b.classList.contains("active"));
  if (!activa || activa.classList.contains("plan-oculto")) {
    const primera = tabs.find((b) => !b.classList.contains("plan-oculto"));
    if (primera) activarTab(primera.dataset.tab);
  }

  // si no queda ningún ítem de visibilidad, ocultar la tarjeta de visibilidad
  const alguno = Object.values(PLAN_LEGAL).some(Boolean);
  document
    .querySelector(".master-card")
    ?.classList.toggle("plan-oculto", !alguno);
}

// ══════════════════════════════════════════
//  MENSAJES DEL PADRE (dashboard)
//  El listener se registra al INICIO para no perder la respuesta.
// ══════════════════════════════════════════
let _resolverNegocioPadre;
const _negocioDelPadre = new Promise((res) => (_resolverNegocioPadre = res));

window.addEventListener("message", (e) => {
  if (e.origin !== window.location.origin) return;
  if (e.data?.type === "SERVICIOS_UPDATE") aplicarPlanLegal(e.data.servicios);
  if (e.data?.type === "DATOS_TIENDA") {
    const { localidad, id } = e.data;
    if (localidad && id) _resolverNegocioPadre({ localidad, id });
  }
});

// pedir el doc al padre
window.parent.postMessage(
  { type: "PEDIR_DATOS_TIENDA" },
  window.location.origin,
);

// ══════════════════════════════════════════
//  HELPERS
// ══════════════════════════════════════════
function pick(obj = {}, keys = []) {
  for (const k of keys) {
    if (obj[k] !== undefined && obj[k] !== null) return obj[k];
  }
  return undefined;
}

const esc = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

function capitalizar(str) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function showToast(msg) {
  const el = document.getElementById("legalToast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove("show"), 2600);
}

function fmtFecha(ts) {
  if (!ts?.toDate) return "—";
  return ts.toDate().toLocaleDateString("es-PE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function estadoLabel(estado) {
  return (
    (estado || "pendiente").charAt(0).toUpperCase() +
    (estado || "pendiente").slice(1)
  );
}
function estadoClase(estado) {
  const map = {
    pendiente: "status-pendiente",
    respondido: "status-respondido",
    resuelto: "status-resuelto",
    rechazado: "status-rechazado",
  };
  return map[estado] || "status-pendiente";
}
function iniciales(nombre = "", apellido = "") {
  const a = (nombre || "").trim().charAt(0);
  const b = (apellido || "").trim().charAt(0);
  const val = (a + b).toUpperCase();
  return val || "?";
}

// ══════════════════════════════════════════
//  GENERACIÓN DE DOCUMENTOS LEGALES CON IA
//  (libro, políticas y términos. Cookies NO usa IA)
// ══════════════════════════════════════════
const CLOUD_FUNCTION_GENERAR_DOC_LEGAL =
  "https://generardocumentolegal-oixttik5rq-uc.a.run.app";

const TITULOS_IA = {
  politica_privacidad: "Política de privacidad",
  terminos_condiciones: "Términos y condiciones",
};

const CAMPOS_DATOS_IA = [
  ["nombre_comercial", "Nombre del negocio", "input"],
  ["razon_social", "Razón social", "input"],
  ["ruc", "RUC", "input"],
  ["telefono", "Teléfono", "input"],
  ["direccion", "Dirección", "input"],
  ["categoria", "Rubro / categoría", "input"],
  ["descripcion", "Describe tu negocio", "textarea"],
];

const CAMPOS_RESP_IA = {
  libro_reclamaciones: [
    ["descripcion_operacion", "¿Qué vendes o qué servicio ofreces?"],
    ["informacion_adicional", "Algo más que quieras incluir"],
  ],
  politica_privacidad: [
    [
      "datos_personales",
      "¿Qué datos personales pides a tus clientes? (nombre, correo, teléfono…)",
    ],
    ["uso_datos", "¿Para qué usas esos datos?"],
    ["marketing", "¿Les envías promociones o publicidad?"],
    [
      "terceros",
      "¿Compartes datos con terceros? (pasarela de pago, delivery…)",
    ],
    ["informacion_adicional", "Algo más que quieras incluir"],
  ],
  terminos_condiciones: [
    ["descripcion_operacion", "¿Qué vendes o qué servicio ofreces?"],
    ["cambios_devoluciones", "¿Cómo manejas cambios y devoluciones?"],
    ["entrega", "¿Cómo y en cuánto tiempo entregas?"],
    ["informacion_adicional", "Algo más que quieras incluir"],
  ],
};

// Llama a la Cloud Function (protocolo "callable" de Firebase v2)
async function llamarGenerarDocumentoLegal(
  tipo_documento,
  datos_negocio,
  respuestas_negocio,
) {
  const headers = { "Content-Type": "application/json" };
  const user = auth.currentUser;
  if (user) {
    const token = await user.getIdToken();
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(CLOUD_FUNCTION_GENERAR_DOC_LEGAL, {
    method: "POST",
    headers,
    body: JSON.stringify({
      data: { tipo_documento, datos_negocio, respuestas_negocio },
    }),
  });

  const json = await res.json();

  if (json.error) {
    throw new Error(json.error.message || "Error generando el documento");
  }
  if (json.result?.success === false) {
    throw new Error(
      json.result.error?.message || "No se pudo generar el documento",
    );
  }
  return json.result;
}

function renderPreguntasPendientes(containerId, preguntas, onReenviar) {
  const cont = document.getElementById(containerId);
  if (!cont) return;
  cont.innerHTML = "";

  if (!preguntas || !preguntas.length) {
    cont.classList.add("hidden");
    return;
  }

  cont.classList.remove("hidden");

  const respuestas = {};
  preguntas.forEach((p) => {
    const wrap = document.createElement("div");
    wrap.innerHTML = `
      <label class="field-label">${esc(p.pregunta)}</label>
      <textarea class="field-textarea" rows="2" data-campo="${esc(p.campo)}"></textarea>
    `;
    wrap.querySelector("textarea").addEventListener("input", (e) => {
      respuestas[p.campo] = e.target.value;
    });
    cont.appendChild(wrap);
  });

  const btn = document.createElement("button");
  btn.className = "btn-primary mt-1";
  btn.textContent = "Reenviar con estas respuestas";
  btn.addEventListener("click", () => onReenviar(respuestas));
  cont.appendChild(btn);
}

// Quita todo el formato markdown que pueda devolver la IA
function limpiarMarkdown(texto) {
  if (!texto) return "";
  return String(texto)
    .replace(/```[a-z]*\n?/gi, "")
    .replace(/^\s{0,3}#{1,6}\s*/gm, "")
    .replace(/^\s*>\s?/gm, "")
    .replace(/^\s*[*\-+•]\s+/gm, "• ")
    .replace(/\*\*\*(.+?)\*\*\*/g, "$1")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/__(.+?)__/g, "$1")
    .replace(/\*(.+?)\*/g, "$1")
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1 ($2)")
    .replace(/\*+/g, "")
    .replace(/^\s*[-_*]{3,}\s*$/gm, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function contenidoAParrafos(contenido) {
  return limpiarMarkdown(contenido)
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter((p) => p.length);
}

// Lee el negocio y lo traduce a los nombres que espera la Cloud Function
async function obtenerDatosNegocioParaIA(tipoDocumento) {
  const snap = await getDoc(tiendaDoc(_localidad, "tiendas", _negocioId));
  const t = snap.exists() ? snap.data() : {};

  let libro = {};
  try {
    const ls = await getDoc(
      libroReclamacionesConfigDoc(_localidad, _negocioId),
    );
    libro = ls.exists() ? ls.data() : {};
  } catch (_) {}

  const mc = t.metodo_contacto || {};
  const ub = t.ubicacion || {};
  const telefono =
    (mc.whatsapp?.estado && mc.whatsapp?.numero) ||
    (mc.llamada?.estado && mc.llamada?.numero) ||
    mc.whatsapp?.numero ||
    mc.llamada?.numero ||
    "";
  const ig = mc.instagram?.nombre || "";
  const redes = {};
  if (ig) redes.instagram = ig.startsWith("@") ? ig : "@" + ig;

  const datos = {
    nombre_comercial: t.nombre_tienda || "",
    razon_social:
      document.getElementById("libroRazonSocial")?.value.trim() ||
      libro.razon_social ||
      libro["razon social"] ||
      "",
    ruc: document.getElementById("libroRuc")?.value.trim() || libro.ruc || "",
    telefono,
    direccion: ub["dirección"] || ub.direccion || "",
    pais: "Perú",
    categoria: t.categoria || "",
    subcategoria: t.subcategoria || "",
    descripcion: t.descripcion || "",
    descripcion_seo: t.descripcion_seo || "",
    horario: t.horario || "",
    metodos_pago: t.metodos_pago || "",
    redes_sociales: redes,
  };

  const guardadas = t.legal_ia?.[tipoDocumento] || {};
  return { datos, guardadas };
}

function abrirModalDatosIA(tipoDocumento, titulo, datos, guardadas, onGenerar) {
  const overlay = document.createElement("div");
  overlay.className = "drawer-overlay";
  const panel = document.createElement("aside");
  panel.className = "drawer-panel";

  const campo = (grupo, key, label, tipo, valor) => `
    <div>
      <label class="field-label">${esc(label)}</label>
      ${
        tipo === "textarea"
          ? `<textarea class="field-textarea" rows="3" data-grupo="${grupo}" data-campo="${key}">${esc(valor)}</textarea>`
          : `<input class="field-input" data-grupo="${grupo}" data-campo="${key}" value="${esc(valor)}">`
      }
    </div>`;

  const htmlDatos = CAMPOS_DATOS_IA.map(([k, l, tp]) =>
    campo("datos", k, l, tp, datos[k] || ""),
  ).join("");
  const htmlResp = (CAMPOS_RESP_IA[tipoDocumento] || [])
    .map(([k, l]) => campo("resp", k, l, "textarea", guardadas[k] || ""))
    .join("");

  const TEXTO_BTN = "✨ Generar documento";

  panel.innerHTML = `
    <div class="flex items-center justify-between mb-4">
      <h3 class="text-[16px] font-bold">Generar ${esc(titulo)}</h3>
      <button class="btn-ghost !px-3 !py-2" data-cerrar type="button">✕</button>
    </div>
    <p class="field-hint" style="margin:0 0 18px">
      Usamos los datos de tu negocio. Revisa, corrige o completa lo que quieras.
      Lo que dejes vacío se redactará de forma genérica.
    </p>
    <div class="space-y-4">
      <p class="drawer-section-label">Datos de tu negocio</p>
      ${htmlDatos}
      <p class="drawer-section-label" style="margin-top:8px">Información para el documento (opcional)</p>
      ${htmlResp}
      <button class="btn-primary w-full" data-generar type="button">${TEXTO_BTN}</button>
    </div>`;

  document.body.append(overlay, panel);
  requestAnimationFrame(() => {
    overlay.classList.add("open");
    panel.classList.add("open");
  });

  let ocupado = false;

  const cerrar = (desdeAtras = false) => {
    if (!desdeAtras) window.ModalBack?.cerrado("modalIA");
    overlay.classList.remove("open");
    panel.classList.remove("open");
    setTimeout(() => {
      overlay.remove();
      panel.remove();
    }, 350);
  };

  // Atrás: si está generando, no cierra y se vuelve a registrar
  const alAtras = () => {
    if (ocupado) {
      window.ModalBack?.abrir("modalIA", alAtras);
      return;
    }
    cerrar(true);
  };
  window.ModalBack?.abrir("modalIA", alAtras);

  const btnGen = panel.querySelector("[data-generar]");
  const campos = () => panel.querySelectorAll("[data-grupo]");

  overlay.addEventListener("click", () => {
    if (!ocupado) cerrar();
  });
  panel.querySelector("[data-cerrar]").addEventListener("click", () => {
    if (!ocupado) cerrar();
  });

  btnGen.addEventListener("click", async () => {
    if (ocupado) return;

    const datosOut = { ...datos };
    const respOut = {};
    campos().forEach((el) => {
      const v = el.value.trim();
      if (el.dataset.grupo === "datos") datosOut[el.dataset.campo] = v;
      else if (v) respOut[el.dataset.campo] = v;
    });

    ocupado = true;
    btnGen.disabled = true;
    btnGen.innerHTML = `<span style="display:inline-block;width:14px;height:14px;border-radius:50%;border:2px solid rgba(255,255,255,.35);border-top-color:#fff;animation:spin .7s linear infinite;vertical-align:-2px;margin-right:8px"></span>Generando...`;
    campos().forEach((el) => (el.disabled = true));

    try {
      await onGenerar({ datos: datosOut, respuestas: respOut });
      cerrar();
    } catch (e) {
      console.error(e);
      showToast("No se pudo generar con IA: " + e.message);
      ocupado = false;
      btnGen.disabled = false;
      btnGen.textContent = TEXTO_BTN;
      campos().forEach((el) => (el.disabled = false));
    }
  });
}

function guardarRespuestasIA(tipoDocumento, respuestas) {
  updateDoc(tiendaDoc(_localidad, "tiendas", _negocioId), {
    [`legal_ia.${tipoDocumento}`]: respuestas,
  }).catch((e) =>
    console.warn("No se pudieron guardar las respuestas de IA:", e),
  );
}

async function abrirFlujoIA(btn, tipoDocumento, titulo, onResultado) {
  if (!btn || btn.disabled) return;
  const original = btn.textContent;
  btn.disabled = true;
  btn.textContent = "Abriendo...";
  try {
    const { datos, guardadas } = await obtenerDatosNegocioParaIA(tipoDocumento);
    abrirModalDatosIA(
      tipoDocumento,
      titulo,
      datos,
      guardadas,
      async (entrada) => {
        guardarRespuestasIA(tipoDocumento, entrada.respuestas);
        const resultado = await llamarGenerarDocumentoLegal(
          tipoDocumento,
          entrada.datos,
          entrada.respuestas,
        );
        onResultado(resultado, entrada);
      },
    );
  } catch (e) {
    console.error(e);
    showToast("No se pudo abrir: " + e.message);
  } finally {
    btn.disabled = false;
    btn.textContent = original;
  }
}

// ── Libro de reclamaciones ──
function generarIALibro() {
  abrirFlujoIA(
    document.getElementById("btnGenerarIALibro"),
    "libro_reclamaciones",
    "Libro de reclamaciones",
    (resultado, entrada) => aplicarResultadoLibro(resultado, entrada),
  );
}

function aplicarResultadoLibro(resultado, entrada) {
  if (resultado.contenido) {
    if (resultado.titulo)
      document.getElementById("libroTitulo").value = limpiarMarkdown(
        resultado.titulo,
      );
    document.getElementById("libroDescripcion").value = limpiarMarkdown(
      resultado.contenido,
    );
    if (entrada.datos.ruc)
      document.getElementById("libroRuc").value = entrada.datos.ruc;
    if (entrada.datos.razon_social)
      document.getElementById("libroRazonSocial").value =
        entrada.datos.razon_social;
    if (resultado.campos) aplicarCamposIALibro(resultado.campos);
    showToast("Generado con IA. Revisa y guarda los cambios.");
  }
  renderPreguntasPendientes(
    "iaLibroPendientes",
    resultado.preguntas_pendientes,
    async (nuevas) => {
      try {
        const respuestas = { ...entrada.respuestas, ...nuevas };
        const r2 = await llamarGenerarDocumentoLegal(
          "libro_reclamaciones",
          entrada.datos,
          respuestas,
        );
        aplicarResultadoLibro(r2, { datos: entrada.datos, respuestas });
      } catch (e) {
        showToast("No se pudo generar con IA: " + e.message);
      }
    },
  );
}

// ── Políticas de privacidad / Términos y condiciones ──
function generarIASeccion(prefix, tipoDocumento) {
  abrirFlujoIA(
    document.getElementById(`btnGenerarIA${capitalizar(prefix)}`),
    tipoDocumento,
    TITULOS_IA[tipoDocumento] || "documento",
    (resultado, entrada) =>
      aplicarResultadoTexto(resultado, prefix, entrada, tipoDocumento),
  );
}

function aplicarResultadoTexto(resultado, prefix, entrada, tipoDocumento) {
  if (resultado.contenido) {
    const parrafos = contenidoAParrafos(resultado.contenido);
    _editorLegalRefs[prefix]?.setContenido(
      limpiarMarkdown(resultado.titulo),
      parrafos,
    );
    showToast("Generado con IA. Revisa y guarda los cambios.");
  }
  renderPreguntasPendientes(
    `ia${capitalizar(prefix)}Pendientes`,
    resultado.preguntas_pendientes,
    async (nuevas) => {
      try {
        const respuestas = { ...entrada.respuestas, ...nuevas };
        const r2 = await llamarGenerarDocumentoLegal(
          tipoDocumento,
          entrada.datos,
          respuestas,
        );
        aplicarResultadoTexto(
          r2,
          prefix,
          { datos: entrada.datos, respuestas },
          tipoDocumento,
        );
      } catch (e) {
        showToast("No se pudo generar con IA: " + e.message);
      }
    },
  );
}

// ══════════════════════════════════════════
//  0) RESOLVER NEGOCIO ACTUAL (localidad + id)
// ══════════════════════════════════════════
function mostrarErrorNegocio(motivo, dataDebug) {
  ocultarSkeleton();
  const wrap = document.querySelector(".legal-wrap");
  const box = document.createElement("div");
  box.className = "card p-5 mb-6";
  box.style.border = "1px solid rgba(255,107,107,.4)";
  box.innerHTML = `
    <p style="color:#ff6b6b;font-weight:800;font-size:14px;margin:0 0 8px">
      No pude detectar tu negocio (localidad / id)
    </p>
    <p style="color:#d4d4d8;font-size:13px;line-height:1.6;margin:0 0 10px">
      Motivo: ${esc(motivo)}. Copia esto y pásaselo a Claude para conectar la ruta correcta:
    </p>
    <pre style="background:#000;padding:10px;border-radius:10px;font-size:11px;color:#9c9ca3;overflow:auto;max-height:220px">${esc(JSON.stringify(dataDebug, null, 2))}</pre>
  `;
  wrap?.prepend(box);
}

// Pide el negocio al padre y REINTENTA cada 800 ms hasta que conteste
function pedirNegocioAlPadre(timeoutMs = 15000) {
  return new Promise((resolve) => {
    const pedir = () =>
      window.parent.postMessage(
        { type: "PEDIR_DATOS_TIENDA" },
        window.location.origin,
      );

    pedir();
    const intervalo = setInterval(pedir, 800);

    const t = setTimeout(() => {
      clearInterval(intervalo);
      resolve(null);
    }, timeoutMs);

    _negocioDelPadre.then((n) => {
      clearTimeout(t);
      clearInterval(intervalo);
      resolve(n);
    });
  });
}

async function resolverNegocioActual() {
  // 1) lo que ya haya definido el dashboard
  if (window.NEGOCIO_ACTUAL?.localidad && window.NEGOCIO_ACTUAL?.id) {
    return {
      localidad: window.NEGOCIO_ACTUAL.localidad,
      id: window.NEGOCIO_ACTUAL.id,
    };
  }
  const sLoc =
    sessionStorage.getItem("negocioLocalidad") ||
    sessionStorage.getItem("localidad");
  const sId =
    sessionStorage.getItem("negocioId") || sessionStorage.getItem("id");
  if (sLoc && sId) return { localidad: sLoc, id: sId };

  // 2) preguntarle al dashboard (padre)
  const delPadre = await pedirNegocioAlPadre();
  if (delPadre) return delPadre;

  // 3) último recurso: doc del usuario (solo si tiene tienda_propietario)
  return new Promise((resolve) => {
    onAuthStateChanged(auth, async (user) => {
      if (!user) {
        mostrarErrorNegocio("no hay sesión activa", {});
        return resolve(null);
      }
      try {
        const snap = await getDoc(data_user_logeado(user.uid));
        const p = snap.data()?.tienda_propietario;
        if (p?.id_negocio && p?.distrito) {
          return resolve({ localidad: p.distrito, id: p.id_negocio });
        }
        mostrarErrorNegocio(
          "el dashboard no envió el negocio y el usuario no tiene tienda_propietario",
          {},
        );
        resolve(null);
      } catch (e) {
        mostrarErrorNegocio("error leyendo el usuario: " + e.message, {});
        resolve(null);
      }
    });
  });
}

// ══════════════════════════════════════════
//  1) VISIBILIDAD EN EL PERFIL — footer{ libro_reclamaciones, politicas_privacidad, terminos_condiciones }
//  Devuelve una promesa que se cumple con la PRIMERA lectura (para el skeleton)
// ══════════════════════════════════════════
function initFooterConfig() {
  const ref = tiendaDoc(_localidad, "tiendas", _negocioId);

  const toggleLibro = document.getElementById("toggleLibro");
  const togglePoliticas = document.getElementById("togglePoliticas");
  const toggleTerminos = document.getElementById("toggleTerminos");

  [toggleLibro, togglePoliticas, toggleTerminos].forEach((toggle) => {
    toggle.addEventListener("change", async () => {
      const campo = toggle.dataset.config;
      try {
        await updateDoc(ref, { [`footer.${campo}`]: toggle.checked });
        showToast("Actualizado");
      } catch (e) {
        console.error(e);
        toggle.checked = !toggle.checked;
        showToast("No se pudo actualizar, intenta de nuevo");
      }
    });
  });

  return new Promise((resolve) => {
    onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          const footer = snap.data().footer || {};
          toggleLibro.checked = footer.libro_reclamaciones === true;
          togglePoliticas.checked = footer.politicas_privacidad === true;
          toggleTerminos.checked = footer.terminos_condiciones === true;
          actualizarTabsDisponibles(footer);
        }
        resolve();
      },
      (e) => {
        console.error(e);
        resolve();
      },
    );
  });
}

function actualizarTabsDisponibles(footer) {
  document.getElementById("tabBtnLibro").disabled = !footer.libro_reclamaciones;
  document.getElementById("tabBtnPoliticas").disabled =
    !footer.politicas_privacidad;
  document.getElementById("tabBtnTerminos").disabled =
    !footer.terminos_condiciones;
  // Cookies web NO se deshabilita nunca: es obligatoria
}

// ══════════════════════════════════════════
//  2) LIBRO DE RECLAMACIONES — config
// ══════════════════════════════════════════
const CAMPOS_LIBRO_DEFAULT = {
  nombre: true,
  apellido: true,
  tipo_documento: true,
  correo: true,
  direcion_consumidor: true,
  padre_madre_apoderado: false,
  pedido_consumidor: true,
  monto_reclamacion: true,
  descripcion: true,
  detalle: true,
  envio_imagenes: false,
};

const ETIQUETAS_CAMPOS_LIBRO = {
  nombre: "Nombre",
  apellido: "Apellido",
  tipo_documento: "Tipo de documento",
  correo: "Correo",
  direcion_consumidor: "Dirección del consumidor",
  padre_madre_apoderado: "Padre / madre / apoderado",
  pedido_consumidor: "Pedido del consumidor",
  monto_reclamacion: "Monto reclamado",
  descripcion: "Descripción",
  detalle: "Detalle",
  envio_imagenes: "Envío de imágenes",
};

function pintarCamposLibro(campos) {
  const grid = document.getElementById("libroCamposGrid");
  grid.innerHTML = "";
  Object.entries(campos).forEach(([campo, activo]) => {
    const label =
      ETIQUETAS_CAMPOS_LIBRO[campo] ||
      campo.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
    const row = document.createElement("label");
    row.className = "checkbox-row";
    row.innerHTML = `<input type="checkbox" data-campo="${esc(campo)}" ${activo ? "checked" : ""}> <span class="text-[12.5px]">${esc(label)}</span>`;
    grid.appendChild(row);
  });
}

function aplicarCamposIALibro(campos) {
  const grid = document.getElementById("libroCamposGrid");
  Object.entries(campos || {}).forEach(([campo, activo]) => {
    const chk = grid.querySelector(`input[data-campo="${campo}"]`);
    if (chk) chk.checked = activo === true;
  });
}

async function initLibroReclamaciones() {
  const ref = libroReclamacionesConfigDoc(_localidad, _negocioId);
  const grid = document.getElementById("libroCamposGrid");

  // el botón de guardar se conecta de una vez (ya no espera a la lectura)
  document
    .getElementById("btnGuardarLibro")
    .addEventListener("click", async () => {
      const btn = document.getElementById("btnGuardarLibro");
      const hint = document.getElementById("libroSavedHint");
      btn.disabled = true;
      btn.textContent = "Guardando...";
      try {
        const camposActualizados = {};
        grid.querySelectorAll("input[data-campo]").forEach((chk) => {
          camposActualizados[chk.dataset.campo] = chk.checked;
        });
        await setDoc(
          ref,
          {
            titulo: document.getElementById("libroTitulo").value.trim(),
            ruc: document.getElementById("libroRuc").value.trim(),
            razon_social: document
              .getElementById("libroRazonSocial")
              .value.trim(),
            descripcion: document
              .getElementById("libroDescripcion")
              .value.trim(),
            campos: camposActualizados,
          },
          { merge: true },
        );
        hint.textContent = "Guardado ✓";
        showToast("Libro de reclamaciones actualizado");
        setTimeout(() => (hint.textContent = ""), 2500);
      } catch (e) {
        console.error(e);
        showToast("No se pudo guardar, intenta de nuevo");
      } finally {
        btn.disabled = false;
        btn.textContent = "Guardar cambios";
      }
    });

  const snap = await getDoc(ref);
  const d = snap.exists() ? snap.data() : {};

  document.getElementById("libroTitulo").value = pick(d, ["titulo"]) || "";
  document.getElementById("libroRuc").value = pick(d, ["ruc"]) || "";
  document.getElementById("libroRazonSocial").value =
    pick(d, ["razon_social", "razon social"]) || "";
  document.getElementById("libroDescripcion").value =
    pick(d, ["descripcion"]) || "";

  // mezcla con los defaults para que negocios antiguos también vean los campos nuevos
  pintarCamposLibro({ ...CAMPOS_LIBRO_DEFAULT, ...(d.campos || {}) });
}

// ══════════════════════════════════════════
//  3) RECLAMOS — lista + drawer de respuesta
// ══════════════════════════════════════════
let _reclamosCache = [];
let _reclamoSeleccionadoId = null;
let _reclamosPrimeraCarga = true;
let _ultimoPendEnviado = -1;
function initReclamos() {
  const listEl = document.getElementById("reclamosList");
  const loadingEl = document.getElementById("reclamosLoading");
  const emptyEl = document.getElementById("reclamosEmpty");
  const filtroSelect = document.getElementById("filtroEstadoReclamos");
  const ordenSelect = document.getElementById("ordenReclamos");
  const badge = document.getElementById("reclamosPendCount");
  const sound = document.getElementById("reclamoSound");

  loadingEl.style.display = "block";

  filtroSelect.addEventListener("change", () =>
    renderReclamos(filtroSelect.value, ordenSelect.value),
  );
  ordenSelect.addEventListener("change", () =>
    renderReclamos(filtroSelect.value, ordenSelect.value),
  );

  function renderReclamos(filtro, orden) {
    let data =
      filtro === "todos"
        ? [..._reclamosCache]
        : _reclamosCache.filter((r) => (r.estado || "pendiente") === filtro);

    data.sort((a, b) => {
      const fa = a.fecha?.toMillis ? a.fecha.toMillis() : 0;
      const fb = b.fecha?.toMillis ? b.fecha.toMillis() : 0;
      return orden === "antiguos" ? fa - fb : fb - fa;
    });

    listEl.innerHTML = "";
    emptyEl.style.display = data.length ? "none" : "block";

    const tpl = document.getElementById("tplReclamoRow");
    data.forEach((r) => {
      const node = tpl.content.cloneNode(true);
      const row = node.querySelector(".claim-row");
      const estado = r.estado || "pendiente";
      row.dataset.claimId = r.id;
      row.dataset.estado = estado;
      row.querySelector('[data-field="avatar"]').textContent = iniciales(
        r.nombre,
        r.apellido,
      );
      row.querySelector('[data-field="nombreCompleto"]').textContent =
        `${r.nombre || ""} ${r.apellido || ""}`.trim() || "Consumidor";
      row.querySelector('[data-field="codigo"]').textContent =
        r.codigo_seguimiento || r.id;
      row.querySelector('[data-field="descripcion"]').textContent =
        r.descripcion || "—";
      row.querySelector('[data-field="fecha"]').textContent = fmtFecha(r.fecha);
      row.querySelector('[data-field="monto"]').textContent = Number(
        r.monto_reclamacion || 0,
      ).toFixed(2);
      const pill = row.querySelector('[data-field="estadoPill"]');
      pill.textContent = estadoLabel(estado);
      pill.classList.add(estadoClase(estado));

      row.addEventListener("click", () => abrirDrawerReclamo(r.id));
      listEl.appendChild(node);
    });
  }

  const q = query(
    reclamacionesCol(_localidad, _negocioId),
    orderBy("fecha", "desc"),
  );

  // Se cumple con la PRIMERA lectura (para el skeleton)
  return new Promise((resolve) => {
    onSnapshot(
      q,
      (snap) => {
        const reclamos = [];
        snap.forEach((d) => reclamos.push({ id: d.id, ...d.data() }));
        _reclamosCache = reclamos;

        if (!_reclamosPrimeraCarga) {
          snap.docChanges().forEach((change) => {
            if (change.type === "added") {
              sound?.play().catch(() => {});
            }
          });
        }
        _reclamosPrimeraCarga = false;

        const pendientes = reclamos.filter(
          (r) => (r.estado || "pendiente") === "pendiente",
        ).length;
        badge.style.display = pendientes > 0 ? "inline-flex" : "none";
        badge.textContent = pendientes;

        // avisa al panel (solo si cambió el número, así no hay mensajes de más)
        if (pendientes !== _ultimoPendEnviado) {
          _ultimoPendEnviado = pendientes;
          window.parent.postMessage(
            { type: "RECLAMOS_PENDIENTES", cantidad: pendientes },
            window.location.origin,
          );
        }

        loadingEl.style.display = "none";
        renderReclamos(filtroSelect.value, ordenSelect.value);

        if (_reclamoSeleccionadoId) {
          const actual = _reclamosCache.find(
            (x) => x.id === _reclamoSeleccionadoId,
          );
          if (actual) pintarDrawer(actual);
        }
        resolve();
      },
      (e) => {
        console.error(e);
        loadingEl.style.display = "none";
        emptyEl.style.display = "block";
        resolve();
      },
    );
  });
}

function pintarDrawer(r) {
  document.getElementById("drawerCodigo").textContent =
    r.codigo_seguimiento || r.id;
  const pill = document.getElementById("drawerEstadoPill");
  pill.className = "status-pill " + estadoClase(r.estado);
  pill.textContent = estadoLabel(r.estado);

  document.getElementById("drawerNombre").textContent =
    `${r.nombre || ""} ${r.apellido || ""}`.trim() || "—";
  document.getElementById("drawerDocumento").textContent =
    `${r.tipo_documento || "—"} ${r.numero_documento || ""}`;
  document.getElementById("drawerDocumento").dataset.copy =
    r.numero_documento || "";
  document.getElementById("drawerCorreo").textContent = r.correo || "—";
  document.getElementById("drawerCorreo").dataset.copy = r.correo || "";
  document.getElementById("drawerDireccion").textContent =
    r.direcion_consumidor || "—";
  document.getElementById("drawerDireccion").dataset.copy =
    r.direcion_consumidor || "";
  document.getElementById("drawerApoderado").textContent =
    r.padre_madre_apoderado || "—";
  document.getElementById("drawerTipoPedido").textContent =
    r.pedido_consumidor || "—";
  document.getElementById("drawerMonto").textContent =
    "S/ " + Number(r.monto_reclamacion || 0).toFixed(2);
  document.getElementById("drawerDescripcion").textContent =
    r.descripcion || "—";
  document.getElementById("drawerDetalle").textContent = r.detalle || "—";

  document.getElementById("drawerEstadoSelect").value = r.estado || "pendiente";
  document.getElementById("drawerEstadoSelect")._sync?.();
  document.getElementById("drawerRespuestaInput").value =
    r.respuesta_tienda?.texto || "";
  const fechaHint = r.respuesta_tienda?.fecha
    ? "Última respuesta: " + fmtFecha(r.respuesta_tienda.fecha)
    : "Aún no has respondido este reclamo";
  document.getElementById("drawerRespuestaFechaHint").textContent = fechaHint;
}

function abrirDrawerReclamo(id) {
  const r = _reclamosCache.find((x) => x.id === id);
  if (!r) return;
  _reclamoSeleccionadoId = id;
  pintarDrawer(r);

  document.getElementById("reclamoDrawerOverlay").classList.add("open");
  document.getElementById("reclamoDrawerPanel").classList.add("open");
  window.ModalBack?.abrir("drawerReclamo", cerrarDrawerReclamo);
}

function cerrarDrawerReclamo() {
  window.ModalBack?.cerrado("drawerReclamo");
  document.getElementById("reclamoDrawerOverlay").classList.remove("open");
  document.getElementById("reclamoDrawerPanel").classList.remove("open");
  _reclamoSeleccionadoId = null;
}

function bindDrawerEvents() {
  document
    .getElementById("reclamoDrawerClose")
    .addEventListener("click", cerrarDrawerReclamo);
  document
    .getElementById("reclamoDrawerOverlay")
    .addEventListener("click", cerrarDrawerReclamo);

  document
    .getElementById("drawerGuardarBtn")
    .addEventListener("click", async () => {
      if (!_reclamoSeleccionadoId) return;
      const btn = document.getElementById("drawerGuardarBtn");
      btn.disabled = true;
      btn.textContent = "Guardando...";
      try {
        const texto = document
          .getElementById("drawerRespuestaInput")
          .value.trim();
        let estado = document.getElementById("drawerEstadoSelect").value;

        // Si escribiste una respuesta pero dejaste "pendiente", pasa a "respondido"
        if (texto && estado === "pendiente") {
          estado = "respondido";
        }

        const payload = { estado };
        if (texto) {
          payload.respuesta_tienda = { texto, fecha: serverTimestamp() };
        }
        await updateDoc(
          reclamacionDoc(_localidad, _negocioId, _reclamoSeleccionadoId),
          payload,
        );

        showToast(
          estado === "respondido" ? "Respuesta enviada" : "Reclamo actualizado",
        );
        cerrarDrawerReclamo();
      } catch (e) {
        console.error(e);
        showToast("No se pudo guardar, intenta de nuevo");
      } finally {
        btn.disabled = false;
        btn.textContent = "Guardar respuesta y estado";
      }
    });
}

// ══════════════════════════════════════════
//  4) POLÍTICAS / TÉRMINOS / COOKIES — título + párrafos
//  (el mismo editor sirve para los tres)
// ══════════════════════════════════════════
function initEditorLegalTexto({ ref, prefix }) {
  const P = capitalizar(prefix);
  const tituloInput = document.getElementById(`${prefix}Titulo`);
  const parrafosWrap = document.getElementById(`${prefix}Parrafos`);
  const btnAgregar = document.getElementById(`btnAgregarParrafo${P}`);
  const btnGuardar = document.getElementById(`btnGuardar${P}`);
  const hint = document.getElementById(`${prefix}SavedHint`);

  let parrafos = [];

  function render() {
    parrafosWrap.innerHTML = "";
    if (!parrafos.length) parrafos = [""];
    parrafos.forEach((texto, idx) => {
      const item = document.createElement("div");
      item.className = "paragraph-item";
      item.innerHTML = `
        <span class="paragraph-index">${idx + 1}</span>
        <textarea class="field-textarea" rows="3" data-idx="${idx}" placeholder="Párrafo ${idx + 1}...">${esc(texto)}</textarea>
        ${parrafos.length > 1 ? '<button class="paragraph-remove" type="button">✕</button>' : ""}
      `;
      item.querySelector("textarea").addEventListener("input", (e) => {
        parrafos[idx] = e.target.value;
      });
      item.querySelector(".paragraph-remove")?.addEventListener("click", () => {
        parrafos.splice(idx, 1);
        render();
      });
      parrafosWrap.appendChild(item);
    });
  }

  btnAgregar.addEventListener("click", () => {
    parrafos.push("");
    render();
  });

  btnGuardar.addEventListener("click", async () => {
    btnGuardar.disabled = true;
    btnGuardar.textContent = "Guardando...";
    try {
      await setDoc(
        ref,
        {
          titulo: tituloInput.value.trim(),
          parrafos: parrafos.map((p) => p.trim()).filter((p) => p.length),
          actualizado: serverTimestamp(),
        },
        { merge: true },
      );
      hint.textContent = "Guardado ✓";
      showToast("Cambios guardados");
      setTimeout(() => (hint.textContent = ""), 2500);
    } catch (e) {
      console.error(e);
      showToast("No se pudo guardar, intenta de nuevo");
    } finally {
      btnGuardar.disabled = false;
      btnGuardar.textContent = "Guardar cambios";
    }
  });

  function setContenido(nuevoTitulo, nuevosParrafos) {
    if (typeof nuevoTitulo === "string" && nuevoTitulo)
      tituloInput.value = nuevoTitulo;
    parrafos = nuevosParrafos && nuevosParrafos.length ? nuevosParrafos : [""];
    render();
  }
  _editorLegalRefs[prefix] = { setContenido };

  // Se cumple cuando llegan los datos (para el skeleton)
  return getDoc(ref)
    .then((snap) => {
      const d = snap.exists() ? snap.data() : {};
      tituloInput.value = d.titulo || "";
      parrafos =
        Array.isArray(d.parrafos) && d.parrafos.length ? d.parrafos : [""];
      render();
    })
    .catch((e) => {
      console.error(`Error cargando ${prefix}:`, e);
      parrafos = [""];
      render();
    });
}

// ══════════════════════════════════════════
//  COPIAR (correo, dirección, documento)
// ══════════════════════════════════════════
const ICON_COPY = `<svg viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15V6a2 2 0 012-2h9"/></svg>`;
const ICON_CHECK = `<svg viewBox="0 0 24 24" fill="none" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`;

async function copiarTexto(texto) {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch (_) {
    // respaldo para webviews / apps nativas donde clipboard falla
    const ta = document.createElement("textarea");
    ta.value = texto;
    ta.style.cssText = "position:fixed;opacity:0;top:0;left:0";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (_) {}
    ta.remove();
    return ok;
  }
}

function bindCopiar() {
  document
    .querySelectorAll("[data-copy]")
    .forEach((b) => (b.innerHTML = ICON_COPY));
  document.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-copy]");
    if (!btn) return;
    const el = document.getElementById(btn.dataset.copy);
    const txt = (el?.dataset.copy ?? el?.textContent ?? "").trim();
    if (!txt || txt === "—") return showToast("No hay nada para copiar");
    const ok = await copiarTexto(txt);
    if (!ok) return showToast("No se pudo copiar");
    btn.classList.add("ok");
    btn.innerHTML = ICON_CHECK;
    navigator.vibrate?.(8);
    showToast(`${btn.dataset.label} copiado`);
    setTimeout(() => {
      btn.classList.remove("ok");
      btn.innerHTML = ICON_COPY;
    }, 1400);
  });
}

// ══════════════════════════════════════════
//  SELECTORES NATIVOS (bottom sheet tipo iOS/Android)
//  El <select> original queda oculto y sigue siendo la fuente del valor.
// ══════════════════════════════════════════
const ICON_CHEVRON = `<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>`;
const ESTADOS_DOT = ["pendiente", "respondido", "resuelto", "rechazado"];
const dotHTML = (v) =>
  ESTADOS_DOT.includes(v) ? `<span class="pick-dot ${v}"></span>` : "";

function initPickers() {
  document.querySelectorAll("select.field-select").forEach((sel) => {
    if (sel._picker) return;
    sel.style.display = "none";

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "pick-btn";
    btn.style.width = sel.dataset.ancho === "auto" ? "auto" : "100%";
    if (sel.classList.contains("mb-3")) btn.style.marginBottom = "12px";
    sel.after(btn);

    const sync = () => {
      const opt = sel.options[sel.selectedIndex];
      btn.innerHTML = `<span class="pick-left">${dotHTML(sel.value)}<span>${esc(opt?.text || "")}</span></span>${ICON_CHEVRON}`;
    };
    sel._picker = btn;
    sel._sync = sync;
    sync();

    btn.addEventListener("click", () => abrirSheet(sel));
  });
}

function abrirSheet(sel) {
  const overlay = document.createElement("div");
  overlay.className = "sheet-overlay";
  const sheet = document.createElement("div");
  sheet.className = "sheet";
  sheet.innerHTML = `
    <div class="sheet-handle"></div>
    <div class="sheet-title">${esc(sel.dataset.title || "Selecciona")}</div>
    ${[...sel.options]
      .map(
        (o) => `
      <button type="button" class="sheet-opt ${o.value === sel.value ? "sel" : ""}" data-v="${esc(o.value)}">
        <span class="pick-left">${dotHTML(o.value)}<span>${esc(o.text)}</span></span>
        <svg class="chk" viewBox="0 0 24 24" fill="none" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>
      </button>`,
      )
      .join("")}`;
  document.body.append(overlay, sheet);
  requestAnimationFrame(() => {
    overlay.classList.add("open");
    sheet.classList.add("open");
  });

  const cerrar = (desdeAtras = false) => {
    if (!desdeAtras) window.ModalBack?.cerrado("pickerSheet");
    overlay.classList.remove("open");
    sheet.classList.remove("open");
    setTimeout(() => {
      overlay.remove();
      sheet.remove();
    }, 320);
  };
  window.ModalBack?.abrir("pickerSheet", () => cerrar(true));

  overlay.addEventListener("click", () => cerrar());
  sheet.querySelectorAll(".sheet-opt").forEach((b) =>
    b.addEventListener("click", () => {
      navigator.vibrate?.(8);
      sel.value = b.dataset.v;
      sel.dispatchEvent(new Event("change", { bubbles: true }));
      sel._sync();
      cerrar();
    }),
  );
}

// ══════════════════════════════════════════
//  PDF DE LA HOJA DE RECLAMACIÓN
// ══════════════════════════════════════════
function cargarJsPDF() {
  if (window.jspdf?.jsPDF) return Promise.resolve(window.jspdf.jsPDF);
  return new Promise((res, rej) => {
    const s = document.createElement("script");
    s.src =
      "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js";
    s.onload = () => res(window.jspdf.jsPDF);
    s.onerror = () => rej(new Error("No se pudo cargar el generador de PDF"));
    document.head.appendChild(s);
  });
}

async function descargarPdfReclamo() {
  const r = _reclamosCache.find((x) => x.id === _reclamoSeleccionadoId);
  const btn = document.getElementById("drawerPdfBtn");
  if (!r || !btn || btn.disabled) return;
  const original = btn.innerHTML;
  btn.disabled = true;
  btn.textContent = "Generando PDF...";

  try {
    const [JsPDF, { datos }] = await Promise.all([
      cargarJsPDF(),
      obtenerDatosNegocioParaIA("libro_reclamaciones"),
    ]);
    const doc = new JsPDF({ unit: "mm", format: "a4" });
    const M = 15,
      CW = 180,
      LIM = 278;
    let y = M;

    const txt = (v) => {
      const s = String(v ?? "").trim();
      return s || "—";
    };
    const asegurar = (h) => {
      if (y + h > LIM) {
        doc.addPage();
        y = M;
      }
    };
    const seccion = (t) => {
      asegurar(14);
      y += 3;
      doc.setFillColor(238, 238, 242);
      doc.rect(M, y, CW, 7, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(40);
      doc.text(t.toUpperCase(), M + 3, y + 4.8);
      y += 10;
    };
    const fila = (label, valor) => {
      const lines = doc.splitTextToSize(txt(valor), CW - 52);
      asegurar(lines.length * 4.8 + 2);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(90);
      doc.text(label, M + 3, y);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(20);
      doc.text(lines, M + 50, y);
      y += lines.length * 4.8 + 2;
    };
    const bloque = (valor) => {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      doc.setTextColor(20);
      doc.splitTextToSize(txt(valor), CW - 6).forEach((l) => {
        asegurar(5);
        doc.text(l, M + 3, y);
        y += 4.8;
      });
      y += 2;
    };

    const codigo = r.codigo_seguimiento || r.id;

    // ── Cabecera ──
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.setTextColor(20);
    doc.text("HOJA DE RECLAMACIÓN", M, y + 6);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(90);
    const tituloLibro = document.getElementById("libroTitulo")?.value.trim();
    if (tituloLibro) doc.text(tituloLibro, M, y + 12);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(20);
    doc.text(`N° ${codigo}`, M + CW, y + 6, { align: "right" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(90);
    doc.text(`Fecha: ${fmtFecha(r.fecha)}`, M + CW, y + 12, { align: "right" });
    doc.setDrawColor(200);
    doc.line(M, y + 16, M + CW, y + 16);
    y += 18;

    // ── Proveedor ──
    seccion("1. Identificación del proveedor");
    fila("Razón social", datos.razon_social);
    fila("Nombre comercial", datos.nombre_comercial);
    fila("RUC", datos.ruc);
    fila("Dirección", datos.direccion);

    // ── Consumidor ──
    seccion("2. Identificación del consumidor");
    fila("Nombre", `${r.nombre || ""} ${r.apellido || ""}`);
    fila("Documento", `${r.tipo_documento || ""} ${r.numero_documento || ""}`);
    fila("Correo", r.correo);
    fila("Dirección", r.direcion_consumidor);
    if (r.padre_madre_apoderado)
      fila("Padre/Madre/Apoderado", r.padre_madre_apoderado);

    // ── Reclamo ──
    seccion("3. Detalle del reclamo");
    fila("Tipo de reclamo", r.pedido_consumidor);
    fila(
      "Monto reclamado",
      "S/ " + Number(r.monto_reclamacion || 0).toFixed(2),
    );
    fila("Descripción", r.descripcion);
    if (r.detalle) {
      y += 1;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(90);
      asegurar(6);
      doc.text("Detalle", M + 3, y);
      y += 5;
      bloque(r.detalle);
    }

    // ── Respuesta ──
    seccion("4. Observaciones y acciones adoptadas por el proveedor");
    fila("Estado", estadoLabel(r.estado));
    fila(
      "Fecha de respuesta",
      r.respuesta_tienda?.fecha
        ? fmtFecha(r.respuesta_tienda.fecha)
        : "Aún sin responder",
    );
    y += 1;
    bloque(r.respuesta_tienda?.texto || "Sin respuesta registrada.");

    // ── Firma + aviso legal ──
    asegurar(48);
    y += 16;
    doc.setDrawColor(120);
    doc.line(M + 100, y, M + CW, y);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(90);
    doc.text("Firma del proveedor", M + 140, y + 5, { align: "center" });
    y += 14;
    doc.setFontSize(8);
    doc
      .splitTextToSize(
        "La formulación del reclamo no impide acudir a otras vías de solución de controversias ni es requisito previo para interponer una denuncia ante el INDECOPI. El proveedor debe dar respuesta al reclamo dentro del plazo establecido en la normativa vigente.",
        CW,
      )
      .forEach((l) => {
        doc.text(l, M, y);
        y += 4;
      });

    // ── Pie con numeración de páginas ──
    const total = doc.getNumberOfPages();
    for (let i = 1; i <= total; i++) {
      doc.setPage(i);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(140);
      doc.text(
        `Hoja ${codigo} · Generado el ${new Date().toLocaleDateString("es-PE")}`,
        M,
        289,
      );
      doc.text(`Página ${i} de ${total}`, M + CW, 289, { align: "right" });
    }

    doc.save(`Reclamo-${String(codigo).replace(/[^\w-]+/g, "_")}.pdf`);
    showToast("PDF descargado");
  } catch (e) {
    console.error(e);
    showToast("No se pudo generar el PDF: " + e.message);
  } finally {
    btn.disabled = false;
    btn.innerHTML = original;
  }
}

// ══════════════════════════════════════════
//  5) TABS
// ══════════════════════════════════════════
function bindTabs() {
  document.querySelectorAll(".legal-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (btn.disabled || btn.classList.contains("plan-oculto")) return;
      activarTab(btn.dataset.tab);
    });
  });
}

// ══════════════════════════════════════════
//  INIT
// ══════════════════════════════════════════
(async () => {
  mostrarSkeleton();
  bindTabs();
  bindDrawerEvents();
  bindCopiar();
  initPickers();
  document
    .getElementById("drawerPdfBtn")
    ?.addEventListener("click", descargarPdfReclamo);

  // seguro: si algo se cuelga, quita el skeleton (mayor al timeout del padre)
  const seguro = setTimeout(ocultarSkeleton, 20000);

  const negocio = await resolverNegocioActual();
  if (!negocio) {
    clearTimeout(seguro);
    return; // el error ya se muestra en pantalla
  }

  _localidad = negocio.localidad;
  _negocioId = negocio.id;

  // botones de IA (libro, políticas, términos). Cookies NO tiene IA.
  document
    .getElementById("btnGenerarIALibro")
    ?.addEventListener("click", generarIALibro);
  document
    .getElementById("btnGenerarIAPoliticas")
    ?.addEventListener("click", () =>
      generarIASeccion("politicas", "politica_privacidad"),
    );
  document
    .getElementById("btnGenerarIATerminos")
    ?.addEventListener("click", () =>
      generarIASeccion("terminos", "terminos_condiciones"),
    );

  // todo carga en paralelo; el skeleton se quita cuando TODO terminó
  await Promise.allSettled([
    initFooterConfig(),
    initLibroReclamaciones(),
    initReclamos(),
    initEditorLegalTexto({
      ref: politicasPrivacidadDoc(_localidad, _negocioId),
      prefix: "politicas",
    }),
    initEditorLegalTexto({
      ref: terminosCondicionesDoc(_localidad, _negocioId),
      prefix: "terminos",
    }),
    initEditorLegalTexto({
      ref: cookiesDocRef(_localidad, _negocioId),
      prefix: "cookies",
    }),
  ]);

  clearTimeout(seguro);
  ocultarSkeleton();
})();