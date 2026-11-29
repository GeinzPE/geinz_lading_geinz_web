/* Cada módulo declara su propio .css con importarCss(import.meta.url, "./x.css").
   La descarga empieza al importar el módulo; el <style> se inserta en el mismo
   momento y orden que antes, así la cascada no cambia. */
const pendientes = [];

export function importarCss(base, ruta) {
  const url = new URL(ruta, base);
  let texto = "";
  pendientes.push(
    fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.text();
      })
      .then((t) => {
        texto = t;
      })
      .catch((e) => console.error("No se pudo cargar el CSS:", url.href, e)),
  );
  return () => texto;
}

export const cssListo = () => Promise.all(pendientes);
