/* ================================================================
   GEINZ · PERFIL V2 — arma el diseño de la maqueta con los datos
   reales que pinta perfil_negocio_v2.js (no lee Firestore por su
   cuenta: solo mira lo que ese archivo ya puso en la página).
   ================================================================ */
(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const pad2 = (n) => String(n).padStart(2, "0");
  const txt = (el) => (el?.textContent || "").replace(/\s+/g, " ").trim();
  const shown = (el) => !!el && el.style.display !== "none" && !el.hidden;
  const API = () => window.PerfilAPI || null;
  const esPC = window.matchMedia("(min-width: 1024px)");

  // Agrupa muchos cambios en un solo repintado
  const tareas = new Set();
  let rafT = 0;
  const luego = (fn) => {
    tareas.add(fn);
    if (!rafT)
      rafT = requestAnimationFrame(() => {
        rafT = 0;
        const t = [...tareas];
        tareas.clear();
        t.forEach((f) => f());
      });
  };
  const observar = (el, fn, opts = { childList: true, subtree: true, characterData: true, attributes: true }) => {
    if (el) new MutationObserver(() => luego(fn)).observe(el, opts);
  };

  /* ── 1. Nombre, logo y textos de marca ── */
  function marca() {
    const nombre = txt($("bizName"));
    if (!nombre) return;
    const h1 = $("pfName");
    if (h1 && h1.dataset.n !== nombre) {
      h1.dataset.n = nombre;
      const p = nombre.split(" ");
      h1.textContent = "";
      if (p.length > 1) {
        h1.append(p[0], document.createElement("br"));
        const s = document.createElement("span");
        s.textContent = p.slice(1).join(" ");
        h1.append(s);
      } else {
        const s = document.createElement("span");
        s.textContent = nombre;
        h1.append(s);
      }
    }
    $$("[data-pf-nombre]").forEach((el) => (el.textContent = nombre));
    $$("[data-pf-nombre-up]").forEach((el) => (el.textContent = nombre.toUpperCase()));
    const av = $("pfAvatar");
    if (av) av.dataset.ini = nombre.charAt(0).toUpperCase();
  }

  function logo() {
    const src = $("bizLogoHero")?.getAttribute("src");
    if (!src) return;
    $$("img[data-pf-logo]").forEach((img) => {
      if (img.getAttribute("src") !== src) img.src = src;
      img.classList.add("ok");
    });
    $("pfAvatar")?.classList.add("has-img");
  }

  /* ── 2. Botón principal según módulos (carrito / contacto) ── */
  const ICON_CART = "M3 3h2l2.7 12.4a2 2 0 002 1.6h7.7a2 2 0 002-1.5L21 8H6M9 21h.01M18 21h.01";
  const ICON_CHAT = "M21 11.5a8.4 8.4 0 01-12.3 7.5L3 21l2-5.6A8.4 8.4 0 1121 11.5z";
  function flags() {
    return API()?.flags?.() || {};
  }
  function ctas() {
    const F = flags();
    const carrito = !!F.carrito;
    $$("[data-pf-cta-txt]").forEach((el) => (el.textContent = carrito ? (esPC.matches ? "Hacer mi pedido" : "Pedir ahora") : "Escribir al negocio"));
    $$("[data-pf-cta-icon]").forEach((el) => el.setAttribute("d", carrito ? ICON_CART : ICON_CHAT));
    $$(".pf-top-cta").forEach((el) => (el.textContent = carrito ? "Pedir ahora" : "Contactar"));
    document.documentElement.classList.toggle("pf-virtual", F.presencial === false);
  }
  // Enlace real al carrito: el mismo que arma el código original (#catalogoBtnWrap)
  const hrefCarrito = () => $("catalogoBtnWrap")?.querySelector("a")?.getAttribute("href") || "";
  document.addEventListener("click", (e) => {
    const a = API();
    if (e.target.closest("[data-pf-cta]")) {
      if (a) return flags().carrito ? a.irCarrito() : a.contactar();
      const h = hrefCarrito();
      if (h) location.href = h;
    } else if (e.target.closest("#pfContactBtn")) {
      a?.contactar();
    } else if (e.target.closest("[data-pf-fidel]")) {
      a?.irFidelizacion();
    } else if (e.target.closest("#pfVerProductos, .pf-cat-tile")) {
      // ya son <a href> al carrito; solo si aún no hay enlace usamos la API
      if (!hrefCarrito() && a) {
        e.preventDefault();
        a.irCarrito();
      }
    }
  });

  /* ── 3. Tarjeta de fidelización: hero (PC) o su sección (celular) ── */
  function tarjeta() {
    const flip = $("heroFlip");
    const box = $("pfCardBox");
    if (!flip || !box) return;
    const con = flip.classList.contains("has-card");
    document.documentElement.classList.toggle("pf-con-tarjeta", con);
    $("pfClub").hidden = !con;
    const destino = esPC.matches ? $("pfCardSlotHero") : $("pfCardSlotMovil");
    if (destino && box.parentElement !== destino) destino.appendChild(box);
  }
  let ptsEv = null; // último dato que mandó perfil_negocio_v2.js
  function puntos() {
    const a = API();
    const pts = Number(ptsEv?.puntos ?? a?.puntos?.() ?? 0) || 0;
    const sigue = !!(ptsEv?.siguiendo ?? a?.siguiendo?.());
    const ptsBox = $("pfCardPtsBox");
    if (ptsBox) ptsBox.hidden = !sigue;
    if ($("pfCardPts")) $("pfCardPts").textContent = pts.toLocaleString("es-PE");
    if ($("pfClubPts")) $("pfClubPts").textContent = sigue ? pts.toLocaleString("es-PE") : "—";
    if ($("pfClubMsg"))
      $("pfClubMsg").textContent = pts > 0
        ? `Tienes ${pts.toLocaleString("es-PE")} puntos. Muestra tu QR y sigue sumando en cada compra.`
        : sigue
          ? "Compra y muestra tu QR para empezar a sumar puntos."
          : "Sigue al negocio y compra para empezar a sumar puntos.";
  }
  window.addEventListener("pf:puntos", (e) => {
    ptsEv = e.detail || null;
    luego(puntos);
  });

  /* ── 4. Marquesina con las categorías reales ── */
  function marquesina() {
    const mq = $("pfMarquee");
    if (!mq) return;
    const vistos = new Set();
    const items = [];
    const add = (t) => {
      const k = (t || "").trim().toUpperCase();
      if (k && k.length <= 28 && !vistos.has(k)) {
        vistos.add(k);
        items.push(k);
      }
    };
    $$("#cartaFilters .carta-filter-chip").forEach((b) => add(txt(b)));
    if (items.length < 4) $$("#catalogoList .catalogo-row-nombre").forEach((n) => items.length < 7 && add(txt(n)));
    if (!items.length) {
      mq.hidden = true;
      return;
    }
    const linea = (items.join(" ✦ ") + " ✦ ").repeat(items.length < 4 ? 3 : 2);
    if ($("pfMqTxt").textContent !== linea) {
      $("pfMqTxt").textContent = linea;
      $("pfMqTxt2").textContent = linea;
    }
    mq.hidden = false;
  }

  /* ── 5. Catálogo: tile "Ver productos" al final (PC/tablet) ── */
  function catalogo() {
    const list = $("catalogoList");
    if (!list) return;
    const rows = $$(":scope > .catalogo-row", list);
    let tile = list.querySelector(":scope > .pf-cat-tile");
    if (!rows.length) {
      tile?.remove();
      return;
    }
    if (!tile) {
      tile = document.createElement("a");
      tile.className = "pf-cat-tile";
      tile.innerHTML =
        '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8"/></svg>' +
        '<span><span class="pf-cat-tile-t">Ver productos</span><span class="pf-cat-tile-s"></span></span>';
    }
    const h = hrefCarrito();
    if (h) {
      tile.setAttribute("href", h);
      $("pfVerProductos")?.setAttribute("href", h);
    }
    tile.querySelector(".pf-cat-tile-s").textContent = rows.length === 1 ? "1 producto" : `${rows.length} productos`;
    if (list.lastElementChild !== tile) list.appendChild(tile);
  }

  /* ── 6. Lo mejor: pestañas Productos / Ambientes + slider ── */
  let tab = "prod";
  const grids = { prod: "productosGrid", amb: "ambientesGrid" };
  const panels = { prod: "secProductos", amb: "secAmbientes" };
  const cardsDe = (k) => $$(":scope > .gallery-card", $(grids[k]) || document.createElement("div")).filter((c) => c.style.display !== "none");
  // Respaldo: si la portada aún no tiene foto, usa la primera de la galería
  function portada() {
    const cover = $("pfCoverImg");
    if (!cover) return;
    if (cover.complete && cover.naturalWidth) cover.closest(".pf-cover")?.classList.add("loaded");
    if (cover.getAttribute("src")) return;
    const img = $$("#productosGrid img, #ambientesGrid img").find((i) => /^https?:/.test(i.currentSrc || i.src));
    if (!img) return;
    cover.onload = () => cover.closest(".pf-cover")?.classList.add("loaded");
    cover.src = img.currentSrc || img.src;
  }
  function galeria() {
    portada();
    const sec = $("secGaleria");
    if (!sec) return;
    const n = { prod: shown($(panels.prod)) ? cardsDe("prod").length : 0, amb: shown($(panels.amb)) ? cardsDe("amb").length : 0 };
    $("pfTabProdN").textContent = n.prod;
    $("pfTabAmbN").textContent = n.amb;
    const ey = txt($("ambientesEyebrow")) || "AMBIENTES";
    $("pfTabAmbL").textContent = ey.charAt(0) + ey.slice(1).toLowerCase();
    if (!n.prod && !n.amb) {
      sec.style.display = "none";
      return;
    }
    sec.style.display = "";
    if (!n[tab]) tab = n.prod ? "prod" : "amb";
    $$("#pfTabs [data-tab]").forEach((b) => {
      b.hidden = !n[b.dataset.tab];
      b.setAttribute("aria-selected", String(b.dataset.tab === tab));
    });
    Object.entries(panels).forEach(([k, id]) => $(id)?.classList.toggle("pf-off", k !== tab));
    Object.keys(grids).forEach((k) => {
      const list = cardsDe(k);
      list.forEach((c, i) => (c.dataset.n = `${pad2(i + 1)} / ${pad2(list.length)}`));
    });
    barra();
  }
  function setTab(k) {
    tab = k;
    galeria();
    const g = $(grids[k]);
    if (g) g.scrollLeft = 0;
  }
  function barra() {
    const g = $(grids[tab]);
    const fill = $("pfGalFill");
    if (!g || !fill) return;
    const max = g.scrollWidth - g.clientWidth;
    const vis = g.scrollWidth ? g.clientWidth / g.scrollWidth : 1;
    const p = max > 0 ? g.scrollLeft / max : 1;
    fill.style.transform = `scaleX(${Math.min(1, vis + (1 - vis) * p).toFixed(3)})`;
    $("secGaleria").classList.toggle("pf-gal-fits", max <= 4);
    const [prev, next] = $$(".pf-arrow");
    if (prev) prev.disabled = g.scrollLeft <= 4;
    if (next) next.disabled = g.scrollLeft >= max - 4;
  }
  function initGaleria() {
    $("pfTabs")?.addEventListener("click", (e) => {
      const b = e.target.closest("[data-tab]");
      if (b) setTab(b.dataset.tab);
    });
    $$(".pf-arrow").forEach((b) =>
      b.addEventListener("click", () => {
        const g = $(grids[tab]);
        const c = cardsDe(tab)[0];
        if (!g) return;
        const step = c ? c.offsetWidth + 14 : g.clientWidth * 0.8;
        g.scrollBy({ left: Number(b.dataset.dir) * step * Math.max(1, Math.floor(g.clientWidth / step)), behavior: "smooth" });
      }),
    );
    Object.values(grids).forEach((id) => $(id)?.addEventListener("scroll", () => luego(barra), { passive: true }));
    // Los accesos rápidos "Lo mejor" / "Ambientes" abren su pestaña
    $("quickNavRow")?.addEventListener(
      "click",
      (e) => {
        const b = e.target.closest(".nav-chip");
        if (!b) return;
        const t = txt(b).toLowerCase();
        if (t.includes("ambiente") || t.includes("galer")) setTab("amb");
        else if (t.includes("lo mejor")) setTab("prod");
      },
      true,
    );
  }

  /* ── 7. Info rápida (horario de hoy, aforo, dirección, delivery) ── */
  function info() {
    const hoy = $("schedGrid")?.querySelector(".sched-row.today");
    if (hoy) {
      const dia = txt(hoy.querySelector(".day-name > span:first-child") || hoy.querySelector(".day-name"));
      $("pfHoyDia").textContent = `Hoy · ${dia.toLowerCase()}`;
      const horas = hoy.querySelector(".hours");
      const caja = $("pfHoyHoras");
      caja.textContent = "";
      if (horas) {
        const bloques = txt(horas).split("·").map((b) => b.trim()).filter(Boolean);
        caja.classList.toggle("dos", bloques.length > 1);
        bloques.forEach((b, i) => {
          if (i) caja.append(document.createElement("br"));
          const [a, z] = b.split(/\s*[–-]\s*/);
          if (bloques.length > 1 || !z) caja.append(b);
          else caja.append(a, document.createElement("br"), z);
        });
      } else {
        caja.textContent = txt(hoy.querySelector(".closed-day")) || "Cerrado";
      }
    }

    const real = shown($("addrRealContent"));
    const virtual = $("addrVirtualContent")?.style.display === "flex";
    const addr = txt($("addrText"));
    const zonaT = shown($("zonaSection")) ? txt($("zonaText")) : "";
    const aforo = zonaT.match(/Aforo m[aá]x\.?\s*(\d+)/i);
    $("pfAforo").hidden = !(real && aforo);
    if (aforo) $("pfAforoN").textContent = aforo[1];
    $("pfDir").hidden = !(real && addr && addr !== "—");
    $("pfDirT").textContent = addr;
    const ref = txt($("refText"));
    const zona = zonaT.split("/")[0].replace(/Aforo.*/i, "").trim();
    $("pfDirS").textContent = [ref !== "—" ? ref : "", zona].filter(Boolean).join(" · ");
    $("pfDelivery").hidden = !virtual;
    $("pfVirtual").hidden = !virtual;
    $("pfIrComprar").hidden = !(virtual && shown($("addrVirtualBuyBtn")));
    $("pfBento").classList.toggle("sin-aforo", !(real && aforo));

    const d = txt($("descText"));
    $("pfSobre").hidden = !d || d === "—";
    $("pfSobreT").textContent = d;
    $("descText").hidden = !d || d === "—";
  }

  /* ── 8. Barra superior (PC) y barra flotante (celular) ── */
  const ir = (id) => $(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  function navegacion() {
    const F = flags();
    const con = $("heroFlip")?.classList.contains("has-card");
    const cat = shown($("secCatalogo"));
    const carta = shown($("secCarta"));
    const links = [
      con && ["Mi tarjeta", "pfClub"],
      cat && ["Catálogo", "secCatalogo"],
      shown($("secGaleria")) && ["Lo mejor", "secGaleria"],
      carta && ["Carta", "secCarta"],
      ["Horario", "pfInfo"],
    ].filter(Boolean);
    const top = $("pfTopLinks");
    const firma = links.map((l) => l[0]).join("|");
    if (top && top.dataset.f !== firma) {
      top.dataset.f = firma;
      top.textContent = "";
      links.forEach(([t, id]) => {
        const a = document.createElement("a");
        a.href = "#" + id;
        a.textContent = t;
        a.addEventListener("click", (e) => {
          e.preventDefault();
          ir(id);
        });
        top.append(a);
      });
    }

    const bn = $("pfBnav");
    if (!bn) return;
    const svg = (d, extra = "") => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/>${extra}</svg>`;
    const items = [
      { k: "inicio", t: "Inicio", h: svg("M3 10l9-7 9 7v10a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z") },
      (cat || carta) && { k: cat ? "cat" : "carta", t: cat ? "Catálogo" : "Carta", h: svg("M4 6h16M4 12h16M4 18h10") },
      (con || F.carrito) && { k: con ? "tarjeta" : "carrito", t: con ? "Mi tarjeta" : "Carrito", centro: true, h: svg(con ? "M2 7a2 2 0 012-2h16a2 2 0 012 2v10a2 2 0 01-2 2H4a2 2 0 01-2-2zM2 10h20M6 15h4" : ICON_CART) },
      F.presencial && { k: "llegar", t: "Llegar", h: svg("M12 22s7-6.3 7-12a7 7 0 10-14 0c0 5.7 7 12 7 12z", '<circle cx="12" cy="10" r="2.5"/>') },
      { k: "yo", t: "Yo", h: svg("M4 21a8 8 0 0116 0", '<circle cx="12" cy="8" r="4"/>') },
    ].filter(Boolean);
    const f2 = items.map((i) => i.k).join("|");
    if (bn.dataset.f === f2) return;
    bn.dataset.f = f2;
    bn.innerHTML = items
      .map((i) => (i.centro ? `<button type="button" class="pf-bn-centro" data-k="${i.k}" aria-label="${i.t}">${i.h}</button>` : `<button type="button" data-k="${i.k}">${i.h}<span>${i.t}</span></button>`))
      .join("");
  }
  function initBnav() {
    $("pfBnav")?.addEventListener("click", (e) => {
      const b = e.target.closest("[data-k]");
      if (!b) return;
      const a = API();
      switch (b.dataset.k) {
        case "inicio": window.scrollTo({ top: 0, behavior: "smooth" }); break;
        case "cat": ir("secCatalogo"); break;
        case "carta": ir("secCarta"); break;
        case "tarjeta":
          ir("pfClub");
          setTimeout(() => a?.girarTarjeta(true), 450);
          break;
        case "carrito": a?.irCarrito(); break;
        case "llegar": $("routeBtn")?.click(); break;
        case "yo": a?.yo(); break;
      }
    });
  }

  /* ── 9. Skeleton de secciones ── */
  function skeleton() {
    const sk = $("pfSkelSecciones");
    if (!sk) return;
    const quitar = () => sk.classList.add("pf-out");
    window.addEventListener("pf:progreso", (e) => {
      const d = e.detail || {};
      if (d.promos && d.catalogo && d.carta) quitar();
      luego(todo);
    });
    setTimeout(quitar, 7000);
  }

  /* ── Arranque ── */
  function todo() {
    marca();
    logo();
    ctas();
    tarjeta();
    puntos();
    marquesina();
    catalogo();
    galeria();
    info();
    navegacion();
    const gh = $("geinzHeader");
    document.documentElement.classList.toggle("pf-con-geinzheader", !!gh && getComputedStyle(gh).display !== "none");
  }

  /* ── Tema claro / oscuro (los colores de la marca no cambian) ── */
  function aplicarTema(t, guardar) {
    const d = document.documentElement;
    d.classList.add("pf-tema-cambio");
    d.setAttribute("data-tema", t);
    const m = document.querySelector('meta[name="theme-color"]');
    if (m) m.content = t === "claro" ? "#FAF7F5" : "#0A0606";
    const b = $("pfTemaBtn");
    if (b) b.setAttribute("aria-label", t === "claro" ? "Cambiar a modo oscuro" : "Cambiar a modo claro");
    if (guardar) try { localStorage.setItem("pfTema", t); } catch (e) {}
    clearTimeout(aplicarTema.t);
    aplicarTema.t = setTimeout(() => d.classList.remove("pf-tema-cambio"), 400);
  }
  function initTema() {
    const actual = () => document.documentElement.getAttribute("data-tema") || "oscuro";
    aplicarTema(actual(), false);
    $("pfTemaBtn")?.addEventListener("click", () => aplicarTema(actual() === "claro" ? "oscuro" : "claro", true));
    // Si el usuario nunca eligió, sigue al sistema
    window.matchMedia("(prefers-color-scheme: light)").addEventListener?.("change", (e) => {
      let elegido = null;
      try { elegido = localStorage.getItem("pfTema"); } catch (err) {}
      if (!elegido) aplicarTema(e.matches ? "claro" : "oscuro", false);
    });
  }

  function init() {
    initTema();
    skeleton();
    initGaleria();
    initBnav();
    $("pfVerSemana")?.addEventListener("click", () => {
      const s = $("secSchedule");
      s.hidden = !s.hidden;
      $("pfVerSemana").textContent = s.hidden ? "Ver semana →" : "Ocultar semana ↑";
    });
    $("pfDir")?.addEventListener("click", () => $("routeBtn")?.click());
    $("pfIrComprar")?.addEventListener("click", () => $("addrVirtualBuyBtn")?.click());

    observar($("bizName"), () => (marca(), navegacion()));
    observar($("bizLogoHero"), logo, { attributes: true, attributeFilter: ["src"] });
    observar($("heroFlip"), () => (tarjeta(), navegacion()), { attributes: true, attributeFilter: ["class"] });
    observar($("puntosBadge"), puntos);
    observar($("cartaFilters"), marquesina, { childList: true });
    observar($("catalogoList"), () => (catalogo(), marquesina()), { childList: true });
    observar($("catalogoBtnWrap"), catalogo, { childList: true });
    ["productosGrid", "ambientesGrid"].forEach((id) => observar($(id), galeria, { childList: true, subtree: true, attributes: true, attributeFilter: ["style"] }));
    ["secProductos", "secAmbientes", "ambientesEyebrow"].forEach((id) => observar($(id), galeria, { attributes: true, attributeFilter: ["style"], childList: true }));
    ["schedGrid", "addrText", "refText", "zonaText", "descText"].forEach((id) => observar($(id), info, { childList: true, subtree: true, characterData: true }));
    ["addrRealContent", "addrVirtualContent", "zonaSection", "addrVirtualBuyBtn"].forEach((id) => observar($(id), info, { attributes: true, attributeFilter: ["style"] }));
    ["secCatalogo", "secCarta", "secGaleria", "geinzHeader"].forEach((id) => observar($(id), navegacion, { attributes: true, attributeFilter: ["style"] }));

    window.addEventListener("pf:flags", () => luego(todo));
    window.addEventListener("pf:api", () => luego(todo));
    esPC.addEventListener("change", () => luego(todo));
    window.addEventListener("resize", () => luego(barra), { passive: true });
    todo();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
