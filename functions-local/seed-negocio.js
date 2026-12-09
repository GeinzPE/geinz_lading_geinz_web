// Crea en el EMULADOR una copia de prueba de un negocio real (mismo ID y ubicación), para poder
// escribir su ID en el login local. No lee ni toca producción: solo escribe en tu PC.
//
//   node functions-local/seed-negocio.js <idNegocio> <departamento> <provincia> <distrito> "<nombre>" <correoPropietario> [alias]
//
// Ejemplo:
//   node functions-local/seed-negocio.js 4wQCFS8KXsZyJPRnFNFE lima barranca barranca "Minimarket Solis" tucorreo@gmail.com minimarketsolis6359
//
// El correo debe ser el de una cuenta que ya hayas usado en el login local (Google simulado o correo/contraseña).
process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:8085";
process.env.FIREBASE_AUTH_EMULATOR_HOST = "127.0.0.1:9099";
const admin = require("firebase-admin");
admin.initializeApp({ projectId: "geinzworkapp" });
const db = admin.firestore();
const { FieldValue } = require("firebase-admin/firestore");

const [id, dep, prov, dist, nombre, correo, aliasArg] = process.argv.slice(2);
if (!id || !dep || !prov || !dist || !nombre || !correo) {
  console.log('Uso: node functions-local/seed-negocio.js <idNegocio> <departamento> <provincia> <distrito> "<nombre>" <correo> [alias]');
  process.exit(1);
}
const slug = (t) => String(t).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
const [D, P, S] = [slug(dep), slug(prov), slug(dist)];
const alias = aliasArg || slug(nombre);

(async () => {
  let uid;
  try { uid = (await admin.auth().getUserByEmail(correo)).uid; }
  catch { console.log(`⚠ No hay ninguna cuenta con el correo ${correo} en el emulador. Entra una vez al login local con ella y repite este comando.`); process.exit(1); }

  const ruta = `Tiendas/peru/departamento/${D}/provincia/${P}/distrito/${S}`;
  await db.doc(`${ruta}/tiendas/${id}`).set({
    nombre_tienda: nombre, alias_key: alias, propietario_id: FieldValue.arrayUnion(uid), propietario: uid,
    categoria_tienda: "minimarket", copia_local_de_prueba: true,
  }, { merge: true });
  await db.doc(`alias_tiendas/${alias}`).set({ id, localidad: S, distrito: S, departamento: D, provincia: P, pais: "peru" }, { merge: true });
  await db.doc(`${ruta}/tiendas_servicios_geinz_activos/${id}`).set({
    mi_negocio: { perfil: true, comprobantes: true, mis_trabajadores: true, legal: true },
    operacion_ventas: { pedidos_vivos: { activo: true, mesa: { activo: true, mozos: { activo: true } } }, produtos: true, historial_ventas: true, historial_gastos: true, insumos: true },
    cliente_y_fidelizacion: { mis_usuarios: true, cupones_puntos: true, publicidad_ofertas: true, miqr: true, formulario: true },
    panel_admin: { plan: "basico (copia local)", roles_max: 10, tipo_tienda: "virtual" },
  }, { merge: true });
  await db.doc(`Trabajadores_Usuarios_Drivers/users/users/${uid}`).set({
    mis_negocios: { [id]: { id_negocio: id, departamento: D, provincia: P, distrito: S, nombre } },
  }, { merge: true });

  console.log(`\nListo. Copia local de "${nombre}" creada en el emulador.
  ID: ${id}   Ubicación: ${D} · ${P} · ${S}   Propietario: la cuenta ${correo}
  Escribe ese ID en el login local (Acceder al panel). Como no hay administrador, te pedirá crearlo.\n`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
