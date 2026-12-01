// Carrito de Perfil  (líneas 1595-1712 del original)
import { tiendaSubCol, tiendaSubDoc } from "../../rutas/rutas.js";
import { serverTimestamp, onSnapshot, deleteDoc, setDoc, updateDoc } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import "./06-categorias.js"; // fija el orden de carga
import { localidad, tiendaId } from "./01-rendimiento-css-anti-lag-y-anti-parpadeo.js";
import { toast } from "./04-super-avanzado-costo-por-variante.js";
import { programarFiltro } from "./13-render-categoria-shell.js";
import { ico } from "./00-iconos.js";
/* ---------------- Carrito de Perfil ---------------- */
const CARRITO_PERFIL_MAX = 20;

let carritoPerfilActual = [];

const perfilCol = () =>
  tiendaSubCol(localidad, "tiendas", tiendaId, "productos_perfil_carrito");

const perfilDoc = (id) =>
  tiendaSubDoc(localidad, "tiendas", tiendaId, "productos_perfil_carrito", id);

// Copia pública del producto: lleva variantes, fotos y precio. NO lleva recetas ni costos.
function datosParaPerfil(categoriaId, productoId, d) {
  const limpiarOp = (o) => ({
    exclusiva: o.exclusiva === true,
    todas: o.todas === true,
    nombre: o.nombre,
    descripcion: o.descripcion || "",
    imagen: o.imagen ? { url: o.imagen.url } : null,
    activo: !!o.activo,
    costoAdicional: Number(o.costoAdicional) || 0,
    stock: typeof o.stock === "number" ? o.stock : null,
  });
  return {
    productoId,
    categoriaId,
    nombre: d.nombre || "",
    caso: d.caso || "tal_cual",
    descripcion: d.descripcion || "",
    precio: Number(d.precio) || 0,
    imagenes: (d.imagenes || []).map((i) => ({ url: i.url })),
    imagenUrl: d.imagenes?.[0]?.url || null,
    condiciones: (d.condiciones || []).map((c) => ({
      nombre: c.nombre,
      tipo: c.tipo === "multiple" ? "multiple" : "unica",
      obligatoria: c.obligatoria !== false,
      conCantidad: c.conCantidad === true,
      max: Number(c.max) > 0 ? Number(c.max) : null,
      opciones: (c.opciones || []).map(limpiarOp),
    })),
    sugerencias: Array.isArray(d.sugerencias) ? d.sugerencias : [],
    descuento: d.descuento || null,
    stock: typeof d.stock === "number" ? d.stock : null,
    produccion: typeof d.produccion === "number" ? d.produccion : null,
    disponible: d.disponible !== false,
    actualizadoEn: serverTimestamp(),
  };
}

onSnapshot(perfilCol(), (snap) => {
  carritoPerfilActual = snap.docs.map((d) => ({
    productoId: d.id,
    ...d.data(),
  }));
  actualizarBotonesCarritoPerfil();
});

function actualizarBotonesCarritoPerfil() {
  document.querySelectorAll("[data-carrito-perfil-btn]").forEach((btn) => {
    const enCarrito = carritoPerfilActual.some(
      (p) => p.productoId === btn.dataset.productoId,
    );
    btn.classList.toggle("en-carrito", enCarrito);
    btn.title = enCarrito
      ? "Quitar del carrito de perfil"
      : "Agregar al carrito de perfil";
    const card = btn.closest(".producto-card");
    if (card) {
      card.dataset.carrito = enCarrito ? "true" : "false";
      card.classList.toggle("en-carrito-card", enCarrito);
      const badge = card.querySelector(".prod-carrito-badge");
      if (badge) badge.style.display = enCarrito ? "flex" : "none";
    }
  });
  programarFiltro(); // antes: aplicarFiltroYMetricas();
}

async function toggleProductoEnCarritoPerfil(categoriaId, productoId, data) {
  const yaExiste = carritoPerfilActual.some((p) => p.productoId === productoId);
  try {
    if (yaExiste) {
      await deleteDoc(perfilDoc(productoId));
      toast("Quitado del carrito de perfil.");
    } else {
      if (carritoPerfilActual.length >= CARRITO_PERFIL_MAX) {
        toast(
          `Máximo ${CARRITO_PERFIL_MAX} productos en el carrito de perfil.`,
          "error",
        );
        return;
      }
      await setDoc(
        perfilDoc(productoId),
        datosParaPerfil(categoriaId, productoId, data),
      );
      toast("Agregado al carrito de perfil.");
    }
  } catch (err) {
    console.error(err);
    toast("No se pudo actualizar el carrito de perfil.", "error");
  }
}

async function sincronizarProductoEnCarritoPerfil(productoId, categoriaId, d) {
  if (!carritoPerfilActual.some((p) => p.productoId === productoId)) return;
  await setDoc(
    perfilDoc(productoId),
    datosParaPerfil(categoriaId, productoId, d),
    { merge: true },
  );
}

function parchePerfil(productoId, campos) {
  if (!carritoPerfilActual.some((p) => p.productoId === productoId)) return;
  updateDoc(perfilDoc(productoId), campos).catch(() => {});
}

async function quitarProductoDeCarritoPerfilSiExiste(productoId) {
  if (!carritoPerfilActual.some((p) => p.productoId === productoId)) return;
  await deleteDoc(perfilDoc(productoId));
}

export { carritoPerfilActual, parchePerfil, quitarProductoDeCarritoPerfilSiExiste, sincronizarProductoEnCarritoPerfil, toggleProductoEnCarritoPerfil };
