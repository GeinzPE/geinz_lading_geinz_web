// ════════════════════════════════════════════════════════════════════
//  FUNCIONES DE ROLES · login de trabajadores verificado en el SERVIDOR
//
//  Qué cambia frente al sistema anterior:
//   · La contraseña se verifica aquí (scrypt con sal), no en el navegador.
//   · `roles/{id}` guarda los secretos y NO lo puede leer ningún navegador.
//   · `perfiles_rol/{id}` es la copia "pública" (nombre, permisos, candado de 1 dispositivo).
//   · Al entrar bien, se escribe `accesos/{uid}` (con los permisos y una caducidad).
//     Las reglas de Firestore leen ese documento para saber qué rol es cada persona.
//
//  ESTA CARPETA NO SE DESPLIEGA SOLA: vive aparte de tus funciones de producción.
// ════════════════════════════════════════════════════════════════════
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
const crypto = require("crypto");
const { promisify } = require("util");

const { getFirestore, FieldValue, Timestamp } = require("firebase-admin/firestore");

admin.initializeApp();
const db = getFirestore();
const scrypt = promisify(crypto.scrypt);

const REGION = "southamerica-east1";
const OPC = { region: REGION, cors: true, maxInstances: 20 };
const ACCESO_MS = 12 * 3600 * 1000; // el acceso caduca a las 12 h y se renueva solo mientras el rol siga activo
const MAX_ROLES = 30;
const SLUG = /^[a-z0-9-]{2,60}$/;
const TID = /^[A-Za-z0-9_-]{4,80}$/;

// Permisos que un rol puede tener (mismos de Inicio → inicio.js)
const PERMISOS = [
  "perfil", "comprobantes", "trabajadores", "legal", "pedidos", "productos", "historial", "historialgasto", "avisoinsumo",
  "usuarios", "fidelizacion", "publicidad", "mispublicaciones", "qr", "formularios", "recargas",
  "ventas_editar", "ventas_anular", "ventas_ver_todas", "ventas_dias_atras",
  "mozo", "remitente_insumos", "produccion_ver", "produccion_editar", "produccion_editar_stock", "produccion_editar_prod",
];
// Colección aparte dentro de la tienda por cada acceso especial (igual que COL_ESPECIAL de inicio.js)
const COL_ESPECIAL = { mozo: "mozos", remitente_insumos: "remitentes_insumos", produccion_ver: "produccion_lectores", produccion_editar: "produccion_editores" };

/* ───────── utilidades ───────── */
const err = (code, msg) => new HttpsError(code, msg);
const texto = (v, max, campo) => {
  if (typeof v !== "string" || !v.trim() || v.length > max) throw err("invalid-argument", `${campo} no es válido.`);
  return v.trim();
};
async function hashPass(pw) {
  const salt = crypto.randomBytes(16);
  const h = await scrypt(pw, salt, 64, { N: 16384, r: 8, p: 1 });
  return `s1$${salt.toString("base64")}$${h.toString("base64")}`;
}
async function checkPass(pw, stored) {
  if (typeof stored !== "string") return { ok: false };
  if (stored.startsWith("s1$")) {
    const [, s, h] = stored.split("$");
    const calc = await scrypt(pw, Buffer.from(s, "base64"), 64, { N: 16384, r: 8, p: 1 });
    const ref = Buffer.from(h, "base64");
    return { ok: ref.length === calc.length && crypto.timingSafeEqual(ref, calc) };
  }
  // Contraseña antigua (SHA-256 sin sal): se acepta una vez y se vuelve a guardar bien (migración)
  if (/^[0-9a-f]{64}$/.test(stored)) {
    const sha = crypto.createHash("sha256").update(pw).digest("hex");
    return { ok: sha === stored, legacy: true };
  }
  return { ok: false };
}
const codigoRecuperacion = () => {
  const h = crypto.randomBytes(9).toString("hex").toUpperCase();
  return `${h.slice(0, 4)}-${h.slice(4, 8)}-${h.slice(8, 12)}-${h.slice(12, 18)}`;
};
const normUsuario = (u) => texto(u, 40, "El usuario").toLowerCase();
const normPermisos = (p) => {
  if (!Array.isArray(p)) throw err("invalid-argument", "Permisos inválidos.");
  return [...new Set(p.filter((x) => PERMISOS.includes(x)))];
};

// Ubicación de la tienda (validada: no se puede inyectar una ruta)
async function tienda(data, auth) {
  if (!auth) throw err("unauthenticated", "Inicia sesión primero.");
  const dep = String(data.dep || "").toLowerCase(), prov = String(data.prov || "").toLowerCase(), dist = String(data.dist || "").toLowerCase();
  const tid = String(data.tid || "");
  if (!SLUG.test(dep) || !SLUG.test(prov) || !SLUG.test(dist) || !TID.test(tid)) throw err("invalid-argument", "Negocio inválido.");
  const ref = db.doc(`Tiendas/peru/departamento/${dep}/provincia/${prov}/distrito/${dist}/tiendas/${tid}`);
  const snap = await ref.get();
  if (!snap.exists) throw err("not-found", "Negocio no encontrado.");
  return { ref, tid, snap, uid: auth.uid };
}
const rolesCol = (t) => t.ref.collection("roles");
const perfilesCol = (t) => t.ref.collection("perfiles_rol");
const accesosCol = (t) => t.ref.collection("accesos");

const sesionDe = (id, r, expira) => ({ roleId: id, nombre: r.nombre, usuario: r.usuario, esAdmin: !!r.esAdmin, permisos: r.permisos || [], v: r.v || 1, pv: r.pv || 1, expira });

// Bloqueo por intentos fallidos (por negocio+usuario)
const llave = (t, usuario) => crypto.createHash("sha1").update(`${t.tid}:${usuario}`).digest("hex");
async function revisarBloqueo(t, usuario) {
  const s = await t.ref.collection("roles_intentos").doc(llave(t, usuario)).get();
  const hasta = s.exists ? s.data().hasta?.toMillis?.() || 0 : 0;
  if (hasta > Date.now()) throw err("resource-exhausted", `Demasiados intentos. Espera ${Math.ceil((hasta - Date.now()) / 60000)} min.`);
}
async function falloIntento(t, usuario) {
  const ref = t.ref.collection("roles_intentos").doc(llave(t, usuario));
  await db.runTransaction(async (tx) => {
    const s = await tx.get(ref);
    const n = (s.exists ? s.data().n || 0 : 0) + 1;
    const upd = { n, ultimo: FieldValue.serverTimestamp() };
    if (n >= 5) upd.hasta = Timestamp.fromMillis(Date.now() + Math.min(15 * 60000, 30000 * 2 ** (n - 5)));
    tx.set(ref, upd, { merge: true });
  });
}
const okIntento = (t, usuario) => t.ref.collection("roles_intentos").doc(llave(t, usuario)).delete().catch(() => {});

// ¿Quien llama es propietario de esta tienda (cuenta de dueño)?
const esPropietario = (t) => (t.snap.data().propietario_id || []).includes(t.uid);
async function accesoVigente(t) {
  const s = await accesosCol(t).doc(t.uid).get();
  if (!s.exists) return null;
  const d = s.data();
  return d.expira?.toMillis?.() > Date.now() ? d : null;
}

// Copia pública del rol + colecciones de accesos especiales (mozos, producción…)
async function publicar(t, id, r) {
  await perfilesCol(t).doc(id).set({
    nombre: r.nombre || r.usuario || "Sin nombre", usuario: r.usuario || "", esAdmin: !!r.esAdmin, permisos: r.permisos || [], activo: r.activo !== false, v: r.v || 1,
    creadoPor: r.creadoPor || null, creadoEn: r.creadoEn || FieldValue.serverTimestamp(),
  }, { merge: true });
  for (const [perm, col] of Object.entries(COL_ESPECIAL)) {
    const ref = t.ref.collection(col).doc(id);
    if (r.activo !== false && (r.permisos || []).includes(perm)) {
      await ref.set({ rolId: id, nombre: r.nombre, usuario: r.usuario, activo: true, actualizadoEn: FieldValue.serverTimestamp() }, { merge: true });
    } else await ref.delete().catch(() => {});
  }
}
async function cerrarAccesos(t, roleId) {
  const q = await accesosCol(t).where("roleId", "==", roleId).get();
  await Promise.all(q.docs.map((d) => d.ref.delete()));
}
// Cuando cambian los permisos de un rol, el acceso de quien lo tiene abierto se actualiza en el lugar
async function actualizarAccesos(t, roleId, r) {
  const q = await accesosCol(t).where("roleId", "==", roleId).get();
  await Promise.all(q.docs.map((d) => (r.activo === false
    ? d.ref.delete()
    : d.ref.set({ nombre: r.nombre, esAdmin: !!r.esAdmin, permisos: r.permisos || [], v: r.v || 1 }, { merge: true }))));
}
// Cada rol abierto en un mismo navegador tiene SU PROPIO acceso (`${uid}__${roleId}`), así Dashboard, Mozo y
// Producción no se pisan entre sí. `accesos/{uid}` queda como el "rol principal" que usan las reglas de Firestore
// (el último que inició sesión).
const accesoRolRef = (t, roleId) => accesosCol(t).doc(`${t.uid}__${roleId}`);
async function darAcceso(t, id, r, { principal = true } = {}) {
  const expira = Timestamp.fromMillis(Date.now() + ACCESO_MS);
  const datos = { ...sesionDe(id, r, expira), en: FieldValue.serverTimestamp() };
  await accesoRolRef(t, id).set({ ...datos, uid: t.uid });
  if (principal) await accesosCol(t).doc(t.uid).set(datos);
  return expira.toMillis();
}
// Quita el acceso de UN rol en este navegador; si era el principal, pasa a otro rol que siga abierto
async function quitarAcceso(t, roleId) {
  await accesoRolRef(t, roleId).delete().catch(() => {});
  const ref = accesosCol(t).doc(t.uid);
  const p = await ref.get();
  if (p.exists && p.data().roleId !== roleId) return;
  const otros = (await accesosCol(t).where("uid", "==", t.uid).get()).docs
    .map((d) => d.data()).filter((d) => d.roleId !== roleId && d.expira?.toMillis?.() > Date.now())
    .sort((a, b) => (b.en?.toMillis?.() || 0) - (a.en?.toMillis?.() || 0));
  if (otros[0]) { const { uid, ...sig } = otros[0]; await ref.set(sig); } else await ref.delete().catch(() => {});
}

/* ═════════ rolEstado: ¿ya hay administrador? ¿puede esta cuenta crearlo? ═════════ */
exports.rolEstado = onCall(OPC, async (req) => {
  const t = await tienda(req.data, req.auth);
  const ya = await rolesCol(t).where("esAdmin", "==", true).limit(1).get();
  return { hayAdmin: !ya.empty, propietario: esPropietario(t) };
});

/* ═════════ rolLogin: usuario + contraseña → acceso ═════════ */
exports.rolLogin = onCall(OPC, async (req) => {
  const t = await tienda(req.data, req.auth);
  const usuario = normUsuario(req.data.usuario);
  const password = texto(req.data.password, 200, "La contraseña");
  await revisarBloqueo(t, usuario);
  const q = await rolesCol(t).where("usuario", "==", usuario).limit(5).get();
  let hallado = null;
  for (const d of q.docs) {
    const r = d.data();
    if (r.activo === false) continue;
    const c = await checkPass(password, r.passHash || r.passwordHash);
    if (c.ok) { hallado = { id: d.id, r, legacy: c.legacy }; break; }
  }
  if (!hallado) { await falloIntento(t, usuario); throw err("permission-denied", "Usuario o contraseña incorrectos."); }
  await okIntento(t, usuario);
  const { id, r } = hallado;
  const cambios = { ultimoAcceso: FieldValue.serverTimestamp() };
  if (hallado.legacy) { cambios.passHash = await hashPass(password); cambios.passwordHash = FieldValue.delete(); }
  await rolesCol(t).doc(id).set(cambios, { merge: true });
  const perfilRef = perfilesCol(t).doc(id);
  const perfil = await perfilRef.get();
  if (!perfil.exists || !perfil.data().usuario) await publicar(t, id, r); // roles del sistema anterior
  await perfilRef.set({ ultimoAcceso: FieldValue.serverTimestamp() }, { merge: true });
  const expira = await darAcceso(t, id, r);
  return sesionDe(id, r, expira);
});

/* ═════════ rolRenovar: sigue activo el rol? extiende el acceso ═════════ */
exports.rolRenovar = onCall(OPC, async (req) => {
  const t = await tienda(req.data, req.auth);
  const roleId = texto(req.data.roleId, 60, "El rol");
  // Acceso propio de este rol; si es de la versión anterior, estaba en accesos/{uid}
  let a = (await accesoRolRef(t, roleId).get()).data();
  const principal = (await accesosCol(t).doc(t.uid).get()).data();
  if (!a && principal?.roleId === roleId) a = principal;
  if (!a) throw err("permission-denied", "Tu sesión de rol no existe. Entra de nuevo.");
  const s = await rolesCol(t).doc(roleId).get();
  const r = s.data();
  if (!s.exists || r.activo === false || (r.pv || 1) !== (a.pv || 1)) {
    await quitarAcceso(t, roleId);
    throw err("permission-denied", "Tu acceso fue cambiado o desactivado por el administrador.");
  }
  // Renovar no le quita el puesto de "principal" a otro rol abierto en este navegador
  const expira = await darAcceso(t, roleId, r, { principal: !principal || principal.roleId === roleId || !(principal.expira?.toMillis?.() > Date.now()) });
  return sesionDe(roleId, r, expira);
});

/* ═════════ PIN / patrón de recuperación: entrar sin contraseña (verificado aquí) ═════════ */
exports.rolSecretoTipo = onCall(OPC, async (req) => {
  const t = await tienda(req.data, req.auth);
  const usuario = normUsuario(req.data.usuario);
  const q = await rolesCol(t).where("usuario", "==", usuario).limit(3).get();
  for (const d of q.docs) {
    if (d.data().activo === false) continue;
    const rec = (await perfilesCol(t).doc(d.id).get()).data()?.recuperacion;
    if (rec?.hash) return { roleId: d.id, tipo: rec.tipo };
  }
  throw err("not-found", "Ese usuario no tiene PIN ni patrón.");
});
exports.rolEntrarConSecreto = onCall(OPC, async (req) => {
  const t = await tienda(req.data, req.auth);
  const usuario = normUsuario(req.data.usuario);
  const hash = texto(req.data.hash, 64, "El PIN");
  await revisarBloqueo(t, usuario);
  const q = await rolesCol(t).where("usuario", "==", usuario).limit(3).get();
  for (const d of q.docs) {
    const r = d.data();
    if (r.activo === false) continue;
    const rec = (await perfilesCol(t).doc(d.id).get()).data()?.recuperacion?.hash;
    if (typeof rec === "string" && rec.length === hash.length && crypto.timingSafeEqual(Buffer.from(rec), Buffer.from(hash))) {
      await okIntento(t, usuario);
      await rolesCol(t).doc(d.id).set({ ultimoAcceso: FieldValue.serverTimestamp() }, { merge: true });
      const expira = await darAcceso(t, d.id, r);
      return sesionDe(d.id, r, expira);
    }
  }
  await falloIntento(t, usuario);
  throw err("permission-denied", "PIN o patrón incorrecto.");
});

/* ═════════ rolSalir ═════════ */
exports.rolSalir = onCall(OPC, async (req) => {
  const t = await tienda(req.data, req.auth);
  const roleId = typeof req.data.roleId === "string" ? req.data.roleId.slice(0, 60) : "";
  if (roleId) await quitarAcceso(t, roleId); // solo este rol: los demás roles de este navegador siguen abiertos
  else await accesosCol(t).doc(t.uid).delete().catch(() => {});
  return { ok: true };
});

/* ═════════ rolAdmin: crear / editar / borrar roles (solo administradores) ═════════ */
exports.rolAdmin = onCall(OPC, async (req) => {
  const t = await tienda(req.data, req.auth);
  const accion = req.data.accion;

  // Primer administrador del negocio: solo lo puede crear un PROPIETARIO, y solo si aún no hay ninguno
  if (accion === "bootstrap") {
    if (!esPropietario(t)) throw err("permission-denied", "Solo el propietario del negocio puede crear el administrador.");
    const ya = await rolesCol(t).where("esAdmin", "==", true).limit(1).get();
    if (!ya.empty) throw err("failed-precondition", "Este negocio ya tiene administrador.");
    const nombre = texto(req.data.nombre, 60, "El nombre"), usuario = normUsuario(req.data.usuario);
    const password = texto(req.data.password, 200, "La contraseña");
    if (password.length < 6) throw err("invalid-argument", "La contraseña debe tener al menos 6 caracteres.");
    const codigo = codigoRecuperacion();
    const r = { nombre, usuario, esAdmin: true, permisos: PERMISOS, activo: true, v: 1, pv: 1, creadoEn: FieldValue.serverTimestamp(), creadoPor: null,
      passHash: await hashPass(password), recoveryHash: await hashPass(codigo) };
    const ref = await rolesCol(t).add(r);
    await publicar(t, ref.id, r);
    const expira = await darAcceso(t, ref.id, r);
    return { sesion: sesionDe(ref.id, r, expira), codigoRecuperacion: codigo };
  }

  // Todo lo demás: quien llama debe ser administrador con acceso vigente
  const a = await accesoVigente(t);
  if (!a || !a.esAdmin) throw err("permission-denied", "Solo un administrador puede hacer esto.");

  if (accion === "crear") {
    const nombre = texto(req.data.nombre, 60, "El nombre"), usuario = normUsuario(req.data.usuario);
    const password = texto(req.data.password, 200, "La contraseña");
    if (password.length < 6) throw err("invalid-argument", "La contraseña debe tener al menos 6 caracteres.");
    const esAdmin = req.data.esAdmin === true;
    const permisos = esAdmin ? PERMISOS : normPermisos(req.data.permisos);
    if (!esAdmin && !permisos.length) throw err("invalid-argument", "Selecciona al menos un permiso.");
    const todos = await rolesCol(t).get();
    if (todos.size >= MAX_ROLES) throw err("resource-exhausted", "Límite de roles alcanzado.");
    if (todos.docs.some((d) => d.data().usuario === usuario)) throw err("already-exists", "Ese nombre de usuario ya existe.");
    const r = { nombre, usuario, esAdmin, permisos, activo: true, v: 1, pv: 1, creadoEn: FieldValue.serverTimestamp(), creadoPor: a.usuario || null, passHash: await hashPass(password) };
    let codigo = null;
    if (esAdmin) { codigo = codigoRecuperacion(); r.recoveryHash = await hashPass(codigo); }
    const ref = await rolesCol(t).add(r);
    await publicar(t, ref.id, r);
    return { roleId: ref.id, codigoRecuperacion: codigo };
  }

  // Limpieza y alta de copias públicas (perfiles_rol) de los roles del sistema anterior
  if (accion === "sincronizar") {
    const [roles, perfiles] = await Promise.all([rolesCol(t).get(), perfilesCol(t).get()]);
    const rolPorId = new Map(roles.docs.map((d) => [d.id, d.data()]));
    const tieneUsuario = (r) => typeof r?.usuario === "string" && r.usuario.trim() !== "";
    let publicados = 0, quitados = 0;
    // 1) Copias "fantasma": no hay rol real detrás (o el rol no tiene usuario/@). No las crea nadie: se quitan.
    for (const p of perfiles.docs) {
      const r = rolPorId.get(p.id);
      if (r && tieneUsuario(r)) continue;
      if (!r && tieneUsuario(p.data())) continue; // copia con usuario: no se toca, por si acaso
      await p.ref.delete();
      quitados++;
    }
    // 2) Roles reales sin copia pública (creados con el sistema anterior): se publican
    for (const d of roles.docs) {
      const r = d.data();
      if (!tieneUsuario(r)) continue;
      const p = perfiles.docs.find((x) => x.id === d.id)?.data();
      if (p && p.nombre && p.usuario && Array.isArray(p.permisos)) continue; // ya está al día
      await publicar(t, d.id, r);
      publicados++;
    }
    return { ok: true, publicados, quitados };
  }

  const roleId = texto(req.data.roleId, 60, "El rol");
  const ref = rolesCol(t).doc(roleId);
  const s = await ref.get();
  if (!s.exists) throw err("not-found", "Rol no encontrado.");
  const r = s.data();
  const admins = (await rolesCol(t).where("esAdmin", "==", true).get()).docs.filter((d) => d.data().activo !== false);
  const ultimoAdmin = r.esAdmin && admins.length <= 1 && admins[0]?.id === roleId;

  if (accion === "editar") {
    const cambios = {};
    if (req.data.nombre !== undefined) cambios.nombre = texto(req.data.nombre, 60, "El nombre");
    if (req.data.permisos !== undefined && !r.esAdmin) {
      cambios.permisos = normPermisos(req.data.permisos);
      if (!cambios.permisos.length) throw err("invalid-argument", "Selecciona al menos un permiso.");
    }
    if (req.data.activo !== undefined) {
      if (req.data.activo === false && ultimoAdmin) throw err("failed-precondition", "No puedes desactivar al único administrador.");
      cambios.activo = req.data.activo !== false;
    }
    const nuevo = { ...r, ...cambios, v: (r.v || 1) + 1 };
    await ref.set({ ...cambios, v: nuevo.v }, { merge: true });
    await publicar(t, roleId, nuevo);
    await actualizarAccesos(t, roleId, nuevo); // los permisos nuevos rigen al instante; si se desactivó, se cierra
    return { ok: true };
  }
  if (accion === "password") {
    const password = texto(req.data.password, 200, "La contraseña");
    if (password.length < 6) throw err("invalid-argument", "La contraseña debe tener al menos 6 caracteres.");
    const nuevo = { ...r, v: (r.v || 1) + 1, pv: (r.pv || 1) + 1 };
    await ref.set({ passHash: await hashPass(password), passwordHash: FieldValue.delete(), v: nuevo.v, pv: nuevo.pv }, { merge: true });
    await publicar(t, roleId, nuevo);
    await cerrarAccesos(t, roleId);
    return { ok: true };
  }
  if (accion === "borrar") {
    if (ultimoAdmin) throw err("failed-precondition", "No puedes borrar al único administrador.");
    await publicar(t, roleId, { ...r, activo: false, permisos: [] }); // limpia mozos / producción
    await ref.delete();
    await perfilesCol(t).doc(roleId).delete().catch(() => {});
    await cerrarAccesos(t, roleId);
    return { ok: true };
  }
  throw err("invalid-argument", "Acción desconocida.");
});

/* ═════════ rolRecuperar: administrador olvidó su contraseña (código de recuperación) ═════════ */
exports.rolRecuperar = onCall(OPC, async (req) => {
  const t = await tienda(req.data, req.auth);
  const usuario = normUsuario(req.data.usuario);
  const codigo = texto(req.data.codigo, 60, "El código").toUpperCase();
  const nueva = texto(req.data.nuevaPassword, 200, "La contraseña");
  if (nueva.length < 6) throw err("invalid-argument", "La contraseña debe tener al menos 6 caracteres.");
  await revisarBloqueo(t, usuario);
  const q = await rolesCol(t).where("usuario", "==", usuario).where("esAdmin", "==", true).limit(3).get();
  let hallado = null;
  for (const d of q.docs) {
    const rec = d.data().recoveryHash || d.data().recoveryCodeHash;
    const c = await checkPass(codigo, rec); // acepta el formato antiguo (SHA-256) una vez
    if (c.ok) { hallado = d; break; }
  }
  if (!hallado) { await falloIntento(t, usuario); throw err("permission-denied", "Usuario o código de recuperación incorrectos."); }
  await okIntento(t, usuario);
  const nuevoCodigo = codigoRecuperacion();
  const r = hallado.data();
  const v = (r.v || 1) + 1, pv = (r.pv || 1) + 1;
  await hallado.ref.set({ passHash: await hashPass(nueva), passwordHash: FieldValue.delete(), recoveryHash: await hashPass(nuevoCodigo), recoveryCodeHash: FieldValue.delete(), v, pv }, { merge: true });
  await publicar(t, hallado.id, { ...r, v });
  await cerrarAccesos(t, hallado.id);
  return { codigoRecuperacion: nuevoCodigo };
});

/* ═════════ negocioVincular: agrega la cuenta a propietario_id (solo si entró con un rol ADMIN) ═════════ */
exports.negocioVincular = onCall(OPC, async (req) => {
  const t = await tienda(req.data, req.auth);
  const a = await accesoVigente(t);
  if (!a) throw err("permission-denied", "Entra primero con tu usuario y contraseña del negocio.");
  // Un trabajador común NO se vuelve propietario: solo el administrador del negocio.
  if (a.esAdmin) await t.ref.update({ propietario_id: FieldValue.arrayUnion(t.uid) });
  return { propietario: !!a.esAdmin };
});

/* ═════════ Login / registro / perfil (copia local de las funciones de producción) ═════════ */
Object.assign(exports, require("./auth_geinz.js"));
