# Mapa del dashboard Geinz

Carpeta: `public/dasboard/`. JS en `public/js/dasboardjs/`. CSS en `public/style/dasboardcss/`.

## Cómo está armado

- **Shell real: `dasboard/panel_perfil.html`** (no es `inicio.html`).
  Tiene el menú lateral (`.sidebar-nav`, ids `sbb-*`), el menú móvil (clases `mm-*`, duplicado del lateral) y una sección `#sec-<nombre>` por cada pantalla.
- Cada `#sec-*` contiene **un iframe** (`class="pf"`). Solo `inicio.html` carga de entrada. Los demás usan `data-src` y se cargan al tocar el botón o en segundo plano (carga perezosa).
- Cada botón llama a `PanelPerfil.showSection('x')` o a un `PanelPerfil.loadX()`. Los puntos rojos (`dot-*`) son avisos de novedad.
- `inicio.html` + `js/dasboardjs/inicio.js` es **una pantalla más** (la portada), cargada en un iframe. Se comunica con el shell por `postMessage`: `INICIO_LISTO`, `CAMBIAR_NEGOCIO`, `MIS_NEGOCIOS_ACTUALIZAR`, `PEDIR_PWA_ESTADO`, `INSTALAR_APP`.
- El shell le manda datos a cada iframe al cargar (negocio, tienda, localidad) también por `postMessage`.

## Menú → pantalla (archivo en `dasboard/`)

| Grupo | Botón | Archivo | Se activa con | Dentro tiene |
|---|---|---|---|---|
| (suelto) | Inicio | `inicio.html` | `showSection('inicio')` | Portada, resumen, cambio de negocio, instalar app |
| Mi negocio | Perfil | `perfil.html` | `showSection('perfil')` | |
| Mi negocio | Comprobante | `boletas_factura.html` | `showSection('comprobante')` | |
| Mi negocio | Mis trabajadores | `trabajadores.html` | `showSection('trabajadores')` | Filtros |
| Mi negocio | Legal | `legal.html` | `loadLegal()` · dot-legal | Pestañas: términos, políticas, libro de reclamaciones, reclamos, cookies |
| Operación y ventas | Pedidos en vivo | `pedidos.html` | `load_pedidos_vivos()` · dot-pedidos | Ventana de detalle del pedido (`dm-*`), pantalla completa del mapa de delivery (iframe de Google Maps) |
| Operación y ventas | Productos | `productos.html` | `loadProductos()` | Niveles Básico / Avanzado / Súper avanzado; vistas grande / mediana / pequeña; modales (ver abajo) |
| Operación y ventas | Historial de ventas | `historial_venta.html` | `loadHistorial()` | Vistas: resumen, canal, comparativa, desglose, distribución, hora pico, horas, rentabilidad (barras, KPIs, productos), top producto |
| Operación y ventas | Caja / gastos | `historial_gastos_tienda.html` | `loadHistorial_gastos()` | |
| Operación y ventas | Aviso insumo | `avisoinsumo.html` | `showSection('avisoinsumo')` · dot-insumos | |
| Clientes y fidelización | Mis usuarios | `usuarios.html` | `showSection('usuarios')` | |
| Clientes y fidelización | Cupones y puntos | `fidelizacion.html` | `loadFidelizacion()` · dot-fidelizacion | Paneles: clientes, cupones, descuentos, estado, historial |
| Clientes y fidelización | Publicidad / Ofertas | `publicaicones.html` | `loadPublicidad()` | Vistas: mis publicaciones, ofertas, publicar |
| Clientes y fidelización | Reseñas | `resena.html` | `loadMisPublicaciones()` · dot-resena | |
| Clientes y fidelización | MI QR | `miqr.html` | `loadQr()` | |
| Clientes y fidelización | Formularios | `formulario.html` | `loadFormularios()` | |

### Modales de Productos (`public/modales/`)
`modal-producto`, `modal-categoria`, `modal-adicional`, `modal-coleccion-carta`, `modal-horario-categoria`, `modal-escanear`, `modal-celular-escaner`, `modal-confirmar` (+ `modales-base.css`, `modal_google_maps.js`).

### Secciones sin botón en el menú lateral
`#sec-recargas` → `recargas`, `#sec-daniel` → `lading_daniel`, `#sec-cotiza` → `baner_geinz_bot`, `#sec-historialgasto` → `historial_gasto_geinz.html`.
Existen en el shell pero no encontré qué las abre (sin verificar).

## Notas para el cambio claro/oscuro

- Los iframes ya tienen **fondo fijo en `panel_perfil.html`**:
  - Oscuro (`#000` / `#0a0a0a`): inicio, comprobante, perfil, legal, qr, formularios, reseñas, historial_gasto, caja/gastos, aviso insumo, productos, trabajadores, usuarios.
  - Blanco (`#fff`): recargas, daniel, publicidad, cotiza, historial de ventas, pedidos, fidelización.
  Hoy el panel mezcla páginas claras y oscuras. Ese fondo hay que cambiarlo también.
- El menú móvil (`mm-*`) duplica al lateral (`sbb-*`): estilizar los dos.
- Páginas con más colores fijos (`#hex`): productos 176, publicaicones 85, miqr 83, trabajadores 82, usuarios 64, historial_gastos_tienda 64, inicio 53, perfil 50.
- Sin variables CSS o casi: historial_gastos_tienda, panel_perfil, pagos, perfil.
