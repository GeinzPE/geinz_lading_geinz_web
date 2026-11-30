import { tiendaDoc } from "../../../rutas/rutas.js";
import { tmpBtn } from "../dialogos/ajuste-tiempos.js";
import { importarCss } from "../nucleo/css.js";
import { APP } from "../nucleo/estado.js";
import { showToast } from "../nucleo/utilidades.js";
import { estadoHabilitado } from "../pedidos/estados-visibles.js";
import { renderBoard } from "../pedidos/tablero.js";
import { registrarHoja } from "./hojas-movil.js";
import { updateDoc } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

const cssMenuConfiguracion = importarCss(
  import.meta.url,
  "./menu-configuracion.css",
);
const cssMenuConfiguracion2 = importarCss(
  import.meta.url,
  "./menu-configuracion-2.css",
);
/* NUEVO: diseño de hoja que sube desde abajo (va después del -2) */
const cssMenuConfiguracion3 = importarCss(
  import.meta.url,
  "./menu-configuracion-3.css",
);

let extraStyle;
let cfgPanelEl;
let fixStyle;
let fix3Style;
let popBackdrop;
let popsEls;
const syncBackdrop = () =>
  popBackdrop.classList.toggle(
    "show",
    popsEls.some((p) => p.classList.contains("show")),
  );

/* ── NUEVO: secciones del panel ── */
const SECCIONES = [
  ["pedidos", "Pedidos"],
  ["mesas", "Mesas"],
  ["delivery", "Delivery"],
  ["mensajes", "Mensajes"],
];
/* Decide a qué sección va un botón según su texto */
function seccionDe(el) {
  const t = (el.textContent || "").toLowerCase();
  if (/deliver|tarifa|repartidor/.test(t)) return "delivery";
  if (/whatsapp|mensaje/.test(t)) return "mensajes";
  if (/mesa|reserva/.test(t)) return "mesas";
  return "pedidos";
}

export function iniciarMenuConfiguracion() {
  extraStyle = document.createElement("style");
  extraStyle.textContent = cssMenuConfiguracion();
  document.head.appendChild(extraStyle);
  /* ══════════ Menú de configuración ordenado + leyenda + estados ══════════ */
  (function () {
    const headRight = document.querySelector(".head-right");
    if (!headRight) return;

    const box = document.createElement("div");
    box.style.position = "relative";
    box.innerHTML = `<button type="button" class="autorej-btn" id="cfgBtn"><span class="ico">⚙️</span><span class="lbl-text">Configuración</span></button><div id="cfgPanel" role="dialog" aria-label="Configuración"></div>`;
    headRight.insertBefore(box, document.getElementById("bellBtn"));
    const panel = box.querySelector("#cfgPanel");

    headRight
      .querySelectorAll(".autorej-wrap")
      .forEach((w) => panel.appendChild(w));

    /* Modal: estados del pedido */
    const estOv = document.createElement("div");
    estOv.className = "dlv-ov";
    const filas = [
      ["pendiente", "Pendiente", true],
      ["pendiente_pago", "Pendiente de pago", false],
      ["en_proceso", "En proceso", true],
      ["listo", "Listo", true],
      ["en_pausa", "En pausa", false],
      ["entregado", "Entregado", true],
    ];
    estOv.innerHTML = `
    <div class="dlv-box">
      <div class="dlv-head"><span>📋 Estados del pedido</span><button type="button" data-x>✕</button></div>
      <p class="dlv-cfg-sub">Activa o desactiva los estados opcionales. Los obligatorios no se pueden apagar.</p>
      ${filas
        .map(
          ([k, l, fijo]) => `
        <div class="dlv-cfg-row"><span class="l">${l}${fijo ? " (obligatorio)" : ""}</span>
          <label class="switch"><input type="checkbox" data-est="${k}" ${fijo ? "checked disabled" : ""}><span class="switch-track"></span></label>
        </div>`,
        )
        .join("")}
      <button type="button" class="np-confirmar-btn" id="estGuardar" style="margin-top:14px;">Guardar</button>
    </div>`;
    document.body.appendChild(estOv);
    estOv.addEventListener("click", (e) => {
      if (e.target === estOv || e.target.hasAttribute("data-x"))
        estOv.classList.remove("show");
    });

    const estBtn = document.createElement("button");
    estBtn.type = "button";
    estBtn.className = "oc-btn ghost";
    estBtn.textContent = "📋 Estados del pedido";
    estBtn.id = "estBtn";
    estBtn.addEventListener("click", () => {
      estOv.querySelectorAll("[data-est]").forEach((i) => {
        if (!i.disabled) i.checked = estadoHabilitado(i.dataset.est);
      });
      estOv.classList.add("show");
    });
    panel.appendChild(estBtn);

    document.getElementById("estGuardar").addEventListener("click", () => {
      const estados = {};
      estOv
        .querySelectorAll("[data-est]:not([disabled])")
        .forEach((i) => (estados[i.dataset.est] = i.checked));
      APP.bizDataGlobal = {
        ...(APP.bizDataGlobal || {}),
        pedidos_config: { estados },
      };
      estOv.classList.remove("show");
      renderBoard();
      showToast("📋 Estados guardados");
      updateDoc(tiendaDoc(APP.localidad, "tiendas", APP.tiendaId), {
        "pedidos_config.estados": estados,
      }).catch((e) => {
        console.error(e);
        showToast("❌ No se pudo guardar, revisa tu conexión", true);
      });
    });

    /* Mover "Tiempos" al panel y cerrar el panel al abrir modales */
    if (typeof tmpBtn !== "undefined") panel.appendChild(tmpBtn);
    [tmpBtn, estBtn, document.getElementById("deliverysBtn")].forEach((b) =>
      b?.addEventListener("click", () => panel.classList.remove("show")),
    );

    /* ══════════ NUEVO: cabecera + secciones + fondo ══════════ */
    const head = document.createElement("div");
    head.className = "cfg-head";
    head.innerHTML = `<span class="cfg-grab"></span><h3>Configuración</h3><button type="button" class="cfg-x" aria-label="Cerrar">✕</button>`;
    head.querySelector(".cfg-x").addEventListener("click", () =>
      panel.classList.remove("show"),
    );
    panel.prepend(head);

    const secs = {};
    SECCIONES.forEach(([id, titulo]) => {
      const s = document.createElement("section");
      s.className = "cfg-sec";
      s.innerHTML = `<h4 class="cfg-sec-t">${titulo}</h4><div class="cfg-list"></div>`;
      secs[id] = s;
      panel.appendChild(s);
    });

    /* Reparte los botones en su sección. Se llama al abrir, así también
       ordena los que otros archivos agreguen más tarde. */
    function organizarPanel() {
      [...panel.children]
        .filter(
          (c) =>
            !c.classList.contains("cfg-head") &&
            !c.classList.contains("cfg-sec"),
        )
        .forEach((el) => secs[seccionDe(el)].querySelector(".cfg-list").appendChild(el));
      SECCIONES.forEach(([id]) => {
        const items = [...secs[id].querySelector(".cfg-list").children];
        secs[id].hidden = !items.some(
          (c) => getComputedStyle(c).display !== "none",
        );
      });
    }

    /* Fondo oscuro liviano (sin blur) solo para celular */
    const cfgBackdrop = document.createElement("div");
    cfgBackdrop.id = "cfgBackdrop";
    document.body.appendChild(cfgBackdrop);
    new MutationObserver(() =>
      cfgBackdrop.classList.toggle("show", panel.classList.contains("show")),
    ).observe(panel, { attributes: true, attributeFilter: ["class"] });

    /* Arrastrar hacia abajo / botón "atrás" cierran el panel en celular */
    registrarHoja(panel, () => panel.classList.remove("show"), panel);

    const cfgBtnEl = box.querySelector("#cfgBtn");
    const esMovil = () => window.matchMedia("(max-width:820px)").matches;

    function posCfgPanel() {
      /* En celular la hoja va fija abajo (lo decide el CSS) */
      if (esMovil()) {
        ["top", "left", "right", "maxHeight"].forEach(
          (p) => (panel.style[p] = ""),
        );
        return;
      }
      const r = cfgBtnEl.getBoundingClientRect();
      const w = Math.min(440, window.innerWidth - 24);
      const top = r.bottom + 8;
      panel.style.top = top + "px";
      panel.style.right = "auto";
      panel.style.left =
        Math.max(12, Math.min(r.left, window.innerWidth - w - 12)) + "px";
      panel.style.maxHeight =
        Math.max(200, window.innerHeight - top - 12) + "px";
    }

    cfgBtnEl.addEventListener("click", (e) => {
      e.stopPropagation();
      organizarPanel();
      posCfgPanel();
      panel.classList.toggle("show");
    });
    window.addEventListener("resize", posCfgPanel);
    document.addEventListener("click", (e) => {
      if (!panel.contains(e.target)) panel.classList.remove("show");
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") panel.classList.remove("show");
    });

    /* Leyenda de colores bajo las pestañas de estado */
    const tabs = document.getElementById("statusTabs");
    if (tabs) {
      const lg = document.createElement("div");
      lg.className = "est-legend";
      lg.innerHTML = [
        ["#ec4899", "Cliente en local"],
        ["#fbbf24", "Pago enviado"],
        ["#2dd4bf", "Listo"],
        ["#38bdf8", "En pausa"],
      ]
        .map(([c, t]) => `<span><i style="background:${c}"></i>${t}</span>`)
        .join("");
      tabs.after(lg);
    }
  })();

  /* Sacar cuadros y panel al body, fijos y visibles en PC y móvil */
  ["autorejPop", "autoresPop", "deliPop"].forEach((id) => {
    const pop = document.getElementById(id);
    if (pop) document.body.appendChild(pop);
  });
  cfgPanelEl = document.getElementById("cfgPanel");
  if (cfgPanelEl) document.body.appendChild(cfgPanelEl);

  ["autorejBtn", "autoresBtn", "deliBtn"].forEach((id) => {
    document.getElementById(id)?.addEventListener("click", () => {
      document.getElementById("cfgPanel")?.classList.remove("show");
    });
  });

  fixStyle = document.createElement("style");
  fixStyle.textContent = cssMenuConfiguracion2();
  document.head.appendChild(fixStyle);

  /* NUEVO: diseño hoja-desde-abajo, se inyecta al final para ganar la cascada */
  fix3Style = document.createElement("style");
  fix3Style.textContent = cssMenuConfiguracion3();
  document.head.appendChild(fix3Style);

  /* Fondo oscuro que aparece cuando se abre cualquiera de los 3 cuadros */
  popBackdrop = document.createElement("div");
  popBackdrop.id = "popBackdrop";
  document.body.appendChild(popBackdrop);

  popsEls = ["autorejPop", "autoresPop", "deliPop"]
    .map((id) => document.getElementById(id))
    .filter(Boolean);
  popsEls.forEach((p) =>
    new MutationObserver(syncBackdrop).observe(p, {
      attributes: true,
      attributeFilter: ["class"],
    }),
  );
  popBackdrop.addEventListener("click", () =>
    popsEls.forEach((p) => p.classList.remove("show")),
  );
}