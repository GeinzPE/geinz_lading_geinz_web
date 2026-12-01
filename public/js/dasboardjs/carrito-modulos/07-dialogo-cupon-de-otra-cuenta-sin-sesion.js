// Diálogo: cupón de otra cuenta / sin sesión  (líneas 2035-2470 del original)
import { clienteCuponDoc, tiendaCuponDoc, data_user_logeado, clienteDoc } from "../../rutas/rutas.js";
import { getDoc } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { estadoGlobal } from "./00-variables-compartidas.js";
import { carrito, localidad, tiendaId } from "./01-config-de-enlaces.js";
import { descuentoDeCupon } from "./05-cupones-fidelizacion.js";
import { CANJES_VISIBLES, agregarProductoDeCupon, quitarCupon, quitarGrupoCanje, quitarTodosLosCanjes, todosLosCupones } from "./06-cupones-estado-y-helpers.js";
import { letraNegocio } from "./14-carga-progresiva-scroll-infinito.js";
import { pintarDeliveryInfo } from "./16-logica-del-carrito-map-o-1.js";
import { escapeHtmlCarrito, updateCartUI } from "./20-drawer-mobile.js";
import { abrirLoginPopup, activarGuardaCupon, bannerItemsDe, diaOk, guardarCarritoParaLogin, showToast, subtotalCarritoBruto } from "./23-chips-de-con-cuanto-paga.js";

/* ══════════════ Diálogo: cupón de otra cuenta / sin sesión ══════════════
   Reutiliza las clases .login-prompt-* que ya existen en carrito.html */
function abrirModalCuponAjeno({ sinSesion, codigo }) {
  let m = document.getElementById("cuponAjenoModal");
  if (!m) {
    m = document.createElement("div");
    m.id = "cuponAjenoModal";
    m.className = "login-prompt-modal";
    m.innerHTML = `
      <div class="login-prompt-box">
        <button class="login-prompt-close" id="cuponAjenoClose" aria-label="Cerrar">✕</button>
        <div class="login-prompt-glow"></div>
        <div id="cuponAjenoLogo"></div>
        <h3 class="login-prompt-title">Este cupón no está disponible</h3>
        <p class="login-prompt-desc" id="cuponAjenoDesc"></p>
        <div class="login-prompt-actions">
          <a id="cuponAjenoLogin" href="/registro" class="login-prompt-btn-primary">Iniciar sesión</a>
          <button id="cuponAjenoCancel" class="login-prompt-btn-secondary">Entendido</button>
        </div>
      </div>`;
    document.body.appendChild(m);

    const cerrar = () => {
      m.classList.remove("show");
      if (
        !document
          .getElementById("checkoutOverlay")
          ?.classList.contains("show") &&
        !document.getElementById("drawer")?.classList.contains("show")
      )
        document.body.style.overflow = "";
    };
    m.querySelector("#cuponAjenoClose").onclick = cerrar;
    m.querySelector("#cuponAjenoCancel").onclick = cerrar;
    m.addEventListener("click", (e) => {
      if (e.target === m) cerrar();
    });
    m.querySelector("#cuponAjenoLogin").addEventListener("click", (e) => {
      guardarCarritoParaLogin();
      if (!window.__NEGOCIO_HOSTNAME_DETECTADO__) return; // geinztech.com: link normal
      e.preventDefault();
      abrirLoginPopup(); // conserva ?cupon= al volver
    });
  }

  // logo / letra del negocio
  const logoWrap = m.querySelector("#cuponAjenoLogo");
  logoWrap.innerHTML = "";
  if (estadoGlobal._bizLogoUrl) {
    const img = document.createElement("img");
    img.src = estadoGlobal._bizLogoUrl;
    img.alt = estadoGlobal.bizNombre || "Logo";
    img.className = "login-prompt-logo";
    logoWrap.appendChild(img);
  } else {
    const l = document.createElement("div");
    l.className = "login-prompt-letter";
    l.textContent = letraNegocio();
    logoWrap.appendChild(l);
  }

  const cod = codigo ? ` <b>${escapeHtmlCarrito(codigo)}</b>` : "";
  m.querySelector("#cuponAjenoDesc").innerHTML = sinSesion
    ? `El cupón${cod} pertenece a una cuenta de <b>${escapeHtmlCarrito(estadoGlobal.bizNombre || "este negocio")}</b>. Inicia sesión con la cuenta con la que se registró el cupón para usarlo.`
    : `El cupón${cod} no pertenece a la cuenta con la que iniciaste sesión. Usa la cuenta con la que lo canjeaste en <b>${escapeHtmlCarrito(estadoGlobal.bizNombre || "este negocio")}</b>.`;

  m.querySelector("#cuponAjenoLogin").style.display = sinSesion
    ? "block"
    : "none";
  m.querySelector("#cuponAjenoCancel").textContent = sinSesion
    ? "Ahora no"
    : "Entendido";

  document.body.style.overflow = "hidden";
  requestAnimationFrame(() => m.classList.add("show"));
}

/* true = el cupón puede usarlo el usuario actual */
function validarPropietarioCupon(data) {
  if (data.origen !== "fidelizacion" && data.origen !== "formulario")
    return true;
  if (estadoGlobal.usuarioLogeado && data.clienteId === estadoGlobal.usuarioLogeado.id) return true;
  abrirModalCuponAjeno({ sinSesion: !estadoGlobal.usuarioLogeado, codigo: data.codigo });
  return false;
}

async function aplicarCuponDesdeDoc(data) {
  // ya aplicado (por link + restaurar carrito, etc.): no hacer nada
  if (todosLosCupones().some((c) => c.codigo === data.codigo)) return;

  const esMulti = data.multiuso === true;
  if (data.soloFormulario)
    return showToast("⚠️ Este cupón solo se obtiene completando el formulario");
  if (!esMulti && (data.estado === "usado" || data.usado))
    return showToast("⚠️ Este cupón ya fue utilizado");
  if (data.estado === "cancelado")
    return showToast("⚠️ Este cupón fue cancelado");
  if (data.activo === false) return showToast("⚠️ Este cupón está desactivado");
  if (data.expiraEn && Date.now() >= data.expiraEn)
    return showToast("⚠️ Este cupón ya venció");
  if (data.usosMaximos && (data.usos || 0) >= data.usosMaximos)
    return showToast("⚠️ Este cupón ya se agotó");
  if (data.negocioId && data.negocioId !== tiendaId)
    return showToast("⚠️ Este cupón no es válido para este negocio");

  // 🔒 cupones de fidelización: solo su dueño
  if (!validarPropietarioCupon(data)) return;

  const aud = data.audiencia || "todos";
  if (aud !== "todos" && !estadoGlobal.usuarioLogeado) {
    showToast("🔒 Este cupón es solo para usuarios registrados");
    return;
  }
  if (aud === "seguidores" && !estadoGlobal.siguiendoTienda)
    return showToast(`⭐ Este cupón es solo para seguidores de ${estadoGlobal.bizNombre}`);

  if (data.tipo === "producto" && data.productoId) {
    // los de producto se acumulan sin límite
    if (!(await agregarProductoDeCupon(data))) return;
  } else {
    // solo UN cupón de descuento a la vez
    if (estadoGlobal.cuponAplicado) {
      showToast("⚠️ Ya tienes un cupón de descuento. Quítalo para usar otro");
      return;
    }
    estadoGlobal.cuponAplicado = data;
  }

  if (data.origen === "fidelizacion") activarGuardaCupon();
  pintarDeliveryInfo();
  updateCartUI();
  showToast(`🎟️ Cupón ${data.codigo} aplicado`);
}

/* Lee un cupón: primero el personal (si hay sesión), luego el global */
async function leerCupon(codigo) {
  if (estadoGlobal.usuarioLogeado) {
    try {
      const ref = clienteCuponDoc(
        localidad,
        tiendaId,
        estadoGlobal.usuarioLogeado.id,
        codigo,
      );
      const s = await getDoc(ref);
      if (s.exists()) return { ...s.data(), _ref: ref };
    } catch (e) {
      console.warn("[CUPON] personal:", e.message);
    }
  }
  try {
    const ref = tiendaCuponDoc(localidad, tiendaId, codigo);
    const s = await getDoc(ref);
    if (s.exists()) return { ...s.data(), _ref: ref };
  } catch (e) {
    console.warn("[CUPON] global:", e.message);
  }
  return null;
}

/* Acepta uno o varios códigos separados por coma: ?cupon=AAA,BBB,CCC */
async function buscarYAplicarCupon(crudo, { desdeLink = false } = {}) {
  const codigos = [
    ...new Set(
      String(crudo || "")
        .split(/[\s,]+/)
        .map((c) => c.trim().toUpperCase())
        .filter(Boolean),
    ),
  ].slice(0, 40);
  if (!codigos.length) return;

  const datos = await Promise.all(codigos.map(leerCupon));

  let noEncontrado = null;
  for (let i = 0; i < codigos.length; i++) {
    if (!datos[i]) {
      noEncontrado = noEncontrado || codigos[i];
      continue;
    }
    await aplicarCuponDesdeDoc(datos[i]);
  }

  if (noEncontrado) {
    if (!estadoGlobal.usuarioLogeado || desdeLink)
      abrirModalCuponAjeno({
        sinSesion: !estadoGlobal.usuarioLogeado,
        codigo: noEncontrado,
      });
    else showToast("⚠️ El cupón no existe o ya expiró");
  }
}

function cuponBarItemHTML(c, subtotal) {
  let descTxt = "";
  let footer = "";
  const nombre = escapeHtmlCarrito(c.productoNombre || c.nombre || "");

  if (c.tipo === "producto") {
    if (c.tipoBeneficio === "cantidad" && c.descuento) {
      descTxt = `🎁 ${nombre || "Producto"} · lleva ${c.descuento.compraUnidades || "?"}, paga ${c.descuento.pagaUnidades || "?"}`;
    } else {
      descTxt = `🎁 Producto canjeado: ${nombre}`;
    }
  } else {
    descTxt =
      c.tipoDescuentoManual === "porcentaje"
        ? `${c.porcentajeManual}% de descuento`
        : c.tipoDescuentoManual === "monto"
          ? `S/ ${Number(c.montoManual || 0).toFixed(2)} de descuento`
          : nombre || "Cupón de descuento";

    const minimo = Number(c.compraMinima || 0);
    if (minimo > 0 && subtotal < minimo) {
      footer = `<p class="text-[10px] text-amber-300 mt-0.5">Agrega S/ ${(minimo - subtotal).toFixed(2)} más para activarlo</p>`;
    } else {
      const desc = descuentoDeCupon(c, subtotal);
      if (desc > 0)
        footer = `<p class="text-[10px] text-green-400 mt-0.5">-S/ ${desc.toFixed(2)} aplicado</p>`;
    }
  }

  return `
    <div class="cupon-bar flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 mb-3"
         style="background: rgba(var(--dr),var(--dg),var(--db),.12); border: 1px dashed rgb(var(--dr),var(--dg),var(--db));">
      <div class="min-w-0">
        <p class="text-[11px] font-black tracking-widest uppercase" style="color: rgb(var(--dr),var(--dg),var(--db));">🎟️ ${escapeHtmlCarrito(c.codigo)}</p>
        <p class="text-[11px] text-gray-300 truncate">${descTxt}</p>
        ${footer}
      </div>
      <button type="button" data-codigo="${escapeHtmlCarrito(c.codigo)}" class="cupon-remove-btn text-[11px] text-gray-400 hover:text-red-400 flex-shrink-0 px-2 py-1">Quitar</button>
    </div>`;
}

function cuponBarHTML(subtotal) {
  const rgb = "rgb(var(--dr),var(--dg),var(--db))";
  const manual = estadoGlobal.cuponAplicado ? cuponBarItemHTML(estadoGlobal.cuponAplicado, subtotal) : "";

  const lineas = [...carrito.values()].filter((i) => i.esCanje);
  if (!lineas.length) return manual;

  const totalCanjes = lineas.reduce(
    (s, i) => s + (i.cuponCodigos || [1]).length,
    0,
  );
  const visibles = estadoGlobal.canjesPanelAbierto
    ? lineas
    : lineas.slice(0, CANJES_VISIBLES);
  const filas = visibles
    .map((it) => {
      const codigos = it.cuponCodigos || [it.cuponCodigo];
      const n = it.cantidad;
      return `
      <div style="display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid rgba(255,255,255,.06);">
        <div style="flex:1;min-width:0;">
          <p style="margin:0;font-size:12.5px;font-weight:700;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
            🎁 ${escapeHtmlCarrito(it.nombre)} <span style="color:${rgb};">×${n}</span>
          </p>
          <p style="margin:2px 0 0;font-size:10px;color:#8b8b95;letter-spacing:.06em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
            ${codigos.map(escapeHtmlCarrito).join(" · ")}
          </p>
        </div>
        <button type="button" data-grupo="${escapeHtmlCarrito(it.cartKey)}" class="cupon-grupo-btn"
          style="flex-shrink:0;font-size:11px;color:#9ca3af;background:none;border:none;cursor:pointer;padding:4px 6px;">Quitar</button>
      </div>`;
    })
    .join("");

  const panel = `
    <div class="cupon-bar" style="margin:0 0 12px;border-radius:18px;padding:10px 14px 4px;background:rgba(var(--dr),var(--dg),var(--db),.12);border:1px dashed ${rgb};">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding-bottom:8px;">
        <p style="margin:0;font-size:11px;font-weight:900;letter-spacing:.1em;text-transform:uppercase;color:${rgb};">
          🎟️ Canjes con puntos · ${totalCanjes}
        </p>
        ${
          lineas.length > 1
            ? `<button type="button" class="cupon-all-btn" style="font-size:11px;color:#9ca3af;background:none;border:none;cursor:pointer;">Quitar todos</button>`
            : ""
        }
      </div>
      <div style="${estadoGlobal.canjesPanelAbierto ? "max-height:200px;overflow-y:auto;" : ""}">${filas}</div>
      ${
        lineas.length > CANJES_VISIBLES
          ? `<button type="button" class="cupon-more-btn" style="display:block;width:100%;padding:8px 0 10px;font-size:11.5px;font-weight:700;color:${rgb};background:none;border:none;border-top:1px solid rgba(255,255,255,.06);cursor:pointer;">${estadoGlobal.canjesPanelAbierto ? "Ver menos ▴" : `Ver ${lineas.length - CANJES_VISIBLES} más ▾`}</button>`
          : ""
      }
    </div>`;

  return manual + panel;
}

function renderCuponBar(subtotal) {
  ["cuponBarMobile", "cuponBarDesktop", "cuponBarCheckout"].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.innerHTML = cuponBarHTML(subtotal);
    el.querySelectorAll(".cupon-remove-btn").forEach((b) => {
      b.onclick = () => quitarCupon(b.dataset.codigo);
    });
    el.querySelectorAll(".cupon-grupo-btn").forEach((b) => {
      b.onclick = () => quitarGrupoCanje(b.dataset.grupo);
    });
    const all = el.querySelector(".cupon-all-btn");
    if (all) all.onclick = quitarTodosLosCanjes;
    const more = el.querySelector(".cupon-more-btn");
    if (more)
      more.onclick = () => {
        estadoGlobal.canjesPanelAbierto = !estadoGlobal.canjesPanelAbierto;
        renderCuponBar(subtotalCarritoBruto());
      };
  });
}

const urlBannerCuponParam = () =>
  new URLSearchParams(window.location.search).get("bannerCupon") || "";

function urlTieneBannerCupon() {
  return !!urlBannerCuponParam();
}

async function aplicarCuponBanner() {
  const bn = estadoGlobal.bizData?.banner;
  if (!bn || bn.activo === false) return;
  const items = bannerItemsDe(bn);
  const param = urlBannerCuponParam();

  // ?bannerCupon=ID → ese banner · ?bannerCupon=1 → el primero válido de hoy
  const esCupon = (it) =>
    it?.clickeable === true &&
    ["descuento", "envio_gratis"].includes(it.tipo) &&
    diaOk(it);
  const entradaBanner =
    param !== "1" && items[param]
      ? [param, items[param]]
      : Object.entries(items).find(([, it]) => esCupon(it));
  const banner = entradaBanner?.[1];
  const bannerId = entradaBanner?.[0];
  if (!banner || !esCupon(banner)) {
    showToast("Esa promoción no está disponible hoy");
    return;
  }
  const tipo = banner.tipo;

  if (banner.soloSeguidores && !estadoGlobal.siguiendoTienda) {
    showToast("⭐ Esta promoción es solo para seguidores del negocio");
    return;
  }

  let nuevoCupon;
  if (tipo === "descuento") {
    const valor = Number(banner.descuentoValor) || 0;
    if (valor <= 0) return;
    nuevoCupon = {
      codigo: "PROMO",
      tipo: "manual",
      origen: "banner",
      tipoDescuentoManual:
        banner.descuentoTipo === "monto" ? "monto" : "porcentaje",
      porcentajeManual: banner.descuentoTipo === "monto" ? null : valor,
      montoManual: banner.descuentoTipo === "monto" ? valor : null,
      compraMinima: 0,
      nombre: banner.descripcion || "Descuento especial",
    };
  } else {
    nuevoCupon = {
      codigo: "ENVIO",
      tipo: "manual",
      origen: "banner",
      tipoDescuentoManual: null,
      nombre: `🚚 ${banner.descripcion || "Envío gratis"}`,
      compraMinima: 0,
      envioGratis: true,
    };
  }
  nuevoCupon._bannerId = bannerId;
  estadoGlobal.cuponAplicado = nuevoCupon;
  updateCartUI();
  showToast(
    tipo === "envio_gratis"
      ? "🚚 Envío gratis aplicado"
      : "🏷️ Descuento aplicado",
  );
}

function bindCuponInputs() {
  const pares = [
    ["aplicarCuponBtnMobile", "cuponInputMobile"],
    ["aplicarCuponBtnDesktop", "cuponInputDesktop"],
  ];
  pares.forEach(([btnId, inputId]) => {
    const btn = document.getElementById(btnId);
    const input = document.getElementById(inputId);
    if (!btn || !input) return;
    btn.onclick = () => buscarYAplicarCupon(input.value);
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") buscarYAplicarCupon(input.value);
    });
  });
}

function cargarUsuarioLogeado() {
  return new Promise((resolve) => {
    const auth = getAuth();
    onAuthStateChanged(auth, async (user) => {
      if (!user) {
        estadoGlobal.usuarioLogeado = null;
        estadoGlobal.nombreUsuarioLogeado = "";
        estadoGlobal.siguiendoTienda = false;
        resolve(null);
        return;
      }
      try {
        const ref = data_user_logeado(user.uid);
        const snap = await getDoc(ref);
        if (snap.exists()) {
          const d = snap.data();
          estadoGlobal.usuarioLogeado = { id: user.uid, ...d };
          const nombre = (d.nombre || "").trim();
          const apellido = (d.apellido || "").trim();
          estadoGlobal.nombreUsuarioLogeado = `${nombre} ${apellido}`.trim();
        }

        // ¿Ya sigue esta tienda? (existe doc en clientes/{uid})
        if (tiendaId) {
          try {
            const clienteSnap = await getDoc(
              clienteDoc(localidad, tiendaId, user.uid),
            );
            estadoGlobal.siguiendoTienda = clienteSnap.exists();
          } catch (e) {
            console.warn("No se pudo verificar si sigue la tienda:", e.message);
            estadoGlobal.siguiendoTienda = false;
          }
        }
      } catch (err) {
        console.error("Error cargando usuario logeado:", err);
      }
      resolve(estadoGlobal.usuarioLogeado);
    });
  });
}

export { aplicarCuponBanner, bindCuponInputs, buscarYAplicarCupon, cargarUsuarioLogeado, renderCuponBar, urlTieneBannerCupon };
