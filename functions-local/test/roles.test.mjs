// Pruebas del login de roles + reglas de Firestore, contra los EMULADORES (nada de producción).
//   1) npm run local   (otra terminal)      2) npm run seed      3) npm run test:roles
import { initializeApp } from "firebase/app";
import { getAuth, connectAuthEmulator, signInWithEmailAndPassword, signInAnonymously, signOut } from "firebase/auth";
import { getFirestore, connectFirestoreEmulator, doc, getDoc, getDocs, collection, setDoc, updateDoc, deleteDoc, addDoc, arrayUnion } from "firebase/firestore";
import { getFunctions, connectFunctionsEmulator, httpsCallable } from "firebase/functions";

const DEP = "lima", PROV = "lima", DIST = "miraflores", TID = "NEGOCIOPRUEBA0000001";
const NEG = { tid: TID, dep: DEP, prov: PROV, dist: DIST };
const RUTA = `Tiendas/peru/departamento/${DEP}/provincia/${PROV}/distrito/${DIST}/tiendas/${TID}`;

let ok = 0, mal = 0;
const check = (nombre, cond, extra = "") => { if (cond) { ok++; console.log("  ✔", nombre); } else { mal++; console.log("  ✘ FALLA:", nombre, extra); } };

async function cliente(nombre, email) {
  const app = initializeApp({ apiKey: "x", projectId: "geinzworkapp" }, nombre);
  const auth = getAuth(app); connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  const db = getFirestore(app); connectFirestoreEmulator(db, "127.0.0.1", 8085);
  const fn = getFunctions(app, "southamerica-east1"); connectFunctionsEmulator(fn, "127.0.0.1", 5001);
  if (email) await signInWithEmailAndPassword(auth, email, "prueba123"); else if (email === null) await signInAnonymously(auth);
  const llamar = async (n, d) => { try { return { r: (await httpsCallable(fn, n)({ ...NEG, ...d })).data }; } catch (e) { return { e }; } };
  return { auth, db, llamar };
}
const puede = async (p) => { try { await p(); return true; } catch (e) { if (/permission|PERMISSION|insufficient/i.test(String(e.code) + e.message)) return false; throw e; } };

console.log("\n== Preparación: cuentas ==");
const dueno = await cliente("dueno", "dueno@prueba.com");
const trab = await cliente("trab", "trabajador@prueba.com");
const cli = await cliente("cli", "cliente@prueba.com");
const visita = await cliente("visita", undefined);

// Limpia roles de corridas anteriores (como Admin vía emulador no es posible desde aquí: se reutiliza el estado actual)
console.log("\n== 1. Primer administrador ==");
let est = await dueno.llamar("rolEstado", {});
console.log("   estado:", JSON.stringify(est.r || est.e?.message));
if (est.r && !est.r.hayAdmin) {
  const t = await trab.llamar("rolAdmin", { accion: "bootstrap", nombre: "Hack", usuario: "hack", password: "123456" });
  check("una cuenta que NO es propietaria no puede crear el administrador", !!t.e);
  const b = await dueno.llamar("rolAdmin", { accion: "bootstrap", nombre: "Admin", usuario: "admin", password: "admin123" });
  check("el propietario crea el administrador", !!b.r?.sesion?.esAdmin, b.e?.message);
  check("devuelve código de recuperación", /^[0-9A-F]{4}-/.test(b.r?.codigoRecuperacion || ""));
} else console.log("   (ya existía administrador: se reutiliza)");
const d2 = await dueno.llamar("rolLogin", { usuario: "admin", password: "admin123" });
check("login del administrador", !!d2.r?.esAdmin, d2.e?.message);

console.log("\n== 2. El administrador crea trabajadores ==");
const lista = async () => (await getDocs(collection(dueno.db, `${RUTA}/perfiles_rol`))).docs.map((d) => ({ id: d.id, ...d.data() }));
for (const r of await lista()) if (r.usuario === "cajero") await dueno.llamar("rolAdmin", { accion: "borrar", roleId: r.id });
const c = await dueno.llamar("rolAdmin", { accion: "crear", nombre: "Cajero", usuario: "cajero", password: "cajero123", permisos: ["perfil", "comprobantes", "historial"] });
check("crea el rol Cajero", !!c.r?.roleId, c.e?.message);
const roleId = c.r?.roleId;
const dup = await dueno.llamar("rolAdmin", { accion: "crear", nombre: "Otro", usuario: "cajero", password: "cajero123", permisos: ["perfil"] });
check("no permite usuario repetido", !!dup.e);
const corta = await dueno.llamar("rolAdmin", { accion: "crear", nombre: "X", usuario: "corto", password: "123", permisos: ["perfil"] });
check("rechaza contraseñas cortas", !!corta.e);
const sinAdm = await trab.llamar("rolAdmin", { accion: "crear", nombre: "Y", usuario: "yy", password: "123456", permisos: ["perfil"] });
check("quien no es administrador no puede crear roles", !!sinAdm.e);

console.log("\n== 3. Login del trabajador (verificado en el servidor) ==");
const mal1 = await trab.llamar("rolLogin", { usuario: "cajero", password: "equivocada" });
check("contraseña incorrecta → rechazada", !!mal1.e && /incorrectos/.test(mal1.e.message));
const lg = await trab.llamar("rolLogin", { usuario: "cajero", password: "cajero123" });
check("contraseña correcta → entra con sus permisos", lg.r?.permisos?.includes("historial") && !lg.r.esAdmin, lg.e?.message);
check("el login no devuelve ninguna contraseña", !JSON.stringify(lg.r).match(/pass|hash/i));

console.log("\n== 4. Reglas: lo que el Cajero SÍ y NO puede hacer ==");
check("NO puede leer la colección roles (contraseñas)", !(await puede(() => getDocs(collection(trab.db, `${RUTA}/roles`)))));
check("NO puede leer un rol puntual", !(await puede(() => getDoc(doc(trab.db, `${RUTA}/roles/${roleId}`)))));
check("puede leer SU perfil de rol", await puede(() => getDoc(doc(trab.db, `${RUTA}/perfiles_rol/${roleId}`))));
check("NO puede listar todos los roles", !(await puede(() => getDocs(collection(trab.db, `${RUTA}/perfiles_rol`)))));
check("puede editar el perfil de la tienda (permiso perfil)", await puede(() => updateDoc(doc(trab.db, RUTA), { descripcion: "hola" })));
check("NO puede cambiarse a propietario (propietario_id)", !(await puede(() => updateDoc(doc(trab.db, RUTA), { propietario_id: arrayUnion("trabajador-test") }))));
check("NO puede crear productos (no tiene el permiso)", !(await puede(() => setDoc(doc(trab.db, `${RUTA}/productos/bebidas/bebidas/nuevo`), { nombre: "x" }))));
check("NO puede editar productos", !(await puede(() => updateDoc(doc(trab.db, `${RUTA}/productos/bebidas/bebidas/chicha`), { stock: 0 }))));
check("puede leer la carta (pública)", await puede(() => getDoc(doc(trab.db, `${RUTA}/productos/bebidas/bebidas/chicha`))));
check("puede leer caja (historial lo permite)", await puede(() => getDocs(collection(trab.db, `${RUTA}/caja`))));
check("NO puede escribir en caja", !(await puede(() => addDoc(collection(trab.db, `${RUTA}/caja`), { monto: 1 }))));
check("NO puede ver ni escribir mozos", !(await puede(() => getDocs(collection(trab.db, `${RUTA}/mozos`)))));
check("NO puede tocar la sesión de otro (accesos)", !(await puede(() => getDoc(doc(trab.db, `${RUTA}/accesos/dueno-test`)))));
check("NO puede escribirse un acceso a mano", !(await puede(() => setDoc(doc(trab.db, `${RUTA}/accesos/trabajador-test`), { esAdmin: true, permisos: ["productos"], roleId, expira: new Date(Date.now() + 1e9) }))));
const vin = await trab.llamar("negocioVincular", {});
check("vincular con un rol no-admin NO lo hace propietario", vin.r?.propietario === false, vin.e?.message);
const prop = (await getDoc(doc(dueno.db, RUTA))).data().propietario_id;
check("propietario_id sigue solo con el dueño", prop.length === 1 && prop[0] === "dueno-test", JSON.stringify(prop));

console.log("\n== 5. Cliente sin rol y visita sin cuenta ==");
check("cliente: NO puede editar productos", !(await puede(() => updateDoc(doc(cli.db, `${RUTA}/productos/bebidas/bebidas/chicha`), { stock: 0 }))));
check("cliente: NO puede leer roles", !(await puede(() => getDocs(collection(cli.db, `${RUTA}/roles`)))));
check("cliente: puede crear un pedido", await puede(() => addDoc(collection(cli.db, `${RUTA}/pedidos`), { cliente: "x", total: 10 })));
check("visita: puede ver la carta", await puede(() => getDoc(doc(visita.db, `${RUTA}/productos/bebidas/bebidas/chicha`))));
check("visita: NO puede editar nada", !(await puede(() => updateDoc(doc(visita.db, RUTA), { nombre_tienda: "hack" }))));
check("visita: NO puede leer caja", !(await puede(() => getDocs(collection(visita.db, `${RUTA}/caja`)))));
check("cliente: NO puede loguearse con un rol inexistente", !!(await cli.llamar("rolLogin", { usuario: "noexiste", password: "xxxxxx" })).e);

console.log("\n== 6. Cambiar permisos en vivo ==");
const ed = await dueno.llamar("rolAdmin", { accion: "editar", roleId, permisos: ["perfil", "comprobantes", "historial", "productos"] });
check("el administrador agrega el permiso Productos", !!ed.r?.ok, ed.e?.message);
check("al instante puede editar productos", await puede(() => updateDoc(doc(trab.db, `${RUTA}/productos/bebidas/bebidas/chicha`), { stock: 7 })));
check("pero sigue sin poder escribir en caja", !(await puede(() => addDoc(collection(trab.db, `${RUTA}/caja`), { monto: 1 }))));
const ed2 = await dueno.llamar("rolAdmin", { accion: "editar", roleId, permisos: ["perfil"] });
check("le quitan permisos", !!ed2.r?.ok);
check("al instante ya NO puede editar productos", !(await puede(() => updateDoc(doc(trab.db, `${RUTA}/productos/bebidas/bebidas/chicha`), { stock: 9 }))));

console.log("\n== 7. Contraseña nueva, desactivar y borrar ==");
const pw = await dueno.llamar("rolAdmin", { accion: "password", roleId, password: "nueva1234" });
check("el administrador cambia la contraseña", !!pw.r?.ok);
check("su sesión anterior se cierra (ya no puede editar la tienda)", !(await puede(() => updateDoc(doc(trab.db, RUTA), { descripcion: "otra" }))));
check("la renovación con la sesión vieja falla", !!(await trab.llamar("rolRenovar", { roleId })).e);
check("la contraseña vieja ya no sirve", !!(await trab.llamar("rolLogin", { usuario: "cajero", password: "cajero123" })).e);
const lg2 = await trab.llamar("rolLogin", { usuario: "cajero", password: "nueva1234" });
check("entra con la contraseña nueva", !!lg2.r?.roleId, lg2.e?.message);
await dueno.llamar("rolAdmin", { accion: "editar", roleId, activo: false });
check("rol desactivado → pierde acceso al instante", !(await puede(() => updateDoc(doc(trab.db, RUTA), { descripcion: "x" }))));
check("rol desactivado → no puede volver a entrar", !!(await trab.llamar("rolLogin", { usuario: "cajero", password: "nueva1234" })).e);
await dueno.llamar("rolAdmin", { accion: "editar", roleId, activo: true });

console.log("\n== 8. Fuerza bruta ==");
let bloqueado = false;
for (let i = 0; i < 7; i++) { const r = await cli.llamar("rolLogin", { usuario: "cajero", password: "mala" + i }); if (r.e && /Espera|intentos/.test(r.e.message)) bloqueado = true; }
check("tras varios intentos fallidos se bloquea", bloqueado);
const sigue = await trab.llamar("rolLogin", { usuario: "cajero", password: "nueva1234" });
check("mientras está bloqueado ni la contraseña correcta entra", !!sigue.e && /Espera|intentos/.test(sigue.e.message));

console.log("\n== 9. Administrador de rol en una cuenta distinta al dueño ==");
// (el bloqueo anterior es por usuario "cajero"; el admin usa otro usuario)
const adm = await cli.llamar("rolLogin", { usuario: "admin", password: "admin123" });
check("el admin entra desde otra cuenta de Google", !!adm.r?.esAdmin, adm.e?.message);
check("y puede editar productos (es administrador del negocio)", await puede(() => updateDoc(doc(cli.db, `${RUTA}/productos/bebidas/bebidas/chicha`), { stock: 3 })));
check("pero la lista de roles sigue siendo ilegible (contraseñas)", !(await puede(() => getDocs(collection(cli.db, `${RUTA}/roles`)))));
const ultimo = await cli.llamar("rolAdmin", { accion: "borrar", roleId: adm.r.roleId });
check("no se puede borrar al ÚNICO administrador", !!ultimo.e);

console.log(`\nRESULTADO: ${ok} bien, ${mal} mal`);
process.exit(mal ? 1 : 0);
