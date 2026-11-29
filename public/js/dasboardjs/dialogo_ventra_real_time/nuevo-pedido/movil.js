import { importarCss } from "../nucleo/css.js";
import { NuevoPedido } from "./nuevo-pedido.js";

const cssMovil = importarCss(import.meta.url, "./movil.css");
const cssMovil2 = importarCss(import.meta.url, "./movil-2.css");
const cssMovil3 = importarCss(import.meta.url, "./movil-3.css");
const cssMovil4 = importarCss(import.meta.url, "./movil-4.css");
const cssMovil5 = importarCss(import.meta.url, "./movil-5.css");

export function iniciarMovil() {
  /* ══════ Nuevo pedido en celular: cuadrícula compacta + barra para cobrar ══════ */
  (function () {
    const wrap = document.getElementById("nuevoPedidoWrap");
    const cart = wrap?.querySelector(".np-cart-panel");
    if (!wrap || !cart) return;

    const css = document.createElement("style");
    css.textContent = cssMovil();
    document.head.appendChild(css);

    const barra = document.createElement("button");
    barra.type = "button";
    barra.id = "npBarraMovil";
    const fondo = document.createElement("div");
    fondo.id = "npCartFondo";
    wrap.append(barra, fondo);

    const cerrar = document.createElement("button");
    cerrar.type = "button";
    cerrar.id = "npCartCerrar";
    cerrar.textContent = "✕";
    cart.appendChild(cerrar);

    const abrir = (v) => wrap.classList.toggle("carrito-abierto", v);
    barra.addEventListener("click", () => abrir(true));
    fondo.addEventListener("click", () => abrir(false));
    cerrar.addEventListener("click", () => abrir(false));

    function pintarBarra() {
      const n = [...NuevoPedido.carrito.values()].reduce(
        (s, i) => s + i.cantidad,
        0,
      );
      const total = document.getElementById("npCartTotal").textContent;
      barra.disabled = !n;
      barra.innerHTML = n
        ? `<span>🧾 Cobrar (${n})</span><span>${total} ›</span>`
        : `<span>Toca un producto para empezar</span>`;
      if (!n) abrir(false); // venta registrada o carrito vacío
    }
    const obs = new MutationObserver(pintarBarra);
    ["npCartItems", "npCartTotal"].forEach((id) =>
      obs.observe(document.getElementById(id), {
        childList: true,
        subtree: true,
        characterData: true,
      }),
    );
    pintarBarra();
  })();

  /* ══════ Nuevo pedido en celular: animaciones suaves y acabado elegante ══════ */
  (function () {
    const wrap = document.getElementById("nuevoPedidoWrap");
    const cart = wrap?.querySelector(".np-cart-panel");
    const barra = document.getElementById("npBarraMovil");
    if (!wrap || !cart || !barra) return;

    const css = document.createElement("style");
    css.textContent = cssMovil2();
    document.head.appendChild(css);

    /* Pequeño "latido" en la barra cada vez que cambia el pedido */
    new MutationObserver(() => {
      if (
        barra.disabled ||
        matchMedia("(prefers-reduced-motion: reduce)").matches
      )
        return;
      barra.animate(
        [
          { transform: "scale(1)" },
          { transform: "scale(1.04)" },
          { transform: "scale(1)" },
        ],
        { duration: 320, easing: "ease-out" },
      );
    }).observe(barra, { childList: true });

    /* Cerrar deslizando hacia abajo */
    let inicio = null,
      dy = 0;
    cart.addEventListener(
      "touchstart",
      (e) => {
        const desdeArriba =
          e.touches[0].clientY - cart.getBoundingClientRect().top < 70;
        inicio =
          desdeArriba &&
          cart.scrollTop <= 0 &&
          matchMedia("(max-width:820px)").matches
            ? e.touches[0].clientY
            : null;
        dy = 0;
      },
      { passive: true },
    );
    cart.addEventListener(
      "touchmove",
      (e) => {
        if (inicio === null) return;
        dy = Math.max(0, e.touches[0].clientY - inicio);
        if (dy > 0) e.preventDefault();
        cart.style.transition = "none";
        cart.style.transform = `translateY(${dy}px)`;
      },
      { passive: false },
    );
    const soltar = () => {
      if (inicio === null) return;
      inicio = null;
      cart.style.transition = "";
      cart.style.transform = "";
      if (dy > 90) wrap.classList.remove("carrito-abierto");
    };
    cart.addEventListener("touchend", soltar);
    cart.addEventListener("touchcancel", soltar);
  })();
  /* ══════ Nuevo pedido: panel completo, detalle suave, ícono y más espacio ══════ */
  (function () {
    const css = document.createElement("style");
    css.textContent = cssMovil3();
    document.head.appendChild(css);

    const refrescar = document.getElementById("npRefreshBtn");
    if (refrescar) {
      refrescar.setAttribute("aria-label", "Actualizar productos");
      refrescar.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 0 1-15.5 6.2L3 16"/><path d="M3 21v-5h5"/><path d="M3 12A9 9 0 0 1 18.5 5.8L21 8"/><path d="M21 3v5h-5"/></svg>`;
    }
  })();

  /* ══════ Buscador de productos: resalta las coincidencias (como Ctrl+F) ══════ */
  (function () {
    const input = document.getElementById("npSearchInput");
    const grid = document.getElementById("npGrid");
    if (!input || !grid || !window.Highlight || !CSS.highlights) return;

    const css = document.createElement("style");
    css.textContent = cssMovil4();
    document.head.appendChild(css);

    const limpio = (s) =>
      s
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();

    function resaltar() {
      const palabras = limpio(input.value).split(/\s+/).filter(Boolean);
      const marcas = new Highlight();
      if (palabras.length) {
        grid.querySelectorAll(".np-name").forEach((el) => {
          const nodos = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          let nodo;
          while ((nodo = nodos.nextNode())) {
            // texto sin tildes + posición de cada letra en el texto original
            let texto = "";
            const pos = [];
            for (let i = 0; i < nodo.data.length; i++)
              for (const c of limpio(nodo.data[i])) {
                texto += c;
                pos.push(i);
              }
            palabras.forEach((w) => {
              for (
                let i = texto.indexOf(w);
                i >= 0;
                i = texto.indexOf(w, i + w.length)
              ) {
                const r = new Range();
                r.setStart(nodo, pos[i]);
                r.setEnd(nodo, pos[i + w.length - 1] + 1);
                marcas.add(r);
              }
            });
          }
        });
      }
      CSS.highlights.set("np-busqueda", marcas);
    }

    const programar = () => requestAnimationFrame(resaltar);
    input.addEventListener("input", programar);
    // también cuando la cuadrícula se repinta, se filtra o se limpia la búsqueda
    new MutationObserver(programar).observe(grid, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["style"],
    });
  })();

  /* ══════ Celular: Nuevo pedido entra completo en la pantalla ══════ */
  (function () {
    const abierto = ":has(#nuevoPedidoWrap:not(.vista-oculta))";
    const css = document.createElement("style");
    css.textContent = cssMovil5();
    document.head.appendChild(css);

    /* El marco que contiene esta página no debe ser más alto que lo visible */
    const marco = window.frameElement;
    if (!marco) return;
    const padre = window.parent;
    function ajustar() {
      if (padre.innerWidth > 820) return marco.style.removeProperty("height");
      const vista = padre.visualViewport;
      const visible = vista ? vista.height * vista.scale : padre.innerHeight;
      const arriba = Math.max(
        0,
        marco.getBoundingClientRect().top + padre.scrollY,
      );
      const alto = Math.floor(visible - arriba);
      if (alto > 300)
        marco.style.setProperty("height", `${alto}px`, "important");
    }
    const eventos = [padre, padre.visualViewport].filter(Boolean);
    eventos.forEach((o) => o.addEventListener("resize", ajustar));
    window.addEventListener("pagehide", () => {
      eventos.forEach((o) => o.removeEventListener("resize", ajustar));
      marco.style.removeProperty("height");
    });
    ajustar();
    setTimeout(ajustar, 600);
  })();
}
