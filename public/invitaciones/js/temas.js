// Plantillas, tipografías, paletas y estilos de entrada.

export const TIPOS = {
  cumpleanos: { nombre: "Cumpleaños", emoji: "🎂" },
  infantil: { nombre: "Cumpleaños infantil", emoji: "🎈" },
  boda: { nombre: "Boda", emoji: "💍" },
  quince: { nombre: "Quinceañero", emoji: "👑" },
  babyshower: { nombre: "Baby shower", emoji: "🍼" },
  graduacion: { nombre: "Graduación", emoji: "🎓" },
  corporativo: { nombre: "Corporativo", emoji: "🥂" },
  otro: { nombre: "Celebración", emoji: "✨" },
};

export const FUENTES = [
  { id: "cormorant", nombre: "Cormorant", css: "'Cormorant Garamond', Georgia, serif", g: "Cormorant+Garamond:ital,wght@0,500;0,600;1,500", track: -0.01 },
  { id: "playfair", nombre: "Playfair", css: "'Playfair Display', Georgia, serif", g: "Playfair+Display:ital,wght@0,500;0,700;1,500", track: -0.02 },
  { id: "fraunces", nombre: "Fraunces", css: "'Fraunces', Georgia, serif", g: "Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,600;1,9..144,400", track: -0.03 },
  { id: "dmserif", nombre: "DM Serif", css: "'DM Serif Display', Georgia, serif", g: "DM+Serif+Display:ital@0;1", track: -0.02 },
  { id: "greatvibes", nombre: "Great Vibes", css: "'Great Vibes', cursive", g: "Great+Vibes", track: 0, script: true },
  { id: "fredoka", nombre: "Fredoka", css: "'Fredoka', system-ui, sans-serif", g: "Fredoka:wght@500;600;700", track: -0.01 },
  { id: "outfit", nombre: "Outfit", css: "'Outfit', system-ui, sans-serif", g: "Outfit:wght@300;500;700", track: -0.035 },
  { id: "italiana", nombre: "Italiana", css: "'Italiana', Georgia, serif", g: "Italiana", track: 0.02 },
];
export const fuente = (id) => FUENTES.find((f) => f.id === id) || FUENTES[0];

export function cargarFuente(id) {
  const f = fuente(id);
  const href = `https://fonts.googleapis.com/css2?family=${f.g}&display=swap`;
  if (!document.querySelector(`link[data-f="${f.id}"]`)) {
    const l = document.createElement("link");
    l.rel = "stylesheet"; l.href = href; l.dataset.f = f.id;
    document.head.appendChild(l);
  }
  return f;
}

export const PALETAS = [
  { id: "marfil", nombre: "Marfil y oro", fondo: "#f7f1e6", texto: "#2b2420", acento: "#a8843f" },
  { id: "noche", nombre: "Noche dorada", fondo: "#0e1322", texto: "#f1e9d8", acento: "#d6b26a" },
  { id: "rosa", nombre: "Rosa empolvado", fondo: "#fbedef", texto: "#4a2330", acento: "#c45c77" },
  { id: "salvia", nombre: "Salvia", fondo: "#eef1e7", texto: "#24332a", acento: "#5f8661" },
  { id: "confeti", nombre: "Confeti", fondo: "#fff7e8", texto: "#2a2759", acento: "#ff5f4a" },
  { id: "tinta", nombre: "Tinta", fondo: "#f3f1ec", texto: "#121212", acento: "#d6452b" },
  { id: "lavanda", nombre: "Lavanda", fondo: "#f1edfb", texto: "#2c2450", acento: "#7f62d3" },
  { id: "terracota", nombre: "Terracota", fondo: "#f6eadf", texto: "#3a2117", acento: "#bd5f37" },
];

export const ENTRADAS = [
  { id: "sobre", nombre: "Sobre", desc: "Se abre la solapa y sale la tarjeta" },
  { id: "sello", nombre: "Sello de cera", desc: "Se rompe el sello y se revela" },
  { id: "telon", nombre: "Telón", desc: "Se abren las cortinas" },
  { id: "fundido", nombre: "Suave", desc: "Aparece con calma" },
];

// Decoraciones SVG (currentColor = acento). Estáticas: nada de loops lentos.
const D = {
  marfil: `<svg viewBox="0 0 300 120" fill="none" stroke="currentColor" stroke-width="1"><path d="M10 60h110M180 60h110"/><path d="M150 38c-12 0-22 10-22 22s10 22 22 22 22-10 22-22-10-22-22-22Z"/><path d="M150 46l4 10 10 4-10 4-4 10-4-10-10-4 10-4Z" fill="currentColor" stroke="none"/><circle cx="120" cy="60" r="2.5" fill="currentColor"/><circle cx="180" cy="60" r="2.5" fill="currentColor"/></svg>`,
  noche: `<svg viewBox="0 0 300 120" fill="none" stroke="currentColor" stroke-width="1"><path d="M150 14v28M150 78v28M60 60h60M180 60h60"/><path d="M150 42l18 18-18 18-18-18Z"/><path d="M150 50l10 10-10 10-10-10Z" fill="currentColor"/><path d="M90 50l10 10-10 10M210 50l-10 10 10 10"/><circle cx="40" cy="24" r="1.4" fill="currentColor"/><circle cx="262" cy="96" r="1.4" fill="currentColor"/><circle cx="252" cy="20" r="1" fill="currentColor"/><circle cx="48" cy="98" r="1" fill="currentColor"/></svg>`,
  rosa: `<svg viewBox="0 0 300 120" fill="currentColor"><path d="M150 20l5 30 30 5-30 5-5 30-5-30-30-5 30-5Z"/><path d="M96 44l2.5 13 13 2.5-13 2.5-2.5 13-2.5-13-13-2.5 13-2.5Z" opacity=".6"/><path d="M206 60l2.5 13 13 2.5-13 2.5-2.5 13-2.5-13-13-2.5 13-2.5Z" opacity=".6"/><circle cx="62" cy="72" r="2" opacity=".5"/><circle cx="240" cy="40" r="2" opacity=".5"/></svg>`,
  salvia: `<svg viewBox="0 0 300 120" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"><path d="M40 90c40-10 70-30 110-30s70 20 110 30"/><path d="M80 80c-4-14 4-24 14-26-2 12-6 20-14 26ZM110 70c-2-14 8-22 18-22-4 12-8 18-18 22ZM190 70c2-14-8-22-18-22 4 12 8 18 18 22ZM220 80c4-14-4-24-14-26 2 12 6 20 14 26Z" fill="currentColor" fill-opacity=".18"/><circle cx="150" cy="56" r="5" fill="currentColor" fill-opacity=".3"/></svg>`,
  confeti: `<svg viewBox="0 0 300 120"><circle cx="40" cy="30" r="6" fill="#ffb703"/><rect x="80" y="70" width="12" height="12" rx="2" fill="#4cc9f0" transform="rotate(20 86 76)"/><path d="M140 20l10 18h-20Z" fill="#ff5f4a"/><circle cx="200" cy="84" r="7" fill="#8ac926"/><rect x="236" y="24" width="10" height="22" rx="5" fill="#b388eb" transform="rotate(-30 241 35)"/><circle cx="270" cy="90" r="4" fill="#ff5f4a"/><circle cx="20" cy="90" r="4" fill="#4cc9f0"/><path d="M110 100q10-12 20 0t20 0" stroke="#ffb703" stroke-width="4" fill="none" stroke-linecap="round"/></svg>`,
  tinta: `<svg viewBox="0 0 300 120" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M20 60h260"/><circle cx="150" cy="60" r="8" fill="currentColor"/></svg>`,
};

export const PLANTILLAS = [
  { id: "marfil", nombre: "Marfil", desc: "Clásica, papel y oro", fuente: "cormorant", paleta: "marfil", entrada: "sobre", deco: D.marfil },
  { id: "noche", nombre: "Gala", desc: "Oscura, art déco", fuente: "italiana", paleta: "noche", entrada: "telon", deco: D.noche },
  { id: "rosa", nombre: "Rosé", desc: "Romántica y brillante", fuente: "playfair", paleta: "rosa", entrada: "sello", deco: D.rosa },
  { id: "salvia", nombre: "Botánica", desc: "Natural y serena", fuente: "fraunces", paleta: "salvia", entrada: "sobre", deco: D.salvia },
  { id: "confeti", nombre: "Confeti", desc: "Alegre, para peques", fuente: "fredoka", paleta: "confeti", entrada: "telon", deco: D.confeti },
  { id: "tinta", nombre: "Editorial", desc: "Tipográfica, de revista", fuente: "outfit", paleta: "tinta", entrada: "fundido", deco: D.tinta },
];
export const plantilla = (id) => PLANTILLAS.find((p) => p.id === id) || PLANTILLAS[0];

// Luminancia aproximada para saber si el fondo es oscuro.
export function esOscuro(hex) {
  const h = (hex || "#fff").replace("#", "");
  const n = parseInt(h.length === 3 ? h.replace(/./g, "$&$&") : h, 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 < 0.5;
}
