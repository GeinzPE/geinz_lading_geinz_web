// Adicionales (taper, bolsa, platos…)  (líneas 5135-5344 del original)
import { tiendaSubCol, tiendaSubDoc } from "../../rutas/rutas.js";
import { onSnapshot, query, orderBy, limit, deleteDoc, doc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { deleteObject, ref as storageRef } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-storage.js";
import { storage } from "../../db/db.js";
import "./17-horario-por-categoria.js"; // fija el orden de carga
import { ADIC_MAX, OPC_ADICIONAL, PLAN_PRODUCTOS, esRestaurante, localidad, subirImagenComprimida, tiendaId } from "./01-rendimiento-css-anti-lag-y-anti-parpadeo.js";
import { escR } from "./02-super-avanzado-receta-con-insumos.js";
import { toast } from "./04-super-avanzado-costo-por-variante.js";
import { askConfirm, closeOverlay, openOverlay } from "./05-codigo-numerico-escaner.js";
import { ico } from "./00-iconos.js";
/* ---------------- Adicionales (taper, bolsa, platos…) ---------------- */
let adicionalesMap = new Map();

let adicionalesUnsub = null;

let adEditId = null;

let adFile = null;

let adImgActual = null;

let adQuitarFoto = false;

let adicAbierto = false;

let adicCargado = false;

const adCol = () => tiendaSubCol(localidad, "tiendas", tiendaId, "adicionales");

const adDoc = (id) =>
  tiendaSubDoc(localidad, "tiendas", tiendaId, "adicionales", id);

const escAd = escR;

function actualizarVisibilidadAdicionales() {
  const sec = document.getElementById("adicionales-section");
  if (!sec) return;
  const ver = esRestaurante && PLAN_PRODUCTOS.adicionales;
  sec.classList.toggle("hidden", !ver);
  if (ver && tiendaId && !adicionalesUnsub) {
    adicionalesUnsub = onSnapshot(
      query(adCol(), orderBy("createdAt", "asc"), limit(100)),
      (snap) => {
        adicionalesMap.clear();
        snap.forEach((d) => adicionalesMap.set(d.id, d.data()));
        adicCargado = true;
        renderAdicionales();
      },
      (err) => console.error(err),
    );
  }
}

function renderAdicionales() {
  const list = document.getElementById("adic-list");
  const sub = document.getElementById("adic-sub");
  if (!list) return;
  if (sub)
    sub.textContent = Number.isFinite(ADIC_MAX)
      ? `${adicionalesMap.size} de ${ADIC_MAX} adicionales`
      : `${adicionalesMap.size} adicionales · ilimitados`;
  if (!adicCargado) {
    list.innerHTML = Array.from(
      { length: 3 },
      () => `<div class="sk" style="height:62px;border-radius:12px"></div>`,
    ).join("");
    return;
  }
  if (!adicionalesMap.size) {
    list.innerHTML = `<p class="text-purple-300/40 text-xs italic py-2">Aún no tienes adicionales.</p>`;
    return;
  }
  list.innerHTML = [...adicionalesMap.entries()]
    .map(
      ([id, a]) => `
      <div class="flex items-center gap-3 rounded-xl bg-[#05040a] border border-amber-500/15 p-2.5" data-ad-id="${id}">
        <div class="w-10 h-10 rounded-lg bg-[#0d0a17] overflow-hidden flex items-center justify-center shrink-0 text-lg">
                 ${a.imagen?.url && adicAbierto ? `<img src="${escAd(a.imagen.url)}" class="w-full h-full object-cover" style="opacity:0;transition:opacity .35s" onload="this.style.opacity=1" loading="lazy">` : ico("bolsa", 24)}
        </div>
        <div class="flex-1 min-w-0">
          <p class="text-sm font-semibold text-white truncate">${escAd(a.nombre)}</p>
          <p class="text-xs font-mono text-amber-300">S/ ${Number(a.precio || 0).toFixed(2)}</p>
        </div>
        <button type="button" data-ad-edit class="text-xs px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-purple-200">Editar</button>
        <button type="button" data-ad-del class="text-xs px-2.5 py-1.5 rounded-lg bg-rose-950/30 hover:bg-rose-900/40 text-rose-300">✕</button>
      </div>`,
    )
    .join("");
}

function pintarFotoAdicional() {
  const prev = document.getElementById("adic-foto-prev");
  const btnQ = document.getElementById("btn-adic-quitar-foto");
  const src = adFile
    ? URL.createObjectURL(adFile)
    : !adQuitarFoto && adImgActual?.url
      ? adImgActual.url
      : null;
  prev.innerHTML = src
    ? `<img src="${src}" class="w-full h-full object-cover">`
    : "+";
  btnQ.classList.toggle("hidden", !src);
}

function abrirModalAdicional(id = null) {
  if (!id && adicionalesMap.size >= ADIC_MAX) {
    toast(`Máximo ${ADIC_MAX} adicionales en tu plan.`, "error");
    return;
  }
  const a = id ? adicionalesMap.get(id) : null;
  adEditId = id;
  adFile = null;
  adQuitarFoto = false;
  adImgActual = a?.imagen || null;
  document.getElementById("adic-modal-titulo").textContent = id
    ? "Editar adicional"
    : "Nuevo adicional";
  document.getElementById("input-adic-nombre").value = a?.nombre || "";
  document.getElementById("input-adic-precio").value = a?.precio ?? "";
  pintarFotoAdicional();
  openOverlay("overlay-adicional");
}

document
  .getElementById("btn-nuevo-adicional")
  ?.addEventListener("click", () => abrirModalAdicional());

document
  .getElementById("adic-foto-prev")
  ?.addEventListener("click", () =>
    document.getElementById("input-adic-foto").click(),
  );

document.getElementById("adic-toggle")?.addEventListener("click", () => {
  openOverlay("overlay-sheet-adic");
  if (!adicAbierto) {
    adicAbierto = true;
    setTimeout(renderAdicionales, 380);
  }
});
document.getElementById("input-adic-foto")?.addEventListener("change", (e) => {
  const f = e.target.files[0];
  if (f) {
    adFile = f;
    adQuitarFoto = false;
    pintarFotoAdicional();
  }
  e.target.value = "";
});

document
  .getElementById("btn-adic-quitar-foto")
  ?.addEventListener("click", () => {
    adFile = null;
    adQuitarFoto = true;
    pintarFotoAdicional();
  });

document.getElementById("adic-list")?.addEventListener("click", (e) => {
  const row = e.target.closest("[data-ad-id]");
  if (!row) return;
  const id = row.dataset.adId;
  if (e.target.closest("[data-ad-edit]")) return abrirModalAdicional(id);
  if (e.target.closest("[data-ad-del]")) {
    const a = adicionalesMap.get(id);
    askConfirm(
      "¿Eliminar adicional?",
      `"${a?.nombre}" se eliminará permanentemente.`,
      async () => {
        if (a?.imagen?.path)
          await deleteObject(storageRef(storage, a.imagen.path)).catch(
            () => {},
          );
        await deleteDoc(adDoc(id));
        toast("Adicional eliminado.");
      },
    );
  }
});

document
  .getElementById("form-adicional")
  ?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const nombre = document.getElementById("input-adic-nombre").value.trim();
    const precio = parseFloat(
      document.getElementById("input-adic-precio").value,
    );
    if (!nombre || isNaN(precio) || precio < 0)
      return toast("Completa nombre y precio.", "error");
    if (!adEditId && adicionalesMap.size >= ADIC_MAX)
      return toast(`Máximo ${ADIC_MAX} adicionales.`, "error");

    const btn = document.getElementById("btn-guardar-adicional");
    const label = document.getElementById("btn-guardar-adicional-label");
    const original = label.textContent;
    btn.disabled = true;
    label.innerHTML = '<span class="spinner"></span>';
    try {
      const id = adEditId || doc(adCol()).id;
      let imagen = adQuitarFoto ? null : adImgActual;
      if ((adFile || adQuitarFoto) && adImgActual?.path) {
        await deleteObject(storageRef(storage, adImgActual.path)).catch(
          () => {},
        );
      }
      if (adFile) {
        const path = `tiendas/${tiendaId}/adicionales/${id}/${Date.now()}.webp`;
        imagen = {
          url: await subirImagenComprimida(path, adFile, OPC_ADICIONAL),
          path,
        };
      }
      await setDoc(
        adDoc(id),
        {
          nombre,
          precio: +precio.toFixed(2),
          imagen: imagen || null,
          activo: true,
          ...(adEditId ? {} : { createdAt: serverTimestamp() }),
        },
        { merge: true },
      );
      closeOverlay("overlay-adicional");
      toast(`"${nombre}" guardado.`);
    } catch (err) {
      console.error(err);
      toast("No se pudo guardar el adicional.", "error");
    } finally {
      btn.disabled = false;
      label.textContent = original;
    }
  });

export { actualizarVisibilidadAdicionales, renderAdicionales };
