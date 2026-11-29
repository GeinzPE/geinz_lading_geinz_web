const fs = require("fs");
const path = require("path");

const CSS_FILE = path.join(__dirname, "native-app.css");
const JS_FILE = path.join(__dirname, "native-app.js");
const IGNORE = ["node_modules", ".git"];

const targets = process.argv.slice(2).map((p) => path.resolve(p));
if (!targets.length) {
  console.log("Indica al menos una carpeta. Ej: node add-native.js ..\\..\\dasboard");
  process.exit(1);
}

function walk(dir) {
  let files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE.includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files = files.concat(walk(full));
    else if (entry.name.toLowerCase().endsWith(".html")) files.push(full);
  }
  return files;
}

function rel(from, to) {
  const r = path.relative(path.dirname(from), to).split(path.sep).join("/");
  return r.startsWith(".") ? r : "./" + r;
}

for (const dir of targets) {
  for (const file of walk(dir)) {
    let html = fs.readFileSync(file, "utf8");

    if (html.includes("native-app.css")) {
      console.log("Ya lo tiene:", file);
      continue;
    }
    if (!/<head[^>]*>/i.test(html)) {
      console.log("Sin <head>, omitido:", file);
      continue;
    }

    const tags =
      `\n  <link rel="stylesheet" href="${rel(file, CSS_FILE)}">` +
      `\n  <script src="${rel(file, JS_FILE)}" defer></script>`;

    html = html.replace(/<head[^>]*>/i, (m) => `${m}${tags}`);
    fs.writeFileSync(file, html);
    console.log("Agregado:", file);
  }
}