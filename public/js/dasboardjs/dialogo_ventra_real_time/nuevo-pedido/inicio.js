import { abrirEmparejar } from "../dialogos/escaner-celular.js";
import { abrirCamara } from "./escaner-camara-usb.js";

export const NP_INICIO = {
  async init() {
    await this.cargarCatalogo();

    if (this.listenersListos) return; // evita re-registrar listeners
    this.listenersListos = true;
    this.cargarAdicionales();
    const inp = document.getElementById("npSearchInput");

    const clr = document.getElementById("npClearSearch");
    const limpiar = () => {
      if (inp) inp.value = "";
      this.filtroTexto = "";
      if (clr) clr.style.display = "none";
      this.renderGrid();
    };
    inp?.addEventListener("input", (e) => {
      if (clr) clr.style.display = e.target.value ? "flex" : "none";
      const v = e.target.value;
      clearTimeout(this._tBusca);
      this._tBusca = setTimeout(() => {
        if (inp.value !== v) return;
        this.filtroTexto = this.normalizeText(v);
        this.renderGrid();
      }, 180);
      if (clr) clr.style.display = e.target.value ? "flex" : "none";
      this.renderGrid();
    });
    inp?.addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      const v = inp.value.trim();
      const esCodigo = /^\d{6,}$/.test(v); // código de barras
      const esId = this.productosPorId.has(v) || /^[A-Za-z0-9_-]{15,}$/.test(v); // ID
      if (esCodigo || esId) {
        e.preventDefault();
        this.procesarCodigo(v).then((ok) => ok && limpiar());
      }
    });
    clr?.addEventListener("click", () => {
      limpiar();
      inp?.focus();
    });

    document
      .getElementById("npScanCamBtn")
      ?.addEventListener("click", abrirCamara);
    document
      .getElementById("npScanPhoneBtn")
      ?.addEventListener("click", abrirEmparejar);
    document
      .getElementById("npRefreshBtn")
      ?.addEventListener("click", () => this.refrescar());
    document
      .getElementById("npConfirmarBtn")
      ?.addEventListener("click", () => this.confirmar());

    document.getElementById("npGrid")?.addEventListener("click", (e) => {
      const c = e.target.closest(".np-card");
      if (c) this.abrirDetalle(c.dataset.id);
    });

    this.renderMetodosPago();
    document.getElementById("npPagoRow")?.addEventListener("click", (e) => {
      const btn = e.target.closest(".np-pago-btn");
      if (!btn) return;
      this.metodoPago = btn.dataset.pago;
      document
        .querySelectorAll("#npPagoRow .np-pago-btn")
        .forEach((b) => b.classList.toggle("active", b === btn));
    });

    document.getElementById("npCartItems")?.addEventListener("click", (e) => {
      const plusBtn = e.target.closest("[data-cart-plus]");
      const minusBtn = e.target.closest("[data-cart-minus]");
      const trashBtn = e.target.closest("[data-cart-trash]");
      const editBtn = e.target.closest("[data-cart-edit]");
      if (plusBtn) this.addByKey(plusBtn.dataset.cartPlus);
      else if (minusBtn) this.removeByKey(minusBtn.dataset.cartMinus);
      else if (trashBtn) this.eliminarByKey(trashBtn.dataset.cartTrash);
      else if (editBtn) {
        const key = editBtn.dataset.cartEdit;
        const entry = this.carrito.get(key);
        const p = this.productosPorId.get(editBtn.dataset.cartEditId);
        if (entry && p) {
          this.abrirDetalle(p.id);
          this._det.editKey = key;
          this._det.sel = JSON.parse(JSON.stringify(entry.seleccion || {}));
          this.refrescarDetalle();
        }
      }
    });
  },
};
