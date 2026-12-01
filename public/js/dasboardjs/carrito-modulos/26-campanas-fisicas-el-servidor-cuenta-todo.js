// Campañas físicas (el servidor cuenta todo)  (líneas 9034-9216 del original)
import { tiendaDoc } from "../../rutas/rutas.js";
import { estadoGlobal } from "./00-variables-compartidas.js";
import { campanaParam, localidad, mesaId, registrarEventoCampanaFn, tiendaId } from "./01-config-de-enlaces.js";
import { pintarPuntoEntrega } from "./11-recojo-en-punto-destinado.js";
import { getDeviceId, hidePageLoader } from "./23-chips-de-con-cuanto-paga.js";

/* ══════════ Campañas físicas (el servidor cuenta todo) ══════════ */
const RE_CAMP = /^[A-Za-z0-9]{10,40}$/;

const CAMP_KEY = () => `geinz_camp_${tiendaId}`;

const CAMP_TTL = 24 * 3600 * 1000;

const CAMP_ENTREGA = "Campaña física";

function leerCampana() {
  try {
    const d = JSON.parse(sessionStorage.getItem(CAMP_KEY()) || "null");
    if (!d || Date.now() - d.ts > CAMP_TTL) {
      sessionStorage.removeItem(CAMP_KEY());
      return null;
    }
    return d;
  } catch {
    return null;
  }
}

function guardarCampana(d) {
  try {
    sessionStorage.setItem(CAMP_KEY(), JSON.stringify(d));
  } catch {}
}

const campanaIdActiva = () => (mesaId ? null : leerCampana()?.id || null);

const esCampana = () => !mesaId && !!tiendaId && !!leerCampana();

async function enviarEventoCampana(tipo) {
  const c = leerCampana();
  if (!c) return null;
  try {
    const { data } = await registrarEventoCampanaFn({
      tiendaPath: tiendaDoc(localidad, "tiendas", tiendaId).path,
      campanaId: c.id,
      tipo,
      dev: getDeviceId(),
    });
    return data;
  } catch (e) {
    console.warn("campaña:", e.message);
    return null;
  }
}

/* Sincrónico: guarda la campaña del link ANTES de pintar la pantalla */
function capturarCampana() {
  if (mesaId || !tiendaId) return;
  const volviendoLogin = sessionStorage.getItem("geinz_camp_login");
  sessionStorage.removeItem("geinz_camp_login");
  if (!campanaParam || !RE_CAMP.test(campanaParam)) {
    // sin ?camp=: solo se conserva si es recarga o vuelta del login
    const nav = performance.getEntriesByType("navigation")[0]?.type;
    if (nav !== "reload" && !volviendoLogin)
      sessionStorage.removeItem(CAMP_KEY());
    return;
  }
  const prev = leerCampana();
  if (!prev || prev.id !== campanaParam)
    guardarCampana({
      id: campanaParam,
      ts: Date.now(),
      vis: false,
      anon: false,
      reg: false,
    });
  const u = new URL(location.href);
  u.searchParams.delete("camp");
  history.replaceState(null, "", u.pathname + u.search + u.hash);
}

async function iniciarCampana() {
  if (!esCampana()) return true;
  let c = leerCampana();
  if (!c.vis) {
    c.anon = !estadoGlobal.usuarioLogeado;
    const r = await enviarEventoCampana("visita");
    if (r && ["vencida", "no_existe"].includes(r.motivo)) {
      mostrarCampanaNoDisponible();
      return false;
    }
    if (r?.ok) {
      c.vis = true;
      guardarCampana(c);
    }
  }
  c = leerCampana();
  if (c && estadoGlobal.usuarioLogeado && c.anon && !c.reg) {
    const r = await enviarEventoCampana("registro");
    if (r?.ok) {
      c.reg = true;
      guardarCampana(c);
    }
  }
  return true;
}

/* Modo campaña: solo nombre + WhatsApp + pago, banner dorado, sin delivery/punto */
function aplicarModoCampana() {
  if (!esCampana()) return;
  estadoGlobal.tipoEntrega = CAMP_ENTREGA;
  [
    "direccionCollapse",
    "deliveryInfo",
    "soloDeliveryBanner",
    "obtenerUbicacionBtn",
    "ubicacionStatus",
  ].forEach((id) =>
    document
      .getElementById(id)
      ?.style.setProperty("display", "none", "important"),
  );

  // Tipo de entrega: una sola opción, "Punto de entrega"
  const ef = document.getElementById("entregaField");
  ef?.classList.remove("hidden");
  ef?.style.removeProperty("display");
  const tg = document.getElementById("entregaToggle");
  if (tg) {
    tg.innerHTML = `<div class="toggle-opt active" data-val="${CAMP_ENTREGA}" style="background:rgb(var(--dr),var(--dg),var(--db))">📍 Punto de entrega</div>`;
    tg.style.setProperty("grid-template-columns", "1fr");
  }
  pintarPuntoEntrega(); // nombre, referencia y mapa del punto

  // Sin campo de especificaciones/nota en modo campaña
  const notaInp = document.getElementById("clienteNota");
  if (notaInp) {
    const cont = notaInp.parentElement;
    const otros = cont
      ? [...cont.querySelectorAll("input, textarea, select")].filter((x) => x !== notaInp)
      : [];
    if (cont && !otros.length) {
      cont.style.setProperty("display", "none", "important");
    } else {
      notaInp.style.setProperty("display", "none", "important");
      const lbl = notaInp.previousElementSibling;
      if (lbl && lbl.tagName === "LABEL") lbl.style.setProperty("display", "none", "important");
    }
    notaInp.value = "";
  }

  if (document.getElementById("campBanner")) return;
  if (!document.getElementById("campBannerStyle")) {
    const st = document.createElement("style");
    st.id = "campBannerStyle";
    st.textContent = `
    .camp-banner{position:relative;overflow:hidden;display:flex;align-items:center;gap:12px;margin:0 0 14px;padding:12px 16px;border-radius:18px;
      background:linear-gradient(135deg,#1a1408 0%,#2a200c 55%,#1a1408 100%);
      border:1px solid rgba(245,210,122,.55);
      box-shadow:0 10px 30px -12px rgba(201,151,58,.55), inset 0 0 0 1px rgba(255,236,179,.06);}
    .camp-banner::after{content:"";position:absolute;inset:0;pointer-events:none;
      background:linear-gradient(105deg,transparent 35%,rgba(255,236,179,.14) 50%,transparent 65%);
      background-size:250% 100%;animation:campShine 3.6s linear infinite;}
    @keyframes campShine{0%{background-position:150% 0}100%{background-position:-150% 0}}
    .camp-banner-ico{flex-shrink:0;width:38px;height:38px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:18px;
      background:linear-gradient(135deg,#f5d27a,#c9973a);box-shadow:0 4px 14px -3px rgba(201,151,58,.7);}
    .camp-banner-t{margin:0;font-size:13.5px;font-weight:800;letter-spacing:.02em;
      background:linear-gradient(90deg,#fff3c4,#f5d27a,#e0b04f);-webkit-background-clip:text;background-clip:text;color:transparent;}
    .camp-banner-s{margin:2px 0 0;font-size:11.5px;color:#cdbb8a;line-height:1.35;}`;
    document.head.appendChild(st);
  }
  const b = document.createElement("div");
  b.id = "campBanner";
  b.className = "camp-banner";
  b.innerHTML = `<div class="camp-banner-ico">✨</div>
    <div style="position:relative;z-index:1;min-width:0;">
      <p class="camp-banner-t">Beneficio exclusivo por tiempo limitado</p>
      <p class="camp-banner-s">Elige tus favoritos y haz tu pedido en segundos. ¡Hoy te lo mereces!</p>
    </div>`;
  const main = document.querySelector("main .min-w-0");
  if (main) main.prepend(b);
}

function mostrarCampanaNoDisponible() {
  try {
    sessionStorage.removeItem(CAMP_KEY());
  } catch {}
  hidePageLoader();
  document.getElementById("pedidoLoader")?.classList.add("hidden");
  const ov = document.createElement("div");
  ov.style.cssText =
    "position:fixed;inset:0;z-index:99999;background:#050505;color:#fff;display:flex;align-items:center;justify-content:center;padding:28px;text-align:center;";
  ov.innerHTML = `<div style="max-width:340px;"><div style="font-size:46px;">🔗</div>
    <p style="font-weight:800;font-size:18px;margin:10px 0 6px;">Este link no está disponible</p>
    <p style="font-size:13.5px;color:#a1a1aa;line-height:1.5;">La campaña terminó o todavía no está activa. Pídele al negocio un link actualizado.</p></div>`;
  document.body.appendChild(ov);
}

export { aplicarModoCampana, campanaIdActiva, capturarCampana, esCampana, iniciarCampana, leerCampana, mostrarCampanaNoDisponible };
