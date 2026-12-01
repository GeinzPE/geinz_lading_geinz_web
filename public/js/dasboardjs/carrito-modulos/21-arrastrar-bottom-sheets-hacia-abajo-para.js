// Arrastrar bottom sheets hacia abajo para cerrarlos (reutilizable)  (líneas 6124-6208 del original)
import { carrito } from "./01-config-de-enlaces.js";
import { syncMainListCard } from "./19-pintar-sugeridos.js";
import { updateCartUI } from "./20-drawer-mobile.js";
import { showToast } from "./23-chips-de-con-cuanto-paga.js";

/* ══════════════ Arrastrar bottom sheets hacia abajo para cerrarlos (reutilizable) ══════════════ */
function habilitarArrastreSheet({
  sheet,            // el panel que se desliza
  zonas,            // elementos desde donde se puede agarrar (handle, cabecera)
  overlay = null,   // fondo oscuro que se desvanece
  cerrar,           // función que cierra el sheet
  mq = "(max-width: 639px)", // solo actúa cuando el sheet es "bottom sheet"
  umbral = 120,
}) {
  if (!sheet || sheet.dataset.dragBound) return;
  sheet.dataset.dragBound = "1";
  const zs = (zonas || []).filter(Boolean);
  if (!zs.length) return;

  let startY = 0, dy = 0, t0 = 0;
  const y = (e) => (e.touches ? e.touches[0].clientY : e.clientY);

  const onMove = (e) => {
    dy = Math.max(0, y(e) - startY); // solo hacia abajo
    sheet.style.transform = `translateY(${dy}px)`;
    if (overlay)
      overlay.style.opacity = String(Math.max(0, 1 - dy / sheet.offsetHeight));
  };

  const onEnd = () => {
    window.removeEventListener("touchmove", onMove);
    window.removeEventListener("touchend", onEnd);
    window.removeEventListener("touchcancel", onEnd);

    const velocidad = dy / Math.max(1, performance.now() - t0); // px/ms
    const cierra = dy > umbral || velocidad > 0.6;

    // devolvemos el control al CSS: anima solo (rebota o se va)
    sheet.style.transition = "";
    sheet.style.transform = "";
    if (overlay) {
      overlay.style.transition = "";
      overlay.style.opacity = "";
    }
    if (cierra) cerrar();
  };

  const onStart = (e) => {
    if (!matchMedia(mq).matches) return;           // en desktop no hace nada
    if (e.target.closest("button, a, input")) return; // no pisar la ✕ ni botones
    startY = y(e);
    dy = 0;
    t0 = performance.now();
    sheet.style.transition = "none";               // sigue al dedo sin lag
    if (overlay) overlay.style.transition = "none";
    window.addEventListener("touchmove", onMove, { passive: true });
    window.addEventListener("touchend", onEnd);
    window.addEventListener("touchcancel", onEnd);
  };

  zs.forEach((z) => {
    z.style.touchAction = "none";
    z.addEventListener("touchstart", onStart, { passive: true });
  });
}

/* ══════════════ Vaciar carrito (con confirmación, mobile + desktop) ══════════════ */
function bindClearButton(btn) {
  let localConfirm = false;
  const originalText = btn.textContent;
  btn.addEventListener("click", () => {
    if (!localConfirm) {
      localConfirm = true;
      btn.textContent = "¿Seguro? Toca de nuevo";
      btn.classList.add("border-red-500/40", "text-red-400");
      setTimeout(() => {
        localConfirm = false;
        btn.textContent = originalText;
        btn.classList.remove("border-red-500/40", "text-red-400");
      }, 3000);
      return;
    }
    const idsAfectados = [...new Set([...carrito.values()].map((it) => it.id))];
    carrito.clear();
    localConfirm = false;
    btn.textContent = originalText;
    btn.classList.remove("border-red-500/40", "text-red-400");
    updateCartUI();
    idsAfectados.forEach((id) => syncMainListCard(id));
    showToast("Carrito vaciado");
  });
}

export { bindClearButton, habilitarArrastreSheet };
