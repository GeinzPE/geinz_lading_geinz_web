import { abrirEmparejar } from "../dialogos/escaner-celular.js";
import { abrirCamara } from "./escaner-camara-usb.js";
import { abrirQrPago, enlazarQrPago } from "../dialogos/qr-pago.js";
import { iniciarVentaAtrasada } from "./venta-atrasada.js";

export const NP_INICIO = {
  async init() {
    // Delivery: se enlaza ANTES de cargar el catálogo para que la suma sea inmediata
    if (!this._dlvListo) {
      this._dlvListo = true;
      const chkDlv = document.getElementById("npDeliveryChk");
      const montoDlv = document.getElementById("npDeliveryMonto");
      const campo = document.getElementById("npDeliveryField");
      const refrescar = () => this.renderCarrito();
      chkDlv?.addEventListener("change", () => {
        if (campo) campo.style.display = chkDlv.checked ? "" : "none";
        if (chkDlv.checked) montoDlv?.focus();
        else if (montoDlv) montoDlv.value = "";
        refrescar();
      });
      ["input", "keyup", "change"].forEach((ev) =>
        montoDlv?.addEventListener(ev, refrescar),
      );
    }
    // Venta al dueño: sin cobro, así que se apagan delivery, comprobante y método de pago
    this.aplicarModoDueno = () => {
      const on = this.esDueno();
      if (on) {
        const d = document.getElementById("npDeliveryChk");
        const m = document.getElementById("npDeliveryMonto");
        const c = document.getElementById("npEmitirComprobante");
        if (d) d.checked = false;
        if (m) m.value = "";
        if (c) c.checked = false;
        const campo = document.getElementById("npDeliveryField");
        if (campo) campo.style.display = "none";
      }
      ["npDeliveryBox", "npCompBox", "npPagoRow"].forEach((id) =>
        document.getElementById(id)?.classList.toggle("is-off", on),
      );
      this.renderCarrito();
    };
    if (!this._duenoListo) {
      this._duenoListo = true;
      document
        .getElementById("npDuenoChk")
        ?.addEventListener("change", () => this.aplicarModoDueno());
    }
    await this.cargarCatalogo();

    if (this.listenersListos) return; // evita re-registrar listeners
    this.listenersListos = true;
    iniciarVentaAtrasada(this);
    this.cargarAdicionales();

    // ── Buscador ──
    const inp = document.getElementById("npSearchInput");
    const clr = document.getElementById("npClearSearch");
    const limpiar = () => {
      if (inp) inp.value = "";
      this.filtroTexto = "";
      if (clr) clr.style.display = "none";
      this.renderGrid();
    };
    inp?.addEventListener("input", (e) => {
      const v = e.target.value;
      if (clr) clr.style.display = v ? "flex" : "none";
      clearTimeout(this._tBusca);
      this._tBusca = setTimeout(() => {
        if (inp.value !== v) return;
        this.filtroTexto = this.normalizeText(v);
        this.renderGrid();
      }, 180);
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

    // ── Botones de arriba ──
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
      ?.addEventListener("click", () =>
        this.confirmar(
          null,
          !!document.getElementById("npEmitirComprobante")?.checked,
        ),
      );

    // ── Catálogo ──
    document.getElementById("npGrid")?.addEventListener("click", (e) => {
      const c = e.target.closest(".np-card");
      if (c) this.abrirDetalle(c.dataset.id);
    });

    // ── Métodos de pago (+ QR de Yape / Plin / Agora) ──
    this.renderMetodosPago();
    const rowPago = document.getElementById("npPagoRow");
    const seleccionarPago = (btn) => {
      this.metodoPago = btn.dataset.pago;
      rowPago
        ?.querySelectorAll(".np-pago-btn")
        .forEach((b) => b.classList.toggle("active", b === btn));
    };
    rowPago?.addEventListener("click", (e) => {
      const btn = e.target.closest(".np-pago-btn");
      if (!btn) return;
      seleccionarPago(btn);
      // tocó los tres puntitos → muestra el QR y el número
      if (e.target.closest("[data-qr-pago]")) abrirQrPago(btn.dataset.clave);
    });
    // mantener presionado el botón → también muestra el QR
    enlazarQrPago(rowPago, seleccionarPago);

    // ── Carrito ──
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