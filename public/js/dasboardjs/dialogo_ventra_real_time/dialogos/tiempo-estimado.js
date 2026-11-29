import { cambiarEstado } from "../pedidos/cambiar-estado.js";

export function abrirModalTiempo(id, p, btnEl) {
  const overlay = document.getElementById("tiempoOverlay");
  const minutosInput = document.getElementById("tiempoMinutos");
  const omitirCheck = document.getElementById("tiempoOmitir");
  minutosInput.value = 20;
  omitirCheck.checked = false;
  minutosInput.disabled = false;

  omitirCheck.onchange = () => (minutosInput.disabled = omitirCheck.checked);

  document.getElementById("tiempoConfirmar").onclick = () => {
    const omitir = omitirCheck.checked;
    const minutos = omitir
      ? null
      : Math.max(1, Number(minutosInput.value) || 20);
    overlay.classList.remove("show");
    cambiarEstado(id, "en_proceso", btnEl, { tiempoEstimadoMin: minutos });
  };

  overlay.classList.add("show");
}

export function iniciarTiempoEstimado() {
  document
    .getElementById("tiempoClose")
    ?.addEventListener("click", () =>
      document.getElementById("tiempoOverlay")?.classList.remove("show"),
    );
  document.getElementById("tiempoOverlay")?.addEventListener("click", (e) => {
    if (e.target.id === "tiempoOverlay") e.target.classList.remove("show");
  });
}
