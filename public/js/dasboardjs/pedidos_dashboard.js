/* Panel de pedidos: este archivo solo conecta y arranca los módulos.
   El orden de las llamadas es el mismo en que antes se ejecutaba el código. */
import "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import "./scan_camara.js";
import "./comprobante_mesa.js";
import "../db/db.js";
import "./comprobantes.js";
import "../rutas/rutas.js";
import { cssListo } from "./dialogo_ventra_real_time/nucleo/css.js";
import { iniciarSesion } from "./dialogo_ventra_real_time/nucleo/sesion.js";
import { iniciarSonidos } from "./dialogo_ventra_real_time/sonidos/sonidos.js";
import { iniciarEstilosBase } from "./dialogo_ventra_real_time/estilos/estilos-base.js";
import { iniciarDatos } from "./dialogo_ventra_real_time/nucleo/datos.js";
import { iniciarAdicionales } from "./dialogo_ventra_real_time/nuevo-pedido/adicionales.js";
import { iniciarDeliveryPorFijar } from "./dialogo_ventra_real_time/pedidos/delivery-por-fijar.js";
import { iniciarFiltrosEstado } from "./dialogo_ventra_real_time/nucleo/filtros-estado.js";
import { iniciarPausa } from "./dialogo_ventra_real_time/dialogos/pausa.js";
import { iniciarMapa } from "./dialogo_ventra_real_time/delivery/mapa.js";
import { iniciarReloj } from "./dialogo_ventra_real_time/nucleo/reloj.js";
import { iniciarNegocio } from "./dialogo_ventra_real_time/nucleo/negocio.js";
import { iniciarAlarmas } from "./dialogo_ventra_real_time/sonidos/alarmas.js";
import { iniciarCampana } from "./dialogo_ventra_real_time/controles/campana.js";
import { iniciarAutoRechazo } from "./dialogo_ventra_real_time/controles/auto-rechazo.js";
import {
  iniciarAutoReservas,
  iniciarAutoReservas2,
} from "./dialogo_ventra_real_time/controles/auto-reservas.js";
import { iniciarTarifaDelivery } from "./dialogo_ventra_real_time/controles/tarifa-delivery.js";
import { iniciarVistas } from "./dialogo_ventra_real_time/controles/vistas.js";
import { iniciarBuscador } from "./dialogo_ventra_real_time/pedidos/buscador.js";
import {
  iniciarDetallePedido,
  iniciarDetallePedido2,
} from "./dialogo_ventra_real_time/dialogos/detalle-pedido.js";
import { iniciarDetalleMesa } from "./dialogo_ventra_real_time/dialogos/detalle-mesa.js";
import { iniciarTiempoEstimado } from "./dialogo_ventra_real_time/dialogos/tiempo-estimado.js";
import { iniciarAutomaticos } from "./dialogo_ventra_real_time/pedidos/automaticos.js";
import { iniciarTablero } from "./dialogo_ventra_real_time/pedidos/tablero.js";
import { iniciarTamano } from "./dialogo_ventra_real_time/mesas/tamano.js";
import { iniciarNuevoPedido } from "./dialogo_ventra_real_time/nuevo-pedido/nuevo-pedido.js";
import { iniciarAvisosEscaner } from "./dialogo_ventra_real_time/nuevo-pedido/avisos-escaner.js";
import {
  iniciarNuevoPedidoDialogos,
  iniciarNuevoPedidoDialogos2,
} from "./dialogo_ventra_real_time/dialogos/nuevo-pedido-dialogos.js";
import { iniciarEscanerCamaraUsb } from "./dialogo_ventra_real_time/nuevo-pedido/escaner-camara-usb.js";
import { iniciarEscanerCelular } from "./dialogo_ventra_real_time/dialogos/escaner-celular.js";
import { iniciarGruposBotones } from "./dialogo_ventra_real_time/mesas/grupos-botones.js";
import { iniciarArranque } from "./dialogo_ventra_real_time/nucleo/arranque.js";
import { iniciarRepartidores } from "./dialogo_ventra_real_time/delivery/repartidores.js";
import { iniciarGestionRepartidores } from "./dialogo_ventra_real_time/dialogos/gestion-repartidores.js";
import { iniciarAjusteTiempos } from "./dialogo_ventra_real_time/dialogos/ajuste-tiempos.js";
import { iniciarMozos } from "./dialogo_ventra_real_time/dialogos/mozos.js";
import { iniciarConfigMesas } from "./dialogo_ventra_real_time/dialogos/config-mesas.js";
import { iniciarMenuConfiguracion } from "./dialogo_ventra_real_time/ui/menu-configuracion.js";
import { iniciarPlan } from "./dialogo_ventra_real_time/ui/plan.js";
import { iniciarMetodosPago } from "./dialogo_ventra_real_time/pedidos/metodos-pago.js";
import { iniciarEstadoVisual } from "./dialogo_ventra_real_time/mesas/estado-visual.js";
import { iniciarSelectorMesas } from "./dialogo_ventra_real_time/dialogos/selector-mesas.js";
import { iniciarPuntoEntrega } from "./dialogo_ventra_real_time/dialogos/punto-entrega.js";
import { iniciarDeliveryGratis } from "./dialogo_ventra_real_time/controles/delivery-gratis.js";
import { iniciarDireccionNegocio } from "./dialogo_ventra_real_time/dialogos/direccion-negocio.js";
import { iniciarBotonesWhatsapp } from "./dialogo_ventra_real_time/ui/botones-whatsapp.js";
import { iniciarFiltroFecha } from "./dialogo_ventra_real_time/dialogos/filtro-fecha.js";
import { iniciarEscanerPedidos } from "./dialogo_ventra_real_time/dialogos/escaner-pedidos.js";
import { iniciarAjustesMovil } from "./dialogo_ventra_real_time/ui/ajustes-movil.js";
import { iniciarAnimaciones } from "./dialogo_ventra_real_time/ui/animaciones.js";
import { iniciarFiltroFechaTipos } from "./dialogo_ventra_real_time/dialogos/filtro-fecha-tipos.js";
import { iniciarAjustesVisuales } from "./dialogo_ventra_real_time/ui/ajustes-visuales.js";
import { iniciarMovil } from "./dialogo_ventra_real_time/nuevo-pedido/movil.js";
import { iniciarMensajesWhatsapp } from "./dialogo_ventra_real_time/dialogos/mensajes-whatsapp.js";
import { iniciarModoPedidos } from "./dialogo_ventra_real_time/dialogos/modo-pedidos.js";
import { iniciarCargaDiferida } from "./dialogo_ventra_real_time/nuevo-pedido/carga-diferida.js";

// Guarda los mensajes del panel padre que lleguen mientras se descargan los .css
const mensajes = [];
const guardarMensaje = (e) => mensajes.push(e);
window.addEventListener("message", guardarMensaje);

await cssListo();

iniciarSesion();
iniciarSonidos();
iniciarEstilosBase();
iniciarDatos();
iniciarAdicionales();
iniciarDeliveryPorFijar();
iniciarFiltrosEstado();
iniciarPausa();
iniciarMapa();
iniciarReloj();
iniciarNegocio();
iniciarAlarmas();
iniciarCampana();
iniciarAutoRechazo();
iniciarAutoReservas();
iniciarTarifaDelivery();
iniciarAutoReservas2();
iniciarVistas();
iniciarBuscador();
iniciarDetallePedido();
iniciarDetalleMesa();
iniciarDetallePedido2();
iniciarTiempoEstimado();
iniciarAutomaticos();
iniciarTablero();
iniciarTamano();
iniciarNuevoPedido();
iniciarAvisosEscaner();
iniciarNuevoPedidoDialogos();
iniciarEscanerCamaraUsb();
iniciarEscanerCelular();
iniciarNuevoPedidoDialogos2();
iniciarGruposBotones();
iniciarArranque();
iniciarRepartidores();
iniciarGestionRepartidores();
iniciarAjusteTiempos();
iniciarMozos();
iniciarConfigMesas();
iniciarMenuConfiguracion();
iniciarPlan();
iniciarMetodosPago();
iniciarEstadoVisual();
iniciarSelectorMesas();
iniciarPuntoEntrega();
iniciarDeliveryGratis();
iniciarDireccionNegocio();
iniciarBotonesWhatsapp();
iniciarFiltroFecha();
iniciarEscanerPedidos();
iniciarAjustesMovil();
iniciarAnimaciones();
iniciarFiltroFechaTipos();
iniciarAjustesVisuales();
iniciarMovil();
iniciarMensajesWhatsapp();
iniciarModoPedidos();
iniciarCargaDiferida();

window.removeEventListener("message", guardarMensaje);
for (const { data, origin, source } of mensajes)
  window.dispatchEvent(new MessageEvent("message", { data, origin, source }));
