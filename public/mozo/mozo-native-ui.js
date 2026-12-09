/* ═══════════════════════════════════════════════════════════════
   Comportamiento nativo móvil para las hojas (bottom sheets)
   1. Arrastre 1:1 con el dedo, con inercia proyectada y resistencia (rubber-band)
   2. Interrumpible: si agarras la hoja mientras se mueve, parte de donde está
   3. Botón/gesto "Atrás" cierra la hoja superior en lugar de salir de la app
   4. Botón de limpiar búsqueda instantáneo
   ═══════════════════════════════════════════════════════════════ */
(function () {
  const overlays = Array.from(document.querySelectorAll(".overlay")).filter(
    (el) => el.id !== "mozoSelectOverlay"
  );
  const openStack = [];
  const reduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Resistencia progresiva: cuanto más se pasa del límite, menos sigue
  const rubber = (o, dim, c = 0.55) => (o * dim * c) / (dim + c * Math.abs(o));
  // Dónde terminaría el gesto si se dejara deslizar (misma fórmula del scroll de iOS)
  const project = (v, d = 0.998) => ((v / 1000) * d) / (1 - d);

  function closeOverlay(overlay) {
    if (!overlay || !overlay.classList.contains("show")) return;
    const closeBtn = overlay.querySelector("[data-close]");
    if (closeBtn) closeBtn.click();
    else overlay.classList.remove("show");
  }

  // 1. Integración con botón "Atrás" del navegador / Android / iOS
  const observer = new MutationObserver((mutations) => {
    for (const m of mutations) {
      const el = m.target;
      if (!el.classList.contains("overlay") || el.id === "mozoSelectOverlay") continue;
      const isOpen = el.classList.contains("show");
      const idx = openStack.indexOf(el.id);
      if (isOpen && idx === -1) {
        openStack.push(el.id);
        history.pushState({ mzSheet: el.id }, "");
      } else if (!isOpen && idx !== -1) {
        openStack.splice(idx, 1);
      }
    }
  });

  overlays.forEach((ov) => {
    observer.observe(ov, { attributes: true, attributeFilter: ["class"] });

    // Tocar fuera de la hoja (en el fondo oscuro) también cierra
    ov.addEventListener("click", (e) => {
      if (e.target === ov) closeOverlay(ov);
    });

    const sheet = ov.querySelector(".mz-sheet");
    if (!sheet) return;

    // 2. Arrastre para cerrar
    let d = null; // { y, h:[{y,t}], dy, on }

    // Posición real de la hoja ahora mismo (aunque esté animándose)
    const vivoY = () => {
      const m = getComputedStyle(sheet).transform;
      if (!m || m === "none") return 0;
      try { return new DOMMatrix(m).m42; } catch { return 0; }
    };

    sheet.addEventListener(
      "touchstart",
      (e) => {
        if (e.touches.length !== 1 || innerWidth >= 700) return;
        const body = sheet.querySelector(".mz-body, .mz-list");
        const inHeader = e.target.closest(".mz-grabber-zone, .mz-sheet-head");
        const atTop = !body || body.scrollTop <= 0;
        if (!inHeader && !atTop) return;
        const y = e.touches[0].clientY;
        // Interrumpir: congelar donde está y seguir desde ahí
        const base = vivoY();
        if (sheet.dataset.cerrando) {
          sheet.style.transition = "none";
          sheet.style.transform = `translate3d(0, ${base}px, 0)`;
          delete sheet.dataset.cerrando;
        }
        d = { y: y - base, h: [{ y, t: e.timeStamp }], dy: base, on: base > 0 };
        if (d.on) sheet.classList.add("dragging");
      },
      { passive: true }
    );

    sheet.addEventListener(
      "touchmove",
      (e) => {
        if (!d) return;
        const y = e.touches[0].clientY;
        const dy = y - d.y;
        if (!d.on) {
          if (dy < 6) return; // histéresis: primero decide la intención
          d.on = true;
          sheet.classList.add("dragging");
        }
        d.dy = dy;
        sheet.style.transform = `translate3d(0, ${dy >= 0 ? dy : -rubber(-dy, sheet.offsetHeight)}px, 0)`;
        d.h.push({ y, t: e.timeStamp });
        if (d.h.length > 6) d.h.shift();
      },
      { passive: true }
    );

    const suelta = () => {
      const g = d;
      d = null;
      if (!g || !g.on) return;
      sheet.classList.remove("dragging");
      const a = g.h[0], b = g.h[g.h.length - 1], dt = b.t - a.t;
      const v = dt > 0 ? ((b.y - a.y) / dt) * 1000 : 0; // px/s
      const altura = sheet.offsetHeight;
      const proy = g.dy + project(v); // adónde iba el gesto

      if (proy > altura * 0.45) {
        // Cierra continuando con la velocidad del dedo (sin costura)
        const resta = altura - Math.max(0, g.dy);
        const dur = reduce() ? 0.01 : Math.min(0.42, Math.max(0.16, resta / Math.max(Math.abs(v), 600)));
        sheet.dataset.cerrando = "1";
        sheet.style.transition = `transform ${dur}s cubic-bezier(.2,.8,.3,1)`;
        sheet.style.transform = "translate3d(0, 100%, 0)";
        const fin = () => {
          if (!sheet.dataset.cerrando) return;
          delete sheet.dataset.cerrando;
          closeOverlay(ov);
          sheet.style.transition = "none";
          sheet.style.transform = "";
          requestAnimationFrame(() => { sheet.style.transition = ""; });
        };
        sheet.addEventListener("transitionend", fin, { once: true });
        setTimeout(fin, dur * 1000 + 80);
      } else {
        // Vuelve a su sitio con el resorte de la hoja
        sheet.style.transition = "";
        sheet.style.transform = "";
      }
    };
    sheet.addEventListener("touchend", suelta, { passive: true });
    sheet.addEventListener("touchcancel", suelta, { passive: true });
  });

  window.addEventListener("popstate", () => {
    if (openStack.length > 0) {
      const topId = openStack.pop();
      closeOverlay(document.getElementById(topId));
    }
  });

  // Cabecera: línea fina solo cuando hay contenido pasando por debajo
  addEventListener(
    "scroll",
    () => document.querySelector(".mz-top")?.classList.toggle("stuck", scrollY > 4),
    { passive: true }
  );

  // 4. Botón rápido para limpiar el buscador de productos
  const searchInput = document.getElementById("picker-search");
  const clearBtn = document.getElementById("picker-search-clear");
  if (searchInput && clearBtn) {
    const syncClear = () => clearBtn.classList.toggle("hidden", !searchInput.value);
    searchInput.addEventListener("input", syncClear);
    clearBtn.addEventListener("click", () => {
      searchInput.value = "";
      syncClear();
      searchInput.dispatchEvent(new Event("input", { bubbles: true }));
      searchInput.focus();
    });
  }
})();
