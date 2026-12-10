// Chips de "¿Con cuánto paga?"  (líneas 6498-8574 del original)
import { tiendaSubCol, tiendaSubDoc } from "../../rutas/rutas.js";
import { getDocs, collection, runTransaction } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { abrirJuegoDialogo } from "../../../carrito/js/juego_dialogo.js";
import { decidirCalle, pintarCandidatas, normalizarCalle } from "../calles_cercanas.js";
import { signInWithCustomToken, getAuth } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { estadoGlobal } from "./00-variables-compartidas.js";
import { totalLinea } from "./00b-pack-precio.js";
import { AUTH_ORIGIN, LANDING_BASE_URL, actualizarCatalogoGlobal, aliasNegocio, carrito, catalogoGlobal, db, localidad, mesaId, productosGlobal, productosPorId, tiendaId } from "./01-config-de-enlaces.js";
import { descuentoVigente, normalizeText, obtenerDiaSemanaLima, parseFechaISOaMsLima, renderFiltrosPromos } from "./02-ubicacion-gps-del-cliente-opcional-para.js";
import { abrirPromoDetailModal } from "./03-modal-de-detalle-de-oferta-momentaneas-i.js";
import { todosLosCupones, varianteCanje } from "./06-cupones-estado-y-helpers.js";
import { buscarYAplicarCupon } from "./07-dialogo-cupon-de-otra-cuenta-sin-sesion.js";
import { getStockInfo } from "./08-datos-una-sola-carga.js";
import { applyFilters, renderFiltros, setActiveCategoria } from "./13-busqueda-inteligente-debounced-sin-tilde.js";
import { asegurarCardRenderizada, buildAllCards } from "./14-carga-progresiva-scroll-infinito.js";
import { imagenOpcionElegida, productoCard } from "./15-lightbox-de-imagenes-del-producto.js";
import { calcPrecioFinal, cartKeyFor, getDeliveryCfg, pintarDeliveryInfo, refrescarResumenCheckout } from "./16-logica-del-carrito-map-o-1.js";
import { addToCart } from "./17-vuelo-al-carrito-estilo-clash-royale.js";
import { abrirOptionsModal, abrirOptionsModalCanje, pulseCard, syncCartChange, syncMainListCard } from "./19-pintar-sugeridos.js";
import { escapeHtmlCarrito, updateCartUI } from "./20-drawer-mobile.js";
import { delivDesactivado, direccionCollapse, efectivoCollapse, setCollapseOpen } from "./22-modal-de-checkout-datos-del-cliente.js";
import { esCampana } from "./26-campanas-fisicas-el-servidor-cuenta-todo.js";

/* ══════════ Chips de "¿Con cuánto paga?" ══════════ */
const BILLETES_VUELTO = [10, 20, 50, 100, 200];

function setVueltoModo(modo, monto = "") {
  const input = document.getElementById("clienteVuelto");
  if (!input) return;
  const box = document.getElementById("vueltoChips");
  const exacto = modo === "exacto";
  input.style.display = exacto ? "none" : "";
  input.value = exacto ? "" : String(monto);
  box?.querySelectorAll(".vuelto-chip").forEach((b) => {
    const activo = exacto
      ? b.dataset.modo === "exacto"
      : b.dataset.monto && Number(b.dataset.monto) === Number(monto);
    b.classList.toggle("on", !!activo);
  });
}

function actualizarChipsVuelto() {
  const box = document.getElementById("vueltoChips");
  if (!box) return;
  const total =
    parseFloat(document.getElementById("checkoutTotal")?.textContent) || 0;
  box.querySelectorAll("[data-monto]").forEach((b) => {
    b.disabled = Number(b.dataset.monto) < total; // no se puede pagar con menos del total
  });
}

function montarChipsVuelto() {
  const input = document.getElementById("clienteVuelto");
  if (!input || document.getElementById("vueltoChips")) return;

  const box = document.createElement("div");
  box.id = "vueltoChips";
  box.className = "vuelto-chips";
  box.innerHTML =
    `<button type="button" class="vuelto-chip exacto" data-modo="exacto">✓ Monto exacto</button>` +
    BILLETES_VUELTO.map(
      (n) =>
        `<button type="button" class="vuelto-chip" data-monto="${n}">S/ ${n}</button>`,
    ).join("");
  input.before(box);

  box.addEventListener("click", (e) => {
    const b = e.target.closest(".vuelto-chip");
    if (!b || b.disabled) return;
    if (b.dataset.modo === "exacto") setVueltoModo("exacto");
    else setVueltoModo("billete", b.dataset.monto);
  });

  // si escribe a mano, se desmarcan los chips
  input.addEventListener("input", () => {
    box.querySelectorAll(".vuelto-chip").forEach((b) => b.classList.remove("on"));
  });

  actualizarChipsVuelto();
}

function paintToggleDefaults() {
  document.querySelector("#entregaToggle .toggle-opt.active").style.background =
    "rgb(var(--dr),var(--dg),var(--db))";
  const pagoActivo = document.querySelector("#pagoToggle .toggle-opt.active");
  if (pagoActivo)
    pagoActivo.style.background = "rgb(var(--dr),var(--dg),var(--db))";
  setCollapseOpen(direccionCollapse, estadoGlobal.tipoEntrega === "Delivery");
  setCollapseOpen(efectivoCollapse, estadoGlobal.metodoPagoKey === "efectivo");
}

/* ══════════════ Toast ══════════════ */
let toastTimer;

function showToast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 1800);
}

/* ══════════════ Loader de pantalla completa ══════════════ */
function hidePageLoader() {
  const loader = document.getElementById("pageLoader");
  if (!loader) return;
  loader.classList.add("leaving");
  setTimeout(() => loader.remove(), 480);
}

function bindCartEditDelegation(wrap) {
  if (!wrap) return;
  wrap.addEventListener("click", (e) => {
    const editBtn = e.target.closest(".cart-edit-btn");
    if (editBtn) {
      const key = editBtn.dataset.key;
      const id = editBtn.dataset.id;
      const entry = carrito.get(key);
      const p = productosPorId.get(id);
      if (entry && p) {
        if (entry.esCanje) abrirOptionsModalCanje(entry, p);
        else abrirOptionsModal(p, entry.seleccion, key);
      }
      return;
    }
    const removeBtn = e.target.closest(".cart-remove-btn");
    if (removeBtn) {
      const key = removeBtn.dataset.key;
      const id = removeBtn.dataset.id;
      carrito.delete(key);
      syncCartChange(id);
      showToast("Producto quitado del carrito");
    }
  });
}

/* ══════════════════════════════════════════════════════════════════════
   ══════════════ Horario de atención (validación en tiempo real) ══════════
   ══════════════════════════════════════════════════════════════════════
   Estructura esperada en el doc de la tienda (Firestore):

   horario_atencion: {
     domingo:   { bloques: [{h_apertura:"08:00", h_cierre:"10:30", stability:0}, ...], cerrado: false, motivo: "" },
     lunes:     { ... },
     martes:    { ... },
     miercoles: { ... },
     jueves:    { ... },
     viernes:   { ... },
     sabado:    { ... },
   }

   - "cerrado: true" en un día = el negocio no atiende ese día completo (usa "motivo" si existe).
   - "bloques" = rangos horarios en los que SÍ está abierto ese día (soporta 2+ turnos, ej. mañana y tarde).
   - Los horarios que cruzan medianoche (ej. 20:00 → 02:00) también se soportan.
   ══════════════════════════════════════════════════════════════════════ */

const DIAS_SEMANA = [
  "domingo",
  "lunes",
  "martes",
  "miércoles",
  "jueves",
  "viernes",
  "sábado",
];

const DIAS_SEMANA_LABEL = {
  domingo: "domingo",
  lunes: "lunes",
  martes: "martes",
  miercoles: "miércoles",
  jueves: "jueves",
  viernes: "viernes",
  sabado: "sábado",
};

// Estado global reactivo: se lee desde renderQtyControls, addToCart, updateCartUI, etc.
estadoGlobal.horarioEstado = { abierto: true, mensaje: "" };

let horarioCheckInterval = null;

function iniciarValidacionOfertasEnVivo() {
  purgarOfertasVencidas();
  setInterval(() => purgarOfertasVencidas({ mostrarToast: true }), 30000);
}

function parseHoraAMinutos(str) {
  if (!str || typeof str !== "string" || !str.includes(":")) return null;
  const [h, m] = str.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

function formatMinutosAHora(mins) {
  const m = ((mins % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  const min = m % 60;
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

// Busca la próxima apertura (hoy más tarde, o en los próximos días) para mostrar
// un mensaje útil como "Abrimos hoy a las 13:00" o "Abrimos el lunes a las 08:00"
function calcularProximaApertura(horarios, desde) {
  for (let offset = 0; offset < 8; offset++) {
    const fecha = new Date(desde);
    fecha.setDate(fecha.getDate() + offset);
    const diaKey = DIAS_SEMANA[fecha.getDay()];
    const diaData = horarios[diaKey];
    if (!diaData || diaData.cerrado) continue;

    const bloques = (diaData.bloques || [])
      .map((b) => ({
        inicio: parseHoraAMinutos(b.h_apertura),
        fin: parseHoraAMinutos(b.h_cierre),
      }))
      .filter((b) => b.inicio !== null && b.fin !== null)
      .sort((a, b) => a.inicio - b.inicio);

    for (const b of bloques) {
      if (offset === 0) {
        const minutosAhora = desde.getHours() * 60 + desde.getMinutes();
        if (b.inicio > minutosAhora) {
          return { dia: diaKey, offset, hora: b.inicio };
        }
      } else {
        return { dia: diaKey, offset, hora: b.inicio };
      }
    }
  }
  return null;
}

// Evalúa si el negocio está abierto AHORA MISMO según horario_atencion.
// Si el negocio no tiene el campo configurado (datos viejos), se asume SIEMPRE ABIERTO
// para no bloquear negocios que todavía no cargaron su horario.
function evaluarHorarioNegocio(biz, fecha = new Date()) {
  const horarios = biz?.horario_atencion;
  if (!horarios || typeof horarios !== "object") {
    return { abierto: true, mensaje: "" };
  }

  const diaKey = DIAS_SEMANA[fecha.getDay()];
  const diaData = horarios[diaKey];

  if (!diaData) {
    return { abierto: true, mensaje: "" };
  }

  if (diaData.cerrado) {
    const motivo = (diaData.motivo || "").trim();
    return {
      abierto: false,
      mensaje: motivo
        ? `Cerrado hoy: ${motivo}`
        : `Hoy (${DIAS_SEMANA_LABEL[diaKey]}) no atendemos`,
    };
  }

  const minutosAhora = fecha.getHours() * 60 + fecha.getMinutes();
  const bloques = diaData.bloques || [];

  for (const bloque of bloques) {
    const inicio = parseHoraAMinutos(bloque.h_apertura);
    let fin = parseHoraAMinutos(bloque.h_cierre);
    if (inicio === null || fin === null) continue;

    if (fin <= inicio) {
      // El bloque cruza la medianoche (ej: 20:00 → 02:00)
      if (minutosAhora >= inicio || minutosAhora < fin) {
        return { abierto: true, mensaje: "" };
      }
    } else {
      if (minutosAhora >= inicio && minutosAhora < fin) {
        return { abierto: true, mensaje: "" };
      }
    }
  }

  // No cae en ningún bloque de hoy -> está cerrado ahora. Se calcula cuándo reabre.
  const proxima = calcularProximaApertura(horarios, fecha);
  let mensaje = "Cerrado ahora";
  if (proxima) {
    const horaTxt = formatMinutosAHora(proxima.hora);
    if (proxima.offset === 0) {
      mensaje = `Cerrado ahora · Abrimos hoy a las ${horaTxt}`;
    } else if (proxima.offset === 1) {
      mensaje = `Cerrado ahora · Abrimos mañana a las ${horaTxt}`;
    } else {
      mensaje = `Cerrado ahora · Abrimos el ${DIAS_SEMANA_LABEL[proxima.dia]} a las ${horaTxt}`;
    }
  }
  return { abierto: false, mensaje };
}

function pintarBannerHorario(estado) {
  const banner = document.getElementById("horarioBanner");
  const textEl = document.getElementById("horarioBannerText");
  const iconEl = document.getElementById("horarioBannerIcon");
  if (!banner || !textEl) return;

  if (estado.abierto) {
    banner.classList.add("hidden");
    banner.classList.remove("flex");
    return;
  }
  iconEl.textContent = "🔴";
  textEl.textContent = estado.mensaje || "Este negocio está cerrado ahora";
  banner.classList.remove("hidden");
  banner.classList.add("flex");
}

// Se llama al iniciar y luego cada cierto tiempo (setInterval) para que la
// validación sea en tiempo real: si el negocio abre/cierra mientras el
// cliente está viendo el catálogo, la UI se actualiza sola sin recargar.
function aplicarEstadoHorario() {
  if (!estadoGlobal.bizData) return;
  const nuevoEstado = evaluarHorarioNegocio(estadoGlobal.bizData, new Date());
  const cambioDeEstado = nuevoEstado.abierto !== estadoGlobal.horarioEstado.abierto;
  estadoGlobal.horarioEstado = nuevoEstado;

  pintarBannerHorario(estadoGlobal.horarioEstado);

  // Botones de checkout: se recalculan igual que en updateCartUI, por si cambió
  // el estado del horario sin que cambie el carrito.
  const count = [...carrito.values()].reduce((s, i) => s + i.cantidad, 0);
  const btnMobile = document.getElementById("checkoutBtnMobile");
  const btnDesktop = document.getElementById("checkoutBtnDesktop");
  if (btnMobile) btnMobile.disabled = count === 0 || !estadoGlobal.horarioEstado.abierto;
  if (btnDesktop) btnDesktop.disabled = count === 0 || !estadoGlobal.horarioEstado.abierto;

  // Si el negocio pasó de abierto -> cerrado o viceversa, se refrescan todos los
  // botones "Agregar" / "+" del catálogo para reflejar el nuevo estado.
  if (cambioDeEstado) {
    estadoGlobal.promosGlobal.forEach((p) => syncMainListCard(p.id));
    productosGlobal.forEach((p) => syncMainListCard(p.id));
    if (!estadoGlobal.horarioEstado.abierto) {
      showToast(`🔒 ${estadoGlobal.horarioEstado.mensaje}`);
    } else {
      showToast("🟢 El negocio ya está abierto");
    }
  }
}

function iniciarValidacionHorarioEnVivo() {
  aplicarEstadoHorario();
  if (horarioCheckInterval) clearInterval(horarioCheckInterval);
  // 30s es suficiente para sentirse "en tiempo real" sin sobrecargar el navegador
  horarioCheckInterval = setInterval(aplicarEstadoHorario, 30000);
}

function parseFechaHoraLimaOferta(fechaStr, horaStr) {
  const [d, m, y] = (fechaStr || "").split("/").map(Number);
  if (!d || !m || !y) return null;
  const [hh, mm] = (horaStr || "23:59").split(":").map(Number);
  const limaOffsetMs = -5 * 60 * 60 * 1000;
  const fechaUTC = Date.UTC(y, m - 1, d, hh || 0, mm || 0, 0);
  return fechaUTC - limaOffsetMs;
}

const DIAS_DESCUENTO_LABEL_CARRITO = {
  domingo: "domingo",
  lunes: "lunes",
  martes: "martes",
  miercoles: "miércoles",
  jueves: "jueves",
  viernes: "viernes",
  sabado: "sábado",
};

function formatVenceDescuento(descuento, descInfo) {
  if (!descuento || !descInfo) return "";

  if (descuento.modo === "dias_semana") {
    const dias = (descuento.dias || []).map(
      (d) => DIAS_DESCUENTO_LABEL_CARRITO[d] || d,
    );
    if (!dias.length) return "";
    return `🏷️ Descuento solo: ${dias.join(", ")}`;
  }

  if (descInfo.expiraEn) {
    // Reusa el mismo formateador de "vence hoy/mañana/día" que ya usan las ofertas
    return formatVenceOferta(descInfo.expiraEn).replace(
      "⏰ Vence",
      "🏷️ Descuento vence",
    );
  }

  return "";
}

function formatVenceOferta(expiraEnMs) {
  const diff = expiraEnMs - Date.now();
  if (diff <= 0) return "Expirado";

  const tz = "America/Lima";
  const fechaExpira = new Date(expiraEnMs);
  const ahora = new Date();

  const horaTxt = fechaExpira.toLocaleTimeString("es-PE", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: tz,
  });

  const keyDia = (d) =>
    new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(d);
  const hoyKey = keyDia(ahora);
  const expiraKey = keyDia(fechaExpira);
  const mañanaKey = keyDia(new Date(ahora.getTime() + 24 * 3600 * 1000));

  if (expiraKey === hoyKey) return `⏰ Vence hoy a las ${horaTxt}`;
  if (expiraKey === mañanaKey) return `⏰ Vence mañana a las ${horaTxt}`;

  // Cualquier otro día: se muestra la fecha (con año solo si es de otro año)
  const mismoAnio = expiraKey.slice(0, 4) === hoyKey.slice(0, 4);
  const fechaTxt = fechaExpira.toLocaleDateString("es-PE", {
    weekday: "long",
    day: "numeric",
    month: "long",
    ...(mismoAnio ? {} : { year: "numeric" }),
    timeZone: tz,
  });
  return `⏰ Vence el ${fechaTxt} a las ${horaTxt}`;
}

async function purgarDescuentosVencidos() {
  const ahora = Date.now();
  const vencidos = productosGlobal.filter((p) => {
    const d = p.descuento;
    if (!d || !d.activo || d.modo === "dias_semana") return false;
    let finMs = null;
    if (d.modo === "duracion") finMs = Number(d.expiraEn) || null;
    if (d.modo === "fecha")
      finMs = parseFechaISOaMsLima(d.fechaFin, d.horaFin || "23:59");
    return finMs && ahora >= finMs;
  });
  if (!vencidos.length) return;

  for (const p of vencidos) {
    p.descuento = { ...p.descuento, activo: false };
    syncMainListCard(p.id);
  }
}

function iniciarValidacionDescuentosEnVivo() {
  purgarDescuentosVencidos();
  setInterval(purgarDescuentosVencidos, 60000);
}

function purgarOfertasVencidas({ mostrarToast = false } = {}) {
  const ahora = Date.now();
  const vencidas = estadoGlobal.promosGlobal.filter(
    (p) =>
      p.esOfertaTiempo && ((p.expiraEn && p.expiraEn <= ahora) || !diaOk(p)),
  );
  if (!vencidas.length) return false;
  vencidas.forEach((p) => {
    estadoGlobal.promosGlobal = estadoGlobal.promosGlobal.filter((x) => x.id !== p.id);
    productosPorId.delete(p.id);
    const enCarrito = [...carrito.values()].find((it) => it.id === p.id);
    if (enCarrito) {
      carrito.delete(enCarrito.cartKey || enCarrito.id);
      updateCartUI();
    }
  });

  actualizarCatalogoGlobal();
  renderFiltros(catalogoGlobal);
  buildAllCards(catalogoGlobal);
  applyFilters();

  if (mostrarToast) {
    showToast(
      vencidas.length === 1
        ? "⏰ Una oferta expiró y se quitó del catálogo"
        : `⏰ ${vencidas.length} ofertas expiraron y se quitaron`,
    );
  }
  return true;
}

// "Ofertas del momento" (colección promociones_geinz) que SÍ tienen precio.
// Se venden igual que cualquier otra promoción, con id prefijado "activa_".
async function loadOfertasActivas() {
  try {
    const ref = tiendaSubCol(
      localidad,
      "tiendas",
      tiendaId,
      "promociones_geinz",
    );
    const snap = await getDocs(ref);
    const now = Date.now();
    const ofertas = [];

    const esp = diaEspecialHoy();
    const grad = esp ? gradienteDiaEspecial(esp) : null;
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      const fh = data.datos_hora_fecha || {};
      const info = data.informacion || data;


      if (data.desactivada === true) {
        return;
      }
      if (!diaOk(data)) {
        return;
      }
      if (fh.activo === false) {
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
        finMs = parseFechaHoraLimaOferta(fh.fecha_fin, fh.hora_fin);
      }
      if (finMs === null || finMs < now) {
        return;
      }

      const precio = Number(data.precio_publicacion) || 0;
      if (precio <= 0) {
        return;
      }

      const img =
        data.img_container?.lista_img?.[0] ||
        data.img_container?.logo_img ||
        "";
      const titulo = String(info.titulo || "").trim();
      const descripcion = String(info.descripcion || "").trim();


      const cp = condicionesDePromo(data.condiciones);
      const nombreMA = String(data.nombre || "").trim();
      ofertas.push({
        id: `promo__activa_${docSnap.id}`,
        promoId: `activa_${docSnap.id}`,
        esPromo: true,
        esOfertaTiempo: true,
        expiraEn: finMs,
        nombre: (nombreMA || titulo || descripcion || "Oferta").slice(0, 80),
        descripcion,
        categoria: "momentaneas⏰",
        dias: Array.isArray(data.dias) ? data.dias : null,
        destacado: !!esp && data.destacarEspecial === true,
        destacadoTexto: esp ? String(esp.titulo || "").trim() : "",
        destacadoGrad: grad ? grad.css : "",
        destacadoC1: grad ? grad.c1 : "",
        destacadoC2: grad ? grad.c2 : "",
        deliveryGratis: data.deliveryGratis === true,
        precio,
        imagen: img,
        imagenes: img ? [img] : [],
        condiciones: cp.condiciones,
        grupoObligatorioAgotado: cp.agotado,
        sugerencias: Array.isArray(data.sugerencias) ? data.sugerencias : [],
        stock: typeof data.stock === "number" ? data.stock : null,
        puntos: null,
      });
    });

    return ofertas;
  } catch (e) {
    console.warn("No se pudieron cargar las ofertas activas:", e.message);
    return [];
  }
}

const diaOk = (it) =>
  !it?.dias?.length || it.dias.includes(obtenerDiaSemanaLima());

// Soporta banner nuevo (items) y banner viejo (campos sueltos = "principal")
function bannerItemsDe(b) {
  if (!b) return {};
  if (b.items && typeof b.items === "object" && Object.keys(b.items).length)
    return b.items;
  return b.imagen ? { principal: b } : {};
}

// Envío gratis por cupón/banner o por algún producto del carrito marcado 🚚
const envioGratisOtro = () =>
  !!estadoGlobal.cuponAplicado?.envioGratis ||
  [...carrito.values()].some((i) => i.deliveryGratis === true);

function subtotalCarritoBruto() {
  return [...carrito.values()].reduce(
    (s, i) => s + totalLinea(i),
    0,
  );
}

function cfgGratisDesde() {
  const g = estadoGlobal.bizData?.delivery?.gratis_desde;
  const d = getDeliveryCfg();
  if (mesaId || !d || !d.hace || !d.tarifaActiva || !g || g.activo !== true)
    return null;
  const monto = Number(g.monto) || 0;
  return monto > 0 ? { monto } : null;
}

function envioGratisPorMonto() {
  const c = cfgGratisDesde();
  return !!c && subtotalCarritoBruto() >= c.monto;
}

const envioGratisActivo = () => envioGratisOtro() || envioGratisPorMonto();

function notaGratisFaltante() {
  const c = cfgGratisDesde();
  if (!c || envioGratisActivo()) return "";
  const falta = c.monto - subtotalCarritoBruto();
  return `<div class="dlv-note">🚚 Agrega S/ ${falta.toFixed(2)} y tu delivery es gratis</div>`;
}

function pintarProgresoGratis() {
  ["drawerItems", "sidebarItems"].forEach((wrapId) => {
    const wrap = document.getElementById(wrapId);
    if (!wrap) return;
    let box = document.getElementById("gratis_" + wrapId);

    const cfgD = getDeliveryCfg();
    const deliveryOk = !mesaId && !!cfgD && cfgD.hace;
    const c = cfgGratisDesde();
    const porPromo = deliveryOk && envioGratisOtro(); // producto 🚚 o cupón de envío gratis

    // Nada que mostrar: sin carrito, no es delivery, o no hay promo ni meta por monto
    if (!carrito.size || estadoGlobal.tipoEntrega !== "Delivery" || (!porPromo && !c)) {
      if (box) box.style.display = "none";
      return;
    }
    if (!box) {
      box = document.createElement("div");
      box.id = "gratis_" + wrapId;
      wrap.before(box);
    }

    box.style.display = "block";

    // 1) Ya tiene delivery gratis por promo/cupón: mensaje directo, sin barra
    if (porPromo) {
      box.className = "hint-box ok";
      box.innerHTML = `<p class="hint-txt">🚚 ¡Ya tienes delivery gratis con tu pedido!</p>`;
      return;
    }

    // 2) Meta por monto: barra discreta
    const sub = subtotalCarritoBruto();
    const ok = sub >= c.monto;
    const pct = Math.min(100, (sub / c.monto) * 100);
    box.className = "hint-box" + (ok ? " ok" : "");
    box.innerHTML = ok
      ? `<p class="hint-txt">🚚 ¡Ya tienes delivery gratis por tu compra!</p>`
      : `<p class="hint-txt">🚚 Agrega <b>S/ ${(c.monto - sub).toFixed(2)}</b> y tu delivery es gratis</p>
     <div class="hint-track"><div class="hint-fill" style="width:${pct}%"></div></div>`;
  });
}

/* ══════════ Progreso de compra mínima del cupón ══════════ */

function pintarProgresoMinimoCupon() {
  const c = estadoGlobal.cuponAplicado;
  const minimo = Number(c?.compraMinima || 0);
  const aplica = !!c && c.tipo === "manual" && minimo > 0 && carrito.size > 0;

  ["drawerItems", "sidebarItems"].forEach((wrapId) => {
    const wrap = document.getElementById(wrapId);
    if (!wrap) return;
    let box = document.getElementById("minimo_" + wrapId);

    if (!aplica) {
      if (box) box.style.display = "none";
      return;
    }
    if (!box) {
      box = document.createElement("div");
      box.id = "minimo_" + wrapId;
      wrap.before(box);
    }

    const sub = subtotalCarritoBruto();
    const ok = sub >= minimo;
    const pct = Math.min(100, (sub / minimo) * 100);
    const premio =
      c.tipoDescuentoManual === "porcentaje"
        ? `${c.porcentajeManual}% de descuento`
        : c.tipoDescuentoManual === "monto"
          ? `S/ ${Number(c.montoManual || 0).toFixed(2)} de descuento`
          : "tu cupón";

    box.className = "hint-box" + (ok ? " ok" : "");
    box.style.display = "block";
    box.innerHTML = `<p class="hint-txt">${
      ok
        ? `🎟️ Cupón activado: ${premio} ✓`
        : `🎟️ Con <b>S/ ${(minimo - sub).toFixed(2)}</b> más se activa tu ${premio}`
    }</p><div class="hint-track"><div class="hint-fill" style="width:${pct}%"></div></div>`;
  });
}

// Devuelve el día especial de HOY (si está activo en el perfil) o null

function promoDeliveryGratis(p) {
  return (
    p?.deliveryGratis === true && !mesaId && getDeliveryCfg()?.hace !== false
  );
}

function diaEspecialHoy(biz = estadoGlobal.bizData) {
  const cfg = biz?.dias_especiales;
  if (!cfg || cfg.activo !== true) return null;
  const d = cfg.dias?.[obtenerDiaSemanaLima()];
  if (!d || d.activo !== true) return null;
  return d;
}

// Colores del degradado del día especial (mismos que usa el banner del perfil)
function gradienteDiaEspecial(d) {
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

// Convierte las condiciones guardadas en la oferta al mismo formato que usan los productos
function condicionesDePromo(raw) {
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
          agotado: false,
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

/* ══════════════ Promociones del negocio ══════════════ */
function normalizarPromociones(biz) {
  const esp = diaEspecialHoy(biz);
  const lista = [];

  // ── Banners (varios, cada uno con sus días y su modo avanzado) ──
  const bn = biz?.banner;
  if (bn?.activo === true) {
    Object.entries(bannerItemsDe(bn)).forEach(([bid, b]) => {
      if (!b || !b.imagen || b.clickeable !== true) return;
      if ((b.tipo || "producto") !== "producto") return; // descuento/envío van por cupón
      if (!diaOk(b)) return; // ← filtro por día
      const precio = Number(b.precio) || 0;
      const desc = String(b.descripcion || "").trim();
      if (precio <= 0 || !desc) return;
      const cb = condicionesDePromo(b.condiciones);
      lista.push({
        id: bid === "principal" ? "promo__banner" : `promo__banner_${bid}`,
        promoId: bid === "principal" ? "banner" : `banner_${bid}`,
        bannerId: bid,
        esPromo: true,
        nombre: desc.slice(0, 80),
        descripcion: desc,
        categoria: "Promociones",
        precio,
        imagen: b.imagen,
        imagenes: [b.imagen],
        condiciones: cb.condiciones,
        grupoObligatorioAgotado: cb.agotado,
        sugerencias: Array.isArray(b.sugerencias) ? b.sugerencias : [],
        stock: null,
        puntos: null,
      });
    });
  }
  // ── Promociones normales (con modo avanzado) ──
  const raw = biz?.img_tienda?.lista_img?.promociones;
  if (raw && typeof raw === "object") {
    Object.entries(raw).forEach(([promoId, p]) => {
      // formato viejo (solo URL) o sin precio: no se puede vender
      if (!p || typeof p !== "object") return;
      if (p.dias?.length && !p.dias.includes(obtenerDiaSemanaLima())) return;
      const precio = Number(p.precio) || 0;
      if (precio <= 0) return;
      const descripcion = String(p.descripcion || "").trim();
      const cp = condicionesDePromo(p.condiciones);
      lista.push({
        id: `promo__${promoId}`,
        promoId: String(promoId),
        esPromo: true,
        nombre: (
          String(p.nombre || "").trim() ||
          descripcion ||
          "Promoción"
        ).slice(0, 80),
        descripcion,
        categoria: "ofertas 🔥",
        destacado: !!esp && p.destacarEspecial === true,
        destacadoTexto: esp ? String(esp.titulo || "").trim() : "",
        destacadoGrad: esp ? gradienteDiaEspecial(esp).css : "",
        destacadoC1: esp ? gradienteDiaEspecial(esp).c1 : "",
        destacadoC2: esp ? gradienteDiaEspecial(esp).c2 : "",
        precio,
        imagen: p.imagen || "",
        imagenes: p.imagen ? [p.imagen] : [],
        condiciones: cp.condiciones,
        grupoObligatorioAgotado: cp.agotado,
        stock: typeof p.stock === "number" ? p.stock : null,
        sugerencias: Array.isArray(p.sugerencias) ? p.sugerencias : [],
        puntos: null,
        deliveryGratis: p.deliveryGratis === true,
      });
    });
  }

  return lista;
}

function renderPromos() {
  const sec = document.getElementById("promosSection");
  const grid = document.getElementById("promosLista");
  if (!sec || !grid) return;
  grid.innerHTML = "";
  if (!estadoGlobal.promosGlobal.length) {
    sec.classList.add("hidden");
    return;
  }
  renderFiltrosPromos();
  const frag = document.createDocumentFragment();
  estadoGlobal.promosGlobal.forEach((p, i) => frag.appendChild(productoCard(p, i)));
  grid.appendChild(frag);
  sec.classList.remove("hidden");
}

function aplicarFiltroInicial() {
  const existe = catalogoGlobal.some((p) => p.categoria === "momentaneas⏰");
  if (!existe) {
    showToast("Ya no hay ofertas del momento disponibles");
    return;
  }
  setActiveCategoria("momentaneas⏰");
  setTimeout(() => {
    document
      .getElementById("lista")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, 300);
}

// Link compartido: ?oferta=ID | activa_ID | banner → filtra y abre el diálogo
function aplicarOfertaDesdeLink(ofertaId) {
const id = String(ofertaId);
const p = estadoGlobal.promosGlobal.find(
  (x) => x.promoId === id || x.promoId === `activa_${id}`,
);
  if (!p) {
    showToast("⚠️ Esa oferta ya no está disponible");
    return;
  }
  setActiveCategoria(p.categoria); // "ofertas 🔥" o "momentaneas⏰"
  setTimeout(() => {
    asegurarCardRenderizada(p.id);   // ← NUEVO
    document
      .getElementById(`card-${p.id}`)
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
    pulseCard(p.id);
    abrirPromoDetailModal(p);
  }, 350);
}

// Botón "Comprar" de la landing → llega con ?promo=ID → se agrega sola
function aplicarPromoDesdeLink(promoId) {
  const p =
    estadoGlobal.promosGlobal.find((x) => x.promoId === String(promoId)) ||
    (String(promoId) === "banner"
      ? estadoGlobal.promosGlobal.find((x) => x.bannerId)
      : null);
  if (!p) {
    showToast("⚠️ Esa promoción ya no está disponible");
    return;
  }
  addToCart(p);
  setTimeout(() => {
    asegurarCardRenderizada(p.id);   // ← NUEVO
    document
      .getElementById(`card-${p.id}`)
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
    pulseCard(p.id);
  }, 350);
}

/* ══════════════ Juego para ganar descuentos ══════════════ */
const JUEGO_CSS = `
.juego-strip{
  display:flex;align-items:center;gap:10px;margin:0 0 14px;padding:9px 10px 9px 14px;
  border-radius:16px;font-size:12.5px;font-weight:700;color:#e4e4e7;
  background:rgba(var(--dr),var(--dg),var(--db),.10);
  border:1px dashed rgba(var(--dr),var(--dg),var(--db),.45);
}
.juego-strip-txt{flex:1;min-width:0;line-height:1.3;}
.juego-strip-btn{
  flex-shrink:0;padding:7px 14px;border:none;border-radius:999px;cursor:pointer;
  font-size:12px;font-weight:800;color:#fff;
  background:rgb(var(--dr),var(--dg),var(--db));
  transition:transform .15s ease;
}
.juego-strip-btn:active{transform:scale(.95);}
.juego-strip-x{
  flex-shrink:0;width:24px;height:24px;border:none;border-radius:50%;cursor:pointer;
  background:rgba(255,255,255,.06);color:#9ca3af;font-size:11px;
}
`;

function abrirJuegoModal() {
  abrirJuegoDialogo({
    nombre: estadoGlobal.bizNombre,
    logo: estadoGlobal._bizLogoUrl,
    tiendaId,
    localidad,
    uid: estadoGlobal.usuarioLogeado?.id || null,
    carrito: {
      items: [...carrito.values()]
        .filter((it) => !it.esCanje)
        .map((it) => ({
          id: it.id,
          cantidad: it.cantidad,
          precio: it.precio,
        })),
      total: [...carrito.values()].reduce(
        (s, i) => s + totalLinea(i),
        0,
      ),
    },
    // Si el premio trae código, se aplica como cupón en el carrito
    onAplicarCupon: (codigo) => buscarYAplicarCupon(codigo),
  });
}

function montarBotonJuego() {
  if (document.getElementById("juegoStrip")) return;
  if (sessionStorage.getItem("geinz_juego_oculto")) return;
  const lista = document.getElementById("lista");
  if (!lista) return;

  if (!document.getElementById("juegoStyle")) {
    const st = document.createElement("style");
    st.id = "juegoStyle";
    st.textContent = JUEGO_CSS;
    document.head.appendChild(st);
  }

  const strip = document.createElement("div");
  strip.id = "juegoStrip";
  strip.className = "juego-strip";
  strip.innerHTML = `
    <span class="juego-strip-txt">🎮 ¿Quieres jugar para ganar descuentos?</span>
    <button type="button" class="juego-strip-btn">Jugar</button>
    <button type="button" class="juego-strip-x" aria-label="Ocultar">✕</button>`;
  strip.querySelector(".juego-strip-btn").onclick = abrirJuegoModal;
  strip.querySelector(".juego-strip-x").onclick = () => {
    strip.remove();
    try {
      sessionStorage.setItem("geinz_juego_oculto", "1");
    } catch {}
  };
  lista.before(strip);
}

/* ══════════════ Calles del distrito (selector inteligente) ══════════════ */
let callesDistrito = null;

let callesPromise = null;

let calleSel = null;

 // { id, nombre, lat, lng }
let calleRef = "";

estadoGlobal.ubicDeCalle = false;

 // true si clienteLat/Lng vienen de la calle y no del GPS
let calleOmitida = false;

 // el cliente cerró el aviso de "calle más cercana"
/* Con el GPS obtenido: busca la calle más cercana y la deja seleccionada en el selector */
/* Con lat/lng del cliente: busca la calle más cercana y la deja puesta en el selector.
   Devuelve true si la seleccionó, false si no encontró una cercana. */

async function seleccionarCalleCercana(lat, lng, accuracy = 0) {
  if (mesaId || esCampana() || delivDesactivado()) return false;
  await montarSelectorCalle();
  const calles = await cargarCalles();
  if (calleSel && calleSel._manual) return true; // si eligió a mano, no se toca

  const r = decidirCalle(calles, lat, lng, accuracy);

  if (r.tipo === "auto") {
    elegirCalle(r.calle);
    estadoGlobal.ubicDeCalle = false; // las coordenadas siguen siendo las del GPS
    showToast(`📍 Calle detectada: ${r.calle.nombre}`);
    return true;
  }
  if (r.tipo === "sugerir") {
    pintarCandidatas(
      document.querySelector("#calleBox .calle-wrap"),
      r.candidatas,
      (c) => {
        elegirCalle(c);
        calleSel._manual = true;
        estadoGlobal.ubicDeCalle = false;
      },
    );
    showToast("📍 Confirma cuál es tu calle");
    return false;
  }
  document.getElementById("calleBuscar")?.focus();
  showToast("📍 No encontramos tu calle cerca, búscala en el selector");
  return false;
}

const slugUbi = (s) =>
  normalizeText(s)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

// Ajusta los nombres de campo si en tu doc de tienda se llaman distinto
function getUbigeoTienda() {
  const u = estadoGlobal.bizData?.ubicacion || {};
  return {
    dep: slugUbi(u.departamento || estadoGlobal.bizData?.departamento || "lima"),
    prov: slugUbi(u.provincia || estadoGlobal.bizData?.provincia || localidad),
    dist: slugUbi(u.distrito || estadoGlobal.bizData?.distrito || localidad),
  };
}

function cargarCalles() {
  if (callesPromise) return callesPromise;
  const { dep, prov, dist } = getUbigeoTienda();
  callesPromise = getDocs(
    collection(
      db,
      "Tiendas",
      "peru",
      "departamento",
      dep,
      "provincia",
      prov,
      "distrito",
      dist,
      `calles_${dist}`,
    ),
  )
       .then((snap) => {
      callesDistrito = snap.docs
        .map((d) => normalizarCalle(d.id, d.data(), normalizeText))
        .filter((c) => c.nombre)
        .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
      return callesDistrito;
    })
    .catch((e) => {
      console.warn("No se pudieron cargar las calles:", e.message);
      callesPromise = null;
      return [];
    });
  return callesPromise;
}

function actualizarDireccionDesdeCalle() {
  const inp = document.getElementById("clienteDireccion");
  if (!inp || !calleSel) return;
  inp.value = calleRef ? `${calleSel.nombre} · ${calleRef}` : calleSel.nombre;
}

function elegirCalle(c) {
  calleSel = c;
  calleRef = "";
  const buscar = document.getElementById("calleBuscar");
  if (buscar) buscar.value = c.nombre;
  document.getElementById("calleLista")?.classList.remove("open");
  const refInp = document.getElementById("calleReferencia");
  if (refInp) refInp.value = "";
  document.getElementById("calleRefWrap")?.classList.add("show");
  actualizarDireccionDesdeCalle();

  // si no usó el GPS, la calle sirve como ubicación aproximada
  if (estadoGlobal.clienteLat == null || estadoGlobal.ubicDeCalle) {
    if (Number.isFinite(c.lat) && Number.isFinite(c.lng)) {
      estadoGlobal.clienteLat = c.lat;
      estadoGlobal.clienteLng = c.lng;
      estadoGlobal.ubicDeCalle = true;
    }
  }
  pintarDeliveryInfo(); // aquí aparece/actualiza el selector de zona/tarifa
  refrescarResumenCheckout();
}

function limpiarCalle() {
  calleSel = null;
  calleRef = "";
  document.getElementById("calleRefWrap")?.classList.remove("show");
  if (estadoGlobal.ubicDeCalle) {
    estadoGlobal.clienteLat = null;
    estadoGlobal.clienteLng = null;
    estadoGlobal.ubicDeCalle = false;
    pintarDeliveryInfo();
  }
}

function pintarListaCalles(texto) {
  const lista = document.getElementById("calleLista");
  if (!lista || !callesDistrito) return;
  const palabras = normalizeText(texto).split(/\s+/).filter(Boolean);
  const res = callesDistrito
    .filter((c) => palabras.every((w) => c.norm.includes(w)))
    .slice(0, 8);
  lista.innerHTML = res.length
    ? res
        .map(
          (c) =>
            `<div class="calle-item" data-id="${escapeHtmlCarrito(c.id)}">${escapeHtmlCarrito(c.nombre)}</div>`,
        )
        .join("")
    : `<div class="calle-vacio">No encontramos esa calle. Escribe tu dirección abajo.</div>`;
  lista.classList.add("open");
}

async function montarSelectorCalle() {
  if (mesaId || esCampana() || delivDesactivado()) return;
  const inner = document.querySelector("#direccionCollapse .collapse-inner");
  if (!inner || document.getElementById("calleBox")) return;

  const calles = await cargarCalles();
  if (!calles.length) return; // distrito sin calles: no se muestra nada

  const box = document.createElement("div");
  box.id = "calleBox";
  box.innerHTML = `
    <label class="field-label" for="calleBuscar">Calle</label>
    <div class="calle-wrap">
      <input id="calleBuscar" class="field-input" type="text" placeholder="Busca el nombre de tu calle…" autocomplete="off">
      <div id="calleLista" class="calle-lista"></div>
    </div>
    <div id="calleRefWrap">
      <label class="field-label" for="calleReferencia">Referencia</label>
      <input id="calleReferencia" class="field-input" type="text" placeholder="Ej: frente al grifo, casa azul…" autocomplete="off">
    </div>`;
  inner.prepend(box);

  const buscar = box.querySelector("#calleBuscar");
  const lista = box.querySelector("#calleLista");
  buscar.addEventListener("focus", () => pintarListaCalles(buscar.value));
  buscar.addEventListener("input", () => {
    if (calleSel && buscar.value !== calleSel.nombre) limpiarCalle();
    pintarListaCalles(buscar.value);
  });
  lista.addEventListener("mousedown", (e) => e.preventDefault()); // no pierde el foco
  lista.addEventListener("click", (e) => {
    const it = e.target.closest(".calle-item");
    if (!it) return;
    const c = callesDistrito.find((x) => x.id === it.dataset.id);
    if (c) {
      elegirCalle(c);
      calleSel._manual = true;
    }
  });
  buscar.addEventListener("blur", () =>
    setTimeout(() => lista.classList.remove("open"), 120),
  );
  box.querySelector("#calleReferencia").addEventListener("input", (e) => {
    calleRef = e.target.value.trim();
    actualizarDireccionDesdeCalle();
  });
}

/* Si no usó GPS ni eligió calle: se le sugieren las calles más cercanas a donde está */
async function pedirCalleSiFalta() {
  if (calleSel || estadoGlobal.clienteLat != null || calleOmitida) return false;
  if (estadoGlobal.tipoEntrega !== "Delivery" || mesaId || esCampana() || delivDesactivado())
    return false;
  const calles = await cargarCalles();
  if (!calles.length) return false;
  calleOmitida = true; // solo se le avisa una vez

  const pos = navigator.geolocation
    ? await new Promise((res) =>
        navigator.geolocation.getCurrentPosition(
          (p) => res(p.coords),
          () => res(null),
          { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 },
        ),
      )
    : null;

  if (!pos) {
    document.getElementById("calleBuscar")?.focus();
    showToast("📍 Elige tu calle para calcular tu delivery");
    return true;
  }

  estadoGlobal.clienteLat = pos.latitude;
  estadoGlobal.clienteLng = pos.longitude;
  estadoGlobal.ubicDeCalle = false;
  pintarDeliveryInfo();
await seleccionarCalleCercana(estadoGlobal.clienteLat, estadoGlobal.clienteLng, pos.accuracy);
  document.getElementById("calleReferencia")?.focus();
  return true; // se detiene el envío para que revise su calle y referencia
}

/* ══════════════ Init ══════════════ */
/* ══════════════════════════════════════════════════════════════════════
   Guardia al retroceder con un CANJE activo (cupón de fidelización)
   Pega este bloque en carrito.js (por ejemplo justo antes de "Init").
   Usa las variables que ya existen ahí: cuponAplicado, aliasNegocio,
   usuarioLogeado, localidad, tiendaId, LANDING_BASE_URL.
   ══════════════════════════════════════════════════════════════════════ */

estadoGlobal.pedidoEnviado = false;

 // se pone en true cuando el pedido ya se guardó
estadoGlobal.guardEntryPushed = false;

 // ya se agregó la entrada extra al historial
let salidaCuponConfirmada = false;

 // el cliente confirmó que quiere salir

// Solo aplica a cupones que salen de un canje con puntos (origen "fidelizacion")
function cuponesCanjeActivos() {
  return todosLosCupones().filter((c) => c.origen === "fidelizacion");
}

function cuponDeCanjeActivo() {
  return !estadoGlobal.pedidoEnviado && cuponesCanjeActivos().length > 0;
}

// Se llama cuando un cupón de canje queda aplicado (ver aplicarCuponDesdeDoc)
function activarGuardaCupon() {
  if (estadoGlobal.guardEntryPushed) return;
  history.pushState(null, document.title, location.href);
  estadoGlobal.guardEntryPushed = true;
}

// A dónde se manda al cliente si confirma que quiere salir: su tarjeta,
// donde el cupón aparece en "Cupones activos" (ahí puede cancelarlo y recuperar los puntos)
function urlFidelizacion() {
  if (window.__NEGOCIO_HOSTNAME__) return "/fidelizacion";
  if (aliasNegocio && estadoGlobal.usuarioLogeado?.id) {
    return `${LANDING_BASE_URL}/perfil/${encodeURIComponent(aliasNegocio)}/fidelizacion/${encodeURIComponent(estadoGlobal.usuarioLogeado.id)}`;
  }
  return `${LANDING_BASE_URL}/fidelizacion/fidelizacion_client.html?localidad=${encodeURIComponent(localidad)}&id=${encodeURIComponent(tiendaId)}`;
}

const GUARD_CUPON_CSS = `
.cupon-leave-overlay{
  position:fixed;inset:0;z-index:10050;
  background:rgba(3,3,3,.78);
  backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);
  display:flex;align-items:center;justify-content:center;padding:20px;
  opacity:0;visibility:hidden;
  transition:opacity .3s ease, visibility .3s ease;
}
.cupon-leave-overlay.show{opacity:1;visibility:visible;}
.cupon-leave-box{
  width:100%;max-width:370px;text-align:center;position:relative;overflow:hidden;
  background:#0b0b0d;
  border:1px solid rgba(var(--dr),var(--dg),var(--db),.4);
  border-radius:26px;padding:30px 24px 22px;
  box-shadow:0 25px 60px -12px rgba(0,0,0,.7), 0 0 40px -10px rgba(var(--dr),var(--dg),var(--db),.35);
  transform:scale(.94) translateY(10px);
  transition:transform .35s cubic-bezier(.2,.8,.2,1);
}
.cupon-leave-overlay.show .cupon-leave-box{transform:scale(1) translateY(0);}
.cupon-leave-glow{
  position:absolute;top:-70px;left:50%;transform:translateX(-50%);
  width:220px;height:220px;border-radius:50%;pointer-events:none;
  background:radial-gradient(circle, rgba(var(--dr),var(--dg),var(--db),.4), transparent 70%);
  filter:blur(10px);
}
.cupon-leave-icon{
  position:relative;z-index:1;
  width:52px;height:52px;margin:0 auto 14px;border-radius:50%;
  display:flex;align-items:center;justify-content:center;font-size:24px;
  background:rgba(var(--dr),var(--dg),var(--db),.15);
  border:1px solid rgba(var(--dr),var(--dg),var(--db),.4);
}
.cupon-leave-title{position:relative;z-index:1;margin:0 0 8px;font-size:18px;font-weight:800;color:#fff;}
.cupon-leave-desc{position:relative;z-index:1;margin:0 0 6px;font-size:13.5px;line-height:1.6;color:#a1a1aa;}
.cupon-leave-desc b{color:#fff;font-weight:700;}
.cupon-leave-code{
  position:relative;z-index:1;display:inline-block;margin:6px 0 18px;
  padding:5px 12px;border-radius:999px;
  font-size:11.5px;font-weight:800;letter-spacing:.14em;
  color:rgb(var(--dr),var(--dg),var(--db));
  background:rgba(var(--dr),var(--dg),var(--db),.12);
  border:1px dashed rgba(var(--dr),var(--dg),var(--db),.55);
}
.cupon-leave-actions{position:relative;z-index:1;display:flex;flex-direction:column;gap:10px;}
.cupon-leave-btn-primary{
  padding:13px;border:none;border-radius:14px;cursor:pointer;
  font-weight:700;font-size:14px;color:#fff;
  background:linear-gradient(135deg,rgb(var(--dr),var(--dg),var(--db)),rgba(var(--dr),var(--dg),var(--db),.7));
  box-shadow:0 8px 20px -6px rgba(var(--dr),var(--dg),var(--db),.5);
}
.cupon-leave-btn-secondary{
  padding:13px;border-radius:14px;cursor:pointer;
  font-weight:600;font-size:13.5px;color:#d4d4d8;
  background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1);
}
.cupon-leave-btn-secondary:hover{background:rgba(255,255,255,.1);}
.cupon-leave-summary{
  position:relative;z-index:1;margin:6px 0 18px;
}
.cupon-leave-count{
  display:inline-flex;align-items:center;gap:6px;
  padding:6px 14px;border-radius:999px;
  font-size:12px;font-weight:800;letter-spacing:.08em;
  color:rgb(var(--dr),var(--dg),var(--db));
  background:rgba(var(--dr),var(--dg),var(--db),.12);
  border:1px dashed rgba(var(--dr),var(--dg),var(--db),.55);
}
.cupon-leave-toggle{
  display:block;margin:8px auto 0;background:none;border:none;cursor:pointer;
  font-size:12px;color:#9ca3af;text-decoration:underline;
}
.cupon-leave-list{
  display:none;margin-top:10px;max-height:140px;overflow-y:auto;
  border-radius:14px;padding:6px 10px;text-align:left;
  background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);
}
.cupon-leave-list.open{display:block;}
.cupon-leave-list div{
  padding:6px 0;font-size:11.5px;font-weight:700;letter-spacing:.1em;
  color:#d4d4d8;border-top:1px solid rgba(255,255,255,.06);
}
.cupon-leave-list div:first-child{border-top:none;}
`;

function inyectarEstilosGuardaCupon() {
  if (document.getElementById("cuponLeaveStyle")) return;
  const st = document.createElement("style");
  st.id = "cuponLeaveStyle";
  st.textContent = GUARD_CUPON_CSS;
  document.head.appendChild(st);
}

function abrirModalSalirCupon() {
  inyectarEstilosGuardaCupon();
  let ov = document.getElementById("cuponLeaveModal");

  if (!ov) {
    ov = document.createElement("div");
    ov.id = "cuponLeaveModal";
    ov.className = "cupon-leave-overlay";
    ov.innerHTML = `
      <div class="cupon-leave-box">
        <div class="cupon-leave-glow"></div>
        <div class="cupon-leave-icon">🎁</div>
        <p class="cupon-leave-title">¿Salir de tu canje?</p>
        <p class="cupon-leave-desc">
          No pierdes tus puntos. Si sales ahora, tu cupón queda guardado en
          <b>Cupones activos</b> de tu tarjeta. Podrás usarlo después, o
          <b>cancelarlo para que te devolvamos los puntos</b> a tu cuenta.
        </p>
    <div class="cupon-leave-summary" id="cuponLeaveSummary"></div>
        <div class="cupon-leave-actions">
          <button type="button" class="cupon-leave-btn-primary" id="cuponLeaveStay">Seguir con mi pedido</button>
          <button type="button" class="cupon-leave-btn-secondary" id="cuponLeaveGo">Ir a mi tarjeta</button>
        </div>
      </div>`;
    document.body.appendChild(ov);

    ov.addEventListener("click", (e) => {
      if (e.target === ov) cerrarModalSalirCupon();
    });
    ov.querySelector("#cuponLeaveStay").addEventListener(
      "click",
      cerrarModalSalirCupon,
    );
    ov.querySelector("#cuponLeaveGo").addEventListener("click", () => {
      salidaCuponConfirmada = true;
      window.location.replace(urlFidelizacion());
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && ov.classList.contains("show"))
        cerrarModalSalirCupon();
    });
  }

  const resumenEl = ov.querySelector("#cuponLeaveSummary");
  const lista = cuponesCanjeActivos();
  const pts = lista.reduce((s, c) => s + Number(c.costoPuntos || 0), 0);
  const ptsTxt = pts > 0 ? ` · ${pts} pts` : "";

  if (lista.length <= 1) {
    // Un solo cupón: se muestra directo como antes
    resumenEl.innerHTML = lista.length
      ? `<span class="cupon-leave-code" style="margin:0;">🎟️ ${escapeHtmlCarrito(lista[0].codigo)}${ptsTxt}</span>`
      : "";
  } else {
    // Varios: solo un contador + lista plegable con scroll
    resumenEl.innerHTML = `
    <span class="cupon-leave-count">🎟️ ${lista.length} cupones${ptsTxt}</span>
    <button type="button" class="cupon-leave-toggle">Ver cupones</button>
    <div class="cupon-leave-list">
      ${lista.map((c) => `<div>${escapeHtmlCarrito(c.codigo)}</div>`).join("")}
    </div>`;

    const toggle = resumenEl.querySelector(".cupon-leave-toggle");
    const listEl = resumenEl.querySelector(".cupon-leave-list");
    toggle.onclick = () => {
      const abierto = listEl.classList.toggle("open");
      toggle.textContent = abierto ? "Ocultar cupones" : "Ver cupones";
    };
  }

  document.body.style.overflow = "hidden";
  requestAnimationFrame(() => ov.classList.add("show"));
}

function cerrarModalSalirCupon() {
  document.getElementById("cuponLeaveModal")?.classList.remove("show");
  if (
    !document.getElementById("checkoutOverlay")?.classList.contains("show") &&
    !document.getElementById("drawer")?.classList.contains("show")
  ) {
    document.body.style.overflow = "";
  }
}

/* ══════════════ Login en dominio personalizado ══════════════
   Mismo flujo que el perfil: se va a auth-popup.html y vuelve con #wl_token.
   El carrito está solo en memoria, así que se guarda en sessionStorage antes
   de salir y se restaura al volver. */

const CART_LOGIN_KEY = () => `geinz_cart_${tiendaId}`;

function guardarCarritoParaLogin() {
  try {
    const items = [...carrito.values()]
      .filter((it) => !it.esCanje) // los canjes ya requieren sesión, no aplican aquí
      .map((it) => ({
        id: it.id,
        cantidad: it.cantidad,
        seleccion: it.seleccion || null,
      }));
    sessionStorage.setItem(
      CART_LOGIN_KEY(),
      JSON.stringify({
        items,
        cupon:
          todosLosCupones()
            .filter((c) => c._ref)
            .map((c) => c.codigo)
            .join(",") || null,
        ts: Date.now(),
      }),
    );
  } catch (e) {
    console.warn("No se pudo guardar el carrito antes del login:", e.message);
  }
}

const PERFIL_CART_PENDING_KEY = () => `geinz_perfil_cart_pending_${tiendaId}`;

async function aplicarCarritoDesdePerfil() {
  let data = null;
  try {
    const raw = sessionStorage.getItem(PERFIL_CART_PENDING_KEY());
    if (!raw) return false;
    sessionStorage.removeItem(PERFIL_CART_PENDING_KEY());
    data = JSON.parse(raw);
  } catch {
    return false;
  }
  if (!data || !Array.isArray(data.items) || !data.items.length) return false;
  if (Date.now() - (data.ts || 0) > 30 * 60 * 1000) return false;

  carrito.clear();
  estadoGlobal.cuponAplicado = null;

  let agregoAlgo = false;
  data.items.forEach(({ promoId, productoId, seleccion, cantidad }) => {
    // ── Producto del catálogo del perfil (con variantes) ──
    if (productoId) {
      const p = productosPorId.get(productoId);
      if (!p) return;
      const sel = seleccion && Object.keys(seleccion).length ? seleccion : null;
      const key = cartKeyFor(p.id, sel);
      let cant = cantidad || 1;
      const { stock } = getStockInfo(p, sel);
      const yaHay = carrito.get(key)?.cantidad || 0;
      if (stock !== null) cant = Math.min(cant, stock - yaHay);
      if (cant <= 0) return;
      const ex = carrito.get(key);
      if (ex) ex.cantidad += cant;
      else {
        const descInfo = descuentoVigente(p.descuento);
        carrito.set(key, {
          ...p,
          precio: calcPrecioFinal(p, sel),
          precioOriginal: descInfo ? Number(p.precio) || 0 : null,
          descuentoPorcentaje: descInfo ? descInfo.porcentaje : null,
          cantidad: cant,
          cartKey: key,
          seleccion: sel,
          imagen: imagenOpcionElegida(p, sel) || p.imagen,
        });
      }
      agregoAlgo = true;
      return;
    }
    // ── Promociones (como antes) ──
    // ── Promociones ──
    const p = estadoGlobal.promosGlobal.find((x) => x.promoId === String(promoId));
    if (!p) return;
    const selP = seleccion && Object.keys(seleccion).length ? seleccion : null;
    if (selP) {
      const key = cartKeyFor(p.id, selP);
      let cant = cantidad || 1;
      const { stock } = getStockInfo(p, selP);
      const yaHay = carrito.get(key)?.cantidad || 0;
      if (stock !== null) cant = Math.min(cant, stock - yaHay);
      if (cant <= 0) return;
      const ex = carrito.get(key);
      if (ex) ex.cantidad += cant;
      else {
        carrito.set(key, {
          ...p,
          precio: calcPrecioFinal(p, selP),
          precioOriginal: null,
          descuentoPorcentaje: null,
          cantidad: cant,
          cartKey: key,
          seleccion: selP,
          imagen: imagenOpcionElegida(p, selP) || p.imagen,
        });
      }
    } else {
      for (let i = 0; i < (cantidad || 1); i++) addToCart(p);
    }
    agregoAlgo = true;
  });

  if (agregoAlgo) {
    updateCartUI();
    productosGlobal.forEach((p) => syncMainListCard(p.id));
  }
  return agregoAlgo;
}

// Reconstruye el carrito desde el catálogo ACTUAL (precio y stock frescos)
async function restaurarCarritoTrasLogin() {
  let data = null;
  try {
    const raw = sessionStorage.getItem(CART_LOGIN_KEY());
    if (!raw) return false;
    sessionStorage.removeItem(CART_LOGIN_KEY());
    data = JSON.parse(raw);
  } catch {
    return false;
  }
  if (!data || Date.now() - data.ts > 30 * 60 * 1000) return false; // caduca a los 30 min

  let restauroAlgo = false;
  (data.items || []).forEach(({ id, cantidad, seleccion }) => {
    const p = productosPorId.get(id);
    if (!p || !cantidad) return;
    const key = cartKeyFor(id, seleccion);
    let cant = cantidad;
    const { stock } = getStockInfo(p, seleccion);
    if (stock !== null) cant = Math.min(cant, stock);
    if (cant <= 0) return;
    carrito.set(key, {
      ...p,
      precio: calcPrecioFinal(p, seleccion),
      cantidad: cant,
      cartKey: key,
      seleccion: seleccion || null,
    });
    restauroAlgo = true;
  });

  if (data.cupon && !estadoGlobal.cuponAplicado) await buscarYAplicarCupon(data.cupon);
  return restauroAlgo;
}

/* ══════════ Persistencia del carrito (sobrevive a recargar la página) ══════════ */
const CART_PERSIST_KEY = () =>
  `geinz_cart_persist_${tiendaId}_${mesaId || "web"}`;

function persistirCarrito() {
  if (!tiendaId) return;
  try {
    const items = [...carrito.values()]
      .filter((it) => !it.esCanje)
      .map((it) => ({
        id: it.id,
        cantidad: it.cantidad,
        seleccion: it.seleccion || null,
      }));
    const codigos = todosLosCupones()
      .filter((c) => c._ref)
      .map((c) => c.codigo);
    if (!items.length && !codigos.length) {
      sessionStorage.removeItem(CART_PERSIST_KEY());
      return;
    }
    sessionStorage.setItem(
      CART_PERSIST_KEY(),
      JSON.stringify({
        items,
        cupon: codigos.join(",") || null,
        varCanje: Object.fromEntries(
          [...varianteCanje].filter(([c]) => codigos.includes(c)),
        ),
        ts: Date.now(),
      }),
    );
  } catch (e) {
    console.warn("No se pudo persistir el carrito:", e.message);
  }
}

async function restaurarCarritoPersistido() {
  let data = null;
  try {
    const raw = sessionStorage.getItem(CART_PERSIST_KEY());
    if (!raw) return false;
    data = JSON.parse(raw);
  } catch {
    return false;
  }
  // caduca a las 4 horas (mismo criterio que el dispositivo en mesa)
  if (!data || Date.now() - (data.ts || 0) > 4 * 3600 * 1000) {
    sessionStorage.removeItem(CART_PERSIST_KEY());
    return false;
  }

  let restauro = false;
  (data.items || []).forEach(({ id, cantidad, seleccion }) => {
    const p = productosPorId.get(id); // incluye promos y ofertas
    if (!p || !cantidad) return;
    // si una oferta con tiempo ya venció, no se restaura
    if (p.esOfertaTiempo && p.expiraEn && Date.now() >= p.expiraEn) return;

    const key = cartKeyFor(id, seleccion);
    if (carrito.has(key)) return; // ya lo puso otro flujo (login, promo, etc.)

    let cant = cantidad;
    const { stock } = getStockInfo(p, seleccion);
    if (stock !== null) cant = Math.min(cant, stock);
    if (cant <= 0) return;

    const descInfo = descuentoVigente(p.descuento);
    carrito.set(key, {
      ...p,
      precio: calcPrecioFinal(p, seleccion),
      precioOriginal: descInfo ? Number(p.precio) || 0 : null,
      descuentoPorcentaje: descInfo ? descInfo.porcentaje : null,
      cantidad: cant,
      cartKey: key,
      seleccion: seleccion || null,
    });
    restauro = true;
  });
  Object.entries(data.varCanje || {}).forEach(([c, s]) =>
    varianteCanje.set(c, s),
  );
  if (data.cupon && !estadoGlobal.cuponAplicado) await buscarYAplicarCupon(data.cupon);

  return restauro;
}

function limpiarCarritoPersistido() {
  try {
    sessionStorage.removeItem(CART_PERSIST_KEY());
  } catch {}
}

function abrirLoginPopup() {
  try {
    sessionStorage.setItem("geinz_camp_login", "1");
  } catch {}
  guardarCarritoParaLogin();

  const root = document.documentElement.style;
  const r = root.getPropertyValue("--dr").trim();
  const g = root.getPropertyValue("--dg").trim();
  const b = root.getPropertyValue("--db").trim();
  const rgb = r && g && b ? `${r},${g},${b}` : "139,92,246";

  const u = new URL(`${AUTH_ORIGIN}/auth-popup.html`);
  u.searchParams.set("o", window.location.origin);
  u.searchParams.set("r", window.location.href.split("#")[0]); // conserva ?mesa= y ?cupon=
  u.searchParams.set("n", estadoGlobal.bizNombre || "");
  if (estadoGlobal._bizLogoUrl) u.searchParams.set("l", estadoGlobal._bizLogoUrl);
  u.searchParams.set("c", rgb);
  window.location.href = u.toString();
}

// Al volver del login la URL trae #wl_token=...
// Devuelve una promesa que init() espera, para que la sesión ya esté abierta
// cuando se cargue el usuario.
const _loginPorTokenPromise = (async () => {
  const p = new URLSearchParams(window.location.hash.slice(1));
  const t = p.get("wl_token");
  if (!t) return;
  history.replaceState(
    null,
    "",
    window.location.pathname + window.location.search,
  );
  try {
    await signInWithCustomToken(getAuth(), t);
  } catch (err) {
    console.error("signInWithCustomToken:", err);
    showToast("No se pudo iniciar sesión, intenta de nuevo");
  }
})();

function getDeviceId() {
  let id = localStorage.getItem("geinz_device");
  if (!id) {
    id = crypto.randomUUID().replace(/-/g, "");
    localStorage.setItem("geinz_device", id);
  }
  return id;
}

function mostrarMesaLlena(max) {
  const ov = document.createElement("div");
  ov.style.cssText =
    "position:fixed;inset:0;z-index:99999;background:#050505;color:#fff;display:flex;align-items:center;justify-content:center;padding:28px;text-align:center;";
  ov.innerHTML = `<div style="max-width:340px;"><div style="font-size:46px;">🪑</div>
    <p style="font-weight:800;font-size:18px;margin:10px 0 6px;">Esta mesa ya está completa</p>
    <p style="font-size:13.5px;color:#a1a1aa;line-height:1.5;">Ya hay ${max} dispositivos conectados a esta mesa. Pídele al mozo que te ayude.</p></div>`;
  document.body.appendChild(ov);
}

// true = puede entrar. Cada dispositivo ocupa un lugar durante 4 h.
async function registrarDispositivoMesa() {
  const ref = tiendaSubDoc(localidad, "tiendas", tiendaId, "mesas", mesaId);
  const me = getDeviceId();
  const ahora = Date.now();
  const TTL = 4 * 3600 * 1000;
  let max = 4;
  try {
    const ok = await runTransaction(db, async (tx) => {
      const s = await tx.get(ref);
      if (!s.exists()) return true;
      const d = s.data();
      max = Number(d.sillas) || 4;
      const lista = (d.dispositivos || []).filter((x) => ahora - x.ts < TTL);
      const i = lista.findIndex((x) => x.id === me);
      if (i >= 0) lista[i] = { id: me, ts: ahora };
      else {
        if (lista.length >= max) return false;
        lista.push({ id: me, ts: ahora });
      }
      tx.update(ref, { dispositivos: lista });
      return true;
    });
    if (!ok) mostrarMesaLlena(max);
    return ok;
  } catch (e) {
    console.warn("No se pudo registrar el dispositivo:", e);
    return true; // si falla la red, no se bloquea al cliente
  }
}

export { DIAS_DESCUENTO_LABEL_CARRITO, _loginPorTokenPromise, abrirLoginPopup, abrirModalSalirCupon, activarGuardaCupon, actualizarChipsVuelto, aplicarCarritoDesdePerfil, aplicarFiltroInicial, aplicarOfertaDesdeLink, aplicarPromoDesdeLink, bannerItemsDe, bindCartEditDelegation, calleRef, calleSel, cuponDeCanjeActivo, diaOk, envioGratisActivo, envioGratisOtro, evaluarHorarioNegocio, formatVenceDescuento, formatVenceOferta, getDeviceId, guardarCarritoParaLogin, hidePageLoader, iniciarValidacionDescuentosEnVivo, iniciarValidacionHorarioEnVivo, iniciarValidacionOfertasEnVivo, limpiarCarritoPersistido, loadOfertasActivas, montarChipsVuelto, montarSelectorCalle, normalizarPromociones, notaGratisFaltante, paintToggleDefaults, pedirCalleSiFalta, persistirCarrito, pintarBannerHorario, pintarProgresoGratis, pintarProgresoMinimoCupon, promoDeliveryGratis, purgarOfertasVencidas, registrarDispositivoMesa, renderPromos, restaurarCarritoPersistido, restaurarCarritoTrasLogin, salidaCuponConfirmada, seleccionarCalleCercana, showToast, subtotalCarritoBruto };
