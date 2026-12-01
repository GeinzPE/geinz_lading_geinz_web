// Config de enlaces  (líneas 63-439 del original)
import { getFirestore, increment, getDocs, getDoc, doc } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { httpsCallable, getFunctions } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-functions.js";
import { getApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { tiendaDoc, tiendaSubCol, tiendaSubDoc } from "../../rutas/rutas.js";
import { estadoGlobal } from "./00-variables-compartidas.js";
import { todosLosCupones } from "./06-cupones-estado-y-helpers.js";
import { ZONA_OTRA } from "./16-logica-del-carrito-map-o-1.js";
import { calleRef, calleSel, showToast } from "./23-chips-de-con-cuanto-paga.js";
import { campanaIdActiva, leerCampana } from "./26-campanas-fisicas-el-servidor-cuenta-todo.js";

const db = getFirestore();

/* ══════════════ Config de enlaces ══════════════
       DASHBOARD_BASE_URL: a donde apunta el link que se manda por WhatsApp.
         Se arma como  {DASHBOARD_BASE_URL}/{idNegocio}/{idPedido}
       LANDING_BASE_URL: dominio de la landing normal del negocio (por alias).
         La ruta real es {LANDING_BASE_URL}/perfil/{alias_negocio}. */
const DASHBOARD_BASE_URL = "https://geinztech.com/pedidos";

const LANDING_BASE_URL = "https://geinztech.com";

function getLandingBase() {
  if (window.__NEGOCIO_HOSTNAME__) {
    return `https://${window.__NEGOCIO_HOSTNAME__}`;
  }
  return LANDING_BASE_URL;
}

const AUTH_ORIGIN = "https://geinztech.com";

const FUNCTIONS_REGION = "us-central1";

 // IGUAL a CFG.REGION del backend
const crearPedidoFn = httpsCallable(
  getFunctions(getApp(), FUNCTIONS_REGION),
  "crearPedido",
  { timeout: 30000 },
);

const registrarEventoCampanaFn = httpsCallable(
  getFunctions(getApp(), FUNCTIONS_REGION),
  "registrarEventoCampana",
  { timeout: 10000 },
);

// Se reutiliza si falla la RED (el reintento no duplica) y se renueva cuando el servidor responde
let claveEnvio = null;

async function enviarPedidoSeguro({
  items,
  nombre,
  whatsapp,
  direccion,
  vuelto,
  nota,
  totalCliente,
  tokenSeguimiento,
}) {
  if (!claveEnvio) claveEnvio = crypto.randomUUID().replace(/-/g, "");
  const bannerCupon =
    estadoGlobal.cuponAplicado?.origen === "banner" && estadoGlobal.cuponAplicado._bannerId
      ? { id: estadoGlobal.cuponAplicado._bannerId }
      : null;
  const payload = {
    key: claveEnvio,
    tiendaPath: tiendaDoc(localidad, "tiendas", tiendaId).path,
    items: items.map((it) => ({
      id: it.id,
      categoria: it.categoria || null,
      cantidad: it.cantidad,
      seleccion: it.seleccion || null,
      esCanje: it.esCanje === true,
      cuponCodigos: it.cuponCodigos || [],
    })),
    cupones: todosLosCupones()
      .filter((c) => c._ref)
      .map((c) => ({ codigo: c.codigo, path: c._ref.path })),
    bannerCupon,
    cliente: {
      nombre,
      whatsapp,
      tipo_entrega: estadoGlobal.tipoEntrega,
      direccion,
      calle: calleSel
        ? {
            id: calleSel.id,
            nombre: calleSel.nombre,
            lat: calleSel.lat,
            lng: calleSel.lng,
            referencia: calleRef || "",
          }
        : null,
      ubicacion:
        estadoGlobal.clienteLat != null && estadoGlobal.clienteLng != null
          ? { lat: estadoGlobal.clienteLat, lng: estadoGlobal.clienteLng }
          : null,
    },
    pago: { metodo: estadoGlobal.metodoPago, vuelto },
    nota,
    zona:
      estadoGlobal.zonaDeliverySel === ZONA_OTRA
        ? "Otra zona (precio por confirmar)"
        : estadoGlobal.zonaDeliverySel || null,
    token_seguimiento: tokenSeguimiento,
    totalCliente,
    mesa: false,
    campanaId: campanaIdActiva(),
    campanaDesde: leerCampana()?.ts || 0,
  };
  try {
    const { data } = await crearPedidoFn(payload);
    claveEnvio = null;
    return data || { ok: false, motivo: "error_generico" };
  } catch (err) {
    console.error("crearPedido (red/servidor):", err);
    return {
      ok: false,
      motivo: "red",
      mensaje: "Sin conexión con el servidor, intenta de nuevo",
    };
  }
}

function statsCuponUpdate(pedido) {
  const hoy = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Lima",
  }).format(new Date());
  const desc = pedido.descuentoCupon || 0;
  const u = {
    usos: increment(1),
    descuento_total: increment(desc),
    ventas_total: increment(pedido.total || 0),
    [`por_dia.${hoy}.usos`]: increment(1),
    [`por_dia.${hoy}.descuento`]: increment(desc),
    [`por_dia.${hoy}.ventas`]: increment(pedido.total || 0),
  };
  const uid = estadoGlobal.usuarioLogeado?.id;
  if (uid) {
    u[`usuarios.${uid}.nombre`] = estadoGlobal.nombreUsuarioLogeado || "Cliente";
    u[`usuarios.${uid}.seguidor`] = !!estadoGlobal.siguiendoTienda;
    u[`usuarios.${uid}.usos`] = increment(1);
    u[`usuarios.${uid}.ultimo`] = Date.now();
  } else {
    u.usos_invitado = increment(1);
  }
  return u;
}

let localidad = "barranca";

let tiendaId = null;

let mesaId = null;

let mesaNombre = null;

let mesaNumero = null;

let aliasNegocio = null;

let promoParam = null;

 // ?promo=ID que llega desde el botón "Comprar" de la landing
estadoGlobal.promosGlobal = [];

 // promociones ya normalizadas (con precio)
let cuponParam = null;

 // código que viene en ?cupon=
let campanaParam = null;

estadoGlobal.cuponAplicado = null;

 // datos del cupón ya validado y en uso
let ofertaParam = null;

let filtroInicialParam = null;

 // ?filtro=ofertas viene del "Ver todas" de la landing
let mesaIdPath = null;

estadoGlobal.mozoAsignadoMesa = null;

async function cargarMozosActivos() {
  try {
    const snap = await getDocs(
      tiendaSubCol(localidad, "tiendas", tiendaId, "mozos"),
    );
    return snap.docs
      .map((d) => ({
        id: d.id,
        nombre: d.data().nombre,
        activo: d.data().activo,
      }))
      .filter((m) => m.activo !== false && m.nombre);
  } catch {
    return [];
  }
}

// Devuelve {id,nombre}, null (cualquiera / no hay mozos) o undefined (canceló)
function elegirMozo() {
  return new Promise(async (resolve) => {
    if (estadoGlobal.pedidoActivoMesa?.mozoAsignado)
      return resolve(estadoGlobal.pedidoActivoMesa.mozoAsignado); // la mesa ya tiene mozo
    const mozos = await cargarMozosActivos();
    if (!mozos.length) return resolve(null);

    const ov = document.createElement("div");
    ov.style.cssText =
      "position:fixed;inset:0;z-index:10060;background:rgba(3,3,3,.8);display:flex;align-items:center;justify-content:center;padding:20px;";
    ov.innerHTML = `
      <div style="width:100%;max-width:360px;background:#0b0b0d;border:1px solid rgba(var(--dr),var(--dg),var(--db),.4);border-radius:24px;padding:24px;color:#fff;">
        <p style="font-weight:800;font-size:17px;margin:0 0 4px;">¿Quién te atiende?</p>
        <p style="font-size:12.5px;color:#a1a1aa;margin:0 0 16px;">Elige a tu mozo para enviarle el pedido.</p>
        <div id="mzOpts" style="display:flex;flex-direction:column;gap:8px;max-height:50vh;overflow-y:auto;"></div>
        <button id="mzCancel" style="width:100%;margin-top:12px;padding:11px;border-radius:12px;background:rgba(255,255,255,.06);color:#d4d4d8;border:1px solid rgba(255,255,255,.1);">Cancelar</button>
      </div>`;
    const estiloBtn =
      "padding:13px;border-radius:14px;font-weight:700;font-size:14px;color:#fff;border:1px solid rgba(var(--dr),var(--dg),var(--db),.5);background:rgba(var(--dr),var(--dg),var(--db),.12);cursor:pointer;";
    const wrap = ov.querySelector("#mzOpts");
    [...mozos, { id: null, nombre: "Cualquier mozo" }].forEach((m) => {
      const b = document.createElement("button");
      b.style.cssText = estiloBtn;
      b.textContent = m.id ? `🧑‍🍳 ${m.nombre}` : m.nombre;
      b.onclick = () => {
        ov.remove();
        resolve(m.id ? { id: m.id, nombre: m.nombre } : null);
      };
      wrap.appendChild(b);
    });
    ov.querySelector("#mzCancel").onclick = () => {
      ov.remove();
      resolve(undefined);
    };
    document.body.appendChild(ov);
  });
}

async function validarMesaDesdePath() {
  if (!mesaIdPath || !tiendaId) return;

  const aplicar = (id, d) => {
    mesaId = id;
    mesaNombre =
      mesaNombre ||
      d.mesaNombre ||
      d.nombre_mesa ||
      d.nombreMesa ||
      d.nombre ||
      null;
    mesaNumero =
      mesaNumero ||
      d.mesaNumero ||
      d.numero_mesa ||
      d.numeroMesa ||
      d.numero ||
      d.num ||
      d.n ||
      null;
    if (!mesaNumero && mesaNombre) {
      const m = String(mesaNombre).match(/\d+/);
      if (m) mesaNumero = m[0];
    }
  };

  try {
    // 1) Por ID directo
    for (const id of [mesaIdPath, `-mesa-${mesaIdPath}`]) {
      const snap = await getDoc(
        tiendaSubDoc(localidad, "tiendas", tiendaId, "mesas", id),
      );
      if (snap.exists()) return aplicar(id, snap.data());
    }

    // 2) Por cualquier campo (código, token, slug, qr...)
    const all = await getDocs(
      tiendaSubCol(localidad, "tiendas", tiendaId, "mesas"),
    );
    const buscado = String(mesaIdPath).toLowerCase();
    for (const m of all.docs) {
      const d = m.data();
      const coincide =
        m.id.toLowerCase().includes(buscado) ||
        Object.values(d).some(
          (v) => typeof v === "string" && v.toLowerCase().includes(buscado),
        );
      if (coincide) return aplicar(m.id, d);
    }
  } catch (e) {
    console.warn("No se pudo validar la mesa:", e);
  }

  console.warn("[MESA] no se encontró ninguna mesa para:", mesaIdPath);
  mesaId = null;
  showToast("⚠️ Esa mesa no existe");
}

async function resolverParamsCarrito() {
  const path = window.location.pathname;
  const qs = new URLSearchParams(window.location.search);
  const h = location.hostname;
  const esDominioPropio = h !== "geinztech.com" && h !== "www.geinztech.com";

  if (esDominioPropio) {
    window.__NEGOCIO_HOSTNAME__ = h; // ← se fija SIEMPRE, venga o no de SSR
  }

  if (window.__NEGOCIO_ID__ && window.__NEGOCIO_LOCALIDAD__) {
    tiendaId = window.__NEGOCIO_ID__;
    localidad = window.__NEGOCIO_LOCALIDAD__.trim().toLowerCase();
    aliasNegocio = window.__NEGOCIO_ALIAS__ || null;
    window.__NEGOCIO_HOSTNAME_DETECTADO__ = window.__NEGOCIO_HOSTNAME__ || null;
  }

  if (!tiendaId && esDominioPropio) {
    try {
      const domSnap = await getDoc(doc(db, "dominio_web_tiendas", h));
      if (domSnap.exists()) {
        const d = domSnap.data();
        if (d.id && d.localidad) {
          tiendaId = d.id;
          localidad = (d.localidad || "").trim().toLowerCase();
          aliasNegocio = d.alias || null;
          window.__NEGOCIO_HOSTNAME_DETECTADO__ = h;
        }
      }
    } catch (e) {
      console.error("No se pudo resolver el dominio personalizado:", e);
    }
  }
  // PRIORIDAD 2: URL bonita de geinztech.com: /perfil/{alias}/carrito
  // PRIORIDAD 2: URL bonita de geinztech.com:
  //   /perfil/{alias}/carrito
  //   /perfil/{alias}/carrito-oferta   (link compartido de una oferta/promo)
  if (!tiendaId) {
    const match = path.match(/^\/perfil\/([^/]+)\/carrito(?:-oferta)?\/?$/);
    if (match) {
      const alias = decodeURIComponent(match[1]);
      const k = "geinz_alias_" + alias;
      try {
        const c = JSON.parse(localStorage.getItem(k) || "null");
        if (c && c.id && c.localidad) {
          aliasNegocio = alias;
          tiendaId = c.id;
          localidad = c.localidad;
        }
      } catch {}
      if (!tiendaId) {
        try {
          const aliasSnap = await getDoc(doc(db, "alias_tiendas", alias));
          if (aliasSnap.exists()) {
            const data = aliasSnap.data();
            if (data.id && data.localidad) {
              aliasNegocio = alias;
              tiendaId = data.id;
              localidad = data.localidad.trim().toLowerCase();
              try {
                localStorage.setItem(k, JSON.stringify({ id: tiendaId, localidad }));
              } catch {}
            }
          }
        } catch (e) {
          console.error("No se pudo resolver el alias del negocio:", e);
        }
      }
    }
  }
  // Fallback: URL vieja con ?localidad=&id=
  if (!tiendaId) {
    localidad = (qs.get("localidad") || "barranca").toLowerCase();
    tiendaId = qs.get("id");
  }

  // Cupón por link (?cupon=CODIGO)
  cuponParam = qs.get("cupon") || null;
  promoParam = qs.get("promo") || null;
  // Datos de mesa (siempre vienen como query params)
  ofertaParam = qs.get("oferta") || null;
  const mesaPath = path.match(/^\/-mesa-([^/]+)\/?$/);
  mesaIdPath = mesaPath ? decodeURIComponent(mesaPath[1]) : null;
  mesaId = qs.get("mesaId") || qs.get("mesa") || mesaIdPath;
  mesaNombre = qs.get("mesaNombre") || qs.get("nombre_mesa");
  mesaNumero = qs.get("mesaNumero") || qs.get("numero_mesa");
  // Cupón por link (?cupon=CODIGO)
  cuponParam = qs.get("cupon") || null;
  promoParam = qs.get("promo") || null;
  filtroInicialParam = qs.get("filtro") || null; // ← AGREGAR
  campanaParam = qs.get("camp") || null;
}

/* ══════════════ Estado (todo en memoria, sin re-fetch) ══════════════ */
let productosGlobal = [];

 // catálogo completo, se pide una sola vez
let catalogoGlobal = [];

let productosPorId = new Map();

 // acceso O(1) por id
let cardElements = new Map();

 // productoId -> nodo <div> ya creado (se reutiliza siempre)
const carrito = new Map();

 // productoId -> { ...producto, cantidad }
estadoGlobal.filtroCategoria = "Todos";

estadoGlobal.filtroTexto = "";

estadoGlobal.searchDebounce = undefined;

estadoGlobal.bizData = null;

estadoGlobal.tipoTiendaFisica = null;

estadoGlobal.bizNombre = "Catálogo";

estadoGlobal._bizLogoUrl = null;

estadoGlobal.pedidoActivoMesa = null;

estadoGlobal._bizAliasKey = null;

 // ← NUEVO
estadoGlobal.grupoActivo = null;

/* Estado del checkout */
estadoGlobal.tipoEntrega = "Delivery";

estadoGlobal.metodoPago = "Efectivo";

 // valor por defecto mientras carga biz
estadoGlobal.metodoPagoKey = "efectivo";

 // clave interna (para comparar sin depender del label)

function actualizarCatalogoGlobal() {
  catalogoGlobal = [...estadoGlobal.promosGlobal, ...productosGlobal];
}

/* ══════════════ Usuario logeado ══════════════ */
/* ══════════════ Usuario logeado ══════════════ */
estadoGlobal.usuarioLogeado = null;

estadoGlobal.nombreUsuarioLogeado = "";

estadoGlobal.siguiendoTienda = false;

export { AUTH_ORIGIN, DASHBOARD_BASE_URL, LANDING_BASE_URL, actualizarCatalogoGlobal, aliasNegocio, campanaParam, cardElements, carrito, catalogoGlobal, cuponParam, db, elegirMozo, enviarPedidoSeguro, filtroInicialParam, getLandingBase, localidad, mesaId, mesaNombre, mesaNumero, ofertaParam, productosGlobal, productosPorId, promoParam, registrarEventoCampanaFn, resolverParamsCarrito, statsCuponUpdate, tiendaId, validarMesaDesdePath };
