# Traspaso: GNZ Facturador (para verificar)

Responde SIEMPRE en español, corto y simple. El usuario no es programador.
Tarea: VERIFICAR que todo lo de abajo funcione y corregir fallos. No hagas commit. No despliegues sin que el usuario lo confirme.

## Qué se construyó
Facturador web móvil en `geinztech.com/facturador` (boletas y facturas SUNAT, PDF por WhatsApp). Producto aparte del dashboard.

## Archivos
Frontend (hosting, sin build):
- `C:\Users\Benjamin\Desktop\web_site_geinz\GeinzHosting\public\facturador\index.html`
- `...\public\facturador\facturador.css`
- `...\public\facturador\js\` -> `app.js` (login y rutas), `core.js` (ayudas, visor PDF, WhatsApp de soporte), `v_cliente.js` (inicio, emitir, comprobantes, detalle, diseño), `v_admin.js` (tiendas y alta de cliente)

Funciones (Cloud Functions, región southamerica-east1):
- `C:\Users\Benjamin\Desktop\geinz_work_original\geinz-work-app\functions\facturacion.js` (registrado al final de `index.js` con `Object.assign(exports, require("./facturacion"))`)
- Copia original sin cambios: `...\GeinzHosting\functions_cambios\facturacion.js`
- Funciones nuevas añadidas: `misTiendasFacturacion`, `listarComprobantes`, `archivoComprobante`, `listarTiendasFacturacion`, `cambiarPlanFacturacion`, `soyAdminFacturacion`. Cambiadas: `emitirComprobante`/`emitirNota` (cuentan el mes), `estadoFacturacion` (plan y uso), `activarFacturacion` (plan), `guardarDisenoFacturacion` (color, forma, correo, web).
- Planes: basico 100, normal 300, plus 1000 comprobantes/mes; al pasarse solo se avisa.
- `.env` de functions ya tiene `FACTURACION_ADMIN_UIDS` (UID de admin del usuario).

Servicio de facturación (PHP + Greenter, ya probado con SUNAT): `C:\Users\Benjamin\Desktop\facturacion-sunat`.

## Estado
- Probado: solo que la pantalla de entrada carga sin errores (servidor estático en localhost).
- NO probado: pantallas con sesión, funciones, listado por mes (no se verificó el formato de `fecha_emision` que devuelve el servicio), XML/CDR, notas, anulación.
- `functions-local` (emulador) NO incluye estas funciones; hay que registrarlas allí o probar contra producción con una tienda de prueba en ambiente beta.
- No desplegado. No hay commit.

## Pendiente del usuario
- `FACTURACION_URL` (servidor Vultr) y secreto `FACTURACION_API_KEY` (`firebase functions:secrets:set FACTURACION_API_KEY`).
- WhatsApp de soporte ya puesto: 51958120920.

## Reglas
- Nunca pedir ni guardar la Clave SOL principal; solo usuario SOL secundario.
- Desplegar SOLO lo nuevo: hosting de `/facturador` y `firebase deploy --only functions:nombre1,functions:nombre2`.
- No cambiar reglas de Firestore sin mostrar el cambio. No emitir comprobantes reales sin que el usuario lo pida.

## Qué verificar
1. Revisar sintaxis y lógica de `facturacion.js` y de los JS del facturador.
2. Probar el flujo completo en beta con una tienda de prueba (alta, emitir boleta y factura, listar por mes, PDF, XML/CDR, nota de crédito, anular).
3. Confirmar que `/facturador` abre en hosting sin chocar con el rewrite final a `app-shell.html`.
4. Informar al usuario qué falla y qué falta.
