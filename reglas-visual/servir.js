// Sirve el editor de permisos en http://localhost:5050
//  · GET  /                 → el editor
//  · GET  /mapa-actual.json → el mapa guardado (si existe)
//  · POST /aplicar-local    → guarda el mapa y regenera firestore.local.rules (el emulador las recarga solo)
// SOLO escribe reglas-visual/mapa-actual.json y firestore.local.rules. NUNCA toca firestore.rules (producción).
const http = require("http"), fs = require("fs"), path = require("path");
const R = require("./generador.js");
const RAIZ = path.join(__dirname, "..");
const tipos = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json" };
const PERMITIDOS = new Set(["index.html", "generador.js", "mapa-actual.json"]);

http.createServer((q, r) => {
  const url = q.url.split("?")[0];
  if (q.method === "POST" && url === "/aplicar-local") {
    let body = "";
    q.on("data", (c) => { body += c; if (body.length > 2e6) q.destroy(); });
    q.on("end", () => {
      try {
        const cfg = R.norm(JSON.parse(body));
        const reglas = R.generar(cfg);
        fs.writeFileSync(path.join(__dirname, "mapa-actual.json"), JSON.stringify(cfg, null, 2));
        fs.writeFileSync(path.join(RAIZ, "firestore.local.rules"), reglas);
        r.writeHead(200, { "Content-Type": "application/json" });
        r.end(JSON.stringify({ ok: true, lineas: reglas.split("\n").length }));
      } catch (e) { r.writeHead(400, { "Content-Type": "application/json" }); r.end(JSON.stringify({ ok: false, error: String(e.message) })); }
    });
    return;
  }
  const nombre = url === "/" ? "index.html" : path.basename(url);
  if (!PERMITIDOS.has(nombre)) { r.writeHead(404); return r.end("no"); }
  fs.readFile(path.join(__dirname, nombre), (e, d) => e ? (r.writeHead(404), r.end("no"))
    : (r.writeHead(200, { "Content-Type": tipos[path.extname(nombre)] || "text/plain", "Cache-Control": "no-store" }), r.end(d)));
}).on("error", (e) => {
  if (e.code === "EADDRINUSE") console.log("El editor ya está abierto en http://localhost:5050 (otro terminal lo está sirviendo).");
  else throw e;
}).listen(5050, () => console.log("Editor de permisos: http://localhost:5050"));
