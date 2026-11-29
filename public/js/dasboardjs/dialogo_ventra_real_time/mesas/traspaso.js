import { db } from "../../../db/db.js";
import { tiendaSubCol, tiendaSubDoc } from "../../../rutas/rutas.js";
import { gruposMap, mesasMap } from "../nucleo/datos.js";
import { APP } from "../nucleo/estado.js";
import { showToast } from "../nucleo/utilidades.js";
import { colorParaEstadoGrupo } from "./colores-grupo.js";
import { derivarEstadoMesa, estItem } from "./estado-visual.js";
import { desagruparGrupo } from "./reservas.js";
import {
  doc,
  serverTimestamp,
  writeBatch,
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

/* ══════════════ Utilidades ══════════════ */
// Firestore no acepta undefined; esto los quita sin dañar Timestamps/FieldValues
export function sinUndef(v) {
  if (Array.isArray(v)) return v.map(sinUndef);
  if (
    v &&
    typeof v === "object" &&
    Object.getPrototypeOf(v) === Object.prototype
  ) {
    const o = {};
    Object.keys(v).forEach((k) => {
      if (v[k] !== undefined) o[k] = sinUndef(v[k]);
    });
    return o;
  }
  return v;
}
const _mRef = (id) =>
  tiendaSubDoc(APP.localidad, "tiendas", APP.tiendaId, "mesas", id);
const _pRef = (id) =>
  tiendaSubDoc(APP.localidad, "tiendas", APP.tiendaId, "pedidos", id);
const _gRef = (id) =>
  tiendaSubDoc(APP.localidad, "tiendas", APP.tiendaId, "grupos_mesas", id);
export const _pedidoRaw = (m) =>
  ["ocupado", "pedido_pendiente"].includes(m?.estado) && m.pedido
    ? m.pedido
    : null;
const _sumaSub = (items) =>
  +(items || []).reduce((s, i) => s + Number(i.subtotal || 0), 0).toFixed(2);
const _sumaCant = (items) =>
  (items || []).reduce((s, i) => s + Number(i.cantidad || 0), 0);

/* ══════════════ TRASPASO: mover una mesa (con su pedido) a otra libre ══════════════ */
export async function traspasarMesa(origenId, destinoId) {
  const o = mesasMap.get(origenId);
  const d = mesasMap.get(destinoId);
  if (!o || !d) return false;
  if (d.grupoId || !["libre", "reservada"].includes(d.estado)) {
    showToast("La mesa destino ya no está libre", true);
    return false;
  }
  const nomO = o.nombre_alias || `Mesa ${o.numero_mesa}`;
  const nomD = d.nombre_alias || `Mesa ${d.numero_mesa}`;
  const batch = writeBatch(db);
  const vaciar = {
    estado: "libre",
    pago: "pendiente",
    pedido: null,
    pedidoMesaDocId: null,
    mozoAsignado: null,
    personas: null,
    grupoId: null,
    grupo_color: null,
    reservado_en: null,
    hora_reservada: null,
  };

  if (o.grupoId) {
    // La mesa es parte de un grupo: se cambia por la nueva dentro del grupo
    const g = gruposMap.get(o.grupoId);
    if (!g) return false;
    const mesas = (g.mesas || []).map((m) =>
      m.id === origenId
        ? { id: destinoId, nombre: nomD, numero: d.numero_mesa }
        : m,
    );
    const retag = (arr) =>
      (arr || []).map((it) =>
        it.mesaOrigenId === origenId ? { ...it, mesaOrigenId: destinoId } : it,
      );
    const retagB = (arr) =>
      (arr || []).map((b) => ({
        ...b,
        items: retag(b.items),
        ...(b.mesaOrigenId === origenId
          ? { mesaOrigenId: destinoId, mesaOrigenNombre: nomD }
          : {}),
      }));
    const patch = {
      mesas,
      origenes: (g.origenes || []).map((x) =>
        x.mesaId === origenId
          ? {
              ...x,
              mesaId: destinoId,
              numero: d.numero_mesa,
              nombre: nomD,
              pedido: x.pedido
                ? {
                    ...x.pedido,
                    mesa: {
                      id: destinoId,
                      nombre: d.nombre_alias || null,
                      numero: d.numero_mesa,
                    },
                  }
                : x.pedido,
            }
          : x,
      ),
    };
    if (g.pedido) {
      patch.pedido = {
        ...g.pedido,
        mesas,
        productos: retag(g.pedido.productos),
        ...(g.pedido.bloques ? { bloques: retagB(g.pedido.bloques) } : {}),
      };
    }
    batch.set(_gRef(o.grupoId), sinUndef(patch), { merge: true });
    batch.set(_mRef(origenId), vaciar, { merge: true });
    batch.set(
      _mRef(destinoId),
      sinUndef({
        estado: "ocupado",
        grupoId: o.grupoId,
        grupo_color: o.grupo_color || colorParaEstadoGrupo("ocupado"),
        pedidoMesaDocId: g.pedidoGrupoDocId || o.pedidoMesaDocId || null,
        pago: "pendiente",
        pedido: null,
        mozoAsignado: o.mozoAsignado || null,
        personas: o.personas ?? null,
        reservado_en: null,
        hora_reservada: null,
      }),
      { merge: true },
    );
    if (g.pedidoGrupoDocId && patch.pedido) {
      batch.set(
        _pRef(g.pedidoGrupoDocId),
        sinUndef({
          mesas,
          productos: patch.pedido.productos,
          ...(patch.pedido.bloques ? { bloques: patch.pedido.bloques } : {}),
        }),
        { merge: true },
      );
    }
  } else {
    // Mesa individual: el pedido completo se muda a la mesa destino
    const mesaRef = {
      id: destinoId,
      nombre: d.nombre_alias || null,
      numero: d.numero_mesa,
    };
    const ped = o.pedido ? { ...o.pedido, mesa: mesaRef } : null;
    batch.set(_mRef(origenId), vaciar, { merge: true });
    batch.set(
      _mRef(destinoId),
      sinUndef({
        estado: o.estado === "libre" ? "ocupado" : o.estado,
        pago: "pendiente",
        pedido: ped,
        pedidoMesaDocId: o.pedidoMesaDocId || null,
        mozoAsignado: o.mozoAsignado || null,
        personas: o.personas ?? null,
        reservado_en: null,
        hora_reservada: null,
        grupoId: null,
        grupo_color: null,
      }),
      { merge: true },
    );
    if (o.pedidoMesaDocId)
      batch.set(
        _pRef(o.pedidoMesaDocId),
        { mesa: mesaRef, mesaId: destinoId },
        { merge: true },
      );
  }
  await batch.commit();
  showToast(`🔀 ${nomO} → ${nomD}`);
  return true;
}

/* ══════════════ UNIR mesas (con o sin pedidos) ══════════════ */
export async function unirMesasConPedidos(ids) {
  const entradas = [...new Set(ids)]
    .map((id) => [id, mesasMap.get(id)])
    .filter(([, m]) => m);
  if (entradas.length < 2) {
    showToast("Selecciona al menos 2 mesas", true);
    return false;
  }
  if (entradas.some(([, m]) => m.estado === "reserva_pendiente")) {
    showToast("Hay una solicitud de reserva pendiente en la selección", true);
    return false;
  }
  const gids = [...new Set(entradas.map(([, m]) => m.grupoId).filter(Boolean))];
  if (gids.length > 1) {
    showToast("Hay más de un grupo: sepáralos primero", true);
    return false;
  }
  const base = gids[0] ? gruposMap.get(gids[0]) : null;
  const gruposRef = tiendaSubCol(
    APP.localidad,
    "tiendas",
    APP.tiendaId,
    "grupos_mesas",
  );
  const grupoId = gids[0] || doc(gruposRef).id;

  const lista = base ? [...(base.mesas || [])] : [];
  entradas.forEach(([id, m]) => {
    if (!lista.some((x) => x.id === id))
      lista.push({
        id,
        nombre: m.nombre_alias || `Mesa ${m.numero_mesa}`,
        numero: m.numero_mesa,
      });
  });
  const nombreDe = (id) => lista.find((x) => x.id === id)?.nombre || "";
  const tag = (arr, id) =>
    (arr || []).map((it) =>
      it.mesaOrigenId ? it : { ...it, mesaOrigenId: id },
    );
  const tagBloques = (arr, idDef) =>
    (arr || []).map((b) => {
      const bid =
        b.mesaOrigenId ||
        lista.find((x) => x.nombre === b.mesaOrigenNombre)?.id ||
        idDef;
      return {
        ...b,
        mesaOrigenId: bid,
        mesaOrigenNombre: b.mesaOrigenNombre || nombreDe(bid),
        items: tag(b.items, bid),
      };
    });

  // Pedidos que se van a juntar
  let origenes = base?.origenes ? [...base.origenes] : [];
  const partes = []; // { id, pedido }
  if (base?.pedido) {
    const idBase = origenes[0]?.mesaId || lista[0].id;
    if (!origenes.length)
      origenes.push({
        mesaId: idBase,
        numero: lista.find((x) => x.id === idBase)?.numero ?? null,
        nombre: nombreDe(idBase),
        pedidoDocId: base.pedidoGrupoDocId || null,
        estado: "ocupado",
        pedido: base.pedido,
      });
    partes.push({ id: idBase, pedido: base.pedido });
  }
  entradas.forEach(([id, m]) => {
    if (m.grupoId) return; // ya está dentro del grupo base
    const ped = _pedidoRaw(m);
    if (!ped) return;
    origenes.push({
      mesaId: id,
      numero: m.numero_mesa,
      nombre: nombreDe(id),
      pedidoDocId: m.pedidoMesaDocId || null,
      estado: m.estado,
      pedido: ped,
    });
    partes.push({ id, pedido: ped });
  });

  let pedido = null;
  let pedidoGrupoDocId = base?.pedidoGrupoDocId || null;
  if (partes.length) {
    pedidoGrupoDocId = pedidoGrupoDocId || origenes[0]?.pedidoDocId || null;
    const productos = partes.flatMap((p) =>
      tag(p.pedido.productos, p.id).map((it) => ({
        ...it,
        estadoItem: estItem(it, p.pedido),
      })),
    );
    const bloques = partes.flatMap((p) =>
      p.pedido.bloques?.length && !p.pedido.editadoPorMozo
        ? tagBloques(p.pedido.bloques, p.id)
        : [
            {
              hora: p.pedido.hora || "—",
              mesaOrigenId: p.id,
              mesaOrigenNombre: nombreDe(p.id),
              items: tag(p.pedido.productos, p.id),
            },
          ],
    );
    const estMesas = [
      ...new Set(partes.map((p) => p.pedido.estadoMesa || null)),
    ];
    const { mesa: _quitar, ...resto } = partes[0].pedido;
    pedido = sinUndef({
      ...resto,
      mesas: lista,
      grupoId,
      productos,
      bloques,
      editadoPorMozo: false,
      pendienteMozo: partes.flatMap((p) => p.pedido.pendienteMozo || []),
      total: _sumaSub(productos),
      total_items: _sumaCant(productos),
      estadoMozo: partes.every((p) => p.pedido.estadoMozo === "confirmado")
        ? "confirmado"
        : "pendiente_revision",
      estadoMesa: derivarEstadoMesa(productos, "aceptado"),
    });
  }

  const batch = writeBatch(db);
  const g = { estado: "activo", mesas: lista };
  if (!base) g.creado_en = serverTimestamp();
  if (pedido) {
    g.pedido = pedido;
    g.pedidoGrupoDocId = pedidoGrupoDocId;
    g.origenes = sinUndef(origenes);
  } else if (!base) {
    g.pedido = null;
    g.pedidoGrupoDocId = null;
  }
  batch.set(_gRef(grupoId), g, { merge: true });

  lista.forEach((m) => {
    const patch = {
      estado: "ocupado",
      grupoId,
      grupo_color: colorParaEstadoGrupo("ocupado"),
      reservado_en: null,
      hora_reservada: null,
    };
    if (pedido) {
      patch.pedido = null;
      patch.pedidoMesaDocId = pedidoGrupoDocId;
      patch.pago = "pendiente";
    }
    batch.set(_mRef(m.id), patch, { merge: true });
  });

  if (pedido) {
    // Los pedidos secundarios quedan "fusionados" (no se cobran dos veces)
    origenes.forEach((o) => {
      if (o.pedidoDocId && o.pedidoDocId !== pedidoGrupoDocId)
        batch.set(
          _pRef(o.pedidoDocId),
          {
            estado: "rechazado",
            fusionado_en: pedidoGrupoDocId,
            actualizado: serverTimestamp(),
          },
          { merge: true },
        );
    });
    if (pedidoGrupoDocId)
      batch.set(
        _pRef(pedidoGrupoDocId),
        sinUndef({ ...pedido, mesa: null, mesaId: null }),
        { merge: true },
      );
  }
  await batch.commit();
  showToast(pedido ? "🔗 Mesas y pedidos unidos" : "🔗 Mesas unidas");
  return true;
}

/* ══════════════ SEPARAR: cada mesa recupera su pedido ══════════════ */
export async function separarGrupoConPedidos(grupoId) {
  const g = gruposMap.get(grupoId);
  if (!g) return;
  if (!g.pedido) return desagruparGrupo(grupoId);
  if (
    !window.confirm(
      "¿Separar las mesas? Cada mesa recuperará su propio pedido.",
    )
  )
    return;

  const lista = g.mesas || [];
  if (!lista.length) return;
  let origenes = (g.origenes || []).filter((o) =>
    lista.some((m) => m.id === o.mesaId),
  );
  if (!origenes.length)
    origenes = [
      {
        mesaId: lista[0].id,
        numero: lista[0].numero,
        nombre: lista[0].nombre,
        pedidoDocId: g.pedidoGrupoDocId || null,
        estado: "ocupado",
        pedido: g.pedido,
      },
    ];
  const primero = origenes[0].mesaId;
  const p = g.pedido;
  const esOrigen = (id) => origenes.some((o) => o.mesaId === id);
  const duenoDe = (id) => (esOrigen(id) ? id : primero);

  const vaciar = {
    estado: "libre",
    grupoId: null,
    grupo_color: null,
    pedido: null,
    pedidoMesaDocId: null,
    pago: "pendiente",
  };
  const batch = writeBatch(db);
  const pendientes = new Set(lista.map((m) => m.id));

  origenes.forEach((o) => {
    pendientes.delete(o.mesaId);
    const prods = (p.productos || [])
      .filter((it) => duenoDe(it.mesaOrigenId) === o.mesaId)
      .map(({ mesaOrigenId, ...r }) => r);
    const blq = (p.bloques || [])
      .filter((b) => duenoDe(b.mesaOrigenId) === o.mesaId)
      .map(({ mesaOrigenId, mesaOrigenNombre, ...r }) => ({
        ...r,
        items: (r.items || []).map(({ mesaOrigenId: _t, ...i }) => i),
      }));

    if (!prods.length) {
      // Esa mesa se quedó sin productos: queda libre
      batch.set(_mRef(o.mesaId), vaciar, { merge: true });
      if (o.pedidoDocId)
        batch.set(
          _pRef(o.pedidoDocId),
          { estado: "rechazado", fusionado_en: null },
          { merge: true },
        );
      return;
    }
    const info = lista.find((m) => m.id === o.mesaId);
    const { mesas: _a, grupoId: _b, ...baseP } = o.pedido || p;
    const ped = sinUndef({
      ...baseP,
      productos: prods,
      bloques: blq,
      total: _sumaSub(prods),
      total_items: _sumaCant(prods),
      estadoMesa: derivarEstadoMesa(prods, p.estadoMesa || null),
      estadoMozo: p.estadoMozo || baseP.estadoMozo || null,
      pendienteMozo: o.mesaId === primero ? p.pendienteMozo || [] : [],
      editadoPorMozo: !!p.editadoPorMozo,
      mesa: {
        id: o.mesaId,
        nombre: info?.nombre || null,
        numero: info?.numero ?? o.numero ?? null,
      },
    });
    batch.set(
      _mRef(o.mesaId),
      {
        estado: "ocupado",
        grupoId: null,
        grupo_color: null,
        pedido: ped,
        pedidoMesaDocId: o.pedidoDocId || null,
        pago: "pendiente",
      },
      { merge: true },
    );
    if (o.pedidoDocId)
      batch.set(
        _pRef(o.pedidoDocId),
        sinUndef({
          ...ped,
          estado: "pendiente",
          mesaId: o.mesaId,
          mesas: null,
          grupoId: null,
          fusionado_en: null,
        }),
        { merge: true },
      );
  });

  // Mesas que se habían unido sin pedido propio: quedan libres
  pendientes.forEach((id) => batch.set(_mRef(id), vaciar, { merge: true }));

  batch.set(
    _gRef(grupoId),
    { estado: "cerrado", pedido: null, origenes: null, pedidoGrupoDocId: null },
    { merge: true },
  );
  await batch.commit();
  showToast("⇱ Mesas separadas, cada una recuperó su pedido");
}
