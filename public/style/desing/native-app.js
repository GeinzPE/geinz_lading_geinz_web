// Bloquea menú contextual (clic derecho / mantener presionado) y arrastre de imágenes,
// excepto en campos de texto y elementos con clase .selectable
const permitido = (t) =>
  t.closest && t.closest("input, textarea, select, [contenteditable], .selectable");

document.addEventListener("contextmenu", (e) => {
  if (!permitido(e.target)) e.preventDefault();
});

document.addEventListener("dragstart", (e) => {
  if (e.target.tagName === "IMG" || e.target.tagName === "A") e.preventDefault();
});

document.addEventListener("selectstart", (e) => {
  if (!permitido(e.target)) e.preventDefault();
});