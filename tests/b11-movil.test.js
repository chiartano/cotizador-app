// B11 «El Cotizador cabe en el teléfono» (2026-12-03). Datos ficticios.
// 1. Los precios, el desglose y el mensaje al cliente son idénticos a la v7.37 (ab18053).
// 2. El desglose interno del dorado: dos filas que suman los accesorios (el baño no se suma dos veces).
// 3. Encabezado, «Calcular», «Limpiar», contraste y zoom (lo que se puede revisar sin navegador;
//    el desborde horizontal a 360 y 375 px se mide en el smoke con el navegador).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const V737 = 'ab18053';
const readAt = (rev, file) => execFileSync('git', ['show', `${rev}:${file}`], { cwd: root, encoding: 'utf8' });

function test(name, fn) {
  try { fn(); console.log(`ok - ${name}`); }
  catch (error) { console.error(`not ok - ${name}`); throw error; }
}

// ---------- DOM mínimo para correr app.js de verdad (el mismo de b10-dorado) ----------
function makeHarness({ app = read('app.js'), visual = read('visual.js') } = {}) {
  const ctx = new Proxy({}, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (prop === 'measureText') return (text) => ({ width: String(text).length * 9 });
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => ({ addColorStop() {} });
      return () => {};
    },
    set(target, prop, value) { target[prop] = value; return true; },
  });
  const elements = new Map();
  const makeEl = (id = '') => ({
    id, value: '', checked: false, style: {}, innerText: '', innerHTML: '', textContent: '',
    children: [], log: [], dataset: {}, className: '', hidden: false, parentNode: null, title: '',
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    appendChild(child) { this.children.push(child); this.log.push(child); child.parentNode = this; return child; },
    removeChild(child) { this.children = this.children.filter((c) => c !== child); },
    prepend(child) { this.children.unshift(child); child.parentNode = this; },
    append(...nodes) { nodes.forEach((n) => this.appendChild(n)); },
    querySelector: () => makeEl(), querySelectorAll: () => [],
    addEventListener() {}, removeEventListener() {}, setAttribute() {}, getAttribute: () => null,
    remove() {}, focus() {}, scrollIntoView() {}, click() {},
    getContext: () => ctx, toDataURL: () => 'data:image/png;base64,', toBlob(cb) { cb(null); },
  });
  const document = {
    readyState: 'complete',
    body: makeEl('body'),
    getElementById(id) { if (!elements.has(id)) elements.set(id, makeEl(id)); return elements.get(id); },
    createElement: () => makeEl(),
    querySelector: () => makeEl(),
    querySelectorAll: () => [],
    addEventListener() {},
  };
  const opened = [];
  const timers = [];
  const context = {
    console, Math, JSON, Date, Number, String, Object, Array, Promise, Intl, Map, Set, parseFloat, parseInt, isNaN,
    encodeURIComponent, decodeURIComponent, CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init?.detail; } },
    document, localStorage: (() => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), clear: () => m.clear() }; })(),
    navigator: { clipboard: { writeText: () => Promise.resolve() }, onLine: true },
    location: { reload() {} },
    confirm: () => true, alert() {},
    setTimeout: (fn) => { timers.push(fn); return timers.length; }, clearTimeout() {},
    Image: class { set src(_) { if (this.onerror) this.onerror(); } },
    Blob: class {}, URL: { createObjectURL: () => '', revokeObjectURL() {} },
    XMLSerializer: class { serializeToString() { return ''; } },
  };
  context.window = context;
  context.globalThis = context;
  context.window.open = (url) => { opened.push(decodeURIComponent(String(url).split('?text=')[1] || '')); };
  context.addEventListener = () => {};
  context.dispatchEvent = () => true;
  context.scrollTo = () => {};
  context.WilanAgenda = { quoteInbox: { record: () => true } };
  vm.createContext(context);
  vm.runInContext(app, context, { filename: 'app.js' });
  if (visual) vm.runInContext(visual, context, { filename: 'visual.js' });
  return { context, opened, el: (id) => document.getElementById(id), run: (code) => vm.runInContext(code, context) };
}

function fill(h, values) {
  const defaults = {
    producto: '', ancho: '', ancho2: '', alto: '', espesor: '', linea: 'controlada', mercado: '',
    color_acc: '', glass_finish: '', recargo_transporte: '', extra_acc: '', descuento_adicional: '',
    observaciones: '', 'cantidad-item': '1', ancho3: '', reemplazo_pieza: 'puerta', reemplazo_origen: 'corrediza', l_puertas: '1',
  };
  const { piezas = {}, ...campos } = values;
  Object.entries({ ...defaults, ...campos }).forEach(([id, value]) => { h.el(id).value = String(value); });
  ['check-desmonte', 'check-espejo-led', 'check-espejo-otro', 'check-chaflan'].forEach((id) => { h.el(id).checked = !!values[id]; });
  ['bisagra', 'bisagra_vv', 'boton', 'mariposa', 'manija', 'deslizantes', 'deslizantes_sup', 'medias_lunas', 'terminales',
    'tubo', 'riel', 'guia', 'burbuja', 'barredor', 'boquete', 'l_fija'].forEach((p) => { h.el(`pieza_${p}`).value = piezas[p] ? String(piezas[p]) : ''; });
}

// Calcula y devuelve { precio, d, mensaje } o null si la app no cotiza ese caso.
function cotizar(h, values) {
  let resultado = null;
  const original = h.context.mostrarResultados;
  h.context.mostrarResultados = (final, neto, d, ...rest) => { resultado = { precio: final, neto, d }; return original(final, neto, d, ...rest); };
  fill(h, values);
  h.run('calcular()');
  h.context.mostrarResultados = original;
  if (!resultado) return null;
  h.run('compartir()');
  return { ...resultado, mensaje: h.opened[h.opened.length - 1] };
}

const PREMIUM = 'División Corrediza Premium';
const PLEGABLE = 'División de baño plegable (2 hojas)';
const REEMPLAZO = 'Vidrio de reemplazo para división';
const nuevo = makeHarness();
const viejo = makeHarness({ app: readAt(V737, 'app.js'), visual: readAt(V737, 'visual.js') });
// B12 (2026-12-04, ficha 06): cambian a propósito y los prueba b12-kits.test.js. La L corrediza y la
// L batiente preguntan las puertas en todos los colores (el mensaje dice cuántas) y la L batiente
// con 2 puertas usa el kit de $460.000; la L premium con 2 puertas paga 2 negros.
const cambiaEnB12 = (producto, color) => (producto === 'División de baño L - Corrediza' && (color === 'natural' || color === 'negro'))
  || producto === 'División de baño L - Batiente'
  || (producto === 'División de baño L - Corrediza premium' && color === 'negro');

// ---------- 1. Precios iguales a la v7.37 ----------
test('1 todos los productos × colores × espesores × medidas: mismo precio, desglose y mensaje que la v7.37', () => {
  const productos = nuevo.run('Object.keys(DEFAULT_CONFIG.productos)');
  assert.equal(JSON.stringify(productos), JSON.stringify(viejo.run('Object.keys(DEFAULT_CONFIG.productos)')));
  assert.ok(productos.length >= 15, 'están todos los productos');
  let comparados = 0;
  for (const producto of productos) {
    for (const color_acc of ['natural', 'negro', 'dorado', 'oro_rosa']) {
      for (const espesor of ['6mm', '8mm', '10mm']) {
        for (const [ancho, alto] of [[90, 185], [125, 200], [165, 190]]) {
          if (cambiaEnB12(producto, color_acc)) continue;
          const caso = { producto, color_acc, espesor, ancho, alto, ancho2: 70, glass_finish: 'transparent', l_puertas: '2', piezas: { bisagra: 2, boton: 1 } };
          const a = cotizar(viejo, caso);
          const b = cotizar(nuevo, caso);
          assert.equal(Boolean(b), Boolean(a), `${producto} ${color_acc} ${espesor} ${ancho}×${alto}: cotiza igual`);
          if (!a) continue;
          assert.equal(b.precio, a.precio, `${producto} ${color_acc} ${espesor} ${ancho}×${alto}: precio`);
          assert.equal(b.neto, a.neto);
          // Cada app corre en su propio contexto: se comparan los valores, no los prototipos.
          assert.equal(JSON.stringify(b.d), JSON.stringify(a.d), `${producto} ${color_acc}: desglose`);
          // B14 (2026-12-17): el mensaje cambia de formato a propósito (lo prueba b14-datos.test.js);
          // aquí se compara el precio que lee el cliente.
          const precioCliente = (m) => (m.match(/💰 \*Precio:\*[^\n]*/) || [''])[0];
          assert.equal(precioCliente(b.mensaje), precioCliente(a.mensaje), `${producto} ${color_acc}: precio en el mensaje`);
          assert.ok(precioCliente(b.mensaje), 'el mensaje lleva el precio');
          comparados++;
        }
      }
    }
  }
  assert.ok(comparados > 400, `se compararon ${comparados} cotizaciones`);
});

// ---------- 2. Desglose del dorado ----------
const casosDorado = [
  { nombre: 'premium 125 × 200, 8 mm, oro rosa', caso: { producto: PREMIUM, ancho: 125, alto: 200, espesor: '8mm', glass_finish: 'transparent', color_acc: 'oro_rosa' }, bano: 330000, kit: 280000 },
  { nombre: 'plegable dorada', caso: { producto: PLEGABLE, ancho: 109.5, alto: 193, espesor: '6mm', glass_finish: 'transparent', color_acc: 'dorado' }, bano: 280000, kit: 360000 },
  { nombre: 'pieza suelta del vidrio de reemplazo en oro rosa', caso: { producto: REEMPLAZO, ancho: 60, alto: 185, espesor: '8mm', glass_finish: 'transparent', reemplazo_origen: 'batiente', color_acc: 'oro_rosa', piezas: { bisagra: 2, boton: 1 } }, bano: 100000 },
];

test('2 dorado: «Kit / accesorios (natural)» + «Baño dorado u oro rosa» suman el costo de accesorios', () => {
  for (const { nombre, caso, bano, kit } of casosDorado) {
    const r = cotizar(nuevo, caso);
    const filas = nuevo.run(`filasAccesorios(${JSON.stringify(r.d)})`);
    assert.equal(JSON.stringify(filas.map((f) => f.label)), JSON.stringify(['Kit / accesorios (natural)', 'Baño dorado u oro rosa']), nombre);
    assert.equal(filas[0].valor + filas[1].valor, r.d.accesorios, `${nombre}: la suma da los accesorios`);
    assert.equal(filas[1].valor, bano, `${nombre}: baño`);
    if (kit !== undefined) assert.equal(filas[0].valor, kit, `${nombre}: kit`);
    // El kit sin baño es lo mismo que cuestan los accesorios en natural (mismo caso).
    const natural = cotizar(nuevo, { ...caso, color_acc: 'natural' });
    assert.equal(filas[0].valor, natural.d.accesorios, `${nombre}: kit = accesorios en natural`);
    // Pantalla: sin «· de eso…», y las filas del desglose no suman el baño aparte.
    const html = nuevo.el('desglose-lista').children.map((c) => c.innerHTML).join('\n');
    assert.doesNotMatch(html, /de eso/);
    assert.match(html, /Kit \/ accesorios \(natural\)/);
    assert.match(html, /Baño dorado u oro rosa/);
    // Ni el mensaje ni el presupuesto dicen el baño ni sus costos.
    assert.doesNotMatch(r.mensaje, /baño dorado|accesorios \(natural\)|kit \//i);
  }
});

test('3 natural y negro: una sola fila «Accesorios / Kit», como antes', () => {
  for (const color_acc of ['natural', 'negro']) {
    const r = cotizar(nuevo, { ...casosDorado[0].caso, color_acc });
    assert.equal(JSON.stringify(nuevo.run(`filasAccesorios(${JSON.stringify(r.d)})`)), JSON.stringify([{ label: 'Accesorios / Kit', valor: r.d.accesorios }]));
  }
  assert.equal(nuevo.run('filasAccesorios({ accesorios: 0, banoDorado: 0 }).length'), 0);
});

// ---------- 3. La pantalla en el teléfono ----------
const html = read('index.html');
const css = read('styles.css');
const agendaCss = read('agenda/agenda.css');

test('4 se puede hacer zoom con los dedos', () => {
  const viewport = html.match(/<meta name="viewport" content="([^"]+)"/)[1];
  assert.doesNotMatch(viewport, /user-scalable\s*=\s*no|maximum-scale\s*=\s*1(\.0)?\b/);
  assert.match(viewport, /width=device-width/);
});

test('5 encabezado: título corto, Aluminio sin el naranja, botones con nombre y de 44 px de alto', () => {
  const header = html.match(/<header class="app-header">([\s\S]*?)<\/header>/)[1];
  assert.match(header, /<h1>Cotizador<\/h1>/);
  assert.doesNotMatch(header, /style=/, 'sin estilos en línea');
  assert.doesNotMatch(header, /ALUMINIO|COTIZADOR PRO|#f59e0b|#d97706/);
  for (const accion of ['abrirVistaAluminio()', 'dash_abrir()', 'abrirConfig()']) {
    const boton = header.match(new RegExp(`<button[^>]*onclick="${accion.replace(/[()]/g, '\\$&')}"[^>]*>`))[0];
    assert.match(boton, /class="app-header-btn/);
    assert.match(boton, /aria-label="[^"]+"/);
  }
  // agenda/ui.js pone «Agenda» de primero en «header > div»: ese div sigue siendo el de los botones.
  assert.match(html, /<header class="app-header">\s*<h1>Cotizador<\/h1>\s*<div class="app-header-actions">/);
  const regla = css.match(/\.app-header \.app-header-btn,\s*\.app-header \.agenda-header-button\s*\{([^}]*)\}/)[1];
  assert.match(regla, /min-height:\s*44px/);
  assert.match(css.match(/\.app-header \.app-header-icon\s*\{([^}]*)\}/)[1], /width:\s*44px/);
  // La regla del encabezado le gana a la de agenda.css (más específica).
  assert.match(agendaCss, /^\.agenda-header-button\{/);
});

test('6 «Calcular» va en una barra pegada abajo; «Limpiar» queda arriba, aparte y con menos peso', () => {
  const barra = html.match(/<div class="barra-calcular">([\s\S]*?)<\/div>/)[1];
  assert.match(barra, /onclick="calcular\(\)"/);
  assert.doesNotMatch(barra, /limpiarTodo/);
  const sticky = css.match(/\.barra-calcular\s*\{([^}]*)\}/)[1];
  assert.match(sticky, /position:\s*sticky/);
  assert.match(sticky, /bottom:\s*0/);
  const limpiar = html.match(/<button[^>]*onclick="limpiarTodo\(\)"[^>]*>([^<]*)<\/button>/);
  assert.match(limpiar[0], /class="btn-limpiar"/);
  assert.doesNotMatch(limpiar[0], /btn-calc/);
  assert.equal(limpiar[1], 'Limpiar formulario');
  assert.ok(html.indexOf('limpiarTodo()') < html.indexOf('id="producto"'), '«Limpiar» va antes del formulario');
  assert.ok(html.indexOf('class="barra-calcular"') > html.indexOf('id="observaciones"'), '«Calcular» va después del formulario');
  assert.match(css.match(/\.btn-limpiar\s*\{([^}]*)\}/)[1], /min-height:\s*44px/);
});

const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test('7 etiquetas y textos de ejemplo («Ej: 120») con contraste de 4,5:1 o más', () => {
  const secundario = css.match(/--text-secondary:\s*(#[0-9a-fA-F]{6})/)[1];
  assert.ok(contraste(secundario, '#ffffff') >= 4.5, `etiquetas ${secundario}`);
  assert.match(css.match(/^\s*label\s*\{([^}]*)\}/m)[1], /color:\s*var\(--text-secondary\)/);
  const placeholder = css.match(/input::placeholder,\s*textarea::placeholder\s*\{([^}]*)\}/)[1];
  const color = placeholder.match(/color:\s*(#[0-9a-fA-F]{6})/)[1];
  assert.ok(contraste(color, '#edf2f7') >= 4.5, `placeholder ${color} sobre el campo`);
  assert.ok(contraste('#2c5282', '#ffffff') >= 4.5, 'texto de los botones del encabezado');
  // Título blanco (1,2 rem en negrilla = texto grande, pide 3:1) sobre el azul más claro del encabezado.
  assert.ok(contraste('#ffffff', '#3182ce') >= 3);
});
