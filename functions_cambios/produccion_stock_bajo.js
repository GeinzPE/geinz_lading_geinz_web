// Aviso FCM de "stock por acabarse" para la página /produccion
// ─────────────────────────────────────────────────────────────────────────────
// Cómo instalarlo (en tu carpeta functions/):
//   1) Copia este archivo a functions/produccion_stock_bajo.js
//   2) En functions/index.js agrega:
//        exports.produccionStockBajo = require("./produccion_stock_bajo").produccionStockBajo;
//   3) firebase deploy --only functions:produccionStockBajo
//
// Qué hace: cuando cambia el campo `stock` de un producto y CRUZA hacia abajo el umbral
// que eligió cada dispositivo (1, 2, 3, 5…), manda una notificación FCM solo a los
// dispositivos registrados en  .../tiendas/{id}/produccion_dispositivos  (los que
// activaron "Avisos" en /produccion con su usuario de rol).
// Es un mensaje de solo datos: el firebase-messaging-sw.js que ya tienes lo muestra.

const { onDocumentUpdated } = require("firebase-functions/v2/firestore");
const admin = require("firebase-admin");
if (!admin.apps.length) admin.initializeApp();

const RUTA =
  "Tiendas/{pais}/departamento/{dep}/provincia/{prov}/distrito/{loc}/tiendas/{tiendaId}/productos/{catId}/{catId2}/{prodId}";

const esNum = (v) => typeof v === "number" && Number.isFinite(v);

exports.produccionStockBajo = onDocumentUpdated(
  { document: RUTA, region: "us-central1" },
  async (event) => {
    const antes = event.data.before.data() || {};
    const despues = event.data.after.data() || {};
    if (!esNum(despues.stock) || antes.stock === despues.stock) return;
    // solo cuando BAJA
    if (esNum(antes.stock) && despues.stock >= antes.stock) return;

    const prev = esNum(antes.stock) ? antes.stock : Infinity;
    const ahora = despues.stock;

    // Documento de la tienda = ruta hasta /tiendas/{tiendaId}
    const tiendaRef = event.data.after.ref.parent.parent.parent.parent; // .../tiendas/{id}
    const snap = await tiendaRef
      .collection("produccion_dispositivos")
      .where("activo", "==", true)
      .get();
    if (snap.empty) return;

    // Cada dispositivo tiene su propio umbral: avisa si cruzó hacia abajo
    const destinos = snap.docs.filter((d) => {
      const u = Number(d.data().umbral) || 5;
      return prev > u && ahora <= u && d.data().token;
    });
    if (!destinos.length) return;

    const nombre = despues.nombre || "Un producto";
    const titulo = ahora <= 0 ? "Se agotó" : "Por acabarse";
    const cuerpo =
      ahora <= 0
        ? `${nombre} se agotó.`
        : `De ${nombre} ${ahora === 1 ? "queda 1 unidad" : `quedan ${ahora} unidades`}.`;

    const alias = (await tiendaRef.get()).data()?.alias_key || "";
    const link = alias ? `/perfil/${alias}/produccion` : "/produccion";

    const respuesta = await admin.messaging().sendEach(
      destinos.map((d) => ({
        token: d.data().token,
        data: { title: titulo, body: cuerpo, link, tag: `stock-${event.params.prodId}` },
        webpush: { headers: { Urgency: "high", TTL: "3600" } },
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
  },
);
