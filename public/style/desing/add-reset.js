const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(process.argv[2] || __dirname);
const CSS_FILE = path.join(__dirname, "reset-tap.css");
const JS_FILE = path.join(__dirname, "reset-tap.js");
const IGNORE = ["node_modules", ".git"];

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

for (const file of walk(ROOT)) {
  let html = fs.readFileSync(file, "utf8");

  if (html.includes("reset-tap.css")) {
    console.log("Ya lo tiene:", file);
    continue;
  }
  if (!/<head[^>]*>/i.test(html)) {
    console.log("Sin <head>, omitido:", file);
    continue;
  }

  const tags =
    `  <link rel="stylesheet" href="${rel(file, CSS_FILE)}">\n` +
    `  <script src="${rel(file, JS_FILE)}" defer></script>`;

  html = html.replace(/<head[^>]*>/i, (m) => `${m}\n${tags}`);
  fs.writeFileSync(file, html);
  console.log("Agregado:", file);
}