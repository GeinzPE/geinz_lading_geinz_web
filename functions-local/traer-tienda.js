// Copia UNA tienda real de producción al EMULADOR (todo su contenido).
//   · Producción: SOLO LECTURA (usa tu sesión de `firebase login`, igual que el CLI).
//   · Escribe únicamente en el emulador de tu PC (127.0.0.1:8085). Lo que cambies en local NO vuelve a producción.
//
//   npm run traer-tienda -- <idNegocio> <departamento> <provincia> <distrito> [--propietario correo]
//   Ejemplo: npm run traer-tienda -- 4wQCFS8KXsZyJPRnFNFE lima barranca barranca --propietario tucorreo@gmail.com
//
// No se copian `roles`, `accesos`, `roles_intentos` ni `perfiles_rol`: ahí viven las contraseñas viejas de los
// trabajadores; con el sistema nuevo los roles se crean de nuevo desde el panel.
const path = require("path");
const { execSync } = require("child_process");

const args = process.argv.slice(2);
const pos = args.filter((a, i) => !a.startsWith("--") && !(args[i - 1] || "").startsWith("--"));
const opt = (n) => { const i = args.indexOf("--" + n); return i >= 0 ? args[i + 1] : null; };
const [ID, DEP, PROV, DIST] = pos;
if (!ID || !DEP || !PROV || !DIST) {
  console.log("Uso: npm run traer-tienda -- <idNegocio> <departamento> <provincia> <distrito> [--propietario correo]");
  process.exit(1);
}
const PROJ = "geinzworkapp";
const PROD = `https://firestore.googleapis.com/v1/projects/${PROJ}/databases/(default)/documents`;
const EMU = `http://127.0.0.1:8085/v1/projects/${PROJ}/databases/(default)/documents`;
const OMITIR = new Set(["roles", "accesos", "roles_intentos", "perfiles_rol"]);

// Acceso de solo lectura: el mismo que usa el CLI de Firebase con tu sesión iniciada
const npmRoot = execSync("npm root -g").toString().trim();
const lib = (f) => require(path.join(npmRoot, "firebase-tools", "lib", f));
const apiv2 = lib("apiv2.js"), authCli = lib("auth.js");
const cuentaCli = authCli.getGlobalDefaultAccount();
if (!cuentaCli?.tokens?.refresh_token) { console.log("No hay sesión de Firebase CLI. Ejecuta: firebase login"); process.exit(1); }
apiv2.setRefreshToken(cuentaCli.tokens.refresh_token);
const getAccessToken = apiv2.getAccessToken;
let token = null, tokenEn = 0;
async function tk() { if (!token || Date.now() - tokenEn > 30 * 60 * 1000) { token = await getAccessToken(); tokenEn = Date.now(); } return token; }

const enc = (p) => p.split("/").map(encodeURIComponent).join("/");
async function leer(url, cuerpo) {
  for (let intento = 0; intento < 4; intento++) {
    const r = await fetch(url, cuerpo
      ? { method: "POST", headers: { Authorization: "Bearer " + (await tk()), "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) }
      : { method: "GET", headers: { Authorization: "Bearer " + (await tk()) } });
    if (r.status === 404) return null;
    if (r.status === 401) { token = null; continue; }
    if (r.status === 429 || r.status >= 500) { await new Promise((s) => setTimeout(s, 800 * (intento + 1))); continue; }
    if (!r.ok) throw new Error(`Lectura ${r.status}: ${(await r.text()).slice(0, 200)}`);
    return r.json();
  }
  throw new Error("Lectura fallida: " + url);
}
async function escribir(docPath, fields) {
  const r = await fetch(`${EMU}/${enc(docPath)}`, { method: "PATCH", headers: { Authorization: "Bearer owner", "Content-Type": "application/json" }, body: JSON.stringify({ fields: fields || {} }) });
  if (!r.ok) throw new Error(`Escritura local ${r.status}: ${(await r.text()).slice(0, 200)}`);
}
const rutaDe = (nombre) => nombre.split("/documents/")[1];

const cuenta = {};
let total = 0;
async function enLotes(items, n, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const it = items[i++]; await fn(it); } }));
}

async function copiarDoc(docPath, fields, tieneCampos) {
  if (tieneCampos) { await escribir(docPath, fields); total++; const col = docPath.split("/").slice(-2, -1)[0]; cuenta[col] = (cuenta[col] || 0) + 1; if (total % 200 === 0) console.log(`   … ${total} documentos`); }
  const cols = (await leer(`${PROD}/${enc(docPath)}:listCollectionIds`, { pageSize: 200 }))?.collectionIds || [];
  for (const c of cols) if (!OMITIR.has(c)) await copiarColeccion(`${docPath}/${c}`);
}
async function copiarColeccion(colPath) {
  let tok = "";
  do {
    const r = await leer(`${PROD}/${enc(colPath)}?pageSize=300&showMissing=true${tok ? "&pageToken=" + encodeURIComponent(tok) : ""}`);
    const docs = r?.documents || [];
    await enLotes(docs, 6, (d) => copiarDoc(rutaDe(d.name), d.fields, !!d.createTime));
    tok = r?.nextPageToken || "";
  } while (tok);
}
async function copiarUno(docPath) {
  const d = await leer(`${PROD}/${enc(docPath)}`);
  if (!d) return false;
  await copiarDoc(docPath, d.fields, true);
  return true;
}

(async () => {
  const base = `Tiendas/peru/departamento/${DEP}/provincia/${PROV}/distrito/${DIST}`;
  console.log(`\nLeyendo de PRODUCCIÓN (solo lectura) → escribiendo en el EMULADOR local`);
  console.log(`Tienda: ${ID}  (${DEP} · ${PROV} · ${DIST})\n`);

  if (!(await copiarUno(`${base}/tiendas/${ID}`))) { console.log("✘ No encontré esa tienda en producción. Revisa el ID y la ubicación."); process.exit(1); }
  console.log("✔ Tienda y todas sus subcolecciones copiadas");
  if (await copiarUno(`${base}/tiendas_servicios_geinz_activos/${ID}`)) console.log("✔ Plan / servicios activos copiados");
  for (const p of [`lugares/${ID}`, `insumos_enlaces/${ID}`]) if (await copiarUno(p)) console.log(`✔ ${p} copiado`);
  // Alias de la tienda (el documento alias_tiendas/<alias> tiene id = ID)
  const q = await leer(`${PROD}:runQuery`, { structuredQuery: { from: [{ collectionId: "alias_tiendas" }], where: { fieldFilter: { field: { fieldPath: "id" }, op: "EQUAL", value: { stringValue: ID } } }, limit: 5 } });
  for (const x of q || []) if (x.document) { await escribir(rutaDe(x.document.name), x.document.fields); total++; console.log(`✔ alias copiado: ${rutaDe(x.document.name)}`); }

  // Tu cuenta del emulador pasa a ser propietaria (se conserva el propietario original)
  const correo = opt("propietario");
  if (correo) {
    process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:8085"; process.env.FIREBASE_AUTH_EMULATOR_HOST = "127.0.0.1:9099";
    const admin = require("firebase-admin"); const { FieldValue } = require("firebase-admin/firestore");
    admin.initializeApp({ projectId: PROJ });
    try {
      const uid = (await admin.auth().getUserByEmail(correo)).uid;
      await admin.firestore().doc(`${base}/tiendas/${ID}`).set({ propietario_id: FieldValue.arrayUnion(uid) }, { merge: true });
      console.log(`✔ ${correo} agregado como propietario en el emulador`);
    } catch { console.log(`⚠ No hay cuenta ${correo} en el emulador: entra una vez al login local con ella y repite el comando.`); }
  }

  console.log(`\nListo: ${total} documentos copiados.`);
  console.log(Object.entries(cuenta).sort((a, b) => b[1] - a[1]).map(([c, n]) => `   ${String(n).padStart(5)}  ${c}`).join("\n"));
  console.log("\nNo se copiaron los roles (contraseñas): créalos de nuevo desde el panel. Lo que cambies en local NO se envía a producción.\n");
  process.exit(0);
})().catch((e) => { console.error("\n✘ Error:", e.message); process.exit(1); });
