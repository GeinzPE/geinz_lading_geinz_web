// Tres invitaciones de demostración. Funcionan siempre en i.html?id=demo-... (no necesitan Firestore)
// y el panel puede copiarlas a tu cuenta con "Cargar ejemplos".
const svg = (s) => "data:image/svg+xml," + encodeURIComponent(s);
// Stickers de ejemplo (dibujados en SVG): se asoman por los bordes al hacer scroll.
const ST = {
  globo: svg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 300"><path d="M100 196c4 30-18 44-6 70s-10 30-4 34" fill="none" stroke="#7a6a8a" stroke-width="3" stroke-linecap="round"/><ellipse cx="100" cy="96" rx="78" ry="92" fill="#ff5f4a"/><path d="M92 186h16l-8 14z" fill="#e2412e"/><ellipse cx="72" cy="58" rx="16" ry="26" fill="#fff" opacity=".45" transform="rotate(-24 72 58)"/></svg>`),
  regalo: svg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 220"><rect x="24" y="92" width="172" height="112" rx="14" fill="#4cc9f0"/><rect x="14" y="66" width="192" height="40" rx="12" fill="#3bb4dc"/><rect x="98" y="66" width="24" height="138" fill="#ffd166"/><path d="M110 66c-30-40-74-30-62-6 8 16 42 10 62 6Zm0 0c30-40 74-30 62-6-8 16-42 10-62 6Z" fill="#ffb703" stroke="#e09a00" stroke-width="3"/><circle cx="62" cy="150" r="7" fill="#fff" opacity=".6"/><circle cx="160" cy="132" r="5" fill="#fff" opacity=".6"/></svg>`),
  estrella: svg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 220"><path d="M110 14l26 58 62 7-46 42 13 62-55-32-55 32 13-62-46-42 62-7z" fill="#ffd166" stroke="#f4a900" stroke-width="6" stroke-linejoin="round"/><circle cx="90" cy="108" r="7" fill="#2a2759"/><circle cx="130" cy="108" r="7" fill="#2a2759"/><path d="M94 128q16 14 32 0" fill="none" stroke="#2a2759" stroke-width="5" stroke-linecap="round"/><circle cx="78" cy="124" r="8" fill="#ff8fab" opacity=".7"/><circle cx="142" cy="124" r="8" fill="#ff8fab" opacity=".7"/></svg>`),
  gorro: svg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 240"><path d="M100 30 26 214h148z" fill="#b388eb"/><path d="M100 30 26 214h148z" fill="none" stroke="#8f63d6" stroke-width="4" stroke-linejoin="round"/><path d="M68 110l64 10M50 156l100 14M38 196l124 12" stroke="#ffd166" stroke-width="12" stroke-linecap="round"/><circle cx="100" cy="28" r="20" fill="#ff5f4a"/><ellipse cx="100" cy="214" rx="78" ry="12" fill="#8f63d6"/></svg>`),
  torta: svg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 230"><rect x="34" y="110" width="152" height="96" rx="14" fill="#ffafcc"/><path d="M34 132q19 18 38 0t38 0 38 0 38 0v-8a14 14 0 0 0-14-14H48a14 14 0 0 0-14 14z" fill="#fff"/><rect x="20" y="200" width="180" height="16" rx="8" fill="#e7c6a0"/><rect x="104" y="60" width="12" height="50" rx="4" fill="#4cc9f0"/><path d="M110 22c12 16 10 28 0 34-10-6-12-18 0-34Z" fill="#ffb703"/><circle cx="66" cy="168" r="6" fill="#ff5f4a"/><circle cx="110" cy="176" r="6" fill="#8ac926"/><circle cx="154" cy="166" r="6" fill="#4cc9f0"/></svg>`),
  corona: svg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 190"><path d="M24 150 12 44l62 50 46-74 46 74 62-50-12 106z" fill="#f1c76b" stroke="#c99a35" stroke-width="5" stroke-linejoin="round"/><rect x="22" y="146" width="196" height="26" rx="8" fill="#e2b04f" stroke="#c99a35" stroke-width="4"/><circle cx="120" cy="104" r="14" fill="#c45c77"/><circle cx="66" cy="120" r="9" fill="#f7a8bd"/><circle cx="174" cy="120" r="9" fill="#f7a8bd"/><circle cx="12" cy="44" r="10" fill="#f1c76b"/><circle cx="120" cy="20" r="11" fill="#f1c76b"/><circle cx="228" cy="44" r="10" fill="#f1c76b"/></svg>`),
  brillo: svg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><path d="M100 10c6 50 40 84 90 90-50 6-84 40-90 90-6-50-40-84-90-90 50-6 84-40 90-90Z" fill="#e88aa3"/><path d="M160 20c3 18 12 27 30 30-18 3-27 12-30 30-3-18-12-27-30-30 18-3 27-12 30-30Z" fill="#f1c76b"/><path d="M38 140c2 12 8 18 20 20-12 2-18 8-20 20-2-12-8-18-20-20 12-2 18-8 20-20Z" fill="#f1c76b"/></svg>`),
};

export const DEMOS = [
  {
    id: "demo-infantil", ownerUid: "demo", cliente: "Familia Quispe (demo)", tipo: "infantil",
    titulo: "Mateo cumple 5", subtitulo: "¡Gran fiesta en la selva!", anfitriones: "Carla y Jorge, papás de Mateo",
    fecha: "2027-02-20T16:00", duracionHoras: 4,
    lugar: "Salón Kids Park", direccion: "Av. Primavera 1450, Santiago de Surco, Lima", mapa: "",
    mensaje: "Habrá juegos, torta, piñata y muchas sorpresas. ¡Ven a celebrar con Mateo y sus amigos de la selva!",
    vestimenta: "Ropa cómoda y, si quieres, algo de animalito 🦁", notas: "Por favor, confirma antes del 15 de febrero. Habrá zona para papás con café.",
    whatsapp: "51987654321", portada: "", galeria: [], musica: "builtin:fiesta", musicaNombre: "", musicaAlAbrir: true, sonidoApertura: true, zona: "America/Lima",
    stickers: [ST.globo, ST.regalo, ST.estrella, ST.gorro, ST.torta, ST.globo],
    plantilla: "confeti", fuente: "fredoka", colores: { fondo: "#fff7e8", texto: "#2a2759", acento: "#ff5f4a" }, entrada: "telon",
    cronograma: [
      { hora: "16:00", titulo: "Llegada y juegos", detalle: "Inflables y pintacaritas" },
      { hora: "17:00", titulo: "Show de títeres", detalle: "Los amigos de la selva" },
      { hora: "18:00", titulo: "Piñata", detalle: "¡Con sorpresas para todos!" },
      { hora: "18:30", titulo: "Torta y feliz cumpleaños", detalle: "" },
      { hora: "19:30", titulo: "Bolsitas y despedida", detalle: "" },
    ],
  },
  {
    id: "demo-boda", ownerUid: "demo", cliente: "Ana & Luis (demo)", tipo: "boda",
    titulo: "Ana & Luis", subtitulo: "Nos casamos", anfitriones: "Con la bendición de nuestras familias Ramírez Soto y Medina Vela",
    fecha: "2027-04-17T17:30", duracionHoras: 8,
    lugar: "Hacienda Los Ficus", direccion: "Km 32 Antigua Panamericana Sur, Lurín, Lima", mapa: "",
    mensaje: "Hay momentos que merecen ser compartidos con las personas que más queremos. Será un honor tenerte a nuestro lado el día en que unimos nuestras vidas.",
    vestimenta: "Formal de etiqueta · Evitar el color blanco", notas: "Celebración solo para adultos. Habrá movilidad desde el Óvalo de Lurín a las 16:30.",
    whatsapp: "51987654321", portada: "", galeria: [], musica: "builtin:caja", musicaNombre: "", musicaAlAbrir: true, sonidoApertura: true, zona: "America/Lima",
    stickers: [],
    plantilla: "marfil", fuente: "cormorant", colores: { fondo: "#f7f1e6", texto: "#2b2420", acento: "#a8843f" }, entrada: "sobre",
    cronograma: [
      { hora: "17:30", titulo: "Ceremonia", detalle: "En el jardín de los ficus" },
      { hora: "18:30", titulo: "Cóctel de bienvenida", detalle: "Música en vivo" },
      { hora: "20:00", titulo: "Cena", detalle: "" },
      { hora: "21:30", titulo: "Primer baile", detalle: "" },
      { hora: "22:00", titulo: "¡Fiesta!", detalle: "Hasta que el cuerpo aguante" },
    ],
  },
  {
    id: "demo-quince", ownerUid: "demo", cliente: "Valentina (demo)", tipo: "quince",
    titulo: "Valentina", subtitulo: "Mis XV años", anfitriones: "Mis padres Rosa Huamán y Carlos Paredes",
    fecha: "2027-06-12T20:00", duracionHoras: 7,
    lugar: "Centro de Convenciones Miraflores", direccion: "Calle Los Pinos 320, Miraflores, Lima", mapa: "",
    mensaje: "Hay sueños que se hacen realidad y momentos que quiero vivir junto a las personas que quiero. Acompáñame en la noche más especial de mis quince años.",
    vestimenta: "Elegante · Tonos pastel bienvenidos", notas: "Lluvia de sobres. Tu presencia es mi mejor regalo.",
    whatsapp: "51987654321", portada: "", galeria: [], musica: "builtin:caja", musicaNombre: "", musicaAlAbrir: true, sonidoApertura: true, zona: "America/Lima",
    stickers: [ST.corona, ST.brillo, ST.brillo],
    plantilla: "rosa", fuente: "playfair", colores: { fondo: "#fbedef", texto: "#4a2330", acento: "#c45c77" }, entrada: "sello",
    cronograma: [
      { hora: "20:00", titulo: "Recepción", detalle: "" },
      { hora: "20:45", titulo: "Entrada de la quinceañera", detalle: "" },
      { hora: "21:00", titulo: "Vals", detalle: "Con papá y los chambelanes" },
      { hora: "22:00", titulo: "Cena", detalle: "" },
      { hora: "23:00", titulo: "Hora loca", detalle: "" },
    ],
  },
];
