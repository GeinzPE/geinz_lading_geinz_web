import { tiendaSubCol, tiendaSubDoc } from "../../../rutas/rutas.js";
import { APP } from "../nucleo/estado.js";
import { escapeHtml, showToast } from "../nucleo/utilidades.js";
import {
  deleteDoc,
  doc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

/* ══════════════ MOZOS (se abre desde Config. mesas) ══════════════ */
const mozosCol = () =>
  tiendaSubCol(APP.localidad, "tiendas", APP.tiendaId, "mozos");

async function mzHash(pin, usuario) {
  const b = new TextEncoder().encode(`${APP.tiendaId}:${usuario}:${pin}`);
  const h = await crypto.subtle.digest("SHA-256", b);
  return [...new Uint8Array(h)]
    .map((x) => x.toString(16).padStart(2, "0"))
    .join("");
}

/* Íconos simples (en vez de emojis) */
const svg = (p) =>
  `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const I_KEY = svg('<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>');
const I_PAUSA = svg('<path d="M8 5v14M16 5v14"/>');
const I_PLAY = svg('<path d="M7 4l13 8-13 8z"/>');
const I_BASURA = svg(
  '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
);

let mzLista = []; // mozos (/mozos)
let mzTrab = []; // trabajadores (/trabajadores)
let mzSel = null; // trabajador al que se le está creando el acceso
let mzOv;
function mzPintar() {
  const porTrab = new Map(
    mzLista.filter((m) => m.trabajadorId).map((m) => [m.trabajadorId, m]),
  );
  const libres = mzTrab.filter((t) => !porTrab.has(t.id));
  const sueltos = mzLista.filter(
    (m) => !m.trabajadorId || !mzTrab.some((t) => t.id === m.trabajadorId),
  );

  const list = document.getElementById("mzList");
  list.innerHTML = mzTrab.length
    ? mzTrab
        .map((t) => {
          const m = porTrab.get(t.id);
          const av = `<div class="dlv-av"><span>${escapeHtml((t.nombre || "?")[0].toUpperCase())}</span></div>`;
          if (!m)
            return `<div class="dlv-item">${av}
              <div class="dlv-info"><b>${escapeHtml(t.nombre)}</b><small>${escapeHtml(t.cargo || "Trabajador")}</small></div>
              <button type="button" class="oc-btn ghost" data-mz-nuevo="${t.id}">Hacer mozo</button></div>`;
          return `<div class="dlv-item">${av}
            <div class="dlv-info"><b>${escapeHtml(t.nombre)}<span class="mz-tag">Mozo</span></b>
              <small>@${escapeHtml(m.usuario || "")}${m.activo === false ? " · inactivo" : ""}</small></div>
            <button type="button" class="dlv-mini" data-mz-pin="${m.id}" title="Cambiar PIN">${I_KEY}</button>
            <button type="button" class="dlv-mini" data-mz-tog="${m.id}" title="Activar/desactivar">${m.activo === false ? I_PLAY : I_PAUSA}</button>
            <button type="button" class="dlv-mini danger" data-mz-del="${m.id}" title="Quitar como mozo">${I_BASURA}</button></div>`;
        })
        .join("")
    : `<div class="dlv-empty">Aún no tienes trabajadores. Regístralos primero en <b>Trabajadores y planilla</b>.</div>`;

  // Mozos viejos que no están vinculados a ningún trabajador
  document.getElementById("mzSueltos").innerHTML = sueltos.length
    ? `<div class="dlv-prev-title">Mozos sin vincular</div>` +
      sueltos
        .map(
          (m) => `<div class="dlv-item">
            <div class="dlv-av"><span>${escapeHtml((m.nombre || "?")[0].toUpperCase())}</span></div>
            <div class="dlv-info"><b>${escapeHtml(m.nombre)}</b><small>@${escapeHtml(m.usuario || "")}</small></div>
            ${
              libres.length
                ? `<select class="deli-inp" data-mz-link="${m.id}" style="max-width:120px;">
                     <option value="">Vincular a…</option>
                     ${libres.map((t) => `<option value="${t.id}">${escapeHtml(t.nombre)}</option>`).join("")}
                   </select>`
                : ""
            }
            <button type="button" class="dlv-mini danger" data-mz-del="${m.id}" title="Eliminar">${I_BASURA}</button></div>`,
        )
        .join("")
    : "";
}

async function mzCargar() {
  const [mSnap, tSnap] = await Promise.all([
    getDocs(mozosCol()),
    getDocs(
      tiendaSubCol(APP.localidad, "tiendas", APP.tiendaId, "trabajadores"),
    ).catch(() => ({ docs: [] })),
  ]);
  mzLista = mSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  mzTrab = tSnap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (a.nombre || "").localeCompare(b.nombre || "", "es"));

  // Si cambió el nombre del trabajador, se actualiza el del mozo
  mzLista.forEach((m) => {
    const t = mzTrab.find((x) => x.id === m.trabajadorId);
    if (t && t.nombre !== m.nombre) {
      m.nombre = t.nombre;
      updateDoc(
        tiendaSubDoc(APP.localidad, "tiendas", APP.tiendaId, "mozos", m.id),
        {
          nombre: t.nombre,
        },
      ).catch(() => {});
    }
  });
  mzPintar();
}

function mzCerrarForm() {
  mzSel = null;
  document.getElementById("mzForm").style.display = "none";
  document.getElementById("mzUsuario").value = "";
  document.getElementById("mzPin").value = "";
}

/* Enlace corto: solo /mozo (sin id ni localidad) */
function mzLinkMozo() {
  return "https://geinztech.com/mozo/mozo";
}

async function mzAbrir() {
  document.getElementById("mzLinkInput").value = mzLinkMozo();
  mzCerrarForm();
  await mzCargar();
  mzOv.classList.add("show");
}

function mzNuevo(trabId) {
  const t = mzTrab.find((x) => x.id === trabId);
  if (!t) return;
  mzSel = trabId;
  document.getElementById("mzFormTitulo").textContent =
    `Acceso para ${t.nombre}`;
  document.getElementById("mzUsuario").value = (t.nombre || "")
    .split(" ")[0]
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
  document.getElementById("mzPin").value = "";
  const f = document.getElementById("mzForm");
  f.style.display = "flex";
  f.scrollIntoView({ behavior: "smooth", block: "nearest" });
  document.getElementById("mzPin").focus();
}
export let mzBtn;

export function iniciarMozos() {
  mzOv = document.createElement("div");
  mzOv.className = "dlv-ov dlv-nuevo";
  mzOv.innerHTML = `
  <div class="dlv-box">
    <div class="dlv-head"><span>Mozos</span><button type="button" data-x>✕</button></div>
    <div class="mz-body">
      <p class="dlv-cfg-sub">Elige cuáles de tus trabajadores son mozos. Cada mozo entra con su usuario y PIN.</p>
      <div class="mz-link">
        <input type="text" id="mzLinkInput" readonly class="deli-inp">
        <div class="mz-link-btns">
          <button type="button" class="oc-btn ghost" id="mzCopiar">Copiar enlace</button>
          <button type="button" class="oc-btn ghost" id="mzWsp">WhatsApp</button>
        </div>
      </div>
      <div class="dlv-prev-title">Trabajadores</div>
      <div id="mzList"></div>
      <div class="dlv-form" id="mzForm" style="display:none;">
        <div class="dlv-prev-title" id="mzFormTitulo" style="margin-top:0;"></div>
        <input type="text" id="mzUsuario" placeholder="Usuario (sin espacios)" maxlength="20" autocomplete="off">
        <input type="tel" id="mzPin" placeholder="PIN (4 a 8 números)" inputmode="numeric" maxlength="8" autocomplete="off">
        <button type="button" class="np-confirmar-btn" id="mzGuardar">Guardar mozo</button>
        <button type="button" class="oc-btn ghost" id="mzCancelar" style="width:100%;">Cancelar</button>
      </div>
      <div id="mzSueltos"></div>
    </div>
  </div>`;
  document.body.appendChild(mzOv);
  mzOv.addEventListener("click", (e) => {
    if (e.target === mzOv || e.target.hasAttribute("data-x"))
      mzOv.classList.remove("show");
  });
  document.getElementById("mzCopiar").addEventListener("click", async () => {
    const link = mzLinkMozo();
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      // respaldo si el navegador no deja usar el portapapeles
      const inp = document.getElementById("mzLinkInput");
      inp.select();
      document.execCommand("copy");
    }
    showToast("Enlace copiado");
  });

  document.getElementById("mzWsp").addEventListener("click", () => {
    const msg = `Hola, entra a este enlace para atender mesas en ${APP.bizNombreGlobal}. Usa tu usuario y PIN:\n${mzLinkMozo()}`;
    window.open(
      `https://wa.me/?text=${encodeURIComponent(msg)}`,
      "_blank",
      "noopener",
    );
  });

  mzOv.addEventListener("click", async (e) => {
    const nuevo = e.target.closest("[data-mz-nuevo]");
    const pin = e.target.closest("[data-mz-pin]");
    const tog = e.target.closest("[data-mz-tog]");
    const del = e.target.closest("[data-mz-del]");
    if (e.target.id === "mzCancelar") return mzCerrarForm();
    if (nuevo) return mzNuevo(nuevo.dataset.mzNuevo);

    const btn = pin || tog || del;
    if (!btn) return;
    const id = btn.dataset.mzPin || btn.dataset.mzTog || btn.dataset.mzDel;
    const m = mzLista.find((x) => x.id === id);
    if (!m) return;
    const ref = tiendaSubDoc(
      APP.localidad,
      "tiendas",
      APP.tiendaId,
      "mozos",
      id,
    );
    try {
      if (pin) {
        const nuevoPin = window.prompt(
          `Nuevo PIN para ${m.nombre} (4 a 8 números):`,
          "",
        );
        if (nuevoPin === null) return;
        if (!/^\d{4,8}$/.test(nuevoPin))
          return showToast("El PIN debe tener 4 a 8 números", true);
        await updateDoc(ref, { pinHash: await mzHash(nuevoPin, m.usuario) });
        showToast("PIN actualizado");
      } else if (tog) {
        await updateDoc(ref, { activo: m.activo === false });
      } else if (
        del &&
        window.confirm(
          m.trabajadorId
            ? `¿Quitar a ${m.nombre} como mozo? Seguirá en tu planilla.`
            : `¿Eliminar a ${m.nombre}?`,
        )
      ) {
        await deleteDoc(ref);
      }
      mzCargar();
    } catch (err) {
      console.error(err);
      showToast("❌ No se pudo actualizar", true);
    }
  });

  // Vincular un mozo viejo a un trabajador
  mzOv.addEventListener("change", async (e) => {
    const sel = e.target.closest("[data-mz-link]");
    if (!sel || !sel.value) return;
    const t = mzTrab.find((x) => x.id === sel.value);
    if (!t) return;
    try {
      await updateDoc(
        tiendaSubDoc(
          APP.localidad,
          "tiendas",
          APP.tiendaId,
          "mozos",
          sel.dataset.mzLink,
        ),
        { trabajadorId: t.id, nombre: t.nombre },
      );
      showToast(`Vinculado a ${t.nombre}`);
      mzCargar();
    } catch (err) {
      console.error(err);
      showToast("❌ No se pudo vincular", true);
    }
  });

  document.getElementById("mzGuardar").addEventListener("click", async () => {
    const t = mzTrab.find((x) => x.id === mzSel);
    if (!t) return showToast("Elige un trabajador", true);
    const usuario = document
      .getElementById("mzUsuario")
      .value.trim()
      .toLowerCase()
      .replace(/\s+/g, "");
    const pin = document.getElementById("mzPin").value.trim();
    if (!usuario) return showToast("Falta el usuario", true);
    if (!/^\d{4,8}$/.test(pin))
      return showToast("El PIN debe tener 4 a 8 números", true);
    if (mzLista.some((m) => m.usuario === usuario))
      return showToast("Ese usuario ya existe", true);
    try {
      await setDoc(doc(mozosCol()), {
        nombre: t.nombre,
        usuario,
        pinHash: await mzHash(pin, usuario),
        activo: true,
        trabajadorId: t.id,
        creadoEn: serverTimestamp(),
      });
      mzCerrarForm();
      showToast(`✅ ${t.nombre} ahora es mozo`);
      mzCargar();
    } catch (err) {
      console.error(err);
      showToast("❌ No se pudo guardar", true);
    }
  });

  // Botón (se mueve dentro de Config. mesas)
  mzBtn = document.createElement("button");
  mzBtn.type = "button";
  mzBtn.className = "mg-btn mg-reservar";
  mzBtn.textContent = "Mozos";
  mzBtn.addEventListener("click", mzAbrir);
  document.querySelector(".mesas-panel-head")?.appendChild(mzBtn);
}