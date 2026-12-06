# Cambios en `functions/manifest.js` (modo cliente)

Solo cambia el bloque **MODO CLIENTE (original)** de `exports.manifest`.
El modo panel y `appIcon` quedan igual.

## Reemplaza desde `// ───────── MODO CLIENTE (original) ─────────` hasta el `);` de `res.send(...)` por esto:

```js
      // ───────── MODO CLIENTE ─────────
      // Cada negocio es SU propia app: id, nombre, inicio y alcance únicos.
      // Lo único compartido entre negocios es la sesión (Firebase Auth);
      // puntos, pedidos y tarjeta se leen por negocio desde Firestore.
      const host = hostOriginal(req);
      const base = propio ? "" : `/perfil/${encodeURIComponent(alias)}`;
      const q = propio
        ? `h=${encodeURIComponent(host)}` // la caché del CDN separa cada dominio
        : alias
          ? `a=${encodeURIComponent(alias)}`
          : paramsTienda(t);
      const icon = (size, m) =>
        `/api/icon?${[q, `s=${size}`, m ? "m=1" : "", `v=${ICON_VERSION}`]
          .filter(Boolean)
          .join("&")}`;

      // Nombre corto: antes se cortaba a 12 letras y dos sucursales
      // ("Chifa Central Barranca" / "Chifa Central Huacho") quedaban iguales
      // ("Chifa Centra"); Android las tomaba por la misma app y pedía
      // juntarlas o renombrarlas. El sistema ya recorta el texto si no entra.
      const corto = nombre.length <= 24 ? nombre : nombre.slice(0, 24).trim();

      res.set("Cache-Control", "public, max-age=300, s-maxage=3600");
      res.send(
        JSON.stringify({
          // id fijo por negocio (no cambia aunque cambie el alias o el dominio)
          id: propio ? "/" : base,
          name: nombre,
          short_name: corto,
          description: `${nombre} en Geinz: carta, pedidos y tu tarjeta de puntos.`,
          start_url: propio ? "/?source=pwa" : `${base}?source=pwa`,
          scope: propio ? "/" : base,
          display: "standalone",
          lang: "es",
          prefer_related_applications: false,
          background_color: color,
          theme_color: color,
          icons: logo
            ? [
                { src: icon(192), sizes: "192x192", type: "image/png", purpose: "any" },
                { src: icon(512), sizes: "512x512", type: "image/png", purpose: "any" },
                { src: icon(192, 1), sizes: "192x192", type: "image/png", purpose: "maskable" },
                { src: icon(512, 1), sizes: "512x512", type: "image/png", purpose: "maskable" },
              ]
            : [],
        }),
      );
```

## Y sube `ICON_VERSION` a `"5"` (arriba del archivo)

Así el CDN no sirve los íconos viejos.

## Después

```
firebase deploy --only functions:manifest,functions:appIcon
```

y sube `perfil.html` y `js/share/perfil_negocio_v2.js` (hosting).

> Quien ya instaló el acceso directo viejo: que lo borre y lo vuelva a
> instalar una vez, para que Android tome el nombre y el ícono nuevos.
