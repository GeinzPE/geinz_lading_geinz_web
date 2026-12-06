/* ================================================================
   GEINZ · PERFIL — MOVIMIENTO AL HACER SCROLL
   - Productos y Ambientes: la sección se queda fija y las fotos
     pasan de lado mientras bajas (como en las páginas de Apple).
   - Carta: tarjetas que entran escalonadas, foco al centro,
     flechas y arrastre con el mouse en PC.
   - Títulos de sección con entrada suave.
   Solo usa transform/opacity (GPU). En celulares de gama baja
   baja a modo liviano y, si la persona pidió "reducir movimiento",
   no hace nada y queda la rejilla normal.
   No toca colores ni datos: todo eso sigue viniendo del negocio.
   ================================================================ */
(() => {
  "use strict";

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const root = document.documentElement;
  const cores = navigator.hardwareConcurrency || 8;
  const mem = navigator.deviceMemory || 8;
  const LITE = cores <= 4 || mem <= 2;
  root.classList.add("m-on");
  if (LITE) root.classList.add("m-lite");

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const pad2 = (n) => String(n).padStart(2, "0");
  const visible = (el) =>
    el.offsetParent !== null && el.style.display !== "none";

  /* ──────────────────────────────────────────────────────────────
     1. GALERÍA FIJA CON DESPLAZAMIENTO HORIZONTAL
     ────────────────────────────────────────────────────────────── */
  function pinGallery(secId, gridId) {
    const sec = document.getElementById(secId);
    const grid = document.getElementById(gridId);
    if (!sec || !grid) return;

    let sticky, ghost, bar, countNow, countTot;
    let built = false;
    let pinned = false;
    let near = false;
    let dist = 0;
    let viewW = 0;
    let items = [];
    let lastP = -1;
    let lastIdx = -1;
    let raf = 0;
    let key = "";

    function build() {
      if (built) return;
      built = true;
      sticky = document.createElement("div");
      sticky.className = "hs-sticky";
      while (sec.firstChild) sticky.appendChild(sec.firstChild);
      sec.appendChild(sticky);

      ghost = document.createElement("div");
      ghost.className = "hs-ghost";
      ghost.setAttribute("aria-hidden", "true");
      sticky.insertBefore(ghost, sticky.firstChild);

      const meta = document.createElement("div");
      meta.className = "hs-meta";
      meta.setAttribute("aria-hidden", "true");
      meta.innerHTML =
        '<span class="hs-count"><b>01</b><span class="hs-sep">/</span><span class="hs-tot">01</span></span>' +
        '<span class="hs-bar"><i></i></span>' +
        '<span class="hs-hint">Sigue bajando <span class="hs-hint-arrow">↓</span></span>';
      sticky.appendChild(meta);
      bar = meta.querySelector(".hs-bar i");
      countNow = meta.querySelector("b");
      countTot = meta.querySelector(".hs-tot");
    }

    function cardsNow() {
      return [...grid.children].filter(
        (c) => c.classList.contains("gallery-card") && c.style.display !== "none",
      );
    }

    function unpin() {
      if (!pinned) return;
      pinned = false;
      sec.classList.remove("hs-on");
      sec.style.removeProperty("--hs-dist");
      grid.style.removeProperty("transform");
      items.forEach((it) => {
        it.el.style.removeProperty("transform");
        if (it.img) it.img.style.removeProperty("transform");
      });
      items = [];
    }

    function measure() {
      const cards = cardsNow();
      const secShown = sec.offsetParent !== null || sec.style.display !== "none";
      const k = `${cards.length}|${window.innerWidth}|${secShown && visible(sec) ? 1 : 0}`;
      if (k === key) return;
      key = k;

      cards.forEach((c, i) => {
        c.style.setProperty("--i", i);
        c.dataset.n = pad2(i + 1);
      });

      if (cards.length < 2 || !visible(sec)) {
        unpin();
        sec.classList.add("hs-grid");
        return;
      }

      build();
      sec.classList.remove("hs-grid");
      sec.classList.add("hs-on");
      pinned = true;

      viewW = sticky.clientWidth;
      const trackW = grid.offsetWidth;
      dist = Math.max(0, Math.round(trackW - viewW));

      if (dist < 60) {
        // Caben todas: no hace falta fijar, queda una fila/rejilla con entrada
        unpin();
        sec.classList.add("hs-grid");
        return;
      }

      sec.style.setProperty("--hs-dist", dist + "px");
      items = cards.map((el) => ({
        el,
        img: el.querySelector("img"),
        c: el.offsetLeft + el.offsetWidth / 2,
      }));
      countTot.textContent = pad2(cards.length);
      const h2 = sec.querySelector("h2");
      ghost.textContent = (h2?.textContent || "").trim();
      lastP = -1;
      lastIdx = -1;
      update();
    }

    function update() {
      raf = 0;
      if (!pinned) return;
      const r = sec.getBoundingClientRect();
      const p = clamp(-r.top / dist, 0, 1);
      if (p === lastP) return;
      lastP = p;

      const x = -p * dist;
      grid.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`;
      bar.style.transform = `scaleX(${Math.max(p, 0.02).toFixed(4)})`;
      if (!LITE) {
        ghost.style.transform = `translate3d(${((0.08 - p * 0.45) * viewW).toFixed(1)}px,0,0)`;
      }

      // Tarjeta más cercana al centro + efecto de profundidad
      const mid = viewW / 2;
      let best = 0;
      let bestD = Infinity;
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const off = it.c + x - mid;
        const ad = Math.abs(off);
        if (ad < bestD) {
          bestD = ad;
          best = i;
        }
        if (LITE) continue;
        const d = clamp(off / viewW, -1, 1);
        const a = Math.abs(d);
        const s = 1 - a * 0.12;
        const y = a * a * 46;
        const rot = d * 4;
        it.el.style.setProperty(
          "transform",
          `translate3d(0,${y.toFixed(1)}px,0) rotate(${rot.toFixed(2)}deg) scale(${s.toFixed(3)})`,
          "important",
        );
        if (it.img) {
          it.img.style.setProperty(
            "transform",
            `translate3d(${(d * -9).toFixed(2)}%,0,0) scale(1.18)`,
            "important",
          );
        }
      }
      if (best !== lastIdx) {
        if (items[lastIdx]) items[lastIdx].el.classList.remove("is-current");
        items[best].el.classList.add("is-current");
        lastIdx = best;
        countNow.textContent = pad2(best + 1);
      }
      sec.classList.toggle("hs-end", p > 0.97);
    }

    const schedule = () => {
      if (near && pinned && !raf) raf = requestAnimationFrame(update);
    };

    let mTimer = 0;
    const scheduleMeasure = () => {
      clearTimeout(mTimer);
      mTimer = setTimeout(measure, 60);
    };

    // Solo trabaja cuando la sección está cerca de la pantalla
    new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          near = e.isIntersecting;
          if (near) {
            grid.querySelectorAll('img[loading="lazy"]').forEach((img) => {
              img.loading = "eager";
            });
            measure();
            schedule();
          }
        });
      },
      { rootMargin: "600px 0px" },
    ).observe(sec);

    // Entrada escalonada de las fotos cuando la sección ya se ve
    const readyIO = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          sec.classList.add("hs-ready");
          readyIO.disconnect();
        }
      },
      { rootMargin: "0px 0px -20% 0px" },
    );
    readyIO.observe(sec);

    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", () => {
      key = "";
      scheduleMeasure();
    });
    new MutationObserver(scheduleMeasure).observe(grid, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["style"],
    });
    if ("ResizeObserver" in window) new ResizeObserver(scheduleMeasure).observe(grid);
    scheduleMeasure();
  }

  /* ──────────────────────────────────────────────────────────────
     2. FILAS HORIZONTALES (Carta): entrada, flechas y arrastre
     ────────────────────────────────────────────────────────────── */
  function enhanceRow(wrapId, rowId) {
    const wrap = document.getElementById(wrapId);
    const row = document.getElementById(rowId);
    if (!wrap || !row) return;
    wrap.classList.add("m-row-wrap");

    // Entrada escalonada cada vez que cambian las tarjetas (filtros)
    let entering = false;
    new MutationObserver(() => {
      if (entering) return;
      entering = true;
      requestAnimationFrame(() => {
        entering = false;
        const cards = [...row.children].filter((c) => c.classList.contains("gallery-card"));
        cards.forEach((c, i) => {
          c.style.setProperty("--i", Math.min(i, 8));
          c.classList.remove("m-enter");
          void c.offsetWidth;
          c.classList.add("m-enter");
        });
        row.scrollLeft = 0;
        updateArrows();
      });
    }).observe(row, { childList: true });

    // Flechas (solo PC con mouse)
    const mk = (dir) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = `m-arrow m-arrow-${dir}`;
      b.setAttribute("aria-label", dir === "prev" ? "Anterior" : "Siguiente");
      b.innerHTML =
        dir === "prev"
          ? '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>'
          : '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>';
      b.addEventListener("click", () => {
        const card = row.querySelector(".gallery-card");
        const step = card ? card.offsetWidth + 24 : 300;
        const n = Math.max(1, Math.floor(row.clientWidth / step) - 1);
        row.scrollBy({ left: (dir === "prev" ? -1 : 1) * step * n, behavior: "smooth" });
      });
      wrap.appendChild(b);
      return b;
    };
    const prev = mk("prev");
    const next = mk("next");

    let aRaf = 0;
    function updateArrows() {
      aRaf = 0;
      const max = row.scrollWidth - row.clientWidth - 4;
      prev.classList.toggle("off", row.scrollLeft <= 4);
      next.classList.toggle("off", row.scrollLeft >= max);
      wrap.classList.toggle("m-row-scrollable", max > 4);
    }
    row.addEventListener(
      "scroll",
      () => {
        if (!aRaf) aRaf = requestAnimationFrame(updateArrows);
      },
      { passive: true },
    );
    window.addEventListener("resize", updateArrows);

    // Arrastre con mouse 1:1 + impulso al soltar (en táctil ya es nativo)
    let down = false;
    let moved = false;
    let startX = 0;
    let startL = 0;
    let hist = [];
    row.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      down = true;
      moved = false;
      startX = e.clientX;
      startL = row.scrollLeft;
      hist = [{ x: e.clientX, t: e.timeStamp }];
    });
    row.addEventListener("pointermove", (e) => {
      if (!down) return;
      const dx = e.clientX - startX;
      if (!moved && Math.abs(dx) < 8) return;
      if (!moved) {
        moved = true;
        row.setPointerCapture(e.pointerId);
        row.classList.add("m-dragging");
      }
      row.scrollLeft = startL - dx;
      hist.push({ x: e.clientX, t: e.timeStamp });
      if (hist.length > 5) hist.shift();
    });
    const end = (e) => {
      if (!down) return;
      down = false;
      if (!moved) return;
      row.classList.remove("m-dragging");
      const a = hist[0];
      const b = hist[hist.length - 1];
      const dt = Math.max(1, b.t - a.t);
      const v = ((b.x - a.x) / dt) * 1000; // px/s
      // Proyección de impulso (misma fórmula del scroll de iOS)
      const proj = ((v / 1000) * 0.998) / (1 - 0.998);
      row.scrollTo({ left: row.scrollLeft - proj * 0.6, behavior: "smooth" });
      // Evita que el arrastre abra la foto
      const stop = (ev) => {
        ev.stopPropagation();
        ev.preventDefault();
      };
      row.addEventListener("click", stop, { capture: true, once: true });
      setTimeout(() => row.removeEventListener("click", stop, { capture: true }), 50);
    };
    row.addEventListener("pointerup", end);
    row.addEventListener("pointercancel", end);
    row.addEventListener("dragstart", (e) => e.preventDefault());

    updateArrows();
  }

  /* ──────────────────────────────────────────────────────────────
     3. TÍTULOS DE SECCIÓN (solo los que existen al cargar)
     ────────────────────────────────────────────────────────────── */
  function revealHeaders() {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          e.target.classList.add("m-in");
          io.unobserve(e.target);
        });
      },
      { rootMargin: "0px 0px -12% 0px" },
    );
    document
      .querySelectorAll(
        "main section > .mb-8 h2, main section > .mb-10 h2, main section > .mb-8 > p.accent, main section > .mb-10 > p.accent, main section > .mb-8 > div > p.accent",
      )
      .forEach((el) => {
        el.classList.add(el.tagName === "H2" ? "m-h" : "m-eb");
        io.observe(el);
      });
  }

  function init() {
    revealHeaders();
    pinGallery("secProductos", "productosGrid");
    pinGallery("secAmbientes", "ambientesGrid");
    enhanceRow("cartaCarouselWrap", "cartaGrid");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
