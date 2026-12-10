import { $, esc, money, state, llamarTienda, toast, mensajeError, verPdf, descargarBlob, b64Blob, estadoVisual, WHATSAPP_SOPORTE } from "./core.js";

const sinTienda = (root) => {
  root.innerHTML = `<div class="card"><h1>Sin negocio activado</h1><p class="sub" style="margin-top:8px">Tu cuenta aún no tiene un negocio con facturación. Escríbenos y lo activamos.</p>
    <div class="acciones"><a class="btn" target="_blank" href="https://wa.me/${WHATSAPP_SOPORTE}?text=${encodeURIComponent("Hola, quiero activar el GNZ Facturador")}">Hablar por WhatsApp</a></div></div>`;
};

const cargarEstado = async () => (state.estado = await llamarTienda("estadoFacturacion"));
const hoy = () => new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10);
const mesHoy = () => hoy().slice(0, 7);

/* ───────── INICIO ───────── */
export async function inicio(root) {
  if (!state.tiendaId) return sinTienda(root);
  const e = await cargarEstado();
  const etiqueta = { activa: ["Activa", "ok"], en_proceso: ["En configuración", "warn"], bloqueado: ["Bloqueada", "bad"] }[e.estado] || ["—", "gris"];
  let html = `<h1>${esc(e.razon_social || "Mi negocio")}</h1>
    <div class="card"><div style="display:flex;justify-content:space-between;align-items:center"><h2 style="margin:0">Facturación electrónica</h2><span class="pill ${etiqueta[1]}">${etiqueta[0]}</span></div>
    <p class="hint">${e.ruc ? "RUC " + esc(e.ruc) + " · " : ""}${e.ambiente === "beta" ? "Modo de pruebas (sin valor tributario)" : e.ambiente ? "Producción" : ""}</p></div>`;
  if (e.estado !== "activa") {
    html += `<div class="aviso">${e.estado === "en_proceso" ? "Estamos configurando tu facturación. Te avisamos apenas esté lista." : "Tu facturación no está activa."} Si necesitas ayuda, escríbenos.
      <div class="acciones"><a class="btn" target="_blank" href="https://wa.me/${WHATSAPP_SOPORTE}?text=${encodeURIComponent("Hola, consulto por mi facturación (" + state.tiendaId + ")")}">Contactar por WhatsApp</a></div></div>`;
  } else {
    const u = e.uso, pct = Math.min(100, Math.round((u.usados / u.limite) * 100));
    const planes = Object.values(e.planes || {});
    html += `<div class="card"><h2>Comprobantes de este mes</h2><div class="num">${u.usados} <span style="font-size:16px;color:var(--tx3)">/ ${u.limite}</span></div>
      <div class="barra ${u.sobre_limite ? "sobre" : u.cerca_limite ? "alta" : ""}"><i style="width:${pct}%"></i></div>
      <p class="hint">Plan ${esc(e.planes?.[u.plan]?.nombre || u.plan)}. Cuenta boletas, facturas y notas.</p></div>`;
    if (u.cerca_limite) html += `<div class="aviso">${u.sobre_limite ? "Pasaste el límite de tu plan este mes. Puedes seguir emitiendo," : "Estás cerca del límite de tu plan."} pero conviene subir de plan:
      ${planes.map((p) => `${esc(p.nombre)} S/ ${p.precio} (${p.limite})`).join(" · ")}.
      <div class="acciones"><a class="btn" target="_blank" href="https://wa.me/${WHATSAPP_SOPORTE}?text=${encodeURIComponent("Hola, quiero subir mi plan del Facturador (" + state.tiendaId + ")")}">Subir de plan</a></div></div>`;
    html += `<div class="acciones"><a class="btn" href="#/emitir">🧾 Emitir comprobante</a><a class="btn sec" href="#/comprobantes">📚 Mis comprobantes</a></div>`;
  }
  root.innerHTML = html;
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
    root.innerHTML = `<h1>Emitir comprobante</h1>
    <div class="card" style="padding:12px 14px;border-color:${prod ? "var(--ok)" : "var(--warn)"}"><div style="font-size:12px;color:var(--tx3)">Emitiendo como</div>
      <b>${esc(t.razon_social || state.tiendaId)}</b>${t.ruc ? ` · RUC ${esc(t.ruc)}` : ""}
      <div class="pill ${prod ? "ok" : "warn"}" style="display:inline-block;margin-left:6px">${prod ? "PRODUCCIÓN · comprobante real" : "BETA · de prueba"}</div></div>
    <div class="seg"><button data-t="03" class="${tipo === "03" ? "on" : ""}" type="button">Boleta</button><button data-t="01" class="${tipo === "01" ? "on" : ""}" type="button">Factura</button></div>
    <div class="card"><h2>Cliente</h2>
      ${tipo === "03" ? `<label class="f"><input type="checkbox" id="varios" checked> Cliente varios (sin datos, hasta S/ 700)</label>` : ""}
      <div id="datosCli" ${tipo === "03" ? "hidden" : ""}>
        <div class="row"><div><label class="f">Documento</label><select id="cTipo">${tipo === "01" ? `<option value="6">RUC</option>` : `<option value="1">DNI</option><option value="6">RUC</option><option value="4">Carné ext.</option><option value="7">Pasaporte</option>`}</select></div>
        <div><label class="f">Número</label><input id="cNum" inputmode="numeric"></div></div>
        <label class="f">Nombre o razón social</label><input id="cNom">
        ${tipo === "01" ? `<label class="f">Dirección</label><input id="cDir">` : ""}
      </div></div>
    <div class="card"><h2>Productos <span class="hint">(precio con IGV incluido)</span></h2><div id="items"></div>
      <div class="acciones"><button id="addItem" class="sec" type="button">+ Agregar producto</button></div>
      <div class="total"><span>Total</span><span id="tot">${money(total())}</span></div></div>
    <button id="btnEmitir" class="full" type="button">Emitir ${tipo === "01" ? "factura" : "boleta"}</button><div id="res"></div>`;
    root.querySelectorAll("[data-t]").forEach((b) => (b.onclick = () => { tipo = b.dataset.t; pintar(); }));
    const v = $("#varios", root);
    if (v) v.onchange = () => ($("#datosCli", root).hidden = v.checked);
    pintarItems();
    $("#addItem", root).onclick = () => { items.push({ descripcion: "", cantidad: 1, precio: "" }); pintarItems(); };
    $("#btnEmitir", root).onclick = enviar;
  };
  const pintarItems = () => {
    const c = $("#items", root);
    c.innerHTML = items.map((it, i) => `<div class="item"><input data-i="${i}" data-k="descripcion" placeholder="Descripción" value="${esc(it.descripcion)}">
      <input data-i="${i}" data-k="cantidad" type="number" inputmode="decimal" min="0" step="any" value="${esc(it.cantidad)}">
      <input data-i="${i}" data-k="precio" type="number" inputmode="decimal" min="0" step="any" placeholder="S/" value="${esc(it.precio)}">
      <button data-del="${i}" type="button">✕</button></div>`).join("");
    c.querySelectorAll("input").forEach((inp) => (inp.oninput = () => { items[inp.dataset.i][inp.dataset.k] = inp.value; $("#tot", root).textContent = money(total()); }));
    c.querySelectorAll("[data-del]").forEach((b) => (b.onclick = () => { if (items.length > 1) { items.splice(b.dataset.del, 1); pintarItems(); $("#tot", root).textContent = money(total()); } }));
  };
  const enviar = async () => {
    const btn = $("#btnEmitir", root), res = $("#res", root);
    try {
      const validos = items.filter((i) => i.descripcion.trim() && Number(i.cantidad) > 0 && Number(i.precio) > 0);
      if (!validos.length) throw new Error("Agrega al menos un producto con descripción, cantidad y precio.");
      const varios = $("#varios", root)?.checked;
      let cliente;
      if (!varios) {
        cliente = { tipo_doc: $("#cTipo", root).value, num_doc: $("#cNum", root).value.trim(), razon_social: $("#cNom", root).value.trim() };
        if (!cliente.num_doc || !cliente.razon_social) throw new Error("Completa el documento y el nombre del cliente.");
        if (tipo === "01") { if (cliente.num_doc.length !== 11) throw new Error("El RUC debe tener 11 dígitos."); cliente.direccion = $("#cDir", root).value.trim(); }
      } else if (total() > 700) throw new Error("Boleta sin datos solo hasta S/ 700. Pon el DNI del cliente.");
      btn.disabled = true; btn.textContent = "Emitiendo…";
      const datos = { tipo_doc: tipo, idempotency_key: clave, items: validos.map((i) => ({ descripcion: i.descripcion.trim(), cantidad: Number(i.cantidad), precio_unitario: Number(i.precio), unidad: "NIU" })) };
      if (cliente) datos.cliente = cliente;
      const comp = await llamarTienda("emitirComprobante", datos);
      state.estado = null; clave = crypto.randomUUID();
      const [txt, cls] = estadoVisual(comp);
      res.innerHTML = `<div class="card" style="margin-top:14px"><h2>✅ ${esc(comp.numero)} <span class="pill ${cls}">${txt}</span></h2><p class="sub">Total ${money(comp.total, comp.moneda)}${tipo === "03" ? ". Las boletas se informan a SUNAT en un resumen y pueden tardar unos minutos en figurar como aceptadas." : ""}</p>
        ${comp.uso?.sobre_limite ? `<div class="aviso" style="margin-top:10px">Pasaste el límite de tu plan este mes (${comp.uso.usados}/${comp.uso.limite}). Considera subir de plan.</div>` : ""}
        <div class="acciones"><button id="rPdf" type="button">Ver PDF / WhatsApp</button><a class="btn sec" href="#/comprobante/${comp.id}">Detalle</a><button id="rNuevo" class="sec" type="button">Otro comprobante</button></div></div>`;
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
  let mes = sessionStorage.getItem("fac_mes") || mesHoy();
  const cargar = async () => {
    $("#lista", root).innerHTML = `<p class="cargando">Cargando…</p>`;
    const r = await llamarTienda("listarComprobantes", { mes });
    cacheLista = r.comprobantes;
    $("#lista", root).innerHTML = cacheLista.length ? cacheLista.map((c) => {
      const [t, cls] = estadoVisual(c);
      return `<a class="fila" href="#/comprobante/${c.id}"><b>${esc(c.numero)}</b><span class="mt">${money(c.total, c.moneda)}</span>
        <small>${esc(String(c.fecha_emision).slice(0, 10))} · ${esc(c.cliente?.razon_social || "Cliente varios")}</small><span class="pill ${cls}" style="justify-self:end">${t}</span></a>`;
    }).join("") : `<p class="cargando">No hay comprobantes en este mes.</p>`;
  };
  root.innerHTML = `<h1>Mis comprobantes</h1><div class="row"><input type="month" id="mes" value="${mes}"><button id="csv" class="sec" type="button">Descargar Excel/CSV</button></div><div class="lista" id="lista"></div>`;
  $("#mes", root).onchange = (e) => { mes = e.target.value || mesHoy(); sessionStorage.setItem("fac_mes", mes); cargar().catch((x) => toast(mensajeError(x), true)); };
  $("#csv", root).onclick = () => {
    if (!cacheLista.length) return toast("No hay nada que descargar", true);
    const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const filas = [["Fecha", "Tipo", "Número", "Doc. cliente", "Cliente", "Moneda", "Total", "Estado"].map(q).join(",")];
    for (const c of cacheLista) filas.push([String(c.fecha_emision).slice(0, 10), c.tipo, c.numero, c.cliente?.num_doc || "", c.cliente?.razon_social || "Cliente varios", c.moneda, Number(c.total).toFixed(2), estadoVisual(c)[0]].map(q).join(","));
    descargarBlob(new Blob(["\ufeff" + filas.join("\r\n")], { type: "text/csv;charset=utf-8" }), `comprobantes_${mes}.csv`);
  };
  await cargar();
}

/* ───────── DETALLE ───────── */
export async function detalle(root, id) {
  if (!state.tiendaId) return sinTienda(root);
  const c = await llamarTienda("consultarComprobante", { id: Number(id) });
  const [t, cls] = estadoVisual(c);
  const esNota = ["07", "08"].includes(c.tipo_doc);
  root.innerHTML = `<a href="#/comprobantes" class="sub" style="text-decoration:none">← Volver</a>
    <div class="card"><h1>${esc(c.numero)}</h1><p class="sub">${esc(c.tipo)} · ${esc(String(c.fecha_emision).slice(0, 10))}</p>
    <p style="margin:10px 0"><span class="pill ${cls}">${t}</span></p>
    <table class="t"><tr><td>Cliente</td><td>${esc(c.cliente?.razon_social || "Cliente varios")}</td></tr>
      <tr><td>Documento</td><td>${esc(c.cliente?.num_doc || "—")}</td></tr><tr><td>Total</td><td><b>${money(c.total, c.moneda)}</b></td></tr>
      ${c.referencia ? `<tr><td>Modifica a</td><td>${esc(c.referencia.numero)}</td></tr>` : ""}
      ${c.sunat_message ? `<tr><td>SUNAT</td><td>${esc(c.sunat_message)}</td></tr>` : ""}</table>
    <div class="acciones"><button id="dPdf" type="button">Ver PDF</button><button id="dXml" class="sec" type="button">XML</button>${String(c.numero || "").startsWith("B") ? "" : `<button id="dCdr" class="sec" type="button">CDR</button>`}</div>
    ${String(c.numero || "").startsWith("B") ? `<p class="hint">Las boletas no tienen CDR propio: SUNAT las acepta dentro del resumen diario.</p>` : ""}
    ${c.baja_status !== "anulado" && c.status !== "rechazado" ? `<div class="acciones">${!esNota ? `<button id="dNota" class="sec" type="button">Nota de crédito</button>` : ""}<button id="dAnular" class="bad" type="button">Anular</button></div>` : ""}</div>`;
  $("#dPdf", root).onclick = () => verPdf(c);
  const bajar = (a) => async () => { try { const r = await llamarTienda("archivoComprobante", { id: c.id, archivo: a }); descargarBlob(b64Blob(r.base64, "application/octet-stream"), `${c.numero}.${a === "cdr" ? "zip" : "xml"}`); } catch (e) { toast(mensajeError(e), true); } };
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
  const cfg = Object.assign({ nombre: "", lema: "", telefono: "", direccion: "", correo: "", web: "", redes: "", pie: "¡GRACIAS POR SU PREFERENCIA!", fuente: "courier", color: "#7C3AED", forma: "circulo", logo: "", qr: true }, JSON.parse(localStorage.getItem(k) || "{}"));
  let e = state.estado; if (!e) { try { e = await cargarEstado(); } catch {} }
  if (!cfg.nombre && e?.razon_social) cfg.nombre = e.razon_social;
  root.innerHTML = `<h1>Diseño del comprobante</h1><div class="card" id="prevCard"></div>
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
      <div class="nm" style="color:${esc(cfg.color)}">${esc(cfg.nombre) || "Tu negocio"}</div><div>${esc(cfg.lema)}</div><div>${esc(cfg.direccion)} ${esc(cfg.telefono)}</div><hr>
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
  $("#guardar", root).onclick = async (ev) => {
    ev.target.disabled = true;
    try {
      localStorage.setItem(k, JSON.stringify(cfg));
      await llamarTienda("guardarDisenoFacturacion", { config: {
        negocio: { nombre: cfg.nombre, lema: cfg.lema, telefono: cfg.telefono, direccion: cfg.direccion, correo: cfg.correo, web: cfg.web, redes: cfg.redes, logo: cfg.logo },
        pie: cfg.pie, estilo: { fuente: cfg.fuente, color: cfg.color, forma: cfg.forma }, mostrar: { qr: cfg.qr } } });
      toast("Diseño guardado ✅");
    } catch (er) { toast(mensajeError(er), true); }
    ev.target.disabled = false;
  };
  prev();
}
