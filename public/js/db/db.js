// src/db/db.js
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getFirestore, connectFirestoreEmulator } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { getStorage, connectStorageEmulator } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-storage.js";
import { getAuth, connectAuthEmulator } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { getFunctions, connectFunctionsEmulator } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-functions.js";

const firebaseConfig = {
  apiKey: "AIzaSyBFV4SF7hMFifKz45GaBiu2xwTq7T_gxBQ",
  authDomain: "geinztech.com",
  databaseURL: "https://geinzworkapp-default-rtdb.firebaseio.com",
  projectId: "geinzworkapp",
  storageBucket: "geinzworkapp.appspot.com",
  messagingSenderId: "921389328767",
  appId: "1:921389328767:web:dc6fffc43a51444f5b524a",
  measurementId: "G-38J7RJP8HK",
};

// ── Entorno LOCAL: en localhost TODO va a los emuladores (npm run local), nunca a producción ──
export const LOCAL = ["localhost", "127.0.0.1"].includes(location.hostname);
export const EMU = { host: "127.0.0.1", firestore: 8085, auth: 9099, storage: 9199, functions: 5001 };

export const app = getApps().find((a) => a.name === "[DEFAULT]") || initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const storage = getStorage(app);
export const auth = getAuth(app);

if (LOCAL && !app.__emuConectado) {
  app.__emuConectado = true;
  try {
    // El emulador habla HTTP/1.1 (máx. 6 conexiones por dirección) y el panel abre muchos iframes, cada uno
    // con su propio Firestore: se reparten entre nombres distintos (fs2.localhost … fs61.localhost), que el
    // navegador resuelve a tu propia PC. Así el emulador sigue abierto solo en 127.0.0.1.
    const hostFs = `fs${2 + Math.floor(Math.random() * 60)}.localhost`;
    connectFirestoreEmulator(db, hostFs, EMU.firestore);
    connectAuthEmulator(auth, `http://${EMU.host}:${EMU.auth}`, { disableWarnings: true });
    connectStorageEmulator(storage, EMU.host, EMU.storage);
  } catch (e) { console.warn("[local] no se pudo conectar a los emuladores:", e); }
  // Funciones: en local NUNCA se llama a las de producción. Se conectan al emulador las instancias de
  // las dos regiones que usa el sitio; cualquier getFunctions(app, región) posterior devuelve esa misma instancia.
  for (const region of ["southamerica-east1", "us-central1"]) {
    const f = getFunctions(app, region);
    if (!f.__emu) { f.__emu = true; connectFunctionsEmulator(f, EMU.host, EMU.functions); }
  }
  // Detector de bloqueos: cualquier "permission-denied" (de cualquier pantalla/iframe) se avisa a la ventana
  // principal, que lo cuenta en la cintilla naranja. Así ves al instante qué regla falta o sobra.
  if (!console.__gzDetector) {
    const orig = console.error.bind(console); console.__gzDetector = true;
    console.error = (...a) => {
      try {
        const t = a.map((x) => (x && x.message) || String(x)).join(" ");
        if (/permission-denied|insufficient permissions|false for '/.test(t)) window.top.postMessage({ gzDenegado: t.replace(/\s+/g, " ").slice(0, 400), desde: location.pathname }, location.origin);
      } catch {}
      orig(...a);
    };
  }
  // Cintilla para no confundirse nunca con producción (solo en la ventana principal)
  if (window.top === window && !document.getElementById("gz-local-banner")) {
    const poner = () => {
      const b = document.createElement("div");
      b.id = "gz-local-banner";
      b.textContent = "LOCAL · emuladores (no es producción)";
      b.style.cssText = "position:fixed;left:50%;bottom:0;transform:translateX(-50%);z-index:2147483647;background:#f59e0b;color:#1a1200;font:600 11px/1 system-ui,sans-serif;padding:4px 12px;border-radius:8px 8px 0 0;opacity:.92;cursor:pointer";
      b.title = "Clic: ver los accesos bloqueados por las reglas";
      document.body.appendChild(b);
      const bloqueos = new Map();
      addEventListener("message", (e) => {
        if (e.origin !== location.origin || !e.data?.gzDenegado) return;
        const k = e.data.gzDenegado.slice(0, 160);
        bloqueos.set(k, { ...e.data, n: (bloqueos.get(k)?.n || 0) + 1 });
        b.textContent = `LOCAL · emuladores (no es producción) · ⚠ ${bloqueos.size} bloqueo${bloqueos.size > 1 ? "s" : ""} de reglas`;
        b.style.background = "#ef4444"; b.style.color = "#fff";
      });
      b.onclick = () => {
        if (!bloqueos.size) return alert("Sin bloqueos de reglas por ahora.");
        const NL = String.fromCharCode(10);
        const lineas = [...bloqueos.values()].map((x) => "• " + x.desde + NL + "   " + x.gzDenegado + "  (x" + x.n + ")");
        alert("Accesos bloqueados por las reglas (pantalla → detalle):" + NL + NL + lineas.join(NL + NL));
      };
    };
    document.body ? poner() : addEventListener("DOMContentLoaded", poner);
  }
}
