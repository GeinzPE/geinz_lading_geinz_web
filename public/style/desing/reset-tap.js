// Quita el foco después de tocar un botón, para que no quede ningún resaltado
document.addEventListener("pointerup", (e) => {
  const el = e.target.closest("button, a, [role='button'], input[type='button'], input[type='submit']");
  if (el && e.pointerType !== "keyboard") {
    setTimeout(() => el.blur(), 0);
  }
});