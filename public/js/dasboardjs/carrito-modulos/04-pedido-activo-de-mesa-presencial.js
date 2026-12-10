// Pedido activo de mesa (presencial)  (líneas 918-1336 del original)
import { tiendaSubDoc, tiendaSubCol } from "../../rutas/rutas.js";
import { getDoc, serverTimestamp, doc, writeBatch, setDoc, updateDoc } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { estadoGlobal } from "./00-variables-compartidas.js";
import { totalLinea, packDeItem } from "./00b-pack-precio.js";
import { db, localidad, mesaId, mesaNombre, mesaNumero, tiendaId } from "./01-config-de-enlaces.js";
import { descuentoDeCupon } from "./05-cupones-fidelizacion.js";

/* ══════════════ Pedido activo de mesa (presencial) ══════════════ */
async function loadPedidoMesa() {
  if (!mesaId) return null;
  try {
    estadoGlobal.grupoActivo = await resolveGrupoActivo();
    if (estadoGlobal.grupoActivo) {
      return estadoGlobal.grupoActivo.pedido
        ? { ...estadoGlobal.grupoActivo.pedido, estado: "ocupado" }
        : null;
    }

    const ref = tiendaSubDoc(localidad, "tiendas", tiendaId, "mesas", mesaId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const data = snap.data();
    if (
      ["ocupado", "pedido_pendiente"].includes(data?.estado) &&
      data?.pedido
    ) {
      return { ...data.pedido, estado: data.estado };
    }
    return null;
  } catch (err) {
    console.error("Error cargando pedido de mesa:", err);
    return null;
  }
}

async function resolveGrupoActivo() {
  if (!mesaId) return null;
  try {
    const mesaRef = tiendaSubDoc(
      localidad,
      "tiendas",
      tiendaId,
      "mesas",
      mesaId,
    );
    const mesaSnap = await getDoc(mesaRef);
    if (!mesaSnap.exists()) return null;
    const grupoId = mesaSnap.data()?.grupoId;
    if (!grupoId) return null;

    const grupoRef = tiendaSubDoc(
      localidad,
      "tiendas",
      tiendaId,
      "grupos_mesas",
      grupoId,
    );
    const grupoSnap = await getDoc(grupoRef);
    if (
      !grupoSnap.exists() ||
      !["activo", "pedido_pendiente"].includes(grupoSnap.data()?.estado)
    )
      return null;

    return { id: grupoSnap.id, ref: grupoRef, ...grupoSnap.data() };
  } catch (err) {
    console.error("Error resolviendo grupo de mesas:", err);
    return null;
  }
}

async function llamarMozo({ nombre, nota, items, total }) {
  if (!estadoGlobal.grupoActivo) estadoGlobal.grupoActivo = await resolveGrupoActivo();
  const now = new Date();
  const horaActual = now.toLocaleTimeString("es-PE", {
    hour: "2-digit",
    minute: "2-digit",
  });

  // Combina productos previos (del grupo o de la mesa sola) con los nuevos
  const productosPrevios = (estadoGlobal.pedidoActivoMesa?.productos || []).map((it) => ({
    ...it,
    estadoItem: estItemC(it, estadoGlobal.pedidoActivoMesa),
  }));
  const mapaProductos = new Map();
  productosPrevios.forEach((it) =>
    mapaProductos.set(it.cartKey || it.id, { ...it }),
  );
  items.forEach((it) => {
    const base = it.cartKey || it.id;
    // solo se suma a una línea que todavía está "por preparar"
    const existente = [...mapaProductos.values()].find(
      (x) =>
        String(x.cartKey || x.id).split("__r")[0] === base &&
        x.estadoItem === "aceptado",
    );
    const key = existente
      ? existente.cartKey || existente.id
      : mapaProductos.has(base)
        ? `${base}__r${Date.now()}`
        : base;
    if (existente) {
      existente.cantidad += it.cantidad;
      existente.subtotal = totalLinea(
        { cantidad: existente.cantidad },
        existente.precio_unitario,
        existente.pack || null,
      );
    } else {
      mapaProductos.set(key, {
        id: it.id,
        cartKey: key,
        estadoItem: "aceptado",
        nombre: it.nombre,
        categoria: it.categoria,
        precio_unitario: it.precio,
        cantidad: it.cantidad,
        subtotal: totalLinea(it),
        pack: packDeItem(it),
        imagen: it.imagen || "",
        opciones: it.seleccion || null,
        esPromo: it.esPromo || false,
      });
    }
  });
  const productosFinal = [...mapaProductos.values()];
  const totalFinal = productosFinal.reduce((s, i) => s + i.subtotal, 0);
  const notaFinal = [estadoGlobal.pedidoActivoMesa?.nota, nota].filter(Boolean).join(" · ");
  const nombreFinal = estadoGlobal.pedidoActivoMesa?.cliente?.nombre || nombre || "";

  const bloquesPrevios = estadoGlobal.pedidoActivoMesa?.bloques || [];
  const nuevoBloque = {
    hora: horaActual,
    nota: nota || "",
    mesaOrigenId: mesaId,
    mesaOrigenNombre: mesaNombre || `Mesa ${mesaNumero}`,
    items: items.map((it) => ({
      id: it.id,
      cartKey: it.cartKey || it.id,
      nombre: it.nombre,
      categoria: it.categoria,
      precio_unitario: it.precio,
      cantidad: it.cantidad,
      subtotal: totalLinea(it),
        pack: packDeItem(it),
      imagen: it.imagen || "",
      opciones: it.seleccion || null,
      esPromo: it.esPromo || false,
    })),
    total_bloque: +items
      .reduce((s, i) => s + totalLinea(i), 0)
      .toFixed(2),
  };
  let bloquesFinal = [...bloquesPrevios, nuevoBloque];

  const pedidosColRef = tiendaSubCol(localidad, "tiendas", tiendaId, "pedidos");
  const inter = estadoGlobal.bizData?.mesas_config?.mozoIntermediario === true;
  // Mesa que el mozo ya confirmó: lo nuevo espera su OK sin tocar lo que ya está en cocina
  const esRonda = inter && !!estadoGlobal.pedidoActivoMesa?.mozoConfirmo;
  let productosGuardar = productosFinal;
  let totalGuardar = totalFinal;
  if (esRonda) {
    productosGuardar = productosPrevios.map((p) => ({ ...p }));
    totalGuardar = productosGuardar.reduce(
      (s, i) => s + Number(i.subtotal || 0),
      0,
    );
    bloquesFinal = bloquesPrevios;
  }
  const cuponMesa = estadoGlobal.cuponAplicado || estadoGlobal.pedidoActivoMesa?.cupon || null;
  const descCupon = descuentoDeCupon(cuponMesa, totalGuardar);
  const subtotalGuardar = +totalGuardar.toFixed(2);
  const totalConDesc = +(totalGuardar - descCupon).toFixed(2);
  const cuponGuardar = cuponMesa
    ? {
        codigo: cuponMesa.codigo,
        tipo: cuponMesa.tipo,
        origen: cuponMesa.origen || null,
        tipoDescuentoManual: cuponMesa.tipoDescuentoManual || null,
        porcentajeManual: cuponMesa.porcentajeManual ?? null,
        montoManual: cuponMesa.montoManual ?? null,
        compraMinima: cuponMesa.compraMinima ?? 0,
      }
    : null;
  const estadosIni = esRonda
    ? {
        estadoMozo: "confirmado",
        estadoMesa: estadoGlobal.pedidoActivoMesa.estadoMesa || "aceptado",
      }
    : inter
      ? { estadoMozo: "pendiente_revision", estadoMesa: "pendiente" }
      : { estadoMozo: "confirmado", estadoMesa: "aceptado" };
  const mozoAsig = estadoGlobal.mozoAsignadoMesa || estadoGlobal.pedidoActivoMesa?.mozoAsignado || null;
  const extraMozo = {
    ...(mozoAsig ? { mozoAsignado: mozoAsig } : {}),
    ...(estadoGlobal.pedidoActivoMesa?.mozoConfirmo
      ? { mozoConfirmo: estadoGlobal.pedidoActivoMesa.mozoConfirmo }
      : {}),
    pendienteMozo: esRonda
      ? [...(estadoGlobal.pedidoActivoMesa.pendienteMozo || []), nuevoBloque]
      : [],
  };
  /* ═══ CASO 1: mesa dentro de un grupo activo ═══ */
  if (estadoGlobal.grupoActivo) {
    const pedido = {
      cliente: {
        id_cliente: estadoGlobal.usuarioLogeado?.id || null,
        nombre: nombreFinal,
        tipo_entrega: "Mesa",
        direccion: "",
      },
      estado: "pendiente",
      ...estadosIni,
      ...extraMozo,
      pago: { metodo: "En mesa", vuelto: "" },
      mesas: estadoGlobal.grupoActivo.mesas || [],
      negocio: { id: tiendaId, nombre: estadoGlobal.bizNombre, localidad },
      nota: notaFinal,
      productos: productosGuardar,
      bloques: bloquesFinal,
      total_items: productosGuardar.reduce((s, i) => s + i.cantidad, 0),
      total: totalConDesc,
      subtotal: subtotalGuardar,
      descuentoCupon: descCupon,
      cupon: cuponGuardar,
      fecha: estadoGlobal.pedidoActivoMesa?.fecha || now.toLocaleDateString("es-PE"),
      hora: horaActual,
      timestamp: serverTimestamp(),
    };

    const pedidoDocId = estadoGlobal.grupoActivo.pedidoGrupoDocId || doc(pedidosColRef).id;
    const batch = writeBatch(db);

    const grupoEraNuevo =
      estadoGlobal.grupoActivo.estado !== "activo" || !estadoGlobal.grupoActivo.pedidoGrupoDocId;

    batch.set(
      estadoGlobal.grupoActivo.ref,
      {
        estado: inter && grupoEraNuevo ? "pedido_pendiente" : "activo",
        pedido,
        pedidoGrupoDocId: pedidoDocId,
      },
      { merge: true },
    );
    batch.set(
      doc(pedidosColRef, pedidoDocId),
      { ...pedido, grupoId: estadoGlobal.grupoActivo.id },
      { merge: true },
    );

    (estadoGlobal.grupoActivo.mesas || []).forEach((m) => {
      const mRef = tiendaSubDoc(localidad, "tiendas", tiendaId, "mesas", m.id);
      batch.set(
        mRef,
        {
          estado: inter && grupoEraNuevo ? "pedido_pendiente" : "ocupado",
          hay_pedido_nuevo: true,
          ...(mozoAsig ? { mozoAsignado: mozoAsig } : {}),
          pago: "pendiente",
          pedidoMesaDocId: pedidoDocId,
        },
        { merge: true },
      );
    });
    await batch.commit();
    estadoGlobal.grupoActivo.pedidoGrupoDocId = pedidoDocId;
    return pedido;
  }

  /* ═══ CASO 2: mesa individual (comportamiento original) ═══ */
  const ref = tiendaSubDoc(localidad, "tiendas", tiendaId, "mesas", mesaId);
  const mesaSnapActual = await getDoc(ref);
  const mesaDataActual = mesaSnapActual.exists() ? mesaSnapActual.data() : {};

  const pedido = {
    cliente: {
      id_cliente: estadoGlobal.usuarioLogeado?.id || null,
      nombre: nombreFinal,
      tipo_entrega: "Mesa",
      direccion: "",
    },
    estado: "pendiente",
    ...estadosIni,
    ...extraMozo,
    pago: { metodo: "En mesa", vuelto: "" },
    mesa: {
      id: mesaId,
      nombre: mesaNombre || null,
      numero: mesaNumero ? Number(mesaNumero) : null,
    },
    negocio: { id: tiendaId, nombre: estadoGlobal.bizNombre, localidad },
    nota: notaFinal,
    productos: productosGuardar,
    bloques: bloquesFinal,
    total_items: productosGuardar.reduce((s, i) => s + i.cantidad, 0),
    total: totalConDesc,
    subtotal: subtotalGuardar,
    descuentoCupon: descCupon,
    cupon: cuponGuardar,
    fecha: estadoGlobal.pedidoActivoMesa?.fecha || now.toLocaleDateString("es-PE"),
    hora: horaActual,
    timestamp: serverTimestamp(),
  };

  const yaHabiaSesionActiva =
    mesaDataActual?.estado === "ocupado" && !!mesaDataActual?.pedidoMesaDocId;
  const pedidoDocId = yaHabiaSesionActiva
    ? mesaDataActual.pedidoMesaDocId
    : doc(pedidosColRef).id;

  const dataToSave = {
    ...mesaDataActual,
    ...(mozoAsig ? { mozoAsignado: mozoAsig } : {}),
    // Si ya había una sesión activa en la mesa, el pedido nuevo se suma
    // sin bloquear la mesa (ya fue aceptada antes). Si es la PRIMERA vez
    // que llega un pedido, la mesa queda en "pedido_pendiente" hasta que
    // el negocio la acepte desde el dashboard.
    estado: yaHabiaSesionActiva || !inter ? "ocupado" : "pedido_pendiente",
    hay_pedido_nuevo: true,
    pago: "pendiente",
    mesaNombre: mesaNombre || mesaDataActual.mesaNombre || null,
    mesaNumero: mesaNumero
      ? Number(mesaNumero)
      : mesaDataActual.mesaNumero || null,
    pedido,
    pedidoMesaDocId: pedidoDocId,
  };

  await setDoc(ref, dataToSave, { merge: true });
  await setDoc(
    doc(pedidosColRef, pedidoDocId),
    { ...pedido, mesaId },
    { merge: true },
  );

  return pedido;
}

async function cancelarPedidoMesa() {
  if (!estadoGlobal.grupoActivo) estadoGlobal.grupoActivo = await resolveGrupoActivo();

  if (estadoGlobal.grupoActivo) {
    const batch = writeBatch(db);
    batch.set(estadoGlobal.grupoActivo.ref, { estado: "cerrado" }, { merge: true });
    (estadoGlobal.grupoActivo.mesas || []).forEach((m) => {
      const mRef = tiendaSubDoc(localidad, "tiendas", tiendaId, "mesas", m.id);
      batch.set(
        mRef,
        { estado: "cancelado", pago: "pendiente", grupoId: null },
        { merge: true },
      );
    });
    if (estadoGlobal.grupoActivo.pedidoGrupoDocId) {
      batch.set(
        tiendaSubDoc(
          localidad,
          "tiendas",
          tiendaId,
          "pedidos",
          estadoGlobal.grupoActivo.pedidoGrupoDocId,
        ),
        {
          estado: "cancelado",
          pago: "pendiente",
        },
        { merge: true },
      );
    }
    await batch.commit();
    estadoGlobal.grupoActivo = null;
    return;
  }

  const ref = tiendaSubDoc(localidad, "tiendas", tiendaId, "mesas", mesaId);
  await updateDoc(ref, {
    estado: "cancelado",
    pago: "pendiente",
    pedido: null,
  });

  const pedidoMesaRef = tiendaSubDoc(
    localidad,
    "tiendas",
    tiendaId,
    "pedidos",
    `${mesaId}-mesa`,
  );
  await updateDoc(pedidoMesaRef, {
    estado: "cancelado",
    pago: "pendiente",
  }).catch(() => {});
}

const estItemC = (it, ped) =>
  it.estadoItem ||
  (["en_preparacion", "entregado"].includes(ped?.estadoMesa)
    ? ped.estadoMesa
    : "aceptado");

/* Guarda la solicitud de comprobante en los 3 sitios donde vive el pedido */
async function guardarComprobanteMesa(sol) {
  if (!estadoGlobal.grupoActivo) estadoGlobal.grupoActivo = await resolveGrupoActivo();
  if (estadoGlobal.grupoActivo) {
    const tareas = [updateDoc(estadoGlobal.grupoActivo.ref, { "pedido.comprobante": sol })];
    if (estadoGlobal.grupoActivo.pedidoGrupoDocId)
      tareas.push(
        updateDoc(
          tiendaSubDoc(
            localidad,
            "tiendas",
            tiendaId,
            "pedidos",
            estadoGlobal.grupoActivo.pedidoGrupoDocId,
          ),
          { comprobante: sol },
        ),
      );
    await Promise.all(tareas);
    return;
  }
  const ref = tiendaSubDoc(localidad, "tiendas", tiendaId, "mesas", mesaId);
  const snap = await getDoc(ref);
  const docId = snap.exists() ? snap.data().pedidoMesaDocId : null;
  await updateDoc(ref, { "pedido.comprobante": sol });
  if (docId)
    await updateDoc(
      tiendaSubDoc(localidad, "tiendas", tiendaId, "pedidos", docId),
      { comprobante: sol },
    ).catch(() => {});
}

export { cancelarPedidoMesa, guardarComprobanteMesa, llamarMozo, loadPedidoMesa };
