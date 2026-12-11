// Modo DEMO del administrador: un facturador simulado en este navegador, para enseñar lo rápido que es.
// No llama a SUNAT ni al servidor y no tiene valor tributario. Nada de aquí toca datos reales.
const LS = "fac_demo_v2";
export const DEMO_TIENDA = { tiendaId: "demo", razon_social: "Bodega Don Lucho (demo)", ruc: "20600000001", estado: "activa" };
// Datos de ejemplo del negocio demo (se ven en la pestaña Diseño y en los PDF; el logo lo subes tú ahí mismo)
export const DEMO_DISENO = { nombre: "Bodega Don Lucho", lema: "Todo lo que necesitas, cerca de ti", telefono: "987 654 321", correo: "ventas@bodegadonlucho.pe",
  direccion: "Av. Los Olivos 123, Los Olivos, Lima", web: "www.bodegadonlucho.pe", fuente: "dmsans" };
const PLANES = { basico: { nombre: "Básico", precio: 30, limite: 100 }, normal: { nombre: "Normal", precio: 40, limite: 300 }, plus: { nombre: "Plus", precio: 60, limite: 1000 } };

const lima = () => new Date(Date.now() - 5 * 3600e3);
const hoy = () => lima().toISOString().slice(0, 10);
const id = (p) => p + Math.random().toString(36).slice(2, 7);

const CATALOGO_BASE = () => ({
  categorias: [{ id: "c1", nombre: "Bebidas" }, { id: "c2", nombre: "Abarrotes" }, { id: "c3", nombre: "Pollería" }, { id: "c4", nombre: "Servicios" }],
  productos: [
    { id: "p1", categoriaId: "c1", nombre: "Gaseosa personal", precio: 0, disponible: true, grupos: [{ id: "g1", nombre: "Sabor", tipo: "unico", obligatorio: true, max: 1, opciones: [
      { id: "o1", nombre: "Inca Kola", precio: 3.5 }, { id: "o2", nombre: "Coca Cola", precio: 3.5 }, { id: "o3", nombre: "Sprite", precio: 3 }] }] },
    { id: "p2", categoriaId: "c1", nombre: "Agua mineral 625 ml", precio: 2, disponible: true, grupos: [] },
    { id: "p3", categoriaId: "c2", nombre: "Arroz costeño 1 kg", precio: 5.2, disponible: true, grupos: [] },
    { id: "p4", categoriaId: "c2", nombre: "Aceite vegetal 1 L", precio: 9.9, disponible: true, grupos: [] },
    { id: "p5", categoriaId: "c3", nombre: "Pollo a la brasa", precio: 0, disponible: true, grupos: [
      { id: "g2", nombre: "Tamaño", tipo: "unico", obligatorio: true, max: 1, opciones: [{ id: "o4", nombre: "1/4", precio: 17 }, { id: "o5", nombre: "1/2", precio: 32 }, { id: "o6", nombre: "Entero", precio: 60 }] },
      { id: "g3", nombre: "Extras", tipo: "multiple", obligatorio: false, max: 3, opciones: [{ id: "o7", nombre: "Porción de papas", precio: 5 }, { id: "o8", nombre: "Ensalada", precio: 4 }, { id: "o9", nombre: "Chicha 1 L", precio: 8 }] }] },
    { id: "p6", categoriaId: "c4", tipo: "servicio", nombre: "Delivery a domicilio", precio: 5, disponible: true, grupos: [] },
    { id: "p7", categoriaId: "c4", tipo: "servicio", nombre: "Atención de eventos", precio: 0, disponible: true, grupos: [
      { id: "g4", nombre: "Paquete", tipo: "unico", obligatorio: true, max: 1, opciones: [{ id: "o10", nombre: "Básico (hasta 20 personas)", precio: 250 }, { id: "o11", nombre: "Completo (hasta 50 personas)", precio: 600 }] }] },
  ],
});

function nuevo() {
  const d = { seq: { boleta: 0, factura: 0, nota: 0 }, id: 100, comps: [], catalogo: CATALOGO_BASE(), diseno: null };
  // Ventas de ejemplo en lo que va del mes, para que el panel no se vea vacío
  const dia = Number(hoy().slice(8, 10)), mes = hoy().slice(0, 7);
  const clientes = [null, null, { tipo_doc: "6", num_doc: "20512345678", razon_social: "Distribuidora Andina SAC" }, null, { tipo_doc: "1", num_doc: "45871236", razon_social: "María Quispe" }, null, { tipo_doc: "6", num_doc: "20498765432", razon_social: "Restaurante El Sabor EIRL" }];
  for (let i = 0; i < Math.min(14, dia * 2); i++) {
    const d2 = String(Math.max(1, dia - Math.floor(i / 2))).padStart(2, "0"), cli = clientes[i % clientes.length];
    const total = [18.5, 42, 96.8, 27.9, 150, 12.5, 64.2][i % 7], tipo = cli?.tipo_doc === "6" ? "01" : "03";
    d.comps.push(armar(d, { tipo_doc: tipo, cliente: cli, total, fecha: `${mes}-${d2}`, items: [{ descripcion: "Venta de ejemplo", cantidad: 1, precio_unitario: total }] }));
  }
  return d;
}

function armar(d, { tipo_doc, cliente, total, fecha, items }) {
  const fac = tipo_doc === "01", clave = fac ? "factura" : "boleta";
  d.seq[clave]++;
  const comp = {
    id: d.id++, tipo_doc, tipo: fac ? "Factura electrónica" : "Boleta electrónica",
    numero: `${fac ? "F001" : "B001"}-${String(d.seq[clave]).padStart(8, "0")}`,
    fecha_emision: fecha || hoy(), total: Math.round(total * 100) / 100, moneda: "PEN", status: "aceptado", baja_status: null,
    cliente: cliente ? { ...cliente } : null, items, referencia: null, sunat_message: "Demo: simulado, sin valor tributario",
  };
  return comp;
}

function leer() { try { const d = JSON.parse(localStorage.getItem(LS)); if (d?.comps) return d; } catch {} const d = nuevo(); guardar(d); return d; }
function guardar(d) { try { localStorage.setItem(LS, JSON.stringify(d)); } catch {} }
export const reiniciarDemo = () => { localStorage.removeItem(LS); leer(); };

/* ── PDF de demostración: ticket y A4 con tu diseño (color, logo, QR, total en letras) ──
   El de producción lo genera el servicio de facturación; este solo sirve para mostrar el demo. */
const HW = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
const U = ["cero","uno","dos","tres","cuatro","cinco","seis","siete","ocho","nueve","diez","once","doce","trece","catorce","quince","dieciséis","diecisiete","dieciocho","diecinueve","veinte","veintiuno","veintidós","veintitrés","veinticuatro","veinticinco","veintiséis","veintisiete","veintiocho","veintinueve"];
const DEC = ["","","","treinta","cuarenta","cincuenta","sesenta","setenta","ochenta","noventa"];
const CEN = ["","ciento","doscientos","trescientos","cuatrocientos","quinientos","seiscientos","setecientos","ochocientos","novecientos"];
function letras(n) {
  if (n < 30) return U[n];
  if (n < 100) return DEC[Math.floor(n / 10)] + (n % 10 ? " y " + U[n % 10] : "");
  if (n === 100) return "cien";
  if (n < 1000) return CEN[Math.floor(n / 100)] + (n % 100 ? " " + letras(n % 100) : "");
  if (n < 1e6) { const m = Math.floor(n / 1000); return (m === 1 ? "mil" : letras(m) + " mil") + (n % 1000 ? " " + letras(n % 1000) : ""); }
  return String(n);
}
const son = (t) => { const e = Math.floor(t + 1e-9), c = Math.round((t - e) * 100); return `SON: ${letras(e).toUpperCase()} CON ${String(c).padStart(2, "0")}/100 SOLES`; };

/** Lienzo con coordenadas desde arriba a la izquierda (como en pantalla). */
function lienzo(W, mono) {
  const o = [], fam = mono ? ["/F3", "/F4"] : ["/F1", "/F2"];
  const rgb = (hex) => { const m = /^#?([0-9a-f]{6})$/i.exec(hex || ""); const n = m ? parseInt(m[1], 16) : 0; return [n >> 16, (n >> 8) & 255, n & 255].map((x) => (x / 255).toFixed(3)).join(" "); };
  const ancho = (t, sz, b) => { let w = 0; for (const ch of String(t)) { const c = ch.charCodeAt(0); w += mono ? 600 : c >= 32 && c <= 126 ? HW[c - 32] : 556; } return (w * sz) / 1000 * (b && !mono ? 1.06 : 1); };
  const esc = (t) => String(t).replace(/[\\()]/g, "\\$&").replace(/[^\x20-\xff]/g, "?");
  const K = 0.5523;
  const circ = (cx, cy, r) => `${cx + r} ${cy} m ${cx + r} ${cy + r * K} ${cx + r * K} ${cy + r} ${cx} ${cy + r} c ${cx - r * K} ${cy + r} ${cx - r} ${cy + r * K} ${cx - r} ${cy} c ${cx - r} ${cy - r * K} ${cx - r * K} ${cy - r} ${cx} ${cy - r} c ${cx + r * K} ${cy - r} ${cx + r} ${cy - r * K} ${cx + r} ${cy} c h`;
  return {
    W, ancho, rgb,
    rect(x, y, w, h, fill, stroke, lw = 0.8) { o.push(`q ${fill ? rgb(fill) + " rg " : ""}${stroke ? rgb(stroke) + ` RG ${lw} w ` : ""}${x} ${y} ${w} ${h} re ${fill && stroke ? "B" : fill ? "f" : "S"} Q`); },
    linea(x1, y1, x2, y2, color = "#999999", lw = 0.6, dash = "") { o.push(`q ${rgb(color)} RG ${lw} w ${dash ? `[${dash}] 0 d ` : ""}${x1} ${y1} m ${x2} ${y2} l S Q`); },
    texto(x, y, t, { size = 9, bold = false, color = "#111111", align = "l" } = {}) {
      const w = ancho(t, size, bold), xx = align === "c" ? x - w / 2 : align === "r" ? x - w : x;
      o.push(`BT ${rgb(color)} rg ${fam[bold ? 1 : 0]} ${size} Tf 1 0 0 -1 ${xx.toFixed(1)} ${y.toFixed(1)} Tm (${esc(t)}) Tj ET`);
    },
    corta(t, max, size, bold) { t = String(t); while (t.length > 1 && ancho(t + "…", size, bold) > max && ancho(t, size, bold) > max) t = t.slice(0, -1); return t; },
    marca(cx, cy, r, color, ini, redondo, logo) { // logo del negocio o una insignia con las iniciales
      if (logo) {
        const s = r * 2, x = cx - r, y = cy - r;
        o.push(`q ${redondo ? circ(cx, cy, r) + " W n " : ""}${s} 0 0 ${-s} ${x} ${y + s} cm /Im1 Do Q`);
      } else {
        o.push(`q ${rgb(color)} rg ${redondo ? circ(cx, cy, r) : `${cx - r} ${cy - r} ${r * 2} ${r * 2} re`} f Q`);
        this.texto(cx, cy + r * 0.3, ini, { size: r * 0.9, bold: true, color: "#FFFFFF", align: "c" });
      }
    },
    qr(x, y, size, semilla) { // cuadro tipo QR (de muestra, no se puede escanear)
      const n = 25, m = size / n; let h = 2166136261; for (const ch of semilla) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
      const rnd = () => ((h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0), (h & 1023) / 1023);
      const buscador = (a, b) => a >= 0 && a < 7 && b >= 0 && b < 7;
      let d = "";
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        let on;
        const f = [[0, 0], [n - 7, 0], [0, n - 7]].find(([fx, fy]) => buscador(i - fx, j - fy));
        if (f) { const a = i - f[0], b = j - f[1]; on = a === 0 || a === 6 || b === 0 || b === 6 || (a >= 2 && a <= 4 && b >= 2 && b <= 4); }
        else if ((i < 8 && j < 8) || (i >= n - 8 && j < 8) || (i < 8 && j >= n - 8)) on = false;
        else on = rnd() > 0.52;
        if (on) d += `${(x + i * m).toFixed(2)} ${(y + j * m).toFixed(2)} ${(m + 0.05).toFixed(2)} ${(m + 0.05).toFixed(2)} re `;
      }
      o.push(`q 0.1 g ${d} f Q`);
    },
    marcaDeAgua() { o.push(`q 0.94 g BT /F2 130 Tf 0.866 -0.5 -0.5 -0.866 95 640 Tm (DEMO) Tj ET Q`); },
    cerrar(H, logo) {
      const cont = `q 1 0 0 -1 0 ${H} cm\n${o.join("\n")}\nQ`;
      const objs = [
        "<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R /F3 7 0 R /F4 8 0 R >>${logo ? " /XObject << /Im1 9 0 R >>" : ""} >> >>`,
        `<< /Length ${cont.length} >>\nstream\n${cont}\nendstream`,
        ...["Helvetica", "Helvetica-Bold", "Courier", "Courier-Bold"].map((f) => `<< /Type /Font /Subtype /Type1 /BaseFont /${f} /Encoding /WinAnsiEncoding >>`),
      ];
      if (logo) objs.push(`<< /Type /XObject /Subtype /Image /Width ${logo.w} /Height ${logo.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${logo.bin.length} >>\nstream\n${logo.bin}\nendstream`);
      let out = "%PDF-1.4\n"; const pos = [];
      objs.forEach((ob, i) => { pos.push(out.length); out += `${i + 1} 0 obj\n${ob}\nendobj\n`; });
      const x = out.length;
      out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + pos.map((q) => String(q).padStart(10, "0") + " 00000 n \n").join("") +
        `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`;
      return btoa(out);
    },
  };
}

/** Logo del diseño → JPEG (el PDF lo incrusta directo). */
async function logoJpeg(url) {
  if (!url) return null;
  try {
    const img = await new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = mal; i.src = url; });
    const c = document.createElement("canvas"); c.width = c.height = 240;
    const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, 240, 240);
    const m = Math.min(img.width, img.height); g.drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, 240, 240);
    return { bin: atob(c.toDataURL("image/jpeg", 0.92).split(",")[1]), w: 240, h: 240 };
  } catch { return null; }
}

const cfgDe = (d) => {
  const g = d.diseno || {}, n = g.negocio || {}, e = g.estilo || {};
  return { nombre: n.nombre || DEMO_DISENO.nombre, lema: n.lema || DEMO_DISENO.lema, telefono: n.telefono || DEMO_DISENO.telefono, direccion: n.direccion || DEMO_DISENO.direccion,
    correo: n.correo || DEMO_DISENO.correo, web: n.web || DEMO_DISENO.web, redes: n.redes || "", logo: n.logo || "", pie: g.pie || "¡GRACIAS POR SU PREFERENCIA!", color: /^#[0-9a-f]{6}$/i.test(e.color || "") ? e.color : "#7C3AED",
    mono: ["courier", "robotomono"].includes(e.fuente), redondo: (e.forma || "circulo") === "circulo", qr: g.mostrar?.qr !== false };
};
const iniciales = (t) => String(t).replace(/\(.*?\)/g, "").trim().split(/\s+/).slice(0, 2).map((w) => w[0] || "").join("").toUpperCase() || "G";
const nombreDoc = (c) => (c.tipo || "").toUpperCase();
const hashDe = (n) => { let h = 7; for (const ch of n) h = Math.imul(h ^ ch.charCodeAt(0), 2654435761) >>> 0; return btoa(String(h) + n).replace(/=/g, "").slice(0, 28); };

function ticketPdf(c, cfg, logo) {
  const W = 226, P = lienzo(W, cfg.mono), col = cfg.color, cx = W / 2, igv = c.total - c.total / 1.18;
  let y = 0;
  P.marcaDeAgua();
  y = 40; P.marca(cx, y, 24, col, iniciales(cfg.nombre), cfg.redondo, logo); y += 44;
  P.texto(cx, y, P.corta(cfg.nombre.toUpperCase(), W - 24, 11, true), { size: 11, bold: true, color: col, align: "c" }); y += 13;
  if (cfg.lema) { P.texto(cx, y, P.corta(cfg.lema, W - 24, 8), { size: 8, color: "#555555", align: "c" }); y += 11; }
  P.texto(cx, y, "RUC " + DEMO_TIENDA.ruc, { size: 8.5, align: "c" }); y += 11;
  P.texto(cx, y, P.corta(cfg.direccion, W - 24, 8), { size: 8, color: "#555555", align: "c" }); y += 11;
  const cont = [cfg.telefono && "Tel. " + cfg.telefono, cfg.correo].filter(Boolean);
  for (const t of cont) { P.texto(cx, y, P.corta(t, W - 24, 8), { size: 8, color: "#555555", align: "c" }); y += 11; }
  y += 4; P.linea(12, y, W - 12, y, "#999999", 0.6, "2 2"); y += 6;
  P.rect(12, y, W - 24, 36, col); P.texto(cx, y + 14, nombreDoc(c), { size: 9.5, bold: true, color: "#FFFFFF", align: "c" }); P.texto(cx, y + 29, c.numero, { size: 12, bold: true, color: "#FFFFFF", align: "c" }); y += 52;
  P.texto(12, y, "Fecha: " + String(c.fecha_emision).slice(0, 10), { size: 8.5 }); y += 11;
  P.texto(12, y, "Cliente: " + P.corta(c.cliente?.razon_social || "CLIENTES VARIOS", W - 70, 8.5), { size: 8.5 }); y += 11;
  if (c.cliente?.num_doc) { P.texto(12, y, (c.cliente.tipo_doc === "6" ? "RUC: " : "DOC: ") + c.cliente.num_doc, { size: 8.5 }); y += 11; }
  y += 3; P.linea(12, y, W - 12, y, "#999999", 0.6, "2 2"); y += 12;
  P.texto(12, y, "CANT. DESCRIPCIÓN", { size: 7.5, bold: true, color: "#555555" }); P.texto(W - 12, y, "IMPORTE", { size: 7.5, bold: true, color: "#555555", align: "r" }); y += 10;
  for (const i of c.items || []) {
    const partes = String(i.descripcion).match(/.{1,30}(\s|$)/g) || [String(i.descripcion)];
    partes.slice(0, 3).forEach((t, k) => { if (!k) P.texto(12, y, String(i.cantidad), { size: 8.5 }); P.texto(36, y, t.trim(), { size: 8.5 }); if (!k) P.texto(W - 12, y, (i.cantidad * i.precio_unitario).toFixed(2), { size: 8.5, align: "r" }); y += 10.5; });
    y += 2;
  }
  y += 2; P.linea(12, y, W - 12, y, "#999999", 0.6, "2 2"); y += 13;
  const fila = (t, v, b, sz = 8.5) => { P.texto(W - 90, y, t, { size: sz, bold: b, align: "r" }); P.texto(W - 12, y, v, { size: sz, bold: b, align: "r" }); y += sz + 4; };
  fila("OP. GRAVADA", (c.total - igv).toFixed(2)); fila("IGV 18%", igv.toFixed(2)); y += 2; fila("TOTAL S/", c.total.toFixed(2), true, 12);
  y += 4; P.texto(12, y, P.corta(son(c.total), W - 24, 7.5), { size: 7.5, color: "#555555" }); y += 14;
  if (cfg.qr) { P.qr(cx - 36, y, 72, c.numero); y += 82; P.texto(cx, y, "Hash: " + hashDe(c.numero), { size: 6.5, color: "#777777", align: "c" }); y += 12; }
  P.texto(cx, y, P.corta(cfg.pie, W - 24, 8.5, true), { size: 8.5, bold: true, color: col, align: "c" }); y += 12;
  if (cfg.web) { P.texto(cx, y, P.corta(cfg.web, W - 24, 8), { size: 8, color: "#555555", align: "c" }); y += 10; }
  for (const r of String(cfg.redes).split("\n").filter(Boolean).slice(0, 3)) { P.texto(cx, y, P.corta(r, W - 24, 7.5), { size: 7.5, color: "#555555", align: "c" }); y += 10; }
  y += 4; P.texto(cx, y, "DEMO · sin valor tributario", { size: 7.5, bold: true, color: "#B45309", align: "c" }); y += 18;
  return P.cerrar(Math.ceil(y), logo);
}

function a4Pdf(c, cfg, logo) {
  const W = 595, M = 40, P = lienzo(W, cfg.mono), col = cfg.color, igv = c.total - c.total / 1.18, fac = c.tipo_doc === "01";
  P.marcaDeAgua();
  P.marca(M + 34, 74, 34, col, iniciales(cfg.nombre), cfg.redondo, logo);
  P.texto(M + 84, 62, P.corta(cfg.nombre.toUpperCase(), 250, 16, true), { size: 16, bold: true, color: col });
  let y = 78; if (cfg.lema) { P.texto(M + 84, y, P.corta(cfg.lema, 250, 9), { size: 9, color: "#555555" }); y += 13; }
  P.texto(M + 84, y, P.corta(cfg.direccion, 250, 8.5), { size: 8.5, color: "#555555" }); y += 12;
  const contacto = [cfg.telefono && "Tel. " + cfg.telefono, cfg.correo].filter(Boolean).join("  ·  "); if (contacto) P.texto(M + 84, y, P.corta(contacto, 250, 8.5), { size: 8.5, color: "#555555" });
  const bx = W - M - 190; P.rect(bx, 40, 190, 88, null, col, 1.2);
  P.texto(bx + 95, 62, "R.U.C. " + DEMO_TIENDA.ruc, { size: 11, bold: true, align: "c" });
  P.rect(bx, 72, 190, 26, col); P.texto(bx + 95, 89, P.corta(nombreDoc(c), 180, 10.5, true), { size: 10.5, bold: true, color: "#FFFFFF", align: "c" });
  P.texto(bx + 95, 118, c.numero, { size: 14, bold: true, align: "c" });
  P.rect(M, 150, W - 2 * M, 78, "#F6F4FB");
  const campo = (x, yy, et, v, ancho) => { P.texto(x, yy, et, { size: 7.5, bold: true, color: "#777777" }); P.texto(x + 74, yy, P.corta(v, ancho, 9.5), { size: 9.5 }); };
  campo(M + 14, 172, "CLIENTE", c.cliente?.razon_social || "CLIENTES VARIOS", 220); campo(M + 14, 192, fac ? "RUC" : "DOC. IDENT.", c.cliente?.num_doc || "-", 220); campo(M + 14, 212, "DIRECCIÓN", c.cliente?.direccion || "-", 220);
  campo(W / 2 + 30, 172, "FECHA EMISIÓN", String(c.fecha_emision).slice(0, 10), 120); campo(W / 2 + 30, 192, "MONEDA", "SOLES (PEN)", 120); campo(W / 2 + 30, 212, "CONDICIÓN", "CONTADO", 120);
  const ty = 246; P.rect(M, ty, W - 2 * M, 24, col);
  P.texto(M + 12, ty + 16, "CANT.", { size: 8.5, bold: true, color: "#FFFFFF" }); P.texto(M + 62, ty + 16, "DESCRIPCIÓN", { size: 8.5, bold: true, color: "#FFFFFF" });
  P.texto(W - M - 100, ty + 16, "P. UNIT.", { size: 8.5, bold: true, color: "#FFFFFF", align: "r" }); P.texto(W - M - 12, ty + 16, "IMPORTE", { size: 8.5, bold: true, color: "#FFFFFF", align: "r" });
  const items = c.items || [], MAX = 15; let ry = ty + 24;
  items.slice(0, MAX).forEach((i, k) => {
    if (k % 2) P.rect(M, ry, W - 2 * M, 24, "#FAF9FD");
    P.texto(M + 12, ry + 16, String(i.cantidad), { size: 9.5 }); P.texto(M + 62, ry + 16, P.corta(i.descripcion, 330, 9.5), { size: 9.5 });
    P.texto(W - M - 100, ry + 16, i.precio_unitario.toFixed(2), { size: 9.5, align: "r" }); P.texto(W - M - 12, ry + 16, (i.cantidad * i.precio_unitario).toFixed(2), { size: 9.5, bold: true, align: "r" });
    ry += 24;
  });
  if (items.length > MAX) { P.texto(M + 62, ry + 16, `… y ${items.length - MAX} productos más`, { size: 9, color: "#777777" }); ry += 24; }
  P.linea(M, ry, W - M, ry, col, 1);
  const ty2 = Math.min(ry + 26, 650), tx = W - M - 210;
  const lt = (t, v, yy, b) => { P.texto(tx + 12, yy, t, { size: 9.5, bold: b }); P.texto(W - M - 12, yy, v, { size: 9.5, bold: b, align: "r" }); };
  lt("OP. GRAVADA  S/", (c.total - igv).toFixed(2), ty2 + 6); lt("IGV 18%  S/", igv.toFixed(2), ty2 + 24);
  P.rect(tx, ty2 + 34, 210, 30, col); P.texto(tx + 12, ty2 + 54, "TOTAL  S/", { size: 11, bold: true, color: "#FFFFFF" }); P.texto(W - M - 12, ty2 + 54, c.total.toFixed(2), { size: 14, bold: true, color: "#FFFFFF", align: "r" });
  P.texto(M, ty2 + 6, P.corta(son(c.total), tx - M - 16, 9, true), { size: 9, bold: true });
  if (cfg.qr) P.qr(M, ty2 + 22, 92, c.numero);
  const ix = M + (cfg.qr ? 106 : 0);
  P.texto(ix, ty2 + 36, "Representación impresa de la " + (c.tipo || "").toLowerCase() + ".", { size: 8, color: "#555555" });
  P.texto(ix, ty2 + 48, "Hash: " + hashDe(c.numero), { size: 8, color: "#555555" });
  P.texto(ix, ty2 + 66, "DEMO: sin valor tributario.", { size: 8, bold: true, color: "#B45309" });
  P.linea(M, 790, W - M, 790, "#DDDDDD", 0.8);
  P.texto(W / 2, 806, P.corta(cfg.pie, W - 2 * M, 9.5, true), { size: 9.5, bold: true, color: col, align: "c" });
  const pie = [cfg.web, ...String(cfg.redes).split("\n").filter(Boolean)].slice(0, 3).join("   ·   "); if (pie) P.texto(W / 2, 820, P.corta(pie, W - 2 * M, 8), { size: 8, color: "#777777", align: "c" });
  return P.cerrar(842, logo);
}

async function pdfDe(c, d, formato) {
  const cfg = cfgDe(d), logo = await logoJpeg(cfg.logo);
  return formato === "a4" ? a4Pdf(c, cfg, logo) : ticketPdf(c, cfg, logo);
}

const ERR = (m) => Object.assign(new Error(m), { code: "functions/failed-precondition" });

/** Responde igual que las funciones reales, pero en memoria. */
export async function llamarDemo(nombre, data = {}) {
  await new Promise((ok) => setTimeout(ok, 120 + Math.random() * 120)); // se siente como una llamada real, y rápida
  const d = leer(), mes = hoy().slice(0, 7);
  switch (nombre) {
    case "misTiendasFacturacion": return { tiendas: [DEMO_TIENDA] };
    case "soyAdminFacturacion": return { esAdmin: true };
    case "estadoFacturacion": {
      const usados = d.comps.filter((c) => String(c.fecha_emision).startsWith(mes)).length;
      return { estado: "activa", ambiente: "beta", series: null, cert_vence: null, ruc: DEMO_TIENDA.ruc, razon_social: DEMO_TIENDA.razon_social, planes: PLANES,
        uso: { mes, usados, limite: 100, plan: "basico", sobre_limite: false, cerca_limite: false } };
    }
    case "listarComprobantes": {
      const m = /^\d{4}-\d{2}$/.test(data.mes || "") ? data.mes : mes;
      return { mes: m, comprobantes: d.comps.filter((c) => String(c.fecha_emision).startsWith(m)).map(({ items, ...r }) => r).sort((a, b) => b.id - a.id) };
    }
    case "emitirComprobante": {
      const items = (data.items || []).map((i) => ({ descripcion: i.descripcion, cantidad: i.cantidad, precio_unitario: i.precio_unitario }));
      if (!items.length) throw ERR("Agrega al menos un producto.");
      const total = items.reduce((s, i) => s + i.cantidad * i.precio_unitario, 0);
      const c = armar(d, { tipo_doc: data.tipo_doc === "01" ? "01" : "03", cliente: data.cliente, total, items });
      d.comps.push(c); guardar(d);
      return { ...c, uso: { mes, usados: d.comps.length, limite: 100, plan: "basico", sobre_limite: false, cerca_limite: false } };
    }
    case "consultarComprobante": { const c = d.comps.find((x) => x.id === Number(data.id)); if (!c) throw ERR("No encontrado"); return c; }
    case "pdfComprobante": { const c = d.comps.find((x) => x.id === Number(data.id)); if (!c) throw ERR("No encontrado"); return { base64: await pdfDe(c, d, data.formato) }; }
    case "archivoComprobante": {
      const c = d.comps.find((x) => x.id === Number(data.id));
      return { base64: btoa(`<?xml version="1.0"?>\n<!-- DEMO: archivo de ejemplo, sin valor tributario -->\n<Invoice><ID>${c?.numero}</ID></Invoice>`) };
    }
    case "anularComprobante": { const c = d.comps.find((x) => x.id === Number(data.id)); if (c) { c.baja_status = "anulado"; guardar(d); } return { ok: true }; }
    case "emitirNota": {
      const o = d.comps.find((x) => x.id === Number(data.comprobante_id)); if (!o) throw ERR("No encontrado");
      d.seq.nota++;
      const n = { ...o, id: d.id++, tipo_doc: "07", tipo: "Nota de crédito electrónica", numero: `${o.tipo_doc === "01" ? "FC01" : "BC01"}-${String(d.seq.nota).padStart(8, "0")}`,
        fecha_emision: hoy(), status: "aceptado", baja_status: null, referencia: { numero: o.numero } };
      d.comps.push(n); guardar(d); return n;
    }
    case "guardarDisenoFacturacion": d.diseno = data.config; guardar(d); return { ok: true };
    case "leerCatalogoFacturacion": return { catalogo: d.catalogo };
    case "guardarCatalogoFacturacion": d.catalogo = data.catalogo; guardar(d); return { ok: true };
    default: throw ERR("En el modo demo no está disponible: " + nombre);
  }
}
