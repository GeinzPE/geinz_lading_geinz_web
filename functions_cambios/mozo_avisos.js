// Avisos FCM para el Modo Mozo (/mozo y /perfil/{alias}/trabajadores)
// ─────────────────────────────────────────────────────────────────────────────
// Cómo instalarlo (en tu carpeta functions/):
//   1) Copia este archivo a functions/mozo_avisos.js
//   2) En functions/index.js agrega:
//        const mozo = require("./mozo_avisos");
//        exports.mozoLlamado = mozo.mozoLlamado;
//        exports.mozoMesa = mozo.mozoMesa;
//   3) firebase deploy --only functions:mozoLlamado,functions:mozoMesa
//
// Qué hace (solo a los dispositivos que activaron "Avisos" en Ajustes del mozo,
// guardados en .../tiendas/{id}/mozo_dispositivos):
//   · Un cliente llama al mozo (cuenta / ayuda)  → "Mesa 5 pide la cuenta"
//   · Un pedido nuevo o con productos por confirmar → "Pedido nuevo en Mesa 5"
//   · Un pedido pasa a "listo"                    → "Pedido listo en Mesa 5"
// Si la mesa tiene un mozo asignado, solo le avisa a ese mozo.
// Son mensajes de solo datos: el firebase-messaging-sw.js que ya tienes los muestra.

const { onDocumentCreated, onDocumentUpdated } = require("firebase-functions/v2/firestore");
const admin = require("firebase-admin");
if (!admin.apps.length) admin.initializeApp();

const BASE =
  "Tiendas/{pais}/departamento/{dep}/provincia/{prov}/distrito/{loc}/tiendas/{tiendaId}";

const MOTIVO = { cuenta: "pide la cuenta", ayuda: "necesita ayuda" };

async function avisar(tiendaRef, mozoId, { title, body, tag }) {
  const snap = await tiendaRef.collection("mozo_dispositivos").where("activo", "==", true).get();
  let destinos = snap.docs.filter((d) => d.data().token);
  // mesa con mozo asignado: solo a él (si ese mozo no tiene dispositivos, a todos)
  if (mozoId) {
    const suyos = destinos.filter((d) => d.data().rolId === mozoId);
    if (suyos.length) destinos = suyos;
  }
  if (!destinos.length) return;

  const alias = (await tiendaRef.get()).data()?.alias_key || "";
  const link = alias ? `/perfil/${alias}/trabajadores` : "/trabajadores";

  const respuesta = await admin.messaging().sendEach(
    destinos.map((d) => ({
      token: d.data().token,
      data: { title, body, link, tag },
      webpush: { headers: { Urgency: "high", TTL: "600" } },
    })),
  );

  // Limpia dispositivos cuyo token ya no sirve
  const borrar = [];
  respuesta.responses.forEach((r, i) => {
    const c = r.error?.code;
    if (
      c === "messaging/registration-token-not-registered" ||
      c === "messaging/invalid-registration-token"
    )
      borrar.push(destinos[i].ref.delete());
  });
  await Promise.all(borrar);
}

// 1) El cliente llama al mozo
exports.mozoLlamado = onDocumentCreated(
  { document: `${BASE}/llamados_mesa/{llamadoId}`, region: "us-central1" },
  async (event) => {
    const l = event.data.data() || {};
    if (l.estado !== "pendiente") return;
    const tiendaRef = event.data.ref.parent.parent;
    const num = Number(l.mesaNumero);

    let mozoId = null;
    let nombre = `Mesa ${l.mesaNumero ?? ""}`.trim();
    if (Number.isFinite(num)) {
      const m = await tiendaRef.collection("mesas").where("numero_mesa", "==", num).limit(1).get();
      const d = m.docs[0]?.data();
      mozoId = d?.mozoAsignado?.id || null;
      if (d?.nombre_alias) nombre = d.nombre_alias;
    }
    await avisar(tiendaRef, mozoId, {
      title: "Te llaman",
      body: `${nombre} ${MOTIVO[l.motivo] || "te llama"}.`,
      tag: `llamado-${event.params.llamadoId}`,
    });
  },
);

// 2) Pedido nuevo por confirmar, o pedido listo
exports.mozoMesa = onDocumentUpdated(
  { document: `${BASE}/mesas/{mesaId}`, region: "us-central1" },
  async (event) => {
    const a = event.data.before.data() || {};
    const d = event.data.after.data() || {};
    const pa = a.pedido || null;
    const pd = d.pedido || null;
    if (!pd) return;

    const nombre = d.nombre_alias || pd.mesa?.nombre || `Mesa ${d.numero_mesa ?? ""}`.trim();
    const tiendaRef = event.data.after.ref.parent.parent;
    const mozoId = d.mozoAsignado?.id || null;

    const firma = (p) =>
      p ? `${p.hora || ""}|${p.total_items || 0}|${p.pendienteMozo?.length || 0}` : "";
    const porConfirmar = pd.estadoMozo !== "confirmado" || pd.pendienteMozo?.length;

    if (porConfirmar && firma(pa) !== firma(pd)) {
      await avisar(tiendaRef, mozoId, {
        title: "Pedido nuevo",
        body: `${nombre} tiene productos por confirmar.`,
        tag: `pedido-${event.params.mesaId}`,
      });
    } else if (pa?.estado !== "listo" && pd.estado === "listo") {
      await avisar(tiendaRef, mozoId, {
        title: "Pedido listo",
        body: `El pedido de ${nombre} está listo para entregar.`,
        tag: `listo-${event.params.mesaId}`,
      });
    }
  },
);
