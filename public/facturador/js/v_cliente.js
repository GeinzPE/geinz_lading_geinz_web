import { $, esc, money, state, llamarTienda, toast, mensajeError, verPdf, descargarBlob, b64Blob, estadoVisual, WHATSAPP_SOPORTE, waUrl, conCarga } from "./core.js";
import { abrirSelector } from "./catalogo.js";

const sinTienda = (root) => {
  if (state.esAdmin) {
    root.innerHTML = `<div class="demo-card"><h2>Eres administrador</h2><p class="sub">Aún no tienes un negocio propio. Puedes probar el facturador en modo demo (simulado, sin SUNAT) o dar de alta un negocio real.</p>
      <div class="acciones"><button id="sDemo" type="button">Entrar al modo demo</button><a class="btn sec" href="#/admin">Ir a Administración</a></div></div>`;
    root.querySelector("#sDemo").onclick = () => dispatchEvent(new CustomEvent("fac:demo", { detail: "entrar" }));
    return;
  }
  root.innerHTML = `<div class="card"><h1>Sin negocio activado</h1><p class="sub" style="margin-top:10px">Tu cuenta aún no tiene un negocio con facturación. Escríbenos y lo activamos.</p>
    <div class="acciones"><a class="btn" target="_blank" href="https://wa.me/${WHATSAPP_SOPORTE}?text=${encodeURIComponent("Hola, quiero activar el GNZ Facturador")}"><svg class="ico" viewBox="0 0 24 24"><path d="M20 11.5a8.5 8.5 0 0 1-12.6 7.4L3 20l1.2-4.2A8.5 8.5 0 1 1 20 11.5z"/></svg>Hablar por WhatsApp</a></div></div>`;
};

const cargarEstado = async () => (state.estado = await llamarTienda("estadoFacturacion"));
const hoy = () => new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10);
const mesHoy = () => hoy().slice(0, 7);

/* ───────── Ayudas de presentación ───────── */
const I = {
  emit: `<svg class="ico" viewBox="0 0 24 24"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/></svg>`,
  list: `<svg class="ico" viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>`,
  wa: `<svg class="ico" viewBox="0 0 24 24"><path d="M20 11.5a8.5 8.5 0 0 1-12.6 7.4L3 20l1.2-4.2A8.5 8.5 0 1 1 20 11.5z"/></svg>`,
  plata: `<svg viewBox="0 0 24 24"><rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 9.5v5M18 9.5v5"/></svg>`,
  doc: `<svg viewBox="0 0 24 24"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/></svg>`,
  ticket: `<svg viewBox="0 0 24 24"><path d="M3 9V6h18v3a3 3 0 0 0 0 6v3H3v-3a3 3 0 0 0 0-6z"/><path d="M14 6v12" stroke-dasharray="2 2"/></svg>`,
  sunat: `<svg viewBox="0 0 24 24"><path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/></svg>`,
  flecha: `<svg class="ico" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`,
};
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const soles = (n) => "S/ " + Number(n || 0).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const mesAnterior = (m) => { const [a, b] = m.split("-").map(Number); return b === 1 ? `${a - 1}-12` : `${a}-${String(b - 1).padStart(2, "0")}`; };
const esNota = (c) => /nota/i.test(c.tipo || "") || ["07", "08"].includes(c.tipo_doc);
const esNC = (c) => /cr[eé]dito/i.test(c.tipo || "") || c.tipo_doc === "07";
const claseDe = (c) => (esNota(c) ? "nota" : /factura/i.test(c.tipo || "") || String(c.numero || "").startsWith("F") ? "factura" : "boleta");
const cuenta = (c) => c.baja_status !== "anulado" && c.status !== "rechazado";
const diaDe = (c) => Number(String(c.fecha_emision).slice(8, 10)) || 0;
const fechaCorta = (f) => { const [, m, d] = String(f).slice(0, 10).split("-"); return d ? `${Number(d)} ${MESES[Number(m) - 1]?.slice(0, 3) || ""}` : ""; };
const ordenar = (l) => [...(l || [])].sort((a, b) => String(b.fecha_emision).localeCompare(String(a.fecha_emision)) || (b.id || 0) - (a.id || 0));
function metricas(lista, hastaDia = 31) {
  const l = (lista || []).filter((c) => diaDe(c) <= hastaDia);
  const ok = l.filter(cuenta), pen = ok.filter((c) => (c.moneda || "PEN") === "PEN");
  const ventas = pen.reduce((s, c) => s + (esNC(c) ? -1 : 1) * Number(c.total || 0), 0);
  const docs = pen.filter((c) => !esNota(c)).length;
  const aceptados = l.filter((c) => c.baja_status !== "anulado" && ["aceptado", "observado"].includes(c.status)).length;
  const rechazados = l.filter((c) => c.baja_status !== "anulado" && c.status === "rechazado").length;
  const anulados = l.filter((c) => c.baja_status === "anulado").length;
  return { l, ok, ventas, docs, ticket: docs ? ventas / docs : 0, aceptados, rechazados, anulados, pendientes: l.length - aceptados - rechazados - anulados };
}
const filaHTML = (c) => {
  const [t, cls] = estadoVisual(c), k = claseDe(c);
  return `<a class="fila" href="#/comprobante/${c.id}">
    <span class="f-doc"><span class="tipo-ico ${k}">${k === "factura" ? "F" : k === "nota" ? "N" : "B"}</span><span class="f-txt"><b>${esc(c.numero)}</b><small>${esc(c.tipo || "")}${c.tipo ? " · " : ""}${fechaCorta(c.fecha_emision)}</small></span></span>
    <span class="f-cli">${esc(c.cliente?.razon_social || "Cliente varios")}</span>
    <span class="pill ${cls}">${t}</span><span class="mt">${money(c.total, c.moneda)}</span></a>`;
};

/* ───────── INICIO (panel) ───────── */
export async function inicio(root) {
  if (!state.tiendaId) return sinTienda(root);
  const e = await cargarEstado();
  const etiqueta = { activa: ["Activa", "ok"], en_proceso: ["En configuración", "warn"], bloqueado: ["Bloqueada", "bad"] }[e.estado] || ["—", "gris"];
  const h = new Date(Date.now() - 5 * 3600e3).getUTCHours();
  const saludo = h < 12 ? "Buenos días" : h < 19 ? "Buenas tardes" : "Buenas noches";
  const ambiente = e.ambiente === "beta" ? "Modo de pruebas (sin valor tributario)" : e.ambiente ? "Producción" : "";
  const activa = e.estado === "activa";
  const cab = `<section class="dash-cab"><div><p class="hint" style="margin:0 0 4px">${saludo} 👋</p><h1>${esc(e.razon_social || "Mi negocio")}</h1>
      <p class="sub">${e.ruc ? "RUC " + esc(e.ruc) + " · " : ""}${ambiente}</p></div>
      ${activa ? `<div class="dash-acc"><a class="btn sec" href="#/comprobantes">${I.list}Mis comprobantes</a><a class="btn" href="#/emitir">${I.emit}Emitir comprobante</a></div>` : ""}</section>`;
  const tarjetaEstado = `<div class="card"><div class="fila-tit"><h2 style="margin:0">Facturación electrónica</h2><span class="pill ${etiqueta[1]}">${etiqueta[0]}</span></div>
      <p class="hint">${e.ruc ? "RUC " + esc(e.ruc) + " · " : ""}${ambiente}</p></div>`;
  if (!activa) {
    root.innerHTML = cab + tarjetaEstado + `<div class="aviso">${e.estado === "en_proceso" ? "Estamos configurando tu facturación. Te avisamos apenas esté lista." : "Tu facturación no está activa."} Si necesitas ayuda, escríbenos.
      <div class="acciones"><a class="btn" target="_blank" href="https://wa.me/${WHATSAPP_SOPORTE}?text=${encodeURIComponent("Hola, consulto por mi facturación (" + state.tiendaId + ")")}">${I.wa}Contactar por WhatsApp</a></div></div>`;
    return;
  }
  const mes = mesHoy(), ant = mesAnterior(mes), hoyDia = Number(hoy().slice(8, 10));
  const [rAct, rAnt] = await Promise.all([
    llamarTienda("listarComprobantes", { mes }).catch(() => null),
    llamarTienda("listarComprobantes", { mes: ant }).catch(() => null),
  ]);
  const lista = rAct?.comprobantes || [], m = metricas(lista), mAnt = metricas(rAnt?.comprobantes, hoyDia);
  const tend = (a, b) => {
    if (!rAnt || !b) return `<span class="tend">${MESES[Number(ant.slice(5)) - 1]}: sin datos</span>`;
    const p = Math.round(((a - b) / Math.abs(b)) * 100);
    return `<span class="tend ${p >= 0 ? "up" : "down"}">${p >= 0 ? "▲" : "▼"} ${Math.abs(p)}% <em>vs. mismo día del mes pasado</em></span>`;
  };
  const u = e.uso, pct = Math.min(100, Math.round((u.usados / u.limite) * 100)), planes = Object.values(e.planes || {});
  const nomMes = MESES[Number(mes.slice(5)) - 1];

  // Ventas por día
  const [a, b] = mes.split("-").map(Number), dias = new Date(a, b, 0).getDate();
  const porDia = Array(dias + 1).fill(0);
  for (const c of m.ok) if ((c.moneda || "PEN") === "PEN") porDia[diaDe(c)] += (esNC(c) ? -1 : 1) * Number(c.total || 0);
  const max = Math.max(1, ...porDia.slice(1));
  const barras = porDia.slice(1).map((v, i) => `<i class="${i + 1 === hoyDia ? "hoy" : ""}${i + 1 > hoyDia ? " futuro" : ""}" style="--h:${Math.max(v > 0 ? 3 : 0, Math.round((Math.max(v, 0) / max) * 100))}%;--i:${i}" title="${i + 1} de ${nomMes}: ${soles(v)}"></i>`).join("");
  const ejes = [1, 5, 10, 15, 20, 25, dias].map((d) => `<span style="--d:${(d - 0.5) / dias}">${d}</span>`).join("");
  const mejorDia = porDia.indexOf(Math.max(...porDia.slice(1)));

  // Por tipo
  const tipos = ["boleta", "factura", "nota"].map((k) => {
    const l = m.ok.filter((c) => claseDe(c) === k);
    return { k, n: l.length, monto: l.reduce((s, c) => s + Number(c.total || 0), 0) };
  });
  const totalTipos = Math.max(1, tipos.reduce((s, t) => s + t.n, 0));
  const NOM = { boleta: "Boletas", factura: "Facturas", nota: "Notas" };

  // Mejores clientes
  const clientes = {};
  for (const c of m.ok) if (!esNota(c)) { const n = c.cliente?.razon_social || "Clientes varios"; (clientes[n] ||= { n, total: 0, cant: 0 }); clientes[n].total += Number(c.total || 0); clientes[n].cant++; }
  const top = Object.values(clientes).sort((x, y) => y.total - x.total).slice(0, 5);
  const topMax = Math.max(1, ...top.map((t) => t.total));

  const ult = ordenar(lista).slice(0, 6);
  const sunatPct = m.l.length ? Math.round((m.aceptados / m.l.length) * 100) : 0;

  root.innerHTML = cab + `<div class="dash">
    <div class="kpi card"><span class="kpi-ico">${I.plata}</span><small>Ventas de ${nomMes}</small><b class="v">${soles(m.ventas)}</b>${tend(m.ventas, mAnt.ventas)}</div>
    <div class="kpi card"><span class="kpi-ico">${I.doc}</span><small>Comprobantes emitidos</small><b class="v">${m.l.length}</b>
      <span class="tend">${tipos[0].n} boletas · ${tipos[1].n} facturas${tipos[2].n ? ` · ${tipos[2].n} notas` : ""}</span></div>
    <div class="kpi card"><span class="kpi-ico">${I.ticket}</span><small>Venta promedio</small><b class="v">${soles(m.ticket)}</b>${tend(m.ticket, mAnt.ticket)}</div>
    <div class="kpi card"><span class="kpi-ico">${I.sunat}</span><small>Aceptados por SUNAT</small><b class="v">${sunatPct}<span>%</span></b>
      <span class="tend">${m.pendientes ? `<em class="c-warn">${m.pendientes} pendiente${m.pendientes > 1 ? "s" : ""}</em>` : "Todo al día"}${m.rechazados ? ` · <em class="c-bad">${m.rechazados} rechazado${m.rechazados > 1 ? "s" : ""}</em>` : ""}</span></div>

    <section class="card grafico span-8"><div class="fila-tit"><div><h2 style="margin:0">Ventas por día</h2><p class="hint">${nomMes} ${a}${porDia[mejorDia] > 0 ? ` · mejor día: ${mejorDia} (${soles(porDia[mejorDia])})` : ""}</p></div><b class="total-chico">${soles(m.ventas)}</b></div>
      ${m.ventas > 0 ? `<div class="barras" role="img" aria-label="Ventas por día de ${nomMes}">${barras}</div><div class="ejes">${ejes}</div>`
        : `<p class="vacio">Aún no hay ventas este mes. Emite tu primer comprobante y aquí verás cómo van tus ventas día a día.</p>`}</section>

    <div class="pila span-4">
      <section class="card"><div class="fila-tit"><h2 style="margin:0">Tu plan</h2><span class="pill gris">${esc(e.planes?.[u.plan]?.nombre || u.plan)}</span></div>
        <div class="num" style="margin-top:12px">${u.usados} <span style="color:var(--tx3)">/ ${u.limite}</span></div>
        <div class="barra ${u.sobre_limite ? "sobre" : u.cerca_limite ? "alta" : ""}"><i style="width:${pct}%"></i></div>
        <p class="hint">${u.limite - u.usados > 0 ? `Te quedan ${u.limite - u.usados} comprobantes este mes.` : "Llegaste al límite de este mes."} Cuenta boletas, facturas y notas.</p></section>
      ${tarjetaEstado}
    </div>
    ${u.cerca_limite ? `<div class="aviso span-12">${u.sobre_limite ? "Pasaste el límite de tu plan este mes. Puedes seguir emitiendo, pero" : "Estás cerca del límite de tu plan."} Te conviene subir de plan:
      ${planes.map((p) => `${esc(p.nombre)} S/ ${p.precio} (${p.limite})`).join(" · ")}.
      <div class="acciones"><a class="btn" target="_blank" href="https://wa.me/${WHATSAPP_SOPORTE}?text=${encodeURIComponent("Hola, quiero subir mi plan del Facturador (" + state.tiendaId + ")")}">Subir de plan</a></div></div>` : ""}

    <section class="card span-8 ultimos"><div class="fila-tit"><h2 style="margin:0">Últimos comprobantes</h2><a class="link" href="#/comprobantes">Ver todos ${I.flecha}</a></div>
      ${ult.length ? `<div class="lista compacta">${ult.map(filaHTML).join("")}</div>` : `<p class="vacio">Todavía no emitiste comprobantes este mes.</p>`}</section>

    <div class="pila span-4">
      <section class="card"><h2>Por tipo</h2>
        <div class="mezcla">${tipos.map((t) => `<i class="${t.k}" style="flex:${t.n}"></i>`).join("")}</div>
        <ul class="leyenda">${tipos.map((t) => `<li><span class="dot ${t.k}"></span>${NOM[t.k]}<b>${t.n}</b><small>${Math.round((t.n / totalTipos) * 100)}%</small></li>`).join("")}</ul></section>
      <section class="card"><h2>Mejores clientes</h2>
        ${top.length ? `<ul class="ranking">${top.map((t, i) => `<li><span class="pos">${i + 1}</span><span class="nt"><b>${esc(t.n)}</b><i style="--w:${Math.round((t.total / topMax) * 100)}%"></i></span><span class="mt">${soles(t.total)}<small>${t.cant} comp.</small></span></li>`).join("")}</ul>`
          : `<p class="hint">Aparecerán cuando emitas comprobantes.</p>`}</section>
    </div>
  </div>`;
  root.insertAdjacentHTML("beforeend", `<section class="card ayuda"><div><h2 style="margin:0">¿Necesitas ayuda?</h2><p class="hint" style="margin-top:4px">Escríbenos por WhatsApp al 958 120 920 y te respondemos.</p></div>
    <a class="btn" target="_blank" rel="noopener" href="${waUrl("Hola, necesito soporte con el GNZ Facturador" + (state.demo ? "" : " (" + state.tiendaId + ")"))}"><img src="/facturador/img/whatsapp.webp" alt="" width="22" height="22" style="border-radius:50%">Soporte</a></section>`);
}

/* ───────── EMITIR ───────── */
export async function emitir(root) {
  if (!state.tiendaId) return sinTienda(root);
  const e = state.estado || (await cargarEstado());
  if (e.estado !== "activa") { root.innerHTML = `<div class="aviso">La facturación no está activa en este negocio. <a href="#/inicio" style="color:inherit">Ver estado</a></div>`; return; }
  let tipo = "03", items = [{ descripcion: "", cantidad: 1, precio: "" }], clave = crypto.randomUUID();
  const total = () => items.reduce((s, i) => s + (Number(i.cantidad) || 0) * (Number(i.precio) || 0), 0);

  const pintar = () => {
    const t = state.tiendas.find((x) => x.tiendaId === state.tiendaId) || {};
    const prod = e.ambiente === "produccion";
    root.innerHTML = `<div class="pag-cab"><div><h1>Emitir comprobante</h1><p class="sub">Boleta o factura electrónica, enviada a SUNAT al instante.</p></div></div>
    <div class="emitir-grid"><aside class="col-res">
    <div class="emisor ${prod ? "prod" : "beta"}"><span class="punto"></span><small>Emitiendo como</small>
      <b>${esc(t.razon_social || state.tiendaId)}${t.ruc ? `<span class="ruc"> · RUC ${esc(t.ruc)}</span>` : ""}</b>
      <span class="pill ${prod ? "ok" : "warn"}">${prod ? "PRODUCCIÓN · comprobante real" : "BETA · de prueba"}</span></div>
    <div class="seg"><button data-t="03" class="${tipo === "03" ? "on" : ""}" type="button">Boleta</button><button data-t="01" class="${tipo === "01" ? "on" : ""}" type="button">Factura</button></div>
    <div class="card resumen"><h2>Resumen</h2>
      <div class="total"><span>Total a cobrar</span><span id="tot">${money(total())}</span></div>
      <p class="hint">Precios con IGV incluido.${tipo === "03" ? " Boleta sin datos del cliente hasta S/ 700." : " La factura necesita el RUC del cliente."}</p>
      <button id="btnEmitir" class="full" type="button" style="margin-top:14px">Emitir ${tipo === "01" ? "factura" : "boleta"}</button></div>
    <div id="res"></div></aside>
    <div class="col-form">
    <div class="card c-cli"><h2>Cliente</h2>
      ${tipo === "03" ? `<label class="f"><input type="checkbox" id="varios" checked> Cliente varios (sin datos, hasta S/ 700)</label>` : ""}
      <div id="datosCli" ${tipo === "03" ? "hidden" : ""}>
        <div class="row"><div><label class="f">Documento</label><select id="cTipo">${tipo === "01" ? `<option value="6">RUC</option>` : `<option value="1">DNI</option><option value="6">RUC</option><option value="4">Carné ext.</option><option value="7">Pasaporte</option>`}</select></div>
        <div><label class="f">Número</label><input id="cNum" inputmode="numeric"></div></div>
        <label class="f">Nombre o razón social</label><input id="cNom">
        ${tipo === "01" ? `<label class="f">Dirección</label><input id="cDir">` : ""}
      </div></div>
    <div class="card c-prod"><h2>Productos o servicios <span class="hint" style="margin:0;font-family:'DM Sans',sans-serif;font-weight:500">Precio con IGV incluido</span></h2><div id="items"></div>
      <div class="acciones del-cat"><button id="delCat" type="button"><svg class="ico" viewBox="0 0 24 24"><path d="M4 7.5 12 3l8 4.5v9L12 21l-8-4.5z"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/></svg>Elegir de mi catálogo</button><button id="addItem" class="sec" type="button"><svg class="ico" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>Escribir a mano</button></div></div>
    </div></div>`;
    root.querySelectorAll("[data-t]").forEach((b) => (b.onclick = () => { tipo = b.dataset.t; pintar(); }));
    const v = $("#varios", root);
    if (v) v.onchange = () => ($("#datosCli", root).hidden = v.checked);
    pintarItems();
    $("#addItem", root).onclick = () => { items.push({ descripcion: "", cantidad: 1, precio: "" }); pintarItems(); };
    $("#delCat", root).onclick = () => abrirSelector(agregarDeCatalogo);
    $("#btnEmitir", root).onclick = enviar;
  };
  const pintarItems = () => {
    if (!items.length) items = [{ descripcion: "", cantidad: 1, precio: "" }];
    const c = $("#items", root);
    c.innerHTML = items.map((it, i) => `<div class="item"><label class="it-d"><span>Producto o servicio</span><input data-i="${i}" data-k="descripcion" placeholder="¿Qué vendiste?" value="${esc(it.descripcion)}"></label>
      <label class="it-c"><span>Cant.</span><input data-i="${i}" data-k="cantidad" type="number" inputmode="decimal" min="0" step="any" value="${esc(it.cantidad)}"></label>
      <label class="it-p"><span>Precio S/</span><input data-i="${i}" data-k="precio" type="number" inputmode="decimal" min="0" step="any" placeholder="0.00" value="${esc(it.precio)}"></label>
      <button data-del="${i}" type="button" aria-label="Quitar"><svg class="ico" viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg></button></div>`).join("");
    c.querySelectorAll("input").forEach((inp) => (inp.oninput = () => { items[inp.dataset.i][inp.dataset.k] = inp.value; $("#tot", root).textContent = money(total()); }));
    c.querySelectorAll("[data-del]").forEach((b) => (b.onclick = () => { if (items.length > 1) { items.splice(b.dataset.del, 1); pintarItems(); $("#tot", root).textContent = money(total()); } }));
  };
  // Suma una línea que viene del catálogo (si ya existe igual, sube la cantidad)
  const agregarDeCatalogo = ({ descripcion, precio, cantidad, unidad = "NIU" }) => {
    if (items.length === 1 && !items[0].descripcion.trim() && !Number(items[0].precio)) items = [];
    const igual = items.find((i) => i.descripcion === descripcion && Number(i.precio) === precio && (i.unidad || "NIU") === unidad);
    if (igual) igual.cantidad = Number(igual.cantidad) + cantidad; else items.push({ descripcion, cantidad, precio, unidad });
    pintarItems(); $("#tot", root).textContent = money(total());
  };
  const enviar = async () => {
    const btn = $("#btnEmitir", root), res = $("#res", root);
    try {
      const validos = items.filter((i) => i.descripcion.trim() && Number(i.cantidad) > 0 && Number(i.precio) > 0);
      if (!validos.length) throw new Error("Agrega al menos un producto o servicio con descripción, cantidad y precio.");
      const varios = $("#varios", root)?.checked;
      let cliente;
      if (!varios) {
        cliente = { tipo_doc: $("#cTipo", root).value, num_doc: $("#cNum", root).value.trim(), razon_social: $("#cNom", root).value.trim() };
        if (!cliente.num_doc || !cliente.razon_social) throw new Error("Completa el documento y el nombre del cliente.");
        if (tipo === "01") { if (cliente.num_doc.length !== 11) throw new Error("El RUC debe tener 11 dígitos."); cliente.direccion = $("#cDir", root).value.trim(); }
      } else if (total() > 700) throw new Error("Boleta sin datos solo hasta S/ 700. Pon el DNI del cliente.");
      btn.disabled = true; btn.textContent = "Emitiendo…";
      const datos = { tipo_doc: tipo, idempotency_key: clave, items: validos.map((i) => ({ descripcion: i.descripcion.trim(), cantidad: Number(i.cantidad), precio_unitario: Number(i.precio), unidad: i.unidad || "NIU" })) };
      if (cliente) datos.cliente = cliente;
      const comp = await llamarTienda("emitirComprobante", datos);
      state.estado = null; clave = crypto.randomUUID();
      const [txt, cls] = estadoVisual(comp);
      res.innerHTML = `<div class="card exito"><h2 class="ok-tit">${esc(comp.numero)} <span class="pill ${cls}">${txt}</span></h2><p class="sub">Total ${money(comp.total, comp.moneda)}${tipo === "03" ? ". Las boletas se informan a SUNAT en un resumen y pueden tardar unos minutos en figurar como aceptadas." : ""}</p>
        ${comp.uso?.sobre_limite ? `<div class="aviso" style="margin-top:10px">Pasaste el límite de tu plan este mes (${comp.uso.usados}/${comp.uso.limite}). Considera subir de plan.</div>` : ""}
        <div class="acciones"><button id="rPdf" type="button"><svg class="ico" viewBox="0 0 24 24"><path d="M14 3H6v18h12V7z"/><path d="M14 3v4h4"/></svg>Ver PDF / WhatsApp</button><a class="btn sec" href="#/comprobante/${comp.id}">Detalle</a><button id="rNuevo" class="sec" type="button">Otro comprobante</button></div></div>`;
      $("#rPdf", root).onclick = () => verPdf(comp);
      $("#rNuevo", root).onclick = () => { items = [{ descripcion: "", cantidad: 1, precio: "" }]; pintar(); scrollTo(0, 0); };
      btn.hidden = true; res.scrollIntoView({ behavior: "smooth" });
    } catch (er) { toast(mensajeError(er), true); btn.disabled = false; btn.textContent = `Emitir ${tipo === "01" ? "factura" : "boleta"}`; }
  };
  pintar();
}

/* ───────── MIS COMPROBANTES ───────── */
let cacheLista = [];
export async function comprobantes(root) {
  if (!state.tiendaId) return sinTienda(root);
  let mes = sessionStorage.getItem("fac_mes") || mesHoy(), filtro = "todos", texto = "";
  const pintarLista = () => {
    const t = texto.trim().toLowerCase();
    const l = ordenar(cacheLista).filter((c) => (filtro === "todos" || claseDe(c) === filtro)
      && (!t || `${c.numero} ${c.cliente?.razon_social || "cliente varios"} ${c.cliente?.num_doc || ""}`.toLowerCase().includes(t)));
    const m = metricas(cacheLista);
    $("#resumenLista", root).textContent = cacheLista.length ? `${cacheLista.length} comprobante${cacheLista.length > 1 ? "s" : ""} · ${soles(m.ventas)} en ventas` : "";
    $("#lista", root).innerHTML = l.length ? l.map(filaHTML).join("")
      : `<p class="vacio">${cacheLista.length ? "Ningún comprobante coincide con la búsqueda." : "No hay comprobantes en este mes."}</p>`;
  };
  const cargar = async () => {
    $("#lista", root).innerHTML = `<p class="cargando">Cargando…</p>`;
    const r = await llamarTienda("listarComprobantes", { mes });
    cacheLista = r.comprobantes;
    pintarLista();
  };
  root.innerHTML = `<div class="pag-cab"><div><h1>Mis comprobantes</h1><p class="sub" id="resumenLista"></p></div>
    <div class="filtros"><input type="month" id="mes" value="${mes}" aria-label="Mes"><button id="csv" class="sec" type="button"><svg class="ico" viewBox="0 0 24 24"><path d="M12 4v11m-5-5 5 5 5-5M5 20h14"/></svg>Descargar Excel</button></div></div>
    <div class="herramientas"><label class="buscar"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input id="buscar" type="search" placeholder="Buscar por número, cliente o documento" autocomplete="off"></label>
      <div class="chips" role="group" aria-label="Tipo">${[["todos", "Todos"], ["boleta", "Boletas"], ["factura", "Facturas"], ["nota", "Notas"]].map(([k, n]) => `<button type="button" data-f="${k}" class="${k === "todos" ? "on" : ""}">${n}</button>`).join("")}</div></div>
    <div class="tabla"><div class="cab-tabla"><span>Comprobante</span><span>Cliente</span><span>Estado</span><span>Total</span></div><div class="lista" id="lista"></div></div>`;
  $("#buscar", root).oninput = (e) => { texto = e.target.value; pintarLista(); };
  root.querySelectorAll("[data-f]").forEach((b) => (b.onclick = () => {
    filtro = b.dataset.f; root.querySelectorAll("[data-f]").forEach((x) => x.classList.toggle("on", x === b)); pintarLista();
  }));
  $("#mes", root).onchange = (e) => { mes = e.target.value || mesHoy(); sessionStorage.setItem("fac_mes", mes); cargar().catch((x) => toast(mensajeError(x), true)); };
  $("#csv", root).onclick = (ev) => {
    if (!cacheLista.length) return toast("No hay nada que descargar", true);
    conCarga(ev.currentTarget, "Preparando Excel…", async () => {
    const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const filas = [["Fecha", "Tipo", "Número", "Doc. cliente", "Cliente", "Moneda", "Total", "Estado"].map(q).join(",")];
    for (const c of cacheLista) filas.push([String(c.fecha_emision).slice(0, 10), c.tipo, c.numero, c.cliente?.num_doc || "", c.cliente?.razon_social || "Cliente varios", c.moneda, Number(c.total).toFixed(2), estadoVisual(c)[0]].map(q).join(","));
    descargarBlob(new Blob(["\ufeff" + filas.join("\r\n")], { type: "text/csv;charset=utf-8" }), `comprobantes_${mes}.csv`);
    }, "Descargado");
  };
  await cargar();
}

/* ───────── DETALLE ───────── */
export async function detalle(root, id) {
  if (!state.tiendaId) return sinTienda(root);
  const c = await llamarTienda("consultarComprobante", { id: Number(id) });
  const [t, cls] = estadoVisual(c);
  const esNota = ["07", "08"].includes(c.tipo_doc);
  root.innerHTML = `<a href="#/comprobantes" class="volver"><svg class="ico" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>Mis comprobantes</a>
    <div class="card"><div class="det-cab"><div><h1>${esc(c.numero)}</h1><p class="sub">${esc(c.tipo)} · ${esc(String(c.fecha_emision).slice(0, 10))}</p></div>
    <span class="pill ${cls}">${t}</span></div>
    <table class="t"><tr><td>Cliente</td><td>${esc(c.cliente?.razon_social || "Cliente varios")}</td></tr>
      <tr><td>Documento</td><td>${esc(c.cliente?.num_doc || "—")}</td></tr><tr><td>Total</td><td><b>${money(c.total, c.moneda)}</b></td></tr>
      ${c.referencia ? `<tr><td>Modifica a</td><td>${esc(c.referencia.numero)}</td></tr>` : ""}
      ${c.sunat_message ? `<tr><td>SUNAT</td><td>${esc(c.sunat_message)}</td></tr>` : ""}</table>
    <div class="acciones"><button id="dPdf" type="button"><svg class="ico" viewBox="0 0 24 24"><path d="M14 3H6v18h12V7z"/><path d="M14 3v4h4"/></svg>Ver PDF</button><button id="dXml" class="sec" type="button">XML</button>${String(c.numero || "").startsWith("B") ? "" : `<button id="dCdr" class="sec" type="button">CDR</button>`}</div>
    ${String(c.numero || "").startsWith("B") ? `<p class="hint">Las boletas no tienen CDR propio: SUNAT las acepta dentro del resumen diario.</p>` : ""}
    ${c.baja_status !== "anulado" && c.status !== "rechazado" ? `<div class="sep"></div><div class="acciones">${!esNota ? `<button id="dNota" class="sec" type="button">Nota de crédito</button>` : ""}<button id="dAnular" class="bad" type="button">Anular</button></div>` : ""}</div>`;
  $("#dPdf", root).onclick = () => verPdf(c);
  const bajar = (a) => (ev) => conCarga(ev.currentTarget, "Descargando…", async () => { const r = await llamarTienda("archivoComprobante", { id: c.id, archivo: a }); descargarBlob(b64Blob(r.base64, "application/octet-stream"), `${c.numero}.${a === "cdr" ? "zip" : "xml"}`); }, "Descargado").catch((e) => toast(mensajeError(e), true));
  $("#dXml", root).onclick = bajar("xml"); if ($("#dCdr", root)) $("#dCdr", root).onclick = bajar("cdr");
  const pedir = (titulo, cuerpo, ok) => {
    const m = document.createElement("div"); m.className = "modal";
    m.innerHTML = `<div><h2>${titulo}</h2>${cuerpo}<div class="acciones"><button class="sec" data-n type="button">Cancelar</button><button data-ok type="button">Confirmar</button></div></div>`;
    document.body.appendChild(m);
    m.querySelector("[data-n]").onclick = () => m.remove();
    m.querySelector("[data-ok]").onclick = async (ev) => { ev.target.disabled = true; try { await ok(m); m.remove(); } catch (e) { toast(mensajeError(e), true); ev.target.disabled = false; } };
  };
  $("#dAnular", root)?.addEventListener("click", () => pedir("Anular comprobante", `<p class="sub">Solo se puede anular si fue emitido hace poco. Esta acción informa a SUNAT.</p><label class="f">Motivo</label><input id="mMotivo" placeholder="Ej: error en el precio">`, async (m) => {
    const motivo = $("#mMotivo", m).value.trim(); if (motivo.length < 3) throw new Error("Escribe el motivo.");
    await llamarTienda("anularComprobante", { id: c.id, motivo }); toast("Anulación enviada"); detalle(root, id);
  }));
  $("#dNota", root)?.addEventListener("click", () => pedir("Nota de crédito", `<label class="f">Motivo</label><select id="mCod"><option value="01">Anulación de la operación</option><option value="02">Error en el RUC</option><option value="06">Devolución total</option></select><p class="hint">Se copia el comprobante completo.</p>`, async (m) => {
    const n = await llamarTienda("emitirNota", { tipo_doc: "07", comprobante_id: c.id, motivo_codigo: $("#mCod", m).value, idempotency_key: crypto.randomUUID() });
    toast("Nota " + n.numero + " emitida"); location.hash = "#/comprobante/" + n.id;
  }));
}

/* ───────── DISEÑO ───────── */
const FUENTES = { courier: "Courier Prime", sora: "Sora", robotomono: "Roboto Mono", dmsans: "DM Sans" };
export async function diseno(root) {
  if (!state.tiendaId) return sinTienda(root);
  const k = "fac_diseno_" + state.tiendaId;
  const ejemplo = state.demo ? (await import("./demo.js")).DEMO_DISENO : {}; // en el demo ya viene con datos de ejemplo
  const cfg = Object.assign({ nombre: "", lema: "", telefono: "", direccion: "", correo: "", web: "", redes: "", pie: "¡GRACIAS POR SU PREFERENCIA!", fuente: "courier", color: "#7C3AED", forma: "circulo", logo: "", qr: true }, ejemplo, JSON.parse(localStorage.getItem(k) || "{}"));
  let e = state.estado; if (!e) { try { e = await cargarEstado(); } catch {} }
  if (!cfg.nombre && e?.razon_social) cfg.nombre = e.razon_social;
  root.innerHTML = `<div><h1>Diseño del comprobante</h1><p class="sub" style="margin-top:4px">Así verán tus clientes la boleta o factura.</p></div><div class="card" id="prevCard"></div>
  <div class="card"><div class="row"><div><label class="f">Nombre</label><input data-k="nombre"></div><div><label class="f">Eslogan</label><input data-k="lema"></div></div>
    <div class="row"><div><label class="f">Teléfono</label><input data-k="telefono" inputmode="tel"></div><div><label class="f">Correo</label><input data-k="correo" type="email"></div></div>
    <label class="f">Dirección</label><input data-k="direccion"><label class="f">Web</label><input data-k="web">
    <label class="f">Redes (una por línea)</label><textarea data-k="redes" rows="2"></textarea>
    <label class="f">Pie de página</label><textarea data-k="pie" rows="2"></textarea>
    <div class="row"><div><label class="f">Fuente</label><select data-k="fuente">${Object.entries(FUENTES).map(([v, n]) => `<option value="${v}">${n}</option>`).join("")}</select></div>
    <div><label class="f">Color</label><input data-k="color" type="color"></div></div>
    <div class="row"><div><label class="f">Logo</label><select data-k="forma"><option value="circulo">Circular</option><option value="cuadrado">Cuadrado</option></select></div>
    <div><label class="f">Subir logo</label><input id="logoFile" type="file" accept="image/*"></div></div>
    <label class="f"><input type="checkbox" data-k="qr"> Mostrar código QR</label>
    <label class="f">Formato por defecto al ver PDF</label><select id="fmt"><option value="ticket">Ticket</option><option value="a4">A4</option></select>
    <div class="acciones"><button id="guardar" type="button">Guardar diseño</button></div>
    <p class="hint">El diseño se aplica a las boletas y facturas nuevas. Guardarlo requiere facturación activa.</p></div>`;
  const prev = () => {
    const f = FUENTES[cfg.fuente] || "sans-serif", r = cfg.forma === "circulo" ? "50%" : "8px";
    $("#prevCard", root).innerHTML = `<div class="prev ticket" style="font-family:'${f}',monospace"><div class="lg" style="border-radius:${r};${cfg.logo ? `background-image:url(${cfg.logo});color:transparent` : ""}">logo</div>
      <div class="nm" style="color:${esc(cfg.color)}">${esc(cfg.nombre) || "Tu negocio"}</div><div>${esc(cfg.lema)}</div><div>${esc(cfg.direccion)}</div><div>${esc(cfg.telefono)}${cfg.telefono && cfg.correo ? " · " : ""}${esc(cfg.correo)}</div>${cfg.web ? `<div>${esc(cfg.web)}</div>` : ""}<hr>
      <div><b>BOLETA ELECTRÓNICA</b><br>BA01-00000001</div><hr><div style="display:flex;justify-content:space-between"><span>1 x Producto</span><span>S/ 10.00</span></div><hr>
      <div style="white-space:pre-line">${esc(cfg.pie)}</div>${cfg.redes ? `<div style="margin-top:6px;white-space:pre-line">${esc(cfg.redes)}</div>` : ""}${cfg.qr ? `<div style="margin-top:8px;font-size:30px">▦</div>` : ""}</div>`;
  };
  root.querySelectorAll("[data-k]").forEach((el) => {
    const key = el.dataset.k;
    if (el.type === "checkbox") el.checked = !!cfg[key]; else el.value = cfg[key] ?? "";
    el.oninput = el.onchange = () => { cfg[key] = el.type === "checkbox" ? el.checked : el.value; prev(); };
  });
  $("#fmt", root).value = localStorage.getItem("fac_formato") || "ticket";
  $("#fmt", root).onchange = (ev) => localStorage.setItem("fac_formato", ev.target.value);
  $("#logoFile", root).onchange = (ev) => {
    const file = ev.target.files[0]; if (!file) return;
    const img = new Image(), rd = new FileReader();
    rd.onload = () => { img.onload = () => {
      const s = 300, cv = document.createElement("canvas"); cv.width = cv.height = s;
      const g = cv.getContext("2d"), m = Math.min(img.width, img.height);
      g.drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, s, s);
      cfg.logo = cv.toDataURL("image/png"); prev();
    }; img.src = rd.result; };
    rd.readAsDataURL(file);
  };
  $("#guardar", root).onclick = (ev) => conCarga(ev.currentTarget, "Guardando…", async () => {
    try {
      localStorage.setItem(k, JSON.stringify(cfg));
      await llamarTienda("guardarDisenoFacturacion", { config: {
        negocio: { nombre: cfg.nombre, lema: cfg.lema, telefono: cfg.telefono, direccion: cfg.direccion, correo: cfg.correo, web: cfg.web, redes: cfg.redes, logo: cfg.logo },
        pie: cfg.pie, estilo: { fuente: cfg.fuente, color: cfg.color, forma: cfg.forma }, mostrar: { qr: cfg.qr } } });
      toast("Diseño guardado ✅");
    } catch (er) { toast(mensajeError(er), true); }
  });
  prev();
}
