import { db } from "../../../db/db.js";
import { tiendaSubCol, tiendaSubDoc } from "../../../rutas/rutas.js";
import { APP } from "../nucleo/estado.js";
import { imprimirComprobantePedido } from "../nucleo/negocio.js";
import { datosVendedor } from "../nucleo/sesion.js";
import { entradasDeOpcion, showToast, totalLinea } from "../nucleo/utilidades.js";
import {
  notificarStockAgotado,
  playStockAgotadoAlarm,
} from "../sonidos/sonidos.js";
import {
  Timestamp,
  addDoc,
  runTransaction,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { escribirEnTx, filasPorDiferencia } from "../../../sesion/libro_stock.js";

export const NP_COBRO = {
  async verificarYDescontarStock(items, factor = 1) {
    const reales = items.filter((it) => !it.esPromo && !it.esAdicional);
    const agotados = [];
    if (!reales.length) return { ok: true, agotados };

    const refs = new Map();
    reales.forEach((it) => {
      if (!refs.has(it.id))
        refs.set(
          it.id,
          tiendaSubDoc(
            APP.localidad,
            "tiendas",
            APP.tiendaId,
            "productos",
            it.categoria,
            it.categoria,
            it.id,
          ),
        );
    });

    try {
      await runTransaction(db, async (tx) => {
        agotados.length = 0; // por si la transacción se reintenta
        const snaps = new Map();
        for (const [id, ref] of refs) {
          const s = await tx.get(ref);
          if (s.exists()) snaps.set(id, s);
        }
        const act = new Map();

        for (const it of reales) {
          const snap = snaps.get(it.id);
          if (!snap) continue;
          const dn = act.get(it.id) || { ...snap.data() };

          // ── Variantes ──
          if (it.seleccion && Array.isArray(dn.condiciones)) {
            const conds = dn.condiciones.map((c) => ({
              ...c,
              opciones: (c.opciones || []).map((o) => ({ ...o })),
            }));
            for (const cond of conds) {
              for (const [nombreOp, cant] of entradasDeOpcion(
                it.seleccion[cond.nombre],
              )) {
                const op = cond.opciones.find((o) => o.nombre === nombreOp);
                if (!op || typeof op.stock !== "number") continue;
                const delta = cant * it.cantidad;
                if (factor === 1) {
                  if (op.stock < delta)
                    throw {
                      motivo: "sin_stock",
                      nombre: it.nombre,
                      disponible: op.stock,
                      detalle: nombreOp,
                    };
                  op.stock -= delta;
                  if (op.stock <= 0) {
                    op.activo = false;
                    agotados.push({
                      nombre: `${dn.nombre || it.nombre} (${op.nombre})`,
                    });
                  }
                } else {
                  if (op.stock <= 0) op.activo = true;
                  op.stock += delta;
                }
              }
            }
            dn.condiciones = conds;
          }

          // ── Stock general del producto ──
          if (typeof dn.stock === "number") {
            if (factor === 1) {
              if (dn.stock < it.cantidad)
                throw {
                  motivo: "sin_stock",
                  nombre: it.nombre,
                  disponible: dn.stock,
                };
              dn.stock -= it.cantidad;
              if (dn.stock <= 0) {
                if (dn.autoDesactivar) dn.disponible = false;
                agotados.push({ nombre: dn.nombre || it.nombre });
              }
            } else {
              if (dn.stock <= 0 && dn.autoDesactivar) dn.disponible = true;
              dn.stock += it.cantidad;
            }
          }
          act.set(it.id, dn);
        }
        const ctxLibro = { localidad: APP.localidad, tiendaId: APP.tiendaId };
        for (const [id, dn] of act) {
          tx.set(refs.get(id), dn, { merge: true });
          // Libro de movimientos (misma transacción que cambia el stock)
          const it0 = reales.find((x) => x.id === id);
          escribirEnTx(
            tx,
            ctxLibro,
            filasPorDiferencia(ctxLibro, snaps.get(id).data(), dn, {
              tipo: factor === 1 ? "venta_mostrador" : "anulacion",
              productoId: id,
              categoriaId: it0?.categoria,
              producto: it0?.nombre,
              motivo: factor === 1 ? (this.esDueno() ? "Retiro del dueño" : "Venta en mostrador") : "Se devolvió el stock",
            }),
          );
        }
      });
      return { ok: true, agotados };
    } catch (err) {
      if (err?.motivo === "sin_stock") return { ok: false, ...err };
      console.error("Error ajustando stock (Nuevo pedido):", err);
      return { ok: false, motivo: "error_generico" };
    }
  },

  /* Refleja el descuento en el catálogo local para que la pantalla no muestre stock viejo */
  sincronizarStockLocal(items) {
    items.forEach((it) => {
      if (it.esPromo) return;
      const p = this.productosPorId.get(it.id);
      if (!p) return;

      if (typeof p.stock === "number")
        p.stock = Math.max(0, p.stock - it.cantidad);

      if (it.seleccion && p.condiciones?.length) {
        p.condiciones = p.condiciones
          .map((cond) => ({
            ...cond,
            opciones: cond.opciones
              .map((op) => {
                const hit = entradasDeOpcion(it.seleccion[cond.nombre]).find(
                  ([n]) => n === op.nombre,
                );
                if (!hit || typeof op.stock !== "number") return op;
                return {
                  ...op,
                  stock: Math.max(0, op.stock - hit[1] * it.cantidad),
                };
              })
              .filter((op) => typeof op.stock !== "number" || op.stock > 0),
          }))
          .filter((c) => c.opciones.length);
        if (!p.condiciones.length) p.agotado = true; // se quedó sin ninguna variante
      }

      // Repinta solo la tarjeta de este producto (en su mismo lugar)
      const viejo = this.cardEls.get(p.id);
      if (viejo) {
        const nuevo = this.crearCard(p);
        viejo.replaceWith(nuevo);
        this.cardEls.set(p.id, nuevo);
      }
    });
    this.renderGrid();
  },
  // fechaVenta: solo para ventas de otra fecha (sin ella, es una venta de ahora)
  async confirmar(fechaVenta = null, imprimir = true) {
    const items = [...this.carrito.values()];
    if (!items.length) return false;
    const nombre =
      document.getElementById("npClienteNombre").value.trim() ||
      (this.esDueno() ? "Dueño" : "Cliente en mostrador");
    const dueno = this.esDueno();
    const delivery = dueno ? 0 : this.getDelivery();
    const valorItems = items.reduce((s, i) => s + totalLinea(i), 0);
    const total = dueno ? 0 : valorItems + delivery;
    const now = fechaVenta || new Date();
    const btn = document.getElementById("npConfirmarBtn");
    btn.disabled = true;
    btn.dataset.busy = "1";
    btn.textContent = "Verificando stock…";

    // Valida y descuenta stock ANTES de registrar el pedido
    const stockCheck = await this.verificarYDescontarStock(items);
    if (!stockCheck.ok) {
      btn.disabled = false;
      delete btn.dataset.busy;
      btn.textContent = this.textoBoton();
      showToast(
        stockCheck.motivo === "sin_stock"
          ? `⚠️ "${stockCheck.nombre}" no tiene stock suficiente (quedan ${stockCheck.disponible}${stockCheck.detalle ? " de " + stockCheck.detalle : ""})`
          : "⚠️ No se pudo verificar el stock",
        true,
      );
      return false;
    }

    btn.textContent = "Registrando…";

    try {
      const pedidosRef = tiendaSubCol(
        APP.localidad,
        "tiendas",
        APP.tiendaId,
        "pedidos",
      );
      const payload = {
        estado: "entregado",
        stock_descontado: true, // ya lo descontamos arriba, cambiarEstado no lo vuelve a tocar
        ...datosVendedor(),
        fecha: now.toLocaleDateString("es-PE", { timeZone: "America/Lima" }),
        hora: now.toLocaleTimeString("es-PE", {
          hour: "2-digit",
          minute: "2-digit",
          timeZone: "America/Lima",
        }),
        timestamp: fechaVenta ? Timestamp.fromDate(fechaVenta) : serverTimestamp(),
        ...(fechaVenta && {
          registro_atrasado: true,
          registrado_en: serverTimestamp(),
        }),
        cliente: {
          nombre,
          tipo_entrega: dueno ? "Consumo del dueño" : "Venta directa",
          direccion: "",
        },
        pago: { metodo: dueno ? "Venta al dueño" : this.metodoPago, vuelto: "" },
        ...(dueno && { venta_dueno: true, valor_referencial: +valorItems.toFixed(2) }),
        nota: "",
        productos: items.map((it) => ({
          id: it.id,
          nombre: it.nombre,
          categoria: it.categoria,
          precio_unitario: it.precio,
          cantidad: it.cantidad,
          subtotal: totalLinea(it),
          imagen: it.imagen || "",
          opciones: it.seleccion || null,
          esPromo: it.esPromo || false,
          descuentoPorcentaje: it.descuentoPorcentaje || null,
        })),
        total_items: items.reduce((s, i) => s + i.cantidad, 0),
        ...(delivery > 0 && { delivery: { costo: delivery, gratis: false } }),
        total: +total.toFixed(2),
        negocio: {
          id: APP.tiendaId,
          nombre: APP.bizNombreGlobal,
          localidad: APP.localidad,
        },
      };
      const ref = await addDoc(pedidosRef, payload);

      // Comprobante automático (sin await: no bloquea el registro)
      if (imprimir && !dueno)
        imprimirComprobantePedido({
          ...payload,
          id: ref.id,
          timestamp: fechaVenta ? payload.timestamp : Timestamp.now(),
        });

      this.sincronizarStockLocal(items);
      if (stockCheck.agotados?.length) {
        playStockAgotadoAlarm();
        const nombres = stockCheck.agotados.map((a) => a.nombre).join(", ");
        showToast(`📦 Sin stock: ${nombres}`, true);
        notificarStockAgotado(nombres);
      } else {
        showToast(dueno ? "👑 Retiro del dueño registrado" : "✅ Pedido registrado");
      }

      this.carrito.clear();
      document.getElementById("npClienteNombre").value = "";
      // El comprobante se pide venta por venta: vuelve a quedar sin marcar
      const chkComp = document.getElementById("npEmitirComprobante");
      if (chkComp) chkComp.checked = false;
      const chkDueno = document.getElementById("npDuenoChk");
      if (chkDueno) {
        chkDueno.checked = false;
        this.aplicarModoDueno?.();
      }
      const chkDlv = document.getElementById("npDeliveryChk");
      const montoDlv = document.getElementById("npDeliveryMonto");
      if (chkDlv) chkDlv.checked = false;
      if (montoDlv) {
        montoDlv.value = "";
        document.getElementById("npDeliveryField").style.display = "none";
      }
      this.renderMetodosPago();
      this.renderGrid();
      this.renderCarrito();
      return true;
    } catch (err) {
      console.error("Error registrando pedido directo:", err);
      // El pedido no se guardó: devolvemos el stock que ya se había descontado
      await this.verificarYDescontarStock(items, -1);
      this.cargarCatalogo(true);
      showToast(
        "❌ No se pudo registrar el pedido, el stock se restauró",
        true,
      );
      return false;
    } finally {
      btn.disabled = !this.carrito.size;
      delete btn.dataset.busy;
      btn.textContent = this.textoBoton();
    }
  },
};