// 18-todas-marcadas.js  (líneas 4888-5410 del original)
import { estadoGlobal } from "./00-variables-compartidas.js";
import { carrito, productosGlobal, productosPorId } from "./01-config-de-enlaces.js";
import { descuentoVigente } from "./02-ubicacion-gps-del-cliente-opcional-para.js";
import { getStockInfo } from "./08-datos-una-sola-carga.js";
import { openProductLightbox, productoSinStock } from "./15-lightbox-de-imagenes-del-producto.js";
import { calcPrecioFinal, calcPrecioOriginal, cartKeyFor, clonarSeleccion, entradasDe, valoresDe } from "./16-logica-del-carrito-map-o-1.js";
import { cantidadElegida, el, exclusivaElegida, opsReales, textoReglaGrupo, totalUnidadesGrupo } from "./17-vuelo-al-carrito-estilo-clash-royale.js";
import { actualizarEstadoBotonConfirmar, actualizarResumenOpciones, pintarSugeridos } from "./19-pintar-sugeridos.js";
import { showToast } from "./23-chips-de-con-cuanto-paga.js";
import { estadoDisponibilidadProducto } from "./24-disponibilidad-por-categoria-producto.js";

function todasMarcadas(cond, sel) {
  const reales = opsReales(cond);
  if (!reales.length) return false;
  const marcadas = entradasDe(sel?.[cond.nombre]).map(([n]) => n);
  return reales.every((o) => marcadas.includes(o.nombre));
}

// `sel` = seleccionOpciones o sugSel
function alternarTodas(cond, sel) {
  const k = cond.nombre;
  if (todasMarcadas(cond, sel)) {
    delete sel[k];
    return true;
  }
  const reales = opsReales(cond);
  if (cond.max && reales.length > cond.max) {
    showToast(`Son más de ${cond.max}, elige a mano en "${cond.nombre}"`);
    return false;
  }
  sel[k] = cond.conCantidad
    ? Object.fromEntries(reales.map((o) => [o.nombre, 1]))
    : reales.map((o) => o.nombre);
  return true;
}

function alternarOpcion(cond, nombre) {
  const k = cond.nombre;
  if (!cond.multiple) {
    if (estadoGlobal.seleccionOpciones[k] === nombre && !cond.obligatoria)
      delete estadoGlobal.seleccionOpciones[k];
    else estadoGlobal.seleccionOpciones[k] = nombre;
    return true;
  }
  const op = cond.opciones.find((o) => o.nombre === nombre);
  if (op?.todas) return alternarTodas(cond, estadoGlobal.seleccionOpciones);
  const excl = exclusivaElegida(cond, estadoGlobal.seleccionOpciones);
  if (op?.exclusiva) {
    if (excl?.nombre === nombre) delete estadoGlobal.seleccionOpciones[k];
    else estadoGlobal.seleccionOpciones[k] = [nombre]; // limpia las demás
    return true;
  }
  if (excl) return false; // hay una excluyente elegida: las demás bloqueadas

  const actuales = [...valoresDe(estadoGlobal.seleccionOpciones[k])];
  const i = actuales.indexOf(nombre);
  if (i >= 0) actuales.splice(i, 1);
  else {
    if (cond.max && actuales.length >= cond.max) {
      showToast(`Máximo ${cond.max} en "${cond.nombre}"`);
      return false;
    }
    actuales.push(nombre);
  }
  if (actuales.length) estadoGlobal.seleccionOpciones[k] = actuales;
  else delete estadoGlobal.seleccionOpciones[k];
  return true;
}

function setCantidadOpcion(cond, nombre, cant) {
  const k = cond.nombre;
  const opx = cond.opciones.find((o) => o.nombre === nombre);
  if (opx?.exclusiva && cant > 0) {
    estadoGlobal.seleccionOpciones[k] = { [nombre]: 1 };
    return;
  }
  let obj = estadoGlobal.seleccionOpciones[k];
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) obj = {};
  if (cant <= 0) delete obj[nombre];
  else obj[nombre] = cant;
  if (Object.keys(obj).length) estadoGlobal.seleccionOpciones[k] = obj;
  else delete estadoGlobal.seleccionOpciones[k];
}

// Miniatura cuadrada de la opción (null si la opción no tiene foto)
// Miniatura cuadrada de la opción; al tocarla se agranda en el visor
function thumbOpcion(op, cond) {
  if (!op.imagen) return null;
  const img = document.createElement("img");
  img.className = "opt-thumb";
  img.src = op.imagen;
  img.alt = op.nombre;
  img.width = 56;
  img.height = 56;
  img.loading = "lazy";
  img.decoding = "async";
  img.onerror = () => img.remove();
  img.addEventListener("click", (e) => {
    e.stopPropagation(); // no cambia la selección, solo agranda
    const fotos = cond.opciones.filter((o) => o.imagen);
    openProductLightbox(
      fotos.map((o) => o.imagen),
      Math.max(
        0,
        fotos.findIndex((o) => o.nombre === op.nombre),
      ),
    );
  });
  return img;
}

function pintarGrupo(p, cond, sec) {
  const total = totalUnidadesGrupo(cond);
  const tope = !!cond.max && total >= cond.max;
  const excl = cond.multiple ? exclusivaElegida(cond, estadoGlobal.seleccionOpciones) : null;
  const eligio = entradasDe(estadoGlobal.seleccionOpciones[cond.nombre]).length > 0;
  sec.classList.toggle("ok", eligio);
  sec.classList.toggle("req", cond.obligatoria && !eligio);
  sec.querySelector(".opt-badge").textContent = eligio
    ? cond.multiple
      ? `✓ ${total} elegido${total === 1 ? "" : "s"}`
      : "✓ Listo"
    : cond.obligatoria
      ? "Obligatorio"
      : "Opcional";

  const refrescar = () => {
    pintarGrupo(p, cond, sec);
    actualizarResumenOpciones(p);
    actualizarEstadoBotonConfirmar(p);
  };
  const list = sec.querySelector(".opt-list");
  list.innerHTML = "";

  cond.opciones.forEach((op) => {
    const c = op.todas
      ? todasMarcadas(cond, estadoGlobal.seleccionOpciones)
        ? 1
        : 0
      : cantidadElegida(cond, op.nombre);
    const cap = typeof op.stock === "number" ? op.stock : Infinity;
    const bloq = !!excl && !op.exclusiva && !op.todas;
    const row = el("div", "opt-row" + (c > 0 ? " sel" : ""));
    if (bloq) row.classList.add("blk");
    const thumb = thumbOpcion(op, cond);
    const info = el("div", "opt-info");
    info.appendChild(el("p", "opt-name", op.nombre));
    if (op.descripcion) info.appendChild(el("p", "opt-desc", op.descripcion));
    const precio = op.agotado
      ? el("span", "opt-agotado", "Agotado")
      : op.costoAdicional
        ? el(
            "span",
            "opt-price",
            `+S/ ${Number(op.costoAdicional).toFixed(2)}${cond.conCantidad ? " c/u" : ""}`,
          )
        : null;

    if (cond.conCantidad && !op.todas) {
      row.classList.add("qty");
      if (op.agotado) row.classList.add("off");
      if (thumb) row.appendChild(thumb);
      row.appendChild(info);
      if (precio) row.appendChild(precio);
      const step = el("div", "opt-step");
      if (c === 0) {
        const b = el("button", "add", "Agregar");
        b.type = "button";
        b.disabled = tope || cap < 1 || bloq;
        b.onclick = () => {
          setCantidadOpcion(cond, op.nombre, 1);
          refrescar();
        };
        step.appendChild(b);
      } else {
        const menos = el("button", "", "−");
        menos.type = "button";
        menos.onclick = () => {
          setCantidadOpcion(cond, op.nombre, c - 1);
          refrescar();
        };
        const mas = el("button", "", "+");
        mas.type = "button";
        mas.disabled = tope || c >= cap || bloq || !!op.exclusiva;
        mas.onclick = () => {
          setCantidadOpcion(cond, op.nombre, c + 1);
          refrescar();
        };
        step.append(menos, el("b", "", String(c)), mas);
      }
      if (!op.agotado) row.appendChild(step);
    } else {
      const lleno =
        (cond.multiple && tope && c === 0 && !op.exclusiva && !op.todas) ||
        op.agotado;
      if (lleno) row.classList.add("off");
      row.appendChild(
        el(
          "span",
          "opt-mark " + (cond.multiple ? "check" : "radio"),
          c > 0 ? "✓" : "",
        ),
      );
      if (thumb) row.appendChild(thumb);
      row.appendChild(info);
      if (precio) row.appendChild(precio);
      row.onclick = () => {
        if (op.agotado || bloq) return;
        if (!alternarOpcion(cond, op.nombre)) return;
        refrescar();
      };
    }
    list.appendChild(row);
  });
}

estadoGlobal.sugeridosModal = {};

 // key -> { id, sel, cant }
estadoGlobal.sugAbierto = null;

 // id del sugerido cuyas opciones se están eligiendo
estadoGlobal.sugSel = {};

 // selección en curso del sugerido abierto

function textoSeleccionCompleto(sel) {
  return Object.entries(sel || {})
    .map(([k, v]) => {
      const e = entradasDe(v).map(([n, c]) => (c > 1 ? `${n} x${c}` : n));
      return e.length ? `${k}: ${e.join(", ")}` : null;
    })
    .filter(Boolean)
    .join(" · ");
}

function sugeridosDisponibles(p) {
  if (!estadoGlobal.horarioEstado.abierto) return [];
  const cats = new Set(p.sugerencias || []);
  if (!cats.size) return [];
  return productosGlobal.filter(
    (s) =>
      s.id !== p.id &&
      cats.has(s.categoria) &&
      !productoSinStock(s) &&
      estadoDisponibilidadProducto(s).disponible,
  );
}

const sugLineasDe = (id) =>
  Object.entries(estadoGlobal.sugeridosModal).filter(([, l]) => l.id === id);

const sugCantTotal = (id) =>
  sugLineasDe(id).reduce((t, [, l]) => t + l.cant, 0);

function precioSugLinea(l) {
  const s = productosPorId.get(l.id);
  return s ? calcPrecioFinal(s, l.sel) : 0;
}

function totalSugeridos() {
  return Object.values(estadoGlobal.sugeridosModal).reduce(
    (t, l) => t + precioSugLinea(l) * l.cant,
    0,
  );
}

// cuántas unidades más se pueden sumar de ese sugerido con esa selección
function sugMax(s, sel) {
  const { stock } = getStockInfo(s, sel);
  if (stock === null) return Infinity;
  return stock - (carrito.get(cartKeyFor(s.id, sel))?.cantidad || 0);
}

function refrescarModalOpciones(p) {
  pintarSugeridos(p);
  actualizarResumenOpciones(p);
  actualizarEstadoBotonConfirmar(p);
}

function actualizarNavSug(sec) {
  const track = sec.querySelector(".opt-sug-track");
  const nav = sec.querySelector(".opt-sug-nav");
  if (!track || !nav) return;
  const max = track.scrollWidth - track.clientWidth;
  nav.style.display = max > 4 ? "flex" : "none";
  const [prev, next] = nav.querySelectorAll(".opt-sug-arrow");
  prev.disabled = track.scrollLeft <= 2;
  next.disabled = track.scrollLeft >= max - 2;
  const n = track.children.length || 1;
  const w = track.scrollWidth / n;
  const primero = Math.min(n, Math.round(track.scrollLeft / w) + 1);
  const ultimo = Math.min(
    n,
    Math.max(
      primero,
      Math.floor((track.scrollLeft + track.clientWidth) / w + 0.05),
    ),
  );
  nav.querySelector(".opt-sug-hint").textContent =
    `${primero}–${ultimo} de ${n}`;
}

function abrirPanelSug(p, s) {
  estadoGlobal.sugAbierto = s.id;
  estadoGlobal.sugSel = {};
  (s.condiciones || []).forEach((c) => {
    if (c.multiple || !c.obligatoria) return;
    const libres = c.opciones.filter((o) => !o.agotado);
    if (libres.length === 1) estadoGlobal.sugSel[c.nombre] = libres[0].nombre;
  });
  pintarSugeridos(p);
  setTimeout(
    () =>
      document
        .querySelector(`#${estadoGlobal.modoPromo ? "pd_" : ""}optionsSugeridos .opt-sugp`)
        ?.scrollIntoView({ behavior: "smooth", block: "nearest" }),
    60,
  );
}

function pintarPanelSug(p, s, panel) {
  panel.style.display = "";
  panel.innerHTML = "";
  const grupos = [...(s.condiciones || [])];
  const cerrar = () => {
    estadoGlobal.sugAbierto = null;
    estadoGlobal.sugSel = {};
    pintarSugeridos(p);
  };
  const refrescar = () => pintarPanelSug(p, s, panel);
  const cant = (cond, n) => {
    const e = entradasDe(estadoGlobal.sugSel[cond.nombre]).find(([x]) => x === n);
    return e ? e[1] : 0;
  };
  const totalGrupo = (cond) =>
    entradasDe(estadoGlobal.sugSel[cond.nombre]).reduce((t, [, c]) => t + c, 0);
  const exclSug = (cond) => {
    const n = entradasDe(estadoGlobal.sugSel[cond.nombre]).map(([x]) => x);
    return (
      cond.opciones.find((o) => o.exclusiva && n.includes(o.nombre)) || null
    );
  };
  const setCant = (cond, n, c) => {
    const opx = cond.opciones.find((o) => o.nombre === n);
    if (opx?.exclusiva && c > 0) {
      estadoGlobal.sugSel[cond.nombre] = { [n]: 1 };
      return;
    }
    let obj = estadoGlobal.sugSel[cond.nombre];
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) obj = {};
    if (c <= 0) delete obj[n];
    else obj[n] = c;
    if (Object.keys(obj).length) estadoGlobal.sugSel[cond.nombre] = obj;
    else delete estadoGlobal.sugSel[cond.nombre];
  };
  const alternar = (cond, n) => {
    const k = cond.nombre;
    if (!cond.multiple) {
      if (estadoGlobal.sugSel[k] === n && !cond.obligatoria) delete estadoGlobal.sugSel[k];
      else estadoGlobal.sugSel[k] = n;
      return true;
    }
    const op = cond.opciones.find((o) => o.nombre === n);
    if (op?.todas) return alternarTodas(cond, estadoGlobal.sugSel);
    const ex = exclSug(cond);
    if (op?.exclusiva) {
      if (ex?.nombre === n) delete estadoGlobal.sugSel[k];
      else estadoGlobal.sugSel[k] = [n];
      return true;
    }
    if (ex) return false;
    const arr = [...valoresDe(estadoGlobal.sugSel[k])];
    const i = arr.indexOf(n);
    if (i >= 0) arr.splice(i, 1);
    else {
      if (cond.max && arr.length >= cond.max) {
        showToast(`Máximo ${cond.max} en "${cond.nombre}"`);
        return false;
      }
      arr.push(n);
    }
    if (arr.length) estadoGlobal.sugSel[k] = arr;
    else delete estadoGlobal.sugSel[k];
    return true;
  };

  /* cabecera */
  const head = el("div", "opt-sugp-head");
  const ht = el("div");
  ht.appendChild(el("p", "opt-sugp-title", s.nombre));
  const hayDesc = !!descuentoVigente(s.descuento);
  const sub = el("p", "opt-sugp-sub", "Elige tus opciones para agregarlo");
  ht.appendChild(sub);
  const x = el("button", "opt-sugp-x", "✕");
  x.type = "button";
  x.onclick = cerrar;
  head.append(ht, x);
  panel.appendChild(head);

  /* grupos */
  grupos.forEach((cond) => {
    const total = totalGrupo(cond);
    const tope = !!cond.max && total >= cond.max;
    const excl = cond.multiple ? exclSug(cond) : null;
    const eligio = entradasDe(estadoGlobal.sugSel[cond.nombre]).length > 0;
    const sec = el(
      "div",
      "opt-grp" + (eligio ? " ok" : cond.obligatoria ? " req" : ""),
    );
    sec.dataset.grp = cond.nombre;
    const gh = el("div", "opt-grp-head");
    const t = el("div");
    t.append(
      el("p", "opt-grp-title", cond.nombre),
      el("p", "opt-grp-rule", textoReglaGrupo(cond)),
    );
    gh.append(
      t,
      el(
        "span",
        "opt-badge",
        eligio ? "✓ Listo" : cond.obligatoria ? "Obligatorio" : "Opcional",
      ),
    );
    const list = el("div", "opt-list");

    cond.opciones.forEach((op) => {
      const c = op.todas
        ? todasMarcadas(cond, estadoGlobal.sugSel)
          ? 1
          : 0
        : cant(cond, op.nombre);
      const cap = typeof op.stock === "number" ? op.stock : Infinity;
      const bloq = !!excl && !op.exclusiva && !op.todas;
      const row = el("div", "opt-row" + (c > 0 ? " sel" : ""));
      if (bloq) row.classList.add("blk");
      const info = el("div", "opt-info");
      info.appendChild(el("p", "opt-name", op.nombre));
      if (op.descripcion) info.appendChild(el("p", "opt-desc", op.descripcion));
      const precio = op.agotado
        ? el("span", "opt-agotado", "Agotado")
        : op.costoAdicional
          ? el(
              "span",
              "opt-price",
              `+S/ ${Number(op.costoAdicional).toFixed(2)}${cond.conCantidad ? " c/u" : ""}`,
            )
          : null;

      if (cond.conCantidad && !op.todas) {
        row.classList.add("qty");
        if (op.agotado) row.classList.add("off");
        row.appendChild(info);
        if (precio) row.appendChild(precio);
        const step = el("div", "opt-step");
        if (c === 0) {
          const b = el("button", "add", "Agregar");
          b.type = "button";
          b.disabled = tope || cap < 1 || bloq;
          b.onclick = () => {
            setCant(cond, op.nombre, 1);
            refrescar();
          };
          step.appendChild(b);
        } else {
          const m = el("button", "", "−");
          m.type = "button";
          m.onclick = () => {
            setCant(cond, op.nombre, c - 1);
            refrescar();
          };
          const a = el("button", "", "+");
          a.type = "button";
          a.disabled = tope || c >= cap || bloq || !!op.exclusiva;
          a.onclick = () => {
            setCant(cond, op.nombre, c + 1);
            refrescar();
          };
          step.append(m, el("b", "", String(c)), a);
        }
        if (!op.agotado) row.appendChild(step);
      } else {
        const lleno =
          (cond.multiple && tope && c === 0 && !op.exclusiva && !op.todas) ||
          op.agotado;
        if (lleno) row.classList.add("off");
        row.appendChild(
          el(
            "span",
            "opt-mark " + (cond.multiple ? "check" : "radio"),
            c > 0 ? "✓" : "",
          ),
        );
        row.appendChild(info);
        if (precio) row.appendChild(precio);
        row.onclick = () => {
          if (op.agotado || bloq) return;
          if (!alternar(cond, op.nombre)) return;
          refrescar();
        };
      }
      list.appendChild(row);
    });
    sec.append(gh, list);
    panel.appendChild(sec);
  });

  /* botón confirmar, con precio final y tachado si hay descuento */
  const falta = grupos.find(
    (c) => c.obligatoria && !entradasDe(estadoGlobal.sugSel[c.nombre]).length,
  );
  const pf = calcPrecioFinal(s, estadoGlobal.sugSel);
  const po = calcPrecioOriginal(s, estadoGlobal.sugSel);
  const btn = el(
    "button",
    "opt-sugp-confirm" + (falta ? " pend" : ""),
    falta
      ? `Elige ${falta.nombre} para continuar`
      : `Agregar · S/ ${pf.toFixed(2)}${hayDesc && po > pf ? `  (antes S/ ${po.toFixed(2)})` : ""}`,
  );
  btn.type = "button";
  btn.onclick = () => {
    if (falta) {
      const sec = [...panel.querySelectorAll(".opt-grp")].find(
        (z) => z.dataset.grp === falta.nombre,
      );
      if (sec) {
        sec.scrollIntoView({ behavior: "smooth", block: "center" });
        sec.classList.remove("shake");
        void sec.offsetWidth;
        sec.classList.add("shake");
      }
      showToast(`Elige una opción en "${falta.nombre}"`);
      return;
    }
    const sel = clonarSeleccion(estadoGlobal.sugSel);
    const key = cartKeyFor(s.id, sel);
    const prev = estadoGlobal.sugeridosModal[key]?.cant || 0;
    if (prev + 1 > sugMax(s, sel)) {
      showToast("No hay más stock de esa opción");
      return;
    }
    estadoGlobal.sugeridosModal[key] = { id: s.id, sel, cant: prev + 1 };
    estadoGlobal.sugAbierto = null;
    estadoGlobal.sugSel = {};
    refrescarModalOpciones(p);
    showToast(`${s.nombre} agregado a tu pedido`);
  };
  panel.appendChild(btn);
  actualizarEstadoBotonConfirmar(p);
}

export { abrirPanelSug, actualizarNavSug, pintarGrupo, pintarPanelSug, precioSugLinea, refrescarModalOpciones, sugCantTotal, sugMax, sugeridosDisponibles, textoSeleccionCompleto, totalSugeridos };
