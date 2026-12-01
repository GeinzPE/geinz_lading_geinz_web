// Categorías  (líneas 1513-1592 del original)
import { doc, getDoc, setDoc, serverTimestamp, getDocs, writeBatch, deleteDoc } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { deleteObject, ref as storageRef } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-storage.js";
import { storage, db } from "../../db/db.js";
import "./05-codigo-numerico-escaner.js"; // fija el orden de carga
import { PLAN_PRODUCTOS, categoriasRef, productosRef } from "./01-rendimiento-css-anti-lag-y-anti-parpadeo.js";
import { toast } from "./04-super-avanzado-costo-por-variante.js";
import { categoriasLista, closeOverlay, openOverlay } from "./05-codigo-numerico-escaner.js";
import { ico } from "./00-iconos.js";
/* ---------------- Categorías ---------------- */
document
  .getElementById("btn-nueva-categoria")
  .addEventListener("click", () => openOverlay("overlay-categoria"));

document
  .getElementById("btn-nueva-categoria-empty")
  ?.addEventListener("click", () => openOverlay("overlay-categoria"));

const formProducto = document.getElementById("form-producto");

formProducto.noValidate = true;

formProducto.addEventListener(
  "invalid",
  (e) =>
    console.warn(
      "Campo inválido:",
      e.target.id || e.target.name,
      e.target.validationMessage,
    ),
  true,
);

document
  .getElementById("form-categoria")
  .addEventListener("submit", async (e) => {
    e.preventDefault();
    const input = document.getElementById("input-cat-nombre");
    const nombre = input.value.trim();
    if (!nombre) return;
    if (categoriasLista.size >= PLAN_PRODUCTOS.maxColecciones) {
      toast(
        `Tu plan permite máximo ${PLAN_PRODUCTOS.maxColecciones} categorías.`,
        "error",
      );
      return;
    }
    const btn = document.getElementById("btn-guardar-categoria");
    const label = document.getElementById("btn-guardar-categoria-label");
    const originalText = label.textContent;
    btn.disabled = true;
    label.innerHTML = '<span class="spinner"></span>';

    try {
      const catDocRef = doc(categoriasRef, nombre);
      const existente = await getDoc(catDocRef);
      if (existente.exists()) {
        toast(`Ya existe una categoría llamada "${nombre}".`, "error");
        return;
      }

      await setDoc(catDocRef, { nombre, createdAt: serverTimestamp() });
      input.value = "";
      closeOverlay("overlay-categoria");
      toast(`Categoría "${nombre}" añadida.`);
    } catch (err) {
      console.error(err);
      toast("No se pudo guardar la categoría.", "error");
    } finally {
      btn.disabled = false;
      label.textContent = originalText;
    }
  });

async function eliminarCategoria(categoriaId, nombre) {
  const prodSnap = await getDocs(productosRef(categoriaId));

  for (const prodDoc of prodSnap.docs) {
    const data = prodDoc.data();
    const imagenes = data.imagenes || [];
    await Promise.all(
      imagenes.map((img) =>
        deleteObject(storageRef(storage, img.path)).catch(() => {}),
      ),
    );
  }

  const batch = writeBatch(db);
  prodSnap.docs.forEach((d) => batch.delete(d.ref));
  await batch.commit();

  await deleteDoc(doc(categoriasRef, categoriaId));
  toast(`Categoría "${nombre}" eliminada.`);
}

export { eliminarCategoria };
