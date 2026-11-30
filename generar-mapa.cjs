#!/usr/bin/env node
/* ═══════════════════════════════════════════════════════════════════
   generar-mapa.cjs — Genera un TXT con el mapa del proyecto para pasárselo a una IA

   USO (sin instalar nada, solo Node 16+):
     node generar-mapa.cjs                      → escanea la carpeta actual
     node generar-mapa.cjs ./mi-carpeta         → escanea otra carpeta
     node generar-mapa.cjs ./mi-carpeta salida.txt → cambia el nombre del TXT

   El TXT (MAPA_PROYECTO.txt) se guarda en la carpeta DESDE DONDE corres el comando.
   OJO: no lo guardes dentro de "public" si usas Firebase Hosting (se publicaría).
   ═══════════════════════════════════════════════════════════════════ */

const fs = require("fs");
const path = require("path");

/* ─────────── CONFIGURACIÓN (edita aquí si quieres) ─────────── */
const IGNORAR_CARPETAS = new Set([
  "node_modules", ".git", ".github", "dist", "build", ".next", ".cache", "coverage", ".vscode",
]);
const IGNORAR_ARCHIVOS = new Set(["MAPA_PROYECTO.txt", "generar-mapa.cjs", "package-lock.json"]);
const EXT_JS = new Set([".js", ".mjs", ".cjs", ".jsx", ".ts", ".tsx"]);
const EXT_CSS = new Set([".css"]);
const OPS_FIRESTORE = [
  "onSnapshot", "getDoc", "getDocs", "getDocsFromServer", "setDoc", "addDoc",
  "updateDoc", "deleteDoc", "runTransaction", "writeBatch",
];
const OPS_ESCRITURA = new Set(["setDoc", "addDoc", "updateDoc", "deleteDoc", "runTransaction", "writeBatch"]);
const MIN_ARCHIVOS_CSS_REPETIDO = 3; // clase definida en N o más CSS = "repartida"

/* ─────────── ARGUMENTOS ─────────── */
const raiz = path.resolve(process.argv[2] || ".");
const salida = path.resolve(process.cwd(), process.argv[3] || "MAPA_PROYECTO.txt"); // sale donde corres el comando
if (!fs.existsSync(raiz) || !fs.statSync(raiz).isDirectory()) {
  console.error("❌ No existe la carpeta:", raiz);
  process.exit(1);
}

/* ─────────── UTILIDADES ─────────── */
const rel = (p) => path.relative(raiz, p).split(path.sep).join("/");
const leer = (p) => fs.readFileSync(p, "utf8").replace(/\r\n?/g, "\n");
const kb = (n) => (n < 1024 ? n + " B" : (n / 1024).toFixed(1) + " KB");
const unicos = (a) => [...new Set(a)];
const recortar = (s, n) => (s.length > n ? s.slice(0, n - 1) + "…" : s);

function recorrer(dir, acc = []) {
  for (const nombre of fs.readdirSync(dir).sort()) {
    const full = path.join(dir, nombre);
    let st;
    try { st = fs.statSync(full); } catch { continue; }
    if (st.isDirectory()) {
      if (!IGNORAR_CARPETAS.has(nombre)) recorrer(full, acc);
    } else if (!IGNORAR_ARCHIVOS.has(nombre)) {
      acc.push({ full, rel: rel(full), size: st.size, ext: path.extname(nombre).toLowerCase() });
    }
  }
  return acc;
}

function resolverImport(desde, spec) {
  const base = path.resolve(path.dirname(desde), spec);
  const candidatos = [base, base + ".js", base + ".mjs", base + ".ts", path.join(base, "index.js")];
  for (const c of candidatos) {
    if (fs.existsSync(c) && fs.statSync(c).isFile()) return { ok: true, ruta: c };
  }
  return { ok: false, ruta: base };
}

function descripcion(texto) {
  // Primer comentario útil: /* ══ Título ══ */  o  // comentario  o  /** ... */
  const m1 = texto.match(/\/\*\s*[═=\-─\s]*([^\n═*]{4,90}?)\s*[═=\-─]*\s*(?:\n|\*\/)/);
  if (m1 && m1[1].trim()) return m1[1].trim();
  const m2 = texto.match(/^\s*\/\/\s*(.{4,90})$/m);
  return m2 ? m2[1].trim() : "";
}

/* ─────────── ESCANEO ─────────── */
const todos = recorrer(raiz);
const jsFiles = todos.filter((f) => EXT_JS.has(f.ext));
const cssFiles = todos.filter((f) => EXT_CSS.has(f.ext));
const otros = todos.filter((f) => !EXT_JS.has(f.ext) && !EXT_CSS.has(f.ext));

const info = new Map(); // rel -> datos
const importadoPor = new Map(); // rel -> Set(rel)
const externos = new Map(); // spec no resuelto -> Set(archivos)
const urls = new Map(); // https://... -> Set(archivos)
const colecciones = new Map(); // nombre -> {archivos:Set, ops:Map(archivo->Set)}
const cssCargadoPor = new Map(); // css rel -> Set(js rel)

function registrarColeccion(nombre, archivo, ops) {
  if (!nombre || !/^[\w\-]+$/.test(nombre)) return;
  if (!colecciones.has(nombre)) colecciones.set(nombre, { archivos: new Set(), ops: new Map() });
  const c = colecciones.get(nombre);
  c.archivos.add(archivo);
  if (!c.ops.has(archivo)) c.ops.set(archivo, new Set());
  ops.forEach((o) => c.ops.get(archivo).add(o));
}

for (const f of jsFiles) {
  const t = leer(f.full);
  const imports = [];
  const reImp = /^\s*import\s+(?:[^"';]*?\sfrom\s+)?["']([^"']+)["']/gm;
  const reExp = /^\s*export\s+(?:\*|\{[^}]*\})\s*(?:as\s+\w+\s*)?from\s+["']([^"']+)["']/gm;
  const reDin = /import\(\s*["']([^"']+)["']\s*\)/g;
  for (const re of [reImp, reExp, reDin]) {
    let m;
    while ((m = re.exec(t))) imports.push(m[1]);
  }

  const internos = [];
  for (const spec of unicos(imports)) {
    if (/^https?:\/\//.test(spec)) {
      if (!urls.has(spec)) urls.set(spec, new Set());
      urls.get(spec).add(f.rel);
    } else if (spec.startsWith(".") || spec.startsWith("/")) {
      const r = resolverImport(f.full, spec);
      const dentro = r.ruta.startsWith(raiz + path.sep) || r.ruta === raiz;
      if (r.ok && dentro) {
        internos.push(rel(r.ruta));
      } else {
        const clave = dentro ? rel(r.ruta) + "  (NO EXISTE)" : spec + "  (fuera de la carpeta)";
        if (!externos.has(clave)) externos.set(clave, new Set());
        externos.get(clave).add(f.rel);
      }
    }
  }
  for (const i of internos) {
    if (!importadoPor.has(i)) importadoPor.set(i, new Set());
    importadoPor.get(i).add(f.rel);
  }

  const exportsNom = [];
  const reEx = /^\s*export\s+(?:async\s+)?(?:function\*?|const|let|var|class)\s+([\w$]+)/gm;
  let m;
  while ((m = reEx.exec(t))) exportsNom.push(m[1]);
  const reEx2 = /^\s*export\s*\{([^}]*)\}\s*;?\s*$/gm;
  while ((m = reEx2.exec(t))) {
    m[1].split(",").forEach((x) => {
      const n = x.trim().split(/\s+as\s+/).pop();
      if (n) exportsNom.push(n);
    });
  }
  if (/^\s*export\s+default\b/m.test(t)) exportsNom.push("default");

  const ops = OPS_FIRESTORE.filter((o) => new RegExp("\\b" + o + "\\s*\\(").test(t));

  // Colecciones: tiendaSubCol(loc,"tiendas",id,"mesas")  /  tiendaSubDoc(...,"mesas",id)  /  collection(db,"x")
  const cols = new Set();
  const reSub = /tiendaSub(?:Col|Doc)\s*\(([^)]*)\)/g;
  while ((m = reSub.exec(t))) {
    const lits = [...m[1].matchAll(/["']([^"']+)["']/g)].map((x) => x[1]);
    // convención: (localidad, "tiendas", tiendaId, "subcoleccion", ...)
    const idx = lits.findIndex((s) => s.toLowerCase() === "tiendas");
    const sub = idx >= 0 ? lits[idx + 1] : lits[lits.length - 1];
    if (sub) cols.add(sub);
  }
  const reCol = /\b(?:collection|collectionGroup)\s*\(\s*[\w.]+\s*,\s*["']([^"']+)["']/g;
  while ((m = reCol.exec(t))) cols.add(m[1]);
  if (/\btiendaDoc\s*\(/.test(t)) cols.add("tiendas (doc raíz)");
  if (/\bclienteDoc\s*\(|\bclienteCuponDoc\s*\(/.test(t)) cols.add("clientes");
  cols.forEach((c) => registrarColeccion(c, f.rel, ops));

  // CSS cargado por importarCss(import.meta.url, "./x.css")
  const csss = [];
  const reCss = /importarCss\s*\([^,]+,\s*["']([^"']+)["']/g;
  while ((m = reCss.exec(t))) {
    const abs = path.resolve(path.dirname(f.full), m[1]);
    const r = rel(abs);
    csss.push(r);
    if (!cssCargadoPor.has(r)) cssCargadoPor.set(r, new Set());
    cssCargadoPor.get(r).add(f.rel);
  }

  const ids = unicos([
    ...[...t.matchAll(/getElementById\(\s*["']([^"']+)["']/g)].map((x) => x[1]),
    ...[...t.matchAll(/querySelector(?:All)?\(\s*["']#([\w-]+)/g)].map((x) => x[1]),
  ]);

  info.set(f.rel, {
    f, texto: t, imports: unicos(internos), exports: unicos(exportsNom),
    iniciar: exportsNom.filter((n) => /^iniciar/i.test(n)),
    ops, cols: [...cols], csss, ids, desc: descripcion(t),
    lineas: t.split("\n").length,
  });
}

/* ─────────── CSS: clases definidas en varios archivos ─────────── */
const claseEnCss = new Map(); // clase -> Set(css rel)
for (const f of cssFiles) {
  const t = leer(f.full).replace(/\/\*[\s\S]*?\*\//g, "");
  const reSel = /([^{}]+)\{/g;
  let m;
  while ((m = reSel.exec(t))) {
    const sel = m[1];
    if (sel.trim().startsWith("@")) continue;
    for (const c of sel.matchAll(/\.([A-Za-z_][\w-]*)/g)) {
      if (!claseEnCss.has(c[1])) claseEnCss.set(c[1], new Set());
      claseEnCss.get(c[1]).add(f.rel);
    }
  }
}
const clasesRepartidas = [...claseEnCss.entries()]
  .filter(([, s]) => s.size >= MIN_ARCHIVOS_CSS_REPETIDO)
  .sort((a, b) => b[1].size - a[1].size)
  .slice(0, 60);

function jsQueMencionan(clase) {
  const re = new RegExp("(^|[^\\w-])" + clase.replace(/[-]/g, "\\-") + "($|[^\\w-])");
  return [...info.values()].filter((i) => re.test(i.texto)).map((i) => i.f.rel);
}

/* ─────────── Ciclos de imports (Tarjan) ─────────── */
function ciclos() {
  let idx = 0;
  const pila = [], enPila = new Set(), indice = new Map(), low = new Map(), res = [];
  function visitar(v) {
    indice.set(v, idx); low.set(v, idx); idx++;
    pila.push(v); enPila.add(v);
    for (const w of info.get(v)?.imports || []) {
      if (!info.has(w)) continue;
      if (!indice.has(w)) { visitar(w); low.set(v, Math.min(low.get(v), low.get(w))); }
      else if (enPila.has(w)) low.set(v, Math.min(low.get(v), indice.get(w)));
    }
    if (low.get(v) === indice.get(v)) {
      const comp = [];
      let w;
      do { w = pila.pop(); enPila.delete(w); comp.push(w); } while (w !== v);
      if (comp.length > 1) res.push(comp.sort());
    }
  }
  for (const v of info.keys()) if (!indice.has(v)) visitar(v);
  return res;
}

/* ─────────── CONSTRUIR TXT ─────────── */
const L = [];
const sep = (t) => { L.push("", "═".repeat(78), t, "═".repeat(78)); };
const nImp = (r) => importadoPor.get(r)?.size || 0;

L.push("MAPA DEL PROYECTO (generado automáticamente)");
L.push("Carpeta   : " + path.basename(raiz));
L.push("Generado  : " + new Date().toLocaleString("es-PE"));
L.push(`Archivos  : ${todos.length} (${jsFiles.length} JS · ${cssFiles.length} CSS · ${otros.length} otros) · ${kb(todos.reduce((s, f) => s + f.size, 0))}`);
L.push("");
L.push("INSTRUCCIONES PARA LA IA:");
L.push("  Este texto describe la estructura del proyecto sin mostrar el código.");
L.push("  1) Lee el mapa.  2) Según el cambio que pida el usuario, responde con la lista");
L.push("     EXACTA de archivos que necesitas ver (usa las secciones 'importa' / 'lo usan' y");
L.push("     'CSS repartido' para no olvidar dependencias).  3) No pidas el proyecto entero.");

/* 1. Árbol por carpeta */
sep("1. ARCHIVOS POR CARPETA  (tamaño · líneas · qué hace · exporta)");
const porCarpeta = new Map();
for (const f of todos) {
  const d = path.posix.dirname(f.rel);
  if (!porCarpeta.has(d)) porCarpeta.set(d, []);
  porCarpeta.get(d).push(f);
}
for (const [dir, fl] of [...porCarpeta.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
  L.push("", `▸ ${dir === "." ? "(raíz)" : dir + "/"}`);
  for (const f of fl) {
    const nombre = path.posix.basename(f.rel);
    const i = info.get(f.rel);
    if (i) {
      const ex = i.exports.length ? " · exporta: " + recortar(i.exports.slice(0, 6).join(", ") + (i.exports.length > 6 ? ` +${i.exports.length - 6}` : ""), 90) : "";
      L.push(`  ${nombre}  [${kb(f.size)}, ${i.lineas}l]${i.desc ? "  — " + i.desc : ""}${ex}`);
    } else {
      const quien = cssCargadoPor.get(f.rel);
      const extra = quien ? "  (lo carga " + [...quien].map((x) => path.posix.basename(x)).join(", ") + ")" : "";
      L.push(`  ${nombre}  [${kb(f.size)}]${extra}`);
    }
  }
}

/* 2. Conexiones por archivo */
sep("2. CONEXIONES POR ARCHIVO  (importa → / ← lo usan)");
for (const [r, i] of [...info.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
  const usado = [...(importadoPor.get(r) || [])].sort();
  L.push("", r);
  if (i.imports.length) L.push("  importa : " + i.imports.join(", "));
  if (usado.length) L.push(`  lo usan : (${usado.length}) ` + recortar(usado.join(", "), 400));
  if (i.csss.length) L.push("  css     : " + i.csss.join(", "));
  if (i.cols.length) L.push("  firestore: " + i.cols.join(", ") + (i.ops.length ? "  [" + i.ops.join(", ") + "]" : ""));
  if (i.ids.length) L.push("  ids DOM : " + recortar(i.ids.slice(0, 12).join(", ") + (i.ids.length > 12 ? ` +${i.ids.length - 12}` : ""), 200));
}

/* 3. Firestore */
sep("3. FIRESTORE — colecciones y quién las toca");
L.push("Nota: las operaciones [..] son por ARCHIVO, no por colección; si un archivo toca varias colecciones, aparece en todas.");
if (!colecciones.size) L.push("(no se detectaron colecciones)");
for (const [nombre, c] of [...colecciones.entries()].sort((a, b) => b[1].archivos.size - a[1].archivos.size)) {
  L.push("", `■ ${nombre}  (${c.archivos.size} archivos)`);
  const escriben = [], leen = [];
  for (const a of [...c.archivos].sort()) {
    const ops = [...c.ops.get(a)];
    const escribe = ops.some((o) => OPS_ESCRITURA.has(o));
    (escribe ? escriben : leen).push(`${a}${ops.length ? " [" + ops.join(",") + "]" : ""}`);
  }
  if (escriben.length) { L.push("  ESCRIBEN:"); escriben.forEach((x) => L.push("    " + x)); }
  if (leen.length) { L.push("  leen / solo referencian:"); leen.forEach((x) => L.push("    " + x)); }
}

/* 4. Archivos críticos */
sep("4. ARCHIVOS MÁS IMPORTADOS (si los tocas, afecta a muchos)");
[...info.keys()]
  .sort((a, b) => nImp(b) - nImp(a))
  .slice(0, 15)
  .filter((r) => nImp(r) > 0)
  .forEach((r) => L.push(`  ${String(nImp(r)).padStart(3)}  ${r}`));

/* 5. Hojas */
sep("5. MÓDULOS QUE NADIE IMPORTA (los activa algo externo: HTML o archivo de entrada)");
const hojas = [...info.keys()].filter((r) => nImp(r) === 0).sort();
hojas.forEach((r) => {
  const i = info.get(r);
  L.push(`  ${r}${i.iniciar.length ? "  → " + i.iniciar.join(", ") : ""}`);
});
const totalIniciar = [...info.values()].reduce((s, i) => s + i.iniciar.length, 0);
L.push(`  (${totalIniciar} funciones iniciarXxx() en total)`);

/* 6. Ciclos */
sep("6. IMPORTS CIRCULARES (funcionan, pero cuidado al mover código)");
const cc = ciclos();
if (!cc.length) L.push("  ninguno");
cc.forEach((c, n) => {
  if (c.length <= 6) L.push(`  ciclo ${n + 1}: ` + c.join(" ↔ "));
  else {
    L.push(`  grupo entrelazado ${n + 1}: ${c.length} archivos que se importan unos a otros (indirectamente):`);
    L.push("    " + c.join(", "));
  }
});

/* 7. Faltantes */
sep("7. IMPORTS A ARCHIVOS QUE NO ESTÁN EN ESTA CARPETA (pídelos si el cambio los toca)");
if (!externos.size) L.push("  ninguno");
for (const [clave, quienes] of [...externos.entries()].sort()) {
  L.push(`  ${clave}`, "      usado por: " + recortar([...quienes].sort().join(", "), 300));
}
if (urls.size) {
  L.push("", "  Librerías por URL:");
  for (const [u, q] of urls) L.push(`    ${u}  (${q.size} archivos)`);
}

/* 8. CSS repartido */
sep("8. CSS REPARTIDO — clases definidas en varios .css (revisa TODOS antes de cambiar una)");
if (!clasesRepartidas.length) L.push("  ninguna");
for (const [clase, set] of clasesRepartidas) {
  L.push("", `.${clase}  → ${set.size} archivos CSS`);
  L.push("  css: " + [...set].sort().join(", "));
  const js = jsQueMencionan(clase).slice(0, 8);
  if (js.length) L.push("  js : " + js.join(", "));
}

/* 9. CSS huérfano */
const huerfanos = cssFiles.filter((f) => !cssCargadoPor.has(f.rel)).map((f) => f.rel);
sep("9. CSS QUE NINGÚN JS CARGA con importarCss (¿los enlaza el HTML?)");
if (!huerfanos.length) L.push("  ninguno");
huerfanos.forEach((r) => L.push("  " + r));

if (otros.length) {
  sep("10. OTROS ARCHIVOS");
  otros.forEach((f) => L.push(`  ${f.rel}  [${kb(f.size)}]`));
}

fs.writeFileSync(salida, L.join("\n") + "\n", "utf8");
console.log(`✅ Mapa generado: ${salida}`);
console.log(`   ${jsFiles.length} JS · ${cssFiles.length} CSS · ${colecciones.size} colecciones · ${cc.length} ciclos · ${externos.size} imports externos`);
console.log(`   Tamaño del TXT: ${kb(Buffer.byteLength(L.join("\n"), "utf8"))}`);
