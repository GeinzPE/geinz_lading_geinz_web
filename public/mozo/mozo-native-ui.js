/* ═══════════════════════════════════════════════════════════════
   Comportamiento Nativo Móvil para Bottom Sheets
   1. Swipe-to-dismiss fluido con el dedo (desde grabber, header o scrollTop === 0)
   2. Botón/gesto físico "Atrás" cierra el modal superior en lugar de salir de la app
   3. Botón de limpiar búsqueda instantáneo
   ═══════════════════════════════════════════════════════════════ */
(function () {
  const overlays = Array.from(document.querySelectorAll(".overlay")).filter(
    (el) => el.id !== "mozoSelectOverlay"
  );
  const openStack = [];

  function closeOverlay(overlay) {
    if (!overlay || !overlay.classList.contains("show")) return;
    const closeBtn = overlay.querySelector("[data-close]");
    if (closeBtn) {
      closeBtn.click();
    } else {
      overlay.classList.remove("show");
    }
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

    // Tocar fuera del sheet (en el fondo oscuro) también cierra
    ov.addEventListener("click", (e) => {
      if (e.target === ov) closeOverlay(ov);
    });

    // 2. Gesto de deslizar hacia abajo (Swipe-to-dismiss)
    const sheet = ov.querySelector(".mz-sheet");
    if (!sheet) return;

    let startY = 0;
    let currentY = 0;
    let dragging = false;
    let startTime = 0;

    sheet.addEventListener(
      "touchstart",
      (e) => {
        if (e.touches.length !== 1) return;
        const body = sheet.querySelector(".mz-body, .mz-list");
        const inHeader = e.target.closest(".mz-grabber-zone, .mz-sheet-head");
        const atTop = !body || body.scrollTop <= 0;

        if (!inHeader && !atTop) return;

        startY = e.touches[0].clientY;
        currentY = 0;
        startTime = Date.now();
        dragging = true;
      },
      { passive: true }
    );

    sheet.addEventListener(
      "touchmove",
      (e) => {
        if (!dragging) return;
        const dy = e.touches[0].clientY - startY;
        if (dy <= 0) {
          if (currentY > 0) {
            currentY = 0;
            sheet.style.transform = "";
          }
          return;
        }
        currentY = dy;
        sheet.classList.add("dragging");
        sheet.style.transform = `translate3d(0, ${dy}px, 0)`;
      },
      { passive: true }
    );

    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      sheet.classList.remove("dragging");

      const velocity = currentY / Math.max(1, Date.now() - startTime);
      const shouldClose = currentY > 110 || (currentY > 45 && velocity > 0.55);

      if (shouldClose) {
        sheet.style.transform = "translate3d(0, 100%, 0)";
        setTimeout(() => {
          closeOverlay(ov);
          sheet.style.transform = "";
        }, 160);
      } else {
        sheet.style.transform = "";
      }
      currentY = 0;
    };

    sheet.addEventListener("touchend", endDrag, { passive: true });
    sheet.addEventListener("touchcancel", endDrag, { passive: true });
  });

  window.addEventListener("popstate", () => {
    if (openStack.length > 0) {
      const topId = openStack.pop();
      const topOv = document.getElementById(topId);
      closeOverlay(topOv);
    }
  });

  // 3. Botón rápido para limpiar el buscador de productos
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