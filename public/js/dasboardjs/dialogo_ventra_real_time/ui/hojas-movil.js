/* ══════════════════════════════════════════════════════════════
   HOJAS (bottom sheets) en celular
   1) Arrastrar hacia abajo para cerrar.
   2) El botón "atrás" cierra primero la hoja abierta y no cambia de pantalla.
   Funciona solo: detecta las ventanas (overlays) que se agregan al <body>
   y mira cuándo se les pone / quita la clase "show".
   ══════════════════════════════════════════════════════════════ */
const MQ = window.matchMedia("(max-width:820px)");
const registro = new WeakMap(); // overlay -> datos
const pila = []; // hojas abiertas (la última es la de arriba)
let entradas = 0; // entradas de historial que agregamos nosotros
let esperandoPop = false;
let iniciado = false;

/* ── Historial: mantiene 1 entrada por cada hoja abierta ── */
function reconciliar() {
  if (esperandoPop) return;
  const deseadas = pila.length;
  if (entradas < deseadas) {
    while (entradas < deseadas) {
      history.pushState({ hoja: true }, "");
      entradas++;
    }
  } else if (entradas > deseadas) {
    const n = entradas - deseadas;
    entradas = deseadas;
    esperandoPop = true;
    history.go(-n);
  }
}

function onPop(e) {
  /* Retroceso hecho por nosotros para limpiar el historial */
  if (esperandoPop) {
    esperandoPop = false;
    e.stopImmediatePropagation();
    reconciliar();
    return;
  }
  /* El usuario tocó "atrás" con una hoja abierta: cerramos la hoja y
     evitamos que otros manejadores cambien de pantalla */
  if (entradas > 0 && pila.length) {
    e.stopImmediatePropagation();
    entradas--;
    /* Saltamos las que ya se cerraron o se borraron solas (ej. ov.remove()) */
    let reg = pila.pop();
    while (reg && !estaAbierta(reg.overlay)) {
      reg.abierta = false;
      reg = pila.pop();
    }
    if (reg) reg.cerrar();
    reconciliar();
  }
}

/* Abierta = sigue en la página y tiene la clase "show" */
function estaAbierta(el) {
  return el.isConnected && el.classList.contains("show");
}

function empujar(reg) {
  pila.push(reg);
  reconciliar();
}
function quitar(reg) {
  const i = pila.indexOf(reg);
  if (i >= 0) pila.splice(i, 1);
  reconciliar();
}

function sync(reg) {
  const abierta = estaAbierta(reg.overlay);
  if (abierta && !reg.abierta) {
    reg.abierta = true;
    empujar(reg);
  } else if (!abierta && reg.abierta) {
    reg.abierta = false;
    quitar(reg);
  }
}

/* ── Cierre por defecto: usa el botón de cerrar de la propia ventana,
   así cada diálogo ejecuta su lógica normal ── */
function cerrarPorDefecto(overlay) {
  const x = overlay.querySelector(
    "[data-x], .pt-x, .at-x, .cfg-x, [id$='Close'], [id$='close'], button[id$='X']",
  );
  if (x) x.click();
  else overlay.classList.remove("show");
}

/* ── Arrastrar para cerrar ── */
function scrollPadre(el, tope) {
  let n = el;
  while (n && n !== tope.parentElement) {
    if (n.nodeType === 1 && n.scrollHeight > n.clientHeight + 1) {
      const oy = getComputedStyle(n).overflowY;
      if (oy === "auto" || oy === "scroll") return n;
    }
    n = n.parentElement;
  }
  return null;
}

function enlazarArrastre(reg) {
  let sheet = null,
    scroller = null,
    y0 = 0,
    x0 = 0,
    dy = 0,
    t0 = 0,
    activo = false,
    drag = false,
    raf = 0;

  const aplicar = () => {
    raf = 0;
    if (sheet)
      sheet.style.setProperty(
        "transform",
        `translate3d(0,${Math.max(0, dy)}px,0)`,
        "important",
      );
  };
  const limpiar = () => {
    if (!sheet) return;
    sheet.style.removeProperty("transform");
    sheet.style.removeProperty("transition");
    sheet.style.removeProperty("will-change");
  };

  reg.overlay.addEventListener(
    "touchstart",
    (e) => {
      if (!MQ.matches || e.touches.length !== 1 || !reg.abierta) return;
      sheet = reg.sheet || reg.overlay.firstElementChild;
      if (!sheet || !sheet.contains(e.target)) return;
      if (e.target.closest("input,textarea,select,iframe,[data-no-drag]")) return;
      scroller = scrollPadre(e.target, sheet);
      y0 = e.touches[0].clientY;
      x0 = e.touches[0].clientX;
      dy = 0;
      t0 = Date.now();
      drag = false;
      activo = true;
    },
    { passive: true },
  );

  reg.overlay.addEventListener(
    "touchmove",
    (e) => {
      if (!activo) return;
      const t = e.touches[0];
      dy = t.clientY - y0;
      const dx = Math.abs(t.clientX - x0);
      if (!drag) {
        if (scroller && scroller.scrollTop > 0) {
          activo = false;
          return;
        }
        if (dy > 10 && dy > dx * 1.3) {
          drag = true;
          sheet.style.setProperty("transition", "none", "important");
          sheet.style.setProperty("will-change", "transform");
        } else if (Math.abs(dy) > 10 || dx > 10) {
          activo = false; // gesto de scroll normal o lateral
          return;
        } else return;
      }
      if (e.cancelable) e.preventDefault();
      if (!raf) raf = requestAnimationFrame(aplicar);
    },
    { passive: false },
  );

  const fin = () => {
    if (!activo) return;
    activo = false;
    if (!drag) return;
    drag = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    const vel = dy / Math.max(1, Date.now() - t0);
    const alto = sheet.offsetHeight || 400;
    const cerrar = dy > Math.min(140, alto * 0.3) || (vel > 0.6 && dy > 40);
    if (cerrar) {
      /* Quitamos el estilo y cerramos en el mismo momento: la hoja
         continúa con su propia animación de salida desde donde estaba */
      limpiar();
      reg.cerrar();
    } else {
      /* Vuelve suavemente a su lugar */
      sheet.style.setProperty(
        "transition",
        "transform .25s cubic-bezier(.22,1,.36,1)",
        "important",
      );
      sheet.style.removeProperty("transform");
      const s = sheet;
      setTimeout(() => {
        s.style.removeProperty("transition");
        s.style.removeProperty("will-change");
      }, 270);
    }
  };
  reg.overlay.addEventListener("touchend", fin, { passive: true });
  reg.overlay.addEventListener("touchcancel", fin, { passive: true });
}

/* ── Registro ── */
export function registrarHoja(overlay, cerrar, sheet) {
  if (!overlay || registro.has(overlay)) return;
  iniciarHojasMovil();
  const reg = {
    overlay,
    sheet: sheet || null,
    abierta: false,
    cerrar: cerrar || (() => cerrarPorDefecto(overlay)),
  };
  registro.set(overlay, reg);
  new MutationObserver(() => sync(reg)).observe(overlay, {
    attributes: true,
    attributeFilter: ["class"],
  });
  /* Los popovers de arriba solo se cierran con "atrás" (no se arrastran) */
  if (!/Pop$/.test(overlay.id || "")) enlazarArrastre(reg);
  sync(reg);
}

/* Ventanas que "atrás" debe cerrar primero:
   - diálogos: id que termina en Overlay / Ov, o clase "...-ov" / "...overlay"
   - popovers de arriba: id que termina en Pop (autorejPop, autoresPop, deliPop) */
function esOverlay(el) {
  if (el.nodeType !== 1) return false;
  if (/(Overlay|Ov|Pop)$/.test(el.id || "")) return true;
  return [...el.classList].some((c) => /(^|-)ov$|overlay$/i.test(c));
}
const CANDIDATOS =
  "[id$='Overlay'],[id$='Ov'],[id$='Pop'],[class*='overlay'],[class*='ov']";

function registrarEn(nodo) {
  if (nodo.nodeType !== 1) return;
  if (esOverlay(nodo)) registrarHoja(nodo);
  nodo.querySelectorAll(CANDIDATOS).forEach((n) => esOverlay(n) && registrarHoja(n));
}

export function iniciarHojasMovil() {
  if (iniciado) return;
  iniciado = true;
  window.addEventListener("popstate", onPop, true);
  /* Busca en TODA la página (no solo hijos directos del <body>),
     así entran también los diálogos que viven dentro de otras secciones */
  registrarEn(document.body);
  new MutationObserver((muts) => {
    let huboBorrados = false;
    muts.forEach((m) => {
      m.addedNodes.forEach(registrarEn);
      if (m.removedNodes.length) huboBorrados = true;
    });
    /* Diálogos que se borran con .remove() sin quitarles "show":
       se dan por cerrados para que el historial no quede desfasado */
    if (huboBorrados && pila.length)
      pila.slice().forEach((reg) => !reg.overlay.isConnected && sync(reg));
  }).observe(document.body, { childList: true, subtree: true });
}

