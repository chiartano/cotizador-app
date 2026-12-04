// B12 «Kits y piezas de AP-K en el Cotizador» (2026-12-04). Datos ficticios.
// Ficha 06-kits-al-detalle.md (AP-K, respuestas del 2026-12-04): la L corrediza usa el kit
// de $195.000 con 1 puerta y $235.000 con 2; la L batiente, $335.000 y $460.000; la L premium paga
// el negro por cada kit; las tres L preguntan las puertas en todos los colores. Una prueba por kit y
// color con el mínimo de $200.000 y las puertas; las filas del desglose suman los accesorios; el
// cliente no ve costos; lo que tiene cada teléfono pasa solo o se avisa.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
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
const V738 = '6045a89';
const CLASICA = 'División Corrediza Clásica';
const PREMIUM = 'División Corrediza Premium';
const BATIENTE = 'División Batiente (Tradicional)';
const L_COR = 'División de baño L - Corrediza';
const L_BAT = 'División de baño L - Batiente';
const L_PREMIUM = 'División de baño L - Corrediza premium';
const NEO = 'División neoangular';
const PLEGABLE = 'División de baño plegable (2 hojas)';
const PANEL = 'Panel fijo piso a techo (perfil U)';
const CORTAVIENTO = 'Cortaviento / Oficina';
const COLORES = ['natural', 'negro', 'dorado', 'oro_rosa'];
const base = { alto: 190, espesor: '8mm', glass_finish: 'transparent', linea: 'controlada' };
const acc = (h, caso) => cotizar(h, { ...base, ...caso }).d.accesorios;

// ---------- 1. Una prueba por kit y color (ficha 06, columnas Natural, Negro y Dorado u oro rosa) ----------
// [producto, caso, natural, negro, dorado]: el oro rosa cuesta lo mismo que el dorado.
const KITS = [
  ['K5 L corrediza, 1 puerta', L_COR, { ancho: 100, ancho2: 60, l_puertas: '1' }, 195000, 245000, 425000],
  ['K6 L corrediza, 2 puertas', L_COR, { ancho: 100, ancho2: 60, l_puertas: '2' }, 235000, 285000, 535000],
  ['K7 L batiente, 1 puerta (baño $160.000 → mínimo $200.000)', L_BAT, { ancho: 90, ancho2: 70, l_puertas: '1' }, 335000, 385000, 535000],
  ['K8 L batiente, 2 puertas', L_BAT, { ancho: 90, ancho2: 70, l_puertas: '2' }, 460000, 510000, 720000],
  ['K15 L premium, 1 puerta', L_PREMIUM, { ancho: 100, ancho2: 60, l_puertas: '1' }, 294000, 344000, 640500],
  ['K15 L premium, 2 puertas (negro por cada kit)', L_PREMIUM, { ancho: 100, ancho2: 60, l_puertas: '2' }, 560000, 660000, 1220000],
  // Lo que B12 no cambia, para ver que sigue como la ficha.
  ['K1 clásica (guías y botón haladera; baño $150.000 → mínimo)', CLASICA, { ancho: 110, espesor: '6mm' }, 120000, 170000, 320000],
  ['K2 clásica A1b', CLASICA, { ancho: 130 }, 180000, 230000, 380000],
  ['K3 premium', PREMIUM, { ancho: 120 }, 280000, 330000, 610000],
  ['K4 batiente (mariposa; baño $130.000 → mínimo)', BATIENTE, { ancho: 100 }, 135000, 185000, 335000],
  ['K9 neoangular', NEO, { ancho: 80, ancho2: 40, ancho3: 40 }, 335000, 385000, 535000],
  ['K11 plegable', PLEGABLE, { ancho: 109.5, alto: 193, espesor: '6mm' }, 360000, 410000, 640000],
  ['K14 cortaviento, 2 m: por metro, como hoy (P8)', CORTAVIENTO, { ancho: 200, alto: 200 }, 180000, 280000, 580000],
];

test('1 cada kit en natural, negro, dorado y oro rosa da lo de la ficha 06', () => {
  const h = makeHarness();
  for (const [nombre, producto, caso, natural, negro, dorado] of KITS) {
    const esperado = { natural, negro, dorado, oro_rosa: dorado };
    for (const color_acc of COLORES) {
      assert.equal(acc(h, { producto, ...caso, color_acc }), esperado[color_acc], `${nombre}, ${color_acc}`);
    }
  }
});

test('2 las tres L: el número de puertas cambia el kit en todos los colores y queda en la cotización', () => {
  const h = makeHarness();
  for (const producto of [L_COR, L_BAT, L_PREMIUM]) {
    for (const color_acc of COLORES) {
      const uno = cotizar(h, { ...base, producto, ancho: 100, ancho2: 60, color_acc, l_puertas: '1' });
      const dos = cotizar(h, { ...base, producto, ancho: 100, ancho2: 60, color_acc, l_puertas: '2' });
      assert.ok(dos.d.accesorios > uno.d.accesorios, `${producto} ${color_acc}: 2 puertas cuesta más`);
      assert.ok(dos.precio > uno.precio, `${producto} ${color_acc}: precio`);
      assert.equal(uno.calc.raw.l_puertas, 1);
      assert.equal(dos.calc.raw.l_puertas, 2);
    }
  }
  // La casilla se ve en las tres L, en todos los colores, y en nada más.
  const visible = (producto, color) => { fill(h, { producto, color_acc: color }); h.run('verificarProducto()'); return h.el('group-l-puertas').style.display; };
  for (const color of ['', ...COLORES]) {
    for (const producto of [L_COR, L_BAT, L_PREMIUM]) assert.equal(visible(producto, color), 'block', `${producto} ${color}`);
    for (const producto of [CLASICA, PREMIUM, BATIENTE, NEO, PLEGABLE, PANEL, CORTAVIENTO]) assert.equal(visible(producto, color), 'none', `${producto} ${color}`);
  }
});

test('3 el mínimo de $200.000 sigue: el kit cuyo baño suma menos paga el mínimo, y subirlo los sube', () => {
  const h = makeHarness();
  const bano = (producto, caso) => acc(h, { producto, ...caso, color_acc: 'dorado' }) - acc(h, { producto, ...caso, color_acc: 'natural' });
  assert.equal(h.run(`banoDoradoKitSinMinimo(${JSON.stringify(L_BAT)}, 1)`), 160000);
  assert.equal(bano(L_BAT, { ancho: 90, ancho2: 70, l_puertas: '1' }), 200000);
  assert.equal(bano(L_BAT, { ancho: 90, ancho2: 70, l_puertas: '2' }), 260000);
  assert.equal(bano(L_COR, { ancho: 100, ancho2: 60, l_puertas: '1' }), 230000);
  h.run('currentConfig.globales.extra_color_dorado = 250000');
  assert.equal(bano(L_COR, { ancho: 100, ancho2: 60, l_puertas: '1' }), 250000);
  assert.equal(bano(L_COR, { ancho: 100, ancho2: 60, l_puertas: '2' }), 300000);
  assert.equal(bano(L_BAT, { ancho: 90, ancho2: 70, l_puertas: '2' }), 260000);
});

test('4 más de 150 cm: +$50.000 al kit de la corrediza, con 1 o 2 puertas; la batiente no', () => {
  const h = makeHarness();
  assert.equal(acc(h, { producto: L_COR, ancho: 160, ancho2: 60, l_puertas: '1', color_acc: 'natural' }), 245000);
  assert.equal(acc(h, { producto: L_COR, ancho: 160, ancho2: 60, l_puertas: '2', color_acc: 'natural' }), 285000);
  assert.equal(acc(h, { producto: L_BAT, ancho: 160, ancho2: 60, l_puertas: '2', color_acc: 'natural' }), 460000);
});

test('5 el panel fijo con perfil U sigue sin negro ni dorado (falta el precio del perfil, P1b)', () => {
  const h = makeHarness();
  const caso = { producto: PANEL, ancho: 100, alto: 200, espesor: '8mm' };
  const natural = acc(h, { ...caso, color_acc: 'natural' });
  assert.equal(natural, 20000);
  for (const color_acc of COLORES) assert.equal(acc(h, { ...caso, color_acc }), natural, color_acc);
});

// ---------- 2. El desglose interno ----------
test('6 en todos los productos y colores, las filas del desglose suman el costo de accesorios', () => {
  const h = makeHarness();
  const productos = h.run('Object.keys(DEFAULT_CONFIG.productos)');
  let revisados = 0;
  for (const producto of productos) {
    for (const color_acc of COLORES) {
      for (const l_puertas of ['1', '2']) {
        const r = cotizar(h, { ...base, producto, ancho: 120, ancho2: 60, ancho3: 40, alto: 200, color_acc, l_puertas, piezas: { bisagra: 2, boton: 1 } });
        const filas = h.run(`filasAccesorios(${JSON.stringify(r.d)})`);
        const suma = filas.reduce((t, f) => t + f.valor, 0);
        assert.equal(suma, r.d.accesorios, `${producto} ${color_acc} ${l_puertas}: las filas suman los accesorios`);
        if (r.d.banoDorado > 0) {
          assert.equal(JSON.stringify(filas.map((f) => f.label)), JSON.stringify(['Kit / accesorios (natural)', 'Baño dorado u oro rosa']));
          // El kit sin baño es lo que cuestan los accesorios en natural (mismo caso).
          const natural = cotizar(h, { ...base, producto, ancho: 120, ancho2: 60, ancho3: 40, alto: 200, color_acc: 'natural', l_puertas, piezas: { bisagra: 2, boton: 1 } });
          assert.equal(filas[0].valor, natural.d.accesorios, `${producto} ${color_acc} ${l_puertas}: kit = natural`);
        }
        revisados++;
      }
    }
  }
  assert.ok(revisados > 100, `se revisaron ${revisados}`);
  // La L batiente dorada de 2 puertas, a la vista en la pantalla: $460.000 + $260.000.
  cotizar(h, { ...base, producto: L_BAT, ancho: 90, ancho2: 70, color_acc: 'dorado', l_puertas: '2' });
  const filas = h.el('desglose-lista').children.map((c) => c.innerHTML).join('\n');
  assert.match(filas, /Kit \/ accesorios \(natural\)<\/span> <span class="detail-val" style="">\$\s?460\.000/);
  assert.match(filas, /Baño dorado u oro rosa<\/span> <span class="detail-val" style="">\$\s?260\.000/);
});

// ---------- 3. El cliente no ve costos ----------
test('7 las L en cada color: mensaje, presupuesto e imagen sin costos; dicen cuántas puertas', () => {
  const h = makeHarness();
  const textos = [];
  const costos = [];
  for (const producto of [L_COR, L_BAT, L_PREMIUM]) {
    for (const color_acc of COLORES) {
      for (const l_puertas of ['1', '2']) {
        const r = cotizar(h, { ...base, producto, ancho: 100, ancho2: 60, color_acc, l_puertas });
        costos.push(r.d);
        h.run('compartir()');
        const mensaje = h.opened[h.opened.length - 1];
        assert.match(mensaje, l_puertas === '2' ? /Puertas: 2 \(2 fijos y 2 puertas\)/ : /Puertas: 1 \(2 fijos y 1 puerta\)/, `${producto} ${color_acc}`);
        textos.push(mensaje);
        h.drawn.length = 0;
        h.run('viz_generarParaPrincipal()');
        textos.push(h.drawn.join('\n'));
        h.run('agregarItem()');
      }
    }
  }
  h.run('compartirCompleto()');
  textos.push(h.opened[h.opened.length - 1]);
  for (const texto of textos) {
    assert.ok(texto.length > 0);
    assert.doesNotMatch(texto, COST_WORDS);
    assert.doesNotMatch(texto, /baño (?:en )?dorado|baño de cada|estimado|recargo|kit/i);
    const sinVisita = texto.replace(/Visita de medidas:\*? \$20\.000/g, '');
    for (const valor of [195000, 235000, 335000, 460000, 245000, 285000, 510000, 660000, 230000, 260000]) {
      assert.ok(!sinVisita.includes(fmt(valor)), `aparece ${fmt(valor)}`);
    }
    for (const d of costos) {
      for (const clave of ['vidrio', 'accesorios', 'banoDorado', 'instalacion', 'transporte', 'insumos', 'estructura', 'ganancia', 'baseGravable', 'ivaADeclarar']) {
        if (d[clave] > 0) assert.ok(!sinVisita.includes(fmt(d[clave])), `aparece el costo «${clave}» (${fmt(d[clave])})`);
      }
    }
  }
});

// ---------- 4. Configuración y lo que ya tiene cada teléfono ----------
// Un teléfono que usó la v7.38: su configuración guardada y lo que decían las fichas.
function telefonoV738(cambios = {}) {
  const viejo = makeHarness({ app: readAt(V738, 'app.js'), visual: null });
  const cfg = viejo.run('JSON.parse(JSON.stringify(currentConfig))');
  Object.entries(cambios).forEach(([clave, valor]) => { cfg.productos[clave] = valor; });
  return { ...viejo.localStorage.dump(), vidrios_config: JSON.stringify(cfg), wilan_kit_premium_280000: 'al-dia' };
}

test('8 un teléfono con la v7.38 sin tocar pasa solo a $195.000 y $235.000, sin aviso de valores distintos', () => {
  const storage = telefonoV738();
  assert.equal(JSON.parse(storage.vidrios_config).productos[L_COR], 235000);
  const h = makeHarness({ storage });
  h.runTimers();
  assert.ok(!h.el('toast-container').log.some((t) => /puestos? a mano distint/.test(t.innerHTML)));
  assert.equal(h.run(`currentConfig.productos[${JSON.stringify(L_COR)}]`), 195000);
  assert.equal(h.run('currentConfig.globales.kit_l_corrediza_2p'), 235000);
  assert.equal(h.run('currentConfig.globales.kit_l_batiente_2p'), 460000);
  assert.equal(JSON.parse(h.localStorage.getItem('vidrios_config')).productos[L_COR], 195000);
  assert.equal(acc(h, { producto: L_COR, ancho: 100, ancho2: 60, l_puertas: '1', color_acc: 'natural' }), 195000);
  assert.equal(acc(h, { producto: L_BAT, ancho: 90, ancho2: 70, l_puertas: '2', color_acc: 'natural' }), 460000);
  assert.ok(!h.el('tab-general').children.some((c) => c.id === 'aviso-fichas'));
});

test('9 un valor puesto a mano no se pisa: sale en el aviso de valores distintos de las fichas', () => {
  const h = makeHarness({ storage: telefonoV738({ [L_COR]: 250000 }) });
  h.runTimers();
  const aviso = h.el('toast-container').log.map((t) => t.innerHTML).join('\n');
  assert.match(aviso, /DIVISIÓN DE BAÑO L - CORREDIZA \(KIT CON 1 PUERTA\): \$250\.000 \(ficha \$195\.000\)/);
  assert.equal(h.run(`currentConfig.productos[${JSON.stringify(L_COR)}]`), 250000);
  const avisoConfig = h.el('tab-general').children.find((c) => c.id === 'aviso-fichas');
  assert.ok(avisoConfig, 'Configuración muestra el aviso');
  assert.match(avisoConfig.innerText, /un valor puesto a mano distinto/);
  // «Usar los valores de las fichas» lo deja en $195.000.
  h.run('usarValoresDeFichas()');
  assert.equal(JSON.parse(h.localStorage.getItem('vidrios_config')).productos[L_COR], 195000);
});

test('10 Configuración → Divisiones: kit con 1 puerta y con 2, de las fichas; baños confirmados sin «(estimado)»', () => {
  const h = makeHarness();
  const div = h.el('tab-divisiones');
  const grupos = div.children.filter((c) => c.className === 'form-group');
  const etiqueta = (id) => {
    const g = grupos.find((x) => x.children.some((c) => c.id === id));
    assert.ok(g, `falta ${id}`);
    return { label: g.children[0].innerText, ficha: g.children[0].children.some((m) => m.innerText === ' 📋'), valor: g.children[1].value };
  };
  assert.deepEqual(etiqueta(`cfg_productos_${L_COR}`), { label: 'DIVISIÓN DE BAÑO L - CORREDIZA (KIT CON 1 PUERTA)', ficha: true, valor: 195000 });
  assert.deepEqual(etiqueta('cfg_globales_kit_l_corrediza_2p'), { label: 'KIT L CORREDIZA CON 2 PUERTAS', ficha: true, valor: 235000 });
  assert.deepEqual(etiqueta(`cfg_productos_${L_BAT}`), { label: 'DIVISIÓN DE BAÑO L - BATIENTE (KIT CON 1 PUERTA)', ficha: true, valor: 335000 });
  assert.deepEqual(etiqueta('cfg_globales_kit_l_batiente_2p'), { label: 'KIT L BATIENTE CON 2 PUERTAS', ficha: true, valor: 460000 });
  // Cambiar el kit de 2 puertas en Configuración cambia la cotización (lo usa el cálculo, no un número fijo).
  h.run('currentConfig.globales.kit_l_batiente_2p = 470000');
  assert.equal(acc(h, { producto: L_BAT, ancho: 90, ancho2: 70, l_puertas: '2', color_acc: 'natural' }), 470000);
  const nota = div.children.find((c) => c.id === 'nota-bano-dorado').innerText;
  for (const pieza of ['bisagra', 'manija vertical', 'media luna', 'terminal', 'freno', 'riel']) {
    assert.ok(!new RegExp(`${pieza} \\$[\\d.]+ \\(estimado\\)`).test(nota), `${pieza} ya no es estimado`);
  }
  for (const pieza of ['mariposa', 'codo', 'boquete', 'L fija']) {
    assert.ok(new RegExp(`${pieza} \\$[\\d.]+ \\(estimado\\)`).test(nota), `${pieza} sigue estimado (P9)`);
  }
  assert.match(nota, /L batiente \$200\.000 \(1 puerta\) o \$260\.000 \(2\)/);
  assert.match(nota, /L premium \$346\.500 \(1 puerta\) o \$660\.000 \(2\)/);
  assert.equal(h.run('FICHAS.version'), '2026-12-04');
});

// ---------- 5. Comparador y carrito ----------
test('11 el comparador y el carrito usan el kit de las puertas de la cotización', () => {
  const h = makeHarness();
  vm.runInContext(read('comparador.js'), h.context, { filename: 'comparador.js' });
  for (const caso of [
    { ...base, producto: L_BAT, ancho: 90, ancho2: 70, color_acc: 'natural', l_puertas: '2' },
    { ...base, producto: L_COR, ancho: 100, ancho2: 60, color_acc: 'negro', l_puertas: '1' },
    { ...base, producto: L_COR, ancho: 100, ancho2: 60, color_acc: 'oro_rosa', l_puertas: '2' },
  ]) {
    const r = cotizar(h, caso);
    h.run('cmp_baseSnapshot = JSON.parse(JSON.stringify(lastCalculation.raw))');
    const cmp = h.run(`cmp_calcularPrincipal(${JSON.stringify(caso.producto)})`);
    assert.equal(Math.round(cmp.precioFinal), Math.round(r.precio), `${caso.producto} ${caso.color_acc}`);
  }
  // Editar una L natural de 2 puertas desde el carrito recupera las puertas y el precio.
  const r = cotizar(h, { ...base, producto: L_BAT, ancho: 90, ancho2: 70, color_acc: 'natural', l_puertas: '2' });
  h.run('agregarItem()');
  h.el('l_puertas').value = '1';
  h.run('editarItem(0)');
  assert.equal(h.el('l_puertas').value, '2');
  assert.equal(h.run('lastCalculation.raw.l_puertas'), 2);
  assert.equal(Math.round(h.run('lastCalculation.precio')), Math.round(r.calc.precio), 'mismo precio al editar');
});
