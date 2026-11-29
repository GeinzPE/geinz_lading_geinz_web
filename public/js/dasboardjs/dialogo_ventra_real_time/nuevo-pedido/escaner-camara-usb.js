import { iniciarCamara } from "../../scan_camara.js";
import { APP } from "../nucleo/estado.js";
import { showToast } from "../nucleo/utilidades.js";
import { NuevoPedido } from "./nuevo-pedido.js";

/* ══════ Cámara de esta misma pantalla ══════ */
let pararCam = null;
export async function abrirCamara() {
  document.getElementById("npCamOverlay").classList.add("show");
  try {
    pararCam = await iniciarCamara(document.getElementById("npCamVideo"), (c) =>
      NuevoPedido.procesarCodigo(c),
    );
  } catch (e) {
    console.warn(e);
    showToast("No se pudo abrir la cámara (permiso o falta HTTPS)", true);
    cerrarCamara();
  }
}
function cerrarCamara() {
  pararCam?.();
  pararCam = null;
  document.getElementById("npCamOverlay").classList.remove("show");
}

/* ══════ Lector USB de minimarket (actúa como teclado: escribe rápido + Enter) ══════
   Funciona aunque no tengas el cursor en ningún campo. Si el cursor está en el
   buscador, lo maneja el listener del input (números + Enter). */
let _wBuf = "",
  _wLast = 0;

export function iniciarEscanerCamaraUsb() {
  document.getElementById("npCamX").onclick = cerrarCamara;
  document.addEventListener(
    "keydown",
    (e) => {
      if (APP.originFilter !== "directo") return;
      if (e.target.matches?.("input,textarea,select")) return;
      const ahora = Date.now();
      if (e.key === "Enter") {
        if (_wBuf.length >= 4) {
          e.preventDefault();
          const c = _wBuf;
          _wBuf = "";
          NuevoPedido.procesarCodigo(c);
        }
        _wBuf = "";
        return;
      }
      if (e.key.length !== 1) return;
      if (ahora - _wLast > 60) _wBuf = ""; // un humano escribe más lento que 60ms
      _wBuf += e.key;
      _wLast = ahora;
    },
    true,
  );
}
