/* Estado que se modifica desde más de un archivo.
   Un "let" importado es de solo lectura, por eso vive aquí como APP.nombre */
export const APP = {
  // ── nucleo/sesion ──
  tiendaId: undefined,
  localidad: undefined,
  scanCreando: false,

  // ── nucleo/datos ──
  activeTab: "pendiente",
  activeModalId: null,
  isFirstSnapshot: true,
  bizLogoUrl: "",
  bizNombreGlobal: "Geinz",
  soundEnabled: undefined,
  audioCtx: null,
  pedidoSearchActivoId: null,
  bizLat: null,
  bizLng: null,
  bizDataGlobal: null,
  bizAliasGlobal: null,
  bizDominioGlobal: null,

  // ── sonidos/alarmas ──
  alarmaActual: null,

  // ── nucleo/filtros-estado ──
  originFilter: "whatsapp", // "whatsapp" | "mesa"
  whatsappUnseen: 0,
  mesaEstadoFilter: null,
  autoRejectEnabled: undefined,
  autoRejectMinutes: undefined,
  autoResEnabled: undefined,
  autoResMinutes: undefined,

  // ── pedidos/filtro-fechas ──
  dateFilter: { type: "hoy", day: null }, // hoy | ayer | anteayer | custom | ultimos | rango
  waPendienteId: null,

  // ── controles/tarifa-delivery ──
  deliGratis: { activo: false, monto: 50 },

  // ── pedidos/buscador ──
  filtroTipoPedido: "todos",

  // ── delivery/repartidores ──
  DLV_MAX: 5,

  // ── ui/plan ──
  ES_RESTAURANTE: false,
};
