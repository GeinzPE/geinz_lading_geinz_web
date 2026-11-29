import { tiendaSubCol } from "../../../rutas/rutas.js";
import { APP } from "../nucleo/estado.js";
import {
  onSnapshot,
  orderBy,
  query,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

export const NPAdicionales = {
  lista: [],
  unsub: null,
  iniciar() {
    if (this.unsub || !APP.tiendaId || !APP.localidad) return;
    this.unsub = onSnapshot(
      query(
        tiendaSubCol(APP.localidad, "tiendas", APP.tiendaId, "adicionales"),
        orderBy("createdAt", "asc"),
      ),
      (snap) => {
        this.lista = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter((a) => a.activo !== false);
        this.pintar?.();
      },
      (e) => console.warn("adicionales:", e),
    );
  },
};

export function iniciarAdicionales() {
  NPAdicionales.iniciar();
}
