# Invitaciones digitales Geinz

Todo es HTML, CSS y JavaScript puro, con módulos ES y el SDK de Firebase por CDN. No hay npm, build ni bundlers.

```
invitaciones/
  i.html          página pública: i.html?id=XXXX&g=Nombre&p=2
  admin.html      panel (Firebase Auth, correo y contraseña)
  css/            invitacion.css · admin.css
  js/nucleo.js    config de Firebase, datos, imágenes y modo demo
  js/temas.js     6 plantillas, 8 fuentes, paletas y entradas
  js/resorte.js   animaciones con física de resorte
  js/musica.js    3 melodías incluidas (generadas en el navegador) y la campanita de apertura
  js/demo.js      3 invitaciones de ejemplo
  img/og.png      imagen genérica para la vista previa de WhatsApp
```

## Cómo correrlo en local

Desde `GeinzHosting/public`, con cualquiera de estas opciones:

```powershell
python -m http.server 5088
```
```powershell
npx serve .
```
```powershell
firebase serve --only hosting
```

Luego abre:
- `http://localhost:5088/invitaciones/admin.html`: el panel. Entra con un usuario de **Authentication → Correo/contraseña** de tu proyecto `geinzworkapp`.
- `http://localhost:5088/invitaciones/admin.html?demo`: el panel **sin cuenta**. Los datos se guardan en tu navegador (localStorage). Para volver al modo real usa `?real` o pulsa "Salir".
- `http://localhost:5088/invitaciones/i.html?id=demo-boda&g=María`: los ejemplos `demo-boda`, `demo-quince` y `demo-infantil` abren siempre, aunque no estén en Firestore.

En modo real, **Cargar ejemplos** copia las 3 demos a tu cuenta con IDs nuevos.

## Datos en Firestore

| Ruta | Contenido | Quién lee |
|---|---|---|
| `invitaciones/{id}` | Datos públicos de la invitación (incluye `ownerUid`) | Cualquiera |
| `invitaciones/{id}/rsvp/{auto}` | Confirmaciones que llegan desde la invitación | El dueño |
| `invitaciones_privado/{id}` | Lista de invitados (nombres y celulares) | Solo con sesión |

Imágenes: se reducen en el navegador (canvas, máx. 1000 px, WebP) y se suben a Storage en `invitaciones/{uid}/{id}/`. Si Storage falla, se guardan dentro del documento como WebP de menos de 150 KB. Firestore permite hasta 1 MB por documento, así que en ese caso usa pocas fotos en la galería.

## Reglas recomendadas

Pega esto en `firestore.rules`, **dentro de** `match /databases/{database}/documents { … }` y **antes** del bloque general `match /{document=**}`:

```
// ── Invitaciones digitales ──
match /invitaciones/{id} {
  allow read: if true;
  allow create: if request.auth != null && request.resource.data.ownerUid == request.auth.uid;
  allow update, delete: if request.auth != null && resource.data.ownerUid == request.auth.uid;

  match /rsvp/{r} {
    allow create: if request.resource.data.keys().hasOnly(['nombre','personas','asiste','fecha'])
                  && request.resource.data.nombre is string && request.resource.data.nombre.size() <= 80;
    allow read, delete: if request.auth != null
                  && get(/databases/$(database)/documents/invitaciones/$(id)).data.ownerUid == request.auth.uid;
    allow update: if false;
  }
}
match /invitaciones_privado/{id} {
  allow read, write: if request.auth != null
    && (resource == null || resource.data.ownerUid == request.auth.uid);
}
```

> **Ojo:** en Firestore, las reglas se suman. Tu bloque general actual (`match /{document=**}`) deja **leer y crear a cualquiera** en toda la base. Mientras exista, también se aplica aquí: la lista de invitados se podría leer sin sesión. Para cerrarla del todo, en la fase 2 excluye estas colecciones del bloque general.

Storage: tu regla general (`allow write: if request.auth != null`, 15 MB) ya sirve. Si quieres una regla propia:

```
match /invitaciones/{uid}/{allPaths=**} {
  allow read: if true;
  allow write: if request.auth != null && request.auth.uid == uid
    && (request.resource == null || request.resource.size < 12 * 1024 * 1024);
}
```

Publica las reglas:

```powershell
firebase deploy --only firestore:rules,storage
```

## Publicar

La carpeta ya está dentro de `public/`, así que basta con:

```powershell
firebase deploy --only hosting
```

Queda en `https://TU-DOMINIO/invitaciones/admin` y `https://TU-DOMINIO/invitaciones/i?id=…`. Como `cleanUrls` está activado, Firebase quita el `.html` de la dirección y mantiene los parámetros.

Antes de publicar, cambia en `i.html` la etiqueta `og:image` por la URL completa, por ejemplo `https://geinztech.com/invitaciones/img/og.png`. WhatsApp no acepta rutas relativas.

## Vista previa en WhatsApp por invitación (pendiente)

WhatsApp no ejecuta JavaScript. Por eso, la tarjeta que muestra al pegar el enlace usa las etiquetas Open Graph **genéricas** de `i.html` y se ve igual para todas las invitaciones. Para mostrar el título, la fecha y la portada de cada una hace falta una **Cloud Function** (como tu `perfilShare`) que:

1. responda en una ruta como `/inv/{id}` (rewrite en `firebase.json`);
2. lea `invitaciones/{id}` con el Admin SDK;
3. devuelva `i.html` con `og:title`, `og:description` y `og:image` de esa invitación.

Esta parte no está implementada.

## Notas

- **PC y celular son dos diseños distintos.** En el celular hay una sola columna con una barra inferior. Desde 960 px de ancho, la portada, el título, la cuenta regresiva y el botón de confirmar quedan fijos a la izquierda, y el resto va en tarjetas a la derecha. En el panel puedes ver los dos con 📱 / 🖥️.
- **Música:** puedes elegir *Caja musical*, *Fiesta* o *Neón*, que vienen incluidas, se generan en el navegador y no tienen derechos de autor. También puedes usar un mp3 propio. La música empieza cuando el invitado toca "Abrir", que el navegador acepta como un toque del usuario y no como reproducción automática. Se puede pausar con ▶ y se detiene si el invitado cambia de pestaña.
- **Stickers que se asoman:** hasta 8 imágenes, mejor en PNG transparente, que salen por los bordes de la pantalla al hacer scroll. Se reducen a 600 px.
- **Al calendario:** ofrece Google Calendar, Calendario de Apple (.ics; en iPhone se abre directo), Outlook y un archivo .ics. La hora se calcula con la zona horaria del evento (`zona`, por defecto la del panel, normalmente `America/Lima`), así que funciona aunque el invitado esté en otro país.
- **Cómo llegar:** ofrece Google Maps (o tu enlace propio), Waze, Mapas de Apple en iPhone y Mac, y la opción de copiar la dirección.
- Las animaciones respetan `prefers-reduced-motion` (pasan a fundidos cortos), `prefers-reduced-transparency` y `prefers-contrast`.
- En la lista de invitados, si escribes un celular peruano de 9 dígitos, se le añade el código `51` automáticamente.
- El modo demo guarda sus datos en `localStorage` con la clave `geinz_inv_demo_v2`.
