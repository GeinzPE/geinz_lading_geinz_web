// Cambios sin guardar en el diálogo de producto.
// Si el usuario cambió algo (básico, avanzado, stock, variantes, fotos…) y intenta cerrar —tocando afuera,
// con la ✕, arrastrando hacia abajo o con el botón «atrás» del celular— el diálogo NO se cierra solo:
// pregunta si quiere guardar, descartar o seguir editando.
import { compartido } from "./00-variables-compartidas.js";
import { closeOverlay, guardiasCierre } from "./05-codigo-numerico-escaner.js";

const ID = "overlay-producto";
const ov = document.getElementById(ID);

/* ---------- «foto» del formulario para saber si cambió algo ---------- */
function firma() {
  if (!ov) return "";
  const campos = [...ov.querySelectorAll("input, select, textarea")]
    .filter((el) => !["file", "button", "submit", "reset"].includes(el.type))
    .map((el, i) => {
      const k = el.id || el.name || `#${i}`;
      return `${k}=${el.type === "checkbox" || el.type === "radio" ? (el.checked ? 1 : 0) : el.value}`;
    })
    .join("&");
  const aTexto = (v) => JSON.stringify(v ?? null, (k, x) => (x instanceof File ? `file:${x.name}:${x.size}` : x));
  const imgs = (compartido.imagenesSeleccionadas || [])
    .map((i) => (i instanceof File ? `f:${i.name}:${i.size}` : i?.path || ""))
    .join("|");
  return [
    campos,
    aTexto(compartido.condicionesSeleccionadas),
    imgs,
    aTexto(compartido.sugerenciasSeleccionadas),
    aTexto(compartido.descuentoDiasSeleccionados),
  ].join("#");
}

let base = "";
let tocado = false;
let abierto = false;

const sucio = () => abierto && firma() !== base;

/* ---------- aviso ---------- */
let aviso = null;
function crearAviso() {
  if (aviso) return aviso;
  const st = document.createElement("style");
  st.textContent = `
  #cs-aviso{position:fixed;inset:0;z-index:300;display:none;align-items:flex-end;justify-content:center;padding:16px;background:rgba(0,0,0,.78)}
  #cs-aviso.show{display:flex}
  @media(min-width:641px){#cs-aviso{align-items:center}}
  #cs-aviso .cs-box{width:100%;max-width:400px;background:#0e0e11;border:1px solid rgba(255,255,255,.1);border-radius:22px;padding:22px 20px 18px;box-shadow:0 30px 80px rgba(0,0,0,.65);color:#f4f4f6;font-family:inherit}
  #cs-aviso h3{margin:0 0 6px;font-size:18px;font-weight:700}
  #cs-aviso p{margin:0 0 16px;font-size:13px;line-height:1.5;color:#a1a1aa}
  #cs-aviso button{width:100%;min-height:46px;margin-top:8px;border:0;border-radius:14px;font:inherit;font-size:14px;font-weight:700;cursor:pointer}
  #cs-aviso .cs-g{background:#7c4dff;color:#fff}
  #cs-aviso .cs-d{background:rgba(251,113,133,.14);color:#fda4af}
  #cs-aviso .cs-s{background:rgba(255,255,255,.07);color:#e4e4e7}`;
  document.head.appendChild(st);
  aviso = document.createElement("div");
  aviso.id = "cs-aviso";
  aviso.innerHTML = `<div class="cs-box" role="alertdialog" aria-modal="true" aria-labelledby="cs-t">
    <h3 id="cs-t">¿Guardar los cambios?</h3>
    <p>Cambiaste algo en este producto y todavía no lo guardaste. Si sales ahora, se pierde.</p>
    <button type="button" class="cs-g" data-cs="guardar">Guardar cambios</button>
    <button type="button" class="cs-d" data-cs="descartar">Salir sin guardar</button>
    <button type="button" class="cs-s" data-cs="seguir">Seguir editando</button>
  </div>`;
  document.body.appendChild(aviso);
  aviso.addEventListener("click", (e) => {
    const b = e.target.closest("[data-cs]");
    if (!b) {
      if (e.target === aviso) ocultarAviso(); // tocar afuera = seguir editando
      return;
    }
    const a = b.dataset.cs;
    ocultarAviso();
    if (a === "guardar") document.getElementById("form-producto")?.requestSubmit();
    else if (a === "descartar") {
      base = firma(); // ya no hay nada pendiente
      closeOverlay(ID);
    }
  });
  return aviso;
}
const avisoVisible = () => !!aviso && aviso.classList.contains("show");
function mostrarAviso() {
  crearAviso().classList.add("show");
}
function ocultarAviso() {
  aviso?.classList.remove("show");
}

/* ---------- guardia: lo usan ✕, tocar afuera y arrastrar hacia abajo ---------- */
guardiasCierre[ID] = () => {
  if (!ov || !ov.classList.contains("show")) return false;
  if (!sucio()) return false;
  mostrarAviso();
  return true;
};

/* ---------- botón «atrás» del celular ---------- */
let empujado = false; // ya agregamos una entrada al historial para este diálogo
let ignorarPop = false;
function empujar() {
  if (empujado) return;
  try {
    history.pushState({ gzProducto: 1 }, "");
    empujado = true;
  } catch {}
}
function soltar() {
  if (!empujado) return;
  empujado = false;
  ignorarPop = true;
  try {
    history.back();
  } catch {
    ignorarPop = false;
  }
}
window.addEventListener("popstate", () => {
  if (ignorarPop) {
    ignorarPop = false;
    return;
  }
  if (!ov || !ov.classList.contains("show")) return;
  empujado = false; // el botón atrás ya gastó nuestra entrada
  if (avisoVisible()) {
    ocultarAviso(); // atrás con el aviso abierto = seguir editando
    empujar();
    return;
  }
  if (sucio()) {
    mostrarAviso();
    empujar(); // el diálogo sigue abierto: se repone la entrada
  } else {
    closeOverlay(ID);
  }
});

/* ---------- avisar también si recarga o cierra la pestaña con cambios ---------- */
window.addEventListener("beforeunload", (e) => {
  if (sucio()) {
    e.preventDefault();
    e.returnValue = "";
  }
});

/* ---------- seguir el estado del diálogo ---------- */
if (ov) {
  const marcarTocado = () => (tocado = true);
  ov.addEventListener("input", marcarTocado, true);
  ov.addEventListener("change", marcarTocado, true);
  ov.addEventListener("click", (e) => {
    if (e.target.closest("button, label, summary, [data-grid], .chip")) marcarTocado();
  }, true);

  let estabaAbierto = false;
  new MutationObserver(() => {
    const ahora = ov.classList.contains("show");
    if (ahora === estabaAbierto) return;
    estabaAbierto = ahora;
    if (ahora) {
      abierto = true;
      tocado = false;
      base = firma();
      // Algunos campos se completan un instante después de abrir: si aún no tocó nada, se vuelve a medir
      setTimeout(() => {
        if (abierto && !tocado) base = firma();
      }, 700);
      empujar();
    } else {
      abierto = false;
      ocultarAviso();
      soltar();
    }
  }).observe(ov, { attributes: true, attributeFilter: ["class"] });
}
