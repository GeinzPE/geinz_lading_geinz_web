// Carta de ejemplo: se usa en modo demo (?demo) y como punto de partida del panel.
const u = (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=800&q=70`;

export const CARTA_DEMO = {
  slug: "demo",
  ownerUid: "demo",
  nombre: "Brasa & Co.",
  descripcion: "Hamburguesas a la parrilla y pollo a la brasa, hechos al momento.",
  logo: u("photo-1571091718767-18b5b1457add"),
  portada: u("photo-1555396273-367ea4eb4db5"),
  color: "#ff6a2b",
  whatsapp: "51999888777",
  moneda: "S/",
  horario: "Lun a dom · 12:00 – 23:00",
  direccion: "Av. Larco 345, Miraflores",
  entrega: { delivery: true, recojo: true, mesa: true },
  costoDelivery: 5,
  pagos: ["Yape", "Plin", "Efectivo", "Tarjeta"],
  activa: true,
  categorias: [
    { id: "c1", nombre: "Hamburguesas" },
    { id: "c2", nombre: "Pollo a la brasa" },
    { id: "c3", nombre: "Acompañamientos" },
    { id: "c4", nombre: "Bebidas" },
    { id: "c5", nombre: "Postres" },
  ],
  banners: [
    { id: "b1", imagen: u("photo-1550547660-d9450f859349"), titulo: "2x1 en Smash Doble", texto: "Todos los martes, solo por delivery", productoId: "p2", activo: true },
    { id: "b2", imagen: u("photo-1598103442097-8b74394b95c6"), titulo: "Pollo entero", texto: "Con papas y ensalada para 4", productoId: "p5", activo: true },
    { id: "b3", imagen: u("photo-1555396273-367ea4eb4db5"), titulo: "Abrimos el domingo", texto: "De 12 m. a 10 p. m.", productoId: "", activo: true },
  ],
  productos: [
    {
      id: "p1", categoriaId: "c1", destacado: true, disponible: true,
      nombre: "Clásica Brasa",
      descripcion: "Carne de res 150 g, queso cheddar, lechuga, tomate y salsa de la casa.",
      precio: 18, imagen: u("photo-1568901346375-23c9450c58cd"),
      grupos: [
        { id: "g1", nombre: "Tamaño", tipo: "unico", obligatorio: true, max: 1, opciones: [
          { id: "o1", nombre: "Simple", precio: 0 },
          { id: "o2", nombre: "Doble carne", precio: 6 },
          { id: "o3", nombre: "Triple carne", precio: 11 },
        ] },
        { id: "g2", nombre: "Extras", tipo: "multiple", obligatorio: false, max: 4, opciones: [
          { id: "o4", nombre: "Tocino", precio: 3 },
          { id: "o5", nombre: "Huevo frito", precio: 2 },
          { id: "o6", nombre: "Queso extra", precio: 2.5 },
          { id: "o7", nombre: "Plátano frito", precio: 2 },
        ] },
        { id: "g3", nombre: "Cremas", tipo: "multiple", obligatorio: false, max: 3, opciones: [
          { id: "o8", nombre: "Mayonesa", precio: 0 },
          { id: "o9", nombre: "Ají de la casa", precio: 0 },
          { id: "o10", nombre: "Golf", precio: 0 },
          { id: "o11", nombre: "Tártara", precio: 0 },
        ] },
      ],
    },
    {
      id: "p2", categoriaId: "c1", destacado: true, disponible: true,
      nombre: "Smash Doble",
      descripcion: "Dos carnes smash crocantes, doble cheddar, cebolla caramelizada y pepinillos.",
      precio: 24, imagen: u("photo-1550547660-d9450f859349"),
      grupos: [
        { id: "g4", nombre: "Acompáñala con", tipo: "unico", obligatorio: false, max: 1, opciones: [
          { id: "o12", nombre: "Papas fritas", precio: 5 },
          { id: "o13", nombre: "Camotes fritos", precio: 6 },
        ] },
      ],
    },
    {
      id: "p3", categoriaId: "c1", disponible: true,
      nombre: "Crispy Chicken",
      descripcion: "Pechuga apanada crocante, coleslaw y salsa picante de rocoto.",
      precio: 20, imagen: u("photo-1606755962773-d324e0a13086"), grupos: [],
    },
    {
      id: "p4", categoriaId: "c2", destacado: true, disponible: true,
      nombre: "1/4 de pollo a la brasa",
      descripcion: "Con papas fritas, ensalada fresca y cremas.",
      precio: 19, imagen: u("photo-1598103442097-8b74394b95c6"),
      grupos: [
        { id: "g5", nombre: "Presa", tipo: "unico", obligatorio: true, max: 1, opciones: [
          { id: "o14", nombre: "Pecho", precio: 0 },
          { id: "o15", nombre: "Pierna", precio: 0 },
        ] },
      ],
    },
    {
      id: "p5", categoriaId: "c2", disponible: true,
      nombre: "Pollo entero",
      descripcion: "Pollo a la brasa entero, papas familiares y ensalada. Para 4 personas.",
      precio: 62, imagen: u("photo-1532550907401-a500c9a57435"),
      grupos: [
        { id: "g6", nombre: "Bebida", tipo: "unico", obligatorio: true, max: 1, opciones: [
          { id: "o16", nombre: "Inca Kola 1.5 L", precio: 0 },
          { id: "o17", nombre: "Coca-Cola 1.5 L", precio: 0 },
          { id: "o18", nombre: "Chicha morada 1 L", precio: 3 },
        ] },
      ],
    },
    {
      id: "p6", categoriaId: "c3", disponible: true,
      nombre: "Papas fritas", descripcion: "Papas nativas crocantes con sal de maras.",
      precio: 8, imagen: u("photo-1573080496219-bb080dd4f877"), grupos: [],
    },
    {
      id: "p7", categoriaId: "c3", disponible: false,
      nombre: "Aros de cebolla", descripcion: "Apanados en cerveza, con salsa BBQ.",
      precio: 10, imagen: u("photo-1639024471283-03518883512d"), grupos: [],
    },
    {
      id: "p8", categoriaId: "c4", disponible: true,
      nombre: "Limonada frozen", descripcion: "Limón de Chulucanas, hierbabuena y hielo frappé.",
      precio: 9, imagen: u("photo-1621263764928-df1444c5e859"),
      grupos: [
        { id: "g7", nombre: "Tamaño", tipo: "unico", obligatorio: true, max: 1, opciones: [
          { id: "o19", nombre: "Vaso", precio: 0 },
          { id: "o20", nombre: "Jarra 1 L", precio: 9 },
        ] },
      ],
    },
    {
      id: "p9", categoriaId: "c4", disponible: true,
      nombre: "Gaseosa personal", descripcion: "500 ml, bien helada.",
      precio: 5, imagen: u("photo-1622483767028-3f66f32aef97"),
      grupos: [
        { id: "g8", nombre: "Sabor", tipo: "unico", obligatorio: true, max: 1, opciones: [
          { id: "o21", nombre: "Inca Kola", precio: 0 },
          { id: "o22", nombre: "Coca-Cola", precio: 0 },
          { id: "o23", nombre: "Sprite", precio: 0 },
        ] },
      ],
    },
    {
      id: "p10", categoriaId: "c5", disponible: true,
      nombre: "Brownie con helado", descripcion: "Brownie tibio de chocolate con helado de vainilla.",
      precio: 12, imagen: u("photo-1606313564200-e75d5e30476c"), grupos: [],
    },
  ],
};
