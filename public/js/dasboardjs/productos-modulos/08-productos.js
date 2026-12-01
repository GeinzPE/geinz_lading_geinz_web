// Productos  (líneas 1714-2454 del original)
import { compartido } from "./00-variables-compartidas.js";
import "./07-carrito-de-perfil.js"; // fija el orden de carga
import { PLAN_PRODUCTOS, textosActuales } from "./01-rendimiento-css-anti-lag-y-anti-parpadeo.js";
import { toast } from "./04-super-avanzado-costo-por-variante.js";
import { categoriasLista } from "./05-codigo-numerico-escaner.js";
import { sincronizarSwitchesDesdeGrupos } from "./09-produccion-stock-en-produccion.js";
import { ico } from "./00-iconos.js";
/* ---------------- Productos ---------------- */
compartido.categoriaActivaParaProducto = null;

compartido.imagenesSeleccionadas = [null, null, null];

compartido.condicionesSeleccionadas = [];

compartido.modoMasivoCat = null;

compartido.casoProducto = "tal_cual";

const aplicarCaso = (s) =>
  compartido.casoProducto === "mayus"
    ? String(s).toLocaleUpperCase("es")
    : compartido.casoProducto === "minus"
      ? String(s).toLocaleLowerCase("es")
      : String(s);

;(() => {
  const st = document.createElement("style");
  st.textContent = `
  #condiciones-container[data-caso="mayus"] input[type="text"]{text-transform:uppercase;}
  #condiciones-container[data-caso="minus"] input[type="text"]{text-transform:lowercase;}
  #condiciones-container input::placeholder{text-transform:none;}`;
  document.head.appendChild(st);
})();

compartido.productoEditandoId = null;

compartido.productoEditandoCategoriaId = null;

compartido.imagenesEnEdicionOriginal = [];

function renderImgDropSlots() {
  const row = document.getElementById("imgdrop-row");
  row.innerHTML = "";
  for (let i = 0; i < 3; i++) {
    const slot = document.createElement("div");
    slot.className =
      "relative aspect-square rounded-xl border border-dashed border-purple-900/40 hover:border-violet-600 bg-[#05040a] flex items-center justify-center cursor-pointer overflow-hidden transition-all";
    if (compartido.imagenesSeleccionadas[i]) {
      const item = compartido.imagenesSeleccionadas[i];
      const img = document.createElement("img");
      img.src = item instanceof File ? URL.createObjectURL(item) : item.url;
      img.className = "absolute inset-0 w-full h-full object-cover";
      const x = document.createElement("div");
      x.className =
        "absolute top-1 right-1 z-10 w-5 h-5 rounded-full bg-black/80 hover:bg-rose-600 text-white text-[10px] flex items-center justify-center transition-colors";
      x.textContent = "✕";
      x.addEventListener("click", (ev) => {
        ev.stopPropagation();
        limpiarOpcionesConImagen(compartido.imagenesSeleccionadas[i]);
        compartido.imagenesSeleccionadas[i] = null;
        renderImgDropSlots();
        renderCondiciones();
      });
      slot.appendChild(img);
      slot.appendChild(x);
    } else {
      slot.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#8b5cf6" stroke-width="1.8" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>`;
      slot.addEventListener("click", () => {
        document.getElementById("input-prod-imgs").dataset.targetSlot = i;
        document.getElementById("input-prod-imgs").click();
      });
    }
    row.appendChild(slot);
  }
}

function validarConsistenciaStock() {
  const avisoAnterior = document.getElementById("aviso-stock-inconsistente");
  if (avisoAnterior) avisoAnterior.remove();

  const stockGeneralRaw = document.getElementById("input-prod-stock").value;
  if (stockGeneralRaw === "") return;

  const stockGeneral = Math.max(0, parseInt(stockGeneralRaw, 10) || 0);

  let sumaVariantes = 0;
  let hayVariantesConStock = false;
  compartido.condicionesSeleccionadas.forEach((cond) => {
    cond.opciones.forEach((op) => {
      if (typeof op.stock === "number") {
        hayVariantesConStock = true;
        sumaVariantes += op.stock;
      }
    });
  });

  if (!hayVariantesConStock || sumaVariantes === stockGeneral) return;

  const aviso = document.createElement("p");
  aviso.id = "aviso-stock-inconsistente";
  aviso.className =
    "text-[11px] text-amber-300 bg-amber-950/30 border border-amber-500/20 rounded-lg px-3 py-2 mt-2 leading-relaxed";
    aviso.innerHTML = `${ico("alerta")} El stock general (${stockGeneral}) no coincide con la suma del stock de las variantes (${sumaVariantes}). Revisa los números antes de guardar.`;
  document.getElementById("condiciones-container").after(aviso);
}

let descuentoModoActivo = null;

compartido.descuentoDiasSeleccionados = [];

compartido.descuentoOriginalEditando = null;

const DIAS_DESCUENTO_LABEL = {
  domingo: "Dom",
  lunes: "Lun",
  martes: "Mar",
  miercoles: "Mié",
  jueves: "Jue",
  viernes: "Vie",
  sabado: "Sáb",
};

function renderDiasDescuentoChips() {
  const wrap = document.getElementById("descuento-dias-chips");
  wrap.innerHTML = "";
  [
    "lunes",
    "martes",
    "miercoles",
    "jueves",
    "viernes",
    "sabado",
    "domingo",
  ].forEach((dia) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className =
      "descuento-dia-chip" +
      (compartido.descuentoDiasSeleccionados.includes(dia) ? " active" : "");
    chip.textContent = DIAS_DESCUENTO_LABEL[dia];
    chip.onclick = () => {
      const idx = compartido.descuentoDiasSeleccionados.indexOf(dia);
      if (idx >= 0) compartido.descuentoDiasSeleccionados.splice(idx, 1);
      else compartido.descuentoDiasSeleccionados.push(dia);
      renderDiasDescuentoChips();
    };
    wrap.appendChild(chip);
  });
}

function setDescuentoModo(modo) {
  descuentoModoActivo = modo;
  document
    .querySelectorAll(".descuento-modo-btn")
    .forEach((b) => b.classList.toggle("active", b.dataset.modo === modo));
  document
    .getElementById("descuento-modo-dias")
    .classList.toggle("hidden", modo !== "dias_semana");
  document
    .getElementById("descuento-modo-duracion")
    .classList.toggle("hidden", modo !== "duracion");
  document
    .getElementById("descuento-modo-fecha")
    .classList.toggle("hidden", modo !== "fecha");
}

document.querySelectorAll(".descuento-modo-btn").forEach((btn) => {
  btn.addEventListener("click", () => setDescuentoModo(btn.dataset.modo));
});

document
  .getElementById("input-prod-descuento-activo")
  .addEventListener("change", (e) => {
    document
      .getElementById("descuento-detalle")
      .classList.toggle("hidden", !e.target.checked);
  });

const inDescPrecio = document.getElementById("input-prod-precio");

const inDescPct = document.getElementById("input-prod-descuento-porcentaje");

const inDescFinal = document.getElementById("input-prod-descuento-precio");

const lblDescCalculo = document.getElementById("descuento-calculo");

function pintarCalculoDescuento() {
  const base = parseFloat(inDescPrecio.value) || 0;
  const pct = parseFloat(inDescPct.value) || 0;
  if (!base || !pct) {
    lblDescCalculo.textContent = "";
    return;
  }
  const final = +(base * (1 - pct / 100)).toFixed(2);
  lblDescCalculo.textContent = `Normal S/ ${base.toFixed(2)} → Ahora S/ ${final.toFixed(2)} · ahorras S/ ${(base - final).toFixed(2)} (-${Math.round(pct)}%)`;
}

function sincronizarDescuentoDesdePct() {
  const base = parseFloat(inDescPrecio.value) || 0;
  const pct = parseFloat(inDescPct.value) || 0;
  inDescFinal.value = base && pct ? (base * (1 - pct / 100)).toFixed(2) : "";
  pintarCalculoDescuento();
}

inDescFinal.addEventListener("input", () => {
  const base = parseFloat(inDescPrecio.value) || 0;
  const f = parseFloat(inDescFinal.value);
  if (base > 0 && f >= 0 && f < base)
    inDescPct.value = (((base - f) / base) * 100).toFixed(4);
  else inDescPct.value = "";
  pintarCalculoDescuento();
});

inDescPct.addEventListener("input", sincronizarDescuentoDesdePct);

inDescPrecio.addEventListener("input", sincronizarDescuentoDesdePct);

function chipCheck(texto, checked, onChange, title = "") {
  const l = document.createElement("label");
  l.className =
    "inline-flex items-center gap-1.5 cursor-pointer rounded-lg bg-[#0d0a17] border border-purple-900/30 px-2.5 py-1.5 text-[11px] text-purple-100 select-none";
  l.title = title;
  const i = document.createElement("input");
  i.type = "checkbox";
  i.checked = !!checked;
  i.className = "accent-violet-500";
  i.addEventListener("change", () => onChange(i.checked));
  l.append(i, document.createTextNode(texto));
  return l;
}

function textoReglaAdmin(c) {
  if (c.tipo !== "multiple")
    return c.obligatoria
      ? "El cliente verá: «Elige 1» · Obligatorio"
      : "El cliente verá: «Opcional · elige 1»";
  const m = Number(c.max) > 0 ? Number(c.max) : null;
  return c.obligatoria
    ? `El cliente verá: «${m ? `Elige de 1 a ${m}` : "Elige al menos 1"}» · Obligatorio`
    : `El cliente verá: «${m ? `Opcional · hasta ${m}` : "Opcional · las que quieras"}»`;
}

function abrirSelectorImagenOpcion(op) {
  const fotos = compartido.imagenesSeleccionadas.filter(Boolean);
  if (!fotos.length) {
    toast("Primero sube fotos del producto en la pestaña Básico.", "error");
    return;
  }
  const ov = document.createElement("div");
  ov.className =
    "fixed inset-0 z-[10000] bg-black/70 flex items-center justify-center p-4";
  const box = document.createElement("div");
  box.className =
    "w-full max-w-xs rounded-2xl bg-[#0d0a17] border border-purple-900/40 p-4";
  box.innerHTML = `<p class="text-xs font-semibold text-white mb-3">Elige una foto del producto</p>
    <div class="grid grid-cols-3 gap-2 mb-3" data-grid></div>
    <button type="button" data-ninguna class="w-full text-[11px] py-2 rounded-lg bg-white/5 text-purple-200">Sin foto</button>`;
  const grid = box.querySelector("[data-grid]");

  const elegir = (item) => {
    op.imagen = item && !(item instanceof File) ? item : null;
    op.archivo = item instanceof File ? item : null;
    ov.remove();
    renderCondiciones();
  };

  fotos.forEach((item) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className =
      "aspect-square rounded-lg overflow-hidden border border-purple-900/40 hover:border-violet-500";
    const src = item instanceof File ? URL.createObjectURL(item) : item.url;
    b.innerHTML = `<img src="${src}" class="w-full h-full object-cover">`;
    b.onclick = () => elegir(item);
    grid.appendChild(b);
  });
  box.querySelector("[data-ninguna]").onclick = () => elegir(null);
  ov.addEventListener("click", (e) => {
    if (e.target === ov) ov.remove();
  });
  ov.appendChild(box);
  document.body.appendChild(ov);
}

function limpiarOpcionesConImagen(item) {
  if (!item) return;
  compartido.condicionesSeleccionadas.forEach((c) =>
    c.opciones.forEach((o) => {
      if (
        (item instanceof File && o.archivo === item) ||
        (!(item instanceof File) && o.imagen?.path === item.path)
      ) {
        o.imagen = null;
        o.archivo = null;
      }
    }),
  );
}

function renderCondiciones() {
  const cont = document.getElementById("condiciones-container");
  const btnAdd = document.getElementById("btn-add-condicion");
  cont.innerHTML = "";
  cont.dataset.caso = compartido.casoProducto;
  if (compartido.condicionesSeleccionadas.length) {
    const fmt = document.createElement("div");
    fmt.className =
      "rounded-xl bg-[#05040a] border border-purple-900/30 p-3 mb-3";
    fmt.innerHTML = `
      <p class="text-[10px] font-mono uppercase tracking-wider text-purple-400/60 mb-2">Formato del texto</p>
      <div class="flex flex-wrap gap-3">
        ${[
          ["tal_cual", "Tal como lo escribo"],
          ["mayus", "MAYÚSCULAS"],
          ["minus", "minúsculas"],
        ]
          .map(
            ([v, l]) =>
              `<label class="inline-flex items-center gap-1.5 text-[11px] text-purple-100 cursor-pointer"><input type="radio" name="caso-prod" value="${v}" ${compartido.casoProducto === v ? "checked" : ""} class="accent-violet-500">${l}</label>`,
          )
          .join("")}
      </div>`;
    fmt.addEventListener("change", (e) => {
      if (e.target.name !== "caso-prod") return;
      compartido.casoProducto = e.target.value;
      cont.dataset.caso = compartido.casoProducto;
    });
    cont.appendChild(fmt);
  }
  btnAdd.style.display =
    compartido.condicionesSeleccionadas.length >= PLAN_PRODUCTOS.maxVariantes
      ? "none"
      : "";

  const baseActual = () =>
    parseFloat(document.getElementById("input-prod-precio").value) || 0;
  const hayFotos = compartido.imagenesSeleccionadas.some(Boolean);

  compartido.condicionesSeleccionadas.forEach((cond, ci) => {
    if (!cond.tipo) cond.tipo = "unica";
    if (cond.obligatoria === undefined) cond.obligatoria = true;
    const multiple = cond.tipo === "multiple";

    const box = document.createElement("div");
    box.className =
      "rounded-xl bg-[#05040a] border border-purple-900/30 p-2.5 sm:p-3 min-w-0";

    const head = document.createElement("div");
    head.className = "flex items-center gap-1.5 sm:gap-2 mb-2";

    const nombreInput = document.createElement("input");
    nombreInput.type = "text";
    nombreInput.placeholder = textosActuales().condNombrePlaceholder;
    nombreInput.maxLength = 30;
    nombreInput.value = cond.nombre;
    nombreInput.className =
      "flex-1 min-w-0 rounded-lg bg-[#0d0a17] border border-purple-900/30 px-2.5 py-1.5 text-xs text-purple-100 placeholder-purple-400/30 outline-none focus:border-violet-600";
    nombreInput.addEventListener("input", () => {
      cond.nombre = nombreInput.value;
    });

    const delCondBtn = document.createElement("button");
    delCondBtn.type = "button";
    delCondBtn.className =
      "w-7 h-7 shrink-0 flex items-center justify-center rounded-lg text-purple-400/50 hover:text-rose-400 hover:bg-rose-950/30 transition-colors";
    delCondBtn.innerHTML = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2m3 0-1 14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2L4 6h16Z"/></svg>`;
    delCondBtn.addEventListener("click", () => {
      compartido.condicionesSeleccionadas.splice(ci, 1);
      renderCondiciones();
    });
    const mvCls =
      "w-7 h-7 shrink-0 flex items-center justify-center rounded-lg text-violet-300 bg-violet-950/40 hover:bg-violet-900/50 disabled:opacity-25 disabled:cursor-default text-[11px]";
    const upBtn = document.createElement("button");
    upBtn.type = "button";
    upBtn.className = mvCls;
    upBtn.textContent = "▲";
    upBtn.title = "Subir";
    upBtn.disabled = ci === 0;
    upBtn.addEventListener("click", () => {
      [compartido.condicionesSeleccionadas[ci - 1], compartido.condicionesSeleccionadas[ci]] = [
        compartido.condicionesSeleccionadas[ci],
        compartido.condicionesSeleccionadas[ci - 1],
      ];
      renderCondiciones();
    });
    const downBtn = document.createElement("button");
    downBtn.type = "button";
    downBtn.className = mvCls;
    downBtn.textContent = "▼";
    downBtn.title = "Bajar";
    downBtn.disabled = ci === compartido.condicionesSeleccionadas.length - 1;
    downBtn.addEventListener("click", () => {
      [compartido.condicionesSeleccionadas[ci + 1], compartido.condicionesSeleccionadas[ci]] = [
        compartido.condicionesSeleccionadas[ci],
        compartido.condicionesSeleccionadas[ci + 1],
      ];
      renderCondiciones();
    });
    head.append(nombreInput, upBtn, downBtn, delCondBtn);
    box.appendChild(head);

    const cfg = document.createElement("div");
    cfg.className = "flex flex-wrap items-center gap-2 mb-1.5";

    const selTipo = document.createElement("select");
    selTipo.className =
      "min-w-0 max-w-full rounded-lg bg-[#0d0a17] border border-purple-900/30 px-2 py-1.5 text-[11px] text-purple-100 outline-none focus:border-violet-600";
    selTipo.innerHTML = `
      <option value="unica">Elegir 1 sola (ej. tamaño)</option>
      <option value="multiple">Elegir varias (ej. extras)</option>`;
    selTipo.value = cond.tipo;
    selTipo.addEventListener("change", () => {
      cond.tipo = selTipo.value;
      if (cond.tipo !== "multiple") {
        cond.conCantidad = false;
        cond.max = null;
        cond.opciones.forEach((o) => {
          o.exclusiva = false;
          o.todas = false;
        });
      }
      renderCondiciones();
    });
    cfg.appendChild(selTipo);

    cfg.appendChild(
      chipCheck(
        "Obligatorio",
        cond.obligatoria,
        (v) => {
          cond.obligatoria = v;
          renderCondiciones();
        },
        "Si está activo, el cliente no puede agregar al carrito sin elegir aquí",
      ),
    );

    const regla = document.createElement("p");
    regla.className = "text-[10px] text-purple-400/50 mb-2.5";
    regla.textContent = textoReglaAdmin(cond);

    if (multiple) {
      cfg.appendChild(
        chipCheck(
          "Con cantidad (+/−)",
          cond.conCantidad,
          (v) => {
            cond.conCantidad = v;
          },
          "Permite repetir una opción (ej. Papas extras x2)",
        ),
      );
      const maxInput = document.createElement("input");
      maxInput.type = "number";
      maxInput.min = "1";
      maxInput.step = "1";
      maxInput.placeholder = "Máx.";
      maxInput.title =
        "Máximo que puede elegir en este grupo (vacío = sin límite)";
      maxInput.value = cond.max ? cond.max : "";
      maxInput.className =
        "w-16 rounded-lg bg-[#0d0a17] border border-purple-900/30 px-2 py-1.5 text-[11px] text-purple-100 placeholder-purple-400/30 outline-none focus:border-violet-600 font-mono";
      maxInput.addEventListener("input", () => {
        cond.max =
          parseInt(maxInput.value, 10) > 0
            ? parseInt(maxInput.value, 10)
            : null;
        regla.textContent = textoReglaAdmin(cond);
      });
      cfg.appendChild(maxInput);
    }
    box.appendChild(cfg);
    box.appendChild(regla);

    const hCls =
      "text-[9px] font-mono uppercase tracking-wider text-purple-400/40 text-center";
    const colHeaders = document.createElement("div");
    colHeaders.className = "hidden sm:flex items-center gap-2 mb-1 px-0.5";
    colHeaders.innerHTML = `
      ${!compartido.modoMasivoCat && hayFotos ? `<span class="w-8 shrink-0"></span>` : ""}
      <span class="flex-1 text-[9px] font-mono uppercase tracking-wider text-purple-400/40">Opción</span>
      ${compartido.modoMasivoCat ? "" : `<span class="w-16 ${hCls}">Total</span>`}
      <span class="w-16 ${hCls}">Extra</span>
      ${compartido.modoMasivoCat ? "" : `<span class="w-14 ${hCls}">Stock</span>`}
      <span class="w-9 ${hCls}">Hay</span>
      <span class="w-6"></span>`;
    box.appendChild(colHeaders);

    const opcionesWrap = document.createElement("div");
    opcionesWrap.className = "flex flex-col gap-3 sm:gap-2";

    cond.opciones.forEach((op, oi) => {
      const wrapOp = document.createElement("div");
      wrapOp.className =
        "flex flex-col gap-1 pb-3 sm:pb-0 border-b border-purple-900/20 sm:border-0 last:border-0 last:pb-0";

      const row = document.createElement("div");
      row.className = "flex flex-col gap-2 sm:flex-row sm:items-center";

      const opInput = document.createElement("input");
      opInput.type = "text";
      opInput.placeholder = textosActuales().opcionPlaceholder;
      opInput.maxLength = 30;
      opInput.value = op.nombre;
      opInput.className =
        "flex-1 min-w-0 rounded-lg bg-[#0d0a17] border border-purple-900/20 px-2.5 py-1.5 text-xs text-purple-100 placeholder-purple-400/30 outline-none focus:border-violet-600";
      opInput.addEventListener("input", () => {
        op.nombre = opInput.value;
      });

      const numCls =
        "flex-1 min-w-0 sm:flex-none rounded-lg bg-[#0d0a17] border border-purple-900/20 px-2 py-1.5 text-xs text-purple-100 placeholder-purple-400/30 outline-none focus:border-violet-600 font-mono";

      const totalInput = document.createElement("input");
      totalInput.type = "number";
      totalInput.step = "0.01";
      totalInput.min = "0";
      totalInput.placeholder = "Total";
      totalInput.title =
        "Precio final de esta opción (ej. 25). El extra se calcula solo";
      totalInput.value = op.costoAdicional
        ? (baseActual() + op.costoAdicional).toFixed(2)
        : "";
      totalInput.className = `${numCls} sm:w-16`;

      const hintTotal = document.createElement("button");
      hintTotal.type = "button";
      hintTotal.className =
        "hidden w-full text-left text-[11px] rounded-lg px-2.5 py-1.5 bg-emerald-950/40 border border-emerald-500/30 text-emerald-300 disabled:text-amber-300 disabled:bg-amber-950/30 disabled:border-amber-500/20";
      totalInput.addEventListener("input", () => {
        const t = parseFloat(totalInput.value);
        const base = baseActual();
        if (isNaN(t)) return hintTotal.classList.add("hidden");
        const extra = +(t - base).toFixed(2);
        hintTotal.dataset.extra = extra;
        hintTotal.disabled = extra < 0;
        hintTotal.textContent =
          extra >= 0
            ? `Total S/ ${t.toFixed(2)} → extra +S/ ${extra.toFixed(2)} · toca para aplicar`
            : `S/ ${t.toFixed(2)} es menor que el precio base (S/ ${base.toFixed(2)})`;
        hintTotal.classList.remove("hidden");
      });
      hintTotal.addEventListener("click", () => {
        op.costoAdicional = parseFloat(hintTotal.dataset.extra) || 0;
        renderCondiciones();
      });

      const costInput = document.createElement("input");
      costInput.type = "number";
      costInput.step = "0.10";
      costInput.min = "0";
      costInput.placeholder = "Extra";
      costInput.title =
        "Costo adicional que se suma al precio base si el cliente elige esta opción";
      costInput.value = op.costoAdicional ? op.costoAdicional : "";
      costInput.className = `${numCls} sm:w-16`;
      costInput.addEventListener("input", () => {
        op.costoAdicional = parseFloat(costInput.value) || 0;
      });

      const stockOpInput = document.createElement("input");
      stockOpInput.type = "number";
      stockOpInput.step = "1";
      stockOpInput.min = "0";
      stockOpInput.placeholder = "Stock";
      stockOpInput.title = "Stock de esta opción (vacío = sin control)";
      stockOpInput.value = typeof op.stock === "number" ? op.stock : "";
      stockOpInput.className = `${numCls} sm:w-14`;
      stockOpInput.addEventListener("input", () => {
        op.stock =
          stockOpInput.value === ""
            ? null
            : Math.max(0, parseInt(stockOpInput.value, 10) || 0);
        validarConsistenciaStock();
      });

      const toggleLabel = document.createElement("label");
      toggleLabel.className = "relative inline-block w-9 h-5 shrink-0";
      toggleLabel.innerHTML = `
        <input type="checkbox" ${op.activo ? "checked" : ""} class="peer opacity-0 w-0 h-0">
        <span class="absolute inset-0 rounded-full bg-purple-950/60 border border-purple-800/40 peer-checked:bg-emerald-600 peer-checked:border-emerald-500 cursor-pointer transition-colors duration-200
          before:content-[''] before:absolute before:w-3.5 before:h-3.5 before:left-0.5 before:top-0.5 before:bg-white before:rounded-full before:transition-transform before:duration-200 peer-checked:before:translate-x-4"></span>`;
      toggleLabel.querySelector("input").addEventListener("change", (ev) => {
        op.activo = ev.target.checked;
      });

      const delOpBtn = document.createElement("button");
      delOpBtn.type = "button";
      delOpBtn.className =
        "w-6 h-6 shrink-0 flex items-center justify-center rounded-lg text-purple-400/40 hover:text-rose-400 transition-colors text-xs sm:order-last";
      delOpBtn.textContent = "✕";
      delOpBtn.addEventListener("click", () => {
        cond.opciones.splice(oi, 1);
        renderCondiciones();
      });

      const srcOp = op.archivo
        ? URL.createObjectURL(op.archivo)
        : op.imagen?.url;
      let thumb = null;
      if (!compartido.modoMasivoCat && (hayFotos || srcOp)) {
        thumb = document.createElement("div");
        thumb.className =
          "relative w-8 h-8 shrink-0 rounded-lg border border-dashed border-purple-900/40 bg-[#0d0a17] overflow-hidden flex items-center justify-center cursor-pointer text-xs";
        thumb.title = "Elegir una de las fotos del producto (opcional)";
        thumb.innerHTML = srcOp
          ? `<img src="${srcOp}" class="w-full h-full object-cover">`
      : ico("camara", 20);
        thumb.addEventListener("click", () => abrirSelectorImagenOpcion(op));
        if (srcOp) {
          const x = document.createElement("button");
          x.type = "button";
          x.textContent = "✕";
          x.className =
            "absolute top-0 right-0 w-4 h-4 bg-black/80 text-white text-[9px] rounded-bl-md";
          x.addEventListener("click", (ev) => {
            ev.stopPropagation();
            op.imagen = null;
            op.archivo = null;
            renderCondiciones();
          });
          thumb.appendChild(x);
        }
      }

      const r1 = document.createElement("div");
      r1.className = "flex items-center gap-2 sm:contents";
      const r2 = document.createElement("div");
      r2.className = "flex items-center gap-2 sm:contents";
      const hayWrap = document.createElement("div");
      hayWrap.className =
        "shrink-0 flex items-center gap-1.5 text-[10px] text-purple-300/70";
      const hayTxt = document.createElement("span");
      hayTxt.className = "sm:hidden";
      hayTxt.textContent = "Hay";
      hayWrap.append(hayTxt, toggleLabel);

      if (compartido.modoMasivoCat) {
        r1.append(opInput, delOpBtn);
        r2.append(costInput, hayWrap);
      } else {
        if (thumb) r1.append(thumb);
        r1.append(opInput, delOpBtn);
        r2.append(totalInput, costInput, stockOpInput, hayWrap);
      }
      row.append(r1, r2);

      const descInput = document.createElement("input");
      descInput.type = "text";
      descInput.maxLength = 120;
      descInput.placeholder =
        "Qué incluye (opcional). Ej. 2 presas + papas + gaseosa";
      descInput.value = op.descripcion || "";
      descInput.className =
        "w-full min-w-0 rounded-lg bg-[#0d0a17] border border-purple-900/10 px-2.5 py-1 text-[11px] text-purple-300/80 placeholder-purple-400/25 outline-none focus:border-violet-600";
      descInput.addEventListener("input", () => {
        op.descripcion = descInput.value;
      });

      wrapOp.append(row);
      if (!compartido.modoMasivoCat) wrapOp.append(hintTotal);
      wrapOp.append(descInput);

      if (multiple) {
        const chips = document.createElement("div");
        chips.className = "flex flex-col gap-1 mt-1";

        const exclChip = chipCheck(
          "Excluyente (al elegirla se desactivan las demás)",
          op.exclusiva,
          (v) => {
            op.exclusiva = v;
            if (v) op.todas = false;
            renderCondiciones();
          },
          "Ej. «Sin cremas»: si el cliente la elige, no puede elegir las otras",
        );
        const todasChip = chipCheck(
          "Selecciona todas (menos las excluyentes)",
          op.todas,
          (v) => {
            op.todas = v;
            if (v) op.exclusiva = false;
            renderCondiciones();
          },
          "Ej. «Todas las cremas»: al tocarla se marcan todas las opciones del grupo, menos «Sin cremas»",
        );
        chips.append(todasChip, exclChip);
        wrapOp.appendChild(chips);
      }

      opcionesWrap.appendChild(wrapOp);
    });
    box.appendChild(opcionesWrap);

    const addOpBtn = document.createElement("button");
    addOpBtn.type = "button";
    addOpBtn.className =
      "mt-3 text-[11px] font-medium text-violet-300 hover:text-violet-200";
    addOpBtn.textContent = "+ Agregar opción";
    addOpBtn.addEventListener("click", () => {
      cond.opciones.push({
        nombre: "",
        descripcion: "",
        activo: true,
        costoAdicional: 0,
        stock: null,
      });
      renderCondiciones();
    });
    box.appendChild(addOpBtn);

    cont.appendChild(box);
  });

  sincronizarSwitchesDesdeGrupos();
  validarConsistenciaStock();
}

function renderSugerencias() {
  let wrap = document.getElementById("sugerencias-wrap");
  if (!wrap) {
    wrap = document.createElement("div");
    wrap.id = "sugerencias-wrap";
    wrap.className =
      "mt-4 rounded-xl bg-[#05040a] border border-purple-900/30 p-3";
    document.getElementById("condiciones-container").after(wrap);
  }
  wrap.innerHTML = `
    <p class="text-[10px] font-mono uppercase tracking-wider text-purple-400/60 mb-1">También puedes agregar</p>
    <p class="text-[11px] text-purple-300/50 mb-2">Al agregar este producto, el cliente verá productos de estas secciones.</p>
    <div data-sug-chips class="flex flex-wrap gap-2"></div>`;
  const chips = wrap.querySelector("[data-sug-chips]");
  let hay = false;
  categoriasLista.forEach((nombre, id) => {
    if (id === compartido.categoriaActivaParaProducto) return;
    hay = true;
    chips.appendChild(
      chipCheck(nombre, compartido.sugerenciasSeleccionadas.includes(id), (v) => {
        compartido.sugerenciasSeleccionadas = v
          ? [...new Set([...compartido.sugerenciasSeleccionadas, id])]
          : compartido.sugerenciasSeleccionadas.filter((x) => x !== id);
      }),
    );
  });
  if (!hay)
    chips.innerHTML = `<span class="text-[11px] italic text-purple-300/40">Crea otras secciones para poder sugerirlas.</span>`;
}

document.getElementById("btn-add-condicion").addEventListener("click", () => {
  if (compartido.condicionesSeleccionadas.length >= PLAN_PRODUCTOS.maxVariantes) return;
  const m = document.getElementById("input-prod-variantes-multiples").checked;
  compartido.condicionesSeleccionadas.push({
    nombre: "",
    tipo: m ? "multiple" : "unica",
    obligatoria: document.getElementById("input-prod-variante-obligatoria")
      .checked,
    conCantidad:
      m && document.getElementById("input-prod-variantes-cantidad").checked,
    max: null,
    opciones: [
      {
        nombre: "",
        descripcion: "",
        activo: true,
        costoAdicional: 0,
        stock: null,
      },
    ],
  });
  renderCondiciones();
});

document
  .getElementById("input-prod-stock")
  .addEventListener("input", validarConsistenciaStock);

export { DIAS_DESCUENTO_LABEL, aplicarCaso, chipCheck, descuentoModoActivo, inDescFinal, lblDescCalculo, renderCondiciones, renderDiasDescuentoChips, renderImgDropSlots, renderSugerencias, setDescuentoModo, sincronizarDescuentoDesdePct, validarConsistenciaStock };
