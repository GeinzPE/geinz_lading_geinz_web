import {
  entradasDeOpcion,
  escapeHtml,
  fmtMoney,
  showToast,
} from "../nucleo/utilidades.js";
import { descuentoVigente } from "../nuevo-pedido/ofertas.js";

export const NP_OPCIONES = {
  cerrarOpciones() {
    document.getElementById("npOptOverlay").classList.remove("show");
    this._prodOpc = null;
    this._editKey = null;
  },
  abrirOpciones(p, selEx = null, editKey = null) {
    const obligatoria = p.variantesObligatoria !== false;
    const multiple = p.variantesMultiples === true;
    const conCant = multiple && p.variantesConCantidad === true;
    this._prodOpc = p;
    this._editKey = editKey;
    this._seleccion = {};
    Object.entries(selEx || {}).forEach(([k, v]) => {
      if (conCant) {
        const o = {};
        entradasDeOpcion(v).forEach(([n, c]) => (o[n] = c));
        this._seleccion[k] = o;
      } else if (multiple) {
        this._seleccion[k] = entradasDeOpcion(v).map(([n]) => n);
      } else {
        this._seleccion[k] = Array.isArray(v)
          ? v[0]
          : v && typeof v === "object"
            ? Object.keys(v)[0]
            : v;
      }
    });

    document.getElementById("npOptProdNombre").textContent = p.nombre;
    const body = document.getElementById("npOptBody");
    body.innerHTML = "";

    const aviso = (html) => {
      const el = document.createElement("p");
      el.style.cssText =
        "font-size:12px;color:var(--ink-dim);background:rgba(124,92,255,.08);border:1px dashed rgba(124,92,255,.35);border-radius:12px;padding:8px 12px;margin-bottom:10px;line-height:1.4;";
      el.innerHTML = html;
      body.appendChild(el);
    };
    if (conCant)
      aviso("✨ Elige opciones y usa + / − para la cantidad de cada una.");
    else if (multiple) aviso("✨ Puedes elegir <b>varias opciones</b>.");
    else if (!obligatoria) aviso("✨ Estas opciones son opcionales.");

    p.condiciones.forEach((cond) => {
      const grupo = document.createElement("div");
      grupo.className = "np-opt-group";
      const label = document.createElement("div");
      label.className = "np-opt-label";
      label.textContent = multiple
        ? `${cond.nombre} (elige varias)`
        : cond.nombre;
      grupo.appendChild(label);

      if (conCant) {
        const sel = this._seleccion;
        if (
          !sel[cond.nombre] ||
          typeof sel[cond.nombre] !== "object" ||
          Array.isArray(sel[cond.nombre])
        )
          sel[cond.nombre] = {};
        cond.opciones.forEach((op) => {
          const row = document.createElement("div");
          row.style.cssText =
            "display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 10px;border-radius:10px;background:rgba(255,255,255,.03);border:1px solid var(--line);margin-bottom:6px;";
          const info = document.createElement("span");
          info.style.fontSize = "12.5px";
          info.textContent = op.costoAdicional
            ? `${op.nombre} (+S/ ${op.costoAdicional.toFixed(2)} c/u)`
            : op.nombre;
          const stepper = document.createElement("div");
          stepper.style.cssText = "display:flex;align-items:center;gap:8px;";
          const set = (n) => {
            if (typeof op.stock === "number" && n > op.stock)
              return showToast(
                `⚠️ Solo quedan ${op.stock} de "${op.nombre}"`,
                true,
              );
            if (n <= 0) delete sel[cond.nombre][op.nombre];
            else sel[cond.nombre][op.nombre] = n;
            paint();
            this._refrescarOpciones();
          };
          const paint = () => {
            const c = sel[cond.nombre][op.nombre] || 0;
            stepper.innerHTML = "";
            const mk = (t, fn) => {
              const b = document.createElement("button");
              b.type = "button";
              b.className = "npc-ico";
              b.textContent = t;
              b.onclick = fn;
              return b;
            };
            if (c === 0) {
              const a = document.createElement("button");
              a.type = "button";
              a.className = "np-add-btn";
              a.style.cssText = "width:auto;padding:5px 10px;";
              a.textContent = "Agregar";
              a.onclick = () => set(1);
              stepper.appendChild(a);
            } else {
              const n = document.createElement("span");
              n.style.cssText =
                "min-width:16px;text-align:center;font-weight:800;font-size:13px;";
              n.textContent = c;
              stepper.append(
                mk("−", () => set(c - 1)),
                n,
                mk("+", () => set(c + 1)),
              );
            }
          };
          paint();
          row.append(info, stepper);
          grupo.appendChild(row);
        });
      } else {
        const fila = document.createElement("div");
        fila.className = "np-opt-row";
        if (
          !multiple &&
          !this._seleccion[cond.nombre] &&
          (obligatoria || editKey) &&
          cond.opciones.length
        )
          this._seleccion[cond.nombre] = cond.opciones[0].nombre;

        cond.opciones.forEach((op) => {
          const btn = document.createElement("button");
          btn.type = "button";
          const activa = () =>
            multiple
              ? entradasDeOpcion(this._seleccion[cond.nombre]).some(
                  ([n]) => n === op.nombre,
                )
              : this._seleccion[cond.nombre] === op.nombre;
          btn.className = "np-opt-btn" + (activa() ? " active" : "");
          btn.textContent =
            (op.costoAdicional
              ? `${op.nombre} (+S/ ${op.costoAdicional.toFixed(2)})`
              : op.nombre) +
            (typeof op.stock === "number" ? ` · Quedan ${op.stock}` : "");
          btn.onclick = () => {
            if (multiple) {
              const arr = [
                ...entradasDeOpcion(this._seleccion[cond.nombre]).map(
                  ([n]) => n,
                ),
              ];
              const i = arr.indexOf(op.nombre);
              if (i >= 0) arr.splice(i, 1);
              else arr.push(op.nombre);
              if (arr.length) this._seleccion[cond.nombre] = arr;
              else delete this._seleccion[cond.nombre];
              btn.classList.toggle("active", i < 0);
            } else {
              const ya = this._seleccion[cond.nombre] === op.nombre;
              fila
                .querySelectorAll(".np-opt-btn")
                .forEach((b) => b.classList.remove("active"));
              if (!obligatoria && ya) delete this._seleccion[cond.nombre];
              else {
                this._seleccion[cond.nombre] = op.nombre;
                btn.classList.add("active");
              }
            }
            this._refrescarOpciones();
          };
          fila.appendChild(btn);
        });
        grupo.appendChild(fila);
      }
      body.appendChild(grupo);
    });

    if (multiple) {
      const res = document.createElement("div");
      res.id = "npOptResumen";
      res.style.cssText =
        "border-radius:14px;padding:12px 14px;background:rgba(255,255,255,.04);border:1px solid var(--line);font-size:12.5px;line-height:1.6;";
      body.appendChild(res);
    }
    this._refrescarOpciones();
    document.getElementById("npOptOverlay").classList.add("show");
  },

  _refrescarOpciones() {
    const p = this._prodOpc;
    if (!p) return;
    const btn = document.getElementById("npOptConfirm");
    btn.textContent = `${this._editKey ? "Guardar cambios" : "Agregar al pedido"} · ${fmtMoney(this.calcPrecioFinal(p, this._seleccion))}`;
    btn.disabled =
      p.variantesObligatoria !== false &&
      p.condiciones.some(
        (c) => !entradasDeOpcion(this._seleccion[c.nombre]).length,
      );

    const res = document.getElementById("npOptResumen");
    if (!res) return;
    const filas = [];
    p.condiciones.forEach((cond) =>
      entradasDeOpcion(this._seleccion[cond.nombre]).forEach(([n, c]) => {
        const op = cond.opciones.find((o) => o.nombre === n);
        const extra = op?.costoAdicional
          ? `+${fmtMoney(op.costoAdicional * c)}`
          : "Incluido";
        filas.push(
          `<div style="display:flex;justify-content:space-between;"><span>• ${escapeHtml(cond.nombre)}: ${escapeHtml(n)}${c > 1 ? " x" + c : ""}</span><span style="color:var(--ink-dim);">${extra}</span></div>`,
        );
      }),
    );
    res.innerHTML = `<div style="display:flex;justify-content:space-between;"><span>Precio base</span><span>${fmtMoney(p.precio)}</span></div>
      ${filas.join("") || `<div style="color:var(--ink-dim);">Aún no marcaste ninguna opción.</div>`}
      <div style="display:flex;justify-content:space-between;font-weight:800;margin-top:8px;padding-top:8px;border-top:1px solid var(--line);"><span>Precio final (c/u)</span><span>${fmtMoney(this.calcPrecioFinal(p, this._seleccion))}</span></div>`;
  },

  confirmarOpciones() {
    if (!this._prodOpc) return;
    const p = this._prodOpc;
    const seleccion = JSON.parse(JSON.stringify(this._seleccion));
    Object.keys(seleccion).forEach((k) => {
      if (!entradasDeOpcion(seleccion[k]).length) delete seleccion[k];
    });

    if (
      p.variantesObligatoria !== false &&
      p.condiciones.some((c) => !entradasDeOpcion(seleccion[c.nombre]).length)
    )
      return showToast("Elige una opción en cada campo", true);

    if (this._editKey) {
      const entry = this.carrito.get(this._editKey);
      const newKey = this.cartKeyFor(p.id, seleccion);
      const existente = this.carrito.get(newKey);
      const cantidadFinal =
        (existente && newKey !== this._editKey ? existente.cantidad : 0) +
        entry.cantidad;
      const disp = this.getStockDisponible(p, seleccion);
      if (typeof disp === "number" && cantidadFinal > disp)
        return showToast(
          `⚠️ No hay stock suficiente de esa variante (quedan ${disp})`,
          true,
        );

      this.carrito.delete(this._editKey);
      if (existente && newKey !== this._editKey)
        existente.cantidad += entry.cantidad;
      else {
        const d = descuentoVigente(p.descuento);
        this.carrito.set(newKey, {
          ...p,
          precio: this.calcPrecioFinal(p, seleccion),
          precioOriginal: d ? p.precio : null,
          descuentoPorcentaje: d ? d.porcentaje : null,
          cantidad: entry.cantidad,
          cartKey: newKey,
          seleccion,
        });
      }
    } else {
      this.add(p.id, seleccion);
    }
    this.cerrarOpciones();
    this.updateCardQty(p.id);
    this.renderCarrito();
  },
};
