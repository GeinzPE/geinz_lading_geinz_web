// Modal: inicia sesión / regístrate  (líneas 3188-3373 del original)
import { estadoGlobal } from "./00-variables-compartidas.js";
import { LANDING_BASE_URL, aliasNegocio, getLandingBase, mesaId } from "./01-config-de-enlaces.js";
import { abrirLoginPopup, guardarCarritoParaLogin } from "./23-chips-de-con-cuanto-paga.js";

/* ══════════════ Modal: inicia sesión / regístrate ══════════════ */
function openLoginPromptModal() {
  return;
}

function closeLoginPromptModal() {
  document.getElementById("loginPromptModal")?.classList.remove("show");
  if (
    !document.getElementById("checkoutOverlay").classList.contains("show") &&
    !document.getElementById("drawer").classList.contains("show")
  ) {
    document.body.style.overflow = "";
  }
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
      guardarCarritoParaLogin(); // en cualquier dominio, para no perder el carrito
      // Solo si el dominio es personalizado y está registrado → login por auth-popup.
      // Si no (geinztech.com), se deja el link normal a login.html.
      if (!window.__NEGOCIO_HOSTNAME_DETECTADO__) return;
      e.preventDefault();
      abrirLoginPopup();
    });
}

/* Cuando el carrito viene de una mesa (QR), el botón "atrás" ya no debe
       hacer history.back() (puede llevar a un sitio raro o no ir a ningún lado
       si la mesa fue la primera pantalla abierta). En su lugar, manda a la
       landing normal del negocio usando su alias. Ajusta el patrón de la URL
       o el nombre del campo si en tu Firestore el alias se llama distinto. */
function aplicarComportamientoBotonAtras() {
  const backBtn = document.getElementById("backBtn");
  if (!backBtn) return;

  const alias =
    estadoGlobal.bizData?.alias_key ||
    estadoGlobal.bizData?.alias_negocio ||
    aliasNegocio ||
    estadoGlobal._bizAliasKey;

  const destino = window.__NEGOCIO_HOSTNAME__
    ? getLandingBase()
    : alias
      ? `${LANDING_BASE_URL}/perfil/${encodeURIComponent(alias)}`
      : null;
  if (!destino) return;

  backBtn.href = destino;
  backBtn.removeAttribute("target");

  // Precalienta el destino para que cargue rápido si hay que navegar
  if (!document.querySelector("link[data-back-prefetch]")) {
    const l = document.createElement("link");
    l.rel = "prefetch";
    l.href = destino;
    l.dataset.backPrefetch = "1";
    document.head.appendChild(l);
  }

  backBtn.onclick = (e) => {
    e.preventDefault();
    let vinoDeMiSitio = false;
    try {
      vinoDeMiSitio =
        !!document.referrer &&
        new URL(document.referrer).origin === location.origin &&
        history.length > 1;
    } catch {}

    if (vinoDeMiSitio)
      history.back(); // instantáneo, sin function
    else window.location.href = destino; // vino de WhatsApp u otro sitio
  };
}

function normalizarWhatsapp(raw) {
  let d = String(raw || "").replace(/[^\d]/g, "");
  if (d.length === 9) {
    if (d[0] !== "9") return null; // celular peruano empieza con 9
    d = "51" + d;
  }
  return d.length >= 11 && d.length <= 15 ? d : null;
}

// 9 dígitos, empieza con 9 y sin números repetitivos (999999999, 911111111, 989898989…)
function whatsappValido9(raw) {
  let n = String(raw || "").replace(/\D/g, "");
  if (n.length === 11 && n.startsWith("51")) n = n.slice(2);
  if (!/^9\d{8}$/.test(n)) return false;
  if (new Set(n.split("")).size <= 2) return false;
  return true;
}

const whatsappObligatorio = () =>
  !mesaId && (!estadoGlobal.usuarioLogeado || estadoGlobal.metodoPagoKey === "efectivo");

function actualizarTextoWhatsapp() {
  const t = document.getElementById("whatsappOpcionalTxt");
  if (t) t.textContent = whatsappObligatorio() ? "(obligatorio)" : "(opcional)";
}

function prepararCheckoutInvitado() {
  const esInvitado = !estadoGlobal.usuarioLogeado;
  document
    .getElementById("guestNotice")
    ?.classList.toggle("hidden", !esInvitado);
  const biz = document.getElementById("guestNoticeBiz");
  if (biz) biz.textContent = estadoGlobal.bizNombre || "este negocio";
  actualizarTextoWhatsapp();

  // Recordar datos del invitado en este dispositivo
  const nom = document.getElementById("clienteNombre");
  const wa = document.getElementById("clienteWhatsapp");
  try {
    const g = JSON.parse(localStorage.getItem("geinz_guest") || "null");
    if (g && esInvitado) {
      if (nom && !nom.value.trim()) nom.value = g.nombre || "";
      if (wa && !wa.value.trim()) wa.value = g.whatsapp || "";
    }
  } catch {}
  // Si está logeado, prellena con el número de su perfil
  if (!esInvitado && wa && !wa.value.trim()) {
    const c = estadoGlobal.usuarioLogeado.contacto || {};
    const num = String(c.numero_user ?? "").replace(/\D/g, "");
    const cod = String(c.cod_telefonico ?? "").replace(/\D/g, "");
    wa.value = num ? (cod && cod !== "51" ? cod + num : num) : "";
  }
}

/* Busca el número de WhatsApp del negocio probando los campos más comunes */
function getBizWhatsapp() {
  if (!estadoGlobal.bizData) return null;
  const mc = estadoGlobal.bizData.metodo_contacto || {};
  const candidatos = [
    // Apartado Perfil > Contacto: primero WhatsApp, si no hay, el teléfono
    mc.whatsapp?.numero,
    mc.llamada?.numero,
    estadoGlobal.bizData.whatsapp,
    estadoGlobal.bizData.whatsApp,
    estadoGlobal.bizData.numero_whatsapp,
    estadoGlobal.bizData.telefono,
    estadoGlobal.bizData.celular,
    estadoGlobal.bizData.numero,
    estadoGlobal.bizData.phone,
    estadoGlobal.bizData.contacto?.whatsapp,
    estadoGlobal.bizData.contacto?.telefono,
    estadoGlobal.bizData.contacto?.numero,
  ];
  const raw = candidatos.find((v) => v && String(v).trim().length > 0);
  if (!raw) return null;
  let digits = String(raw).replace(/[^\d]/g, "");
  if (digits.length === 9) digits = "51" + digits; // celular peruano sin código de país
  return digits;
}

/* ══════════════ Filtros (categoría) ══════════════ */

function paintActiveChip() {
  document.querySelectorAll("#filtros .chip").forEach((b) => {
    const isActive = b.dataset.cat === estadoGlobal.filtroCategoria;
    b.classList.toggle("active", isActive);
    b.style.background = isActive ? "rgb(var(--dr),var(--dg),var(--db))" : "";
  });
}

export { actualizarTextoWhatsapp, aplicarComportamientoBotonAtras, bindLoginPromptEvents, getBizWhatsapp, normalizarWhatsapp, openLoginPromptModal, paintActiveChip, prepararCheckoutInvitado, whatsappValido9 };
