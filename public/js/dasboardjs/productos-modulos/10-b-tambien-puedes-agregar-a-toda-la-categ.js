// B) TAMBIÉN PUEDES AGREGAR A TODA LA CATEGORÍA  (líneas 2671-2751 del original)
import { getDocs, writeBatch } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { db } from "../../db/db.js";
import "./09-produccion-stock-en-produccion.js"; // fija el orden de carga
import { productosRef } from "./01-rendimiento-css-anti-lag-y-anti-parpadeo.js";
import { toast } from "./04-super-avanzado-costo-por-variante.js";
import { categoriasLista, closeOverlay, openOverlay } from "./05-codigo-numerico-escaner.js";
import { sincronizarProductoEnCarritoPerfil } from "./07-carrito-de-perfil.js";
import { chipCheck } from "./08-productos.js";
import { ico } from "./00-iconos.js";
/* ============ B) TAMBIÉN PUEDES AGREGAR A TODA LA CATEGORÍA ============ */
let sugMasivoCatId = null;

let sugMasivoSel = [];

function abrirModalSugMasivo(categoriaId, data) {
  sugMasivoCatId = categoriaId;
  sugMasivoSel = [];
  document.getElementById("sug-masivo-hint").textContent =
    `Se aplicará a todos los productos de "${data.nombre}".`;
  document.getElementById("sug-masivo-modo").value = "sumar";
  const chips = document.getElementById("sug-masivo-chips");
  chips.innerHTML = "";
  let hay = false;
  categoriasLista.forEach((nombre, id) => {
    if (id === categoriaId) return;
    hay = true;
    chips.appendChild(
      chipCheck(nombre, false, (v) => {
        sugMasivoSel = v
          ? [...new Set([...sugMasivoSel, id])]
          : sugMasivoSel.filter((x) => x !== id);
      }),
    );
  });
  if (!hay)
    chips.innerHTML = `<span class="text-[11px] italic text-purple-300/40">Crea otras secciones para poder sugerirlas.</span>`;
  openOverlay("overlay-sug-masivo");
}

document
  .getElementById("btn-guardar-sug-masivo")
  .addEventListener("click", async () => {
    if (!sugMasivoCatId) return;
    const catId = sugMasivoCatId;
    const modo = document.getElementById("sug-masivo-modo").value;
    if (modo === "sumar" && !sugMasivoSel.length)
      return toast("Marca al menos una sección.", "error");

    const btn = document.getElementById("btn-guardar-sug-masivo");
    const label = document.getElementById("btn-guardar-sug-masivo-label");
    const original = label.textContent;
    btn.disabled = true;
    label.innerHTML = '<span class="spinner"></span>';
    try {
      const snap = await getDocs(productosRef(catId));
      const cambios = snap.docs.map((d) => {
        const prev = Array.isArray(d.data().sugerencias)
          ? d.data().sugerencias
          : [];
        const nuevas =
          modo === "sumar"
            ? [...new Set([...prev, ...sugMasivoSel])]
            : [...sugMasivoSel];
        return { d, nuevas };
      });
      for (let i = 0; i < cambios.length; i += 400) {
        const batch = writeBatch(db);
        cambios
          .slice(i, i + 400)
          .forEach(({ d, nuevas }) =>
            batch.update(d.ref, { sugerencias: nuevas }),
          );
        await batch.commit();
      }
      await Promise.all(
        cambios.map(({ d, nuevas }) =>
          sincronizarProductoEnCarritoPerfil(d.id, catId, {
            ...d.data(),
            sugerencias: nuevas,
          }),
        ),
      );
      closeOverlay("overlay-sug-masivo");
      toast(`Sugerencias aplicadas a ${cambios.length} productos.`);
    } catch (err) {
      console.error(err);
      toast("No se pudo aplicar a todos.", "error");
    } finally {
      btn.disabled = false;
      label.textContent = original;
    }
  });

export { abrirModalSugMasivo };
