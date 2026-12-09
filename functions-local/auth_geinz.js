// COPIA LOCAL de geinz-work-app/functions/autenticaciones_geinz_saas/auth.js (login, registro y perfil).
// Solo para el entorno de emuladores. El original de producción no se modifica.
"use strict";
/**
 * GEINZ — Cloud Functions (2ª gen) para el login / registro / perfil. (versión optimizada)
 *
 * Se importa desde index.js. Deploy: firebase deploy --only functions
 * Región:   southamerica-east1 (la más cercana a Perú). Debe coincidir con
 *           getFunctions(app, "southamerica-east1") en login.js.
 *
 * Funciones:
 *   checkEmail            (público)  ¿existe el correo y con qué método?
 *   registerEmailUser     (público)  crea cuenta correo+contraseña + perfil
 *   completeSocialProfile (auth)     completa perfil tras Google/Facebook/GitHub
 *   getSession            (auth)     perfil + si ya tiene negocio registrado (1 sola llamada)
 *   updateProfile         (auth)     edita nombre, apellido, país y teléfono
 *   saveAvatar            (auth)     guarda la URL de la foto de perfil
 */

const { onCall, HttpsError } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");

if (!admin.apps.length) admin.initializeApp(); // seguro si index.js ya lo inicializó

/* ------------------------- Rendimiento ------------------------- */
// 1 = getSession siempre tibia (sin arranque en frío en cada login). Cuesta una instancia
// "en reposo" todo el mes. Pon 0 si prefieres no pagar eso.
const MIN_INSTANCIAS_SESION = 0;

// Opciones solo para estas funciones (no afectan a las demás de tu proyecto)
const OPTS = {
  region: "southamerica-east1",
  maxInstances: 20,
  memory: "512MiB",
  cpu: 1,          // 1 vCPU completo: arranque y ejecución más rápidos
  concurrency: 80, // una instancia atiende varias llamadas a la vez (menos arranques en frío)
  timeoutSeconds: 20,
};
const OPTS_SESION = { ...OPTS, minInstances: MIN_INSTANCIAS_SESION };

const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const db = getFirestore();

/* ------------------------------ Rutas ------------------------------ */
const ROOT = db.collection("Trabajadores_Usuarios_Drivers");
const usersCol = ROOT.doc("users").collection("users");
const correosCol = ROOT.doc("users").collection("correos");
const nombresCol = ROOT.doc("users").collection("nombres_user");
const logeadosTiendaCol = ROOT.doc("logeados_tienda").collection("logeados_tienda");

/* ---------------------------- Constantes --------------------------- */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const GMAIL_RE = /^[^\s@]+@gmail\.com$/;
const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const GENEROS = ["Masculino", "Femenino", "Otro"];
const PROVEEDORES = {
  "google.com": "google",
  "facebook.com": "facebook",
  "github.com": "github",
};
const PAISES = {
  ar: { nombre: "Argentina", tel: "+54" },
  bo: { nombre: "Bolivia", tel: "+591" },
  br: { nombre: "Brasil", tel: "+55" },
  cl: { nombre: "Chile", tel: "+56" },
  co: { nombre: "Colombia", tel: "+57" },
  cr: { nombre: "Costa Rica", tel: "+506" },
  cu: { nombre: "Cuba", tel: "+53" },
  ec: { nombre: "Ecuador", tel: "+593" },
  sv: { nombre: "El Salvador", tel: "+503" },
  es: { nombre: "España", tel: "+34" },
  us: { nombre: "Estados Unidos", tel: "+1" },
  gt: { nombre: "Guatemala", tel: "+502" },
  hn: { nombre: "Honduras", tel: "+504" },
  mx: { nombre: "México", tel: "+52" },
  ni: { nombre: "Nicaragua", tel: "+505" },
  pa: { nombre: "Panamá", tel: "+507" },
  py: { nombre: "Paraguay", tel: "+595" },
  pe: { nombre: "Perú", tel: "+51" },
  do: { nombre: "Rep. Dominicana", tel: "+1" },
  uy: { nombre: "Uruguay", tel: "+598" },
  ve: { nombre: "Venezuela", tel: "+58" },
};

/* ----------------------------- Helpers ----------------------------- */
const bad = (msg, campo) => new HttpsError("invalid-argument", msg, { campo });
const txt = (v) => (typeof v === "string" ? v.trim() : "");
const soloDigitos = (v) => String(v ?? "").replace(/\D/g, "");

function exigirAuth(req) {
  if (!req.auth) throw new HttpsError("unauthenticated", "Inicia sesión.");
  return req.auth.uid;
}

// Formateador creado una sola vez (mismo resultado que toLocaleDateString("es-PE"))
let _fmtFecha;
const fechaHoyLima = () =>
  (_fmtFecha ??= new Intl.DateTimeFormat("es-PE", { timeZone: "America/Lima" })).format(new Date());

// Nombre del bucket sin cargar la librería de Storage (acelera el arranque)
function nombreBucket() {
  try {
    const b = JSON.parse(process.env.FIREBASE_CONFIG || "{}").storageBucket;
    if (b) return b;
  } catch {}
  return admin.storage().bucket().name;
}

/** Valida los datos comunes del formulario de registro. */
function validarPerfil(d) {
  const nombreCompleto = txt(d.nombre).replace(/\s+/g, " ");
  if (nombreCompleto.length < 2 || nombreCompleto.length > 80)
    throw bad("Ingresa tu nombre.", "nombre");

  const telefono = soloDigitos(d.telefono);
  if (!/^\d{7,15}$/.test(telefono)) throw bad("Número inválido.", "telefono");

  const genero = txt(d.genero);
  if (!GENEROS.includes(genero)) throw bad("Selecciona tu género.", "genero");

  const dep = txt(d.dep), prov = txt(d.prov), dist = txt(d.dist);
  for (const s of [dep, prov, dist]) {
    if (!SLUG_RE.test(s) || s.length > 60)
      throw bad("Selecciona departamento, provincia y distrito.", "distrito");
  }

  const partes = nombreCompleto.split(" ");
  return {
    nombre: partes[0],
    apellido: partes.slice(1).join(" "),
    telefono,
    genero,
    dep,
    prov,
    dist,
  };
}

/**
 * Crea correos/{uid}, nombres_user/{user} y users/{uid} en UNA sola escritura atómica.
 * El @usuario se reserva con batch.create(): si ya existe, falla todo y reintenta con otro.
 * Devuelve el perfil público.
 */
async function crearPerfil(uid, c, correo, tipo) {
  const base =
    (correo.split("@")[0] || "user")
      .toLowerCase()
      .replace(/[^a-z0-9_.]/g, "")
      .slice(0, 15) || "user";
  const fecha = fechaHoyLima();

  for (let i = 0; i < 6; i++) {
    const username =
      i < 5 ? base + Math.floor(1000 + Math.random() * 9000) : base + Date.now().toString().slice(-6);

    const perfil = {
      nombre: c.nombre,
      apellido: c.apellido,
      correo,
      nombre_user: "@" + username,
      id_user: uid,
      genero: c.genero,
      departamento: c.dep,
      provincia: c.prov,
      localidad: c.dist,
      fecha_nac: "",
      fecha_registrada: fecha,
      puntos: 500, // los puntos de bienvenida SOLO los asigna el servidor
      cod_pais: "pe",
      nacionalidad_nacimiento: "Perú",
      tipo_login: tipo,
      contacto: {
        cod_telefonico: "+51",
        nombre_pais_numero: "Perú",
        numero_user: Number(c.telefono),
      },
    };

    const batch = db.batch();
    batch.create(nombresCol.doc(username), { id_registrado: uid, nombres_user: "@" + username });
    batch.set(correosCol.doc(uid), { correo, tipo });
    batch.set(usersCol.doc(uid), { ...perfil, creado_server: FieldValue.serverTimestamp() });

    try {
      await batch.commit();
      return perfil;
    } catch (e) {
      if (e.code !== 6) throw e; // 6 = ALREADY_EXISTS (usuario ocupado) → reintenta con otro
    }
  }
  throw new Error("No se pudo reservar un nombre de usuario");
}

async function correoEnUso(correo) {
  const s = await correosCol.where("correo", "==", correo).limit(1).get();
  return !s.empty;
}

const publico = (data) => {
  const { creado_server, ...resto } = data || {};
  return resto;
};

/* =========================================================
   checkEmail — ¿existe el correo y con qué método se creó?
   (el cliente solo la usa cuando el login falla)
========================================================= */
exports.checkEmail = onCall(OPTS, async (req) => {
  const correo = txt(req.data?.correo).toLowerCase();
  if (!EMAIL_RE.test(correo)) throw bad("Correo inválido.", "correo");
  const s = await correosCol.where("correo", "==", correo).limit(1).get();
  if (s.empty) return { existe: false, tipo: null };
  return { existe: true, tipo: s.docs[0].data().tipo || "email" };
});

/* =========================================================
   registerEmailUser — cuenta correo + contraseña
========================================================= */
exports.registerEmailUser = onCall(OPTS, async (req) => {
  const d = req.data || {};
  const c = validarPerfil(d);

  const correo = txt(d.correo).toLowerCase();
  if (!correo) throw bad("Ingresa tu correo.", "correo");
  if (!GMAIL_RE.test(correo)) throw bad("Solo se permiten correos @gmail.com.", "correo");

  const password = typeof d.password === "string" ? d.password : "";
  if (password.length < 8 || password.length > 128)
    throw bad("La contraseña debe tener al menos 8 caracteres.", "password");

  // Comprobar el correo y crear la cuenta al mismo tiempo (antes era uno tras otro)
  const [enUsoR, userR] = await Promise.allSettled([
    correoEnUso(correo),
    admin.auth().createUser({
      email: correo,
      password,
      displayName: `${c.nombre} ${c.apellido}`.trim(),
    }),
  ]);

  if (userR.status === "rejected") {
    const code = userR.reason?.code;
    if (code === "auth/email-already-exists")
      throw bad("Este correo ya está registrado. Inicia sesión.", "correo");
    if (code === "auth/invalid-email") throw bad("Correo inválido.", "correo");
    if (code === "auth/invalid-password" || code === "auth/weak-password")
      throw bad("Contraseña muy débil.", "password");
    throw new HttpsError("internal", "No se pudo crear la cuenta.");
  }
  const user = userR.value;

  if (enUsoR.status === "rejected" || enUsoR.value) {
    await admin.auth().deleteUser(user.uid).catch(() => {}); // rollback
    if (enUsoR.status === "fulfilled")
      throw bad("Este correo ya tiene una cuenta. Inicia sesión.", "correo");
    console.error("registerEmailUser:", enUsoR.reason);
    throw new HttpsError("internal", "No se pudo crear la cuenta.");
  }

  try {
    const perfil = await crearPerfil(user.uid, c, correo, "email");
    return { ok: true, perfil };
  } catch (e) {
    await admin.auth().deleteUser(user.uid).catch(() => {}); // rollback
    console.error("registerEmailUser:", e);
    throw new HttpsError("internal", "No se pudo crear la cuenta.");
  }
});

/* =========================================================
   completeSocialProfile — Google / Facebook / GitHub
========================================================= */
exports.completeSocialProfile = onCall(OPTS, async (req) => {
  const uid = exigirAuth(req);
  const tipo = PROVEEDORES[req.auth.token.firebase?.sign_in_provider];
  if (!tipo) throw new HttpsError("failed-precondition", "Proveedor no válido.");

  const c = validarPerfil(req.data || {});

  // Correo: el del token es de confianza; si el proveedor no lo da, usa el escrito.
  const tokenMail = txt(req.auth.token.email).toLowerCase();
  const correo = tokenMail || txt(req.data?.correo).toLowerCase();
  if (!correo) throw bad("Ingresa tu correo.", "correo");
  if (!EMAIL_RE.test(correo)) throw bad("Correo inválido.", "correo");

  // Perfil existente y correo en uso, en paralelo
  const [ya, enUso] = await Promise.all([
    usersCol.doc(uid).get(),
    tokenMail ? false : correoEnUso(correo),
  ]);
  if (ya.exists) return { ok: true, perfil: publico(ya.data()) }; // idempotente
  if (enUso) throw bad("Ese correo ya tiene una cuenta.", "correo");

  try {
    const perfil = await crearPerfil(uid, c, correo, tipo);
    return { ok: true, perfil };
  } catch (e) {
    console.error("completeSocialProfile:", e);
    throw new HttpsError("internal", "No se pudo crear la cuenta.");
  }
});

/* =========================================================
   getSession — todo lo que necesita el login al entrar
   (siempre tibia: es la que se llama en cada inicio de sesión)
========================================================= */
exports.getSession = onCall(OPTS_SESION, async (req) => {
  const uid = exigirAuth(req);
  // Una sola llamada a Firestore para los dos documentos
  const [u, t] = await db.getAll(usersCol.doc(uid), logeadosTiendaCol.doc(uid));
  return {
    existe: u.exists,
    perfil: u.exists ? publico(u.data()) : null,
    tieneNegocioRegistrado: t.exists,
  };
});

/* =========================================================
   updateProfile — nombre, apellido, país y teléfono
========================================================= */
exports.updateProfile = onCall(OPTS, async (req) => {
  const uid = exigirAuth(req);
  const d = req.data || {};

  const nombre = txt(d.nombre).replace(/\s+/g, " ");
  const apellido = txt(d.apellido).replace(/\s+/g, " ");
  const telefono = soloDigitos(d.telefono);
  const pais = PAISES[txt(d.codPais)];

  if (nombre.length < 2 || nombre.length > 60)
    throw bad("Ingresa un nombre válido (mín. 2 caracteres).", "nombre");
  if (apellido.length < 2 || apellido.length > 60)
    throw bad("Ingresa un apellido válido (mín. 2 caracteres).", "apellido");
  if (!/^\d{7,15}$/.test(telefono)) throw bad("Número inválido (7–15 dígitos).", "telefono");
  if (!pais) throw bad("País no válido.", "pais");

  const cambios = {
    nombre,
    apellido,
    cod_pais: txt(d.codPais),
    nacionalidad_nacimiento: pais.nombre,
    contacto: {
      cod_telefonico: pais.tel,
      nombre_pais_numero: pais.nombre,
      numero_user: Number(telefono),
    },
  };
  await usersCol.doc(uid).set(cambios, { merge: true });
  return { ok: true, cambios };
});

/* =========================================================
   saveAvatar — el cliente sube a Storage; aquí se valida y guarda la URL
========================================================= */
exports.saveAvatar = onCall(OPTS, async (req) => {
  const uid = exigirAuth(req);
  const url = txt(req.data?.url);
  const esperado = `https://firebasestorage.googleapis.com/v0/b/${nombreBucket()}/o/avatars%2F${uid}.webp?alt=media`;

  // La URL debe ser exactamente la del avatar de ESTE usuario (se evita una consulta extra a Storage)
  if (!url.startsWith(esperado) || url.length > 600) throw bad("URL de foto no válida.", "foto");

  await usersCol.doc(uid).set({ foto: url }, { merge: true });
  return { ok: true, foto: url };
});