// V1 (2026-12-17): lo que ve el cliente con la marca WILAN. Datos de prueba.
// - La imagen de la cotización usa solo la paleta aprobada, sin degradados, sin
//   dorado, sin azul marino y sin emojis, con el membrete y el logo.
// - Todos los mensajes de WhatsApp al cliente cierran con la misma firma.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const FIRMA = '*WILAN* · www.wilanaluminios.com';
const PALETA = ['#2B5A7B', '#1F4560', '#86A7B5', '#E3ECEF', '#C9CED1', '#F2F4F4', '#263036', '#55626A', '#ffffff', 'rgba(255,255,255,0.7)'];

function extractFunction(source, name) {
  const start = source.indexOf(`function ${name}`);
  assert.notEqual(start, -1, `No se encontró function ${name}`);
  let depth = 0;
  for (let i = source.indexOf('{', start); i < source.length; i += 1) {
    if (source[i] === '{') depth += 1;
    if (source[i] === '}') depth -= 1;
    if (depth === 0) return source.slice(start, i + 1);
  }
  throw new Error(`No se pudo extraer ${name}`);
}

function pintar(datos) {
  const dibujado = [];
  const colores = new Set();
  const llamadas = new Set();
  const ctx = new Proxy({}, {
    get(target, prop) {
      if (prop in target) return target[prop];
      if (prop === 'fillText') return (texto) => { dibujado.push(String(texto)); };
      if (prop === 'measureText') return (texto) => ({ width: String(texto).length * 12 });
      return (...args) => { llamadas.add(prop); return { addColorStop() {} }; };
    },
    set(target, prop, value) {
      if (prop === 'fillStyle' || prop === 'strokeStyle') colores.add(String(value));
      target[prop] = value;
      return true;
    },
  });
  const canvas = { getContext: () => ctx };
  const context = {
    console, Math, JSON, Date, Number, String, Object, Array, Promise, Intl, Map, Set,
    Image: class { set src(_) { if (this.onerror) this.onerror(); } },
    Blob: class {}, URL: { createObjectURL: () => '', revokeObjectURL() {} },
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(read('visual.js'), context, { filename: 'visual.js' });
  context.__datos = datos;
  context.__canvas = canvas;
  vm.runInContext('_viz_pintarTarjeta(__canvas, __datos)', context);
  return { dibujado, colores, llamadas };
}

const division = {
  folio: '0001', cliente: { nombre: 'Cliente de prueba', obra: 'Obra de prueba' },
  producto: 'División de baño Corrediza clásica', medidas: '120 x 190 cm', vidrio: '8 mm',
  color: 'Cromado', sandblasting: true, precioUnitario: 1234567, precioFinal: 1234567, cantidad: 1,
  instalacion: 'incluida', garantia: '12 meses', familia: 'division', modo: 'principal',
};

test('1 la imagen usa solo la paleta WILAN: sin degradados, sin dorado ni azul marino', () => {
  for (const datos of [division, { ...division, producto: 'Espejo Flotante', familia: 'espejo', led: true, vidrio: '' },
    { ...division, producto: 'División de baño L - Corrediza', cantidad: 2, precioFinal: 2469134, cliente: {} }]) {
    const { colores, llamadas } = pintar(datos);
    for (const c of colores) assert.ok(PALETA.includes(c), `color fuera de la paleta: ${c}`);
    assert.ok(!llamadas.has('createLinearGradient') && !llamadas.has('createRadialGradient'), 'no lleva degradados');
  }
  const fuente = read('visual.js');
  assert.doesNotMatch(fuente, /#1e3a8a|#3b82f6|#fbbf24|#fef3c7|#d97706|'COTIZADOR PRO'/i);
});

test('2 la imagen lleva el membrete, el precio y los datos, sin emojis', () => {
  const { dibujado } = pintar(division);
  const texto = dibujado.join('\n');
  for (const parte of ['Wilan VidrioPlus SAS', 'Cotización', 'N° 0001', 'Cliente de prueba', 'Obra de prueba',
    'División de baño Corrediza clásica', '120 x 190 cm', 'Cromado', 'Con sandblasting', 'Precio con IVA',
    '$1.234.567', 'Garantía: 12 meses', 'Detalles', 'División corrediza']) {
    assert.ok(texto.includes(parte), `falta «${parte}»`);
  }
  assert.doesNotMatch(texto, /\p{Extended_Pictographic}/u);
  assert.doesNotMatch(texto, /COTIZACIÓN|DETALLES/);
});

test('3 los cinco mensajes al cliente cierran con la misma firma WILAN', () => {
  const mensajes = [
    ['app.js', 'buildMainCommercialMessage'],
    ['app.js', 'buildCartCommercialMessage'],
    ['aluminio.js', 'buildAluminumCommercialMessage'],
    ['comparador.js', 'buildComparisonCommercialMessage'],
    ['visual.js', 'buildVisualCommercialText'],
  ];
  for (const [archivo, nombre] of mensajes) {
    const fuente = extractFunction(read(archivo), nombre).replace(/\r\n/g, '\n');
    const final = /return `([^`]*)`;\s*\}$/.exec(fuente);
    assert.ok(final, `${nombre} termina en un return de texto`);
    assert.ok(final[1].endsWith(`\\n\\n${FIRMA}`), `${nombre} cierra con la firma`);
    assert.equal(fuente.split(FIRMA).length - 1, 1, `${nombre} lleva la firma una vez`);
  }
});

test('4 el logo y las letras van con la app y sin conexión', () => {
  const sw = read('sw.js');
  for (const archivo of ['marca/logo-wilan.png', 'marca/dm-sans-latin.woff2', 'marca/wilan-cifras-400.woff2', 'marca/wilan-cifras-700.woff2']) {
    assert.ok(fs.existsSync(path.join(root, archivo)), `existe ${archivo}`);
    assert.ok(sw.includes(`'./${archivo}'`), `el service worker guarda ${archivo}`);
  }
  for (const licencia of ['marca/OFL-DM-Sans.txt', 'marca/OFL-WILAN-Cifras.txt']) assert.ok(fs.existsSync(path.join(root, licencia)));
});
