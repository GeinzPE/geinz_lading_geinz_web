// Capa de datos de la carta digital Geinz.
// - Modo Firebase: Auth (correo), Firestore (cartas_wa/{slug}) y Storage (cartas_wa/{uid}/...).
// - Modo demo (?demo en la URL): todo vive en localStorage, sin cuenta. Sirve para probar y enseñar.
import { CARTA_DEMO } from "./demo.js";

// Mismo proyecto que el hosting y que tus funciones (geinzworkapp): ahí viven las licencias que controla el administrador.
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyBFV4SF7hMFifKz45GaBiu2xwTq7T_gxBQ",
  authDomain: "geinztech.com",
  projectId: "geinzworkapp",
  storageBucket: "geinzworkapp.appspot.com",
  messagingSenderId: "921389328767",
  appId: "1:921389328767:web:dc6fffc43a51444f5b524a",
};
const SDK = "https://www.gstatic.com/firebasejs/10.12.0";
const COLECCION = "cartas_wa";
const LS_DEMO = "geinz_carta_demo_v1";

const params = new URLSearchParams(location.search);
if (params.has("demo")) sessionStorage.setItem("geinz_carta_modo", "demo");
export const MODO_DEMO = sessionStorage.getItem("geinz_carta_modo") === "demo" || params.get("r") === "demo";

// ---------- utilidades ----------
export const nuevoId = (p = "") => p + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3);

export function slugify(t) {
  return (t || "")
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
}

// ---------- Validaciones compartidas (panel y guardado) ----------
export const RESERVADOS = ["admin", "demo", "api", "carta", "c", "login", "www", "geinz", "app", "static", "img", "css", "js",
  "test", "null", "undefined", "perfil", "dashboard", "dasboard", "pedidos", "legal", "soporte", "ayuda", "index"];
export const MAX_PRODUCTOS = 300;
export const MAX_BANNERS = 10;
export const MAX_BYTES_DOC = 900 * 1024; // Firestore admite 1 MiB por documento

// Perú: si escriben 9 dígitos que empiezan en 9 (celular), se le agrega el 51.
export function normalizarWhatsapp(v) {
  let d = String(v || "").replace(/\D/g, "");
  if (d.length === 9 && d[0] === "9") d = "51" + d;
  return d;
}
export function whatsappValido(v) {
  const d = normalizarWhatsapp(v);
  if (d.startsWith("51")) return d.length === 11 && d[2] === "9";
  return d.length >= 10 && d.length <= 15;
}
export function formatoWhatsapp(v) {
  const d = normalizarWhatsapp(v);
  return d.startsWith("51") && d.length === 11 ? `+51 ${d.slice(2, 5)} ${d.slice(5, 8)} ${d.slice(8)}` : d ? `+${d}` : "";
}
export function motivoSlugInvalido(s) {
  if (!s || s.length < 3) return "Mínimo 3 letras o números.";
  if (RESERVADOS.includes(s)) return "Ese nombre está reservado. Prueba con otro.";
  return "";
}
export const hayEntrega = (c) => !!(c.entrega && (c.entrega.delivery || c.entrega.recojo || c.entrega.mesa));

// Qué le falta a la carta para poder compartirse. `ir` es la pestaña del panel donde se arregla.
export function pendientes(c) {
  const p = [];
  if (!c.nombre?.trim()) p.push({ texto: "Ponle nombre a tu negocio", ir: "negocio" });
  if (!whatsappValido(c.whatsapp)) p.push({ texto: c.whatsapp ? "Revisa tu número de WhatsApp: no parece válido" : "Agrega tu WhatsApp para recibir pedidos", ir: "negocio" });
  if (!hayEntrega(c)) p.push({ texto: "Elige al menos una forma de entrega", ir: "negocio" });
  if (!(c.productos || []).some((x) => x.disponible !== false)) p.push({ texto: "Agrega al menos un producto disponible", ir: "productos" });
  if (c.activa === false) p.push({ texto: "Tu carta está en pausa: los clientes no pueden pedir", ir: "negocio" });
  return p;
}
export function sugerencias(c) {
  const s = [];
  if (!c.logo) s.push("Sube tu logo");
  if (!c.portada) s.push("Agrega una foto de portada");
  if (!c.horario?.trim()) s.push("Indica tu horario");
  if ((c.productos || []).some((x) => x.disponible !== false && !x.imagen)) s.push("Hay productos sin foto");
  return s;
}

// Deja la carta con tipos y límites seguros antes de guardarla.
export function limpiarCarta(c) {
  const t = (v, n) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
  const num = (v, max) => { const n = Math.round((parseFloat(String(v).replace(",", ".")) || 0) * 100) / 100; return Math.min(Math.max(n, 0), max); };
  const url = (v) => (/^(https:\/\/|data:image\/)/.test(String(v || "")) ? String(v) : "");
  c.nombre = t(c.nombre, 50); c.descripcion = t(c.descripcion, 140); c.horario = t(c.horario, 60); c.direccion = t(c.direccion, 100);
  c.whatsapp = normalizarWhatsapp(c.whatsapp);
  c.color = /^#[0-9a-f]{6}$/i.test(c.color || "") ? c.color : "#00c389";
  c.moneda = ["S/", "$", "€", "Bs", "Q", "₡"].includes(c.moneda) ? c.moneda : "S/";
  c.costoDelivery = num(c.costoDelivery, 999);
  c.logo = url(c.logo); c.portada = url(c.portada);
  c.entrega = { delivery: !!c.entrega?.delivery, recojo: !!c.entrega?.recojo, mesa: !!c.entrega?.mesa };
  c.pagos = [...new Set((c.pagos || []).map((x) => t(x, 20)).filter(Boolean))].slice(0, 10);
  c.activa = c.activa !== false;
  c.categorias = (c.categorias || []).map((k) => ({ id: k.id, nombre: t(k.nombre, 40) || "Sin nombre" }));
  const idsCat = new Set(c.categorias.map((k) => k.id));
  c.productos = (c.productos || []).slice(0, MAX_PRODUCTOS).map((p) => ({
    id: p.id, categoriaId: idsCat.has(p.categoriaId) ? p.categoriaId : (c.categorias[0]?.id || ""),
    nombre: t(p.nombre, 60), descripcion: t(p.descripcion, 180), precio: num(p.precio, 99999), imagen: url(p.imagen),
    disponible: p.disponible !== false, destacado: !!p.destacado,
    grupos: (p.grupos || []).slice(0, 10).map((g) => {
      const opciones = (g.opciones || []).slice(0, 30).map((o) => ({ id: o.id, nombre: t(o.nombre, 40), precio: num(o.precio, 9999) })).filter((o) => o.nombre);
      const multiple = g.tipo === "multiple";
      return { id: g.id, nombre: t(g.nombre, 40), tipo: multiple ? "multiple" : "unico", obligatorio: !!g.obligatorio,
        max: multiple ? Math.min(Math.max(parseInt(g.max) || opciones.length, 1), Math.max(opciones.length, 1)) : 1, opciones };
    }).filter((g) => g.nombre && g.opciones.length),
  })).filter((p) => p.nombre);
  // Banners de promociones: imagen obligatoria, poco texto y, si se quiere, un producto al que lleva.
  const idsProd = new Set(c.productos.map((p) => p.id));
  c.banners = (c.banners || []).slice(0, MAX_BANNERS).map((b) => ({
    id: b.id, imagen: url(b.imagen), titulo: t(b.titulo, 40), texto: t(b.texto, 90),
    productoId: idsProd.has(b.productoId) ? b.productoId : "", activo: b.activo !== false,
  })).filter((b) => b.imagen);
  return c;
}

export function cartaVacia(uid, nombre = "Mi restaurante") {
  return {
    slug: "", ownerUid: uid, nombre, descripcion: "", logo: "", portada: "",
    color: "#00c389", whatsapp: "", moneda: "S/", horario: "", direccion: "",
    entrega: { delivery: true, recojo: true, mesa: false }, costoDelivery: 0,
    pagos: ["Yape", "Plin", "Efectivo"], activa: true,
    categorias: [{ id: nuevoId("c"), nombre: "Platos" }], productos: [],
  };
}

// Reduce la imagen a máx. `lado` px y la pasa a WebP: cartas rápidas y Storage barato.
export async function comprimirImagen(file, lado = 1200, calidad = 0.82) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, lado / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((ok) => c.toBlob((b) => ok(b), "image/webp", calidad));
}

// ---------- Firebase perezoso ----------
let fb = null;
async function firebase() {
  if (fb) return fb;
  const [{ initializeApp }, fsMod, authMod, stMod] = await Promise.all([
    import(`${SDK}/firebase-app.js`),
    import(`${SDK}/firebase-firestore.js`),
    import(`${SDK}/firebase-auth.js`),
    import(`${SDK}/firebase-storage.js`),
  ]);
  const app = initializeApp(FIREBASE_CONFIG, "geinz-carta");
  fb = { app, fs: fsMod, au: authMod, st: stMod,
    db: fsMod.getFirestore(app), auth: authMod.getAuth(app), storage: stMod.getStorage(app) };
  return fb;
}

// ---------- modo demo ----------
function leerDemo() {
  try { return JSON.parse(localStorage.getItem(LS_DEMO)) || structuredClone(CARTA_DEMO); }
  catch { return structuredClone(CARTA_DEMO); }
}
function escribirDemo(c) { localStorage.setItem(LS_DEMO, JSON.stringify(c)); }

// ---------- API pública ----------
export async function obtenerCartaPublica(slug) {
  if (slug === "demo") return leerDemo(); // solo la carta "demo" es local; las reales siempre van a Firestore
  const { fs, db } = await firebase();
  const snap = await fs.getDoc(fs.doc(db, COLECCION, slug));
  return snap.exists() ? snap.data() : null;
}

// ---------- Licencia (la escribe SOLO el administrador de Geinz, desde sus funciones) ----------
// Devuelve { plan, venceEn, suspendida } o null si no existe. El demo no necesita licencia.
export async function obtenerLicencia(slug) {
  if (slug === "demo" || MODO_DEMO) return { plan: "demo", venceEn: Infinity, suspendida: false };
  const { fs, db } = await firebase();
  const s = await fs.getDoc(fs.doc(db, "cartas_licencias", slug));
  return s.exists() ? s.data() : null;
}
// "suspendida" | "vencida" | "prueba" | "activa" | "sin-licencia" + días que le quedan.
export function estadoLicencia(l, ahora = Date.now()) {
  if (!l) return { estado: "sin-licencia", dias: 0 };
  const dias = l.venceEn === Infinity ? Infinity : Math.ceil((l.venceEn - ahora) / 864e5);
  if (l.suspendida) return { estado: "suspendida", dias };
  if (ahora > l.venceEn) return { estado: "vencida", dias };
  return { estado: l.plan === "prueba" ? "prueba" : "activa", dias };
}
export const licenciaVigente = (l) => ["prueba", "activa"].includes(estadoLicencia(l).estado);

export async function alCambiarSesion(cb) {
  if (MODO_DEMO) { cb({ uid: "demo", email: "demo@geinz.app" }); return; }
  const { au, auth } = await firebase();
  au.onAuthStateChanged(auth, (u) => cb(u ? { uid: u.uid, email: u.email } : null));
}

export async function iniciarSesion(email, pass) {
  const { au, auth } = await firebase();
  return au.signInWithEmailAndPassword(auth, email, pass);
}
// Google: ventana emergente; si el celular la bloquea, se va a Google y vuelve.
export async function entrarConGoogle() {
  const { au, auth } = await firebase();
  const prov = new au.GoogleAuthProvider();
  prov.setCustomParameters({ prompt: "select_account" });
  try { return await au.signInWithPopup(auth, prov); }
  catch (e) {
    if (/popup-blocked|operation-not-supported|web-storage-unsupported/.test(String(e?.code))) return au.signInWithRedirect(auth, prov);
    throw e;
  }
}
export async function registrar(email, pass) {
  const { au, auth } = await firebase();
  return au.createUserWithEmailAndPassword(auth, email, pass);
}
export async function recuperarClave(email) {
  const { au, auth } = await firebase();
  return au.sendPasswordResetEmail(auth, email);
}
export async function cerrarSesion() {
  if (MODO_DEMO) { sessionStorage.removeItem("geinz_carta_modo"); location.href = location.pathname; return; }
  const { au, auth } = await firebase();
  return au.signOut(auth);
}

export async function obtenerMiCarta(uid) {
  if (MODO_DEMO) return leerDemo();
  const { fs, db } = await firebase();
  const q = fs.query(fs.collection(db, COLECCION), fs.where("ownerUid", "==", uid), fs.limit(1));
  const r = await fs.getDocs(q);
  return r.empty ? null : r.docs[0].data();
}

export async function slugDisponible(slug, uid) {
  if (motivoSlugInvalido(slug)) return false;
  if (MODO_DEMO) return true;
  const { fs, db } = await firebase();
  const s = await fs.getDoc(fs.doc(db, COLECCION, slug));
  return !s.exists() || s.data().ownerUid === uid;
}

// Guarda la carta completa (un solo documento = una sola lectura por visita).
// Si cambió el enlace (slug), crea el nuevo documento y borra el anterior.
export async function guardarCarta(original, slugAnterior) {
  // Se limpia una copia: lo que el dueño está tecleando en pantalla no se toca.
  const carta = limpiarCarta(structuredClone(original));
  if (motivoSlugInvalido(carta.slug) && !MODO_DEMO) throw Object.assign(new Error("slug-invalido"), { code: "slug-invalido" });
  if (new Blob([JSON.stringify(carta)]).size > MAX_BYTES_DOC) throw Object.assign(new Error("carta-muy-grande"), { code: "carta-muy-grande" });
  carta.actualizado = Date.now();
  if (MODO_DEMO) { escribirDemo(carta); return carta; }
  const { fs, db } = await firebase();
  await fs.setDoc(fs.doc(db, COLECCION, carta.slug), carta);
  if (slugAnterior && slugAnterior !== carta.slug) {
    await fs.deleteDoc(fs.doc(db, COLECCION, slugAnterior)).catch(() => {});
  }
  return carta;
}

export async function subirImagen(file, uid) {
  const blob = await comprimirImagen(file);
  if (MODO_DEMO) {
    return new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(blob); });
  }
  const { st, storage } = await firebase();
  const ref = st.ref(storage, `${COLECCION}/${uid}/${nuevoId()}.webp`);
  await st.uploadBytes(ref, blob, { contentType: "image/webp", cacheControl: "public,max-age=31536000" });
  return st.getDownloadURL(ref);
}

export function reiniciarDemo() { localStorage.removeItem(LS_DEMO); }

// Enlace público de una carta.
export const ES_LOCAL = /^(localhost|127\.|\[::1\])/.test(location.host);
export function enlaceCarta(slug, dominio = "") {
  if (dominio) return `https://${dominio}`;
  return ES_LOCAL ? `${location.origin}/carta/ver.html?r=${slug}` : `https://geinztech.com/c/${slug}`;
}
// En un dominio propio, ¿qué carta es? (cartas_dominios/{host} lo escribe solo el administrador)
const HOSTS_GEINZ = /(^|\.)geinztech\.com$|\.web\.app$|\.firebaseapp\.com$|^localhost$|^127\./;
export async function slugPorDominio(host) {
  host = String(host || "").toLowerCase();
  if (!host || HOSTS_GEINZ.test(host)) return "";
  const { fs, db } = await firebase();
  const s = await fs.getDoc(fs.doc(db, "cartas_dominios", host));
  if (!s.exists()) return "";
  const slug = s.data().slug || "";
  // Doble verificación: la carta también tiene que decir que ese es su dominio.
  const c = slug ? await fs.getDoc(fs.doc(db, COLECCION, slug)) : null;
  const dom = c?.exists() ? c.data().dominio || "" : "";
  return dom && (host === dom || host === `www.${dom}`) ? slug : "";
}
// Rutas de la carta: /carta (inicio con planes), /carta/login, /carta/admin (panel), /carta/control (solo Geinz).
// En local no hay URLs limpias, por eso se agrega .html.
export const ruta = (p = "") => (!p ? "/carta/" : ES_LOCAL ? `/carta/${p}.html` : `/carta/${p}`);

// ---------- Planes (los guarda el administrador de Geinz; lectura pública) ----------
export async function obtenerPlanesGuardados() {
  const { fs, db } = await firebase();
  const s = await fs.getDoc(fs.doc(db, "cartas_planes", "config"));
  return s.exists() ? s.data().planes || {} : {};
}

// ---------- Facturador (GNZ Facturador, mismo proyecto y mismas cuentas) ----------
// Devuelve los negocios con facturación activa de esta cuenta. Los activa solo el administrador de Geinz.
export async function misFacturadores() {
  if (MODO_DEMO) return [];
  const { app } = await firebase();
  const { getFunctions, httpsCallable } = await import(`${SDK}/firebase-functions.js`);
  const r = await httpsCallable(getFunctions(app, "southamerica-east1"), "misTiendasFacturacion")({});
  return r.data?.tiendas || [];
}

// ¿Esta cuenta es administradora de Geinz? (lo responde el servidor con la lista FACTURACION_ADMIN_UIDS)
export async function soyAdminGeinz() {
  if (MODO_DEMO) return false;
  const { app } = await firebase();
  const { getFunctions, httpsCallable } = await import(`${SDK}/firebase-functions.js`);
  const r = await httpsCallable(getFunctions(app, "southamerica-east1"), "soyAdminFacturacion")({});
  return !!r.data?.esAdmin;
}

// ---------- Dashboard de Geinz (/carta/control) ----------
// Las funciones cartas-* revisan en el servidor que el token sea de un administrador.
const FUNCIONES = "https://us-central1-geinzworkapp.cloudfunctions.net";
export async function llamarAdmin(nombre, body = {}) {
  const { auth } = await firebase();
  const u = auth.currentUser;
  if (!u) throw Object.assign(new Error("Inicia sesión"), { status: 401 });
  const token = await u.getIdToken();
  const res = await fetch(`${FUNCIONES}/${nombre}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || j.ok === false) throw Object.assign(new Error(j.error || `Error ${res.status}`), { status: res.status });
  return j;
}
