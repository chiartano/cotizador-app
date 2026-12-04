// B10 «Dorado y oro rosa más caros» (2026-11-30). Datos ficticios.
// Regla aprobada el 2026-11-30 (ficha 02-accesorios.md §1): el baño en dorado u
// oro rosa de cada kit es la suma del baño de sus piezas, nunca menos de $200.000 (el mínimo
// de Configuración). La pieza suelta usa el baño de cada pieza, ya no $22.000 parejos.
// Una prueba por kit, con el mínimo y con el conteo de puertas; el cliente no ve costos;
// lo puesto a mano en un teléfono no pisa el recargo nuevo.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const V732 = 'b3923a2';
const readAt = (rev, file) => execFileSync('git', ['show', `${rev}:${file}`], { cwd: root, encoding: 'utf8' });

function test(name, fn) {
  try { fn(); console.log(`ok - ${name}`); }
  catch (error) { console.error(`not ok - ${name}`); throw error; }
}

// ---------- DOM mínimo para correr app.js y visual.js de verdad ----------
function makeStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => { data.set(k, String(v)); },
    removeItem: (k) => { data.delete(k); },
    clear: () => data.clear(),
    dump: () => Object.fromEntries(data),
  };
}

function makeHarness({ storage = {}, app = read('app.js'), visual = read('visual.js'), confirmar = true } = {}) {
  const drawn = [];
  const ctx = new Proxy({}, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (prop === 'fillText' || prop === 'strokeText') return (text) => { drawn.push(String(text)); };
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
  const confirmaciones = [];
  const localStorage = makeStorage(storage);
  const context = {
    console, Math, JSON, Date, Number, String, Object, Array, Promise, Intl, Map, Set, parseFloat, parseInt, isNaN,
    encodeURIComponent, decodeURIComponent, CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init?.detail; } },
    document, localStorage,
    navigator: { clipboard: { writeText: () => Promise.resolve() }, onLine: true },
    location: { reload() {} },
    confirm: (texto) => { confirmaciones.push(texto); return confirmar; }, alert() {},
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
  return {
    context, document, opened, drawn, localStorage, confirmaciones,
    el: (id) => document.getElementById(id),
    runTimers() { while (timers.length) timers.shift()(); },
    run: (code) => vm.runInContext(code, context),
  };
}

function fill(h, values) {
  const defaults = {
    producto: '', ancho: '', ancho2: '', alto: '', espesor: '', linea: 'controlada', mercado: '',
    color_acc: '', glass_finish: '', recargo_transporte: '', extra_acc: '', descuento_adicional: '',
    observaciones: '', 'cantidad-item': '1',
    // B8, segunda parte
    ancho3: '', reemplazo_pieza: 'puerta', reemplazo_origen: 'corrediza', l_puertas: '1',
  };
  const { piezas = {}, ...campos } = values;
  Object.entries({ ...defaults, ...campos }).forEach(([id, value]) => { h.el(id).value = String(value); });
  ['check-desmonte', 'check-espejo-led', 'check-espejo-otro', 'check-chaflan'].forEach((id) => { h.el(id).checked = !!values[id]; });
  ['bisagra', 'bisagra_vv', 'boton', 'mariposa', 'manija', 'deslizantes', 'deslizantes_sup', 'medias_lunas', 'terminales',
    'tubo', 'riel', 'guia', 'burbuja', 'barredor', 'boquete', 'l_fija'].forEach((p) => { h.el(`pieza_${p}`).value = piezas[p] ? String(piezas[p]) : ''; });
}

// Calcula y devuelve { precio, d (desglose), calc (lastCalculation) }.
function cotizar(h, values) {
  let resultado = null;
  const original = h.context.mostrarResultados;
  h.context.mostrarResultados = (final, neto, d, ...rest) => { resultado = { precio: final, d }; return original(final, neto, d, ...rest); };
  fill(h, values);
  h.run('calcular()');
  h.context.mostrarResultados = original;
  assert.ok(resultado, `calcular() no dio resultado para ${JSON.stringify(values)}`);
  return { ...resultado, calc: h.run('lastCalculation') };
}

const fmt = (n) => '$' + Math.round(n).toLocaleString('es-CO', { maximumFractionDigits: 0 });
// AT (2026-11-27): «Estructura posterior en aluminio» es el texto aprobado del espejo, no un costo.
const COST_WORDS = /costo|margen|utilidad|ganancia|estructura(?! posterior en aluminio)|insumo|base gravable|a declarar|proveedor|desglose|m[ií]nimo|el cliente no ve/i;
const CLASICA = 'División Corrediza Clásica';
const PREMIUM = 'División Corrediza Premium';
const BATIENTE = 'División Batiente (Tradicional)';
const L_COR = 'División de baño L - Corrediza';
const L_BAT = 'División de baño L - Batiente';
const PLEGABLE = 'División de baño plegable (2 hojas)';
const PANEL = 'Panel fijo piso a techo (perfil U)';
const TIRAS = 'Tiras de vidrio 5 mm (adicional)';
const REPISA = 'Repisa de vidrio 6 mm (hasta 30 cm)';
const ESPEJO = 'Espejo Flotante';
const CORTAVIENTO = 'Cortaviento / Oficina';


const L_PREMIUM = 'División de baño L - Corrediza premium';
const NEO = 'División neoangular';
const REEMPLAZO = 'Vidrio de reemplazo para división';
const base = { alto: 190, espesor: '8mm', glass_finish: 'transparent', linea: 'controlada' };
// Recargo dorado de un kit = accesorios en dorado − accesorios en natural (mismo caso).
function recargo(h, caso) {
  const dorado = cotizar(h, { ...base, ...caso, color_acc: 'dorado' }).d.accesorios;
  const natural = cotizar(h, { ...base, ...caso, color_acc: 'natural' }).d.accesorios;
  const rosa = cotizar(h, { ...base, ...caso, color_acc: 'oro_rosa' }).d.accesorios;
  assert.equal(rosa, dorado, `oro rosa = dorado en ${caso.producto}`);
  return dorado - natural;
}
const sinMinimo = (h, producto, puertas = 1) => h.run(`banoDoradoKitSinMinimo(${JSON.stringify(producto)}, ${puertas})`);

// ---------- 1. Una prueba por kit ----------
test('1 premium: $330.000 (factura), por encima del mínimo', () => {
  const h = makeHarness();
  assert.equal(sinMinimo(h, PREMIUM), 330000);
  assert.equal(recargo(h, { producto: PREMIUM, ancho: 120 }), 330000);
  // Con más de 150 cm el kit sube $50.000 como antes; el baño sigue igual.
  assert.equal(recargo(h, { producto: PREMIUM, ancho: 160 }), 330000);
});

test('2 plegable: $280.000 (4 bisagras, 2 botones haladera, tubo, 2 terminales y carro guía)', () => {
  const h = makeHarness();
  assert.equal(sinMinimo(h, PLEGABLE), 4 * 40000 + 2 * 20000 + 40000 + 2 * 10000 + 20000);
  const caso = { producto: PLEGABLE, ancho: 109.5, alto: 193, espesor: '6mm', glass_finish: 'transparent' };
  assert.equal(cotizar(h, { ...caso, color_acc: 'dorado' }).d.accesorios, 360000 + 280000);
  assert.equal(cotizar(h, { ...caso, color_acc: 'oro_rosa' }).d.accesorios, 360000 + 280000);
  assert.equal(cotizar(h, { ...caso, color_acc: 'negro' }).d.accesorios, 410000); // el negro no cambia
});

test('3 L corrediza: $230.000 con 1 puerta y $300.000 con 2 (conteo de puertas)', () => {
  const h = makeHarness();
  assert.equal(sinMinimo(h, L_COR, 1), 230000);
  assert.equal(sinMinimo(h, L_COR, 2), 300000);
  assert.equal(recargo(h, { producto: L_COR, ancho: 100, ancho2: 60, l_puertas: '1' }), 230000);
  assert.equal(recargo(h, { producto: L_COR, ancho: 100, ancho2: 60, l_puertas: '2' }), 300000);
  // B12 (2026-12-04): en natural las puertas ya cuentan (kit de $195.000 o $235.000); lo prueba b12-kits.
  assert.equal(cotizar(h, { ...base, producto: L_COR, ancho: 100, ancho2: 60, color_acc: 'dorado', l_puertas: '2' }).calc.raw.l_puertas, 2);
});

test('4 L batiente: 1 puerta suma $160.000 y cobra el mínimo; 2 puertas, $260.000', () => {
  const h = makeHarness();
  assert.equal(sinMinimo(h, L_BAT, 1), 160000);
  assert.equal(sinMinimo(h, L_BAT, 2), 260000);
  assert.equal(recargo(h, { producto: L_BAT, ancho: 90, ancho2: 70, l_puertas: '1' }), 200000);
  assert.equal(recargo(h, { producto: L_BAT, ancho: 90, ancho2: 70, l_puertas: '2' }), 260000);
});

test('5 clásica: suma $150.000 (con guías) y cobra el mínimo de $200.000, también con el kit A1b', () => {
  const h = makeHarness();
  assert.equal(sinMinimo(h, CLASICA), 150000);
  assert.equal(recargo(h, { producto: CLASICA, ancho: 140, espesor: '6mm' }), 200000);
  assert.equal(recargo(h, { producto: CLASICA, ancho: 130, espesor: '8mm' }), 200000); // A1b
});

test('6 batiente y neoangular: suman $130.000 y $160.000, cobran el mínimo', () => {
  const h = makeHarness();
  assert.equal(sinMinimo(h, BATIENTE), 130000);
  assert.equal(recargo(h, { producto: BATIENTE, ancho: 90 }), 200000);
  assert.equal(sinMinimo(h, NEO), 160000);
  assert.equal(recargo(h, { producto: NEO, ancho: 60, ancho2: 80, ancho3: 60 }), 200000);
});

test('7 L premium: el baño sigue a su kit (ficha D13): × 1,05 con 1 puerta, 2 kits con 2', () => {
  const h = makeHarness();
  assert.equal(recargo(h, { producto: L_PREMIUM, ancho: 100, ancho2: 60, l_puertas: '1' }), 330000 * 1.05);
  assert.equal(recargo(h, { producto: L_PREMIUM, ancho: 100, ancho2: 60, l_puertas: '2' }), 660000);
});

test('8 sin piezas en la ficha: el cortaviento paga el mínimo por metro, como antes; el panel fijo no suma baño', () => {
  const h = makeHarness();
  assert.equal(recargo(h, { producto: CORTAVIENTO, ancho: 150, alto: 200 }), 200000 * 1.5);
  assert.equal(recargo(h, { producto: PANEL, ancho: 50, alto: 215, espesor: '6mm' }), 0);
});

// ---------- 2. El mínimo ----------
test('9 el mínimo sale de Configuración: subirlo sube los kits baratos; nunca baja lo que suman las piezas', () => {
  const h = makeHarness();
  h.run('currentConfig.globales.extra_color_dorado = 300000');
  assert.equal(recargo(h, { producto: CLASICA, ancho: 140, espesor: '6mm' }), 300000);
  assert.equal(recargo(h, { producto: PREMIUM, ancho: 120 }), 330000);
  assert.equal(recargo(h, { producto: L_COR, ancho: 100, ancho2: 60, l_puertas: '1' }), 300000);
  h.run('currentConfig.globales.extra_color_dorado = 150000');
  assert.equal(recargo(h, { producto: PREMIUM, ancho: 120 }), 330000);
  assert.equal(recargo(h, { producto: PLEGABLE, ancho: 100, espesor: '6mm' }), 280000);
  assert.equal(recargo(h, { producto: CLASICA, ancho: 140, espesor: '6mm' }), 150000);
});

// ---------- 3. Pieza suelta ----------
test('10 pieza suelta en dorado u oro rosa: el baño de cada pieza de la ficha, ya no $22.000 parejos', () => {
  const h = makeHarness();
  const acc = (color, piezas) => cotizar(h, { producto: REEMPLAZO, ancho: 60, alto: 185, espesor: '8mm', glass_finish: 'transparent',
    reemplazo_origen: 'batiente', color_acc: color, piezas }).d.accesorios;
  const extra = (piezas) => acc('dorado', piezas) - acc('', piezas);
  assert.equal(extra({ bisagra: 2, boton: 1 }), 2 * 40000 + 20000);
  assert.equal(extra({ bisagra_vv: 1, manija: 1, mariposa: 1 }), 40000 + 40000 + 20000);
  assert.equal(extra({ deslizantes: 1, medias_lunas: 1, terminales: 1 }), 2 * 20000 + 2 * 10000 + (2 * 10000 + 10000));
  assert.equal(extra({ tubo: 1.5, riel: 1.2 }), 40000 + 50000); // uno por renglón, sin importar los metros
  assert.equal(extra({ boquete: 3, l_fija: 2 }), 5 * 10000);
  assert.equal(extra({ guia: 2, barredor: 1 }), 0); // no se bañan
  assert.equal(acc('oro_rosa', { bisagra: 2, boton: 1 }), acc('dorado', { bisagra: 2, boton: 1 }));
  assert.equal(acc('negro', { bisagra: 2, boton: 1 }) - acc('', { bisagra: 2, boton: 1 }), 3 * 5000); // el negro no cambia
  // El costo viejo por pieza ya no existe ni en la app ni en Configuración.
  assert.equal(h.run('DEFAULT_CONFIG.globales.acc_extra_dorado_pieza'), undefined);
  assert.doesNotMatch(read('app.js'), /acc_extra_dorado_pieza/);
});

// ---------- 4. Configuración y lo puesto a mano en cada teléfono ----------
const DEFAULTS = makeHarness().run('JSON.parse(JSON.stringify(DEFAULT_CONFIG))');
const guardada = (globales = {}) => {
  const cfg = JSON.parse(JSON.stringify(DEFAULTS));
  Object.assign(cfg.globales, globales);
  return JSON.stringify(cfg);
};

test('11 un teléfono con la configuración de la v7.36 (con los $22.000 por pieza) recibe el recargo nuevo sin avisos', () => {
  const h = makeHarness({ storage: { vidrios_config: guardada({ acc_extra_dorado_pieza: 22000 }), wilan_kit_premium_280000: 'al-dia' } });
  h.runTimers();
  assert.ok(!h.el('toast-container').log.some((t) => /puestos? a mano distint/.test(t.innerHTML)));
  assert.equal(recargo(h, { producto: PREMIUM, ancho: 120 }), 330000);
  const r = cotizar(h, { producto: REEMPLAZO, ancho: 60, alto: 185, espesor: '8mm', glass_finish: 'transparent', reemplazo_origen: 'batiente', color_acc: 'dorado', piezas: { boton: 1 } });
  assert.equal(r.d.accesorios, 15000 + 20000);
});

test('12 un mínimo puesto a mano no pisa la suma de las piezas, y el aviso de las fichas lo sigue mostrando', () => {
  const h = makeHarness({ storage: { vidrios_config: guardada({ extra_color_dorado: 150000 }), wilan_kit_premium_280000: 'al-dia' } });
  h.runTimers();
  const aviso = h.el('toast-container').log.map((t) => t.innerHTML).join('\n');
  assert.match(aviso, /MÍNIMO DEL BAÑO DORADO U ORO ROSA POR KIT: \$150\.000 \(ficha \$200\.000\)/);
  assert.equal(recargo(h, { producto: PREMIUM, ancho: 120 }), 330000);
  assert.equal(recargo(h, { producto: L_COR, ancho: 100, ancho2: 60, l_puertas: '2' }), 300000);
});

test('13 Configuración muestra el baño de cada kit y de cada pieza, con los estimados marcados', () => {
  const h = makeHarness();
  const nota = h.el('tab-divisiones').children.find((c) => c.id === 'nota-bano-dorado');
  assert.ok(nota, 'falta la nota del baño en Configuración → Divisiones');
  assert.match(nota.innerText, /Premium \$330\.000/);
  assert.match(nota.innerText, /plegable \$280\.000/);
  assert.match(nota.innerText, /L corrediza \$230\.000 \(1 puerta\) o \$300\.000 \(2\)/);
  assert.match(nota.innerText, /clásica \$200\.000/);
  // B12 (2026-12-04): quedaron confirmados la bisagra, la manija vertical, la media luna, el terminal,
  // el freno y el riel («Los estimados están bien»); siguen estimados la mariposa, el codo, el
  // boquete y la L fija (P9).
  assert.match(nota.innerText, /bisagra \$40\.000 ·/);
  assert.match(nota.innerText, /manija vertical \$40\.000\./);
  assert.match(nota.innerText, /riel \$50\.000 ·/);
  assert.match(nota.innerText, /mariposa \$20\.000 \(estimado\)/);
  assert.match(nota.innerText, /boquete \$10\.000 \(estimado\)/);
  assert.doesNotMatch(nota.innerText, /(?:bisagra|manija vertical|riel|media luna|terminal|freno) \$[\d.]+ \(estimado\)/);
  assert.match(nota.innerText, /tubo \$40\.000 ·/);
  assert.match(nota.innerText, /panel fijo con perfil U no suma baño/);
  const etiquetas = [];
  h.el('tab-especiales').children.forEach((g) => g.children.forEach((c) => { if (c.innerText) etiquetas.push(c.innerText); }));
  assert.ok(!etiquetas.some((e) => /DORADO U ORO ROSA POR PIEZA/.test(e)));
});

// B12 (2026-12-04): las tres L preguntan las puertas en todos los colores (el kit cambia con 1 o 2).
test('14 la casilla de puertas: siempre en las tres L, en todos los colores; nunca en las demás', () => {
  const h = makeHarness();
  const visible = (producto, color) => { fill(h, { producto, color_acc: color }); h.run('verificarProducto()'); return h.el('group-l-puertas').style.display; };
  assert.equal(visible(L_PREMIUM, 'natural'), 'block');
  assert.equal(visible(L_COR, 'natural'), 'block');
  assert.equal(visible(L_BAT, 'negro'), 'block');
  assert.equal(visible(L_COR, 'dorado'), 'block');
  assert.equal(visible(L_BAT, 'oro_rosa'), 'block');
  assert.equal(visible(CLASICA, 'dorado'), 'none');
  assert.match(read('index.html'), /<select id="color_acc" onchange="verificarProducto\(\)">/);
});

test('15 editar una L dorada desde el carrito recupera las puertas', () => {
  const h = makeHarness();
  cotizar(h, { ...base, producto: L_COR, ancho: 100, ancho2: 60, color_acc: 'dorado', l_puertas: '2' });
  h.run('agregarItem()');
  h.el('l_puertas').value = '1';
  h.run('editarItem(0)');
  assert.equal(h.el('l_puertas').value, '2');
  assert.equal(h.run('lastCalculation.raw.l_puertas'), 2);
});

test('16 el comparador cobra el mismo baño que el cálculo principal', () => {
  const h = makeHarness();
  vm.runInContext(read('comparador.js'), h.context, { filename: 'comparador.js' });
  for (const caso of [
    { ...base, producto: PREMIUM, ancho: 120, color_acc: 'dorado' },
    { ...base, producto: CLASICA, ancho: 140, espesor: '6mm', color_acc: 'oro_rosa' },
    { ...base, producto: L_BAT, ancho: 90, ancho2: 70, color_acc: 'dorado', l_puertas: '2' },
  ]) {
    const r = cotizar(h, caso);
    h.run('cmp_baseSnapshot = JSON.parse(JSON.stringify(lastCalculation.raw))');
    const cmp = h.run(`cmp_calcularPrincipal(${JSON.stringify(caso.producto)})`);
    assert.equal(Math.round(cmp.precioFinal), Math.round(r.precio), caso.producto);
  }
});

// ---------- 5. El cliente no ve costos ----------
test('17 premium, plegable, clásica y L en dorado: mensaje, presupuesto e imagen sin costos ni baño', () => {
  const h = makeHarness();
  const casos = [
    { ...base, producto: PREMIUM, ancho: 120, color_acc: 'dorado' },
    { ...base, producto: PLEGABLE, ancho: 109.5, alto: 193, espesor: '6mm', color_acc: 'oro_rosa' },
    { ...base, producto: CLASICA, ancho: 140, espesor: '6mm', color_acc: 'dorado' },
    { ...base, producto: L_COR, ancho: 100, ancho2: 60, color_acc: 'dorado', l_puertas: '2' },
  ];
  const textos = [];
  const costos = [];
  for (const caso of casos) {
    const r = cotizar(h, caso);
    costos.push(r.d);
    assert.ok(r.d.banoDorado > 0, 'el desglose interno lleva el baño');
    h.run('compartir()');
    textos.push(h.opened[h.opened.length - 1]);
    h.drawn.length = 0;
    h.run('viz_generarParaPrincipal()');
    textos.push(h.drawn.join('\n'));
    h.run('agregarItem()');
  }
  h.run('compartirCompleto()');
  textos.push(h.opened[h.opened.length - 1]);
  for (const texto of textos) {
    assert.ok(texto.length > 0);
    assert.doesNotMatch(texto, COST_WORDS);
    assert.doesNotMatch(texto, /baño (?:en )?dorado|baño de cada|estimado|recargo/i);
    const sinVisita = texto.replace(/Visita de medidas:\*? \$20\.000/g, '');
    for (const d of costos) {
      for (const clave of ['vidrio', 'accesorios', 'banoDorado', 'instalacion', 'transporte', 'insumos', 'estructura', 'ganancia', 'baseGravable', 'ivaADeclarar']) {
        if (d[clave] > 0) assert.ok(!sinVisita.includes(fmt(d[clave])), `aparece el costo «${clave}» (${fmt(d[clave])})`);
      }
    }
    for (const valor of [330000, 280000, 300000, 200000]) assert.ok(!sinVisita.includes(fmt(valor)), `aparece ${fmt(valor)}`);
  }
  // El desglose interno (costos a la vista, sin PIN) sí dice cuánto es el baño.
  cotizar(h, casos[0]);
  const filas = h.el('desglose-lista').children.map((c) => c.innerHTML).join('\n');
  // B11: el baño va en su propia fila, que suma con «Kit / accesorios (natural)».
  assert.match(filas, /Baño dorado u oro rosa<\/span> <span class="detail-val" style="">\$\s?330\.000/);
});
