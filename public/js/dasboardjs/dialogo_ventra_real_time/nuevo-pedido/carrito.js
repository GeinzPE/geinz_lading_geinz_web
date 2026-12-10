import { escapeHtml, fmtMoney, showToast, totalLinea } from "../nucleo/utilidades.js";
import { descuentoVigente, seleccionATexto } from "./ofertas.js";

function textoLinea(it) {
  const base = `${it.cantidad} × ${fmtMoney(it.precio)}`;
  const t = totalLinea(it);
  return +(t).toFixed(2) !== +(it.cantidad * it.precio).toFixed(2) && it.pack
    ? `${base} · pack ${it.pack.cantidad} por ${fmtMoney(it.pack.precio)}`
    : base;
}

export const NP_CARRITO = {
  add(id, seleccion = null) {
    const p = this.productosPorId.get(id);
    if (!p) return;
    if (p.agotado) {
      showToast(`⚠️ "${p.nombre}" está agotado`, true);
      return;
    }
    if (p.esOfertaTiempo && p.expiraEn && Date.now() >= p.expiraEn) {
      showToast("⏰ Esta oferta ya expiró", true);
      return;
    }
    if (!seleccion && p.condiciones?.length) return this.abrirOpciones(p);

    const key = this.cartKeyFor(id, seleccion);
    const entry = this.carrito.get(key);
    const cantActual = entry?.cantidad || 0;
    const disponible = this.getStockDisponible(p, seleccion);
    if (typeof disponible === "number" && cantActual >= disponible) {
      showToast(
        `⚠️ No queda más stock${seleccion ? " de esta variante" : ""} de "${p.nombre}" (quedan ${disponible})`,
        true,
      );
      return;
    }
    if (entry) entry.cantidad += 1;
    else {
      const d = descuentoVigente(p.descuento);
      this.carrito.set(key, {
        ...p,
        precio: this.calcPrecioFinal(p, seleccion),
        precioOriginal: d ? p.precio : null,
        descuentoPorcentaje: d ? d.porcentaje : null,
        cantidad: 1,
        cartKey: key,
        seleccion: seleccion || null,
      });
    }
    this.updateCardQty(id);
    this.renderCarrito();
  },

  remove(key) {
    const entry = this.carrito.get(key);
    if (!entry) return;
    entry.cantidad -= 1;
    const id = entry.id;
    if (entry.cantidad <= 0) this.carrito.delete(key);
    this.updateCardQty(id);
    this.renderCarrito();
  },
  addByKey(key) {
    const entry = this.carrito.get(key);
    if (!entry) return;
    const p = this.productosPorId.get(entry.id);
    const disponible = p ? this.getStockDisponible(p, entry.seleccion) : null;
    if (typeof disponible === "number" && entry.cantidad >= disponible) {
      showToast(
        `⚠️ No queda más stock${entry.seleccion ? " de esta variante" : ""} de "${entry.nombre}" (quedan ${disponible})`,
        true,
      );
      return;
    }
    entry.cantidad += 1;
    this.updateCardQty(entry.id);
    this.renderCarrito();
  },
  removeByKey(key) {
    const entry = this.carrito.get(key);
    if (!entry) return;
    entry.cantidad -= 1;
    const id = entry.id;
    if (entry.cantidad <= 0) this.carrito.delete(key);
    this.updateCardQty(id);
    this.renderCarrito();
  },

  eliminarByKey(key) {
    const entry = this.carrito.get(key);
    if (!entry) return;
    const id = entry.id;
    this.carrito.delete(key);
    this.updateCardQty(id);
    this.renderCarrito();
  },

  // Monto de delivery (0 si el check está apagado o el valor no es válido)
  getDelivery() {
    if (!document.getElementById("npDeliveryChk")?.checked) return 0;
    const v = parseFloat(document.getElementById("npDeliveryMonto")?.value);
    return Number.isFinite(v) && v > 0 ? +v.toFixed(2) : 0;
  },

  esDueno() {
    return !!document.getElementById("npDuenoChk")?.checked;
  },
  textoBoton() {
    return this.esDueno() ? "Registrar retiro del dueño" : "Registrar pedido";
  },

  renderCarrito() {
    const wrap = document.getElementById("npCartItems");
    const items = [...this.carrito.values()];
    const subtotal = items.reduce((s, i) => s + totalLinea(i), 0);
    const dueno = this.esDueno();
    const delivery = dueno ? 0 : this.getDelivery();
    const total = dueno ? 0 : subtotal + delivery;
    const subEl = document.getElementById("npCartSub");
    if (subEl) {
      subEl.style.display = items.length && (dueno || delivery > 0) ? "" : "none";
      subEl.innerHTML = dueno
        ? `<span>👑 Retiro del dueño · valor ${fmtMoney(subtotal)}</span><span>no se cobra</span>`
        : `<span>Productos ${fmtMoney(subtotal)} + 🛵 ${fmtMoney(delivery)}</span>`;
    }
    const btnOk = document.getElementById("npConfirmarBtn");
    if (btnOk && !btnOk.dataset.busy) btnOk.textContent = this.textoBoton();

    if (!items.length) {
      this.cartRowElements.clear();
      wrap.innerHTML = `<p style="font-size:12px;color:var(--ink-faint);text-align:center;padding:20px 0;">Toca productos para agregarlos</p>`;
      document.getElementById("npCartTotal").textContent = fmtMoney(0);
      document.getElementById("npConfirmarBtn").disabled = true;
      return;
    }

    // Si el panel estaba mostrando el mensaje "vacío", lo limpiamos antes de meter filas reales
    if (!this.cartRowElements.size && wrap.querySelector("p"))
      wrap.innerHTML = "";

    // Elimina filas de líneas que ya no existen en el carrito (se quitaron por trash o llegaron a 0)
    const keysActuales = new Set(items.map((it) => it.cartKey));
    this.cartRowElements.forEach((rowEl, key) => {
      if (!keysActuales.has(key)) {
        rowEl.remove();
        this.cartRowElements.delete(key);
      }
    });

    items.forEach((it, idx) => {
      const key = it.cartKey;
      const opcTxt = seleccionATexto(it.seleccion);
      const thumb = it.imagen
        ? `<img src="${it.imagen}" alt="" onerror="this.onerror=null;this.src='../img/logo geinz.png';">`
        : `<div class="npc-thumb-ph"><img src="../img/logo geinz.png" alt="" style="width:60%;height:60%;object-fit:contain;"></div>`;

      let row = this.cartRowElements.get(key);

      if (!row) {
        // Fila nueva: se crea UNA sola vez (con su <img>). Después solo se actualiza texto/cantidad.
        row = document.createElement("div");
        row.className = "np-cart-row";
        row.innerHTML = `
        <div class="npc-thumb">${thumb}</div>
        <div class="npc-name">
            <span class="n npc-nombre">${escapeHtml(it.nombre)}</span>
            ${it.categoria ? `<span class="p npc-cat">${escapeHtml(it.categoria)}</span>` : ""}
            <span class="p npc-opciones"${opcTxt ? "" : ' style="display:none"'}>${escapeHtml(opcTxt)}</span>
            <span class="p npc-linea">${textoLinea(it)}</span>
        </div>
        <div class="npc-right">
            <div class="npc-icons">
                <button type="button" class="npc-ico" data-cart-plus="${key}" title="Sumar 1">+</button>
                <button type="button" class="npc-ico" data-cart-minus="${key}" title="Restar 1">−</button>
                <button type="button" class="npc-ico danger" data-cart-trash="${key}" title="Quitar del carrito">🗑</button>
            </div>
            <span class="npc-subtotal">${fmtMoney(totalLinea(it))}</span>
          ${it.condiciones?.length ? `<button type="button" class="npc-edit" data-cart-edit="${key}" data-cart-edit-id="${it.id}" title="Cambiar opciones">✎ Editar</button>` : ""}
        </div>
      `;
        wrap.appendChild(row);
        this.cartRowElements.set(key, row);
      } else {
        // Fila ya existía: solo se actualiza texto/cantidad/subtotal, el <img> NUNCA se toca (evita el parpadeo)
        row.querySelector(".npc-linea").textContent =
          textoLinea(it);
        row.querySelector(".npc-subtotal").textContent = fmtMoney(
          totalLinea(it),
        );
      }

      // Mantiene el orden del carrito igual al orden de inserción/actualización
      if (wrap.children[idx] !== row)
        wrap.insertBefore(row, wrap.children[idx] || null);
    });

    document.getElementById("npCartTotal").textContent = fmtMoney(total);
    document.getElementById("npConfirmarBtn").disabled = items.length === 0;
  },
};
