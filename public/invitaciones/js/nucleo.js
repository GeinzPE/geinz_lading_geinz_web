// Núcleo de Invitaciones Geinz: Firebase (por CDN, perezoso), modo demo y utilidades.
// - Modo real: Auth (correo), Firestore (invitaciones/{id}, invitaciones_privado/{id}, invitaciones/{id}/rsvp)
//   y Storage (invitaciones/{uid}/{id}/...). Si Storage falla, las imágenes van comprimidas dentro de Firestore.
// - Modo demo (?demo en la URL del panel): todo vive en localStorage, sin cuenta. Sirve para probar y enseñar.
import { DEMOS } from "./demo.js";

const FIREBASE_CONFIG = {
  apiKey: "AIzaSyBFV4SF7hMFifKz45GaBiu2xwTq7T_gxBQ",
  authDomain: "geinzworkapp.firebaseapp.com",
  projectId: "geinzworkapp",
  storageBucket: "geinzworkapp.appspot.com",
  messagingSenderId: "921389328767",
  appId: "1:921389328767:web:dc6fffc43a51444f5b524a",
};
const SDK = "https://www.gstatic.com/firebasejs/10.12.0";
const COL = "invitaciones";
const COL_PRIV = "invitaciones_privado";
const LS = "geinz_inv_demo_v2"; // v2: demos con música incluida y stickers

const params = new URLSearchParams(location.search);
if (params.has("demo")) sessionStorage.setItem("geinz_inv_modo", "demo");
if (params.has("real")) sessionStorage.removeItem("geinz_inv_modo");
export const MODO_DEMO = sessionStorage.getItem("geinz_inv_modo") === "demo";

// ---------- utilidades ----------
export const nuevoId = (base = "") => {
  const s = slug(base).slice(0, 28);
  return (s ? s + "-" : "") + Math.random().toString(36).slice(2, 6);
};
export function slug(t) {
  return (t || "").normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const soloDigitos = (t) => String(t || "").replace(/\D/g, "");
export const clon = (o) => JSON.parse(JSON.stringify(o));

export function invitacionVacia(uid = "") {
  const f = new Date(Date.now() + 30 * 864e5);
  const fecha = `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, "0")}-${String(f.getDate()).padStart(2, "0")}T19:00`;
  return {
    id: "", ownerUid: uid, cliente: "", tipo: "cumpleanos",
    titulo: "Mi celebración", subtitulo: "", anfitriones: "", fecha, duracionHoras: 5,
    lugar: "", direccion: "", mapa: "", mensaje: "Nos encantaría que nos acompañes en este día tan especial.",
    vestimenta: "", notas: "", whatsapp: "", portada: "", galeria: [], stickers: [], musica: "builtin:caja", musicaNombre: "",
    musicaAlAbrir: true, sonidoApertura: true, zona: Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Lima",
    plantilla: "marfil", fuente: "cormorant", colores: { fondo: "#f7f1e6", texto: "#2b2420", acento: "#b08d4a" },
    entrada: "sobre", cronograma: [], creado: Date.now(), actualizado: Date.now(),
  };
}

// Reduce la imagen (máx. `lado` px) y la pasa a WebP en el navegador.
export async function comprimir(file, lado = 1000, calidad = 0.82) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, lado / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close?.();
  const blob = (q) => new Promise((ok) => c.toBlob(ok, "image/webp", q));
  return { canvas: c, blob: await blob(calidad), blobCon: blob };
}
// Versión para guardar dentro de Firestore: baja calidad y tamaño hasta quedar < 150 KB.
async function aDataUrlLigero(file, max = 1000) {
  let lado = max, q = 0.78;
  for (let i = 0; i < 8; i++) {
    const { blob } = await comprimir(file, lado, q);
    if (blob.size < 150 * 1024) return await new Promise((ok) => {
      const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(blob);
    });
    if (q > 0.5) q -= 0.12; else lado = Math.round(lado * 0.8);
  }
  throw new Error("No se pudo reducir la imagen por debajo de 150 KB");
}

// ---------- Firebase perezoso ----------
let fb = null;
async function firebase() {
  if (fb) return fb;
  const [{ initializeApp, getApps }, fs, au, st] = await Promise.all([
    import(`${SDK}/firebase-app.js`), import(`${SDK}/firebase-firestore.js`),
    import(`${SDK}/firebase-auth.js`), import(`${SDK}/firebase-storage.js`),
  ]);
  const app = getApps().find((a) => a.name === "geinz-inv") || initializeApp(FIREBASE_CONFIG, "geinz-inv");
  fb = { fs, au, st, db: fs.getFirestore(app), auth: au.getAuth(app), storage: st.getStorage(app) };
  return fb;
}

// ---------- almacén demo (localStorage) ----------
function leerLS() {
  try { const d = JSON.parse(localStorage.getItem(LS)); if (d && d.inv) return d; } catch {}
  return { inv: {}, priv: {}, rsvp: {} };
}
const escribirLS = (d) => localStorage.setItem(LS, JSON.stringify(d));

// ---------- API pública (página del invitado) ----------
export async function obtenerInvitacion(id) {
  if (!id) return null;
  const local = leerLS().inv[id];
  const demo = DEMOS.find((d) => d.id === id);
  if (local) return demo ? { ...clon(demo), ...local } : local; // campos nuevos de las demos llegan a copias viejas
  if (demo) return clon(demo);
  const { fs, db } = await firebase();
  const snap = await fs.getDoc(fs.doc(db, COL, id));
  return snap.exists() ? { ...snap.data(), id: snap.id } : null;
}

export async function registrarRsvp(id, datos) {
  const reg = { nombre: String(datos.nombre || "").slice(0, 80), personas: Math.max(0, Math.min(20, +datos.personas || 0)),
    asiste: !!datos.asiste, fecha: Date.now() };
  const d = leerLS();
  if (d.inv[id] || DEMOS.some((x) => x.id === id)) {
    (d.rsvp[id] ||= []).push(reg); escribirLS(d); return;
  }
  const { fs, db } = await firebase();
  await fs.addDoc(fs.collection(db, COL, id, "rsvp"), reg);
}

// ---------- API del panel ----------
// Dentro de data.html: usa la clave de administrador (verificada en el servidor) para entrar
function claveDeData() {
  try { if (window.top !== window && window.top.location.pathname.startsWith("/mozo/data")) return window.top.document.getElementById("key")?.value.trim() || ""; } catch {}
  return "";
}
async function entrarConClave(au, auth, clave) {
  const r = await fetch("https://us-central1-geinzworkapp.cloudfunctions.net/invitaciones-token", { method: "POST", headers: { "Content-Type": "application/json", "x-api-key": clave }, body: "{}" });
  const j = await r.json();
  if (!j.ok) throw new Error(j.error || "Clave no válida");
  await au.signInWithCustomToken(auth, j.token);
}
export async function alCambiarSesion(cb) {
  if (MODO_DEMO) { cb({ uid: "demo", email: "modo demo" }); return; }
  const { au, auth } = await firebase();
  let intentado = false;
  au.onAuthStateChanged(auth, (u) => {
    const clave = claveDeData();
    if (!u && clave && !intentado) { intentado = true; entrarConClave(au, auth, clave).catch(() => cb(null)); return; }
    cb(u ? { uid: u.uid, email: u.email || "Administrador Geinz" } : null);
  });
}
export async function entrar(correo, clave) {
  const { au, auth } = await firebase();
  await au.signInWithEmailAndPassword(auth, correo, clave);
}
export async function salir() {
  if (MODO_DEMO) { sessionStorage.removeItem("geinz_inv_modo"); location.href = location.pathname; return; }
  const { au, auth } = await firebase(); await au.signOut(auth);
}

export async function listar(uid) {
  if (MODO_DEMO) return Object.values(leerLS().inv).map((i) => { const d = DEMOS.find((x) => x.id === i.id); return d ? { ...clon(d), ...i } : i; });
  const { fs, db } = await firebase();
  const q = fs.query(fs.collection(db, COL), fs.where("ownerUid", "==", uid));
  const snap = await fs.getDocs(q);
  return snap.docs.map((s) => ({ ...s.data(), id: s.id }));
}

export async function guardar(inv) {
  inv.actualizado = Date.now();
  if (MODO_DEMO) { const d = leerLS(); d.inv[inv.id] = clon(inv); escribirLS(d); return; }
  const tam = new Blob([JSON.stringify(inv)]).size;
  if (tam > 950 * 1024) throw new Error("La invitación pesa demasiado (" + Math.round(tam / 1024) + " KB). Quita fotos de la galería.");
  const { fs, db } = await firebase();
  await fs.setDoc(fs.doc(db, COL, inv.id), inv);
}

export async function eliminar(id) {
  if (MODO_DEMO) { const d = leerLS(); delete d.inv[id]; delete d.priv[id]; delete d.rsvp[id]; escribirLS(d); return; }
  const { fs, db } = await firebase();
  await fs.deleteDoc(fs.doc(db, COL, id));
  await fs.deleteDoc(fs.doc(db, COL_PRIV, id)).catch(() => {});
}

export async function obtenerInvitados(id) {
  if (MODO_DEMO) return leerLS().priv[id]?.invitados || [];
  const { fs, db } = await firebase();
  const s = await fs.getDoc(fs.doc(db, COL_PRIV, id));
  return s.exists() ? s.data().invitados || [] : [];
}
export async function guardarInvitados(id, ownerUid, invitados) {
  if (MODO_DEMO) { const d = leerLS(); d.priv[id] = { invitados }; escribirLS(d); return; }
  const { fs, db } = await firebase();
  await fs.setDoc(fs.doc(db, COL_PRIV, id), { ownerUid, invitados, actualizado: Date.now() });
}
export async function listarRsvp(id) {
  if (MODO_DEMO) return leerLS().rsvp[id] || [];
  const { fs, db } = await firebase();
  const s = await fs.getDocs(fs.collection(db, COL, id, "rsvp"));
  return s.docs.map((x) => x.data());
}

// Sube una imagen: Storage si se puede; si no, WebP < 150 KB dentro del documento.
export async function subirImagen(file, uid, invId, lado = 1000) {
  if (!MODO_DEMO) {
    try {
      const { st, storage } = await firebase();
      const { blob } = await comprimir(file, lado, 0.82);
      const ref = st.ref(storage, `invitaciones/${uid}/${invId}/${Date.now().toString(36)}.webp`);
      await st.uploadBytes(ref, blob, { contentType: "image/webp", cacheControl: "public,max-age=31536000" });
      return await st.getDownloadURL(ref);
    } catch (e) { console.warn("Storage no disponible, guardo la imagen en Firestore:", e.code || e.message); }
  }
  return aDataUrlLigero(file, lado);
}
export async function subirAudio(file, uid, invId) {
  if (MODO_DEMO) throw new Error("En modo demo pega un enlace de audio (mp3) en vez de subir el archivo.");
  if (file.size > 12 * 1024 * 1024) throw new Error("El audio supera 12 MB.");
  const { st, storage } = await firebase();
  const ext = (file.name.split(".").pop() || "mp3").toLowerCase();
  const ref = st.ref(storage, `invitaciones/${uid}/${invId}/musica.${ext}`);
  await st.uploadBytes(ref, file, { contentType: file.type || "audio/mpeg" });
  return await st.getDownloadURL(ref);
}
