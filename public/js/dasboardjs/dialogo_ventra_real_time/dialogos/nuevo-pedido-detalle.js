import {
  entradasDeOpcion,
  escapeHtml,
  fmtMoney,
  showToast,
  totalLinea,
} from "../nucleo/utilidades.js";
import {
  descuentoVigente,
  precioCardHtml,
  seleccionATexto,
} from "../nuevo-pedido/ofertas.js";

export const NP_DETALLE = {
  abrirDetalle(id) {
    const p = this.productosPorId.get(id);
    if (!p) return;
    if (p.esOfertaTiempo && p.expiraEn && Date.now() >= p.expiraEn) {
      showToast("⏰ Esta oferta ya expiró", true);
      return;
    }
    const tieneVar = p.condiciones?.length > 0;
    const packIni = p.pack && !tieneVar ? p.pack.cantidad : 1;
    const libreIni = typeof p.stock === "number" ? Math.max(0, p.stock - this.cantEnCarrito(p.id)) : Infinity;
    this._det = { id, qty: Math.max(1, Math.min(packIni, libreIni)), sel: {}, editKey: null };
    (p.condiciones || []).forEach((c) => {
      if (c.multiple || !c.obligatoria) return;
      const libres = c.opciones.filter((o) => !o.agotado);
      if (libres.length === 1) this._det.sel[c.nombre] = libres[0].nombre;
    });
    document.getElementById("npDetBody").innerHTML = `
    <div class="np-det-img${tieneVar ? " compact" : ""}">${this.imgTag(p)}</div>
    <div class="np-det-info">
      <div class="np-det-cat">${escapeHtml(p.categoria || "")}</div>
      <h3 class="np-det-name">${escapeHtml(p.nombre)}</h3>
      <div class="np-det-price">${precioCardHtml(p)}</div>
      ${p.pack ? `<span class="np-det-chip">🏷️ ${p.pack.cantidad} por ${fmtMoney(p.pack.precio)}</span>` : ""}
      ${p.descripcion ? `<p class="np-det-desc">${escapeHtml(p.descripcion)}</p>` : ""}
      <div class="np-det-meta">
        ${typeof p.stock === "number" && !tieneVar ? `<span id="npDetStockChip" class="np-det-chip"></span>` : ""}
        ${p.codigoBarras ? `<span class="np-det-chip mono">▌▌ ${escapeHtml(p.codigoBarras)}</span>` : ""}
      </div>
      <div id="npDetLineas"></div>
      <div id="npDetVars"></div>
      <div class="np-det-actions" id="npDetActions"></div>
    </div>`;
    document.querySelectorAll("#npDetBody img[data-fade]").forEach((i) => {
      if (i.complete && i.naturalWidth) i.classList.add("loaded");
    });
    this.refrescarDetalle();
    document.getElementById("npDetOverlay").classList.add("show");
  },
  /* Líneas del carrito de ESTE producto, con controles grandes */
  pintarLineasCarrito() {
    const d = this._det;
    const box = document.getElementById("npDetLineas");
    if (!box || !d) return;
    const lineas = [...this.carrito.values()].filter((i) => i.id === d.id);
    if (!lineas.length) {
      box.innerHTML = "";
      return;
    }
    const totalU = lineas.reduce((s, i) => s + i.cantidad, 0);
    box.innerHTML =
      `<div class="np-var-title">🛒 En el pedido <small>${totalU} unid.</small></div>` +
      lineas
        .map((it, i) => {
          const opc = seleccionATexto(it.seleccion);
          const editando = d.editKey === it.cartKey;
          return `
        <div class="np-line${editando ? " editing" : ""}">
          <div class="np-line-info">
            <b>${escapeHtml(opc || it.nombre)}</b>
            <small>${fmtMoney(it.precio)} c/u · ${fmtMoney(totalLinea(it))}</small>
          </div>
          <div class="np-line-ctrl">
            <button type="button" data-lm="${i}">−</button>
            <span>${it.cantidad}</span>
            <button type="button" data-lp="${i}">+</button>
            ${it.condiciones?.length ? `<button type="button" class="ed" data-le="${i}">✎</button>` : ""}
            <button type="button" class="tr" data-lt="${i}">🗑</button>
          </div>
        </div>`;
        })
        .join("");

    const key = (b, attr) => lineas[Number(b.dataset[attr])].cartKey;
    box.querySelectorAll("[data-lm]").forEach(
      (b) =>
        (b.onclick = () => {
          this.removeByKey(key(b, "lm"));
          this.refrescarDetalle();
        }),
    );
    box.querySelectorAll("[data-lp]").forEach(
      (b) =>
        (b.onclick = () => {
          this.addByKey(key(b, "lp"));
          this.refrescarDetalle();
        }),
    );
    box.querySelectorAll("[data-lt]").forEach(
      (b) =>
        (b.onclick = () => {
          this.eliminarByKey(key(b, "lt"));
          this.refrescarDetalle();
        }),
    );
    box.querySelectorAll("[data-le]").forEach(
      (b) =>
        (b.onclick = () => {
          const k = key(b, "le");
          if (d.editKey === k) {
            d.editKey = null;
            d.sel = {};
          } else {
            d.editKey = k;
            d.sel = JSON.parse(
              JSON.stringify(this.carrito.get(k).seleccion || {}),
            );
          }
          this.refrescarDetalle();
          document
            .getElementById("npDetVars")
            ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }),
    );
  },

  guardarEdicionDetalle(sel) {
    const d = this._det;
    const p = this.productosPorId.get(d.id);
    const entry = this.carrito.get(d.editKey);
    if (!entry) return;
    const newKey = this.cartKeyFor(p.id, sel);
    const existente = this.carrito.get(newKey);
    const fusion = existente && newKey !== d.editKey;
    const cantFinal = (fusion ? existente.cantidad : 0) + entry.cantidad;
    const disp = this.getStockDisponible(p, sel);
    if (typeof disp === "number" && cantFinal > disp)
      return showToast(`⚠️ No hay stock suficiente (quedan ${disp})`, true);

    this.carrito.delete(d.editKey);
    if (fusion) existente.cantidad += entry.cantidad;
    else {
      const dsc = descuentoVigente(p.descuento);
      this.carrito.set(newKey, {
        ...p,
        precio: this.calcPrecioFinal(p, sel),
        precioOriginal: dsc ? p.precio : null,
        descuentoPorcentaje: dsc ? dsc.porcentaje : null,
        cantidad: entry.cantidad,
        cartKey: newKey,
        seleccion: sel,
      });
    }
    d.editKey = null;
    d.sel = {};
    this.updateCardQty(p.id);
    this.renderCarrito();
    this.refrescarDetalle();
    showToast("✏️ Línea actualizada");
  },
  /* Variantes dentro del diálogo, con botones grandes */
  cantOpcionEnCarrito(p, condNombre, opNombre, excluirKey = null) {
    let t = 0;
    this.carrito.forEach((it) => {
      if (it.id !== p.id || !it.seleccion || it.cartKey === excluirKey) return;
      entradasDeOpcion(it.seleccion[condNombre]).forEach(([n, c]) => {
        if (n === opNombre) t += c * it.cantidad;
      });
    });
    return t;
  },
  pintarChipStock() {
    const d = this._det;
    const p = d && this.productosPorId.get(d.id);
    const chip = document.getElementById("npDetStockChip");
    if (!chip || !p || typeof p.stock !== "number" || p.condiciones?.length)
      return;
    const libre = Math.max(0, p.stock - this.cantEnCarrito(p.id));
    const quedaran = Math.max(0, libre - (d.qty || 0));
    chip.classList.toggle("bad", libre <= 0);
    chip.textContent =
      libre <= 0
        ? "📦 Sin stock"
        : `📦 Quedan ${libre} · se descontarán ${d.qty || 0}${p.pack ? ` (pack ${p.pack.cantidad} por ${fmtMoney(p.pack.precio)})` : ""} · quedarán ${quedaran}`;
  },

  refrescarDetalle() {
    const d = this._det;
    if (!d) return;
    // si la línea que se editaba ya no existe, salir del modo edición
    if (d.editKey && !this.carrito.has(d.editKey)) {
      d.editKey = null;
      d.sel = {};
    }
    this.pintarAccionesDetalle();
    this.pintarVariantesDetalle();
    this.pintarChipStock();
    this.pintarLineasCarrito();
  },
  pintarVariantesDetalle() {
    const d = this._det;
    const p = this.productosPorId.get(d.id);
    const box = document.getElementById("npDetVars");
    if (!box) return;
    if (!p.condiciones?.length) {
      box.innerHTML = "";
      return;
    }
    const sel = d.sel;
    const refrescar = () => this.refrescarDetalle();
    const mult = d.editKey
      ? this.carrito.get(d.editKey)?.cantidad || 1
      : d.qty || 1;
    box.innerHTML = "";

    p.condiciones.forEach((cond) => {
      const k = cond.nombre;
      const ent = entradasDeOpcion(sel[k]);
      const total = ent.reduce((s, [, c]) => s + c, 0);
      const tope = !!cond.max && total >= cond.max;
      const excl = cond.multiple
        ? cond.opciones.find(
            (o) => o.exclusiva && ent.some(([n]) => n === o.nombre),
          )
        : null;
      const reales = cond.opciones.filter(
        (o) => !o.todas && !o.exclusiva && !o.agotado,
      );
      const todasOn =
        reales.length > 0 &&
        reales.every((o) => ent.some(([n]) => n === o.nombre));
      const cant = (n) => ent.find(([x]) => x === n)?.[1] || 0;

      const setCant = (op, c) => {
        if (op.exclusiva && c > 0) {
          sel[k] = { [op.nombre]: 1 };
          return;
        }
        let obj = sel[k];
        if (!obj || typeof obj !== "object" || Array.isArray(obj)) obj = {};
        if (c <= 0) delete obj[op.nombre];
        else obj[op.nombre] = c;
        if (Object.keys(obj).length) sel[k] = obj;
        else delete sel[k];
      };
      const alternar = (op) => {
        if (!cond.multiple) {
          if (sel[k] === op.nombre && !cond.obligatoria) delete sel[k];
          else sel[k] = op.nombre;
          return;
        }
        if (op.todas) {
          if (todasOn) {
            delete sel[k];
            return;
          }
          if (cond.max && reales.length > cond.max)
            return showToast(`Son más de ${cond.max}, elige a mano`, true);
          sel[k] = reales.map((o) => o.nombre);
          return;
        }
        if (op.exclusiva) {
          if (excl?.nombre === op.nombre) delete sel[k];
          else sel[k] = [op.nombre];
          return;
        }
        if (excl) return;
        const arr = ent.map(([n]) => n);
        const i = arr.indexOf(op.nombre);
        if (i >= 0) arr.splice(i, 1);
        else {
          if (cond.max && arr.length >= cond.max)
            return showToast(`Máximo ${cond.max} en "${cond.nombre}"`, true);
          arr.push(op.nombre);
        }
        if (arr.length) sel[k] = arr;
        else delete sel[k];
      };

      const sec = document.createElement("div");
      sec.className =
        "opt-grp" + (ent.length ? " ok" : cond.obligatoria ? " req" : "");
      sec.dataset.grp = k;
      const regla = !cond.multiple
        ? cond.obligatoria
          ? "Elige 1"
          : "Opcional · elige 1"
        : cond.obligatoria
          ? cond.max
            ? `Elige de 1 a ${cond.max}`
            : "Elige al menos 1"
          : cond.max
            ? `Opcional · hasta ${cond.max}`
            : "Opcional · las que quieras";
      sec.innerHTML = `<div class="opt-grp-head"><div><p class="opt-grp-title">${escapeHtml(k)}</p><p class="opt-grp-rule">${regla}</p></div>
        <span class="opt-badge">${ent.length ? (cond.multiple ? `✓ ${total} elegido${total === 1 ? "" : "s"}` : "✓ Listo") : cond.obligatoria ? "Obligatorio" : "Opcional"}</span></div>
        <div class="opt-list"></div>`;
      const list = sec.querySelector(".opt-list");

      cond.opciones.forEach((op) => {
        const c = op.todas ? (todasOn ? 1 : 0) : cant(op.nombre);
        const enCar = this.cantOpcionEnCarrito(p, k, op.nombre, d.editKey);
        const libre =
          typeof op.stock === "number"
            ? Math.max(0, op.stock - enCar)
            : Infinity;
        const maxC = libre === Infinity ? Infinity : Math.floor(libre / mult);
        const bloq = !!excl && !op.exclusiva && !op.todas;
        const row = document.createElement("div");
        row.className = "opt-row" + (c > 0 ? " sel" : "");
        if (bloq) row.classList.add("blk");

        if (op.imagen) {
          const im = document.createElement("img");
          im.className = "opt-thumb";
          im.src = op.imagen;
          im.alt = "";
          im.loading = "lazy";
          im.onerror = () => im.remove();
          row.appendChild(im);
        }
        const extra = op.costoAdicional
          ? `<span class="opt-price">+S/ ${op.costoAdicional.toFixed(2)}${cond.conCantidad ? " c/u" : ""}</span>`
          : "";
        const stk =
          libre !== Infinity ? `<p class="opt-stk">Quedan ${libre}</p>` : "";
        const info = `<div class="opt-info"><p class="opt-name">${escapeHtml(op.nombre)}</p>${op.descripcion ? `<p class="opt-desc">${escapeHtml(op.descripcion)}</p>` : ""}${stk}</div>`;
        const tag = op.agotado
          ? `<span class="opt-agotado">Agotado</span>`
          : extra;

        if (cond.conCantidad && !op.todas) {
          row.classList.add("qty");
          if (op.agotado) row.classList.add("off");
          row.insertAdjacentHTML("beforeend", info + tag);
          if (!op.agotado) {
            const step = document.createElement("div");
            step.className = "opt-step";
            const mk = (t, cls, dis, fn) => {
              const b = document.createElement("button");
              b.type = "button";
              b.textContent = t;
              if (cls) b.className = cls;
              b.disabled = dis;
              b.onclick = fn;
              return b;
            };
            if (c === 0)
              step.appendChild(
                mk("Agregar", "add", tope || maxC < 1 || bloq, () => {
                  setCant(op, 1);
                  refrescar();
                }),
              );
            else {
              const n = document.createElement("b");
              n.textContent = c;
              step.append(
                mk("−", "", false, () => {
                  setCant(op, c - 1);
                  refrescar();
                }),
                n,
                mk("+", "", tope || c >= maxC || bloq || op.exclusiva, () => {
                  setCant(op, c + 1);
                  refrescar();
                }),
              );
            }
            row.appendChild(step);
          }
        } else {
          const lleno =
            (cond.multiple && tope && c === 0 && !op.exclusiva && !op.todas) ||
            op.agotado ||
            (libre !== Infinity && maxC < 1 && c === 0);
          if (lleno) row.classList.add("off");
          const mark = document.createElement("span");
          mark.className = "opt-mark " + (cond.multiple ? "check" : "radio");
          mark.textContent = c > 0 ? "✓" : "";
          row.prepend(mark);
          row.insertAdjacentHTML("beforeend", info + tag);
          if (op.imagen)
            row.insertBefore(
              row.querySelector(".opt-thumb"),
              row.querySelector(".opt-info"),
            );
          row.onclick = () => {
            if (lleno || bloq) return;
            alternar(op);
            refrescar();
          };
        }
        list.appendChild(row);
      });
      box.appendChild(sec);
    });
  },

  pintarAccionesDetalle() {
    const d = this._det;
    const p = this.productosPorId.get(d.id);
    const box = document.getElementById("npDetActions");
    if (!box) return;
    const tieneVar = p.condiciones?.length > 0;

    const sel = {};
    Object.keys(d.sel || {}).forEach((k) => {
      if (entradasDeOpcion(d.sel[k]).length)
        sel[k] = JSON.parse(JSON.stringify(d.sel[k]));
    });
    const hayOps = Object.keys(sel).length > 0;
    const faltan =
      tieneVar &&
      p.condiciones.some(
        (c) => c.obligatoria && !entradasDeOpcion(sel[c.nombre]).length,
      );
    /* ── Modo edición de una línea del carrito ── */
    if (d.editKey) {
      const entry = this.carrito.get(d.editKey);
      const precio = this.calcPrecioFinal(p, hayOps ? sel : null);
      box.innerHTML = `
        <button class="np-confirmar-btn np-det-big" id="npDetGuardar" ${faltan ? "disabled" : ""}>
          ${faltan ? "Elige una opción" : `Guardar cambios · ${fmtMoney(totalLinea({ ...entry, precio }))}`}
        </button>
        <button class="oc-btn ghost np-det-big" id="npDetCancelEdit" style="flex:0 0 auto;padding:0 16px;">Cancelar</button>`;
      box.querySelector("#npDetGuardar").onclick = () => {
        if (!faltan) this.guardarEdicionDetalle(sel);
      };
      box.querySelector("#npDetCancelEdit").onclick = () => {
        d.editKey = null;
        d.sel = {};
        this.refrescarDetalle();
      };
      return;
    }

    /* ── Modo agregar ── */
    let max;
    if (tieneVar) {
      const disp = this.getStockDisponible(p, hayOps ? sel : null);
      const enCarrito =
        this.carrito.get(this.cartKeyFor(p.id, sel))?.cantidad || 0;
      max = typeof disp === "number" ? Math.max(0, disp - enCarrito) : Infinity;
    } else {
      max =
        typeof p.stock === "number"
          ? Math.max(0, p.stock - this.cantEnCarrito(p.id))
          : Infinity;
    }
    if (d.qty > max) d.qty = max;
    if (d.qty < 1 && max > 0) d.qty = 1;
    const qty = d.qty;

    if (max === 0) {
      box.innerHTML = `<button class="np-confirmar-btn np-det-big" disabled>${tieneVar && faltan ? "Elige una opción" : "Sin más stock"}</button>`;
      return;
    }

    const precio = this.calcPrecioFinal(p, hayOps ? sel : null);
    box.innerHTML = `
    <div class="np-det-step big">
      <button id="npDetMenos" ${qty <= 1 ? "disabled" : ""}>−</button>
      <span>${qty}</span>
      <button id="npDetMas" ${qty >= max ? "disabled" : ""}>+</button>
    </div>
    <button class="np-confirmar-btn np-det-big" id="npDetAdd" ${faltan ? "disabled" : ""}>
      ${faltan ? "Elige una opción" : `Agregar ${qty} · ${fmtMoney(totalLinea({ ...p, precio, cantidad: qty + this.cantEnCarrito(p.id) }) - totalLinea({ ...p, precio, cantidad: this.cantEnCarrito(p.id) }))}`}
    </button>`;

    box.querySelector("#npDetMenos").onclick = () => {
      d.qty--;
      this.refrescarDetalle();
    };
    box.querySelector("#npDetMas").onclick = () => {
      d.qty++;
      this.refrescarDetalle();
    };
    box.querySelector("#npDetAdd").onclick = () => {
      if (faltan) return;
      const seleccion = tieneVar ? JSON.parse(JSON.stringify(sel)) : null;
      for (let i = 0; i < qty; i++) this.add(d.id, seleccion);
      this.cerrarDetalle();
    };
  },
  cerrarDetalle() {
    document.getElementById("npDetOverlay").classList.remove("show");
  },
};
