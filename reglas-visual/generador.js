// Datos del mapa + generador de firestore.rules. Lo usan index.html y las pruebas en node.
(function (root) {
  // ── Quién ──
  //  v = Cualquiera (sin sesión)   c = Con sesión (cuenta real)   d = Dueño (cuenta propietaria de la tienda)
  //  p = Cada usuario, solo lo suyo   "t:<permiso>" = trabajador cuyo ROL tiene ese permiso (los del panel Inicio)
  const OPS = [
    { id: "read", nombre: "Ver", sub: "leer y listar" },
    { id: "create", nombre: "Crear", sub: "agregar algo nuevo" },
    { id: "update", nombre: "Editar", sub: "cambiar algo que ya existe" },
    { id: "delete", nombre: "Borrar", sub: "eliminar" },
  ];

  // Permisos que se le dan a un rol en Inicio (js/dasboardjs/inicio.js: SECCIONES, PERMISOS_ESPECIALES, ACCESOS_ESPECIALES)
  const PERMISOS = [
    ["perfil", "Perfil", "pantalla"], ["comprobantes", "Comprobante", "pantalla"], ["trabajadores", "Mis trabajadores", "pantalla"], ["legal", "Legal", "pantalla"],
    ["pedidos", "Pedidos en vivo", "pantalla"], ["productos", "Productos", "pantalla"], ["historial", "Historial de ventas", "pantalla"],
    ["historialgasto", "Caja / gastos", "pantalla"], ["avisoinsumo", "Aviso de insumos", "pantalla"],
    ["usuarios", "Mis usuarios", "pantalla"], ["fidelizacion", "Cupones y puntos", "pantalla"], ["publicidad", "Publicidad / Ofertas", "pantalla"],
    ["mispublicaciones", "Reseñas", "pantalla"], ["qr", "Mi QR", "pantalla"], ["formularios", "Formularios", "pantalla"], ["recargas", "Recargas", "pantalla"],
    ["ventas_editar", "Editar sus ventas", "especial"], ["ventas_anular", "Anular sus ventas", "especial"], ["ventas_ver_todas", "Ver las ventas de todos", "especial"], ["ventas_dias_atras", "Ver ventas de días anteriores", "especial"],
    ["mozo", "Panel de mozos", "especial"], ["remitente_insumos", "Remitente de insumos", "especial"],
    ["produccion_ver", "Producción: solo lectura", "especial"], ["produccion_editar", "Producción: lectura y escritura", "especial"],
    ["produccion_editar_stock", "Producción: solo modificar stock", "especial"], ["produccion_editar_prod", "Producción: solo modificar producción", "especial"],
  ].map(([id, nombre, tipo]) => ({ id, nombre, tipo }));
  const PERM = Object.fromEntries(PERMISOS.map((p) => [p.id, p]));

  // ── Datos dentro de una tienda: Tiendas/peru/departamento/../distrito/../tiendas/{tid}/<nombre> ──
  // [id, nombre, permiso principal]
  const G_TIENDA = [
    ["Mi negocio", [
      ["__tienda", "Datos de la tienda (documento raíz)", "perfil"],
      ["roles", "Roles y contraseñas de trabajadores", "trabajadores"],
      ["mozos", "Mozos", "trabajadores"], ["trabajadores", "Trabajadores", "trabajadores"],
      ["remitentes_insumos", "Accesos: remitentes de insumos", "trabajadores"],
      ["produccion_lectores", "Accesos: producción (solo ver)", "trabajadores"],
      ["produccion_editores", "Accesos: producción (editar)", "trabajadores"],
      ["mozo_dispositivos", "Dispositivos de mozos", "trabajadores"],
      ["produccion_dispositivos", "Dispositivos de producción", "trabajadores"],
      ["config_qr", "Configuración del QR", "qr"], ["colores", "Colores", "qr"], ["config", "Configuración", "historial"],
    ]],
    ["Operación y ventas", [
      ["pedidos", "Pedidos", "pedidos"], ["pedidos_whatsapp", "Pedidos por WhatsApp", "pedidos"],
      ["mesas", "Mesas", "pedidos"], ["grupos_mesas", "Grupos de mesas", "pedidos"], ["llamados_mesa", "Llamados a mozo", "pedidos"],
      ["scan_sesiones", "Sesiones del escáner", "pedidos"], ["calles_delivery", "Calles de delivery", "pedidos"], ["zonas_calles", "Zonas de calles", "pedidos"],
      ["turnos", "Turnos", "historial"],
      ["productos", "Productos", "productos"], ["adicionales", "Adicionales", "productos"], ["carta", "Carta", "productos"],
      ["productos_perfil_carrito", "Productos del carrito", "productos"],
      ["insumos", "Insumos", "avisoinsumo"], ["gastos_insumos", "Gastos de insumos", "avisoinsumo"],
      ["caja", "Caja", "historialgasto"], ["historial_financiero", "Historial financiero", "historialgasto"],
    ]],
    ["Clientes y fidelización", [
      ["clientes", "Clientes", "usuarios"], ["registrados", "Registrados", "usuarios"], ["usuarios_registados", "Usuarios registrados", "usuarios"], ["registro", "Registro", "usuarios"],
      ["cupones", "Cupones", "fidelizacion"], ["canjes", "Canjes de puntos", "fidelizacion"], ["codigos", "Códigos", "fidelizacion"],
      ["descuentos", "Descuentos", "fidelizacion"], ["cumpleanos", "Cumpleaños", "fidelizacion"],
      ["promociones_geinz", "Promociones Geinz", "publicidad"], ["youtube_videos", "Videos de YouTube", "publicidad"],
      ["review", "Reseñas", "mispublicaciones"], ["review_pendientes", "Reseñas pendientes", "mispublicaciones"],
      ["formulario", "Formularios", "formularios"], ["campos", "Campos de formulario", "formularios"], ["opciones", "Opciones de formulario", "formularios"],
      ["respuestas", "Respuestas de formulario", "formularios"], ["captura_datos", "Captura de datos", "formularios"],
    ]],
  ];
  // ── Datos generales (fuera de las tiendas). tipo "uid": el id del documento es el uid del usuario ──
  const D = "Tiendas/{pais}/departamento/{dep}/provincia/{prov}/distrito/{dis}/";
  const G_GLOBAL = [
    ["Datos generales", [
      ["precios_planes_geinz", "Precios y planes", "col", "precios_planes_geinz"],
      ["precio_apartado", "Precio apartado", "col", "precio_apartado"],
      ["costos_geinz_saas", "Costos SaaS", "col", "costos_geinz_saas"],
      ["alias_tiendas", "Alias de tiendas (/perfil/xxx)", "col", "alias_tiendas"],
      ["alias_turismo", "Alias de turismo", "col", "alias_turismo"],
      ["dominio_web_tiendas", "Dominios propios", "col", "dominio_web_tiendas"],
      ["lugares", "Lugares", "col", "lugares"],
      ["Promociones", "Promociones (publicidad general)", "col", "Promociones"],
      ["insumos_enlaces", "Enlaces de insumos", "col", "insumos_enlaces"],
      ["Reclamaciones", "Libro de reclamaciones", "col", "Reclamaciones"],
      ["sesiones_panel", "Sesiones del panel", "uid", "sesiones_panel"],
      ["u_users", "Perfil de usuario", "uid", "Trabajadores_Usuarios_Drivers/users/users"],
      ["u_tokens", "Tokens de notificación", "uid", "Trabajadores_Usuarios_Drivers/users/tokens"],
      ["u_correos", "Correos de usuarios", "uid", "Trabajadores_Usuarios_Drivers/users/correos"],
      ["u_nombres", "Nombres de usuario", "col", "Trabajadores_Usuarios_Drivers/users/nombres_user"],
      ["categorias_tiendas", "Categorías de tiendas", "col", "Tiendas/categorias"],
    ]],
    ["Datos del distrito (hermanos de «tiendas»)", [
      ["tiendas_servicios_geinz_activos", "Servicios y plan activos de cada tienda", "col", D + "tiendas_servicios_geinz_activos"],
      ["promos_ofertas", "Ofertas y promos del distrito", "col", D + "promos_ofertas"],
      ["pagos_tiendas", "Pagos de tiendas", "col", D + "pagos_tiendas"],
      ["dnis", "Consultas de DNI", "col", D + "dnis"],
      ["lugares_turisticos", "Lugares turísticos", "col", D + "lugares_turisticos"],
      ["servicios_basicos", "Servicios básicos", "col", D + "servicios_basicos"],
      ["salud_seguridad", "Salud y seguridad", "col", D + "salud_seguridad"],
    ]],
  ];

  // ── Estructura del DASHBOARD: menú → pantalla (iframe) → datos que usa (deducido del código) ──
  const PANTALLAS = [
    { grupo: "Siempre disponible", items: [
      { id: "inicio", nombre: "Inicio y login de roles", archivo: "dasboard/inicio.html", perm: null,
        desc: "Portada, cambio de negocio y la pantalla donde cada trabajador entra con usuario y contraseña.",
        datos: ["roles", "sesiones_panel", "mozos", "remitentes_insumos", "produccion_lectores", "produccion_editores"] },
    ]},
    { grupo: "Mi negocio", items: [
      { id: "perfil", nombre: "Perfil", archivo: "dasboard/perfil.html", perm: "perfil", desc: "Datos y ajustes de tu negocio.", datos: ["__tienda", "lugares", "alias_tiendas"] },
      { id: "comprobantes", nombre: "Comprobante", archivo: "dasboard/boletas_factura.html", perm: "comprobantes", desc: "Boletas y facturas.", datos: ["__tienda", "pedidos"] },
      { id: "trabajadores", nombre: "Mis trabajadores", archivo: "dasboard/trabajadores.html", perm: "trabajadores", desc: "Crear roles y dar permisos.", datos: ["roles", "mozos", "trabajadores", "remitentes_insumos", "produccion_lectores", "produccion_editores"] },
      { id: "legal", nombre: "Legal", archivo: "dasboard/legal.html", perm: "legal", desc: "Términos, políticas y libro de reclamaciones.", datos: ["Reclamaciones", "__tienda"] },
    ]},
    { grupo: "Operación y ventas", items: [
      { id: "pedidos", nombre: "Pedidos en vivo", archivo: "dasboard/pedidos.html", perm: "pedidos", desc: "Pedidos, mesas, delivery y mozos en tiempo real.",
        datos: ["pedidos", "pedidos_whatsapp", "mesas", "grupos_mesas", "llamados_mesa", "scan_sesiones", "mozos", "trabajadores", "productos", "adicionales", "calles_delivery", "zonas_calles", "codigos"] },
      { id: "productos", nombre: "Productos", archivo: "dasboard/productos.html", perm: "productos", desc: "Tu carta: productos, stock, adicionales.", datos: ["productos", "adicionales", "productos_perfil_carrito", "carta", "insumos", "scan_sesiones", "codigos"] },
      { id: "historial", nombre: "Historial de ventas", archivo: "dasboard/historial_venta.html", perm: "historial", desc: "Ventas, reportes. Editar/anular ventas depende de permisos extra.", datos: ["pedidos", "pedidos_whatsapp", "caja", "turnos", "config", "gastos_insumos"] },
      { id: "historialgasto", nombre: "Caja / gastos", archivo: "dasboard/historial_gastos_tienda.html", perm: "historialgasto", desc: "Caja, gastos y cuadre.", datos: ["caja", "gastos_insumos", "historial_financiero"] },
      { id: "avisoinsumo", nombre: "Aviso de insumos", archivo: "dasboard/avisoinsumo.html", perm: "avisoinsumo", desc: "Alertas de insumos que faltan.", datos: ["insumos", "gastos_insumos", "insumos_enlaces"] },
    ]},
    { grupo: "Clientes y fidelización", items: [
      { id: "usuarios", nombre: "Mis usuarios", archivo: "dasboard/usuarios.html", perm: "usuarios", desc: "Tus clientes registrados.", datos: ["clientes", "registrados", "usuarios_registados", "registro"] },
      { id: "fidelizacion", nombre: "Cupones y puntos", archivo: "dasboard/fidelizacion.html", perm: "fidelizacion", desc: "Cupones, descuentos y puntos (incluye puntos por producto, que edita productos).", datos: ["cupones", "canjes", "descuentos", "codigos", "clientes", "cumpleanos", "productos"] },
      { id: "publicidad", nombre: "Publicidad / Ofertas", archivo: "dasboard/publicaicones.html", perm: "publicidad", desc: "Publicaciones y ofertas.", datos: ["promos_ofertas", "promociones_geinz", "Promociones", "youtube_videos"] },
      { id: "mispublicaciones", nombre: "Reseñas", archivo: "dasboard/resena.html", perm: "mispublicaciones", desc: "Reseñas de tus clientes.", datos: ["review", "review_pendientes", "captura_datos", "opciones"] },
      { id: "qr", nombre: "MI QR", archivo: "dasboard/miqr.html", perm: "qr", desc: "Tu QR, mesas y colores.", datos: ["config_qr", "colores", "mesas", "alias_tiendas"] },
      { id: "formularios", nombre: "Formularios", archivo: "dasboard/formulario.html", perm: "formularios", desc: "Formularios para tus clientes.", datos: ["formulario", "campos", "opciones", "respuestas", "captura_datos"] },
    ]},
    { grupo: "Sin botón en el menú", items: [
      { id: "recargas", nombre: "Recargas y planes", archivo: "dasboard/recargas.html", perm: "recargas", desc: "Pagos y créditos.", datos: ["pagos_tiendas", "precios_planes_geinz"] },
    ]},
    { grupo: "Paneles aparte (no son iframes del dashboard)", items: [
      { id: "p_mozo", nombre: "Panel de mozos", archivo: "mozo/mozo.html", perm: "mozo", desc: "Los mozos toman pedidos y atienden mesas. Entran con alias + usuario + contraseña de su rol.", datos: ["pedidos", "mesas", "grupos_mesas", "llamados_mesa", "productos", "mozos", "mozo_dispositivos", "roles", "alias_tiendas"] },
      { id: "p_prod", nombre: "Producción", archivo: "produccion/produccion.html", perm: "produccion_ver", desc: "Stock en vivo (solo ver o editar). Entran con alias + usuario + contraseña de su rol.", datos: ["productos", "produccion_dispositivos", "roles", "__tienda", "alias_tiendas"] },
      { id: "p_remit", nombre: "Remitente de insumos", archivo: "insumos.html", perm: "remitente_insumos", desc: "Quien avisa qué insumos faltan. Entra por el enlace del negocio con usuario + contraseña de su rol.", datos: ["insumos", "roles", "__tienda", "insumos_enlaces"] },
    ]},
  ];

  const TIENDA = {}, GLOBAL = {};
  G_TIENDA.forEach(([g, l]) => l.forEach(([id, nombre, perm]) => (TIENDA[id] = { id, nombre, perm, grupo: g })));
  G_GLOBAL.forEach(([g, l]) => l.forEach(([id, nombre, tipo, ruta]) => (GLOBAL[id] = { id, nombre, tipo, ruta, grupo: g })));

  // ── Propuesta segura inicial ──
  // En el texto, "t" = el permiso principal de ese dato. Después se suman los permisos de EXTRA.
  const A = (read, create, update, del) => ({ read, create, update, delete: del });
  const DEFAULT = {
    tienda: {
      __tienda: A("v", "d", "t,d", "d"),
      roles: A("d", "d", "d", "d"),
      mozos: A("t,d", "d", "d", "d"), trabajadores: A("t,d", "d", "d", "d"),
      remitentes_insumos: A("t,d", "d", "d", "d"), produccion_lectores: A("t,d", "d", "d", "d"), produccion_editores: A("t,d", "d", "d", "d"),
      mozo_dispositivos: A("t,d", "t,d", "t,d", "t,d"), produccion_dispositivos: A("t,d", "t,d", "t,d", "t,d"),
      config_qr: A("v", "d", "t,d", "d"), colores: A("v", "d", "t,d", "d"), config: A("v", "d", "t,d", "d"),
      pedidos: A("v", "v", "c,t,d", "d"), pedidos_whatsapp: A("t,d", "v", "t,d", "d"),
      mesas: A("v", "t,d", "c,t,d", "d"), grupos_mesas: A("v", "t,d", "c,t,d", "d"), llamados_mesa: A("t,d", "c,t,d", "c,t,d", "t,d"),
      scan_sesiones: A("t,d", "t,d", "t,d", "t,d"), calles_delivery: A("v", "t,d", "t,d", "d"), zonas_calles: A("v", "t,d", "t,d", "d"),
      turnos: A("t,d", "t,d", "t,d", "d"),
      productos: A("v", "t,d", "t,d", "t,d"), adicionales: A("v", "t,d", "t,d", "t,d"), carta: A("v", "t,d", "t,d", "t,d"), productos_perfil_carrito: A("v", "t,d", "t,d", "t,d"),
      insumos: A("t,d", "t,d", "t,d", "d"), gastos_insumos: A("t,d", "t,d", "t,d", "d"),
      caja: A("t,d", "t,d", "t,d", "d"), historial_financiero: A("t,d", "t,d", "t,d", "d"),
      clientes: A("c,t,d", "c,t,d", "c,t,d", "d"), registrados: A("c,t,d", "c,t,d", "c,t,d", "d"),
      usuarios_registados: A("c,t,d", "c,t,d", "c,t,d", "d"), registro: A("c,t,d", "c,t,d", "c,t,d", "d"),
      cupones: A("c,t,d", "t,d", "c,t,d", "t,d"), canjes: A("c,t,d", "c,t,d", "t,d", "d"), codigos: A("c,t,d", "t,d", "c,t,d", "t,d"),
      descuentos: A("c,t,d", "t,d", "t,d", "t,d"), cumpleanos: A("c,t,d", "c,t,d", "c,t,d", "d"),
      promociones_geinz: A("v", "t,d", "t,d", "t,d"), youtube_videos: A("v", "t,d", "t,d", "t,d"),
      review: A("v", "c", "t,d", "d"), review_pendientes: A("t,d", "c", "t,d", "t,d"),
      formulario: A("v", "t,d", "t,d", "t,d"), campos: A("v", "t,d", "t,d", "t,d"), opciones: A("v", "t,d", "t,d", "t,d"),
      respuestas: A("t,d", "v", "t,d", "d"), captura_datos: A("t,d", "v", "t,d", "d"),
    },
    resto_tienda: A("v", "v", "c,t,d", "t,d"),
    global: {
      precios_planes_geinz: A("v", "", "", ""), precio_apartado: A("v", "", "", ""), costos_geinz_saas: A("v", "", "", ""),
      alias_tiendas: A("v", "c", "c", "c"), alias_turismo: A("v", "c", "c", "c"), dominio_web_tiendas: A("v", "c", "c", "c"),
      lugares: A("v", "c", "c", "c"), Promociones: A("v", "c", "c", "c"), insumos_enlaces: A("v", "c", "c", "c"),
      Reclamaciones: A("c", "v", "", ""),
      sesiones_panel: A("p", "p", "p", "p"),
      categorias_tiendas: A("v", "", "", ""),
      tiendas_servicios_geinz_activos: A("v", "", "", ""), promos_ofertas: A("v", "c", "c", "c"), pagos_tiendas: A("c", "c", "", ""),
      dnis: A("c", "c", "c", ""), lugares_turisticos: A("v", "", "", ""), servicios_basicos: A("v", "", "", ""), salud_seguridad: A("v", "", "", ""),
      u_users: A("v", "p", "p", "p"), u_tokens: A("c", "p", "p", "p"), u_correos: A("v", "p", "p", "p"), u_nombres: A("v", "c", "", ""),
    },
    resto_global: A("v", "v", "c", "c"),
  };
  // Permisos EXTRA que la propia pantalla necesita sobre un dato que no es "suyo" (deducido del código)
  const EXTRA = {
    pedidos: { read: ["historial", "comprobantes", "mozo", "ventas_ver_todas"], create: ["mozo"], update: ["mozo", "ventas_editar", "ventas_anular", "historial"] },
    pedidos_whatsapp: { read: ["historial"], update: ["historial"] },
    productos: { create: ["produccion_editar"], update: ["fidelizacion", "produccion_editar", "produccion_editar_stock", "produccion_editar_prod"], delete: [] },
    mesas: { create: ["mozo", "qr"], update: ["mozo", "qr"] },
    grupos_mesas: { create: ["mozo"], update: ["mozo"] },
    llamados_mesa: { read: ["mozo"], create: ["mozo"], update: ["mozo"], delete: ["mozo"] },
    mozos: { read: ["mozo", "pedidos"] }, mozo_dispositivos: { read: ["mozo"], create: ["mozo"], update: ["mozo"], delete: ["mozo"] },
    produccion_dispositivos: { read: ["produccion_ver", "produccion_editar", "produccion_editar_stock", "produccion_editar_prod"], create: ["produccion_ver", "produccion_editar", "produccion_editar_stock", "produccion_editar_prod"], update: ["produccion_ver", "produccion_editar", "produccion_editar_stock", "produccion_editar_prod"], delete: ["produccion_ver", "produccion_editar", "produccion_editar_stock", "produccion_editar_prod"] },
    insumos: { read: ["remitente_insumos", "produccion_ver", "produccion_editar", "produccion_editar_stock", "produccion_editar_prod", "productos"], create: ["remitente_insumos", "produccion_editar", "produccion_editar_stock", "produccion_editar_prod", "productos"], update: ["remitente_insumos", "produccion_editar", "produccion_editar_stock", "produccion_editar_prod", "productos"] },
    gastos_insumos: { read: ["historial", "historialgasto"], create: ["historialgasto"], update: ["historialgasto"] },
    caja: { read: ["historial"] }, adicionales: { read: ["pedidos"], create: ["pedidos"], update: ["pedidos"] },
    clientes: { read: ["fidelizacion"], create: ["fidelizacion"], update: ["fidelizacion"] },
    codigos: { read: ["productos", "pedidos"], create: ["productos"], update: ["productos"] },
    scan_sesiones: { read: ["productos"], create: ["productos"], update: ["productos"], delete: ["productos"] },
    mesas_qr: {},
  };

  const split = (s) => (s ? s.split(",").filter(Boolean) : []);
  const tokens = (arr, perm) => [...new Set(arr.map((x) => (x === "t" ? "t:" + perm : x)))];
  const norm = (cfg) => {
    const f = (o, perm) => { const r = {}; OPS.forEach((op) => (r[op.id] = tokens(Array.isArray(o?.[op.id]) ? o[op.id] : split(o?.[op.id] || ""), perm))); return r; };
    const out = { tienda: {}, global: {}, resto_tienda: f(cfg.resto_tienda, "perfil"), resto_global: f(cfg.resto_global, "perfil") };
    Object.keys(TIENDA).forEach((k) => (out.tienda[k] = f(cfg.tienda?.[k], TIENDA[k].perm)));
    Object.keys(GLOBAL).forEach((k) => (out.global[k] = f(cfg.global?.[k], "perfil")));
    return out;
  };
  const defaultCfg = () => {
    const c = norm(DEFAULT);
    for (const [id, ex] of Object.entries(EXTRA)) {
      if (!c.tienda[id]) continue;
      for (const op of OPS) {
        if (!(ex[op.id] || []).length) continue;
        if (!c.tienda[id][op.id].length || c.tienda[id][op.id].includes("v")) continue; // si es público o cerrado no se agrega
        ex[op.id].forEach((p) => { if (!c.tienda[id][op.id].includes("t:" + p)) c.tienda[id][op.id].push("t:" + p); });
      }
    }
    return c;
  };

  // ── Generador ──
  const permsDe = (arr) => arr.filter((x) => x.startsWith("t:")).map((x) => x.slice(2));
  function condTienda(arr) {
    if (arr.includes("v")) return "true";
    const l = [];
    if (arr.includes("c")) l.push("cuentaReal()");
    const ps = permsDe(arr);
    if (ps.length) l.push(`trabajadorCon([${ps.map((p) => `'${p}'`).join(", ")}], pais, dep, prov, dis, tid)`);
    if (arr.includes("d")) l.push("esDueno(pais, dep, prov, dis, tid)");
    return l.length ? l.join("\n        || ") : null;
  }
  function condGlobal(arr, tipo) {
    if (arr.includes("v")) return "true";
    const l = [];
    if (arr.includes("c") || arr.includes("d")) l.push("cuentaReal()");
    if (arr.includes("p") && tipo === "uid") l.push("propio(uid)");
    return l.length ? l.join("\n        || ") : null;
  }
  function allows(sel, f, ind) {
    const out = [];
    for (const op of ["read", "create", "update", "delete"]) {
      const c = f(sel[op]);
      if (c) out.push(`${ind}allow ${op}: if ${c};`);
    }
    return out.join("\n");
  }
  const envolver = (txt, fn) => txt.replace(/: if /g, `: if ${fn} && (`).replace(/;$/gm, ");");

  function generar(cfgIn) {
    const cfg = norm(cfgIn);
    const nombresTienda = Object.keys(TIENDA).filter((k) => k !== "__tienda");
    const raizGlobales = [...new Set(Object.values(GLOBAL).map((g) => g.ruta.split("/")[0]))];
    const L = [];
    L.push(`rules_version = '2';

// ════════════════════════════════════════════════════════════════════
//  GEINZ · REGLAS GENERADAS desde reglas-visual/index.html
//  NO edites este archivo a mano: cambia el mapa y vuelve a descargar.
// ════════════════════════════════════════════════════════════════════
service cloud.firestore {
  match /databases/{database}/documents {

    function logueado() { return request.auth != null; }
    function cuentaReal() {
      return logueado() && request.auth.token.firebase.sign_in_provider != 'anonymous';
    }
    function propio(uid) { return logueado() && request.auth.uid == uid; }

    // ── Rutas de la tienda y de la sesión de rol (la escribe SOLO la Cloud Function rolLogin) ──
    function accesoPath(pais, dep, prov, dis, tid) {
      return /databases/$(database)/documents/Tiendas/$(pais)/departamento/$(dep)/provincia/$(prov)/distrito/$(dis)/tiendas/$(tid)/accesos/$(request.auth.uid);
    }
    function tiendaPath(pais, dep, prov, dis, tid) {
      return /databases/$(database)/documents/Tiendas/$(pais)/departamento/$(dep)/provincia/$(prov)/distrito/$(dis)/tiendas/$(tid);
    }
    // ¿Entró con usuario y contraseña de un rol de ESTA tienda, y su acceso no caducó?
    function accesoVigente(pais, dep, prov, dis, tid) {
      return logueado()
        && exists(accesoPath(pais, dep, prov, dis, tid))
        && get(accesoPath(pais, dep, prov, dis, tid)).data.expira > request.time;
    }
    // Administrador del panel (rol con esAdmin)
    function adminRol(pais, dep, prov, dis, tid) {
      return accesoVigente(pais, dep, prov, dis, tid)
        && get(accesoPath(pais, dep, prov, dis, tid)).data.esAdmin == true;
    }
    // Dueño = propietario de la tienda (su uid está en propietario_id) o administrador del panel
    function esDueno(pais, dep, prov, dis, tid) {
      return (cuentaReal()
          && request.auth.uid in get(tiendaPath(pais, dep, prov, dis, tid)).data.get('propietario_id', []))
        || adminRol(pais, dep, prov, dis, tid);
    }
    // Trabajador: su rol (verificado en el servidor) tiene al menos uno de esos permisos
    function trabajadorCon(permisos, pais, dep, prov, dis, tid) {
      return accesoVigente(pais, dep, prov, dis, tid)
        && get(accesoPath(pais, dep, prov, dis, tid)).data.permisos.hasAny(permisos);
    }
`);
    for (const g of Object.values(GLOBAL)) {
      const body = allows(cfg.global[g.id], (a) => condGlobal(a, g.tipo), "        ");
      const m = g.tipo === "uid" ? `match /${g.ruta}/{uid}` : `match /${g.ruta}/{doc=**}`;
      L.push(`    // ── ${g.nombre} ──\n    ${m} {\n${body || "        // nadie (solo consola / Cloud Functions)"}\n    }\n`);
      // Los datos de cada usuario también tienen subcolecciones (mismas reglas)
      if (g.tipo === "uid") L.push(`    match /${g.ruta}/{uid}/{resto=**} {\n${body || "        // nadie"}\n    }\n`);
    }
    {
      const lista = ["Tiendas", ...raizGlobales].map((x) => `'${x}'`).join(", ");
      const body = envolver(allows(cfg.resto_global, (a) => condGlobal(a, "col"), "        "), "!conocidaRaiz(col)");
      L.push(`    function conocidaRaiz(col) { return col in [${lista}]; }\n\n    // ── Todo lo demás (colecciones no listadas) ──\n    match /{col}/{doc=**} {\n${body || "        // nadie"}\n    }\n`);
    }
    {
      const colsDistrito = Object.values(GLOBAL).filter((g) => g.ruta.startsWith(D)).map((g) => `'${g.ruta.slice(D.length)}'`);
      const body = envolver(allows(cfg.resto_global, (a) => condGlobal(a, "col"), "        "), "!conocidaDistrito(col)");
      L.push(`    // ── Datos del distrito no listados (hermanos de «tiendas») ──\n    function conocidaDistrito(col) { return col in ['tiendas', ${colsDistrito.join(", ")}]; }\n    match /Tiendas/{pais}/departamento/{dep}/provincia/{prov}/distrito/{dis}/{col}/{doc=**} {\n${body || "        // nadie"}\n    }\n`);
    }
    L.push(`    // ── Niveles intermedios (país, departamento, provincia, distrito): solo lectura ──
    match /Tiendas/{pais} { allow read: if true; }
    match /Tiendas/{pais}/departamento/{dep} { allow read: if true; }
    match /Tiendas/{pais}/departamento/{dep}/provincia/{prov} { allow read: if true; }
    match /Tiendas/{pais}/departamento/{dep}/provincia/{prov}/distrito/{dis} { allow read: if true; }
`);
    L.push(`    match /Tiendas/{pais}/departamento/{dep}/provincia/{prov}/distrito/{dis}/tiendas/{tid} {\n`);
    {
      const t = cfg.tienda.__tienda, out = [];
      for (const op of ["read", "create", "update", "delete"]) {
        let c = condTienda(t[op]);
        if (!c) continue;
        if (op === "update" && c !== "true") {
          // Nadie, salvo el dueño, puede tocar quién es propietario (evita que alguien se agregue solo)
          const dueno = "esDueno(pais, dep, prov, dis, tid)";
          const otros = condTienda(t[op].filter((x) => x !== "d"));
          c = otros ? `${dueno}\n        || ((${otros})\n          && !request.resource.data.diff(resource.data).affectedKeys().hasAny(['propietario_id', 'propietario']))` : dueno;
        }
        out.push(`      allow ${op}: if ${c};`);
      }
      L.push(`      // ── ${TIENDA.__tienda.nombre} ──\n${out.join("\n") || "      // nadie"}\n`);
    }
    L.push(`      // ── SISTEMA DE ROLES (fijo; no se edita desde el mapa) ──
      // Contraseñas y secretos: ningún navegador los lee ni los escribe, solo las Cloud Functions.
      match /roles/{doc=**} { allow read, write: if false; }
      match /roles_intentos/{doc=**} { allow read, write: if false; }
      // Sesión de rol de cada persona: solo puede leer la suya; la escribe rolLogin
      match /accesos/{uid} { allow read: if logueado() && request.auth.uid == uid; }
      // Copia pública del rol (nombre, permisos, candado de 1 dispositivo, PIN/patrón de recuperación)
      match /perfiles_rol/{rid} {
        allow read: if esDueno(pais, dep, prov, dis, tid)
          || (accesoVigente(pais, dep, prov, dis, tid) && get(accesoPath(pais, dep, prov, dis, tid)).data.roleId == rid);
        // Solo el candado de 1 dispositivo y el PIN/patrón se cambian desde el navegador (el dueño o la propia persona)
        allow update: if (esDueno(pais, dep, prov, dis, tid)
            || (accesoVigente(pais, dep, prov, dis, tid) && get(accesoPath(pais, dep, prov, dis, tid)).data.roleId == rid))
          && request.resource.data.diff(resource.data).affectedKeys().hasOnly(['sesionActiva', 'recuperacion']);
      }
`);
    for (const id of nombresTienda.filter((x) => x !== "roles")) {
      const b = TIENDA[id];
      const body = allows(cfg.tienda[id], condTienda, "        ");
      L.push(`      // ── ${b.nombre} ──\n      match /${id}/{doc=**} {\n${body || "        // nadie"}\n      }\n`);
    }
    {
      const lista = [...nombresTienda, "roles_intentos", "accesos", "perfiles_rol"].map((x) => `'${x}'`).join(", ");
      const body = envolver(allows(cfg.resto_tienda, condTienda, "        "), "!conocida(sub)");
      L.push(`      function conocida(sub) { return sub in [${lista}]; }\n\n      // ── Todo lo demás de la tienda (subcolecciones no listadas) ──\n      match /{sub}/{doc=**} {\n${body || "        // nadie"}\n      }\n    }\n`);
    }
    L.push("  }\n}\n");
    return L.join("\n");
  }

  // Avisos de riesgo (texto simple)
  function avisos(cfgIn) {
    const cfg = norm(cfgIn), out = [];
    // Cada dato sensible puede vivir en la tienda o a nivel de distrito/general
    ["mozos", "caja", "historial_financiero", "pagos_tiendas"].forEach((k) => {
      const d = cfg.tienda[k] || cfg.global[k], b = TIENDA[k] || GLOBAL[k];
      if (!d || !b) return;
      // En datos generales "Con sesión" es lo normal (p. ej. un pago lo crea quien tiene sesión): solo se avisa si es público
      const abierto = d.read.includes("v") || (TIENDA[k] && d.read.includes("c"));
      if (abierto) out.push(`"${b.nombre}" se puede VER sin ser dueño ni parte del equipo.`);
    });
    return out;
  }

  const API = { OPS, PERMISOS, PERM, PANTALLAS, G_TIENDA, G_GLOBAL, TIENDA, GLOBAL, defaultCfg, norm, generar, avisos, permsDe };
  if (typeof module !== "undefined") module.exports = API; else root.REGLAS = API;
})(typeof window !== "undefined" ? window : globalThis);
