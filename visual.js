/* ================================================================
 * COTIZADOR PRO v5.0 - Módulo independiente: GENERADOR VISUAL
 * Crea una tarjeta de cotización profesional (PNG) lista para WhatsApp.
 * Incluye: marca, datos cliente, sketch del producto, precio,
 *          validez y mensajería pre-llenada.
 * Todo prefijado con viz_ / VIZ_ para no colisionar.
 * ================================================================ */
"use strict";

// =================================================================
// CONFIGURACIÓN DE LA TARJETA
// V1 (2026-12-17): la marca WILAN. La paleta aprobada el 2026-12-17,
// la misma del recibo de caja y de la orden: sale del logo (las letras, el
// vidrio y el aluminio). Sin degradados, sin dorado, sin emojis.
// =================================================================
const VIZ_W = 1080;
const VIZ_H = 1350;
const VIZ_PAD = 64;
const VIZ_COLORS = {
    azul: '#2B5A7B',       // marca: la franja y el número
    hondo: '#1F4560',      // títulos
    vidrio: '#86A7B5',     // dibujos y el filo de la franja; nunca letras
    bruma: '#E3ECEF',      // fondos suaves y el vidrio del dibujo
    aluminio: '#C9CED1',   // líneas y el marco del dibujo
    satinado: '#F2F4F4',   // fondo de los detalles
    anodizado: '#263036',  // texto y precio
    suave: '#55626A',      // texto secundario (6,1:1 sobre blanco)
    blanco: '#ffffff'
};
// DM Sans y los precios con WILAN Cifras: los dígitos de DM Sans con ancho fijo
// (marca/OFL-WILAN-Cifras.txt). Si aún no cargan, se dibuja con la del teléfono.
const VIZ_LETRA = '"DM Sans", "Segoe UI", Roboto, sans-serif';
const VIZ_CIFRAS = '"WILAN Cifras", "DM Sans", "Segoe UI", Roboto, sans-serif';
const VIZ_MARCA = {
    logo: 'marca/logo-wilan.png',
    fuentes: [
        ['DM Sans', 'marca/dm-sans-latin.woff2', '100 1000'],
        ['WILAN Cifras', 'marca/wilan-cifras-400.woff2', '400'],
        ['WILAN Cifras', 'marca/wilan-cifras-700.woff2', '700']
    ]
};
const VIZ_EMPRESA = 'Wilan VidrioPlus SAS';
const VIZ_WEB = 'www.wilanaluminios.com';

function _viz_letra(peso, tamano, familia = VIZ_LETRA) {
    return `${peso} ${tamano}px ${familia}`;
}

// El logo y las letras se cargan una vez. Mientras tanto la tarjeta ya se ve;
// al llegar, se vuelve a dibujar igual con la marca completa.
let _viz_marcaPromesa = null;
let _viz_logo = null;
function _viz_cargarMarca() {
    if (_viz_marcaPromesa) return _viz_marcaPromesa;
    const logo = new Promise((resolve) => {
        try {
            const img = new Image();
            img.onload = () => { _viz_logo = img; resolve(); };
            img.onerror = () => resolve();
            img.src = VIZ_MARCA.logo;
        } catch (e) { resolve(); }
    });
    const fuentes = (typeof FontFace === 'function' && typeof document !== 'undefined' && document.fonts)
        ? Promise.all(VIZ_MARCA.fuentes.map(([familia, url, peso]) => new FontFace(familia, `url("${url}") format("woff2")`, { weight: peso })
            .load().then((f) => { document.fonts.add(f); }).catch(() => null)))
        : Promise.resolve();
    _viz_marcaPromesa = Promise.all([logo, fuentes]);
    return _viz_marcaPromesa;
}

function viz_isCurrent(d) {
    if (!d) return false;
    if (d.modo === 'aluminio') {
        return typeof alu_isShareSnapshotCurrent === 'function'
            && typeof aluLastCalc !== 'undefined'
            && alu_isShareSnapshotCurrent(aluLastCalc);
    }
    return typeof main_isShareSnapshotCurrent === 'function'
        && typeof lastCalculation !== 'undefined'
        && main_isShareSnapshotCurrent(lastCalculation);
}

function viz_requireCurrent(d) {
    if (viz_isCurrent(d)) return true;
    if (typeof toast === 'function') {
        toast(typeof STALE_SHARE_MESSAGE !== 'undefined'
            ? STALE_SHARE_MESSAGE
            : 'Los datos cambiaron después del último cálculo. Calcula nuevamente antes de compartir.', 'warn', 5000);
    }
    return false;
}

function viz_factLines(d) {
    const facts = [];
    if (d.familia === 'espejo') {
        facts.push(`LED: ${d.led ? 'incluido' : 'no incluido'}`);
    } else if (d.vidrio) {
        facts.push(`${d.familia === 'division' && !d.vidrioEsDescripcion ? 'Espesor' : 'Vidrio'}: ${d.vidrio}`);
    }
    if (d.color) facts.push(`Acabado: ${d.color}`);
    if (d.extras && d.extras.length) d.extras.forEach(extra => facts.push(extra.replace('✓ ', '')));
    if (d.plazoEntrega) facts.push(`Entrega: ${d.plazoEntrega}`);
    facts.push(`Instalación: ${d.instalacion}`);
    if (d.transporteIncluido) facts.push('Transporte: incluido');
    facts.push(`Garantía: ${d.garantia || '12 meses'}`);
    return facts;
}

// En la esquina de la imagen solo cabe el plazo: «12 meses», «6 meses» o «3 meses».
function viz_garantiaCorta(d) {
    return String(d.garantia || '12 meses').split(' sobre ')[0];
}

function buildVisualCommercialText(d, clienteDetallado) {
    let texto = `*COTIZACIÓN* 📋\n----------------------------\n`;
    if (d.folio) texto += `🔖 N° ${d.folio}\n`;
    if (d.cliente?.nombre) texto += `👤 Cliente: ${d.cliente.nombre}\n`;
    if (clienteDetallado && d.cliente?.obra) texto += `📍 Obra: ${d.cliente.obra}\n`;
    texto += `🪟 Producto: ${d.producto}\n`;
    texto += `📏 Medidas: ${d.medidas}\n`;
    viz_factLines(d).forEach(fact => { texto += `${fact}\n`; });
    if (d.cantidad > 1) {
        texto += `🔢 Cantidad: ${d.cantidad}\n`;
        texto += `💰 Precio unitario: ${_viz_fmtMoney(d.precioUnitario)}\n`;
        texto += `💰 Total: ${_viz_fmtMoney(d.precioFinal)}, IVA incluido\n`;
    } else {
        texto += `💰 Precio: ${_viz_fmtMoney(d.precioFinal)}, IVA incluido\n`;
    }
    texto += `📐 Visita de medidas: $20.000, se descuentan del total si haces el trabajo.\n`;
    // V1: la firma WILAN, siempre igual en todos los mensajes al cliente.
    return `${texto}----------------------------\n\n*WILAN* · www.wilanaluminios.com`;
}

// =================================================================
// API PÚBLICA
// =================================================================
function viz_generarParaPrincipal() {
    if (typeof lastCalculation === 'undefined' || !lastCalculation) {
        if (typeof toast === 'function') toast('Calcula una cotización primero', 'warn');
        return;
    }
    const r = lastCalculation;
    if (!viz_requireCurrent({ modo:'principal' })) return;
    const raw = r.raw;
    const cantidad = r.shareInputSnapshot?.cantidad || 1;
    const esEspejo = r.producto.includes('Espejo');
    const cliente = (typeof clienteActual !== 'undefined') ? clienteActual : { nombre:'', telefono:'', obra:'' };
    // r.precio ya incluye IVA (es el precioFinal del cálculo). NO volver a aplicar IVA.
    const datos = {
        folio: (typeof folioActual === 'function') ? folioActual() : '',
        cliente: cliente,
        producto: esEspejo ? 'Espejo Flotante' : r.producto,
        medidas: r.medidas,
        vidrio: esEspejo ? '' : (r.vidrioDescripcion || r.vidrio),
        vidrioEsDescripcion: !!r.vidrioDescripcion,
        plazoEntrega: r.plazoEntrega || '',
        color: esEspejo ? '' : (typeof etiquetaColorHerraje === 'function' ? etiquetaColorHerraje(raw.color_acc) : raw.color_acc),
        sandblasting: raw.sandblasting,
        led: raw.led,
        precioNeto: r.precio / (1 + ((typeof currentConfig !== 'undefined' ? currentConfig.globales.iva : 0.19) || 0.19)),
        precioUnitario: r.precio,
        precioFinal: r.precio * cantidad,
        cantidad,
        instalacion: 'incluida',
        transporteIncluido: !!r.services?.transportIncluded,
        // AT (2026-11-27): la garantía de la ficha de cada producto, la misma del mensaje.
        garantia: typeof textoGarantia === 'function' ? textoGarantia(r.producto, { led: raw.led }) : '',
        familia: esEspejo ? 'espejo' : 'division',
        observaciones: raw.observaciones || '',
        modo: 'principal'
    };
    _viz_abrirModal(datos);
}

function viz_generarParaAluminio() {
    if (typeof aluLastCalc === 'undefined' || !aluLastCalc) {
        if (typeof toast === 'function') toast('Calcula una cotización primero', 'warn');
        return;
    }
    const r = aluLastCalc;
    if (!viz_requireCurrent({ modo:'aluminio' })) return;
    const sysData = (typeof aluConfig !== 'undefined' && aluConfig.sistemas[r.sys]) ? aluConfig.sistemas[r.sys] : { nombre: r.sys };
    const cfgLbl = (typeof ALU_CONFIG_LABELS !== 'undefined' && ALU_CONFIG_LABELS[r.cfg]) ? ALU_CONFIG_LABELS[r.cfg].label : r.cfg;
    const vidLbl = (typeof aluConfig !== 'undefined' && aluConfig.vidrios[r.vid]) ? aluConfig.vidrios[r.vid].label : r.vid;
    const colLbl = (typeof ALU_COLOR_LABELS !== 'undefined' && ALU_COLOR_LABELS[r.col]) ? ALU_COLOR_LABELS[r.col] : r.col;

    // Tomar el SVG del preview (ya está renderizado por alu_renderPreview)
    let sketchSVG = '';
    const previewBox = document.getElementById('alu-preview-svg');
    if (previewBox && previewBox.querySelector('svg')) {
        sketchSVG = previewBox.innerHTML;
    }

    const cantidad = r.shareInputSnapshot?.cantidad || 1;
    const datos = {
        folio: (typeof folioActual === 'function') ? folioActual() : '',
        cliente: { nombre:'', telefono:'', obra:'' },     // Aluminio no tiene cliente persistente
        producto: `${sysData.nombre} (${cfgLbl})`,
        medidas: `${r.w} × ${r.h} cm`,
        vidrio: vidLbl,
        color: colLbl,
        extras: [
            r.incluirMosq    ? '✓ Mosquitero'      : null,
            r.incluirAlfajia ? '✓ Alfajía/poyo'   : null,
            r.incluirCF      ? '✓ Cuerpo fijo extra' : null
        ].filter(Boolean),
        precioNeto: r.precioVenta,
        precioUnitario: r.precioFinal,
        precioFinal: r.precioFinal * cantidad,
        cantidad,
        instalacion: typeof alu_installationLabel === 'function' ? alu_installationLabel(r.tipoInst) : 'incluida',
        transporteIncluido: r.transporte > 0,
        familia: 'aluminio',
        sketchSVG: sketchSVG,
        modo: 'aluminio'
    };
    _viz_abrirModal(datos);
}

// =================================================================
// MODAL DE PREVIEW
// =================================================================
function _viz_abrirModal(datos) {
    const modal = document.getElementById('viz-modal');
    if (!modal) { console.warn('Modal viz no existe'); return; }
    modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';

    // Generar y pintar. Guardamos la promesa para que descargar/compartir
    // esperen a que el sketch asíncrono esté realmente dibujado en el canvas.
    const canvas = document.getElementById('viz-canvas');
    window.__viz_ready = _viz_dibujarTarjeta(canvas, datos);

    // Guardar datos para botones de compartir/descargar
    window.__viz_datos = datos;
}

function viz_cerrarModal() {
    const modal = document.getElementById('viz-modal');
    if (modal) modal.style.display = 'none';
    document.body.style.overflow = '';
}

// =================================================================
// DIBUJO PRINCIPAL DEL CANVAS
// =================================================================
// Se dibuja al instante con lo que haya y, si el logo o las letras aún no
// estaban, otra vez cuando llegan. La promesa se resuelve con la tarjeta final.
function _viz_dibujarTarjeta(canvas, d) {
    const primera = _viz_pintarTarjeta(canvas, d);
    if (_viz_marcaPromesa && _viz_logo) return primera;
    return Promise.all([primera, _viz_cargarMarca()]).then(() => _viz_pintarTarjeta(canvas, d));
}

// Membrete WILAN: la franja azul con su filo de vidrio, igual en el recibo y en la orden.
function _viz_franja(ctx, y, abajo) {
    ctx.fillStyle = VIZ_COLORS.azul;
    ctx.fillRect(0, abajo ? y + 6 : y, VIZ_W, 20);
    ctx.fillStyle = VIZ_COLORS.vidrio;
    ctx.fillRect(0, abajo ? y : y + 20, VIZ_W, 6);
}

function _viz_pintarTarjeta(canvas, d) {
    canvas.width = VIZ_W;
    canvas.height = VIZ_H;
    const ctx = canvas.getContext('2d');
    const C = VIZ_COLORS;
    const der = VIZ_W - VIZ_PAD;

    // -------- FONDO Y MEMBRETE --------
    ctx.fillStyle = C.blanco;
    ctx.fillRect(0, 0, VIZ_W, VIZ_H);
    _viz_franja(ctx, 0, false);

    // Logo y empresa
    const logoAlto = 150;
    let xEmpresa = VIZ_PAD;
    if (_viz_logo) {
        const logoAncho = Math.round(logoAlto * (_viz_logo.width / _viz_logo.height || 0.925));
        ctx.drawImage(_viz_logo, VIZ_PAD - 8, 62, logoAncho, logoAlto);
        xEmpresa = VIZ_PAD - 8 + logoAncho + 20;
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = C.hondo;
    ctx.font = _viz_letra(700, 32);
    ctx.fillText(VIZ_EMPRESA, xEmpresa, 128);
    ctx.fillStyle = C.suave;
    ctx.font = _viz_letra(400, 22);
    ctx.fillText(VIZ_WEB, xEmpresa, 164);

    // Documento, número y fecha
    ctx.textAlign = 'right';
    ctx.fillStyle = C.hondo;
    ctx.font = _viz_letra(700, 44);
    ctx.fillText('Cotización', der, 118);
    if (d.folio) {
        ctx.fillStyle = C.azul;
        ctx.font = _viz_letra(700, 30, VIZ_CIFRAS);
        ctx.fillText(`N° ${d.folio}`, der, 162);
    }
    ctx.fillStyle = C.suave;
    ctx.font = _viz_letra(400, 22);
    ctx.fillText(_viz_fechaHoy(), der, d.folio ? 198 : 162);
    ctx.textAlign = 'left';

    ctx.fillStyle = C.aluminio;
    ctx.fillRect(VIZ_PAD, 244, VIZ_W - 2 * VIZ_PAD, 2);

    // -------- CLIENTE --------
    if (d.cliente && (d.cliente.nombre || d.cliente.obra)) {
        let yC = 300;
        if (d.cliente.nombre) {
            ctx.fillStyle = C.anodizado;
            ctx.font = _viz_letra(500, 28);
            ctx.fillText(d.cliente.nombre, VIZ_PAD, yC);
            yC += 36;
        }
        if (d.cliente.obra) {
            ctx.fillStyle = C.suave;
            ctx.font = _viz_letra(400, 22);
            ctx.fillText(d.cliente.obra, VIZ_PAD, yC);
        }
    } else {
        ctx.fillStyle = C.suave;
        ctx.font = `italic ${_viz_letra(400, 24)}`;
        ctx.fillText('Cotización personalizada para ti', VIZ_PAD, 300);
    }

    // -------- PRODUCTO --------
    const anchoTexto = 560;
    ctx.fillStyle = C.anodizado;
    ctx.font = _viz_letra(700, 40);
    let yProd = 430;
    _viz_wrapText(ctx, d.producto, anchoTexto).forEach(line => {
        ctx.fillText(line, VIZ_PAD, yProd);
        yProd += 48;
    });

    // Los datos del producto, cada uno con su nombre (antes iban con emojis).
    const filas = [['Medidas', d.medidas]];
    if (d.vidrio) filas.push(['Vidrio', d.vidrio]);
    if (d.color) filas.push(['Acabado', d.color]);
    if (d.modo === 'principal') {
        if (d.sandblasting) filas.push(['', 'Con sandblasting']);
        if (d.familia === 'espejo') filas.push(['LED', d.led ? 'incluido' : 'no incluido']);
    }
    if (d.modo === 'aluminio' && d.extras && d.extras.length) {
        d.extras.forEach(ex => filas.push(['', ex.replace('✓ ', '')]));
    }
    let yMeta = yProd + 14;
    filas.forEach(([nombre, valor]) => {
        if (nombre) {
            ctx.fillStyle = C.suave;
            ctx.font = _viz_letra(400, 22);
            ctx.fillText(nombre, VIZ_PAD, yMeta);
        }
        ctx.fillStyle = C.anodizado;
        ctx.font = _viz_letra(400, 26);
        const lineas = _viz_wrapText(ctx, String(valor || ''), anchoTexto - 140);
        lineas.forEach((l, i) => ctx.fillText(l, VIZ_PAD + 140, yMeta + i * 32));
        yMeta += Math.max(1, lineas.length) * 32 + 12;
    });

    // -------- DIBUJO (a la derecha) --------
    const sketchX = VIZ_W - VIZ_PAD - 340;
    const sketchY = 392;
    const sketchW = 340;
    const sketchH = 300;
    let _sketchPromise = Promise.resolve();
    if (d.modo === 'aluminio' && d.sketchSVG) {
        // Dibujar el SVG del preview (asíncrono: guardamos la promesa para esperarlo)
        _sketchPromise = _viz_dibujarSVGEnCanvas(ctx, d.sketchSVG, sketchX, sketchY, sketchW, sketchH);
    } else {
        // Dibujar un sketch genérico según producto (síncrono)
        _viz_dibujarSketchPrincipal(ctx, d.producto, sketchX, sketchY, sketchW, sketchH);
    }

    // -------- PRECIO: el punto focal --------
    const precioY = 860;
    ctx.fillStyle = C.aluminio;
    ctx.fillRect(VIZ_PAD, precioY - 52, VIZ_W - 2 * VIZ_PAD, 2);

    ctx.fillStyle = C.suave;
    ctx.font = _viz_letra(500, 24);
    ctx.fillText(d.cantidad > 1 ? `Total con IVA · Cantidad ${d.cantidad}` : 'Precio con IVA', VIZ_PAD, precioY);

    // Garantía, en su etiqueta junto al precio.
    const garantia = `Garantía: ${viz_garantiaCorta(d)}`;
    ctx.font = _viz_letra(700, 22);
    const anchoG = ctx.measureText(garantia).width + 36;
    _viz_roundRect(ctx, der - anchoG, precioY - 32, anchoG, 44, 10, C.bruma, null, 0);
    ctx.fillStyle = C.hondo;
    ctx.textAlign = 'right';
    ctx.fillText(garantia, der - 18, precioY - 2);
    ctx.textAlign = 'left';

    ctx.fillStyle = C.anodizado;
    ctx.font = _viz_letra(700, 112, VIZ_CIFRAS);
    ctx.fillText(_viz_fmtMoney(d.precioFinal), VIZ_PAD - 4, precioY + 116);
    if (d.cantidad > 1) {
        ctx.fillStyle = C.suave;
        ctx.font = _viz_letra(400, 24, VIZ_CIFRAS);
        ctx.fillText(`Precio unitario: ${_viz_fmtMoney(d.precioUnitario)}`, VIZ_PAD, precioY + 162);
    }

    // -------- DETALLES --------
    const detY = 1066;
    ctx.fillStyle = C.satinado;
    ctx.fillRect(0, detY, VIZ_W, VIZ_H - detY - 26);
    ctx.fillStyle = C.hondo;
    ctx.font = _viz_letra(700, 26);
    ctx.fillText('Detalles', VIZ_PAD, detY + 56);
    // Cada dato completo: se envuelve en renglones, nunca se corta.
    const columna = (VIZ_W - 2 * VIZ_PAD - 32) / 2;
    const hechos = viz_factLines(d);
    const altoLibre = VIZ_H - 26 - (detY + 100) - 14;
    let talla = 22, bloques = [], corte = 0, renglon = 0;
    for (; talla >= 16; talla -= 2) {
        ctx.font = _viz_letra(400, talla);
        renglon = Math.round(talla * 1.42);
        bloques = hechos.map(h => _viz_wrapText(ctx, h, columna - 22));
        // Reparte los datos en dos columnas con alturas parecidas.
        const total = bloques.reduce((n, b) => n + b.length, 0);
        let acum = 0;
        corte = bloques.length;
        for (let i = 0; i < bloques.length; i++) {
            if (acum + bloques[i].length / 2 >= total / 2) { corte = i; break; }
            acum += bloques[i].length;
        }
        const alto = (lista) => lista.reduce((n, b) => n + b.length, 0) * renglon + Math.max(0, lista.length - 1) * 6;
        if (Math.max(alto(bloques.slice(0, corte)), alto(bloques.slice(corte))) <= altoLibre) break;
    }
    if (talla < 16) talla = 16;
    ctx.font = _viz_letra(400, talla);
    [bloques.slice(0, corte), bloques.slice(corte)].forEach((lista, c) => {
        const x = VIZ_PAD + c * (columna + 32);
        let y = detY + 100;
        lista.forEach(lineas => {
            ctx.fillStyle = C.azul;
            ctx.fillRect(x, y - Math.round(talla * 0.4), 8, 3);
            ctx.fillStyle = C.anodizado;
            lineas.forEach(l => { ctx.fillText(l, x + 20, y); y += renglon; });
            y += 6;
        });
    });

    // Cierre: la misma franja, como el marco de un paño.
    _viz_franja(ctx, VIZ_H - 26, true);

    // Promesa que se resuelve cuando el sketch (posiblemente asíncrono) ya está pintado
    return _sketchPromise;
}

// =================================================================
// HELPERS DE DIBUJO
// =================================================================
function _viz_roundRect(ctx, x, y, w, h, r, fill, stroke, lw) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke && lw > 0) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}

function _viz_wrapText(ctx, text, maxW) {
    const words = (text || '').split(' ');
    const lines = [];
    let line = '';
    words.forEach(w => {
        const test = line ? (line + ' ' + w) : w;
        if (ctx.measureText(test).width > maxW) {
            if (line) lines.push(line);
            line = w;
        } else {
            line = test;
        }
    });
    if (line) lines.push(line);
    return lines;
}

function _viz_fmtMoney(num) {
    return '$' + Math.round(num).toLocaleString('es-CO', { maximumFractionDigits: 0 });
}

function _viz_fechaHoy() {
    const meses = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
    const d = new Date();
    return `${d.getDate()} ${meses[d.getMonth()]} ${d.getFullYear()}`;
}

// =================================================================
// SKETCH GENÉRICO PARA COTIZADOR PRINCIPAL
// V1: el vidrio en bruma con su canto en vidrio, el marco en aluminio y el
// movimiento en azul. El nombre va debajo, sin emojis.
// =================================================================
function _viz_dibujarSketchPrincipal(ctx, producto, x, y, w, h) {
    const C = VIZ_COLORS;
    const cx = x + w/2;
    const pad = 26;
    const ix = x + pad, iy = y + pad;
    const iw = w - 2*pad, ih = h - 2*pad;

    // Fondo del dibujo
    _viz_roundRect(ctx, x, y, w, h, 12, C.satinado, null, 0);

    const pano = (px, py, pw, ph, relleno = C.bruma) => {
        ctx.fillStyle = relleno;
        ctx.fillRect(px, py, pw, ph);
        ctx.strokeStyle = C.vidrio;
        ctx.lineWidth = 3;
        ctx.strokeRect(px, py, pw, ph);
    };
    const flecha = (x1, y1, x2, y2) => {
        ctx.strokeStyle = C.azul;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        const a = Math.atan2(y2 - y1, x2 - x1);
        ctx.moveTo(x2, y2);
        ctx.lineTo(x2 - 12 * Math.cos(a - 0.5), y2 - 12 * Math.sin(a - 0.5));
        ctx.moveTo(x2, y2);
        ctx.lineTo(x2 - 12 * Math.cos(a + 0.5), y2 - 12 * Math.sin(a + 0.5));
        ctx.stroke();
    };
    const perfil = (px, py, pw) => {
        ctx.fillStyle = C.aluminio;
        ctx.fillRect(px, py, pw, 8);
    };
    const nombre = (texto) => {
        ctx.fillStyle = C.suave;
        ctx.font = _viz_letra(500, 20);
        ctx.textAlign = 'center';
        ctx.fillText(texto, cx, y + h + 34);
        ctx.textAlign = 'left';
    };

    if (producto.includes('Espejo')) {
        _viz_roundRect(ctx, ix, iy, iw, ih, 10, C.bruma, C.vidrio, 3);
        // Brillo diagonal
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        ctx.beginPath();
        ctx.moveTo(ix + 24, iy + 14);
        ctx.lineTo(ix + iw/2 - 10, iy + 14);
        ctx.lineTo(ix + 24, iy + ih/2);
        ctx.closePath();
        ctx.fill();
        nombre('Espejo');
    } else if (producto.includes('División de baño L')) {
        // L: dos paños a 90°
        pano(ix, iy + 8, iw * 0.55, ih - 8);
        pano(ix, iy + ih * 0.45, iw, ih * 0.55);
        perfil(ix, iy, iw);
        nombre('División en L');
    } else if (producto.includes('Corrediza')) {
        // Corrediza: 2 paños, flecha en uno
        perfil(ix, iy, iw);
        pano(ix, iy + 12, iw/2 - 3, ih - 12);
        pano(ix + iw/2 + 3, iy + 12, iw/2 - 3, ih - 12, C.blanco);
        const ay = iy + ih/2 + 6;
        flecha(ix + iw/2 + 24, ay, ix + iw - 22, ay);
        nombre('División corrediza');
    } else if (producto.includes('Batiente')) {
        // Batiente: 1 paño con la apertura
        pano(ix, iy, iw, ih);
        ctx.strokeStyle = C.azul;
        ctx.lineWidth = 3;
        ctx.setLineDash && ctx.setLineDash([10, 8]);
        ctx.beginPath();
        ctx.moveTo(ix + 18, iy + 18);
        ctx.lineTo(ix + iw - 18, iy + ih/2);
        ctx.lineTo(ix + 18, iy + ih - 18);
        ctx.stroke();
        ctx.setLineDash && ctx.setLineDash([]);
        nombre('Batiente');
    } else if (producto.includes('Cortaviento') || producto.includes('Oficina')) {
        // Mampara: 3 paños
        const pw = (iw - 8) / 3;
        perfil(ix, iy, iw);
        for (let i = 0; i < 3; i++) pano(ix + i*(pw+4), iy + 12, pw, ih - 12);
        nombre('Cortaviento / Mampara');
    } else {
        // Genérico
        pano(ix, iy, iw, ih);
    }
}

// =================================================================
// DIBUJAR SVG EN CANVAS (para reutilizar el preview de aluminio)
// =================================================================
// Devuelve una Promesa que se resuelve cuando el SVG terminó de pintarse
// en el canvas (o falló). Así quien exporte el PNG puede esperar a que el
// sketch esté realmente dibujado y no obtener un recuadro vacío.
function _viz_dibujarSVGEnCanvas(ctx, svgString, x, y, w, h) {
    // Dibujamos un marco de fondo claro mientras carga
    _viz_roundRect(ctx, x, y, w, h, 12, VIZ_COLORS.satinado, VIZ_COLORS.aluminio, 2);

    return new Promise((resolve) => {
        try {
            const svgBlob = new Blob([svgString], { type:'image/svg+xml;charset=utf-8' });
            const url = URL.createObjectURL(svgBlob);
            const img = new Image();
            img.onload = function() {
                ctx.drawImage(img, x + 10, y + 10, w - 20, h - 20);
                URL.revokeObjectURL(url);
                resolve();
            };
            img.onerror = function() {
                // Fallback: solo texto
                ctx.fillStyle = VIZ_COLORS.suave;
                ctx.font = _viz_letra(700, 18);
                ctx.textAlign = 'center';
                ctx.fillText('Vista previa', x + w/2, y + h/2);
                ctx.textAlign = 'left';
                URL.revokeObjectURL(url);
                resolve();
            };
            img.src = url;
        } catch(e) {
            console.warn('No pude dibujar SVG:', e);
            resolve();
        }
    });
}

// =================================================================
// DESCARGAR / COMPARTIR
// =================================================================
async function viz_descargar() {
    const canvas = document.getElementById('viz-canvas');
    if (!canvas) return;
    const d = window.__viz_datos || {};
    if (!viz_requireCurrent(d)) return;
    try {
        // Esperar a que el sketch asíncrono esté pintado antes de exportar el PNG
        if (window.__viz_ready) await window.__viz_ready;
        const link = document.createElement('a');
        const fecha = new Date().toISOString().slice(0,10);
        link.download = `cotizacion-${fecha}.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
        if (typeof toast === 'function') toast('Imagen descargada', 'success', 2000);
    } catch(e) {
        console.warn('Error descargando:', e);
        if (typeof toast === 'function') toast('No pude descargar la imagen', 'warn');
    }
}

async function viz_compartirWhatsApp() {
    const canvas = document.getElementById('viz-canvas');
    if (!canvas) return;
    const d = window.__viz_datos || {};
    if (!viz_requireCurrent(d)) return;

    // Bandeja del CRM (sólo cotización principal): sin pedir datos ni demorar el envío.
    if (d.modo === 'principal') window.WilanAgenda?.quoteInbox?.record(window.WilanCotizadorAgendaBridge?.getSingleQuoteContext?.(), d.folio);

    // Esperar a que el sketch asíncrono esté pintado antes de exportar el PNG
    if (window.__viz_ready) await window.__viz_ready;

    // El texto y el PNG parten del mismo objeto de hechos comerciales.
    const texto = buildVisualCommercialText(d, false);

    // Si está disponible Web Share API + archivos → compartir directo
    if (navigator.canShare && navigator.share) {
        try {
            const blob = await new Promise(res => canvas.toBlob(res, 'image/png'));
            const file = new File([blob], 'cotizacion.png', { type:'image/png' });
            if (navigator.canShare({ files:[file] })) {
                await navigator.share({
                    files:[file],
                    title: 'Cotización',
                    text: texto
                });
                if (typeof toast === 'function') toast('Compartido', 'success', 2000);
                return;
            }
        } catch(e) {
            console.warn('Share API falló, uso fallback:', e);
        }
    }

    // Fallback: descargar + abrir WhatsApp con el texto (usuario adjunta a mano)
    await viz_descargar();
    if (typeof toast === 'function') toast('Imagen descargada. Adjúntala en WhatsApp 📎', 'info', 4000);
    window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, '_blank');
}

function viz_copiarTextoCotizacion() {
    const d = window.__viz_datos || {};
    if (!viz_requireCurrent(d)) return;
    const texto = buildVisualCommercialText(d, true);

    try {
        navigator.clipboard.writeText(texto);
        if (typeof toast === 'function') toast('Texto copiado', 'success', 2000);
    } catch(e) {
        console.warn('Clipboard falló:', e);
    }
}
