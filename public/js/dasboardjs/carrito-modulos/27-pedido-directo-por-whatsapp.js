// Pedido directo por WhatsApp: en vez de guardar en el dashboard, se arma el
// mensaje y se abre el chat del negocio. Se activa con bizData.pedidos_por_whatsapp === true
import { addDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { tiendaSubCol } from "../../rutas/rutas.js";
import { estadoGlobal } from "./00-variables-compartidas.js";
import { totalLinea } from "./00b-pack-precio.js";
import { localidad, tiendaId } from "./01-config-de-enlaces.js";
import { getBizWhatsapp } from "./12-modal-inicia-sesion-registrate.js";
import { calleRef, calleSel } from "./23-chips-de-con-cuanto-paga.js";

const soles = (n) => `S/ ${Number(n || 0).toFixed(2)}`;

// {grupo: valor} -> "Grupo: opcion, opcion x2 · Otro: opcion"
function textoOpciones(sel) {
  return Object.entries(sel || {})
    .map(([grupo, v]) => {
      let pares;
      if (v && typeof v === "object" && !Array.isArray(v)) {
        pares = Object.entries(v).filter(([, c]) => (c || 0) > 0);
      } else {
        pares = (Array.isArray(v) ? v : v ? [v] : []).map((n) => [n, 1]);
      }
      const t = pares.map(([n, c]) => (c > 1 ? `${n} x${c}` : n)).join(", ");
      return t ? `${grupo}: ${t}` : null;
    })
    .filter(Boolean)
    .join(" · ");
}

/* Deja un registro simple (solo para ver en el dashboard, sin seguimiento).
   Si falla o tarda, no bloquea el envío por WhatsApp. */
export async function registrarPedidoWhatsapp({
  items,
  nombre,
  whatsapp,
  direccion,
  vuelto,
  nota,
  total,
  deliveryCosto,
}) {
  try {
    const guardar = addDoc(
      tiendaSubCol(localidad, "tiendas", tiendaId, "pedidos_whatsapp"),
      {
        estado: "pendiente",
        // Solo si compró con sesión iniciada: sirve para dar sus puntos al entregar
        id_cliente: estadoGlobal.usuarioLogeado?.id || null,
        nombre,
        whatsapp: whatsapp || null,
        tipo_entrega: estadoGlobal.tipoEntrega || "",
        direccion: direccion || "",
        zona: estadoGlobal.zonaDeliverySel || null,
        pago: estadoGlobal.metodoPago || "",
        vuelto: vuelto || "",
        nota: nota || "",
        total: Number(total) || 0,
        delivery_costo: Number(deliveryCosto) || 0,
        items: items.map((it) => ({
          seleccion: it.seleccion || null,
          id: it.id || null,
          categoria: it.categoria || null,
          esCanje: it.esCanje === true,
          nombre: it.nombre,
          cantidad: it.cantidad,
          precio: it.precio,
          opciones: textoOpciones(it.seleccion),
        })),
        fecha: serverTimestamp(),
      },
    );
    await Promise.race([guardar, new Promise((r) => setTimeout(r, 2500))]);
  } catch (e) {
    console.error("registrarPedidoWhatsapp:", e);
  }
}

export function pedidoPorWhatsappActivo() {
  return estadoGlobal.bizData?.pedidos_por_whatsapp === true;
}

/* Arma el texto del pedido. Devuelve null si el negocio no tiene número. */
export function construirLinkWhatsapp({
  items,
  nombre,
  whatsapp,
  direccion,
  vuelto,
  nota,
  subtotal,
  descuentoCupon,
  deliv,
  total,
}) {
  const numeroNegocio = getBizWhatsapp();
  if (!numeroNegocio) return null;

  const L = [];
  L.push(`*NUEVO PEDIDO*${estadoGlobal.bizNombre ? ` - ${estadoGlobal.bizNombre}` : ""}`);
  L.push("");
  L.push(`👤 *Cliente:* ${nombre}`);
  if (whatsapp) L.push(`📱 *WhatsApp:* +${whatsapp}`);
  L.push(`🛵 *Entrega:* ${estadoGlobal.tipoEntrega}`);

  if (estadoGlobal.tipoEntrega === "Delivery") {
    if (direccion) L.push(`📍 *Dirección:* ${direccion}`);
    if (calleSel?.nombre) {
      L.push(`🛣️ *Calle:* ${calleSel.nombre}${calleRef ? ` (ref: ${calleRef})` : ""}`);
    }
    if (estadoGlobal.zonaDeliverySel) L.push(`🗺️ *Zona:* ${estadoGlobal.zonaDeliverySel}`);
    if (estadoGlobal.clienteLat != null && estadoGlobal.clienteLng != null) {
      L.push(
        `📌 *Ubicación:* https://maps.google.com/?q=${estadoGlobal.clienteLat},${estadoGlobal.clienteLng}`,
      );
    }
  }

  L.push("");
  L.push("*Pedido:*");
  items.forEach((it) => {
    const linea = totalLinea(it);
    L.push(`• ${it.cantidad} x ${it.nombre}${it.esCanje ? " (canje)" : ""} - ${soles(linea)}`);
    const op = textoOpciones(it.seleccion);
    if (op) L.push(`   ${op}`);
  });

  L.push("");
  L.push(`Subtotal: ${soles(subtotal)}`);
  if (descuentoCupon > 0) L.push(`Descuento: -${soles(descuentoCupon)}`);
  if (deliv?.costo > 0) L.push(`Delivery: ${soles(deliv.costo)}`);
  L.push(`*TOTAL: ${soles(total)}*`);

  L.push("");
  L.push(`💳 *Pago:* ${estadoGlobal.metodoPago}`);
  if (vuelto) L.push(`💵 *Paga con:* S/ ${vuelto}`);
  if (nota) L.push(`📝 *Nota:* ${nota}`);

  return `https://wa.me/${numeroNegocio}?text=${encodeURIComponent(L.join("\n"))}`;
}
