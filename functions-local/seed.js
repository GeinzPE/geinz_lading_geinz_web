// Datos de prueba para el entorno LOCAL (emuladores). No toca producción.
//   npm run seed        (con `npm run local` abierto en otra terminal)
// Crea: una cuenta de DUEÑO, una cuenta de trabajador, un negocio de prueba y un par de productos.
process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:8085";
process.env.FIREBASE_AUTH_EMULATOR_HOST = "127.0.0.1:9099";
const admin = require("firebase-admin");
admin.initializeApp({ projectId: "geinzworkapp" });
const db = admin.firestore();

const DEP = "lima", PROV = "lima", DIST = "miraflores", TID = "NEGOCIOPRUEBA0000001", ALIAS = "negocio-prueba";
const CUENTAS = [
  { uid: "dueno-test", email: "dueno@prueba.com", password: "prueba123", displayName: "Dueño de Prueba" },
  { uid: "trabajador-test", email: "trabajador@prueba.com", password: "prueba123", displayName: "Trabajador de Prueba" },
  { uid: "cliente-test", email: "cliente@prueba.com", password: "prueba123", displayName: "Cliente de Prueba" },
];

(async () => {
  for (const c of CUENTAS) {
    try { await admin.auth().deleteUser(c.uid); } catch {}
    await admin.auth().createUser({ uid: c.uid, email: c.email, password: c.password, displayName: c.displayName, emailVerified: true });
    await db.doc(`Trabajadores_Usuarios_Drivers/users/users/${c.uid}`).set({ nombre: c.displayName, correo: c.email, uid: c.uid });
  }
  const ruta = `Tiendas/peru/departamento/${DEP}/provincia/${PROV}/distrito/${DIST}/tiendas/${TID}`;
  // Empieza SIN roles: el propietario crea el administrador desde el panel
  for (const sub of ["roles", "perfiles_rol", "accesos", "roles_intentos", "mozos", "remitentes_insumos", "produccion_lectores", "produccion_editores"]) {
    await db.recursiveDelete(db.collection(`${ruta}/${sub}`));
  }
  await db.doc(ruta).set({
    nombre_tienda: "Negocio de Prueba", alias_key: ALIAS, propietario_id: ["dueno-test"], propietario: "dueno-test",
    categoria_tienda: "restaurante", creado: admin.firestore.FieldValue.serverTimestamp(),
  });
  await db.doc(`alias_tiendas/${ALIAS}`).set({ id: TID, localidad: DIST, distrito: DIST, departamento: DEP, provincia: PROV, pais: "peru" });
  await db.doc(`Trabajadores_Usuarios_Drivers/users/users/dueno-test`).set({
    tienda_propietario: { id_negocio: TID, departamento: DEP, provincia: PROV, distrito: DIST },
    mis_negocios: { [TID]: { id_negocio: TID, departamento: DEP, provincia: PROV, distrito: DIST, nombre: "Negocio de Prueba" } },
  }, { merge: true });
  // Plan del negocio: habilita todas las secciones del dashboard (si no, el menú queda casi vacío)
  await db.doc(`Tiendas/peru/departamento/${DEP}/provincia/${PROV}/distrito/${DIST}/tiendas_servicios_geinz_activos/${TID}`).set({
    mi_negocio: { perfil: true, comprobantes: true, mis_trabajadores: true, legal: true },
    operacion_ventas: { pedidos_vivos: { activo: true, mesa: { activo: true, mozos: { activo: true } } }, produtos: true, historial_ventas: true, historial_gastos: true, insumos: true },
    cliente_y_fidelizacion: { mis_usuarios: true, cupones_puntos: true, publicidad_ofertas: true, miqr: true, formulario: true },
    panel_admin: { plan: "pro (prueba)", roles_max: 10, tipo_tienda: "fisica" },
  });
  await db.doc(`${ruta}/productos/bebidas`).set({ nombre: "Bebidas" });
  await db.doc(`${ruta}/productos/bebidas/bebidas/inca-kola`).set({ nombre: "Inca Kola 500ml", precio: 4, stock: 20 });
  await db.doc(`${ruta}/productos/bebidas/bebidas/chicha`).set({ nombre: "Chicha morada", precio: 5, stock: 10 });
  console.log(`
Listo. Datos de prueba creados (solo en los emuladores):
  Negocio : ${TID}   (alias: ${ALIAS})
  Cuentas : dueno@prueba.com / trabajador@prueba.com / cliente@prueba.com   contraseña: prueba123

  Dashboard del negocio:
  http://localhost:5000/dasboard/panel_perfil.html?id=${TID}&localidad=${DIST}&departamento=${DEP}&provincia=${PROV}
`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
