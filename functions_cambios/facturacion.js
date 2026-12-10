/**
 * Facturación electrónica SUNAT — puente Firebase → servicio de facturación (Cloud Functions v2, Node 20+).
 *
 * Modelo (una tienda = un negocio de tu dashboard):
 *   Firestore  facturacion_tiendas/{tiendaId}   ← lo escribe SOLO el Admin SDK (estas funciones), nunca el navegador
 *     { estado: "bloqueado" | "en_proceso" | "activa", tenantId, ambiente, ownerUids[], series{}, ruc, razon_social, ... }
 *     (NO guarda certificados ni claves SOL: esos viajan una vez al servicio de facturación, que los cifra.)
 *
 * Quién hace qué:
 *   - ADMINISTRADOR (tú):  activarFacturacion, cambiarEstadoFacturacion
 *   - DUEÑO del negocio:   estadoFacturacion, emitirComprobante, emitirNota, anularComprobante,
 *                          consultarComprobante, pdfComprobante   (solo si estado === "activa")
 *
 * Instalación (en tu carpeta functions/):
 *   firebase functions:secrets:set FACTURACION_API_KEY       (la API_KEY del .env del servicio)
 *   functions/.env:  FACTURACION_URL=https://facturacion.tudominio.com
 *                    FACTURACION_ADMIN_UIDS=uid1,uid2        (tus uid de administrador)
 *   functions/index.js:  Object.assign(exports, require("./facturacion"));
 *
 * Alternativa a FACTURACION_ADMIN_UIDS: darle a tu usuario el custom claim  { admin: true }.
 */

const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { defineSecret, defineString } = require("firebase-functions/params");
const admin = require("firebase-admin");

if (!admin.apps.length) admin.initializeApp();

const API_KEY = defineSecret("FACTURACION_API_KEY");
const API_URL = defineString("FACTURACION_URL");
const ADMIN_UIDS = defineString("FACTURACION_ADMIN_UIDS", { default: "" });
const opts = { secrets: [API_KEY], region: "southamerica-east1" };

const ESTADOS = ["bloqueado", "en_proceso", "activa"];
// Series poco comunes para no chocar con otros facturadores (4 caracteres; F = facturas, B = boletas)
const SERIES_POR_DEFECTO = { fac: "FA01", bol: "BA01", ncf: "FAC1", ndf: "FAD1", ncb: "BAC1", ndb: "BAD1" };
const LETRA = { fac: "F", ncf: "F", ndf: "F", bol: "B", ncb: "B", ndb: "B" };

const db = () => admin.firestore();
const docTienda = (tiendaId) => db().doc(`facturacion_tiendas/${tiendaId}`);

/* ───────────── utilidades ───────────── */

async function api(path, { method = "GET", body, raw = false } = {}) {
  const res = await fetch(API_URL.value() + path, {
    method,
    headers: { "X-Api-Key": API_KEY.value(), "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (raw) {
    if (!res.ok) throw new HttpsError("not-found", "Documento no disponible");
    return Buffer.from(await res.arrayBuffer());
  }
  const data = await res.json().catch(() => ({}));
  // 422 con "status" = comprobante rechazado por SUNAT (se devuelve igual para mostrar el motivo)
  if (res.status === 422 && data.error) throw new HttpsError("invalid-argument", data.error);
  if (res.status === 404) throw new HttpsError("not-found", data.error || "No encontrado");
  if (res.status >= 400 && res.status !== 422) throw new HttpsError("internal", data.error || "Error del servicio de facturación");
  return data;
}

function exigirAdmin(auth) {
  if (!auth) throw new HttpsError("unauthenticated", "Inicia sesión");
  const lista = ADMIN_UIDS.value().split(",").map((s) => s.trim()).filter(Boolean);
  if (auth.token?.admin !== true && !lista.includes(auth.uid)) {
    throw new HttpsError("permission-denied", "Solo el administrador puede hacer esto");
  }
}

function tiendaIdDe(data) {
  const id = String(data?.tiendaId || "").trim();
  if (!/^[A-Za-z0-9_-]{3,128}$/.test(id)) throw new HttpsError("invalid-argument", "tiendaId inválido");
  return id;
}

function validarSeries(s) {
  const out = { ...SERIES_POR_DEFECTO };
  for (const k of Object.keys(SERIES_POR_DEFECTO)) {
    const v = String(s?.[k] ?? out[k]).toUpperCase().trim();
    if (!new RegExp(`^${LETRA[k]}[A-Z0-9]{3}$`).test(v)) {
      throw new HttpsError("invalid-argument", `Serie inválida (${k}): debe tener 4 caracteres y empezar con ${LETRA[k]}`);
    }
    out[k] = v;
  }
  return out;
}

/** El que llama debe ser DUEÑO de esa tienda y la facturación debe estar ACTIVA. Devuelve { tiendaId, tenantId, series }. */
async function tiendaActiva(req) {
  if (!req.auth) throw new HttpsError("unauthenticated", "Inicia sesión");
  const tiendaId = tiendaIdDe(req.data);
  const snap = await docTienda(tiendaId).get();
  const d = snap.data();
  if (!snap.exists || d.estado !== "activa" || !d.tenantId || !(d.ownerUids || []).includes(req.auth.uid)) {
    throw new HttpsError("permission-denied", "La facturación electrónica no está activa en este negocio");
  }
  return { tiendaId, tenantId: Number(d.tenantId), series: { ...SERIES_POR_DEFECTO, ...(d.series || {}) } };
}

async function guardar(tiendaId, comp) {
  // Copia del estado para listar comprobantes en tu app en tiempo real
  await docTienda(tiendaId).collection("comprobantes").doc(String(comp.id)).set(
    { ...comp, actualizado: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
  return comp;
}

/* ───────────── ADMINISTRADOR ───────────── */

/**
 * Registra la tienda en el servicio de facturación y la deja ACTIVA (o en proceso).
 * data: { tiendaId, emailDueno, estado?, series?, datos: { ruc, razon_social, nombre_comercial?, ubigeo, departamento, provincia,
 *         distrito, direccion, sol_user, sol_pass, environment, igv_rate?, certificado_pfx_base64, certificado_password } }
 * Los secretos (clave SOL, .pfx) se reenvían al servicio y NO se guardan en Firestore ni en los logs.
 */
exports.activarFacturacion = onCall({ ...opts, memory: "256MiB" }, async (req) => {
  exigirAdmin(req.auth);
  const tiendaId = tiendaIdDe(req.data);
  const estado = req.data.estado || "activa";
  if (!ESTADOS.includes(estado)) throw new HttpsError("invalid-argument", "estado inválido");
  const series = validarSeries(req.data.series);

  let dueno;
  try {
    dueno = await admin.auth().getUserByEmail(String(req.data.emailDueno || "").trim());
  } catch {
    throw new HttpsError("not-found", "No existe un usuario con ese correo (el dueño debe tener cuenta en tu app)");
  }

  const tenant = await api("/api/tenants", { method: "POST", body: req.data.datos });

  const ref = docTienda(tiendaId);
  const previo = (await ref.get()).data() || {};
  const owners = Array.from(new Set([...(previo.ownerUids || []), dueno.uid]));
  await ref.set({
    estado,
    tenantId: tenant.id,
    ambiente: tenant.environment,
    ownerUids: owners,
    series,
    ruc: tenant.ruc,
    razon_social: tenant.razon_social,
    cert_vence: tenant.cert_expires_at,
    activadoPor: req.auth.uid,
    actualizado: admin.firestore.FieldValue.serverTimestamp(),
  }, { merge: true });

  return { ok: true, tenantId: tenant.id, ambiente: tenant.environment, cert_vence: tenant.cert_expires_at, estado, series };
});

/** { tiendaId, estado: "bloqueado" | "en_proceso" | "activa" } */
exports.cambiarEstadoFacturacion = onCall(opts, async (req) => {
  exigirAdmin(req.auth);
  const tiendaId = tiendaIdDe(req.data);
  if (!ESTADOS.includes(req.data.estado)) throw new HttpsError("invalid-argument", "estado inválido");
  if (req.data.estado === "activa") {
    const d = (await docTienda(tiendaId).get()).data();
    if (!d?.tenantId) throw new HttpsError("failed-precondition", "Primero registra la tienda con activarFacturacion");
  }
  await docTienda(tiendaId).set({ estado: req.data.estado, actualizado: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
  return { ok: true, estado: req.data.estado };
});

/* ───────────── DUEÑO DEL NEGOCIO ───────────── */

/** { tiendaId } → { estado, ambiente } para pintar el bloque del dashboard. Nunca falla por "no activada". */
exports.estadoFacturacion = onCall({ region: opts.region }, async (req) => {
  if (!req.auth) throw new HttpsError("unauthenticated", "Inicia sesión");
  const tiendaId = tiendaIdDe(req.data);
  const d = (await docTienda(tiendaId).get()).data();
  if (!d || !(d.ownerUids || []).includes(req.auth.uid)) return { estado: "bloqueado" };
  return { estado: d.estado || "bloqueado", ambiente: d.ambiente || null, series: d.series || null, cert_vence: d.cert_vence || null };
});

/** Factura (tipo_doc "01") o boleta ("03"): { tiendaId, tipo_doc, idempotency_key, cliente?, items[] }. La serie la pone el sistema. */
exports.emitirComprobante = onCall(opts, async (req) => {
  const { tiendaId, tenantId, series } = await tiendaActiva(req);
  const { tiendaId: _omit, serie: _ignorada, tenant_id: _t, ...datos } = req.data;
  const serie = datos.tipo_doc === "01" ? series.fac : series.bol;
  const comp = await api("/api/invoices", { method: "POST", body: { ...datos, serie, tenant_id: tenantId } });
  return guardar(tiendaId, comp);
});

/** Nota de crédito ("07") o débito ("08"): { tiendaId, tipo_doc, comprobante_id, motivo_codigo, items? } */
exports.emitirNota = onCall(opts, async (req) => {
  const { tiendaId, tenantId, series } = await tiendaActiva(req);
  const { tiendaId: _omit, serie: _ignorada, tenant_id: _t, ...datos } = req.data;
  const original = await api(`/api/invoices/${Number(datos.comprobante_id)}?tenant_id=${tenantId}`);
  const deFactura = String(original.numero || "")[0] === "F";
  const credito = datos.tipo_doc === "07";
  const serie = deFactura ? (credito ? series.ncf : series.ndf) : (credito ? series.ncb : series.ndb);
  const comp = await api("/api/notes", { method: "POST", body: { ...datos, serie, tenant_id: tenantId } });
  return guardar(tiendaId, comp);
});

/** { tiendaId, id, motivo } */
exports.anularComprobante = onCall(opts, async (req) => {
  const { tiendaId, tenantId } = await tiendaActiva(req);
  const comp = await api(`/api/invoices/${Number(req.data.id)}/anular?tenant_id=${tenantId}`, {
    method: "POST", body: { tenant_id: tenantId, motivo: req.data.motivo } });
  return guardar(tiendaId, comp);
});

/** { tiendaId, id } → estado actualizado (las boletas pasan a "aceptado" cuando SUNAT procesa el resumen) */
exports.consultarComprobante = onCall(opts, async (req) => {
  const { tiendaId, tenantId } = await tiendaActiva(req);
  return guardar(tiendaId, await api(`/api/invoices/${Number(req.data.id)}?tenant_id=${tenantId}`));
});

/** { tiendaId, id, formato: "ticket" | "a4" } → PDF en base64 */
exports.pdfComprobante = onCall(opts, async (req) => {
  const { tenantId } = await tiendaActiva(req);
  const formato = req.data.formato === "a4" ? "a4" : "ticket";
  const pdf = await api(`/api/invoices/${Number(req.data.id)}/pdf?formato=${formato}&tenant_id=${tenantId}`, { raw: true });
  return { base64: pdf.toString("base64") };
});

/**
 * { tiendaId, config } → copia el diseño de "Mi comprobante" (nombre, eslogan, logo, redes, fuente, pie...) al servicio,
 * para que las boletas y facturas SUNAT salgan con el mismo diseño. Solo el dueño y solo si la facturación está activa.
 */
exports.guardarDisenoFacturacion = onCall(opts, async (req) => {
  const { tenantId } = await tiendaActiva(req);
  const c = req.data.config || {};
  const n = c.negocio || {};
  const body = {
    nombre: n.nombre, lema: n.lema, telefono: n.telefono, direccion: n.direccion, redes: n.redes,
    pie: c.pie, fuente: c.estilo?.fuente, qr: c.mostrar?.qr,
  };
  if (typeof n.logo === "string" && n.logo.startsWith("data:image/")) body.logo_base64 = n.logo;
  else if (!n.logo) body.quitar_logo = true;
  Object.keys(body).forEach((k) => body[k] === undefined && delete body[k]);
  await api(`/api/tenants/${tenantId}/branding`, { method: "POST", body });
  return { ok: true };
});
