// B14 «Datos completos al CRM y dos reglas de precio» (2026-12-05). Datos ficticios.
// El Cotizador manda en rawAttributes qué vidrio se cambia (replacement) y las puertas de la L
// (doors), que el CRM lee desde A16.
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

const L_COR = 'División de baño L - Corrediza';
const L_BAT = 'División de baño L - Batiente';
const L_PREMIUM = 'División de baño L - Corrediza premium';
const CLASICA = 'División Corrediza Clásica';
const REEMPLAZO = 'Vidrio de reemplazo para división';
const base = { alto: 190, espesor: '8mm', glass_finish: 'transparent', linea: 'controlada', color_acc: 'natural' };

// El puente al CRM corre en el mismo contexto que app.js, como en el teléfono.
function conPuente(h) {
  h.run(`window.WilanAgenda.config = { workspaceId: 'wilan-test' };`);
  vm.runInContext(read('agenda/quoteToCrm.js'), h.context, { filename: 'agenda/quoteToCrm.js' });
  return (raw) => h.run('window.WilanAgenda.quoteToCrm').rawAttributes(raw);
}
const crm = (caso) => {
  const h = makeHarness();
  const rawAttributes = conPuente(h);
  const { calc } = cotizar(h, { ...base, ...caso });
  return JSON.parse(JSON.stringify(rawAttributes(calc.raw)));
};

// ---------- 1. Datos completos al CRM (A16 los lee: reemplazoDeItem y puertasDeItem) ----------
test('1 reemplazo: puerta de corrediza con sus piezas, sin la burbuja que suma el precio', () => {
  const r = crm({ producto: REEMPLAZO, ancho: 60, alto: 180, espesor: '6mm', reemplazo_pieza: 'puerta', reemplazo_origen: 'corrediza', piezas: { deslizantes: 1, boton: 1 } });
  assert.deepEqual(r.replacement, { pieza: 'puerta', origen: 'corrediza', piezas: { deslizantes: 1, boton: 1 } });
  assert.equal(r.doors, undefined);
});

test('2 reemplazo: fijo de batiente sin accesorios llega con piezas vacías', () => {
  const r = crm({ producto: REEMPLAZO, ancho: 40, alto: 180, espesor: '8mm', reemplazo_pieza: 'fijo', reemplazo_origen: 'batiente' });
  assert.deepEqual(r.replacement, { pieza: 'fijo', origen: 'batiente', piezas: {} });
});

test('3 reemplazo: el tubo por metro conserva sus decimales', () => {
  const r = crm({ producto: REEMPLAZO, ancho: 60, alto: 180, espesor: '6mm', reemplazo_pieza: 'puerta', reemplazo_origen: 'corrediza', piezas: { tubo: 1.2 } });
  assert.deepEqual(r.replacement.piezas, { tubo: 1.2 });
});

test('4 L premium de 2 puertas: doors = 2; las otras L mandan sus puertas', () => {
  assert.equal(crm({ producto: L_PREMIUM, ancho: 100, ancho2: 80, l_puertas: '2' }).doors, 2);
  assert.equal(crm({ producto: L_PREMIUM, ancho: 100, ancho2: 80, l_puertas: '1' }).doors, 1);
  assert.equal(crm({ producto: L_COR, ancho: 100, ancho2: 80, l_puertas: '2' }).doors, 2);
  assert.equal(crm({ producto: L_BAT, ancho: 90, ancho2: 70, l_puertas: '1' }).doors, 1);
});

test('5 una clásica no manda replacement ni doors; lo demás sigue igual', () => {
  const r = crm({ producto: CLASICA, ancho: 120 });
  assert.equal(r.replacement, undefined);
  assert.equal(r.doors, undefined);
  assert.equal(r.widthCm, 120);
  assert.equal(r.technicalVersion, 'cotizador-v7.41');
});

test('6 valores raros: piezas negativas o claves inválidas no viajan; puertas fuera de 1 o 2 no viajan', () => {
  const h = makeHarness();
  const rawAttributes = conPuente(h);
  const r = JSON.parse(JSON.stringify(rawAttributes({ reemplazo: { pieza: 'otra', origen: 'x', piezas: { boton: -1, 'mal clave': 2, guia: 2 } }, l_puertas: 3 })));
  assert.deepEqual(r.replacement, { pieza: 'puerta', origen: 'corrediza', piezas: { guia: 2 } });
  assert.equal(r.doors, undefined);
});

// ---------- 2. Reglas de precio de B8 (respuestas del 2026-12-16: «1. A, 2. B») ----------
// 1A: la L es grande si cualquiera de sus lados pasa de 150 cm (recargo del kit en las corredizas y
// estructura de $150.000), escriba primero el que escriba. 2B: la promoción con sandblasting sigue igual.
const V739 = '68f96b8';
const viejo = () => makeHarness({ app: readAt(V739, 'app.js'), visual: null });
const precio = (h, caso) => Math.round(cotizar(h, { ...base, ...caso }).precio);
const fmt = (n) => '$' + Math.round(n).toLocaleString('es-CO', { maximumFractionDigits: 0 });

test('7 L con un lado de más de 150 cm: el orden de los lados ya no cambia el precio', () => {
  const h = makeHarness();
  const v = viejo();
  const casos = [
    // [caso con el lado grande segundo, precio v7.39, precio v7.40]
    [{ producto: L_COR, ancho: 100, ancho2: 160, l_puertas: '1' }, 1457950, 1581479],
    [{ producto: L_PREMIUM, ancho: 100, ancho2: 160, l_puertas: '2' }, 1970597, 2032361],
    [{ producto: L_BAT, ancho: 100, ancho2: 160, l_puertas: '1' }, 1630891, 1692656],
  ];
  for (const [caso, antes, despues] of casos) {
    assert.equal(precio(v, caso), antes, `v7.39 ${caso.producto}`);
    assert.equal(precio(h, caso), despues, `v7.40 ${caso.producto}`);
    const alReves = { ...caso, ancho: caso.ancho2, ancho2: caso.ancho };
    assert.equal(precio(h, alReves), despues, `${caso.producto} 160 + 100`);
    assert.equal(precio(v, alReves), despues, `${caso.producto} 160 + 100 ya costaba eso`);
  }
});

test('8 lo demás no cambia: L de lados de hasta 150 cm, L con el primer lado grande y los otros productos', () => {
  const h = makeHarness();
  const v = viejo();
  const productos = h.run('Object.keys(currentConfig.productos)');
  let comparados = 0;
  for (const producto of productos) {
    for (const [ancho, ancho2] of [[100, 80], [160, 100], [150, 150]]) {
      for (const color_acc of ['natural', 'negro', 'dorado']) {
        for (const linea of ['controlada', 'empresa']) {
          const caso = { producto, ancho, ancho2, color_acc, linea, ancho3: 60, l_puertas: '2' };
          let antes; let despues;
          try { antes = precio(v, caso); despues = precio(h, caso); } catch (_) { continue; }
          assert.equal(despues, antes, JSON.stringify(caso));
          comparados += 1;
        }
      }
    }
  }
  assert.ok(comparados > 150, `solo ${comparados} casos`);
});

test('9 promoción de la clásica con sandblasting: sigue la promoción más el sandblasting', () => {
  const h = makeHarness();
  const v = viejo();
  const clasica = { producto: CLASICA, ancho: 120, alto: 190, espesor: '6mm', glass_finish: 'sandblasted' };
  for (const [color_acc, esperado] of [['natural', 720000], ['negro', 760000]]) {
    assert.equal(precio(h, { ...clasica, color_acc }), esperado);
    assert.equal(precio(v, { ...clasica, color_acc }), esperado);
    assert.equal(cotizar(h, { ...base, ...clasica, color_acc }).calc.raw.promo_fija_corrediza_economica, true);
  }
  assert.equal(precio(h, { ...clasica, glass_finish: 'transparent', color_acc: 'natural' }), 650000);
});

// ---------- 3. El cliente no ve costos ----------
const COST_WORDS = /costo|margen|utilidad|ganancia|estructura(?! posterior en aluminio)|insumo|base gravable|a declarar|proveedor|desglose|m[ií]nimo|el cliente no ve|recargo|kit/i;
test('10 las L que cambian: mensaje, presupuesto e imagen con el precio nuevo y sin costos', () => {
  const h = makeHarness();
  const textos = [];
  const costos = [];
  for (const [caso, despues] of [
    [{ producto: L_COR, ancho: 100, ancho2: 160, l_puertas: '1' }, 1581479],
    [{ producto: L_PREMIUM, ancho: 100, ancho2: 160, l_puertas: '2' }, 2032361],
    [{ producto: L_BAT, ancho: 100, ancho2: 160, l_puertas: '1' }, 1692656],
  ]) {
    const r = cotizar(h, { ...base, ...caso });
    costos.push(r.d);
    h.run('compartir()');
    const mensaje = h.opened[h.opened.length - 1];
    assert.ok(mensaje.includes(fmt(despues)), `el mensaje lleva ${fmt(despues)}`);
    textos.push(mensaje);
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
    const sinVisita = texto.replace(/Visita de medidas:\*? \$20\.000/g, '');
    for (const valor of [50000, 150000]) assert.ok(!sinVisita.includes(fmt(valor)), `aparece ${fmt(valor)}`);
    for (const d of costos) {
      for (const clave of ['vidrio', 'accesorios', 'banoDorado', 'instalacion', 'transporte', 'insumos', 'estructura', 'ganancia', 'baseGravable', 'ivaADeclarar']) {
        if (d[clave] > 0) assert.ok(!sinVisita.includes(fmt(d[clave])), `aparece el costo «${clave}» (${fmt(d[clave])})`);
      }
    }
  }
});

// ---------- 4. La L arranca con 2 puertas (2026-12-17) ----------
test('11 la L arranca con 2 puertas y se cambia a 1; «Limpiar formulario» vuelve a 2', () => {
  const html = read('index.html');
  assert.match(html, /<option value="2" selected>2 puertas \(2 fijos y 2 puertas\)<\/option>/);
  assert.doesNotMatch(html, /<option value="1" selected>/);
  const h = makeHarness();
  h.el('l_puertas').value = '1';
  h.run('limpiarTodo()');
  assert.equal(h.el('l_puertas').value, '2');
  // Con el valor por defecto, el kit de 2 puertas (B12) y el lado mayor (1A).
  const l = { producto: L_COR, ancho: 100, ancho2: 80 };
  const dos = cotizar(h, { ...base, ...l, l_puertas: h.el('l_puertas').value });
  assert.equal(dos.d.accesorios, 235000);
  assert.equal(dos.calc.raw.l_puertas, 2);
  const una = cotizar(h, { ...base, ...l, l_puertas: '1' });
  assert.equal(una.d.accesorios, 195000);
  assert.equal(una.calc.raw.l_puertas, 1);
  assert.equal(cotizar(h, { ...base, producto: L_COR, ancho: 100, ancho2: 160, l_puertas: '2' }).d.accesorios, 235000 + 50000);
});

// ---------- 5. Avisos de la L: cada lado es un paño; 6 mm se puede en todas (ficha 03 §0) ----------
function avisos(caso) {
  const h = makeHarness();
  vm.runInContext(read('iq.js'), h.context, { filename: 'iq.js' });
  cotizar(h, { ...base, ...caso });
  h.run('iq_analizarPrincipal()');
  return JSON.parse(JSON.stringify(h.run('iq_ultimaEvaluacion')));
}
test('12 L de 75 × 105 × 190 en 6 mm: sin avisos rojos ni «subir a 8 mm»', () => {
  for (const producto of [L_COR, L_BAT]) {
    const ev = avisos({ producto, ancho: 75, ancho2: 105, alto: 190, espesor: '6mm' });
    assert.deepEqual(ev.warnings.filter((w) => w.nivel === 'error'), [], producto);
    assert.ok(!ev.warnings.some((w) => /180cm|8mm|6mm/.test(w.txt)), JSON.stringify(ev.warnings));
    assert.ok(!ev.recommends.some((r) => /vidrio/.test(r.id)), JSON.stringify(ev.recommends));
  }
});
test('13 cada lado de la L se mide aparte, hasta 160 cm; las otras divisiones siguen con su ancho', () => {
  // Respuesta del 2026-12-17: el aviso empieza pasando 160 cm, medido como una división completa;
  // cada lado de la L son 2 vidrios pequeños (fijo y puerta), no uno grande.
  for (const producto of [L_COR, L_BAT]) {
    const hasta160 = avisos({ producto, ancho: 150, ancho2: 160, alto: 190 });
    assert.deepEqual(hasta160.warnings, [], `${producto} 150 + 160: sin avisos`);
    const rojos = avisos({ producto, ancho: 75, ancho2: 161, alto: 190 }).warnings.filter((w) => w.nivel === 'error').map((w) => w.txt);
    assert.equal(rojos.length, 1, producto);
    assert.match(rojos[0], /^Lado 2 de la L 161cm excede el máximo del sistema \(160cm\)/);
  }
  // 6 mm, «Nunca» (2026-12-17): ninguna medida sugiere subir a 8 mm.
  for (const [ancho, ancho2] of [[75, 105], [160, 160]]) {
    const e = avisos({ producto: L_COR, ancho, ancho2, alto: 190, espesor: '6mm' });
    assert.ok(!e.warnings.some((w) => /mm/.test(w.txt)) && !e.recommends.some((r) => /vidrio/.test(r.id)), `${ancho} + ${ancho2}`);
  }
  assert.equal(avisos({ producto: L_COR, ancho: 40, ancho2: 100, alto: 190 }).warnings.filter((w) => w.nivel === 'error')[0].txt.slice(0, 40), 'Lado 1 de la L 40cm queda por debajo del');
  assert.match(avisos({ producto: CLASICA, ancho: 210, alto: 190 }).warnings[0].txt, /^Ancho 210cm excede el máximo/);
  // 6 mm en la clásica y en la premium: sin aviso de espesor.
  for (const producto of [CLASICA, 'División Corrediza Premium', 'División Batiente (Tradicional)']) {
    const e = avisos({ producto, ancho: 120, alto: 190, espesor: '6mm' });
    assert.ok(!e.warnings.some((w) => /Vidrio 6mm/.test(w.txt)), producto);
    assert.ok(!e.recommends.some((r) => /vidrio/.test(r.id)), producto);
  }
});

// ---------- 6. Mensaje de WhatsApp: más del producto, menos condiciones (2026-12-17) ----------
test('14 un producto: un renglón por dato y las condiciones en tres renglones, sin costos', () => {
  const h = makeHarness();
  const r = cotizar(h, { ...base, producto: L_COR, ancho: 75, ancho2: 105, espesor: '6mm', l_puertas: '2' });
  h.run('compartir()');
  const m = h.opened[h.opened.length - 1];
  assert.ok(m.includes(`*División de baño L - Corrediza*\n📏 L(75 + 105) x 190 cm\n🪟 Vidrio templado incoloro de 6 mm\n🔩 Herrajes en acero inoxidable 304, natural\n🚪 Puertas: 2 (2 fijos y 2 puertas)\n💰 *Precio:* ${fmt(r.precio)}, IVA incluido\n`), m);
  assert.ok(m.includes('\n✅ Instalación y transporte incluidos · ⏱️ *Entrega:* 3 días hábiles después del anticipo\n🛡️ *Garantía:* 12 meses sobre los herrajes (defectos de fábrica) y la instalación\n📐 *Visita de medidas:* $20.000, se descuentan del total si haces el trabajo.'), m);
  assert.doesNotMatch(m, /Incluye:|específicamente para|Sellado con silicona|Asesoría técnica/);
  assert.doesNotMatch(m, COST_WORDS);
  for (const clave of ['vidrio', 'accesorios', 'instalacion', 'transporte', 'insumos', 'estructura', 'ganancia', 'baseGravable', 'ivaADeclarar']) {
    if (r.d[clave] > 0) assert.ok(!m.replace(/\$20\.000/g, '').includes(fmt(r.d[clave])), `aparece el costo «${clave}»`);
  }
});
test('15 dos productos: cada uno con sus datos; lo común una sola vez; más corto que antes', () => {
  const enviar = (h) => {
    cotizar(h, { ...base, producto: L_COR, ancho: 75, ancho2: 105, espesor: '6mm', l_puertas: '2' }); h.run('agregarItem()');
    cotizar(h, { ...base, producto: CLASICA, ancho: 120, color_acc: 'negro', 'check-desmonte': true }); h.run('agregarItem()');
    h.run('compartirCompleto()');
    return h.opened[h.opened.length - 1];
  };
  const m = enviar(makeHarness());
  const antes = enviar(viejo());
  assert.ok(m.includes('*2. División Corrediza Clásica*\n📏 120x190 cm\n🪟 Vidrio templado incoloro de 8 mm\n🔩 Herrajes de alta calidad en acero inoxidable 304, negro\n🧰 Con desmonte de la división existente\n💲 $'), m);
  for (const linea of ['✅ Instalación y transporte incluidos', '🛡️ *Garantía:*', '📐 *Visita de medidas:*']) assert.equal(m.split(linea).length - 1, 1, linea);
  assert.match(m, /⏱️ \*Entrega después del anticipo:\* 3 días hábiles \(producto 1\); 6 a 8 días hábiles \(producto 2\)\n/);
  assert.doesNotMatch(m, COST_WORDS);
  const lineasCondiciones = (t) => t.slice(t.indexOf('IVA incluido')).split('\n').filter((l) => l.trim()).length;
  assert.ok(lineasCondiciones(m) < lineasCondiciones(antes), `${lineasCondiciones(m)} renglones de condiciones (antes ${lineasCondiciones(antes)})`);
});
