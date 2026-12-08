// ════════════════════════════════════════════════════════════════════
//  ENTORNO LOCAL COMPLETO (nada de esto toca producción)
//    npm run local   →   http://localhost:5000
//
//  Levanta los EMULADORES de Firebase:  Hosting · Auth · Firestore · Storage · Functions
//   · El sitio usa datos y usuarios de prueba que viven solo en tu PC (carpeta .emulator-data).
//   · Las reglas que se prueban son las del mapa visual (reglas-visual/mapa-actual.json),
//     guardadas en firestore.local.rules. NO se toca firestore.rules (el de producción).
//   · Las funciones de roles salen de functions-local/. No se despliegan.
// ════════════════════════════════════════════════════════════════════
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const R = require("./reglas-visual/generador.js");

// 1) Reglas locales a partir del mapa (o la propuesta segura si aún no hay mapa guardado)
const MAPA = path.join("reglas-visual", "mapa-actual.json");
const cfgMapa = fs.existsSync(MAPA) ? R.norm(JSON.parse(fs.readFileSync(MAPA, "utf8"))) : R.defaultCfg();
fs.writeFileSync("firestore.local.rules", R.generar(cfgMapa));

// 2) Hosting: tu firebase.json, pero sin las rutas que en producción atiende una Cloud Function
const cfg = JSON.parse(fs.readFileSync("firebase.json", "utf8"));
const locales = [
  { source: "/logindata/login", destination: "/logindata/login.html" },
  { source: "/login/**", destination: "/logindata/login.html" },
  { source: "/scree/nostros", destination: "/scree/nostros.html" },
  { source: "/generatorqr", destination: "/generatorqr.html" },
];
// En local NUNCA se cachea nada: así siempre ves el código recién guardado (sin Ctrl+Shift+R)
const sinCache = { source: "**", headers: [{ key: "Cache-Control", value: "no-store" }] };
const hosting = { ...cfg.hosting, headers: [...(cfg.hosting.headers || []), sinCache], rewrites: [...locales, ...cfg.hosting.rewrites.filter((r) => !r.function)] };

const local = {
  hosting,
  firestore: { rules: "firestore.local.rules" },
  storage: { rules: "storage.rules" },
  functions: [{ source: "functions-local", codebase: "roles-local", ignore: ["node_modules", ".git"] }],
  emulators: {
    auth: { port: 9099 }, functions: { port: 5001 }, firestore: { port: 8085 }, storage: { port: 9199 },
    hosting: { port: 5002 }, ui: { enabled: true, port: 4000 },
  },
};
fs.writeFileSync("firebase.local.json", JSON.stringify(local, null, 2));

// 3) Arrancar (con los datos de pruebas anteriores si existen)
const DATOS = ".emulator-data";
const args = ["emulators:start", "--only", "hosting,auth,firestore,storage,functions", "--config", "firebase.local.json", "--project", "geinzworkapp"];
if (fs.existsSync(path.join(DATOS, "firebase-export-metadata.json"))) args.push("--import", DATOS);
console.log("\n  Entorno LOCAL (emuladores). Producción no se toca.\n  Sitio:  http://localhost:5000     Panel de emuladores: http://localhost:4000\n");
// 4) Intermediario en :5000 → emulador de hosting en :5002. El emulador de hosting NO manda cabeceras de
//    caché, y el navegador se quedaba con copias viejas de las pantallas. Aquí nada se guarda en caché.
const http = require("http");
http.createServer((req, res) => {
  const h = { ...req.headers };
  delete h["if-none-match"]; delete h["if-modified-since"];
  const up = http.request({ host: "127.0.0.1", port: 5002, path: req.url, method: req.method, headers: h }, (r) => {
    const out = { ...r.headers };
    delete out.etag; delete out["last-modified"];
    out["cache-control"] = "no-store, max-age=0";
    if (/[.](m?js)([?]|$)/.test(req.url)) out["access-control-allow-origin"] = "*";
    res.writeHead(r.statusCode, out);
    r.pipe(res);
  });
  up.on("error", () => { res.writeHead(502, { "Content-Type": "text/plain; charset=utf-8" }); res.end("El emulador de hosting todavía no está listo; espera unos segundos y recarga."); });
  req.pipe(up);
}).on("error", (e) => { if (e.code === "EADDRINUSE") console.log("Puerto 5000 ocupado: cierra el entorno anterior (Geinz Local - Detener)."); else throw e; })
  .listen(5000, "127.0.0.1");

const p = spawn("firebase", args, { stdio: "inherit", shell: true });
p.on("exit", (c) => process.exit(c));
