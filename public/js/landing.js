/* =========================================================
   GEINZ — Landing v3 · interacciones
   Respuesta al presionar, resortes interrumpibles, contenido por rubro
   ========================================================= */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;
  var WA = 'https://wa.me/51958120920?text=';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function soles(n) { return 'S/ ' + Number(n).toLocaleString('es-PE', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }); }

  /* ---------- Resorte (respuesta + amortiguación, como en iOS) ----------
     Arranca siempre desde el valor actual y conserva la velocidad: se puede
     interrumpir y redirigir en cualquier momento sin saltos. */
  function Spring(value, opts) {
    opts = opts || {};
    this.x = value; this.v = 0; this.target = value;
    this.set(opts.response || .4, opts.damping == null ? 1 : opts.damping);
    this.onUpdate = opts.onUpdate || function () { };
    this.raf = null; this.last = 0;
  }
  Spring.prototype.set = function (response, damping) {
    var w = 2 * Math.PI / response;
    this.k = w * w; this.c = 2 * damping * w;
  };
  Spring.prototype.to = function (target, velocity) {
    this.target = target;
    if (velocity != null) this.v = velocity;
    if (reduce) { this.x = target; this.v = 0; this.onUpdate(this.x); return; }
    if (!this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame(this.tick.bind(this)); }
  };
  Spring.prototype.jump = function (x) { this.x = x; this.target = x; this.v = 0; this.onUpdate(x); };
  Spring.prototype.tick = function (now) {
    var dt = Math.min(.064, (now - this.last) / 1000); this.last = now;
    var steps = Math.max(1, Math.ceil(dt / .004)), h = dt / steps;
    for (var i = 0; i < steps; i++) {
      var a = -this.k * (this.x - this.target) - this.c * this.v;
      this.v += a * h; this.x += this.v * h;
    }
    this.onUpdate(this.x);
    if (Math.abs(this.v) < .001 && Math.abs(this.x - this.target) < .001) {
      this.x = this.target; this.v = 0; this.onUpdate(this.x); this.raf = null; return;
    }
    this.raf = requestAnimationFrame(this.tick.bind(this));
  };

  /* ---------- 1. Respuesta al presionar (en pointerdown, no al soltar) ---------- */
  var PRESS = '.btn, .press, .wnav, .dest button, .pub-btn, .seg button, .opt-btn, .mod, .tbl, .vchip, .dtab, .branch, .pl-switch button, .faq summary, .cdot';
  document.addEventListener('pointerdown', function (e) {
    var el = e.target.closest(PRESS); if (!el) return;
    el.classList.add('is-pressed');
    var off = function () {
      el.classList.remove('is-pressed');
      window.removeEventListener('pointerup', off); window.removeEventListener('pointercancel', off);
    };
    window.addEventListener('pointerup', off); window.addEventListener('pointercancel', off);
  }, { passive: true });
  document.addEventListener('pointerleave', function (e) {
    if (e.target && e.target.classList && e.target.classList.contains('is-pressed')) e.target.classList.remove('is-pressed');
  }, true);

  /* Brillo que sigue al mouse en tarjetas de vidrio */
  if (finePointer) {
    document.addEventListener('pointermove', function (e) {
      var c = e.target.closest && e.target.closest('.spot'); if (!c) return;
      var r = c.getBoundingClientRect();
      c.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      c.style.setProperty('--my', (e.clientY - r.top) + 'px');
    }, { passive: true });
  }

  /* ---------- 2. Aparición al hacer scroll ---------- */
  var rvIO = 'IntersectionObserver' in window ? new IntersectionObserver(function (en) {
    en.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add('in'); rvIO.unobserve(x.target); } });
  }, { threshold: .12, rootMargin: '0px 0px -6% 0px' }) : null;
  function observeRv(root) { $$('.rv:not(.in)', root).forEach(function (el) { rvIO ? rvIO.observe(el) : el.classList.add('in'); }); }

  /* ---------- 3. Navegación ---------- */
  (function () {
    var shell = $('#navShell'), burger = $('#burger'), menu = $('#mobileMenu'), mbar = $('#mbar');
    var hero = $('.hero');
    function onScroll() {
      var y = window.scrollY;
      shell.classList.toggle('scrolled', y > 10);
      if (mbar && hero) mbar.classList.toggle('show', y > hero.offsetHeight * .8 && y < document.body.scrollHeight - innerHeight - 400);
    }
    addEventListener('scroll', onScroll, { passive: true }); onScroll();
    function setMenu(open) {
      menu.classList.toggle('open', open);
      burger.setAttribute('aria-expanded', open ? 'true' : 'false');
      burger.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
    }
    burger.addEventListener('click', function () { setMenu(!menu.classList.contains('open')); });
    menu.addEventListener('click', function (e) { if (e.target.closest('a,button')) setMenu(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setMenu(false); });
    document.addEventListener('click', function (e) { if (!e.target.closest('#mobileMenu,#burger')) setMenu(false); });

    // enlace activo según la sección visible
    var links = $$('.nav-links a');
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (en) {
        en.forEach(function (x) {
          if (!x.isIntersecting) return;
          links.forEach(function (a) { a.classList.toggle('on', a.getAttribute('href') === '#' + x.target.id); });
        });
      }, { rootMargin: '-45% 0px -50% 0px' });
      links.forEach(function (a) { var s = $(a.getAttribute('href')); if (s) io.observe(s); });
    }
  })();

  /* ---------- 4. Palabra que rota en el titular ---------- */
  (function () {
    var box = $('#rotWord'); if (!box || reduce) return;
    var words = ['ordena.', 'cobra.', 'cuadra.', 'entrega.'], i = 0;
    setInterval(function () {
      if (document.hidden) return;
      var cur = box.querySelector('span');
      cur.classList.add('out');
      setTimeout(function () {
        i = (i + 1) % words.length;
        cur.textContent = words[i];
        cur.classList.remove('out'); cur.classList.add('pre');
        void cur.offsetWidth;
        cur.classList.remove('pre');
      }, 380);
    }, 3200);
  })();

  /* ---------- 5. Escena del hero: llegan pedidos en vivo ---------- */
  (function () {
    var scene = $('#heroScene'); if (!scene) return;
    var notif = $('#heroNotif'), ntxt = $('#heroNotifTxt'), cart = $('#heroCart');
    var pend = $('#colPend'), proc = $('#colProc'), listo = $('#colListo');
    var kv = $('#kpiVentas'), ka = $('#kpiAt');
    var ventas = 1236, at = 58, n = 4821, visible = true;
    var orders = [['4 ítems', 47.7, 'Delivery'], ['2 ítems', 24.5, 'Recojo'], ['Mesa 4', 63, 'Mesa'], ['3 ítems', 31.9, 'Delivery'], ['1 ítem', 16, 'Recojo']];
    var k = 0;
    function cardEl(num, sub, cls) {
      var d = document.createElement('div'); d.className = 'ocard' + (cls ? ' ' + cls : '');
      d.innerHTML = '<b>#' + num + '</b><small>' + esc(sub) + '</small>'; return d;
    }
    function trim(col, max) { var c = col.querySelectorAll('.ocard'); for (var i = max; i < c.length; i++) c[i].remove(); }
    function step() {
      if (!visible || document.hidden) return;
      var o = orders[k++ % orders.length];
      cart.classList.remove('tap'); void cart.offsetWidth; cart.classList.add('tap');
      setTimeout(function () {
        // lo que estaba pendiente pasa a "en proceso"; lo más viejo en proceso pasa a "listo"
        var p = pend.querySelector('.ocard');
        var oldProc = proc.querySelectorAll('.ocard');
        if (oldProc.length > 1) { var last = oldProc[oldProc.length - 1]; last.classList.remove('new'); listo.insertBefore(last, listo.children[1]); trim(listo, 2); }
        if (p) { p.classList.remove('new'); p.querySelector('small').textContent = o[2] === 'Recojo' ? '10–15 min' : '20–30 min'; proc.insertBefore(p, proc.children[1]); }
        n++;
        pend.appendChild(cardEl(n, o[2] + ' · ' + soles(o[1]), 'new'));
        ntxt.textContent = o[0] + ' · ' + soles(o[1]) + ' · ' + o[2];
        notif.classList.remove('enter'); void notif.offsetWidth; notif.classList.add('enter');
        ventas += o[1]; at++;
        kv.textContent = 'S/ ' + Math.round(ventas).toLocaleString('es-PE'); ka.textContent = at;
      }, 380);
    }
    if (!reduce) {
      pend.appendChild(cardEl(n, 'Delivery · S/ 47.70', 'new'));
      setTimeout(step, 2600);
      setInterval(step, 4200);
    } else {
      pend.appendChild(cardEl(n, 'Delivery · S/ 47.70'));
    }
    if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { visible = e[0].isIntersecting; }).observe(scene);

    // inclinación con el puntero (resorte críticamente amortiguado)
    if (finePointer && !reduce) {
      var phone = $('#heroPhone'), dash = $('.dash', scene);
      var sx = new Spring(0, { response: .5, damping: 1, onUpdate: apply }), sy = new Spring(0, { response: .5, damping: 1, onUpdate: apply });
      function apply() {
        phone.style.setProperty('--ry', (8 + sx.x * 10) + 'deg'); phone.style.setProperty('--rx', (2 - sy.x * 8) + 'deg');
        dash.style.setProperty('--ry2', (-6 + sx.x * 8) + 'deg'); dash.style.setProperty('--rx', (2 - sy.x * 6) + 'deg');
      }
      scene.addEventListener('pointermove', function (e) {
        var r = scene.getBoundingClientRect();
        sx.to((e.clientX - r.left) / r.width - .5); sy.to((e.clientY - r.top) / r.height - .5);
      });
      scene.addEventListener('pointerleave', function () { sx.to(0); sy.to(0); });
    }
  })();

  /* ---------- 6. Rubros ---------- */
  var SEGMENTS = [
    {
      id: 'restaurantes', icon: 'img/landing/i_tienda.webp', tab: 'Restaurante con salón',
      who: 'Pollerías, chifas, cevicherías, comida criolla, parrillas',
      problem: 'Desorden en hora punta, cuentas de mesa mezcladas y no saber cuánto ganas después de pagar sueldos.',
      quote: 'Tus mesas, tu caja y tu planilla en un solo lugar. Al cerrar sabes cuánto te quedó.',
      uses: ['Mesas con QR y NFC', 'Mozos y reservas', 'Boleta o factura en la cuenta', 'Caja y ticket', 'Planilla', 'Menú por fecha', 'Días especiales', 'Reseñas'],
      off: ['Producción'],
      feats: [['Salón en vivo', 'Libre, ocupada o reservada, con el mozo que confirma antes de cocina.'], ['Cuánto te quedó', 'Ventas − costos − sueldos, al cierre del día.'], ['Días especiales', 'Banner con cuenta regresiva para tu «Domingo de parrilla».']],
      mods: ['mesas', 'delivery', 'caja', 'ticket', 'planilla', 'puntos', 'resenas', 'dias', 'publicidad']
    },
    {
      id: 'delivery', icon: 'img/landing/i_delivery.webp', tab: 'Comida rápida y delivery',
      who: 'Hamburguesas, sándwiches, broaster, pizzas, cocinas solo delivery',
      problem: 'Pedidos perdidos en el chat, pagos sin confirmar y comisiones de las apps de delivery.',
      quote: 'Recibe pedidos ordenados, con dirección, pago y vuelto. Sin comisión por pedido.',
      uses: ['Pedidos online', 'Tarifa por calle, zona o distancia', 'Recargo nocturno', 'Delivery gratis desde X', 'Mis repartidores', 'Combos armables', 'Tiempos estimados'],
      off: ['Mesas'],
      feats: [['Pedido completo', 'Opciones obligatorias, dirección y «paga con S/ 50».'], ['Enviar a mi delivery', 'Mandas el pedido a tu repartidor en un toque.'], ['Anti pedidos falsos', 'Aviso para llamar y confirmar antes de despachar.']],
      mods: ['delivery', 'caja', 'puntos', 'cupones', 'publicidad', 'resenas', 'ticket']
    },
    {
      id: 'cafeterias', icon: 'img/landing/i_cafe.webp', tab: 'Cafetería y juguería',
      who: 'Cafeterías, juguerías, heladerías',
      problem: 'El cliente viene una vez y no vuelve, y el ticket se queda bajo.',
      quote: 'Tu tarjeta de puntos digital: tus clientes vuelven por su bebida gratis.',
      uses: ['Tamaños y variantes', 'Adicionales', '«También puedes agregar»', 'Puntos y canjes', 'Cupones', 'Reseñas'],
      off: ['Mesas, si no tienes salón'],
      feats: [['Venta adicional', '«También puedes agregar» sube tu ticket sin esfuerzo.'], ['Puntos automáticos', 'Cada compra suma; el premio los trae de vuelta.'], ['Cliente en riesgo', 'Te avisa quién dejó de venir para escribirle.']],
      mods: ['puntos', 'cupones', 'resenas', 'caja', 'publicidad', 'delivery']
    },
    {
      id: 'pastelerias', icon: 'img/landing/i_paquete.webp', tab: 'Pastelería y panadería',
      who: 'Pastelerías, panaderías, pedidos por encargo',
      problem: 'No saber qué hay listo y qué se está preparando.',
      quote: 'Controla lo que horneas y lo que vendes, sin cuaderno.',
      uses: ['Producción', 'Stock', 'Menú por fecha', 'Venta solo en horario', 'Pedidos por encargo', 'Puntos'],
      off: ['Mesas'],
      feats: [['Producción', 'Unidades preparándose vs. en stock, con «Pasar a stock».'], ['Agotado hoy', 'Se reactiva con un clic al día siguiente.'], ['Menú por fecha', 'Tortas de temporada solo los días que tú eliges.']],
      mods: ['produccion', 'delivery', 'caja', 'puntos', 'publicidad', 'dias']
    },
    {
      id: 'minimarkets', icon: 'img/landing/i_carrito.webp', tab: 'Minimarket y bodega',
      who: 'Minimarkets, bodegas, licorerías',
      problem: 'Productos que se acaban sin aviso, caja que no cuadra y no saber qué deja más ganancia.',
      quote: 'Sabes qué se acaba, cuánto ganas por producto y cuánto debe haber en tu cajón.',
      uses: ['Escáner por código', 'Stock bajo', 'Costo y margen', 'Caja por turnos', 'Cuadre del cajón', 'Gastos'],
      off: ['Mesas', 'Días especiales', 'Producción'],
      feats: [['Caja rápida (POS)', 'Busca por nombre o código, o escanea con la cámara.'], ['Stock bajo', 'Filtro de lo que se está acabando, antes de que falte.'], ['Margen real', '«+1.35 · 45%» en cada producto.']],
      mods: ['caja', 'ticket', 'delivery', 'planilla', 'cupones']
    },
    {
      id: 'vende-por-redes', icon: 'img/landing/i_bolsa-artguru.webp', tab: 'Vendo por redes',
      who: 'Negocios sin local que venden por Instagram, TikTok o Facebook',
      problem: 'Responder uno por uno, no tener tienda propia ni datos de tus clientes.',
      quote: 'Tu tienda propia en un link: el cliente pide y paga solo.',
      uses: ['Tienda en un link', 'Yape y Plin', 'Publicar en Facebook, Instagram y YouTube', 'Cupones para seguidores', 'Reseñas'],
      off: ['Mesas', 'Aforo', 'Planilla', 'Ticket'],
      feats: [['Link en tu bio', 'Tu carrito con fotos, precios y seguimiento del pedido.'], ['Publica desde el panel', 'Una vez, en las redes que elijas.'], ['Clientes con nombre', 'Sabes quién te compra y quién vuelve.']],
      mods: ['delivery', 'publicidad', 'cupones', 'puntos', 'resenas']
    }
  ];
  var LAYERS = [
    { icon: 'img/landing/i_trabajador.webp', t: '¿Tienes equipo?', d: 'Planilla, roles, ventas por trabajador y «lo que te queda a ti».' },
    { icon: 'img/landing/i_tienda.webp', t: '¿2 o más locales?', d: 'Controla cada sucursal desde tu celular, sin cerrar sesión.' }
  ];

  (function () {
    var tabs = $('#segTabs'), ind = $('#segInd'), panel = $('#segPanel'); if (!tabs) return;
    var cur = -1;
    tabs.insertAdjacentHTML('beforeend', SEGMENTS.map(function (s, i) {
      return '<button role="tab" id="seg-' + s.id + '" aria-selected="false" aria-controls="segPanel" data-i="' + i + '"><img src="' + s.icon + '" alt="">' + esc(s.tab) + '</button>';
    }).join(''));
    var btns = $$('button', tabs);

    function moveInd(b) {
      ind.style.width = b.offsetWidth + 'px';
      ind.style.transform = 'translateX(' + b.offsetLeft + 'px)';
    }
    function html(s) {
      var msg = 'Hola GEINZ, tengo un negocio de ' + s.tab.toLowerCase() + ' y quiero una demo. ';
      return '<div class="seg-swap seg-body">' +
        '<div><p class="label">' + esc(s.who) + '</p>' +
        '<div class="problem"><b>Tu problema: </b>' + esc(s.problem) + '</div>' +
        '<p class="seg-quote">«' + esc(s.quote) + '»</p>' +
        '<div class="grid g3" style="margin-top:22px;gap:12px">' + s.feats.map(function (f) {
          return '<div class="glass thin card sm"><div class="h4">' + esc(f[0]) + '</div><p class="small" style="margin-top:6px">' + esc(f[1]) + '</p></div>';
        }).join('') + '</div></div>' +
        '<div><p class="label">Lo que usas</p><div class="chips">' + s.uses.map(function (u) { return '<span class="chip p">' + esc(u) + '</span>'; }).join('') + '</div>' +
        '<p class="label" style="margin-top:20px">Lo que apagas</p><div class="chips">' + s.off.map(function (u) { return '<span class="chip off">' + esc(u) + '</span>'; }).join('') + '</div>' +
        '<div class="grid" style="gap:10px;margin-top:22px">' + LAYERS.map(function (l) {
          return '<div style="display:flex;gap:12px;align-items:center"><div class="ico" style="width:42px;height:42px;border-radius:13px"><img src="' + l.icon + '" alt="" style="width:24px;height:24px"></div><p class="small"><b style="color:#fff">' + esc(l.t) + '</b> ' + esc(l.d) + '</p></div>';
        }).join('') + '</div>' +
        '<div class="hero-cta" style="margin-top:24px"><a class="btn btn-main" href="#demo" data-rubro-demo="' + s.id + '">Agenda una demo</a>' +
        '<a class="btn btn-glass" target="_blank" rel="noopener noreferrer" href="' + WA + encodeURIComponent(msg) + '">Escribir por WhatsApp</a></div>' +
        '</div></div>';
    }
    function select(i, opts) {
      opts = opts || {};
      if (i === cur) return;
      var s = SEGMENTS[i], first = cur === -1; cur = i;
      btns.forEach(function (b, k) { b.setAttribute('aria-selected', k === i ? 'true' : 'false'); b.tabIndex = k === i ? 0 : -1; });
      moveInd(btns[i]);
      if (!opts.noScroll) btns[i].scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest', inline: 'center' });
      var old = $('.seg-swap', panel);
      if (old && !first && !reduce) {
        old.classList.add('out');
        setTimeout(function () { panel.innerHTML = html(s); var n = $('.seg-swap', panel); n.classList.add('out'); void n.offsetWidth; n.classList.remove('out'); }, 220);
      } else panel.innerHTML = html(s);
      window.GEINZ_RUBRO = s.id;
      var dr = $('#dRubro'); if (dr) dr.value = s.id;
      document.dispatchEvent(new CustomEvent('geinz:rubro', { detail: s }));
    }
    tabs.addEventListener('click', function (e) { var b = e.target.closest('button[data-i]'); if (b) select(+b.dataset.i); });
    tabs.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      var n = (cur + (e.key === 'ArrowRight' ? 1 : -1) + SEGMENTS.length) % SEGMENTS.length;
      select(n); btns[n].focus();
    });
    addEventListener('resize', function () { if (cur > -1) moveInd(btns[cur]); });

    // Enlace directo por rubro para anuncios: geinztech.com/#delivery o ?rubro=delivery
    var q = (new URLSearchParams(location.search).get('rubro') || location.hash.replace('#', '')).toLowerCase();
    var start = SEGMENTS.findIndex(function (s) { return s.id === q; });
    select(start > -1 ? start : 0, { noScroll: true });
    if (start > -1) setTimeout(function () { $('#rubros').scrollIntoView({ behavior: 'auto' }); }, 60);
    addEventListener('hashchange', function () {
      var h = location.hash.replace('#', ''), i = SEGMENTS.findIndex(function (s) { return s.id === h; });
      if (i > -1) { select(i); $('#rubros').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); }
    });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (cur > -1) moveInd(btns[cur]); });
  })();

  /* ---------- 7. Flujo del pedido ---------- */
  function fillQR(root) {
    $$('.qr-gen', root).forEach(function (svg) {
      if (svg.childNodes.length) return;
      var seed = 7, out = '';
      function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
      function finder(x, y) { out += '<rect x="' + x + '" y="' + y + '" width="7" height="7" fill="#111"/><rect x="' + (x + 1) + '" y="' + (y + 1) + '" width="5" height="5" fill="#fff"/><rect x="' + (x + 2) + '" y="' + (y + 2) + '" width="3" height="3" fill="#111"/>'; }
      for (var y = 0; y < 21; y++) for (var x = 0; x < 21; x++) {
        var inF = (x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12);
        if (!inF && rnd() > .52) out += '<rect x="' + x + '" y="' + y + '" width="1" height="1" fill="#111"/>';
      }
      finder(0, 0); finder(14, 0); finder(0, 14);
      svg.innerHTML = out;
    });
  }
  (function () {
    var steps = $$('.fstep'), screen = $('#flowScreen'), prog = $('#flowProg'); if (!steps.length) return;
    steps.forEach(function (s, i) {
      var t = document.getElementById('scr' + i), box = $('.scr-inline', s);
      if (t && box) { box.appendChild(t.content.cloneNode(true)); fillQR(box); }
    });
    if (prog) prog.innerHTML = steps.map(function () { return '<i></i>'; }).join('');
    var cur = -1;
    function show(i) {
      if (i === cur) return; cur = i;
      steps.forEach(function (s, k) { s.classList.toggle('on', k === i); });
      if (prog) $$('i', prog).forEach(function (d, k) { d.classList.toggle('on', k === i); });
      if (!screen) return;
      var t = document.getElementById('scr' + i);
      var swap = function () { screen.innerHTML = ''; screen.appendChild(t.content.cloneNode(true)); fillQR(screen); screen.classList.remove('out'); };
      if (reduce || !screen.childNodes.length) swap();
      else { screen.classList.add('out'); setTimeout(swap, 200); }
    }
    show(0);
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (en) {
        en.forEach(function (x) { if (x.isIntersecting) show(+x.target.dataset.step); });
      }, { rootMargin: '-48% 0px -48% 0px' });
      steps.forEach(function (s) { io.observe(s); });
    }
  })();

  /* ---------- 8. Delivery ---------- */
  (function () {
    var tabs = $('#dTabs'), map = $('#dMap'), tags = $('#dTags'); if (!tabs) return;
    var T = {
      calles: [['#a855f7', 'Av. Principal S/ 3'], ['#34d399', 'Jr. Lima S/ 2'], ['#fbbf24', 'Calle 2 S/ 4'], ['#60a5fa', 'Jr. Unión S/ 3.5']],
      zonas: [['#a855f7', 'Zona A S/ 3'], ['#34d399', 'Zona B S/ 5'], ['#fbbf24', 'Zona C S/ 6']],
      dist: [['#a855f7', 'Hasta 1 km S/ 2'], ['#a855f7', '1–3 km S/ 4'], ['rgba(168,85,247,.5)', '3–5 km S/ 6']],
      lugares: [['#a855f7', 'Centro S/ 3'], ['#34d399', 'Chakila S/ 4']]
    };
    function set(l) {
      $$('.dtab', tabs).forEach(function (b) { b.setAttribute('aria-selected', b.dataset.l === l ? 'true' : 'false'); });
      $$('.layer', map).forEach(function (g) { g.classList.toggle('on', g.dataset.l === l); });
      tags.innerHTML = T[l].map(function (t) { return '<span class="chip"><i class="dot" style="background:' + t[0] + '"></i>' + esc(t[1]) + '</span>'; }).join('');
    }
    tabs.addEventListener('click', function (e) { var b = e.target.closest('.dtab'); if (b) set(b.dataset.l); });
    set('calles');
  })();

  /* ---------- 9. Vuelto ---------- */
  (function () {
    var box = $('#vChips'), out = $('#vOut'), msg = $('#vMsg'); if (!box) return;
    var total = 47.7, opts = [['Exacto', total], ['S/ 50', 50], ['S/ 100', 100], ['S/ 200', 200], ['S/ 20', 20]];
    box.innerHTML = opts.map(function (o, i) {
      return '<button type="button" class="vchip" data-v="' + o[1] + '" aria-pressed="' + (i === 1) + '"' + (o[1] < total ? ' disabled' : '') + '>' + o[0] + '</button>';
    }).join('');
    var shown = new Spring(2.3, { response: .45, damping: 1, onUpdate: function (x) { out.textContent = 'S/ ' + Math.max(0, x).toFixed(2); } });
    box.addEventListener('click', function (e) {
      var b = e.target.closest('.vchip'); if (!b || b.disabled) return;
      $$('.vchip', box).forEach(function (c) { c.setAttribute('aria-pressed', c === b ? 'true' : 'false'); });
      var v = Math.round((+b.dataset.v - total) * 100) / 100;
      shown.to(v);
      msg.textContent = v === 0 ? 'Paga exacto: tu repartidor no necesita sencillo.' : 'Tu repartidor sale con S/ ' + v.toFixed(2) + ' de sencillo.';
    });
  })();

  /* ---------- 10. Carruseles ---------- */
  $$('.carousel').forEach(function (box) {
    var slides = $$('.slide', box), dots = $('.cdots', box); if (!slides.length || !dots) return;
    var i = 0, timer, paused = false, visible = false;
    dots.innerHTML = slides.map(function (_, k) { return '<button type="button" class="cdot' + (k ? '' : ' on') + '" aria-label="Imagen ' + (k + 1) + '" data-i="' + k + '"></button>'; }).join('');
    dots.style.display = slides.length > 1 ? 'flex' : 'none';
    function show(n) {
      i = (n + slides.length) % slides.length;
      slides.forEach(function (s, k) { s.classList.toggle('on', k === i); });
      $$('.cdot', dots).forEach(function (d, k) { d.classList.toggle('on', k === i); });
    }
    function start() { clearInterval(timer); if (slides.length < 2 || reduce) return; timer = setInterval(function () { if (!paused && visible && !document.hidden) show(i + 1); }, 3800); }
    dots.addEventListener('click', function (e) { var b = e.target.closest('.cdot'); if (b) { show(+b.dataset.i); start(); } });
    box.addEventListener('mouseenter', function () { paused = true; });
    box.addEventListener('mouseleave', function () { paused = false; });
    // deslizar con el dedo
    var sx = null;
    box.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse') sx = e.clientX; });
    box.addEventListener('pointerup', function (e) { if (sx == null) return; var dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 40) { show(dx < 0 ? i + 1 : i - 1); start(); } });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { visible = e[0].isIntersecting; }).observe(box); else visible = true;
    start();
  });

  /* ---------- 11. Tarjeta de puntos: se arrastra y vuelve con resorte ---------- */
  (function () {
    var card = $('#loyal'); if (!card || reduce) return;
    var rx = new Spring(0, { response: .55, damping: .72, onUpdate: apply }), ry = new Spring(0, { response: .55, damping: .72, onUpdate: apply });
    var MAX = 22;
    function apply() {
      card.style.setProperty('--rx', rx.x.toFixed(2) + 'deg'); card.style.setProperty('--ry', ry.x.toFixed(2) + 'deg');
      card.style.setProperty('--gx', (50 + ry.x * 2.2) + '%'); card.style.setProperty('--gy', (30 - rx.x * 2.2) + '%');
    }
    // resistencia progresiva en el borde (no un tope duro)
    function rubber(v) { var a = Math.abs(v); return Math.sign(v) * (a <= MAX ? a : MAX + (a - MAX) * MAX * .55 / (MAX + .55 * (a - MAX))); }
    var drag = null;
    card.addEventListener('pointerdown', function (e) {
      card.setPointerCapture(e.pointerId);
      drag = { x: e.clientX, y: e.clientY, rx: rx.x, ry: ry.x, hist: [] };
    });
    card.addEventListener('pointermove', function (e) {
      if (!drag) {
        if (e.pointerType !== 'mouse') return;
        var r = card.getBoundingClientRect();
        ry.to(((e.clientX - r.left) / r.width - .5) * 16); rx.to(-((e.clientY - r.top) / r.height - .5) * 16);
        return;
      }
      var nx = rubber(drag.ry + (e.clientX - drag.x) * .25), ny = rubber(drag.rx - (e.clientY - drag.y) * .25);
      ry.jump(nx); rx.jump(ny);
      drag.hist.push([performance.now(), nx, ny]); if (drag.hist.length > 5) drag.hist.shift();
    });
    function release() {
      if (!drag) return;
      var h = drag.hist, vx = 0, vy = 0;
      if (h.length > 1) { var a = h[0], b = h[h.length - 1], dt = Math.max(1, b[0] - a[0]) / 1000; vx = (b[1] - a[1]) / dt; vy = (b[2] - a[2]) / dt; }
      drag = null;
      ry.to(0, vx); rx.to(0, vy); // la velocidad del dedo pasa al resorte: sin costura
    }
    card.addEventListener('pointerup', release); card.addEventListener('pointercancel', release);
    card.addEventListener('pointerleave', function (e) { if (!drag && e.pointerType === 'mouse') { rx.to(0); ry.to(0); } });
  })();

  /* Mapa de calor: día y hora */
  (function () {
    var h = $('#heat'); if (!h) return;
    var days = ['L', 'M', 'M', 'J', 'V', 'S', 'D'], hours = ['12 m', '2 p', '7 p', '9 p'];
    var vals = [[.2, .25, .2, .3, .5, .7, .6], [.1, .1, .15, .15, .2, .35, .4], [.35, .4, .45, .5, .85, 1, .8], [.2, .2, .25, .3, .6, .75, .45]];
    var out = '<span></span>' + days.map(function (d) { return '<span style="text-align:center">' + d + '</span>'; }).join('');
    hours.forEach(function (hr, r) { out += '<span>' + hr + '</span>' + vals[r].map(function (v) { return '<i style="--a:' + (.08 + v * .82).toFixed(2) + '"></i>'; }).join(''); });
    h.innerHTML = out;
  })();

  /* ---------- 12. Mesas ---------- */
  (function () {
    var box = $('#tables'); if (!box) return;
    var S = ['libre', 'ocupada', 'reservada'], init = [1, 0, 1, 2, 0, 1, 1, 0, 0, 2, 1, 0];
    box.innerHTML = init.map(function (s, i) { return '<button type="button" class="tbl" data-s="' + S[s] + '" aria-label="Mesa ' + (i + 1) + ', ' + S[s] + '"><b>' + (i + 1) + '</b><small>' + S[s] + '</small></button>'; }).join('');
    box.addEventListener('click', function (e) {
      var t = e.target.closest('.tbl'); if (!t) return;
      var n = S[(S.indexOf(t.dataset.s) + 1) % 3];
      t.dataset.s = n; t.querySelector('small').textContent = n; t.setAttribute('aria-label', 'Mesa ' + t.querySelector('b').textContent + ', ' + n);
    });
  })();

  /* ---------- 13. Cuenta regresiva del día especial ---------- */
  (function () {
    var el = $('#cdText'); if (!el) return;
    function next() { var d = new Date(), t = new Date(d); t.setHours(12, 0, 0, 0); var add = (6 - d.getDay() + 7) % 7; t.setDate(d.getDate() + add); if (t <= d) t.setDate(t.getDate() + 7); return t; }
    var target = next();
    function tick() {
      var s = Math.max(0, Math.floor((target - new Date()) / 1000)), dd = Math.floor(s / 86400), hh = Math.floor(s % 86400 / 3600), mm = Math.floor(s % 3600 / 60), ss = s % 60;
      el.textContent = (dd ? dd + 'd ' : '') + String(hh).padStart(2, '0') + 'h ' + String(mm).padStart(2, '0') + 'm ' + String(ss).padStart(2, '0') + 's';
      if (!s) target = next();
    }
    tick(); setInterval(tick, 1000);
  })();

  /* ---------- 14. Módulos ---------- */
  (function () {
    var box = $('#mods'), pre = $('#modPresets'); if (!box) return;
    var M = [['mesas', 'Mesas y mozos', 'tienda'], ['delivery', 'Delivery', 'delivery'], ['caja', 'Caja y gastos', 'dinero'], ['ticket', 'Comprobante / ticket', 'recibos'],
    ['planilla', 'Trabajadores y planilla', 'trabajador'], ['puntos', 'Tarjeta de puntos', 'tarjeta'], ['cupones', 'Cupones', 'estrellas'], ['resenas', 'Reseñas', 'estrella'],
    ['produccion', 'Producción', 'paquete'], ['dias', 'Días especiales', 'rayo'], ['publicidad', 'Publicidad y redes', 'megafono'], ['sucursales', 'Varias sucursales', 'graficos']];
    box.innerHTML = M.map(function (m) {
      return '<button type="button" class="mod" role="switch" aria-checked="true" data-k="' + m[0] + '"><img src="img/landing/i_' + m[2] + '.webp" alt=""><span>' + esc(m[1]) + '</span><i class="sw"></i></button>';
    }).join('');
    pre.innerHTML = SEGMENTS.map(function (s) { return '<button type="button" class="opt-btn" data-id="' + s.id + '">' + esc(s.tab) + '</button>'; }).join('');
    function apply(id, stagger) {
      var s = SEGMENTS.find(function (x) { return x.id === id; }); if (!s) return;
      $$('.opt-btn', pre).forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.id === id ? 'true' : 'false'); });
      $$('.mod', box).forEach(function (b, i) {
        var on = s.mods.indexOf(b.dataset.k) > -1 || b.dataset.k === 'sucursales' && id === 'restaurantes';
        setTimeout(function () { b.setAttribute('aria-checked', on ? 'true' : 'false'); }, stagger && !reduce ? i * 45 : 0);
      });
    }
    box.addEventListener('click', function (e) {
      var b = e.target.closest('.mod'); if (!b) return;
      b.setAttribute('aria-checked', b.getAttribute('aria-checked') === 'true' ? 'false' : 'true');
      if (navigator.vibrate) try { navigator.vibrate(8); } catch (_) { }
    });
    pre.addEventListener('click', function (e) { var b = e.target.closest('.opt-btn'); if (b) apply(b.dataset.id, true); });
    apply('restaurantes');
    document.addEventListener('geinz:rubro', function (e) { apply(e.detail.id, false); });
  })();

  /* ---------- 15. Sucursales ---------- */
  (function () {
    var box = $('#branches'); if (!box) return;
    var v = $('#brV'), o = $('#brO');
    var sv = new Spring(1236, { response: .5, onUpdate: function (x) { v.textContent = 'S/ ' + Math.round(x).toLocaleString('es-PE'); } });
    var so = new Spring(58, { response: .5, onUpdate: function (x) { o.textContent = Math.round(x); } });
    box.addEventListener('click', function (e) {
      var b = e.target.closest('.branch'); if (!b) return;
      $$('.branch', box).forEach(function (x) { x.setAttribute('aria-selected', x === b ? 'true' : 'false'); });
      sv.to(+b.dataset.v); so.to(+b.dataset.o);
    });
  })();

  /* ---------- 16. Galerías + visor ---------- */
  var GALLERY2 = [
    { src: 'img/landing/mesa1.webp', title: 'Pedido desde la mesa', desc: 'Acerca el celular y la carta se abre' },
    { src: 'img/landing/mesa2.webp', title: 'Tu web en el celular', desc: 'Información, horario y cómo llegar' },
    { src: 'img/landing/mesa3.webp', title: 'Reseñas en un toque', desc: 'Te califican desde la placa' },
    { src: 'img/landing/mesa4.webp', title: 'Mesa identificada', desc: 'Cada pedido llega con su número de mesa' },
    { src: 'img/landing/mesa5.webp', title: 'Carta con fotos y precios', desc: 'Arma su pedido sin descargar nada' }
  ];
  var LB = [];
  function fig(g) {
    var click = !!g.src && !g.video, idx = click ? LB.push(g) - 1 : -1;
    var media = g.video
      ? '<video class="shot" src="' + esc(g.video) + '" muted loop playsinline preload="metadata" aria-label="' + esc(g.title) + '"></video>'
      : '<img class="shot lazy-fade" src="' + esc(g.src) + '" alt="' + esc(g.title) + '" loading="lazy" decoding="async">';
    return '<figure' + (click ? ' class="clickable" data-i="' + idx + '" tabindex="0" role="button" aria-label="Ver ' + esc(g.title) + ' en grande"' : '') + '>' + media +
      '<figcaption><b>' + esc(g.title) + '</b><small>' + esc(g.desc) + '</small></figcaption></figure>';
  }
  var g2 = $('#gallery2');
  if (g2) g2.innerHTML = GALLERY2.map(fig).join('');
  // las imágenes aparecen con un fundido al terminar de cargar (sin parpadeo)
  $$('img.lazy-fade').forEach(function (im) {
    var ok = function () { im.classList.add('ok'); };
    if (im.complete && im.naturalWidth) ok(); else { im.addEventListener('load', ok, { once: true }); im.addEventListener('error', ok, { once: true }); }
  });
  (function () {
    var lb = $('#lb'); if (!lb) return;
    var img = $('#lbImg'), tt = $('#lbTitle'), ds = $('#lbDesc'), ct = $('#lbCount');
    var cur = 0, last = null, token = 0;
    function show(i) {
      if (!LB.length) return;
      cur = (i + LB.length) % LB.length;
      var g = LB[cur], my = ++token;
      img.classList.add('fade');
      var p = new Image();
      p.onload = p.onerror = function () { if (my !== token) return; img.src = g.src; img.alt = g.title; tt.textContent = g.title; ds.textContent = g.desc; ct.textContent = (cur + 1) + ' / ' + LB.length; img.classList.remove('fade'); };
      p.src = g.src;
    }
    function open(i, from) {
      last = document.activeElement;
      // el visor crece desde la imagen que lo abrió
      if (from) { var r = from.getBoundingClientRect(); $('.lb-stage', lb).style.transformOrigin = (r.left + r.width / 2) + 'px ' + (r.top + r.height / 2) + 'px'; }
      show(i); lb.classList.add('open'); lb.setAttribute('aria-hidden', 'false'); document.body.style.overflow = 'hidden'; $('#lbClose').focus();
    }
    function close() { lb.classList.remove('open'); lb.setAttribute('aria-hidden', 'true'); document.body.style.overflow = ''; token++; if (last && last.focus) last.focus(); }
    document.addEventListener('click', function (e) { var f = e.target.closest('figure.clickable'); if (f) open(+f.dataset.i, f); });
    document.addEventListener('keydown', function (e) {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('figure.clickable')) { e.preventDefault(); open(+e.target.dataset.i, e.target); }
      if (!lb.classList.contains('open')) return;
      if (e.key === 'Escape') close(); else if (e.key === 'ArrowLeft') show(cur - 1); else if (e.key === 'ArrowRight') show(cur + 1);
    });
    $('#lbClose').addEventListener('click', close);
    $('#lbPrev').addEventListener('click', function () { show(cur - 1); });
    $('#lbNext').addEventListener('click', function () { show(cur + 1); });
    lb.addEventListener('click', function (e) { if (e.target === lb) close(); });
    var sx = null;
    lb.addEventListener('pointerdown', function (e) { sx = e.clientX; });
    lb.addEventListener('pointerup', function (e) { if (sx == null) return; var dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 50) show(dx < 0 ? cur + 1 : cur - 1); });
  })();

  /* ---------- 17. Calculadora de comisiones ---------- */
  (function () {
    var p = $('#cPed'), t = $('#cTic'), c = $('#cCom'), out = $('#cOut'); if (!p) return;
    var spring = new Spring(0, { response: .45, onUpdate: function (x) { out.textContent = 'S/ ' + Math.round(x).toLocaleString('es-PE'); } });
    function fill(r) { r.style.setProperty('--fill', ((r.value - r.min) / (r.max - r.min) * 100) + '%'); }
    function calc() {
      [p, t, c].forEach(fill);
      $('#oPed').textContent = p.value; $('#oTic').textContent = 'S/ ' + t.value; $('#oCom').textContent = c.value + '%';
      spring.to(p.value * t.value * (c.value / 100) * 30);
    }
    [p, t, c].forEach(function (r) { r.addEventListener('input', calc); });
    calc();
  })();

  /* ---------- 18. Planes: recomendador ---------- */
  (function () {
    var go = $('#fGo'), msg = $('#fMsg'), grid = $('#planesGrid'); if (!go || !grid) return;
    var reco = null;
    function pick() {
      var ped = +$('#fPed').value, tra = +$('#fTra').value, loc = +$('#fLoc').value;
      if (loc > 1) return 'enterprise';
      var score = Math.max(ped, tra);
      return score >= 3 ? 'avanzado' : score === 2 ? 'pro' : 'basico';
    }
    function mark() {
      var cards = $$('.plan', grid); if (!cards.length || !reco) return;
      var hit = null;
      cards.forEach(function (c) { var on = (c.dataset.plan || '').toLowerCase().indexOf(reco) > -1 || (c.dataset.tier || '') === reco; c.classList.toggle('reco', on); if (on) hit = c; });
      return hit;
    }
    go.addEventListener('click', function () {
      reco = pick();
      var hit = mark();
      var names = { basico: 'Plan Básico', pro: 'Plan Pro', avanzado: 'Plan Avanzado', enterprise: 'Plan Enterprise' };
      msg.innerHTML = 'Te recomendamos el <b style="color:#fff">' + names[reco] + '</b>. Lo marcamos en verde abajo.';
      if (hit) hit.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
    });
    new MutationObserver(function () { if (reco) mark(); observeRv(grid); }).observe(grid, { childList: true });
  })();

  /* ---------- 19. Formulario de demo → WhatsApp ---------- */
  (function () {
    var f = $('#demoForm'); if (!f) return;
    var sel = $('#dRubro');
    sel.innerHTML = SEGMENTS.map(function (s) { return '<option value="' + s.id + '">' + esc(s.tab) + '</option>'; }).join('') + '<option value="otro">Otro rubro</option>';
    if (window.GEINZ_RUBRO) sel.value = window.GEINZ_RUBRO;
    $$('.opts[data-name]', f).forEach(function (g) {
      g.addEventListener('click', function (e) {
        var b = e.target.closest('.opt-btn'); if (!b) return;
        $$('.opt-btn', g).forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      });
    });
    document.addEventListener('click', function (e) { var a = e.target.closest('[data-rubro-demo]'); if (a) sel.value = a.dataset.rubroDemo; });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var d = new FormData(f), err = $('#dErr');
      if (!String(d.get('nombre') || '').trim() || !String(d.get('negocio') || '').trim()) {
        err.textContent = 'Escribe tu nombre y el de tu negocio.';
        (String(d.get('nombre') || '').trim() ? f.negocio : f.nombre).focus();
        return;
      }
      err.textContent = '';
      function val(n) { var b = $('.opts[data-name="' + n + '"] [aria-pressed="true"]', f); return b ? b.textContent : '-'; }
      var rubro = sel.options[sel.selectedIndex].text;
      var txt = 'Hola GEINZ, quiero agendar una demo.\n' +
        '• Nombre: ' + d.get('nombre') + '\n• Negocio: ' + d.get('negocio') + '\n• Rubro: ' + rubro +
        '\n• Ciudad: ' + (d.get('ciudad') || '-') + '\n• Pedidos al día: ' + val('pedidos') + '\n• Delivery: ' + val('delivery') + '\n• Locales: ' + val('locales');
      if (window.gtag) try { gtag('event', 'generate_lead', { rubro: sel.value }); } catch (_) { }
      window.open(WA + encodeURIComponent(txt), '_blank', 'noopener');
    });
  })();

  /* ---------- 20. FAQ con apertura suave ---------- */
  $$('.faq').forEach(function (d) {
    var s = $('summary', d), a = $('.ans', d), anim = null;
    s.addEventListener('click', function (e) {
      if (reduce || !a.animate) return;
      e.preventDefault();
      var from = a.offsetHeight; // parte siempre desde la altura actual (interrumpible)
      if (anim) anim.cancel();
      var opening = !d.open || d.dataset.closing === '1';
      d.dataset.closing = opening ? '' : '1';
      d.open = true;
      var to = opening ? a.scrollHeight : 0;
      anim = a.animate([{ height: from + 'px', opacity: opening ? .3 : 1 }, { height: to + 'px', opacity: opening ? 1 : 0 }], { duration: 420, easing: 'cubic-bezier(.22,1,.36,1)' });
      anim.onfinish = function () { anim = null; if (!opening) { d.open = false; d.dataset.closing = ''; } };
    });
  });


  /* ---------- Modo claro / oscuro ---------- */
  (function () {
    var btn = $('#themeBtn'), root = document.documentElement, meta = $('#metaTheme');
    function paint(t) {
      if (meta) meta.setAttribute('content', t === 'light' ? '#F6F3FC' : '#050309');
      if (btn) btn.setAttribute('aria-label', t === 'light' ? 'Cambiar a modo oscuro' : 'Cambiar a modo claro');
    }
    paint(root.getAttribute('data-theme'));
    if (!btn) return;
    btn.addEventListener('click', function () {
      var t = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      var go = function () { root.setAttribute('data-theme', t); paint(t); };
      if (document.startViewTransition && !reduce) document.startViewTransition(go); else go();
      try { localStorage.setItem('geinz_theme', t); } catch (_) { }
    });
  })();

  /* ---------- Maqueta del panel (en vez de capturas) ---------- */
  (function () {
    var view = $('#dashView'), side = $('.win-side', $('#dashMock') || document); if (!view || !side) return;
    var bars = [42, 55, 48, 62, 88, 100, 76], days = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
    var V = {
      inicio: '<div class="w-h"><b>Hola, buen día 👋</b><span class="tag g">● Tienda abierta</span></div>' +
        '<div class="w-kpis"><div class="w-kpi"><small>Ventas de hoy</small><b>S/ 1,284</b><em>+12%</em></div><div class="w-kpi"><small>Pedidos atendidos</small><b>58</b></div><div class="w-kpi"><small>Anulados</small><b>1</b></div></div>' +
        '<div class="w-grid"><div class="w-card"><small>Ventas de la semana</small><div class="chart">' + bars.map(function (b, k) { return '<div><i style="height:' + b + '%;--k:' + k + '"></i><span>' + days[k] + '</span></div>'; }).join('') + '</div></div>' +
        '<div class="w-card"><small>Accesos rápidos</small><div class="quick">' +
        [['carrito', 'Nuevo pedido'], ['delivery', 'Delivery'], ['tienda', 'Mesas'], ['dinero', 'Caja'], ['paquete', 'Productos'], ['tarjeta', 'Puntos'], ['megafono', 'Ofertas'], ['estrella', 'Reseñas']].map(function (q) {
          return '<span><img src="img/landing/i_' + q[0] + '.webp" alt="">' + q[1] + '</span>';
        }).join('') + '</div></div></div>',
      productos: '<div class="w-h"><b>Productos</b><span style="display:flex;gap:6px;flex-wrap:wrap"><span class="tag p">Activos 42</span><span class="tag y">Stock bajo 3</span><span class="tag r">Agotado hoy 1</span></span></div>' +
        '<div class="w-card wscroll"><table class="w-table"><thead><tr><th>Producto</th><th>Precio</th><th>Stock</th><th>Margen</th><th>Descuento</th><th></th></tr></thead><tbody>' +
        [['🍗', '1/4 de pollo + papas', 'S/ 16.00', '<span class="tag g">34</span>', '+6.80 · 42%', '—', ''], ['🍔', 'Combo Urbano', 'S/ 8.50', '<span class="tag y">4</span>', '+3.10 · 36%', '−14% L–D', ''], ['🥤', 'Chicha morada 1 L', 'S/ 7.00', '<span class="tag g">20</span>', '+4.20 · 60%', '—', ''], ['🥗', 'Ensalada fresca', 'S/ 9.00', '<span class="tag r">Agotado</span>', '+3.60 · 40%', '—', ' off']].map(function (r) {
          return '<tr><td><div class="pp"><span>' + r[0] + '</span>' + r[1] + '</div></td><td>' + r[2] + '</td><td>' + r[3] + '</td><td style="color:#a7f3d0;font-weight:700">' + r[4] + '</td><td>' + r[5] + '</td><td><i class="mini-sw' + r[6] + '"></i></td></tr>';
        }).join('') + '</tbody></table></div>',
      ventas: '<div class="w-h"><b>Historial de ventas · Hoy</b><span style="display:flex;gap:6px"><span class="tag p">CSV</span><span class="tag p">Excel</span><span class="tag p">PDF</span></span></div>' +
        '<div class="w-kpis"><div class="w-kpi"><small>Total vendido</small><b>S/ 1,284</b></div><div class="w-kpi"><small>Ticket promedio</small><b>S/ 22.10</b></div><div class="w-kpi"><small>Utilidad neta</small><b style="color:#a7f3d0">S/ 412</b></div></div>' +
        '<div class="w-grid"><div class="w-card"><small>Cuadre por método de pago</small><div style="display:flex;gap:16px;align-items:center"><div class="donut"></div><div style="display:grid;gap:8px;font-size:.82rem">' +
        '<span><i class="dot" style="background:#A855F7"></i> Yape / Plin · S/ 488</span><span><i class="dot" style="background:#60A5FA"></i> Efectivo · S/ 411</span><span><i class="dot" style="background:#34D399"></i> Tarjeta · S/ 385</span></div></div></div>' +
        '<div class="w-card"><small>Origen de las ventas</small>' + [['Pedidos online', 48], ['Mesa', 31], ['Recojo en local', 14], ['Venta directa', 7]].map(function (o) {
          return '<div style="margin-top:9px"><div style="display:flex;justify-content:space-between;font-size:.8rem"><span>' + o[0] + '</span><b>' + o[1] + '%</b></div><div style="height:7px;border-radius:7px;background:rgba(255,255,255,.07);margin-top:5px;overflow:hidden"><i style="display:block;height:100%;width:' + o[1] + '%;background:linear-gradient(90deg,#7C3AED,#C084FC);border-radius:7px"></i></div></div>';
        }).join('') + '</div></div>',
      clientes: '<div class="w-h"><b>Clientes y puntos</b><span class="tag g">Tasa de recompra 41%</span></div>' +
        '<div class="w-kpis"><div class="w-kpi"><small>Clientes activos</small><b>318</b></div><div class="w-kpi"><small>Puntos en circulación</small><b>9,420</b></div><div class="w-kpi"><small>Cerca de su premio</small><b>27</b></div></div>' +
        '<div class="w-grid"><div class="w-card"><small>Top clientes</small>' + [['AL', 'Cliente A', '23 pedidos · Fiel', 'S/ 612'], ['JR', 'Cliente B', '17 pedidos · Fiel', 'S/ 455'], ['MC', 'Cliente C', '9 pedidos · Recurrente', 'S/ 238']].map(function (c) {
          return '<div class="lrow"><span class="avatar">' + c[0] + '</span><span><b>' + c[1] + '</b><small>' + c[2] + '</small></span><b>' + c[3] + '</b></div>';
        }).join('') + '</div>' +
        '<div class="w-card"><small>Para escribirles hoy</small><div class="lrow"><span class="avatar" style="background:rgba(251,191,36,.18)">⚠</span><span><b>Cliente en riesgo</b><small>34 días sin volver</small></span><span class="tag g">WhatsApp</span></div>' +
        '<div class="lrow"><span class="avatar">⭐</span><span><b>2 reseñas sin responder</b><small>Promedio 4.7</small></span><span class="tag p">Ver</span></div></div></div>'
    };
    function show(k) {
      $$('.wnav', side).forEach(function (b) { b.setAttribute('aria-selected', b.dataset.v === k ? 'true' : 'false'); });
      view.innerHTML = '<div class="wview">' + V[k] + '</div>';
      // las barras crecen al aparecer
      var w = $('.wview', view); requestAnimationFrame(function () { requestAnimationFrame(function () { w.classList.add('in'); }); });
    }
    side.addEventListener('click', function (e) { var b = e.target.closest('.wnav'); if (b) show(b.dataset.v); });
    show('inicio');
  })();

  /* Planilla: ventas vs. sueldos */
  (function () {
    var c = $('#payChart'); if (!c) return;
    var v = [62, 70, 58, 74, 92, 100, 84], w = [30, 30, 28, 30, 34, 36, 32], d = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
    c.innerHTML = v.map(function (x, k) { return '<div><div class="pair" style="display:flex;width:100%;height:100%;align-items:flex-end;gap:3px"><i style="height:' + x + '%;--k:' + k + '"></i><i class="b" style="height:' + w[k] + '%;--k:' + k + '"></i></div><span>' + d[k] + '</span></div>'; }).join('');
  })();

  /* Compositor de publicación */
  (function () {
    var box = $('#dest'), pub = $('#pubBtn'); if (!box || !pub) return;
    function label() {
      var n = $$('[aria-pressed="true"]', box).length;
      pub.classList.remove('done');
      pub.textContent = n ? 'Publicar en ' + n + (n === 1 ? ' lugar' : ' lugares') : 'Elige dónde publicar';
      pub.disabled = !n;
    }
    box.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') === 'true' ? 'false' : 'true'); label();
    });
    pub.addEventListener('click', function () { if (pub.disabled) return; pub.classList.add('done'); pub.textContent = '✓ Publicación de ejemplo lista'; });
  })();

  /* Tabla comparativa: etiquetas para la vista en tarjetas (móvil) */
  (function () {
    var t = $('.cmp'); if (!t) return;
    var heads = $$('thead th', t).map(function (th) { return th.textContent.trim(); });
    $$('tbody tr', t).forEach(function (tr) { $$('td', tr).forEach(function (td, i) { if (i) td.setAttribute('data-l', heads[i]); }); });
  })();

  /* ---------- 21. Funciones globales de respaldo (indexv2.js las sobrescribe) ---------- */
  window.openAboutUs = window.openAboutUs || function () { location.href = './scree/nostros'; };
  window.openBusinessPanel = window.openBusinessPanel || function () { location.href = './logindata/login'; };
  window.seleccionarLocalidad = window.seleccionarLocalidad || function () { };
  window.abrirCategoria = window.abrirCategoria || function () { };

  /* Redes oficiales de Geinz: completa las URL y aparecen en el pie de página */
  var GEINZ_SOCIAL = { facebook: '', instagram: '', tiktok: '', youtube: '' };
  (function () {
    var box = $('#socials'); if (!box) return;
    var ic = { facebook: 'img/landing/facebook.webp', instagram: 'img/landing/instagram.webp', tiktok: 'img/landing/tiktok.webp' };
    Object.keys(GEINZ_SOCIAL).forEach(function (k) {
      if (!GEINZ_SOCIAL[k] || !ic[k]) return;
      box.insertAdjacentHTML('beforeend', '<a href="' + esc(GEINZ_SOCIAL[k]) + '" target="_blank" rel="noopener noreferrer" aria-label="' + k + ' de Geinz"><img src="' + ic[k] + '" alt=""></a>');
    });
  })();

  /* ---------- 22. Loader ---------- */
  (function () {
    var fill = $('#gzProgressFill'), pct = $('#gzProgressPct'), sk = $('#page-skeleton'), v = 0, done = false;
    var t = setInterval(function () { if (done) return; v = Math.min(92, v + (92 - v) * .12 + .8); fill.style.width = v + '%'; pct.textContent = Math.round(v) + '%'; }, 50);
    function finish() { if (done) return; done = true; clearInterval(t); fill.style.width = '100%'; pct.textContent = '100%'; setTimeout(function () { sk.classList.add('hidden-sk'); }, 180); }
    if (document.readyState === 'complete') finish(); else addEventListener('load', finish);
    setTimeout(finish, 2500);
  })();

  observeRv(document);
})();
