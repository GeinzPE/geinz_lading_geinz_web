import { $, esc, state, llamar, toast, mensajeError } from "./core.js";

const leerBase64 = (file) => new Promise((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(String(r.result).split(",")[1] || "");
  r.onerror = () => rej(new Error("No se pudo leer el archivo"));
  r.readAsDataURL(file);
});

export async function admin(root) {
  if (!state.esAdmin) { root.innerHTML = `<div class="aviso mal">Solo el administrador puede ver esta sección.</div>`; return; }
  root.innerHTML = `<h1>Administración</h1><div class="seg"><button id="aT" class="on" type="button">Tiendas</button><button id="aN" type="button">Alta de cliente</button></div><div id="aCont"></div>`;
  const pestana = (cual) => { $("#aT", root).classList.toggle("on", cual === "t"); $("#aN", root).classList.toggle("on", cual === "n"); (cual === "t" ? tiendas : alta)($("#aCont", root)); };
  $("#aT", root).onclick = () => pestana("t"); $("#aN", root).onclick = () => pestana("n");
  pestana("t");
}

async function tiendas(c) {
  c.innerHTML = `<p class="cargando">Cargando…</p>`;
  const r = await llamar("listarTiendasFacturacion");
  const hoy = Date.now();
  c.innerHTML = r.tiendas.length ? `<div class="lista" style="margin-top:12px">` + r.tiendas.map((t) => {
    const dias = t.cert_vence ? Math.round((new Date(t.cert_vence) - hoy) / 864e5) : null;
    const cls = dias === null ? "gris" : dias < 15 ? "bad" : dias < 60 ? "warn" : "ok";
    return `<div class="card"><b>${esc(t.razon_social || t.tiendaId)}</b><p class="hint">${esc(t.tiendaId)} · RUC ${esc(t.ruc || "—")} · ${esc(t.ambiente || "")}</p>
      <p style="margin-top:8px">Mes: <b>${t.uso.usados}/${t.uso.limite}</b> · certificado <span class="pill ${cls}">${dias === null ? "sin dato" : dias < 0 ? "VENCIDO" : "vence en " + dias + " d"}</span></p>
      <div class="row" style="margin-top:10px"><select data-id="${esc(t.tiendaId)}" data-w="estado">${["activa", "en_proceso", "bloqueado"].map((e) => `<option ${t.estado === e ? "selected" : ""}>${e}</option>`).join("")}</select>
      <select data-id="${esc(t.tiendaId)}" data-w="plan">${Object.entries(r.planes).map(([k, p]) => `<option value="${k}" ${t.plan === k ? "selected" : ""}>${p.nombre} · S/${p.precio}</option>`).join("")}</select></div>
      <div class="acciones"><button class="sec" type="button" data-usar="${esc(t.tiendaId)}">Usar este negocio para emitir</button></div></div>`;
  }).join("") + `</div>` : `<p class="cargando">Aún no hay tiendas.</p>`;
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
  const campo = (id, et, extra = "") => `<div><label class="f">${et}</label><input id="${id}" ${extra}></div>`;
  c.innerHTML = `<div class="card" style="margin-top:12px"><h2>1 · Negocio y dueño</h2>
    <div class="row">${campo("tiendaId", "Código del negocio", 'placeholder="ej: bodega-lopez"')}${campo("emailDueno", "Correo del dueño", 'type="email"')}</div>
    <p class="hint">El dueño debe tener cuenta (que entre una vez con ese correo).</p></div>
  <div class="card"><h2>2 · Empresa (como en SUNAT)</h2>
    <div class="row">${campo("ruc", "RUC", 'inputmode="numeric" maxlength="11"')}${campo("razon_social", "Razón social")}</div>
    ${campo("nombre_comercial", "Nombre comercial (opcional)")}${campo("direccion", "Dirección fiscal")}
    <div class="row3">${campo("ubigeo", "Ubigeo", 'inputmode="numeric" maxlength="6"')}${campo("departamento", "Departamento")}${campo("provincia", "Provincia")}</div>${campo("distrito", "Distrito")}</div>
  <div class="card"><h2>3 · Certificado y usuario SOL secundario</h2>
    <label class="f">Certificado (.pfx / .p12)</label><input id="pfx" type="file" accept=".pfx,.p12">
    <label class="f">Clave del certificado</label><input id="certPass" type="password" autocomplete="new-password">
    <div class="acciones"><button id="valCert" class="sec" type="button">Validar certificado</button></div><div id="valMsg" class="hint"></div>
    <div class="row">${campo("sol_user", "Usuario SOL secundario", 'autocomplete="off"')}${campo("sol_pass", "Clave de ese usuario (máx. 12)", 'type="password" maxlength="12" autocomplete="new-password"')}</div>
    <label class="f">Ambiente</label><select id="environment"><option value="beta">Beta (pruebas)</option><option value="produccion">Producción</option></select>
    <p class="hint">Nunca uses la Clave SOL principal del cliente. Los secretos viajan una vez al servicio, que los cifra; no se guardan en Firestore.</p></div>
  <div class="card"><h2>4 · Series y plan</h2>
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
        tiendaId: v("tiendaId"), emailDueno: v("emailDueno"), estado: v("estado"), plan: v("plan"),
        series: Object.fromEntries(["fac", "bol", "ncf", "ndf", "ncb", "ndb"].map((k) => [k, v("s_" + k)])),
        datos: { ruc: v("ruc"), razon_social: v("razon_social"), nombre_comercial: v("nombre_comercial"), direccion: v("direccion"), ubigeo: v("ubigeo"),
          departamento: v("departamento"), provincia: v("provincia"), distrito: v("distrito"), sol_user: v("sol_user"), sol_pass: $("#sol_pass", c).value,
          environment: v("environment"), certificado_pfx_base64: await leerBase64(file), certificado_password: $("#certPass", c).value },
      });
      $("#altaMsg", c).textContent = `✅ Listo · ${r.estado} · ${r.ambiente} · certificado vence ${String(r.cert_vence).slice(0, 10)}`;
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
