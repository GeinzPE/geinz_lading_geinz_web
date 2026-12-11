import { $, esc, state, llamar, toast, mensajeError } from "./core.js";

const leerBase64 = (file) => new Promise((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(String(r.result).split(",")[1] || "");
  r.onerror = () => rej(new Error("No se pudo leer el archivo"));
  r.readAsDataURL(file);
});

export async function admin(root) {
  if (!state.esAdmin) { root.innerHTML = `<div class="aviso mal">Solo el administrador puede ver esta sección.</div>`; return; }
  const demoOn = state.demo;
  root.innerHTML = `<div><h1>Administración</h1><p class="sub" style="margin-top:4px">Negocios conectados a SUNAT y altas nuevas.</p></div>
  <section class="demo-card"><h2>${demoOn ? "Estás en modo demo" : "Modo demo para mostrar a clientes"}</h2>
    <ul><li>Emites boletas y facturas de mentira, al instante</li><li>Con catálogo de ejemplo, PDF y panel de ventas</li><li>No llega a SUNAT ni gasta tu plan</li></ul>
    <div class="acciones">${demoOn ? `<button id="aDemoSalir" class="sec" type="button">Salir del modo demo</button><button id="aDemoReset" class="sec" type="button">Reiniciar datos de ejemplo</button>`
      : `<button id="aDemo" type="button">Entrar al modo demo</button>`}</div></section>
  <div class="seg"><button id="aT" class="on" type="button">Tiendas</button><button id="aN" type="button">Alta de cliente</button></div><div id="aCont"></div>`;
  const pestana = (cual) => { $("#aT", root).classList.toggle("on", cual === "t"); $("#aN", root).classList.toggle("on", cual === "n"); (cual === "t" ? tiendas : alta)($("#aCont", root)); };
  $("#aT", root).onclick = () => pestana("t"); $("#aN", root).onclick = () => pestana("n");
  pestana("t");
  $("#aDemo", root)?.addEventListener("click", () => dispatchEvent(new CustomEvent("fac:demo", { detail: "entrar" })));
  $("#aDemoSalir", root)?.addEventListener("click", () => dispatchEvent(new CustomEvent("fac:demo", { detail: "salir" })));
  $("#aDemoReset", root)?.addEventListener("click", async () => { (await import("./demo.js")).reiniciarDemo(); state.estado = null; toast("Datos de ejemplo reiniciados ✅"); });
}

function mostrarEnlace(box, email, link) {
  box.classList.add("card");
  const msg = `Hola, ya está activo tu facturador. Entra aquí y elige tu contraseña: ${link}
Después entras siempre en https://geinztech.com/facturador con tu correo (${email}) o con Google.`;
  box.innerHTML = `<h2 style="margin-bottom:4px">Acceso para ${esc(email)}</h2><p class="hint">Mándaselo por WhatsApp. El dueño elige su propia contraseña con este enlace (es de un solo uso).</p>
    <textarea readonly rows="4" style="margin-top:8px">${esc(msg)}</textarea>
    <div class="acciones"><button class="sec" type="button" data-cp><svg class="ico" viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg>Copiar mensaje</button> <a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(msg)}"><svg class="ico" viewBox="0 0 24 24"><path d="M20 11.5a8.5 8.5 0 0 1-12.6 7.4L3 20l1.2-4.2A8.5 8.5 0 1 1 20 11.5z"/></svg>Enviar por WhatsApp</a></div>`;
  box.querySelector("[data-cp]").onclick = async () => { try { await navigator.clipboard.writeText(msg); toast("Copiado ✅"); } catch { box.querySelector("textarea").select(); } };
}

async function tiendas(c) {
  if (state.demo) { c.innerHTML = `<p class="vacio" style="margin-top:12px">En el modo demo no se muestran los negocios reales. Sal del demo para administrarlos.</p>`; return; }
  c.innerHTML = `<p class="cargando">Cargando…</p>`;
  const r = await llamar("listarTiendasFacturacion");
  const hoy = Date.now();
  c.innerHTML = r.tiendas.length ? `<div class="lista" style="margin-top:12px">` + r.tiendas.map((t) => {
    const dias = t.cert_vence ? Math.round((new Date(t.cert_vence) - hoy) / 864e5) : null;
    const cls = dias === null ? "gris" : dias < 15 ? "bad" : dias < 60 ? "warn" : "ok";
    return `<div class="card tienda"><b>${esc(t.razon_social || t.tiendaId)}</b><p class="hint">${esc(t.tiendaId)} · RUC ${esc(t.ruc || "—")} · ${esc(t.ambiente || "")}</p>
      <p class="meta">Este mes <b>${t.uso.usados}/${t.uso.limite}</b> · Certificado <span class="pill ${cls}">${dias === null ? "sin dato" : dias < 0 ? "VENCIDO" : "vence en " + dias + " d"}</span></p>
      <div class="row" style="margin-top:14px"><select aria-label="Estado" data-id="${esc(t.tiendaId)}" data-w="estado">${["activa", "en_proceso", "bloqueado"].map((e) => `<option ${t.estado === e ? "selected" : ""}>${e}</option>`).join("")}</select>
      <select aria-label="Plan" data-id="${esc(t.tiendaId)}" data-w="plan">${Object.entries(r.planes).map(([k, p]) => `<option value="${k}" ${t.plan === k ? "selected" : ""}>${p.nombre} · S/${p.precio}</option>`).join("")}</select></div>
      <div class="acciones"><button class="sec" type="button" data-usar="${esc(t.tiendaId)}"><svg class="ico" viewBox="0 0 24 24"><path d="M5 12.5l4 4 10-10"/></svg>Usar para emitir</button> <button class="sec" type="button" data-enlace="${esc(t.tiendaId)}"><svg class="ico" viewBox="0 0 24 24"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>Enlace de acceso</button></div></div>`;
  }).join("") + `</div>` : `<p class="vacio" style="margin-top:12px">Aún no hay tiendas.</p>`;
  c.querySelectorAll("button[data-enlace]").forEach((b) => (b.onclick = async () => {
    try {
      b.disabled = true;
      const r = await llamar("enlaceAccesoFacturacion", { tiendaId: b.dataset.enlace });
      const card = b.closest(".card");
      let box = card.querySelector(".enlace-box");
      if (!box) { box = document.createElement("div"); box.className = "enlace-box"; box.style.marginTop = "10px"; card.append(box); }
      mostrarEnlace(box, r.email, r.link);
    } catch (e) { toast(mensajeError(e), true); }
    b.disabled = false;
  }));
  c.querySelectorAll("button[data-usar]").forEach((b) => (b.onclick = async () => {
    try {
      b.disabled = true;
      await llamar("unirmeTiendaFacturacion", { tiendaId: b.dataset.usar });
      const t = await llamar("misTiendasFacturacion");
      state.tiendas = t.tiendas; state.tiendaId = b.dataset.usar; state.estado = null; localStorage.setItem("fac_tienda", state.tiendaId);
      const sel = $("#selTienda");
      if (sel) { sel.innerHTML = t.tiendas.map((x) => `<option value="${esc(x.tiendaId)}">${esc(x.razon_social || x.tiendaId)}</option>`).join(""); sel.value = state.tiendaId; sel.hidden = false; }
      toast("Listo ✅ Ya puedes emitir desde ese negocio");
    } catch (e) { toast(mensajeError(e), true); }
    b.disabled = false;
  }));
  c.querySelectorAll("select[data-w]").forEach((s) => (s.onchange = async () => {
    try {
      if (s.dataset.w === "estado") await llamar("cambiarEstadoFacturacion", { tiendaId: s.dataset.id, estado: s.value });
      else await llamar("cambiarPlanFacturacion", { tiendaId: s.dataset.id, plan: s.value });
      toast("Guardado ✅");
    } catch (e) { toast(mensajeError(e), true); }
  }));
}

function alta(c) {
  if (state.demo) { c.innerHTML = `<p class="vacio" style="margin-top:12px">Sal del modo demo para dar de alta un negocio real.</p>`; return; }
  const campo = (id, et, extra = "") => `<div><label class="f">${et}</label><input id="${id}" ${extra}></div>`;
  c.innerHTML = `<div class="card" style="margin-top:12px"><h2><span class="paso">1</span>Negocio y dueño</h2>
    <div class="row">${campo("tiendaId", "Código del negocio", 'placeholder="ej: bodega-lopez"')}${campo("emailDueno", "Correo del dueño", 'type="email"')}</div>
    <label class="hint" style="display:flex;gap:12px;align-items:center;margin-top:14px;font-size:13.5px;color:var(--tx2);cursor:pointer"><input id="crearUsuario" type="checkbox" checked style="width:auto"> Crear la cuenta del dueño si no existe (le das un enlace para que elija su contraseña)</label>
    <p class="hint">El dueño debe tener cuenta (que entre una vez con ese correo).</p></div>
  <div class="card" style="margin-top:12px"><h2><span class="paso">2</span>Empresa (como en SUNAT)</h2>
    <div class="row">${campo("ruc", "RUC", 'inputmode="numeric" maxlength="11"')}${campo("razon_social", "Razón social")}</div>
    ${campo("nombre_comercial", "Nombre comercial (opcional)")}${campo("direccion", "Dirección fiscal")}
    <div class="row3">${campo("ubigeo", "Ubigeo", 'inputmode="numeric" maxlength="6"')}${campo("departamento", "Departamento")}${campo("provincia", "Provincia")}</div>${campo("distrito", "Distrito")}</div>
  <div class="card" style="margin-top:12px"><h2><span class="paso">3</span>Certificado y usuario SOL secundario</h2>
    <label class="f">Certificado (.pfx / .p12)</label><input id="pfx" type="file" accept=".pfx,.p12">
    <label class="f">Clave del certificado</label><input id="certPass" type="password" autocomplete="new-password">
    <div class="acciones"><button id="valCert" class="sec" type="button"><svg class="ico" viewBox="0 0 24 24"><path d="M5 12.5l4 4 10-10"/></svg>Validar certificado</button></div><div id="valMsg" class="hint"></div>
    <div class="row">${campo("sol_user", "Usuario SOL secundario", 'autocomplete="off"')}${campo("sol_pass", "Clave de ese usuario (máx. 12)", 'type="password" maxlength="12" autocomplete="new-password"')}</div>
    <label class="f">Ambiente</label><select id="environment"><option value="beta">Beta (pruebas)</option><option value="produccion">Producción</option></select>
    <p class="hint">Nunca uses la Clave SOL principal del cliente. Los secretos viajan una vez al servicio, que los cifra; no se guardan en Firestore.</p></div>
  <div class="card" style="margin-top:12px"><h2><span class="paso">4</span>Series y plan</h2>
    <div class="row3">${[["fac", "FA01", "Facturas"], ["bol", "BA01", "Boletas"], ["ncf", "FAC1", "N.crédito fact."], ["ndf", "FAD1", "N.débito fact."], ["ncb", "BAC1", "N.crédito bol."], ["ndb", "BAD1", "N.débito bol."]].map(([k, v, n]) => `<div><label class="f">${n}</label><input id="s_${k}" value="${v}" maxlength="4"></div>`).join("")}</div>
    <div class="row"><div><label class="f">Plan</label><select id="plan"><option value="basico">Básico S/30 · 100</option><option value="normal">Normal S/40 · 300</option><option value="plus">Plus S/60 · 1000</option></select></div>
    <div><label class="f">Estado final</label><select id="estado"><option value="activa">Activa</option><option value="en_proceso">En configuración</option></select></div></div>
    <div class="acciones"><button id="alta" type="button">Registrar y activar</button></div><div id="altaMsg" class="hint"></div></div>`;
  const validar = async (silencioso) => {
    const file = $("#pfx", c).files[0];
    if (!file) throw new Error("Elige el certificado .pfx.");
    if (!$("#certPass", c).value) throw new Error("Escribe la clave del certificado.");
    const r = await llamar("validarCertificadoFacturacion", { certificado_pfx_base64: await leerBase64(file), certificado_password: $("#certPass", c).value, ruc: $("#ruc", c).value.trim() });
    if (!r.ok) throw new Error(`El certificado está VENCIDO (${r.vence}).`);
    return r;
  };
  $("#valCert", c).onclick = async (ev) => {
    const btn = ev.target, m = $("#valMsg", c); btn.disabled = true; m.textContent = "Validando…";
    try {
      const r = await validar();
      const ruc = r.ruc_en_certificado === false ? " ⚠️ El RUC escrito no aparece en el certificado: revisa que sea el del negocio." : "";
      m.textContent = `✅ Clave correcta · titular: ${r.titular || "—"} · vence ${r.vence}.${ruc}`;
    } catch (e) { m.textContent = "❌ " + mensajeError(e); }
    btn.disabled = false;
  };
  $("#alta", c).onclick = async (ev) => {
    const v = (id) => $("#" + id, c).value.trim(), btn = ev.target;
    try {
      const file = $("#pfx", c).files[0];
      if (!file) throw new Error("Elige el certificado .pfx.");
      if (!v("tiendaId") || !v("emailDueno")) throw new Error("Falta el código del negocio o el correo del dueño.");
      if ($("#sol_pass", c).value.length > 12) throw new Error("La clave SOL secundaria tiene máx. 12 caracteres.");
      btn.disabled = true; $("#altaMsg", c).textContent = "Validando el certificado…";
      await validar();
      $("#altaMsg", c).textContent = "Registrando en el servicio de facturación…";
      const r = await llamar("activarFacturacion", {
        tiendaId: v("tiendaId"), emailDueno: v("emailDueno"), crearUsuario: $("#crearUsuario", c).checked, estado: v("estado"), plan: v("plan"),
        series: Object.fromEntries(["fac", "bol", "ncf", "ndf", "ncb", "ndb"].map((k) => [k, v("s_" + k)])),
        datos: { ruc: v("ruc"), razon_social: v("razon_social"), nombre_comercial: v("nombre_comercial"), direccion: v("direccion"), ubigeo: v("ubigeo"),
          departamento: v("departamento"), provincia: v("provincia"), distrito: v("distrito"), sol_user: v("sol_user"), sol_pass: $("#sol_pass", c).value,
          environment: v("environment"), certificado_pfx_base64: await leerBase64(file), certificado_password: $("#certPass", c).value },
      });
      $("#altaMsg", c).textContent = `✅ Listo · ${r.estado} · ${r.ambiente} · certificado vence ${String(r.cert_vence).slice(0, 10)}${r.usuarioNuevo ? " · cuenta creada" : ""}`;
      if (r.linkAcceso) {
        let box = $("#enlaceBox", c);
        if (!box) { box = document.createElement("div"); box.id = "enlaceBox"; $("#altaMsg", c).after(box); }
        mostrarEnlace(box, v("emailDueno"), r.linkAcceso);
      } else $("#altaMsg", c).textContent += " · (no se pudo generar el enlace: usa «Enlace de acceso» en Tiendas)";
      ["sol_pass", "certPass", "pfx"].forEach((id) => ($("#" + id, c).value = ""));
      // Actualiza los negocios de la pantalla para no tener que recargar
      try {
        const t = await llamar("misTiendasFacturacion");
        state.tiendas = t.tiendas;
        if (!state.tiendaId && t.tiendas[0]) { state.tiendaId = t.tiendas[0].tiendaId; localStorage.setItem("fac_tienda", state.tiendaId); }
        const sel = $("#selTienda");
        if (sel) { sel.innerHTML = t.tiendas.map((x) => `<option value="${esc(x.tiendaId)}">${esc(x.razon_social || x.tiendaId)}</option>`).join(""); sel.value = state.tiendaId; sel.hidden = t.tiendas.length < 1; }
      } catch {}
    } catch (e) { $("#altaMsg", c).textContent = "❌ " + mensajeError(e); }
    btn.disabled = false;
  };
}
