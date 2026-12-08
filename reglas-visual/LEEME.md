# Permisos y reglas de Geinz · cómo se usa

Todo esto es LOCAL. Nada se sube a producción hasta que tú lo decidas.

## Cada día (con acceso directo, sin terminales)
En tu escritorio hay dos accesos directos:
- **Geinz Local - Iniciar**: levanta todo (emuladores, sitio, editor de permisos) y abre el navegador.
  La primera vez crea el negocio y las cuentas de prueba (salen en `functions-local/seed.js`).
- **Geinz Local - Detener**: apaga todo y GUARDA tus datos (trabajadores, cambios) en `.emulator-data`.
  Si cierras la ventana a la fuerza sin usar "Detener", pierdes los cambios de esa sesión.

Direcciones: sitio http://localhost:5000 · permisos http://localhost:5050 · emuladores http://localhost:4000

Para empezar de cero: apaga con "Detener", borra la carpeta `.emulator-data` y vuelve a "Iniciar".

(Los mismos pasos a mano: `npm run local`, `npm run seed`, `npm run reglas`.)

1. Abre el dashboard de prueba (la URL la imprime `npm run seed`) e inicia sesión con la cuenta del dueño.
2. En el editor de permisos mueve cosas y pulsa **Aplicar en local**: las reglas del emulador se recargan solas.
3. La cintilla naranja de abajo dice LOCAL. Si se pone **roja**, hubo accesos bloqueados por las reglas: haz clic para ver cuáles.

## Prueba automática
`npm run test:roles`  → 52 comprobaciones (login, permisos, cambios en vivo, fuerza bruta, administrador).

## Qué NO se toca
- `firestore.rules` y `firebase.json` (producción). Las reglas de prueba van en `firestore.local.rules`.
- `functions-local/` es una carpeta aparte: no se despliega sola.

## Para pasar a producción (más adelante, con calma)
1. Probar todo en local con trabajadores reales (los tuyos).
2. Copiar `functions-local/index.js` a tus funciones de producción y desplegar SOLO esas funciones.
3. Activar el inicio de sesión anónimo en Firebase Authentication (lo usan los paneles de mozo/producción/insumos).
4. Revisar `propietario_id` de cada negocio: debe tener solo a los dueños.
5. Desplegar los sitios nuevos y, al final, las reglas (guardando antes una copia de `firestore.rules`).
