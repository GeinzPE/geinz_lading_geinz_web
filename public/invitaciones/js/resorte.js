// Resorte físico con los dos parámetros de Apple: damping (amortiguación) y response (segundos).
// damping 1 = sin rebote; < 1 rebota. Sin duración fija: se asienta cuando la física lo dice.
// Siempre parte del valor actual, así que se puede interrumpir y redirigir sin saltos.
export const reducido = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function resorte({ desde = 0, hasta = 1, velocidad = 0, damping = 1, response = 0.4, alCambiar, alTerminar }) {
  const k = Math.pow((2 * Math.PI) / response, 2);
  const c = (4 * Math.PI * damping) / response;
  let x = desde, v = velocidad, objetivo = hasta, ultimo = performance.now(), raf = 0, vivo = true;
  let fin;
  const listo = new Promise((ok) => (fin = ok));

  function paso(t) {
    let dt = Math.min(0.064, (t - ultimo) / 1000);
    ultimo = t;
    const h = 1 / 240;
    while (dt > 0) { // semi-implícito, sub-pasos estables
      const s = Math.min(h, dt);
      v += (-k * (x - objetivo) - c * v) * s;
      x += v * s;
      dt -= s;
    }
    if (Math.abs(v) < 0.001 && Math.abs(x - objetivo) < 0.0005) {
      x = objetivo; alCambiar?.(x); vivo = false; alTerminar?.(); fin(); return;
    }
    alCambiar?.(x);
    raf = requestAnimationFrame(paso);
  }
  if (reducido()) { x = objetivo; alCambiar?.(x); vivo = false; alTerminar?.(); fin(); }
  else raf = requestAnimationFrame(paso);

  return {
    listo,
    get valor() { return x; },
    redirigir(nuevo) { objetivo = nuevo; if (!vivo) { vivo = true; ultimo = performance.now(); raf = requestAnimationFrame(paso); } },
    parar() { cancelAnimationFrame(raf); vivo = false; fin(); },
  };
}

export const mezcla = (a, b, t) => a + (b - a) * t;
export const espera = (ms) => new Promise((r) => setTimeout(r, ms));
