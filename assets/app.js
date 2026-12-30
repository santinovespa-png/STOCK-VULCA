/* ===========================================================
   Stock Vulca — buscador de cubiertas
   Lee data/stock.xlsx (o data/stock.csv) y filtra en vivo.
   =========================================================== */
(function () {
  'use strict';

  // La misma ?v= con la que index.html pide este archivo: se usa en las fotos de
  // diseño para que el navegador no muestre una version vieja (o un "no existe")
  var VERSION = (function () {
    var m = document.currentScript && /\?v=([^&#]+)/.exec(document.currentScript.src);
    return m ? '?v=' + m[1] : '';
  })();

  var CONFIG = {
    xlsx: 'data/stock.xlsx',
    csv: 'data/stock.csv',
    // Un archivo por marca, para poder subir el de una sin tocar las otras.
    // Si existe el de una marca, manda sobre lo que diga el combinado.
    stockPorMarca: {
      'GOODYEAR': 'data/stock_goodyear.xlsx',
      'SPORTRAK': 'data/stock_sportrak.xlsx',
      'ROADKING': 'data/stock_roadking.xlsx',
      'KETER': 'data/stock_keter.xlsx'
    },
    // Marcas que todavia pueden no tener stock: si falta su archivo no sale el cartel amarillo
    stockOpcional: ['KETER'],
    precios: { ruta: 'data/precios_ruta.xlsx', mdp: 'data/precios_mdp.xlsx' },
    // Puente entre el codigo interno del stock y el codigo de proveedor que usa
    // la lista de precios. Sale del reporte que traia las dos columnas.
    codigos: 'data/codigos.csv',
    // Sportrak manda la lista en PDF y sin codigo, asi que se cruza por medida + diseño
    sportrak: 'data/precios_sportrak.csv',
    // Roadking manda un solo precio por medida pero tres segun la condicion de pago
    roadking: 'data/precios_roadking.csv',
    // Keter tambien manda PDF sin codigo: RUTA y MDP por medida + diseño, como Sportrak
    keter: 'data/precios_keter.csv',
    // Precios cargados a mano desde la misma pagina, con el boton de cada ficha.
    // CODIGO,MARCA,MEDIDA,DISENO,CONDICION,PRECIO,FECHA
    manuales: 'data/precios_manuales.csv',
    // Cuantas condiciones de pago se le pueden poner a una medida
    maxCondiciones: 6,
    // Los nombres que propone el boton "+ Agregar condicion de pago", en orden
    condicionesSugeridas: ['CONTADO', '0/30', '0/60', '0/90', '0/120', '30/60/90'],
    // Combinaciones listas, para no escribirlas a mano en cada medida
    plantillasDePrecio: [
      { etiqueta: 'RUTA + MDP', condiciones: ['RUTA', 'MDP'] },
      { etiqueta: 'Contado + 0/60 + 0/90', condiciones: ['CONTADO', '0/60', '0/90'] },
      { etiqueta: 'Un solo precio', condiciones: ['CONTADO'] }
    ],
    // Que precios tiene cada marca. '' es lo que vale para todas las demas.
    tiposDePrecio: {
      '': [{ id: 'ruta', etiqueta: 'RUTA' }, { id: 'mdp', etiqueta: 'MDP' }],
      'ROADKING': [{ id: 'contado', etiqueta: 'CONTADO' },
                   { id: 'd60', etiqueta: '0/60' },
                   { id: 'd90', etiqueta: '0/90' }]
    },
    // Al mandar el precio va tambien la condicion de pago que se toco (CONTADO,
    // 0/60...). Estas dos no se nombran: son listas nuestras, no condiciones de
    // pago, y al cliente no le dicen nada.
    tiposSinNombrar: ['ruta', 'mdp'],
    // Descuentos encadenados: cada uno se aplica sobre lo que quedo del anterior
    descuentos: [
      { id: '',    etiqueta: 'Lista', pasos: [] },
      { id: 'a',   etiqueta: '6+5+5', pasos: [6, 5, 5] },
      { id: 'b',   etiqueta: '6+5',   pasos: [6, 5] }
    ],
    marcasConDescuento: ['SPORTRAK', 'SPORTRACK', 'KETER'],
    // true: tocar el precio abre WhatsApp con el texto listo (y ademas lo copia).
    // false: solo lo copia, como antes.
    whatsapp: true,
    // Fotos recortadas de los posters de Sportrak, una por diseño
    fotos: {
      // Fotos cargadas desde cada ficha con el boton "+ FOTO": una por medida,
      // con el nombre del codigo del stock (93250654.jpg)
      porMedida: 'assets/fotos/',
      ladoMax: 1200,            // se achican a 1200 px de lado para que pesen poco
      carpeta: 'assets/cubiertas/',
      // Sportrak: el archivo se llama como el codigo del diseño (SP716.jpg)
      disenos: ['SP708', 'SP716', 'SP726', 'SP758', 'SP766', 'SP778',
                'SP786', 'SP788', 'SP789', 'SP796', 'SP799'],
      // El resto: el nombre del diseño -> archivo. Se compara palabra por palabra
      // (PERF = PERFORMANCE) y no toma la generacion siguiente: "EFFICIENTGRIP
      // PERFORMANCE" no le pone su foto a "EFFICIENTGRIP PERFORMANCE 2".
      // Si dos entran, gana la mas larga, asi "DURATRAC RT" le gana a "DURATRAC".
      porDiseno: {
        'ASSURANCE MAXLIFE': 'ASSURANCE-MAXLIFE.jpg',
        'EFFICIENTGRIP PERFORMANCE': 'EFFICIENTGRIP-PERFORMANCE.jpg',
        'EFFICIENTGRIP SUV': 'EFFICIENTGRIP-SUV.jpg',
        'KELLY EDGE TOURING 2': 'KELLY-EDGE-TOURING-2.jpg',
        'KELLY EDGE SPORT 2': 'KELLY-EDGE-SPORT-2.jpg',
        'KELLY EDGE SPORT2': 'KELLY-EDGE-SPORT-2.jpg',     // el reporte a veces lo escribe pegado
        'KELLY EDGE SUV 2': 'KELLY-EDGE-SUV-2.jpg',
        'WRANGLER ARMORTRAC': 'WRANGLER-ARMORTRAC.jpg',
        'WRANGLER DURATRAC RT': 'WRANGLER-DURATRAC-RT.jpg',
        'WRANGLER DURTRAC RT': 'WRANGLER-DURATRAC-RT.jpg',  // asi viene escrita una en el reporte
        'WRANGLER FORTITUDE': 'WRANGLER-FORTITUDE.jpg',
        'WRANGLER TERRITORY AT': 'WRANGLER-TERRITORY-AT.jpg',
        'WRANGLER TERRITORY HT': 'WRANGLER-TERRITORY-HT.jpg',
        'WRANGLER TERRITORY RT': 'WRANGLER-TERRITORY-RT.jpg',
        'WRANGLER WORKHORSE AT': 'WRANGLER-WORKHORSE-AT.jpg',
        'EAGLE TOURING': 'EAGLE-TOURING.jpg',
        'EAGLE SPORT 2': 'EAGLE-SPORT-2.jpg',
        'EAGLE F1 ASYMMETRIC 2': 'EAGLE-F1-ASYMMETRIC-2.jpg',
        'EAGLE F1 ASYMMETRIC 5': 'EAGLE-F1-ASYMMETRIC-5.jpg',
        'EAGLE F1 ASYMMETRIC 6': 'EAGLE-F1-ASYMMETRIC-6.jpg',
        'ARGOS AX5': 'ARGOS-AX5.jpg',
        'HYPERTRAX': 'HYPERTRAX.jpg'
      }
    },
    // Candado: sin la contraseña la pagina se ve igual pero sin nada para tocar.
    // No es una caja fuerte (el hash esta a la vista de quien mire el codigo),
    // alcanza para que ningun vendedor cambie un precio por error o de curioso.
    // Para cambiarla: entra en modo admin y toca "Cambiar la contraseña";
    // te da la linea nueva para pegar aca abajo.
    admin: {
      // sha256 de  sal + '|' + contraseña. La contraseña en si no va en ningun
      // archivo del repositorio: este es el unico rastro y no se puede dar vuelta.
      hash: '0c9fba0541f43b9b1a96347e35baa2306471918b6878a31628c2e744dd357a74',
      sal: 'stock-vulca',
      guardado: 'stock-vulca-admin'
    },
    // Donde vive la pagina, para el boton "Subir el stock"
    repo: 'santinovespa-png/STOCK-VULCA',
    rama: 'main',
    // Para subir los precios sin pasar por GitHub a mano. El permiso (token) lo
    // pega el administrador una vez y queda guardado solo en SU equipo: no esta
    // ni puede estar en el repositorio, que lo ve cualquiera.
    github: {
      api: 'https://api.github.com',
      guardado: 'stock-vulca-gh',
      archivo: 'data/precios_manuales.csv',
      nuevoPermiso: 'https://github.com/settings/personal-access-tokens/new'
    },
    // Misma cubierta con codigo distinto en el stock y en la lista de precios.
    // Izquierda: codigo del stock. Derecha: codigo de la lista. Confirmadas una por una.
    equivalencias: {
      '118403': '141066',   // 205/45R17 EAGLE TOURING
      '110842': '108303',   // 215/45R16 EFFICIENTGRIP PERFORMANCE
      '117861': '142517',   // 225/45R17 EAGLE SPORT 2
      // Goodyear renumero estas en la lista de noviembre 2026
      '110325': '110525',   // 185/65R14 ASSURANCE MAXLIFE
      '110371': '110523',   // 175/70R13 ASSURANCE MAXLIFE
      '110374': '110526',   // 185/70R14 ASSURANCE MAXLIFE
      '110375': '110527',   // 165/70R13 ASSURANCE MAXLIFE
      '111182': '142080',   // 195/75R16C CARGO MARATHON 2
      '111690': '142183',   // 255/55R20 WRANGLER TERRITORY HT
      '118140': '142093',   // 205/60R15 EFFICIENTGRIP PERFORMANCE
      '141271': '141373',   // 195/55R16 EAGLE TOURING
      // Confirmada por Santino: el LT275/60R20 DURATRAC RT 123/120 del stock
      // se cobra con el renglon 275/60R20 DURATRAC RT 116Q de la lista
      '118333': '142452'
    },
    // Dos cubiertas distintas que se cobran igual, aunque la lista traiga un solo
    // renglon. Izquierda: la que no esta en la lista. Derecha: el renglon del que toma
    // el precio. Va aparte de equivalencias porque ahi dos cubiertas en el mismo
    // renglon se quedan las dos sin precio. Confirmadas por Santino.
    mismoPrecio: {
      '110740': '117315'    // 215/65R16 WRANGLER FORTITUDE HT: la 102H XL va como la 98H SL
    },
    ordenMarcas: ['GOODYEAR', 'SPORTRAK', 'SPORTRACK', 'ROADKING', 'KETER'],
    // El reporte a veces nombra las hojas abreviadas (GY, SP, RK)
    marcasPorHoja: { 'GY': 'GOODYEAR', 'SP': 'SPORTRAK', 'RK': 'ROADKING', 'KT': 'KETER' },
    topeStock: 20,            // si hay mas de 20 unidades, se muestra 20
    maxRender: 400,
    hojaDemo: '_INSTRUCCIONES'   // mientras exista esta hoja, se avisa que son datos de ejemplo
  };

  /* ---------- helpers de texto ---------- */

  function txt(v) {
    if (v === null || v === undefined) return '';
    return String(v).trim();
  }
  // Mayúsculas sin acentos ni ñ, espacios colapsados
  function norm(v) {
    return txt(v).toUpperCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, ' ');
  }
  // Solo letras y números (para comparar sin importar / - . espacios)
  function key(v) {
    return norm(v).replace(/[^A-Z0-9]/g, '');
  }
  function digitos(v) {
    return txt(v).replace(/\D/g, '');
  }
  function esc(v) {
    return txt(v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------- números y precios ---------- */

  // Acepta 118500 · "118.500" · "$ 118.500,50" · "118,500.50"
  function aNumero(v) {
    if (typeof v === 'number') return isFinite(v) ? v : null;
    var s = txt(v).replace(/[^\d.,-]/g, '');
    if (!s) return null;
    var tienePunto = s.indexOf('.') >= 0, tieneComa = s.indexOf(',') >= 0;
    if (tienePunto && tieneComa) {
      // el último separador que aparece es el decimal
      s = s.lastIndexOf(',') > s.lastIndexOf('.')
        ? s.replace(/\./g, '').replace(',', '.')
        : s.replace(/,/g, '');
    } else if (tieneComa) {
      s = /,\d{3}$/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.');
    } else if (tienePunto) {
      // un ".000" al final es separador de miles, no decimal
      s = /\.\d{3}(?:\.\d{3})*$/.test(s) ? s.replace(/\./g, '') : s;
    }
    var n = parseFloat(s);
    return isFinite(n) ? n : null;
  }

  var fmtPesos = (function () {
    try {
      var f = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 });
      return function (n) { return '$ ' + f.format(Math.round(n)); };
    } catch (e) {
      return function (n) {
        return '$ ' + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
      };
    }
  })();

  /* ---------- reconocimiento de columnas ---------- */

  var ALIAS = {
    marca:  ['MARCA', 'BRAND', 'FABRICANTE'],
    // el codigo de proveedor es el que usa la lista de precios de Goodyear
    codigo: ['CODIGOPROVEE', 'CODPROVEE', 'CODIGOPROVEEDOR', 'CODIGO', 'COD'],
    precio: ['PRECIO', 'PRECIOS', 'IMPORTE', 'VALOR'],
    // columna que trae medida y diseño juntos: "195/55R15 EAGLE SPORT 2 85H SL"
    articulo: ['ARTICULO', 'DENOMINACION', 'DESCRIPCION', 'PRODUCTO', 'DETALLE'],
    diseno: ['DISENO', 'DISENIO', 'MODELO', 'DIBUJO', 'PATRON'],
    medida: ['MEDIDA', 'MEDIDAS', 'RODADO', 'TAMANO', 'SIZE', 'CUBIERTA', 'NEUMATICO'],
    stock:  ['STOCK', 'CANTIDAD', 'CANT', 'UNIDADES', 'DISPONIBLE', 'DISPONIBILIDAD', 'EXISTENCIA',
             'EXISTENCIAS', 'TOTAL', 'CENTRALAUTOVIA', 'CENTRAL', 'AUTOVIA', 'DEPOSITO', 'SUCURSAL'],
    ruta:   ['PRECIORUTA', 'RUTA', 'PRUTA', 'LISTARUTA', 'PVPRUTA', 'PRECIORUTAS'],
    mdp:    ['PRECIOMDP', 'MDP', 'PMDP', 'LISTAMDP', 'PVPMDP', 'PRECIOMARDELPLATA', 'MARDELPLATA'],
    obs:    ['OBSERVACION', 'OBSERVACIONES', 'OBS', 'NOTA', 'NOTAS', 'COMENTARIO', 'COMENTARIOS']
  };
  var CAMPOS = ['marca', 'medida', 'articulo', 'diseno', 'stock', 'ruta', 'mdp', 'obs', 'codigo', 'precio'];

  function campoDe(encabezado) {
    var k = key(encabezado);
    if (!k) return null;
    var c, i, lista, j;
    // 1) coincidencia exacta
    for (i = 0; i < CAMPOS.length; i++) {
      c = CAMPOS[i]; lista = ALIAS[c];
      for (j = 0; j < lista.length; j++) if (k === lista[j]) return c;
    }
    // 2) coincidencia parcial (ej. "PRECIO RUTA C/IVA" -> ruta)
    for (i = 0; i < CAMPOS.length; i++) {
      c = CAMPOS[i]; lista = ALIAS[c];
      for (j = 0; j < lista.length; j++) if (k.indexOf(lista[j]) >= 0) return c;
    }
    return null;
  }

  // Busca la fila de encabezados (tolera títulos arriba de la tabla)
  function buscarEncabezado(filas) {
    var limite = Math.min(filas.length, 15);
    for (var r = 0; r < limite; r++) {
      if (!filas[r]) continue;
      var mapa = {}, encontrados = 0;
      for (var c = 0; c < filas[r].length; c++) {
        var campo = campoDe(filas[r][c]);
        if (campo && !(campo in mapa)) { mapa[campo] = c; encontrados++; }
      }
      // una hoja con columna PRECIO y sin columna de stock es una lista de precios
      if ('precio' in mapa && !('stock' in mapa)) continue;
      if (('medida' in mapa || 'articulo' in mapa) && encontrados >= 2) {
        if (!('stock' in mapa)) columnaStockSuelta(filas, r, mapa);
        return { fila: r, mapa: mapa };
      }
    }
    return null;
  }

  // Si la columna de stock tiene un nombre que no conocemos (ej. el nombre de una sucursal),
  // se toma la ultima columna sin asignar cuyos valores sean numeros.
  function columnaStockSuelta(filas, filaEnc, mapa) {
    var usadas = {}, campo;
    for (campo in mapa) if (mapa.hasOwnProperty(campo)) usadas[mapa[campo]] = true;
    for (var c = filas[filaEnc].length - 1; c >= 0; c--) {
      if (usadas[c] || !txt(filas[filaEnc][c])) continue;
      var num = 0, total = 0;
      for (var r = filaEnc + 1; r < filas.length && total < 10; r++) {
        if (!filas[r] || !txt(filas[r][c])) continue;
        total++;
        if (aNumero(filas[r][c]) !== null) num++;
      }
      if (total >= 3 && num / total >= 0.7) { mapa.stock = c; return; }
    }
  }

  /* ---------- medidas ---------- */

  // 195/55R15 · 205/55ZR16 · 225/75R16C · 205R16C · 295/80R22.5 · 235/75R15LT
  // LT245/70R16 · P225/70R15 · LT7.50R16 · 31X10.50R15LT · 31*10.50R15LT (flotacion)
  var RE_RADIAL = /(?:\b(LT|P|ST)\s*)?(\d{1,3}(?:\.\d{1,2})?)(?:\s*[X*]\s*(\d{1,2}(?:\.\d{1,2})?))?(?:\s*\/\s*(\d{2,3}(?:\.\d{1,2})?))?\s*(Z?R)\s*(\d{2}(?:\.\d{1,2})?)(?:([A-Z]{1,2})(?![A-Z]))?/;
  // 7.50-16 · 10-16.5 · 16.9-24 · 12.5L-15SL · 400/60-15.5  (agro / industrial)
  var RE_DIAGONAL = /(\d{1,3}(?:\.\d{1,2})?)(?:\/(\d{2,3}))?(?:([A-Z]{1,2})(?![A-Z]))?\s*-\s*(\d{1,2}(?:\.\d{1,2})?)(?:([A-Z]{1,2})(?![A-Z]))?/;

  // Separa la medida del resto del texto.
  // "195/55R15 EAGLE SPORT 2 85H SL" -> { medida: "195/55 R15", resto: "EAGLE SPORT 2 85H SL" }
  // orden = [tipo, ancho, perfil, rodado]: 0 radial, 1 flotacion, 2 agro/industrial, 3 sin medida.
  function analizarMedida(valor) {
    var s = norm(valor);
    if (!s) return null;

    var m = RE_RADIAL.exec(s), medida, orden;
    if (m) {
      var pref = m[1] || '', ancho = m[2], flot = m[3], perfil = m[4], rodado = m[5] + m[6] + (m[7] || '');
      // las medidas en pulgadas (7.50 R16, 31X10.50 R15) van despues de las comunes
      var enPulgadas = flot || parseFloat(ancho) < 100 ? 1 : 0;
      if (flot) {                                   // 31X10.50 R15LT
        medida = pref + ancho + 'X' + flot + ' ' + rodado;
        orden = [enPulgadas, parseFloat(flot) || 0, 0, parseFloat(m[6]) || 0];
      } else {
        medida = pref + ancho + (perfil ? '/' + perfil : '') + ' ' + rodado;
        orden = [enPulgadas, parseFloat(ancho) || 0, parseFloat(perfil) || 0, parseFloat(m[6]) || 0];
      }
    } else {
      m = RE_DIAGONAL.exec(s);
      if (!m) return { medida: s, resto: '', orden: [3, 0, 0, 0] };
      medida = m[1] + (m[2] ? '/' + m[2] : '') + (m[3] || '') + '-' + m[4] + (m[5] || '');
      orden = [2, parseFloat(m[1]) || 0, parseFloat(m[2]) || 0, parseFloat(m[4]) || 0];
    }
    var resto = (s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim();
    return { medida: medida, resto: resto, orden: orden };
  }

  // "ARGOS AX5 88H" -> ARGOSAX5, para cruzar con la lista de Roadking
  var RUIDO_MODELO = { 'XL':1, 'SL':1, 'TL':1, 'FP':1, 'BSL':1, 'BLT':1, 'OW':1, 'HP':1, 'UHP':1,
                       'C':1, 'D':1, 'E':1, 'LT':1, 'MT':1, 'AT':1 };
  function nombreModelo(diseno) {
    var ts = norm(diseno).split(/[^A-Z0-9/]+/), out = [];
    for (var i = 0; i < ts.length; i++) {
      var t = ts[i];
      if (!t || RUIDO_MODELO[t]) continue;
      if (/^\d{2,3}[A-Z]{0,2}$/.test(t) || /^\d{2,3}\/\d{2,3}/.test(t)) continue;
      out.push(t);
    }
    return out.join('');
  }

  // "SPORTRAK SP716 HP 79 H" -> SP716. No siempre va primero: "SPORTRAK UHP SP726 93 W".
  function codigoDiseno(diseno) {
    var ts = txt(diseno).split(' ');
    for (var i = 0; i < ts.length; i++) if (/^SP\d+$/.test(ts[i])) return ts[i];
    return '';
  }

  // La lista de precios escribe 245/70R16 donde el stock dice LT245/70R16: es la misma medida.
  function sinPrefijo(medida) {
    return txt(medida).replace(/^(LT|ST|P)(?=\d)/, '');
  }

  // Keter escribe 31*10.50R15LT y LT215/75R15: para cruzar da lo mismo con o sin LT
  function claveMedidaKeter(medida) {
    var an = analizarMedida(medida);
    return an ? sinPrefijo(an.medida).replace(/LT$/, '').replace(/(\.\d)0(?= )/, '$1') : '';
  }

  /* ---------- armado de items ---------- */

  function armarItem(fila, mapa, marcaHoja) {
    function val(campo) { return campo in mapa ? fila[mapa[campo]] : ''; }

    var medidaCol = txt(val('medida'));
    var articulo = txt(val('articulo'));
    var an = analizarMedida(medidaCol || articulo);
    if (!an) return null;

    // La hoja manda cuando se llama como una de las marcas que vendemos
    // (en GOODYEAR la columna Marca dice "GOODYEAR KELLY" en algunas filas).
    var hoja = norm(marcaHoja);
    if (CONFIG.marcasPorHoja[hoja]) hoja = CONFIG.marcasPorHoja[hoja];
    var marca = CONFIG.ordenMarcas.indexOf(hoja) >= 0 ? hoja : (norm(val('marca')) || hoja);

    // El diseño sale del articulo, que lo trae completo. La columna Diseño del reporte
    // es solo la familia ("ASSURANCE" para una ASSURANCE MAXLIFE 86H XL): si mandara ella
    // se perderian el nombre, la foto y los precios que se cruzan por diseño. Se usa
    // unicamente cuando el articulo no trae medida y diseño juntos.
    var art = articulo ? analizarMedida(articulo) : null;
    var artConMedida = !!art && art.orden[0] !== 3;
    var diseno = (artConMedida && art.resto) || norm(val('diseno'));
    if (!diseno) diseno = medidaCol && art && !artConMedida ? norm(articulo) : an.resto;
    // "SPORTRAK SP716 HP 79 H" -> "SP716 HP 79 H" (la marca ya se ve en la ficha)
    if (marca && diseno.indexOf(marca + ' ') === 0) diseno = diseno.slice(marca.length + 1);

    var stockRaw = val('stock');
    var stockNum = aNumero(stockRaw);
    if (stockNum !== null) {
      stockNum = Math.round(stockNum);
      if (CONFIG.topeStock > 0 && stockNum > CONFIG.topeStock) stockNum = CONFIG.topeStock;
    }

    var it = {
      codigo: digitos(val('codigo')),
      marca: marca,
      diseno: diseno,
      medida: an.medida,
      articulo: articulo,     // el texto del reporte tal cual, para recuperar el codigo si falta
      stockNum: stockNum,
      stockTexto: stockNum === null ? norm(stockRaw) : '',
      precio: {},
      obs: norm(val('obs'))
    };
    var pRuta = aNumero(val('ruta')), pMdp = aNumero(val('mdp'));
    if (pRuta !== null) it.precio.ruta = pRuta;
    if (pMdp !== null) it.precio.mdp = pMdp;

    it.ordenMedida = an.orden;
    it.medidaBase = sinPrefijo(an.medida);
    it.modelo = nombreModelo(diseno);
    it.codigoSP = codigoDiseno(diseno);
    it.desc = '';
    it.tipos = null;        // los precios cargados a mano, si esta medida tiene
    it.manual = '';         // '' | 'local' | 'publicado'
    it.manualFecha = '';
    it.txt = key(it.marca + it.diseno + it.medida + it.obs);
    it.dig = digitos(it.medida);
    return it;
  }

  /* ---------- lectura del archivo ---------- */

  function filasDeHoja(wb, nombre) {
    if (!wb.Sheets || !wb.Sheets[nombre]) return [];
    return XLSX.utils.sheet_to_json(wb.Sheets[nombre], {
      header: 1, blankrows: false, defval: '', raw: true
    });
  }

  function itemsDeLibro(wb, marcaForzada) {
    var items = [], demo = false, hojas = wb.SheetNames || [];
    hojas.forEach(function (nombre) {
      if (key(nombre) === key(CONFIG.hojaDemo)) { demo = true; return; }
      if (/^_/.test(txt(nombre))) return;                 // hojas auxiliares
      var filas = filasDeHoja(wb, nombre);
      var enc = buscarEncabezado(filas);
      if (!enc) return;
      for (var r = enc.fila + 1; r < filas.length; r++) {
        if (!filas[r]) continue;
        var it = armarItem(filas[r], enc.mapa, marcaForzada || nombre);
        if (it) items.push(it);
      }
    });
    return { items: items, demo: demo };
  }

  // Parser CSV propio (respaldo si el CDN de SheetJS no carga)
  function parsearCSV(texto) {
    texto = texto.replace(/^﻿/, '');
    var primera = texto.split(/\r?\n/)[0] || '';
    var sep = (primera.split(';').length > primera.split(',').length) ? ';' : ',';
    var filas = [], campo = '', fila = [], enComillas = false;
    for (var i = 0; i < texto.length; i++) {
      var ch = texto[i];
      if (enComillas) {
        if (ch === '"') {
          if (texto[i + 1] === '"') { campo += '"'; i++; } else enComillas = false;
        } else campo += ch;
      } else if (ch === '"') {
        enComillas = true;
      } else if (ch === sep) {
        fila.push(campo); campo = '';
      } else if (ch === '\n') {
        fila.push(campo); filas.push(fila); fila = []; campo = '';
      } else if (ch !== '\r') {
        campo += ch;
      }
    }
    fila.push(campo);
    if (fila.length > 1 || txt(fila[0])) filas.push(fila);
    return filas.filter(function (f) { return f.some(function (c) { return txt(c) !== ''; }); });
  }

  function itemsDeCSV(texto, marcaPorDefecto) {
    var filas = parsearCSV(texto);
    var enc = buscarEncabezado(filas);
    if (!enc) return [];
    var items = [];
    for (var r = enc.fila + 1; r < filas.length; r++) {
      var it = armarItem(filas[r], enc.mapa, marcaPorDefecto || '');
      if (it) items.push(it);
    }
    return items;
  }


  /* ---------- listas de precios ---------- */

  // Lee una lista de Goodyear: CÓDIGO | DESCRIPCIÓN | PRECIO, con renglones de titulo
  // por familia en el medio (ASSURANCE MAXLIFE, EAGLE SPORT...) que se ignoran solos.
  // Las listas abrevian distinto que el reporte de stock ("WRL FORTITUDE HT"
  // contra "WRANGLER FORTITUDE HT"). Esto deja las dos escrituras iguales para
  // poder cruzarlas cuando el codigo no coincide.
  var ABREVIA = {
    WRL: 'WRANGLER', WGLR: 'WRANGLER', WRGL: 'WRANGLER', WRANGL: 'WRANGLER',
    EFFIGRIP: 'EFFICIENTGRIP', EFFGRIP: 'EFFICIENTGRIP',
    PERF: 'PERFORMANCE', PERFORMA: 'PERFORMANCE',
    ASYMM: 'ASYMMETRIC', ASYM: 'ASYMMETRIC', ASYMMET: 'ASYMMETRIC', ASYMMETR: 'ASYMMETRIC',
    EAG: 'EAGLE', ASSUR: 'ASSURANCE'
  };
  // Palabras que no cambian el producto (marca, dibujo del flanco, SL/XL ya van
  // implicitos en el indice de carga).
  var SOBRA = {
    GOODYEAR: 1, KELLY: 1, COOPER: 1, SL: 1, XL: 1, FP: 1, BSL: 1, OWL: 1, BLK: 1,
    TL: 1, REPL: 1, NUEVA: 1, RWL: 1, VSB: 1, LR: 1, X: 1
  };

  function claveDiseno(texto) {
    var partes = norm(texto).replace(/[^A-Z0-9]+/g, ' ').split(' '), out = [], i, w;
    for (i = 0; i < partes.length; i++) {
      w = partes[i];
      if (!w) continue;
      if (/^[A-Z]XL$/.test(w)) w = w.charAt(0);     // "93 VXL" == "93V XL"
      if (ABREVIA[w]) w = ABREVIA[w];
      if (SOBRA[w]) continue;
      out.push(w);
    }
    return out.join('');
  }

  // medida + diseño -> codigo de la lista, solo cuando no hay dos candidatos.
  function indicePorDiseno(lista) {
    var idx = {}, c, p, k;
    for (c in lista) {
      if (!lista.hasOwnProperty(c)) continue;
      p = lista[c];
      if (!p.medida || !p.clave) continue;
      k = p.medida + '|' + p.clave;
      idx[k] = (k in idx) ? null : c;               // repetido = no se usa
    }
    return idx;
  }

  function leerListaPrecios(filas) {
    var enc = null, vigencia = '';
    for (var r = 0; r < Math.min(filas.length, 20) && !enc; r++) {
      if (!filas[r]) continue;
      var mapa = {};
      for (var c = 0; c < filas[r].length; c++) {
        var t = norm(filas[r][c]);
        // la fecha de vigencia viene como "VIGENCIA 13/10/26" o, en las listas
        // nuevas, como la fecha sola arriba del todo
        if (!vigencia && t.indexOf('VIGENCIA') >= 0) vigencia = t;
        if (!vigencia && /^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(t)) vigencia = t;
        var campo = campoDe(filas[r][c]);
        if ((campo === 'codigo' || campo === 'precio' || campo === 'articulo') && !(campo in mapa)) mapa[campo] = c;
      }
      if ('codigo' in mapa && 'precio' in mapa) enc = { fila: r, mapa: mapa };
    }
    if (!enc) return null;

    var lista = {}, n = 0;
    for (var f = enc.fila + 1; f < filas.length; f++) {
      if (!filas[f]) continue;
      var cod = digitos(filas[f][enc.mapa.codigo]);
      var val = aNumero(filas[f][enc.mapa.precio]);
      if (!cod || val === null) continue;             // titulos de familia y renglones vacios
      var desc = 'articulo' in enc.mapa ? txt(filas[f][enc.mapa.articulo]) : '';
      var an = desc ? analizarMedida(desc) : null;
      lista[cod] = { valor: val, medida: an ? sinPrefijo(an.medida) : '',
                     clave: an ? claveDiseno(an.resto) : '' };
      n++;
    }
    return n ? { lista: lista, vigencia: vigencia, cantidad: n } : null;
  }

  // CODIGO,CODIGO PROVEE,ARTICULO
  // mapa:    codigo del stock -> codigo de proveedor (el que usa la lista)
  // nombres: articulo -> codigo del stock, para los reportes que vienen sin codigo.
  // Un renglon puede no tener codigo de proveedor: sirve igual por el nombre.
  function leerPuente(texto) {
    var filas = parsearCSV(texto), mapa = {}, nombres = {}, n = 0;
    for (var i = 0; i < filas.length; i++) {
      var a = digitos(filas[i][0]), b = digitos(filas[i][1]), nom = key(filas[i][2]);
      if (!a) continue;                             // saltea el encabezado
      if (b) mapa[a] = b;
      // el mismo nombre con dos codigos distintos no se usa
      if (nom) nombres[nom] = (nombres.hasOwnProperty(nom) && nombres[nom] !== a) ? '' : a;
      n++;
    }
    return n ? { mapa: mapa, nombres: nombres } : null;
  }

  // El reporte de stock a veces viene sin la columna Código. Del codigo dependen el
  // precio de lista, los cargados a mano y las fotos, asi que se recupera por el
  // nombre del articulo, que tiene que ser identico. Si el renglon trae codigo no se toca.
  function completarCodigos(items, nombres) {
    if (!nombres) return;
    for (var i = 0; i < items.length; i++) {
      var k = items[i].codigo ? '' : key(items[i].articulo);
      if (k && nombres.hasOwnProperty(k)) items[i].codigo = nombres[k];
    }
  }

  // MEDIDA,DISENO,RUTA,MDP,VIGENCIA
  function leerPreciosSportrak(texto) {
    var filas = parsearCSV(texto), mapa = {}, n = 0, vigencia = '';
    for (var i = 0; i < filas.length; i++) {
      var med = norm(filas[i][0]), cod = norm(filas[i][1]);
      var r = aNumero(filas[i][2]), m = aNumero(filas[i][3]);
      if (!med || !cod || (r === null && m === null)) continue;   // saltea el encabezado
      mapa[med + '|' + cod] = { ruta: r, mdp: m };
      if (!vigencia && txt(filas[i][4])) vigencia = txt(filas[i][4]);
      n++;
    }
    return n ? { mapa: mapa, vigencia: vigencia, cantidad: n } : null;
  }

  // MEDIDA,DISENO,CONTADO,D60,D90,VIGENCIA
  function leerPreciosRoadking(texto) {
    var filas = parsearCSV(texto), mapa = {}, n = 0, vigencia = '';
    for (var i = 0; i < filas.length; i++) {
      var med = norm(filas[i][0]), mod = nombreModelo(filas[i][1]);
      var c = aNumero(filas[i][2]), d60 = aNumero(filas[i][3]), d90 = aNumero(filas[i][4]);
      if (!med || !mod || c === null) continue;              // saltea el encabezado
      mapa[med + '|' + mod] = { contado: c, d60: d60, d90: d90 };
      if (!vigencia && txt(filas[i][5])) vigencia = txt(filas[i][5]);
      n++;
    }
    return n ? { mapa: mapa, vigencia: vigencia, cantidad: n } : null;
  }

  // MEDIDA,DISENO,RUTA,MDP,VIGENCIA
  function leerPreciosKeter(texto) {
    var filas = parsearCSV(texto), mapa = {}, n = 0, vigencia = '';
    for (var i = 0; i < filas.length; i++) {
      var r = aNumero(filas[i][2]), m = aNumero(filas[i][3]);
      if (r === null && m === null) continue;                // saltea el encabezado
      var med = claveMedidaKeter(filas[i][0]), mod = nombreModelo(filas[i][1]);
      if (!med || !mod) continue;
      (mapa[med] = mapa[med] || []).push({ modelo: mod, ruta: r, mdp: m });
      if (!vigencia && txt(filas[i][4])) vigencia = txt(filas[i][4]);
      n++;
    }
    return n ? { mapa: mapa, vigencia: vigencia, cantidad: n } : null;
  }

  /* ---------- modo administrador ---------- */

  // SHA-256 propio, para no depender de que el navegador tenga crypto.subtle
  // (que solo anda en https) ni de ninguna libreria de afuera.
  var SHA_K = [
    0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
    0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
    0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
    0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
    0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
    0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
    0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
    0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];

  function sha256(texto) {
    function rotr(n, x) { return (x >>> n) | (x << (32 - n)); }
    var H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
             0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    var esc = encodeURIComponent(txt(texto)), msg = [], i, j;
    for (i = 0; i < esc.length; i++) {
      if (esc.charAt(i) === '%') { msg.push(parseInt(esc.substr(i + 1, 2), 16)); i += 2; }
      else msg.push(esc.charCodeAt(i) & 0xff);
    }
    var bits = msg.length * 8;
    msg.push(0x80);
    while (msg.length % 64 !== 56) msg.push(0);
    msg.push(0, 0, 0, 0, (bits >>> 24) & 255, (bits >>> 16) & 255, (bits >>> 8) & 255, bits & 255);
    var w = new Array(64), a, b, c, d, e, f, g, h, t1, t2, s0, s1;
    for (i = 0; i < msg.length; i += 64) {
      for (j = 0; j < 16; j++)
        w[j] = (msg[i + j * 4] << 24) | (msg[i + j * 4 + 1] << 16) |
               (msg[i + j * 4 + 2] << 8) | msg[i + j * 4 + 3];
      for (j = 16; j < 64; j++) {
        s0 = rotr(7, w[j - 15]) ^ rotr(18, w[j - 15]) ^ (w[j - 15] >>> 3);
        s1 = rotr(17, w[j - 2]) ^ rotr(19, w[j - 2]) ^ (w[j - 2] >>> 10);
        w[j] = (w[j - 16] + s0 + w[j - 7] + s1) | 0;
      }
      a = H[0]; b = H[1]; c = H[2]; d = H[3]; e = H[4]; f = H[5]; g = H[6]; h = H[7];
      for (j = 0; j < 64; j++) {
        t1 = (h + (rotr(6, e) ^ rotr(11, e) ^ rotr(25, e)) + ((e & f) ^ (~e & g)) + SHA_K[j] + w[j]) | 0;
        t2 = ((rotr(2, a) ^ rotr(13, a) ^ rotr(22, a)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
      H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
    }
    var hex = '';
    for (i = 0; i < 8; i++) hex += ('0000000' + (H[i] >>> 0).toString(16)).slice(-8);
    return hex;
  }

  function hashDeClave(clave) { return sha256(CONFIG.admin.sal + '|' + txt(clave)); }

  var ADMIN = false;

  // Queda abierto en este equipo hasta que se toque "Salir". Si se cambia la
  // contraseña, lo guardado deja de coincidir y el equipo pide la nueva.
  function leerAdminGuardado() {
    try { return localStorage.getItem(CONFIG.admin.guardado) === CONFIG.admin.hash; }
    catch (e) { return false; }
  }
  function anotarAdmin(si) {
    try {
      if (si) localStorage.setItem(CONFIG.admin.guardado, CONFIG.admin.hash);
      else localStorage.removeItem(CONFIG.admin.guardado);
    } catch (e) { /* sin permiso: vale hasta cerrar la pagina */ }
  }

  /* ---------- precios cargados a mano desde la pagina ---------- */

  // Cada ficha puede tener sus propios precios, cargados con el boton de abajo de
  // la ficha. Sirven para las medidas que no estan en ninguna lista (camion,
  // agricolas) y para corregir una de la lista. Quedan guardados en este equipo
  // (localStorage) y, cuando se publican, viajan en data/precios_manuales.csv
  // para que los vea el resto de los vendedores.
  // Un registro es { filas: [{etiqueta, valor}], fecha, ref: {marca, medida, diseno} }.
  // Un registro con filas vacias es "sacale el precio cargado a mano a esta medida".

  var GUARDADO_PRECIOS = 'stock-vulca-precios';
  var PRECIOS_LOCALES = {};      // cargados en este equipo, todavia sin publicar
  var PRECIOS_PUBLICADOS = {};   // los que ya estan en data/precios_manuales.csv

  // Clave de la ficha: el codigo del stock y, si no trae, marca + medida + diseño
  function claveItem(it) {
    return it.codigo || key(it.marca + ' ' + it.medida + ' ' + it.diseno);
  }

  function refDe(it) {
    return { marca: it.marca || '', medida: it.medida || '', diseno: it.diseno || '' };
  }

  // Deja solo las filas con nombre y numero, sin pasarse del tope de condiciones
  function filasLimpias(filas) {
    var out = [], i, et, val;
    if (!filas || !filas.length) return out;
    for (i = 0; i < filas.length && out.length < CONFIG.maxCondiciones; i++) {
      et = txt(filas[i] && filas[i].etiqueta);
      val = aNumero(filas[i] && filas[i].valor);
      if (!et || val === null || val < 0) continue;
      out.push({ etiqueta: et, valor: val });
    }
    return out;
  }

  function mismasFilas(a, b) {
    if (!a || !b || a.length !== b.length) return false;
    for (var i = 0; i < a.length; i++)
      if (norm(a[i].etiqueta) !== norm(b[i].etiqueta) ||
          Math.round(a[i].valor) !== Math.round(b[i].valor)) return false;
    return true;
  }

  // Etiquetas que ya tienen su color y su orden en la pagina
  var IDS_FIJOS = { 'RUTA': 'ruta', 'MDP': 'mdp', 'CONTADO': 'contado', '0/60': 'd60', '0/90': 'd90' };

  function idDeEtiqueta(etiqueta, i, usados) {
    var k = norm(etiqueta).replace(/\s+/g, '');
    var id = IDS_FIJOS[k] || ('m' + i);
    while (usados[id]) id += 'x';
    usados[id] = 1;
    return id;
  }

  // Las dos formas de encontrar una ficha: por el codigo del stock y por el texto.
  // La segunda salva el precio si algun dia cambia el codigo de esa cubierta.
  function clavesDe(it) {
    var k = claveItem(it), alt = key(it.marca + ' ' + it.medida + ' ' + it.diseno);
    return (alt && alt !== k) ? [k, alt] : [k];
  }

  // Hay codigos internos repetidos entre marcas (93248800 es una Goodyear 255/55R20 y
  // tambien una Sportrak 215/55ZR17): el precio de una no se le puede pegar a la otra.
  function esDeOtraCubierta(reg, it) {
    var r = reg.ref || {};
    return !!(r.marca && r.medida && r.marca !== it.marca && key(r.medida) !== key(it.medida));
  }

  // El cargado en este equipo manda sobre el publicado
  function buscarPrecio(it) {
    var cs = clavesDe(it), i;
    for (i = 0; i < cs.length; i++) {
      if (PRECIOS_LOCALES.hasOwnProperty(cs[i]) && !esDeOtraCubierta(PRECIOS_LOCALES[cs[i]], it))
        return { reg: PRECIOS_LOCALES[cs[i]], local: true };
      if (PRECIOS_PUBLICADOS[cs[i]] && !esDeOtraCubierta(PRECIOS_PUBLICADOS[cs[i]], it))
        return { reg: PRECIOS_PUBLICADOS[cs[i]], local: false };
    }
    return null;
  }

  // Pega los precios cargados a mano encima de los que salieron de las listas.
  // Se guarda una copia de los de lista para poder volver atras sin recargar.
  function aplicarManuales(items) {
    var i, j, it, reg, filas, usados, id, hallado;
    for (i = 0; i < items.length; i++) {
      it = items[i];
      if (!it.precioBase) it.precioBase = it.precio || {};
      hallado = buscarPrecio(it);
      reg = hallado ? hallado.reg : null;
      filas = reg ? filasLimpias(reg.filas) : [];
      if (!filas.length) {
        it.precio = it.precioBase;
        it.tipos = null;
        it.manual = '';
        it.manualFecha = '';
        continue;
      }
      usados = {};
      it.precio = {};
      it.tipos = [];
      for (j = 0; j < filas.length; j++) {
        id = idDeEtiqueta(filas[j].etiqueta, j, usados);
        it.tipos.push({ id: id, etiqueta: filas[j].etiqueta });
        it.precio[id] = filas[j].valor;
      }
      it.manual = hallado.local ? 'local' : 'publicado';
      it.manualFecha = reg.fecha || '';
    }
  }

  function cargarPreciosLocales() {
    var crudo = null, datos = null, k, reg;
    try { crudo = localStorage.getItem(GUARDADO_PRECIOS); } catch (e) { return; }
    if (!crudo) return;
    try { datos = JSON.parse(crudo); } catch (e) { return; }
    if (!datos || typeof datos !== 'object') return;
    for (k in datos) {
      if (!datos.hasOwnProperty(k) || !datos[k]) continue;
      reg = datos[k];
      PRECIOS_LOCALES[k] = { filas: filasLimpias(reg.filas), fecha: txt(reg.fecha),
                             ref: reg.ref || {} };
    }
  }

  function guardarPreciosLocales() {
    try {
      if (!Object.keys(PRECIOS_LOCALES).length) localStorage.removeItem(GUARDADO_PRECIOS);
      else localStorage.setItem(GUARDADO_PRECIOS, JSON.stringify(PRECIOS_LOCALES));
      return true;
    } catch (e) { return false; }     // navegador sin permiso: valen hasta cerrar la pagina
  }

  // Lo que se publico y quedo igual que lo cargado aca ya no esta "sin publicar"
  function limpiarYaPublicados() {
    var cambio = false, k, pub, loc;
    for (k in PRECIOS_LOCALES) {
      if (!PRECIOS_LOCALES.hasOwnProperty(k)) continue;
      pub = PRECIOS_PUBLICADOS[k]; loc = PRECIOS_LOCALES[k];
      if (pub && mismasFilas(pub.filas, loc.filas)) { delete PRECIOS_LOCALES[k]; cambio = true; }
      else if (!pub && !loc.filas.length) { delete PRECIOS_LOCALES[k]; cambio = true; }
    }
    if (cambio) guardarPreciosLocales();
  }

  // CODIGO,MARCA,MEDIDA,DISENO,CONDICION,PRECIO,FECHA
  function leerPreciosManuales(texto) {
    var filas = parsearCSV(texto), mapa = {}, n = 0, i, f, cond, val, clave, reg;
    for (i = 0; i < filas.length; i++) {
      f = filas[i];
      cond = txt(f[4]); val = aNumero(f[5]);
      if (!cond || val === null) continue;        // encabezado y renglones vacios
      clave = digitos(f[0]) || key(txt(f[1]) + ' ' + txt(f[2]) + ' ' + txt(f[3]));
      if (!clave) continue;
      reg = mapa[clave];
      if (!reg) reg = mapa[clave] = { filas: [], fecha: '', clave: clave,
        ref: { marca: norm(f[1]), medida: norm(f[2]), diseno: norm(f[3]) } };
      if (reg.filas.length >= CONFIG.maxCondiciones) continue;
      reg.filas.push({ etiqueta: cond, valor: val });
      if (!reg.fecha) reg.fecha = txt(f[6]);
      n++;
    }
    // Cada medida queda tambien anotada por marca + medida + diseño, para que el
    // precio no se pierda si el reporte le cambia el codigo a esa cubierta.
    var alias = [], c;
    for (c in mapa) {
      if (!mapa.hasOwnProperty(c)) continue;
      var r2 = mapa[c].ref || {};
      var a = key(txt(r2.marca) + ' ' + txt(r2.medida) + ' ' + txt(r2.diseno));
      if (a && a !== c && !mapa[a]) alias.push([a, mapa[c]]);
    }
    alias.forEach(function (par) { if (!mapa[par[0]]) mapa[par[0]] = par[1]; });
    return n ? { mapa: mapa, cantidad: n } : null;
  }

  function campoCSV(v) {
    var s = txt(v);
    return /[",;\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function hoyTexto() {
    var d = new Date(), dos = function (n) { return (n < 10 ? '0' : '') + n; };
    return dos(d.getDate()) + '/' + dos(d.getMonth() + 1) + '/' + d.getFullYear();
  }

  // Todo junto para armar el archivo: lo publicado mas lo de este equipo, que manda
  function preciosParaPublicar() {
    var todo = {}, k, reg;
    for (k in PRECIOS_PUBLICADOS) {
      if (!PRECIOS_PUBLICADOS.hasOwnProperty(k)) continue;
      reg = PRECIOS_PUBLICADOS[k];
      // las medidas quedan anotadas dos veces (por codigo y por marca + medida +
      // diseño); al archivo va una sola, la del codigo, o el renglon se repetiria
      if (reg.clave && reg.clave !== k) continue;
      if (reg.filas.length) todo[k] = reg;
    }
    for (k in PRECIOS_LOCALES) {
      if (!PRECIOS_LOCALES.hasOwnProperty(k)) continue;
      if (PRECIOS_LOCALES[k].filas.length) todo[k] = PRECIOS_LOCALES[k];
      else delete todo[k];                        // se saco el precio de esa medida
    }
    return todo;
  }

  function csvDePrecios() {
    var todo = preciosParaPublicar(), claves = Object.keys(todo).sort();
    var lineas = ['CODIGO,MARCA,MEDIDA,DISENO,CONDICION,PRECIO,FECHA'];
    claves.forEach(function (k) {
      var reg = todo[k], ref = reg.ref || {};
      var codigo = /^\d+$/.test(k) ? k : '';     // sin codigo se cruza por marca + medida + diseño
      reg.filas.forEach(function (fila) {
        lineas.push([codigo, ref.marca || '', ref.medida || '', ref.diseno || '',
                     fila.etiqueta, Math.round(fila.valor), reg.fecha || hoyTexto()]
                    .map(campoCSV).join(','));
      });
    });
    return lineas.join('\n') + '\n';
  }

  function bajarArchivoTexto(nombre, texto) {
    var blob = new Blob([texto], { type: 'text/csv;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = nombre;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  // Igual que publicar una foto: se baja el archivo con el nombre justo y se abre
  // GitHub en la carpeta data para arrastrarlo.
  function publicarPrecios() {
    if (!Object.keys(PRECIOS_LOCALES).length && !Object.keys(PRECIOS_PUBLICADOS).length) return false;
    bajarArchivoTexto('precios_manuales.csv', csvDePrecios());
    window.open('https://github.com/' + CONFIG.repo + '/upload/' + CONFIG.rama + '/data',
                '_blank', 'noopener');
    return true;
  }

  /* ---------- subir el archivo solo, con un permiso de GitHub ---------- */

  var TOKEN_GH = '';

  function leerTokenGH() {
    try { return txt(localStorage.getItem(CONFIG.github.guardado)); } catch (e) { return ''; }
  }
  function guardarTokenGH(t) {
    TOKEN_GH = txt(t);
    try {
      if (TOKEN_GH) localStorage.setItem(CONFIG.github.guardado, TOKEN_GH);
      else localStorage.removeItem(CONFIG.github.guardado);
      return true;
    } catch (e) { return false; }
  }

  // base64 de texto con acentos y ñ, que es como lo pide la API de GitHub
  function base64Utf8(texto) {
    var esc = encodeURIComponent(txt(texto)), bin = '', i;
    for (i = 0; i < esc.length; i++) {
      if (esc.charAt(i) === '%') { bin += String.fromCharCode(parseInt(esc.substr(i + 1, 2), 16)); i += 2; }
      else bin += esc.charAt(i);
    }
    return btoa(bin);
  }

  function pedidoGH(metodo, url, cuerpo) {
    var opciones = {
      method: metodo,
      // Solo estas dos cabeceras: son las que GitHub acepta desde una pagina
      // web (Authorization y Content-Type). Accept viaja igual porque el
      // navegador la deja pasar siempre; una cabecera inventada, como la de
      // version de la API, haria que el navegador corte el pedido.
      headers: {
        'Authorization': 'Bearer ' + TOKEN_GH,
        'Accept': 'application/vnd.github+json'
      },
      cache: 'no-store'
    };
    if (cuerpo) {
      opciones.body = JSON.stringify(cuerpo);
      opciones.headers['Content-Type'] = 'application/json';
    }
    return fetch(url, opciones).then(function (r) {
      return r.text().then(function (t) {
        var d = null;
        try { d = JSON.parse(t); } catch (e) { /* no era JSON */ }
        return { ok: r.ok, estado: r.status, datos: d };
      });
    }, function () {
      throw new Error('No se pudo hablar con GitHub. Fijate si tenés internet.');
    });
  }

  // Un mensaje que se entienda, en vez del numero pelado
  function errorGH(r) {
    var detalle = r.datos && r.datos.message ? ' (' + r.datos.message + ')' : '';
    if (r.estado === 401)
      return new Error('El permiso de GitHub no sirve o lo borraste. Conectalo de nuevo.');
    if (r.estado === 403)
      return new Error('GitHub no deja escribir con ese permiso. Fijate que tenga ' +
                       'Contents: Read and write sobre STOCK-VULCA' + detalle + '.');
    if (r.estado === 404)
      return new Error('GitHub no encuentra el repositorio con ese permiso. Fijate que el ' +
                       'permiso incluya STOCK-VULCA.');
    return new Error('GitHub contestó ' + r.estado + detalle + '.');
  }

  function urlArchivoGH() {
    return CONFIG.github.api + '/repos/' + CONFIG.repo + '/contents/' + CONFIG.github.archivo;
  }

  // Deja el archivo nuevo en el repositorio. Primero pide el sha del que esta
  // (GitHub lo exige para reemplazarlo) y despues lo escribe.
  function subirPreciosGH() {
    var csv = csvDePrecios();
    function escribir(sha, reintento) {
      var cuerpo = {
        message: 'Precios cargados a mano desde la pagina',
        content: base64Utf8(csv),
        branch: CONFIG.rama
      };
      if (sha) cuerpo.sha = sha;
      return pedidoGH('PUT', urlArchivoGH(), cuerpo).then(function (r) {
        if (r.ok) return csv;
        // alguien lo cambio en el medio: se pide el sha de nuevo y se reintenta una vez
        if ((r.estado === 409 || r.estado === 422) && !reintento) return traerSha().then(function (s2) {
          return escribir(s2, true);
        });
        throw errorGH(r);
      });
    }
    function traerSha() {
      return pedidoGH('GET', urlArchivoGH() + '?ref=' + encodeURIComponent(CONFIG.rama))
        .then(function (r) {
          if (r.ok) return r.datos && r.datos.sha;
          if (r.estado === 404) return null;            // todavia no existe: se crea
          throw errorGH(r);
        });
    }
    return traerSha().then(function (sha) { return escribir(sha, false); });
  }

  // Probar el permiso sin escribir nada
  function probarTokenGH() {
    return pedidoGH('GET', CONFIG.github.api + '/repos/' + CONFIG.repo).then(function (r) {
      if (!r.ok) throw errorGH(r);
      if (r.datos && r.datos.permissions && r.datos.permissions.push === false)
        throw new Error('Ese permiso solo deja leer. Creá uno con Contents: Read and write.');
      return true;
    });
  }

  // Lo que se acaba de subir pasa a ser lo publicado, asi el cartel
  // "SIN PUBLICAR" se va al toque y no hay que recargar.
  function tomarComoPublicado(csv) {
    var leido = leerPreciosManuales(csv);
    PRECIOS_PUBLICADOS = (leido && leido.mapa) || {};
    limpiarYaPublicados();
    aplicarManuales(DATOS);
    pintarPendientes();
    render();
  }

  // A que renglon de la lista de precios corresponde una ficha.
  // Prueba el codigo del stock, su equivalente de proveedor y las equivalencias
  // cargadas a mano, y solo acepta uno si la medida es la misma.
  function codigoDePrecio(it, listas) {
    var lista = listas.ruta || listas.mdp;
    if (!lista) return null;
    var cands = it.codigo ? [it.codigo] : [], i, eq;
    if (listas.puente && listas.puente[it.codigo]) cands.push(listas.puente[it.codigo]);
    for (i = cands.length - 1; i >= 0; i--) {
      eq = CONFIG.equivalencias[cands[i]];
      if (eq) cands.push(eq);
    }
    for (i = 0; i < cands.length; i++) {
      var p = lista[cands[i]];
      if (p && (!p.medida || p.medida === it.medidaBase)) return cands[i];
    }
    // Sin codigo, o no esta en la lista (producto renumerado o sin puente): se cruza
    // por medida + diseño, y solo si en esa medida hay un unico diseño igual.
    if (listas.idx) {
      var porDis = listas.idx[it.medidaBase + '|' + claveDiseno(it.diseno)];
      if (porDis) return porDis;
    }
    return null;
  }

  // Pega los precios al stock. Si dos cubiertas distintas terminan apuntando al
  // mismo renglon de la lista, lo lleva solo la que se llama igual que en la lista
  // (el reporte a veces repite el codigo de proveedor en otra cubierta). Si ninguna
  // coincide, ninguna lleva precio: es preferible que falte antes que uno equivocado.
  function aplicarPrecios(items, listas) {
    var i, g, uso = {}, puestos = 0, chocados = 0;
    listas.idx = indicePorDiseno(listas.ruta || listas.mdp || {});
    for (i = 0; i < items.length; i++) {
      var cod = codigoDePrecio(items[i], listas);
      if (!cod) continue;
      (uso[cod] = uso[cod] || []).push(items[i]);
    }
    for (var c in uso) {
      if (!uso.hasOwnProperty(c)) continue;
      var grupo = uso[c], vistos = {}, distintos = 0;
      for (g = 0; g < grupo.length; g++) {
        var k = grupo[g].medida + '|' + grupo[g].diseno;
        if (!vistos[k]) { vistos[k] = 1; distintos++; }
      }
      if (distintos > 1) {
        var renglon = (listas.ruta && listas.ruta[c]) || (listas.mdp && listas.mdp[c]);
        var iguales = grupo.filter(function (it) {
          return renglon.clave && renglon.medida === it.medidaBase && renglon.clave === claveDiseno(it.diseno);
        });
        chocados += grupo.length - iguales.length;
        grupo = iguales;
      }
      for (g = 0; g < grupo.length; g++) {
        var it = grupo[g];
        if (it.precio.ruta == null && listas.ruta && listas.ruta[c]) { it.precio.ruta = listas.ruta[c].valor; puestos++; }
        if (it.precio.mdp == null && listas.mdp && listas.mdp[c]) it.precio.mdp = listas.mdp[c].valor;
      }
    }
    // Las confirmadas como "mismo precio que esta otra", si no tienen renglon propio
    for (i = 0; i < items.length; i++) {
      var mp = items[i];
      var otro = CONFIG.mismoPrecio[mp.codigo] ||
                 CONFIG.mismoPrecio[(listas.puente && listas.puente[mp.codigo]) || ''];
      if (!otro) continue;
      var lr = listas.ruta && listas.ruta[otro], lm = listas.mdp && listas.mdp[otro];
      if (mp.precio.ruta == null && lr && lr.medida === mp.medidaBase) { mp.precio.ruta = lr.valor; puestos++; }
      if (mp.precio.mdp == null && lm && lm.medida === mp.medidaBase) mp.precio.mdp = lm.valor;
    }
    // Sportrak: por medida + diseño, que es lo unico que trae su lista
    if (listas.sportrak) {
      for (i = 0; i < items.length; i++) {
        var sp = items[i];
        if (!sp.codigoSP) continue;
        var pr2 = listas.sportrak[sp.medidaBase + '|' + sp.codigoSP];
        if (!pr2) continue;
        if (sp.precio.ruta == null && pr2.ruta !== null) { sp.precio.ruta = pr2.ruta; puestos++; }
        if (sp.precio.mdp == null && pr2.mdp !== null) sp.precio.mdp = pr2.mdp;
      }
    }

    // Roadking: por medida + modelo, con sus tres condiciones de pago
    if (listas.roadking) {
      for (i = 0; i < items.length; i++) {
        var rk = items[i];
        if (!rk.modelo) continue;
        var pr3 = listas.roadking[rk.medidaBase + '|' + rk.modelo];
        if (!pr3) continue;
        if (rk.precio.contado == null) { rk.precio.contado = pr3.contado; puestos++; }
        if (rk.precio.d60 == null) rk.precio.d60 = pr3.d60;
        if (rk.precio.d90 == null) rk.precio.d90 = pr3.d90;
      }
    }

    // Keter: por medida + diseño. El reporte puede agregarle cosas al nombre
    // ("HYPERTRAX R/T OWL"), asi que alcanza con que contenga el diseño de la lista.
    if (listas.keter) {
      for (i = 0; i < items.length; i++) {
        var kt = items[i];
        if (kt.marca !== 'KETER') continue;
        var opciones = (listas.keter[claveMedidaKeter(kt.medida)] || []).filter(function (o) {
          return kt.modelo.indexOf(o.modelo) >= 0;
        });
        if (opciones.length !== 1) continue;                 // ante la duda, sin precio
        if (kt.precio.ruta == null && opciones[0].ruta !== null) { kt.precio.ruta = opciones[0].ruta; puestos++; }
        if (kt.precio.mdp == null && opciones[0].mdp !== null) kt.precio.mdp = opciones[0].mdp;
      }
    }
    return { puestos: puestos, chocados: chocados };
  }

  // Los descuentos van uno atras del otro, no sumados:
  // 6% y despues 5% sobre lo que quedo, no 11%.
  function descuentoPorId(id) {
    for (var i = 0; i < CONFIG.descuentos.length; i++)
      if (CONFIG.descuentos[i].id === (id || '')) return CONFIG.descuentos[i];
    return CONFIG.descuentos[0];
  }

  function conDescuento(valor, id) {
    if (valor === null) return null;
    var d = descuentoPorId(id);
    for (var i = 0; i < d.pasos.length; i++) valor = valor * (1 - d.pasos[i] / 100);
    return valor;
  }

  // Que precios muestra una ficha: los que se le cargaron a mano, si tiene, y si
  // no los que le corresponden a la marca.
  function tiposDe(it) {
    if (it && it.tipos && it.tipos.length) return it.tipos;
    return CONFIG.tiposDePrecio[it ? it.marca : ''] || CONFIG.tiposDePrecio[''];
  }

  function tienePrecio(it) {
    var t = tiposDe(it);
    for (var i = 0; i < t.length; i++) if (it.precio[t[i].id] != null) return true;
    return false;
  }

  function llevaDescuento(it) {
    return CONFIG.marcasConDescuento.indexOf(it.marca) >= 0 && tienePrecio(it);
  }

  /* ---------- estado y nodos ---------- */

  var DATOS = [], MARCA_SEL = '', SOLO_STOCK = false, ULTIMO_RENDER = [];
  var $ = function (id) { return document.getElementById(id); };
  var elQ = $('q'), elClear = $('clear'), elBrands = $('brands'), elOnly = $('onlyStock'),
      elSort = $('sort'), elCount = $('count'), elRes = $('results'), elEmpty = $('empty'),
      elCapped = $('capped'), elAlert = $('alert'), elDemo = $('demoNote'), elUpd = $('updated'),
      elVig = $('vigencia'), elPrueba = $('prueba'), elSubir = $('subir'),
      elSubirPrecios = $('subirPrecios'), elLocal = $('localFile'), elFaltan = $('faltan'),
      elEnvio = $('envio'), elEnvioFoto = $('envioFoto'), elEnvioTxt = $('envioTxt'),
      elEnvioConFoto = $('envioConFoto'), elEnvioSolo = $('envioSolo'), elEnvioNota = $('envioNota'),
      elFotoCaja = $('fotoCaja'), elFotoGrande = $('fotoGrande'), elFotoMedida = $('fotoMedida'),
      elFotoOrigen = $('fotoOrigen'), elFotoCambiar = $('fotoCambiar'), elFotoPublicar = $('fotoPublicar'),
      elFotoQuitar = $('fotoQuitar'), elFotoNota = $('fotoNota'), elFotoInput = $('fotoInput'),
      elPrecCaja = $('precioCaja'), elPrecMedida = $('precioMedida'), elPrecFilas = $('precioFilas'),
      elPrecPlant = $('precioPlantillas'),
      elPrecAgregar = $('precioAgregar'), elPrecGuardar = $('precioGuardar'),
      elPrecPublicar = $('precioPublicar'), elPrecQuitar = $('precioQuitar'),
      elPrecNota = $('precioNota'), elPrecPend = $('preciosPend'),
      elPubPrecios = $('publicarPrecios'), elBorrarPrecios = $('borrarPrecios'),
      elAdmCaja = $('adminCaja'), elAdmClave = $('adminClave'), elAdmEntrar = $('adminEntrar'),
      elAdmNota = $('adminNota'), elAdmSalir = $('adminSalir'), elAdmCambiar = $('adminCambiar'),
      elAdmLinea = $('adminLinea'), elAdmChip = $('adminChip'),
      elBajarPrecios = $('bajarPrecios'), elGhEstado = $('ghEstado'), elGhConectar = $('ghConectar'),
      elGhOlvidar = $('ghOlvidar'), elGhCaja = $('ghCaja'), elGhToken = $('ghToken'),
      elGhGuardar = $('ghGuardar'), elGhNota = $('ghNota'), elGhNuevo = $('ghNuevo');

  function mostrar(el, html) {
    if (html === undefined) { el.hidden = true; return; }
    el.innerHTML = html; el.hidden = false;
  }

  /* ---------- filtro + orden ---------- */

  function tokens(q) {
    return norm(q).split(/[\s,]+/).map(key).filter(Boolean);
  }

  function coincide(it, toks) {
    for (var i = 0; i < toks.length; i++) {
      var t = toks[i];
      if (/^\d+$/.test(t)) {
        if (it.dig.indexOf(t) < 0 && it.txt.indexOf(t) < 0) return false;
      } else if (it.txt.indexOf(t) < 0) return false;
    }
    return true;
  }

  function hayStock(it) {
    if (it.stockNum !== null) return it.stockNum > 0;
    if (!it.stockTexto) return true;
    return !/^(NO|SIN|SIN STOCK|0)$/.test(it.stockTexto);
  }

  function idxMarca(m) {
    var i = CONFIG.ordenMarcas.indexOf(m);
    return i < 0 ? CONFIG.ordenMarcas.length : i;
  }

  function cmpMedida(a, b) {
    for (var i = 0; i < a.ordenMedida.length; i++) {
      if (a.ordenMedida[i] !== b.ordenMedida[i]) return a.ordenMedida[i] - b.ordenMedida[i];
    }
    return a.marca.localeCompare(b.marca);
  }

  function cmpPrecio(campo) {
    return function (a, b) {
      var x = a[campo], y = b[campo];
      if (x === null && y === null) return cmpMedida(a, b);
      if (x === null) return 1;
      if (y === null) return -1;
      return x - y || cmpMedida(a, b);
    };
  }

  function ordenar(lista, modo) {
    var cmp;
    if (modo === 'marca') {
      cmp = function (a, b) { return idxMarca(a.marca) - idxMarca(b.marca) || a.marca.localeCompare(b.marca) || cmpMedida(a, b); };
    } else if (modo === 'stock') {
      cmp = function (a, b) { return (b.stockNum || 0) - (a.stockNum || 0) || cmpMedida(a, b); };
    } else if (modo === 'ruta' || modo === 'mdp') {
      cmp = cmpPrecio(modo);
    } else {
      cmp = cmpMedida;
    }
    // lo que no tiene stock siempre va al final
    return lista.sort(function (a, b) {
      var sa = hayStock(a) ? 0 : 1, sb = hayStock(b) ? 0 : 1;
      return sa - sb || cmp(a, b);
    });
  }

  /* ---------- render ---------- */

  function badgeStock(it) {
    var cls = 'ok', texto;
    if (it.stockNum !== null) {
      if (it.stockNum <= 0) { cls = 'sin'; texto = 'SIN STOCK'; }
      else { cls = it.stockNum <= 4 ? 'bajo' : 'ok'; texto = it.stockNum + ' u.'; }
    } else {
      texto = it.stockTexto || 'CONSULTAR';
      if (!hayStock(it)) cls = 'sin';
    }
    return '<span class="stock stock--' + cls + '">' + esc(texto) + '</span>';
  }

  var ICONO_COPIAR = '<svg class="precio__icono" viewBox="0 0 24 24" aria-hidden="true">' +
    '<path d="M16 1H4a2 2 0 0 0-2 2v12h2V3h12V1zm3 4H8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2zm0 16H8V7h11v14z"/></svg>';

  var ICONO_WA = '<svg class="precio__icono" viewBox="0 0 24 24" aria-hidden="true">' +
    '<path d="M12.05 0C5.5 0 .16 5.34.16 11.89c0 2.1.55 4.15 1.59 5.95L.06 24l6.3-1.65a11.9 11.9 0 0 0 5.69 1.45c6.55 0 11.89-5.34 11.89-11.89C23.94 5.34 18.6 0 12.05 0zm0 21.78a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.88 9.89-9.88 2.64 0 5.12 1.03 6.99 2.9a9.83 9.83 0 0 1 2.89 6.99c0 5.45-4.44 9.88-9.89 9.88zm5.42-7.4c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.08-.3-.15-1.26-.47-2.39-1.48-.89-.79-1.48-1.76-1.66-2.06-.17-.3-.02-.46.13-.6.14-.14.3-.35.45-.52.15-.18.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.61-.91-2.21-.25-.58-.49-.5-.67-.51h-.57c-.2 0-.52.08-.8.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.22 3.07c.15.2 2.1 3.2 5.08 4.49.71.3 1.26.49 1.69.62.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.42.25-.69.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35z"/></svg>';

  // Foto del diseño (posters de Sportrak y porDiseno): vale para todas las medidas del diseño
  function fotoDiseno(it) {
    if (it.codigoSP && CONFIG.fotos.disenos.indexOf(it.codigoSP) >= 0)
      return CONFIG.fotos.carpeta + it.codigoSP + '.jpg' + VERSION;
    var mapa = CONFIG.fotos.porDiseno || {}, ps = palabrasDiseno(it.diseno), mejor = '', largo = 0, nom;
    for (nom in mapa) {
      if (!mapa.hasOwnProperty(nom)) continue;
      var pn = palabrasDiseno(nom);
      if (pn.length > largo && contienePalabras(ps, pn)) { largo = pn.length; mejor = mapa[nom]; }
    }
    return mejor ? CONFIG.fotos.carpeta + mejor + VERSION : '';
  }

  // "EFFICIENTGRIP PERF. 91H" -> [EFFICIENTGRIP, PERFORMANCE, 91H]
  function palabrasDiseno(t) {
    return norm(t).replace(/[^A-Z0-9]+/g, ' ').trim().split(' ').map(function (w) {
      return ABREVIA[w] || w;
    });
  }
  // Las palabras del nombre, seguidas y en orden, y que despues no venga un
  // numero suelto de generacion (el "2" de PERFORMANCE 2)
  function contienePalabras(ps, pn) {
    for (var i = 0; i + pn.length <= ps.length; i++) {
      var j = 0;
      while (j < pn.length && ps[i + j] === pn[j]) j++;
      if (j === pn.length && !/^\d$/.test(ps[i + j] || '')) return true;
    }
    return false;
  }

  /* ---------- fotos por medida ---------- */

  // Cada ficha tiene su foto, con el nombre del codigo del stock (93250654.jpg).
  // Si un renglon no trae codigo, se usa marca + medida + diseño.
  var FOTOS_LOCALES = {};   // clave -> URL de la foto guardada en este celular / compu
  var FOTO_PUBLICADA = {};  // clave -> 'ok' | 'no' segun si existe en assets/fotos/

  function claveFoto(it) { return claveItem(it); }
  function archivoFoto(it) { return claveFoto(it) + '.jpg'; }
  function urlPublicada(it) { return CONFIG.fotos.porMedida + archivoFoto(it); }

  // La foto que se ve y se manda: primero la cargada en este equipo, despues la
  // publicada para todos y por ultimo la del diseño.
  function fotoDe(it) {
    var k = claveFoto(it);
    if (FOTOS_LOCALES[k]) return FOTOS_LOCALES[k];
    if (FOTO_PUBLICADA[k] === 'ok') return urlPublicada(it);
    return fotoDiseno(it);
  }

  // Lo que se pinta en el recuadro: si todavia no se sabe si hay foto publicada,
  // se la prueba; si no existe (error), se vuelve a pintar con la que sigue.
  // Si la medida tiene foto de diseño, esa se muestra de entrada y la propia
  // publicada se busca por detras: si aparece, reemplaza a la del diseño.
  function fotoParaMostrar(it) {
    var k = claveFoto(it), dis;
    if (FOTOS_LOCALES[k]) return FOTOS_LOCALES[k];
    if (FOTO_PUBLICADA[k] === 'ok') return urlPublicada(it);
    dis = fotoDiseno(it);
    if (dis) { buscarPublicada(it); return dis; }
    if (FOTO_PUBLICADA[k] !== 'no') return urlPublicada(it);
    return '';
  }

  var BUSCANDO = {};
  function buscarPublicada(it) {
    var k = claveFoto(it);
    if (FOTO_PUBLICADA[k] || BUSCANDO[k]) return;
    BUSCANDO[k] = true;
    var img = new Image();
    img.onload = function () {
      delete BUSCANDO[k];
      FOTO_PUBLICADA[k] = 'ok';
      // se repinta el recuadro de esa ficha, si sigue en pantalla
      var imgs = elRes.querySelectorAll('.foto__img'), j, btn, ficha;
      for (j = 0; j < imgs.length; j++) {
        if (imgs[j].getAttribute('data-k') !== k) continue;
        btn = imgs[j].closest('.foto');
        ficha = ULTIMO_RENDER[parseInt(btn.getAttribute('data-i'), 10)];
        if (ficha && claveFoto(ficha) === k) btn.outerHTML = recuadroFoto(ficha, btn.getAttribute('data-i'));
      }
    };
    img.onerror = function () { delete BUSCANDO[k]; FOTO_PUBLICADA[k] = 'no'; };
    img.src = urlPublicada(it);
  }

  var ICONO_LAPIZ = '<svg class="editarp__icono" viewBox="0 0 24 24" aria-hidden="true">' +
    '<path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>';

  var ICONO_CAMARA = '<svg class="foto__icono" viewBox="0 0 24 24" aria-hidden="true">' +
    '<path d="M9 3 7.2 5H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3.2L15 3H9zm3 5a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"/></svg>';

  // sinFoto: la que tocaba no cargo, se muestra directo el boton para agregarla
  function recuadroFoto(it, i, sinFoto) {
    var url = sinFoto ? '' : fotoParaMostrar(it);
    if (!url) {
      return '<button type="button" class="foto foto--vacia" data-i="' + i + '" data-foto="agregar"' +
               ' aria-label="Agregar foto de ' + esc(it.medida) + '">' +
               ICONO_CAMARA + '<span class="foto__txt">+ Foto</span></button>';
    }
    return '<button type="button" class="foto" data-i="' + i + '" data-foto="ver"' +
             ' aria-label="Ver la foto de ' + esc(it.medida) + '">' +
             '<img class="foto__img" src="' + esc(url) + '" alt="" loading="lazy" decoding="async"' +
             ' data-k="' + esc(claveFoto(it)) + '"></button>';
  }

  // Achica la foto y la deja en JPG, que es lo que se publica y lo que se manda
  function achicarFoto(file) {
    return new Promise(function (ok, mal) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var lado = CONFIG.fotos.ladoMax, w = img.naturalWidth, h = img.naturalHeight;
        var f = Math.min(1, lado / Math.max(w, h));
        var cv = document.createElement('canvas');
        cv.width = Math.max(1, Math.round(w * f)); cv.height = Math.max(1, Math.round(h * f));
        var ctx = cv.getContext('2d');
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);   // PNG transparente -> fondo blanco
        ctx.drawImage(img, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url);
        cv.toBlob(function (b) { b ? ok(b) : mal(new Error('No se pudo convertir la foto')); }, 'image/jpeg', 0.85);
      };
      img.onerror = function () { URL.revokeObjectURL(url); mal(new Error('El archivo no es una imagen que el navegador pueda abrir')); };
      img.src = url;
    });
  }

  // Las fotos cargadas quedan guardadas en este navegador (IndexedDB), asi no se
  // pierden al recargar. Si el navegador no deja, quedan hasta cerrar la pagina.
  var BASE_FOTOS = null;
  function abrirBase() {
    if (BASE_FOTOS) return BASE_FOTOS;
    BASE_FOTOS = new Promise(function (ok, mal) {
      if (!window.indexedDB) { mal(new Error('sin IndexedDB')); return; }
      var pedido = indexedDB.open('stock-vulca', 1);
      pedido.onupgradeneeded = function () { pedido.result.createObjectStore('fotos'); };
      pedido.onsuccess = function () { ok(pedido.result); };
      pedido.onerror = function () { mal(pedido.error); };
    });
    return BASE_FOTOS;
  }
  function operarBase(modo, fn) {
    return abrirBase().then(function (db) {
      return new Promise(function (ok, mal) {
        var tx = db.transaction('fotos', modo), res = fn(tx.objectStore('fotos'));
        tx.oncomplete = function () { ok(res && res.result); };
        tx.onerror = tx.onabort = function () { mal(tx.error); };
      });
    });
  }
  function guardarFotoLocal(k, blob) {
    if (FOTOS_LOCALES[k]) URL.revokeObjectURL(FOTOS_LOCALES[k]);
    FOTOS_LOCALES[k] = URL.createObjectURL(blob);
    return operarBase('readwrite', function (st) { st.put(blob, k); });
  }
  function borrarFotoLocal(k) {
    if (FOTOS_LOCALES[k]) URL.revokeObjectURL(FOTOS_LOCALES[k]);
    delete FOTOS_LOCALES[k];
    return operarBase('readwrite', function (st) { st['delete'](k); });
  }
  function cargarFotosLocales() {
    return abrirBase().then(function (db) {
      return new Promise(function (ok) {
        var tx = db.transaction('fotos', 'readonly'), st = tx.objectStore('fotos');
        var cur = st.openCursor();
        cur.onsuccess = function () {
          var c = cur.result;
          if (!c) return;
          if (c.value instanceof Blob) FOTOS_LOCALES[String(c.key)] = URL.createObjectURL(c.value);
          c['continue']();
        };
        tx.oncomplete = ok; tx.onerror = ok;
      });
    })['catch'](function () { /* sin base: no hay fotos guardadas */ });
  }

  function linkWhatsapp(texto) {
    return 'https://wa.me/?text=' + encodeURIComponent(texto);
  }

  // Cada precio es un boton: al tocarlo copia "MARCA DISEÑO MEDIDA $ PRECIO",
  // solo con ese precio, para mandarlo al cliente sin que vea el otro.
  function etiquetaDe(it, tipo) {
    var ts = tiposDe(it);
    for (var i = 0; i < ts.length; i++) if (ts[i].id === tipo) return ts[i].etiqueta;
    return tipo.toUpperCase();
  }

  function etiquetaPrecio(it, tipo) {
    var d = descuentoPorId(it.desc);
    return etiquetaDe(it, tipo) +
           (d.pasos.length ? ' <span class="precio__desc">-' + d.etiqueta + '</span>' : '');
  }

  // pos: el lugar que ocupa en la ficha, de ahi sale el color (amarillo, negro, gris)
  function bloquePrecio(it, tipo, i, pos) {
    var etiqueta = etiquetaDe(it, tipo);
    var valor = it.precio[tipo];
    var color = ' precio--c' + (pos % 3);
    if (valor == null) {
      return '<div class="precio precio--' + tipo + color + ' precio--sin">' +
               '<span class="precio__tag">' + etiqueta + '</span>' +
               '<span class="precio__valor precio__valor--vacio">A confirmar</span>' +
             '</div>';
    }
    var cuerpo = '<span class="precio__tag">' + etiquetaPrecio(it, tipo) +
                   (CONFIG.whatsapp ? ICONO_WA : ICONO_COPIAR) + '</span>' +
                 '<span class="precio__valor">' + fmtPesos(conDescuento(valor, it.desc)) + '</span>';
    var comun = ' class="precio precio--' + tipo + color + '" data-i="' + i + '" data-precio="' + tipo + '"';

    if (CONFIG.whatsapp) {
      return '<a' + comun + ' href="' + esc(linkWhatsapp(textoParaCopiar(it, tipo))) + '"' +
               ' target="_blank" rel="noopener"' +
               ' aria-label="Mandar por WhatsApp el precio ' + etiqueta + ' de ' + esc(it.medida) + '">' +
               cuerpo + '</a>';
    }
    return '<button type="button"' + comun +
             ' aria-label="Copiar precio ' + etiqueta + ' de ' + esc(it.medida) + '">' + cuerpo + '</button>';
  }

  // Lo que se manda y se copia: marca, medida y diseño, y abajo la condicion de
  // pago que se toco con su precio, porque el precio depende de esa condicion.
  function textoParaCopiar(it, tipo) {
    var valor = conDescuento(it.precio[tipo], it.desc);
    var cabeza = [it.marca, it.medida, it.diseno].filter(Boolean).join(' ');
    var cond = CONFIG.tiposSinNombrar.indexOf(tipo) >= 0 ? '' : etiquetaDe(it, tipo);
    return cabeza + (cond ? '\n' + cond + ': ' : ' ') + fmtPesos(valor);
  }

  function tarjeta(it, i) {
    var cab = '<div class="card__head">' +
                '<div class="card__row">' +
                  '<span class="marca">' + esc(it.marca || 'SIN MARCA') + '</span>' +
                  badgeStock(it) +
                '</div>' +
                '<div class="card__cuerpo">' +
                  '<div class="card__txt">' +
                    '<div class="medida' + (it.medida.length > 14 ? ' medida--larga' : '') + '">' +
                      esc(it.medida) + '</div>' +
                    (it.diseno ? '<div class="diseno">' + esc(it.diseno) + '</div>' : '') +
                    (it.obs ? '<div class="obs">' + esc(it.obs) + '</div>' : '') +
                  '</div>' +
                  recuadroFoto(it, i) +
                '</div>' +
              '</div>';

    var desc = '';
    if (llevaDescuento(it)) {
      desc = '<div class="descuentos" role="group" aria-label="Descuento a aplicar">' +
             '<span class="descuentos__tit">Desc.</span>';
      for (var d = 0; d < CONFIG.descuentos.length; d++) {
        var op = CONFIG.descuentos[d];
        desc += '<button type="button" class="desc" data-i="' + i + '" data-desc="' + op.id + '"' +
                ' aria-pressed="' + (it.desc === op.id ? 'true' : 'false') + '">' + op.etiqueta + '</button>';
      }
      desc += '</div>';
    }

    // sin ningun precio cargado se muestra una sola franja, para no repetir "A confirmar"
    var tipos = tiposDe(it), precios;
    if (!tienePrecio(it)) {
      precios = '<div class="precios precios--vacio">Precio a confirmar</div>';
    } else {
      precios = '<div class="precios precios--' + tipos.length +
                (tipos.length > 2 ? ' precios--compacto' : '') + '">';
      for (var t = 0; t < tipos.length; t++) precios += bloquePrecio(it, tipos[t].id, i, t);
      precios += '</div>';
    }

    var pie = !ADMIN ? '' :
              '<div class="card__pie">' +
                '<button type="button" class="editarp" data-editar="' + i + '"' +
                  ' aria-label="' + (tienePrecio(it) ? 'Editar los precios' : 'Cargar el precio') +
                  ' de ' + esc(it.medida) + '">' + ICONO_LAPIZ +
                  (tienePrecio(it) ? 'Editar precios' : 'Cargar precio') + '</button>' +
                (it.manual === 'local'
                  ? '<span class="pie__tag pie__tag--sin">Sin publicar</span>'
                  : it.manual === 'publicado'
                    ? '<span class="pie__tag">Cargado a mano</span>' : '') +
              '</div>';

    return '<article class="card' + (hayStock(it) ? '' : ' card--sin') + '">' +
             cab + desc + precios + pie +
           '</article>';
  }

  function render() {
    var toks = tokens(elQ.value);
    var lista = DATOS.filter(function (it) {
      if (MARCA_SEL && it.marca !== MARCA_SEL) return false;
      if (SOLO_STOCK && !hayStock(it)) return false;
      return coincide(it, toks);
    });
    lista = ordenar(lista, elSort.value);
    ULTIMO_RENDER = lista;

    elCount.textContent = lista.length === 1 ? '1 resultado' : lista.length + ' resultados';
    elClear.hidden = !elQ.value;

    if (!lista.length) {
      elRes.innerHTML = '';
      mostrar(elEmpty, '<strong>Sin resultados</strong><span>' +
        (DATOS.length ? 'Probá con menos dígitos, por ejemplo <b>17565</b> o <b>175</b>.'
                      : 'Todavía no se cargó el stock.') + '</span>');
      mostrar(elCapped);
      return;
    }
    elEmpty.hidden = true;

    var visibles = lista.slice(0, CONFIG.maxRender), html = '';
    for (var i = 0; i < visibles.length; i++) html += tarjeta(visibles[i], i);
    elRes.innerHTML = html;

    if (lista.length > CONFIG.maxRender) {
      mostrar(elCapped, 'Mostrando los primeros <strong>' + CONFIG.maxRender + '</strong> de ' +
        lista.length + '. Escribí la medida para filtrar.');
    } else {
      mostrar(elCapped);
    }
  }

  function pintarChips() {
    var vistas = {}, marcas = [];
    DATOS.forEach(function (it) {
      if (it.marca && !vistas[it.marca]) { vistas[it.marca] = 1; marcas.push(it.marca); }
    });
    marcas.sort(function (a, b) { return idxMarca(a) - idxMarca(b) || a.localeCompare(b); });
    var html = '<button type="button" class="chip" data-marca="" aria-pressed="' + (MARCA_SEL === '') + '">Todas</button>';
    marcas.forEach(function (m) {
      html += '<button type="button" class="chip" data-marca="' + esc(m) + '" aria-pressed="' +
              (MARCA_SEL === m) + '">' + esc(m) + '</button>';
    });
    elBrands.innerHTML = html;
  }

  /* ---------- carga ---------- */

  function fechaLinda(str) {
    var d = new Date(str);
    if (isNaN(d.getTime())) return '';
    try {
      return d.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' }) +
             ' ' + d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false });
    } catch (e) { return d.toLocaleString(); }
  }

  function aplicar(items, demo, fecha, listas, aviso) {
    elAlert.hidden = true;
    if (listas) completarCodigos(items, listas.nombres);
    var cuenta = listas ? aplicarPrecios(items, listas) : null;
    PRECIOS_PUBLICADOS = (listas && listas.manuales) || {};
    limpiarYaPublicados();
    aplicarManuales(items);
    pintarPendientes();
    if (aviso) {
      elPrueba.querySelector('.prueba__txt').innerHTML =
        aviso.replace('{n}', cuenta ? cuenta.puestos : 0).replace('{total}', items.length);
      elPrueba.hidden = false;
    } else elPrueba.hidden = true;
    avisarMarcasQueFaltan(items);
    DATOS = items;
    MARCA_SEL = '';
    pintarChips();
    mostrar(elDemo);
    if (demo) elDemo.hidden = false;
    elUpd.textContent = fecha ? 'Actualizado ' + fecha : 'Stock cargado';
    // Cartel de vigencias: si las listas coinciden va una sola fecha, si no se agrupan
    var fechas = [];
    function sumarFecha(etq, f) {
      f = txt(f).replace(/^VIGENCIA\s*/i, '').replace(/\/(\d{2})(\d{2})$/, '/$2')
                .replace(/^(\d)\//, '0$1/').replace(/\/(\d)\//, '/0$1/');
      if (!f) return;
      for (var k = 0; k < fechas.length; k++)
        if (fechas[k].f === f) { fechas[k].e.push(etq); return; }
      fechas.push({ f: f, e: [etq] });
    }
    if (listas) {
      sumarFecha('GY', listas.vigencia);
      sumarFecha('SP', listas.vigenciaSP);
      sumarFecha('RK', listas.vigenciaRK);
      if (items.some(function (it) { return it.marca === 'KETER'; })) sumarFecha('KETER', listas.vigenciaKT);
    }
    var cartel = '';
    if (fechas.length === 1) cartel = 'Precios ' + fechas[0].f;
    else if (fechas.length > 1) {
      var partes = [];
      for (var k2 = 0; k2 < fechas.length; k2++) partes.push(fechas[k2].e.join('/') + ' ' + fechas[k2].f);
      cartel = 'Precios ' + partes.join(' · ');
    }
    if (cartel) { elVig.textContent = cartel; elVig.hidden = false; }
    else elVig.hidden = true;
    render();
  }

  // Si se subio el stock de una marca sola, avisa cuales quedaron sin archivo
  // para que no parezca que la pagina se rompio.
  function avisarMarcasQueFaltan(items) {
    if (!elFaltan) return;
    var marcas = Object.keys(CONFIG.stockPorMarca || {});
    if (!marcas.length || !items.length) { elFaltan.hidden = true; return; }
    var hay = {};
    items.forEach(function (it) {
      hay[it.marca] = true;
      if (it.marca === 'SPORTRACK') hay.SPORTRAK = true;
    });
    var faltan = marcas.filter(function (m) {
      return !hay[m] && CONFIG.stockOpcional.indexOf(m) < 0;
    });
    if (!faltan.length || faltan.length === marcas.length) { elFaltan.hidden = true; return; }
    mostrar(elFaltan, '<strong>Falta el stock de ' + esc(faltan.join(' y ')) + '.</strong> ' +
      'El archivo que se subió trae solo ' +
      esc(marcas.filter(function (m) { return hay[m]; }).join(' y ')) +
      '. Subí el de cada marca como <code>stock_' + esc(faltan[0].toLowerCase()) +
      '.xlsx</code> (mirá "Actualizar stock y precios" abajo).');
  }

  function errorCarga(detalle) {
    if (elFaltan) elFaltan.hidden = true;
    elUpd.textContent = 'Sin datos';
    var extra = location.protocol === 'file:'
      ? 'Estás abriendo el archivo directo desde la PC: el navegador no permite leer el Excel así. Subilo a GitHub Pages o usá "Probar con un Excel de mi PC" abajo.'
      : 'Verificá que exista <code>' + CONFIG.xlsx + '</code> en el repositorio.';
    mostrar(elAlert, '<strong>No se pudo cargar el stock.</strong><br>' + extra +
      (detalle ? '<br><small>' + esc(detalle) + '</small>' : ''));
    render();
  }

  function bajarLibro(url) {
    return fetch(url + '?v=' + Date.now(), { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.arrayBuffer().then(function (buf) {
        var lm = r.headers.get('last-modified');
        return { wb: XLSX.read(new Uint8Array(buf), { type: 'array' }),
                 fecha: fechaLinda(lm), fechaMs: lm ? Date.parse(lm) : 0 };
      });
    });
  }

  // Las listas de precios y el puente son opcionales: si no estan, el stock se muestra igual.
  function bajarPrecios() {
    var nombres = ['ruta', 'mdp'];
    var pedidos = nombres.map(function (n) {
      return bajarLibro(CONFIG.precios[n])
        .then(function (res) { return leerListaPrecios(filasDeHoja(res.wb, res.wb.SheetNames[0])); })
        .catch(function () { return null; });
    });
    function bajarTexto(url, leer) {
      return fetch(url + '?v=' + Date.now(), { cache: 'no-store' })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
        .then(leer)
        .catch(function () { return null; });
    }
    pedidos.push(bajarTexto(CONFIG.codigos, leerPuente));
    pedidos.push(bajarTexto(CONFIG.sportrak, leerPreciosSportrak));
    pedidos.push(bajarTexto(CONFIG.roadking, leerPreciosRoadking));
    pedidos.push(bajarTexto(CONFIG.manuales, leerPreciosManuales));
    pedidos.push(bajarTexto(CONFIG.keter, leerPreciosKeter));

    return Promise.all(pedidos).then(function (res) {
      var listas = {
        ruta: null, mdp: null,
        puente: res[2] ? res[2].mapa : null, nombres: res[2] ? res[2].nombres : null,
        sportrak: res[3] ? res[3].mapa : null,
        roadking: res[4] ? res[4].mapa : null,
        manuales: res[5] ? res[5].mapa : null,
        keter: res[6] ? res[6].mapa : null, vigenciaKT: res[6] ? res[6].vigencia : '',
        vigencia: '', vigenciaSP: res[3] ? res[3].vigencia : '',
        vigenciaRK: res[4] ? res[4].vigencia : ''
      };
      nombres.forEach(function (n, i) {
        if (!res[i]) return;
        listas[n] = res[i].lista;
        if (!listas.vigencia) listas.vigencia = res[i].vigencia;
      });
      return listas;
    });
  }

  // La marca sale del nombre del archivo: stock_goodyear.xlsx, "STOCK SPORTRAK.xlsx", etc.
  function marcaDeNombre(nombre) {
    var t = key(nombre || '');
    var marcas = Object.keys(CONFIG.stockPorMarca || {});
    for (var i = 0; i < marcas.length; i++) {
      if (t.indexOf(key(marcas[i])) >= 0) return marcas[i];
      var corta = null;
      for (var h in CONFIG.marcasPorHoja)
        if (CONFIG.marcasPorHoja[h] === marcas[i]) corta = h;
      if (corta && new RegExp('(^|[^A-Z])' + corta + '([^A-Z]|$)').test(t)) return marcas[i];
    }
    if (t.indexOf('SPORTRACK') >= 0) return 'SPORTRAK';
    return '';
  }

  // Junta el stock: primero el archivo propio de cada marca (si existe) y
  // despues el combinado, salteando las marcas que ya vinieron por separado.
  // Asi se puede subir el stock de una marca sin tocar el de las otras.
  function juntarStock(libros, extra) {
    var items = [], demo = false, ms = 0, fecha = '', propias = {};

    function sumarFecha(l) { if (l.fechaMs > ms) ms = l.fechaMs; if (!fecha && l.fecha) fecha = l.fecha; }

    // Lo de la computadora (si hay) manda sobre lo publicado
    if (extra && extra.items && extra.items.length) {
      extra.items.forEach(function (it) { propias[it.marca] = true; });
      items = items.concat(extra.items);
      if (extra.demo) demo = true;
      if (extra.fecha) fecha = extra.fecha;
    }

    var comb = libros.combinado && libros.combinado.wb ? libros.combinado : null;

    // De cada marca manda el archivo subido mas tarde: si el combinado es mas
    // nuevo que el archivo propio de la marca, gana el combinado.
    (libros.porMarca || []).forEach(function (l) {
      if (!l || !l.wb || propias[l.marca]) return;
      if (comb && comb.fechaMs && l.fechaMs && comb.fechaMs > l.fechaMs) return;
      var d = itemsDeLibro(l.wb, l.marca);
      if (d.demo) demo = true;
      if (!d.items.length) return;
      propias[l.marca] = true;
      items = items.concat(d.items);
      sumarFecha(l);
    });

    if (comb) {
      var dc = itemsDeLibro(comb.wb);
      if (dc.demo) demo = true;
      var resto = dc.items.filter(function (it) { return !propias[it.marca]; });
      if (resto.length) { items = items.concat(resto); sumarFecha(comb); }
    }

    return { items: items, demo: demo, fecha: ms ? fechaLinda(ms) : fecha };
  }

  // Baja el combinado y el de cada marca. Los que no estan se saltean callados.
  function bajarLibrosStock() {
    function opcional(url, marca) {
      return bajarLibro(url).then(function (r) { r.marca = marca; return r; }, function () { return null; });
    }
    var marcas = Object.keys(CONFIG.stockPorMarca || {});
    var pedidos = [opcional(CONFIG.xlsx, '')];
    marcas.forEach(function (m) { pedidos.push(opcional(CONFIG.stockPorMarca[m], m)); });
    return Promise.all(pedidos).then(function (res) {
      return { combinado: res[0], porMarca: res.slice(1) };
    });
  }

  function cargar(prueba) {
    function intentarCSV(motivo) {
      fetch(CONFIG.csv + '?v=' + Date.now(), { cache: 'no-store' })
        .then(function (r) {
          if (!r.ok) throw new Error('HTTP ' + r.status);
          var fecha = fechaLinda(r.headers.get('last-modified'));
          return r.text().then(function (t) {
            var items = itemsDeCSV(t, '');
            if (!items.length) throw new Error('El CSV no tiene filas reconocibles');
            aplicar(items, false, fecha, null, '');
          });
        })
        .catch(function () { errorCarga(motivo); });
    }

    if (typeof XLSX === 'undefined') { intentarCSV('No se pudo cargar la librería de Excel.'); return; }

    bajarLibrosStock().then(function (libros) { return juntarStock(libros, null); })
      .then(function (datos) {
        if (!datos.items.length) throw new Error('No se reconocieron columnas (falta MEDIDA).');
        return bajarPrecios().then(function (listas) {
          if (prueba) {
            listas[prueba.tipo] = prueba.lista;
            if (prueba.vigencia) listas.vigencia = prueba.vigencia;
          }
          aplicar(datos.items, datos.demo, datos.fecha, listas, prueba ? prueba.aviso : '');
        });
      })
      .catch(function (e) { intentarCSV(e && e.message ? e.message : 'Error de lectura'); });
  }

  /* ---------- archivo local (solo para probar) ---------- */

  // La lista dice RUTA o MDP en el nombre de la hoja o del archivo
  function tipoDeLista(wb, nombreArchivo) {
    var fuentes = (wb.SheetNames || []).concat([nombreArchivo || '']);
    for (var i = 0; i < fuentes.length; i++) {
      var t = key(fuentes[i]);
      if (t.indexOf('MDP') >= 0) return 'mdp';
      if (t.indexOf('RUTA') >= 0) return 'ruta';
    }
    return null;
  }

  // Muestra un stock de la computadora sin publicarlo. Si el archivo es de una
  // sola marca, se junta con el stock publicado de las otras.
  function probarStock(items, demo, file, marca) {
    var extra = { items: items, demo: demo, fecha: fechaLinda(file.lastModified) };
    var aviso = marca
      ? '<strong>Estás probando el stock de ' + esc(marca) + ' de tu computadora</strong> (' +
        items.length + ' medidas), junto con el resto de las marcas ya publicadas. ' +
        'Los vendedores siguen viendo el publicado.'
      : '<strong>Estás viendo un stock de prueba de tu computadora</strong> ({total} medidas). ' +
        'Los vendedores siguen viendo el publicado.';
    Promise.all([bajarLibrosStock(), bajarPrecios()]).then(function (r) {
      var datos = juntarStock(marca ? r[0] : { combinado: null, porMarca: [] }, extra);
      aplicar(datos.items, datos.demo, datos.fecha, r[1], aviso);
    });
  }

  function leerLocal(file) {
    var fr = new FileReader();
    var esCSV = /\.csv$/i.test(file.name);
    fr.onload = function () {
      try {
        if (!esCSV) {
          var wb = XLSX.read(new Uint8Array(fr.result), { type: 'array' });

          // 1) una lista de precios: se prueba sobre el stock publicado
          var lp = leerListaPrecios(filasDeHoja(wb, wb.SheetNames[0]));
          if (lp) {
            var tipo = tipoDeLista(wb, file.name);
            if (!tipo) {
              mostrar(elAlert, '<strong>No sé si es la lista RUTA o la MDP.</strong> ' +
                'Poné RUTA o MDP en el nombre del archivo y probá de nuevo.');
              return;
            }
            elAlert.hidden = true;
            cargar({
              tipo: tipo,
              lista: lp.lista,
              vigencia: lp.vigencia,
              aviso: '<strong>Probando la lista ' + tipo.toUpperCase() + ' de tu computadora</strong> (' +
                     lp.cantidad + ' precios): quedan <strong>{n}</strong> medidas con precio. ' +
                     'Los vendedores siguen viendo la lista publicada.'
            });
            return;
          }

          // 2) un reporte de stock
          var marcaArch = marcaDeNombre(file.name);
          var res = itemsDeLibro(wb, marcaArch);
          if (!res.items.length) {
            mostrar(elAlert, '<strong>El archivo no tiene columnas reconocibles.</strong> ' +
              'Para el stock hace falta la columna del artículo; para una lista de precios, CÓDIGO y PRECIO.');
            return;
          }
          elAlert.hidden = true;
          probarStock(res.items, res.demo, file, marcaArch);
          return;
        }

        var marcaCSV = marcaDeNombre(file.name);
        var items = itemsDeCSV(String(fr.result), marcaCSV);
        if (!items.length) { mostrar(elAlert, '<strong>El CSV no tiene columnas reconocibles.</strong>'); return; }
        elAlert.hidden = true;
        probarStock(items, false, file, marcaCSV);
      } catch (e) {
        mostrar(elAlert, '<strong>No se pudo leer el archivo.</strong> ' + esc(e.message || ''));
      }
    };
    fr.onerror = function () { mostrar(elAlert, '<strong>No se pudo leer el archivo.</strong>'); };
    if (esCSV) fr.readAsText(file); else fr.readAsArrayBuffer(file);
  }


  /* ---------- cartelito para mandar por WhatsApp ---------- */

  var ENVIO = null;   // { texto, foto, link, archivo }

  function puedeMandarFoto(archivo) {
    return !!(navigator.canShare && archivo && navigator.canShare({ files: [archivo] }));
  }

  // Se baja la foto apenas se abre el cartel, asi al tocar el boton ya esta lista
  // (si se bajara despues, el navegador puede bloquear el compartir).
  function prepararArchivo(url, nombre) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.blob();
    }).then(function (b) {
      return new File([b], nombre, { type: b.type || 'image/jpeg' });
    });
  }

  function abrirEnvio(it, tipo) {
    var texto = textoParaCopiar(it, tipo);
    var foto = fotoDe(it);
    ENVIO = { texto: texto, foto: foto, link: linkWhatsapp(texto), archivo: null };

    elEnvioFoto.src = foto;
    elEnvioFoto.alt = it.diseno || it.medida;
    elEnvioTxt.textContent = texto;
    elEnvioNota.hidden = true;
    elEnvioConFoto.textContent = 'Precio + foto';
    elEnvioConFoto.disabled = false;
    elEnvio.hidden = false;
    copiar(texto);                                  // queda copiado igual

    prepararArchivo(foto, archivoFoto(it)).then(function (f) {
      if (!ENVIO || ENVIO.foto !== foto) return;
      ENVIO.archivo = f;
      if (!puedeMandarFoto(f)) {
        elEnvioConFoto.textContent = 'Bajar la foto';
        mostrarNota('Este navegador no manda la foto solo. Tocá "Bajar la foto" y adjuntala ' +
                    'en WhatsApp; el precio ya te quedó copiado.');
      }
    }, function () {
      elEnvioConFoto.disabled = true;
      mostrarNota('No se pudo cargar la foto. Podés mandar solo el precio.');
    });
  }

  function mostrarNota(txtNota) {
    elEnvioNota.textContent = txtNota;
    elEnvioNota.hidden = false;
  }

  function cerrarEnvio() { elEnvio.hidden = true; ENVIO = null; }

  function bajarArchivo(archivo) {
    var url = URL.createObjectURL(archivo);
    var a = document.createElement('a');
    a.href = url; a.download = archivo.name;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  elEnvioConFoto.addEventListener('click', function () {
    if (!ENVIO) return;
    var f = ENVIO.archivo;
    if (f && puedeMandarFoto(f)) {
      navigator.share({ files: [f], text: ENVIO.texto })
        .then(cerrarEnvio, function () { /* lo cancelo el usuario */ });
      return;
    }
    if (f) {
      bajarArchivo(f);
      mostrarNota('Foto descargada y precio copiado. Abrí WhatsApp, adjuntala y pegá el precio.');
      return;
    }
    mostrarNota('La foto todavía se está cargando, probá de nuevo en un segundo.');
  });

  elEnvioSolo.addEventListener('click', function () {
    if (!ENVIO) return;
    var link = ENVIO.link;
    cerrarEnvio();
    window.open(link, '_blank', 'noopener');
  });

  $('envioCerrar').addEventListener('click', cerrarEnvio);
  elEnvio.addEventListener('click', function (ev) { if (ev.target === elEnvio) cerrarEnvio(); });
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && !elEnvio.hidden) cerrarEnvio();
  });

  /* ---------- cartel de la foto de cada ficha ---------- */

  var FOTO_IT = null;   // la ficha cuya foto se esta viendo o cargando

  function pedirFoto(it) {
    FOTO_IT = it;
    elFotoInput.value = '';
    elFotoInput.click();
  }

  function abrirFoto(it, nota) {
    FOTO_IT = it;
    var k = claveFoto(it), url = fotoDe(it) || fotoParaMostrar(it), local = !!FOTOS_LOCALES[k];
    elFotoGrande.src = url;
    elFotoGrande.alt = it.medida + ' ' + it.diseno;
    elFotoMedida.textContent = [it.marca, it.medida, it.diseno].filter(Boolean).join(' ');
    if (local) {
      elFotoOrigen.textContent = 'Cargada en este equipo: por ahora la ves solo vos. ' +
        'Para que la vean todos los vendedores, tocá "Publicar para todos".';
    } else if (url === urlPublicada(it)) {
      elFotoOrigen.textContent = 'Publicada: la ven todos los vendedores.';
    } else {
      elFotoOrigen.textContent = 'Es la foto del diseño, la misma para todas sus medidas. ' +
        'Si cargás una propia, esta medida pasa a usar la tuya.';
    }
    elFotoCambiar.textContent = url ? 'Cambiar foto' : 'Agregar foto';
    elFotoPublicar.hidden = !local;
    elFotoQuitar.hidden = !local;
    if (nota) { elFotoNota.textContent = nota; elFotoNota.hidden = false; }
    else elFotoNota.hidden = true;
    elFotoCaja.hidden = false;
  }

  function cerrarFoto() { elFotoCaja.hidden = true; FOTO_IT = null; }

  elFotoInput.addEventListener('change', function () {
    var file = elFotoInput.files && elFotoInput.files[0], it = FOTO_IT;
    if (!file || !it) return;
    achicarFoto(file).then(function (blob) {
      var guardada = guardarFotoLocal(claveFoto(it), blob);
      render();
      abrirFoto(it, 'Listo: la foto ya está en la ficha y sale al mandar el precio.');
      guardada['catch'](function () {
        abrirFoto(it, 'Listo, pero este navegador no deja guardarla: se borra al cerrar la página. ' +
                      'Publicala para no perderla.');
      });
    })['catch'](function (e) {
      abrirFoto(it, 'No se pudo cargar la foto. ' + (e && e.message ? e.message : ''));
    });
  });

  elFotoCambiar.addEventListener('click', function () { if (FOTO_IT) pedirFoto(FOTO_IT); });

  elFotoQuitar.addEventListener('click', function () {
    var it = FOTO_IT;
    if (!it) return;
    borrarFotoLocal(claveFoto(it))['catch'](function () {});
    cerrarFoto();
    render();
  });

  // Para que la vean todos: baja la foto con el nombre justo y abre GitHub en
  // la carpeta de las fotos, igual que el boton de subir el stock.
  elFotoPublicar.addEventListener('click', function () {
    var it = FOTO_IT, url = it && FOTOS_LOCALES[claveFoto(it)];
    if (!url) return;
    var nombre = archivoFoto(it);
    var a = document.createElement('a');
    a.href = url; a.download = nombre;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    window.open('https://github.com/' + CONFIG.repo + '/upload/' + CONFIG.rama + '/' +
                CONFIG.fotos.porMedida.replace(/\/$/, ''), '_blank', 'noopener');
    elFotoNota.innerHTML = 'Se bajó <strong>' + esc(nombre) + '</strong> y se abrió GitHub. ' +
      'Arrastrá ese archivo, sin cambiarle el nombre, y apretá <strong>Commit changes</strong>. ' +
      'En un par de minutos la ven todos.';
    elFotoNota.hidden = false;
  });

  $('fotoCerrar').addEventListener('click', cerrarFoto);
  elFotoCaja.addEventListener('click', function (ev) { if (ev.target === elFotoCaja) cerrarFoto(); });
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && !elFotoCaja.hidden) cerrarFoto();
  });

  // Saber si la foto publicada existe: si carga queda anotada, y si no esta
  // (404) se pinta la que sigue (la del diseño o el "+ FOTO") sin volver a pedirla.
  function fichaDeImg(img) {
    var btn = img.closest('.foto');
    var it = btn && ULTIMO_RENDER[parseInt(btn.getAttribute('data-i'), 10)];
    return it && claveFoto(it) === img.getAttribute('data-k') ? { btn: btn, it: it } : null;
  }
  elRes.addEventListener('load', function (ev) {
    var img = ev.target;
    if (!img.classList || !img.classList.contains('foto__img')) return;
    var f = fichaDeImg(img);
    if (f && img.getAttribute('src') === urlPublicada(f.it)) FOTO_PUBLICADA[claveFoto(f.it)] = 'ok';
  }, true);
  elRes.addEventListener('error', function (ev) {
    var img = ev.target;
    if (!img.classList || !img.classList.contains('foto__img')) return;
    var f = fichaDeImg(img);
    if (!f) return;
    var k = claveFoto(f.it), i = f.btn.getAttribute('data-i');
    if (img.getAttribute('src') === urlPublicada(f.it)) {
      FOTO_PUBLICADA[k] = 'no';
      f.btn.outerHTML = recuadroFoto(f.it, i);
    } else {
      // tampoco esta la del diseño: queda el boton para agregarla
      f.btn.outerHTML = recuadroFoto(f.it, i, true);
    }
  }, true);

  /* ---------- cartel para cargar precios a mano ---------- */

  var PRECIO_IT = null;   // la ficha cuyos precios se estan editando

  function notaPrecio(t) {
    if (!t) { elPrecNota.hidden = true; return; }
    elPrecNota.textContent = t;
    elPrecNota.hidden = false;
  }

  function filaPrecioHTML(etiqueta, valor) {
    return '<div class="pfila">' +
             '<input class="pfila__cond" type="text" maxlength="18" value="' + esc(etiqueta) + '"' +
               ' placeholder="CONTADO" aria-label="Condición de pago">' +
             '<span class="pfila__peso" aria-hidden="true">$</span>' +
             '<input class="pfila__val" type="text" inputmode="decimal" value="' + esc(valor) + '"' +
               ' placeholder="0" aria-label="Precio">' +
             '<button type="button" class="pfila__x" aria-label="Quitar esta condición">&times;</button>' +
           '</div>';
  }

  // Los botones de arriba del cartel: arman las condiciones de una, sin escribirlas
  function pintarPlantillas() {
    var ps = CONFIG.plantillasDePrecio || [], html = '', i;
    if (!elPrecPlant || !ps.length) return;
    html = '<span class="ppresets__tit">Armar con</span>';
    for (i = 0; i < ps.length; i++)
      html += '<button type="button" class="ppreset" data-plantilla="' + i + '">' +
                esc(ps[i].etiqueta) + '</button>';
    elPrecPlant.innerHTML = html;
  }

  function pintarFilasPrecio(filas) {
    var html = '', i;
    for (i = 0; i < filas.length; i++) html += filaPrecioHTML(filas[i].etiqueta, filas[i].valor);
    elPrecFilas.innerHTML = html;
    elPrecAgregar.disabled = filas.length >= CONFIG.maxCondiciones;
  }

  // Lo que arranca mostrando el cartel: las condiciones que ya tiene la ficha,
  // con su precio, estén cargadas a mano o salgan de la lista.
  function filasDeFicha(it) {
    var ts = tiposDe(it), out = [], i, v;
    for (i = 0; i < ts.length; i++) {
      v = it.precio[ts[i].id];
      out.push({ etiqueta: ts[i].etiqueta, valor: v == null ? '' : String(Math.round(v)) });
    }
    return out;
  }

  function filasEnPantalla() {
    var nodos = elPrecFilas.querySelectorAll('.pfila'), out = [], i;
    for (i = 0; i < nodos.length; i++)
      out.push({ etiqueta: txt(nodos[i].querySelector('.pfila__cond').value),
                 valor: txt(nodos[i].querySelector('.pfila__val').value) });
    return out;
  }

  function siguienteCondicion(filas) {
    var usadas = {}, i, lista = CONFIG.condicionesSugeridas || [];
    for (i = 0; i < filas.length; i++) usadas[norm(filas[i].etiqueta)] = 1;
    for (i = 0; i < lista.length; i++) if (!usadas[norm(lista[i])]) return lista[i];
    return '';
  }

  function abrirPrecio(it, nota) {
    PRECIO_IT = it;
    elPrecMedida.textContent = [it.marca, it.medida, it.diseno].filter(Boolean).join(' ');
    pintarFilasPrecio(filasDeFicha(it));
    elPrecQuitar.hidden = !it.manual;
    if (nota) notaPrecio(nota);
    else if (it.manual === 'local') {
      notaPrecio('Cargado en este equipo' + (it.manualFecha ? ' el ' + it.manualFecha : '') +
        ': por ahora lo ves solo vos. Tocá "Publicar para todos" para que lo vean todos los vendedores.');
    } else if (it.manual === 'publicado') {
      notaPrecio('Cargado a mano' + (it.manualFecha ? ' el ' + it.manualFecha : '') +
        ': lo ven todos los vendedores.');
    } else if (!tienePrecio(it)) {
      notaPrecio('Esta medida no está en ninguna lista. Escribí el precio de cada condición de ' +
        'pago: podés cambiarle el nombre (CONTADO, 0/60, 0/90…), sacar las que no uses con la × ' +
        'y agregar más abajo.');
    } else notaPrecio('Si cambiás un precio, esta medida deja de usar el de la lista y pasa a ' +
        'mostrar el que cargues. También podés cambiarle el nombre a cada condición o agregar otras.');
    elPrecCaja.hidden = false;
  }

  function cerrarPrecio() { elPrecCaja.hidden = true; PRECIO_IT = null; }

  function guardarPrecio() {
    var it = PRECIO_IT;
    if (!it) return;
    var crudas = filasEnPantalla(), i, et, vl;
    for (i = 0; i < crudas.length; i++) {
      et = txt(crudas[i].etiqueta); vl = txt(crudas[i].valor);
      if (et && !vl) { notaPrecio('Falta el precio de "' + et + '". Escribilo, o sacá esa condición con la ×.'); return; }
      if (!et && vl) { notaPrecio('Falta el nombre de la condición de pago de $ ' + vl + ' (CONTADO, 0/60...).'); return; }
      if (et && vl && aNumero(vl) === null) {
        notaPrecio('El precio de "' + et + '" no se entiende: escribí solo números, por ejemplo 118500.'); return;
      }
    }
    var filas = filasLimpias(crudas);
    if (!filas.length) { notaPrecio('Cargá al menos una condición de pago con su precio.'); return; }

    var cs = clavesDe(it);
    for (i = 1; i < cs.length; i++) delete PRECIOS_LOCALES[cs[i]];
    PRECIOS_LOCALES[cs[0]] = { filas: filas, fecha: hoyTexto(), ref: refDe(it) };
    var ok = guardarPreciosLocales();
    aplicarManuales(DATOS);
    pintarPendientes();
    render();
    abrirPrecio(it, ok
      ? 'Listo: la ficha ya muestra ' + (filas.length === 1 ? 'ese precio' : 'esos precios') +
        '. Por ahora los ves solo vos; tocá "Publicar para todos" para que los vean los demás.'
      : 'Listo, pero este navegador no deja guardarlos: se borran al cerrar la página. ' +
        'Publicalos para no perderlos.');
  }

  // Saca lo cargado a mano y la ficha vuelve a mostrar lo que diga la lista.
  // Si estaba publicado, queda anotado para que salga del archivo al publicar.
  function quitarPrecioManual() {
    var it = PRECIO_IT;
    if (!it) return;
    var cs = clavesDe(it), estaba = it.manual, i;
    for (i = 0; i < cs.length; i++) {
      delete PRECIOS_LOCALES[cs[i]];
      if (PRECIOS_PUBLICADOS[cs[i]] && PRECIOS_PUBLICADOS[cs[i]].filas.length)
        PRECIOS_LOCALES[cs[i]] = { filas: [], fecha: hoyTexto(), ref: refDe(it) };
    }
    guardarPreciosLocales();
    aplicarManuales(DATOS);
    pintarPendientes();
    render();
    abrirPrecio(it, estaba === 'publicado'
      ? 'Se sacó de esta ficha. Para que también se le saque al resto de los vendedores, ' +
        'tocá "Publicar para todos".'
      : 'Listo: la ficha vuelve a mostrar lo que diga la lista.');
  }

  function pintarPendientes() {
    if (!elPrecPend) return;
    var n = Object.keys(PRECIOS_LOCALES).length;
    var hay = Object.keys(preciosParaPublicar()).length;
    elPrecPend.innerHTML = n
      ? 'Tenés <strong>' + n + '</strong> ' + (n === 1 ? 'medida tocada' : 'medidas tocadas') +
        ' en este equipo, sin publicar.'
      : (hay ? 'Hay <strong>' + hay + '</strong> ' + (hay === 1 ? 'medida' : 'medidas') +
               ' con precio cargado a mano, ya publicadas.'
             : 'Todavía no hay precios cargados a mano.');
    if (elPubPrecios) elPubPrecios.disabled = !hay && !n;
    if (elBorrarPrecios) elBorrarPrecios.disabled = !n;
  }

  // Cambia los nombres de las condiciones sin perder los precios ya escritos
  elPrecPlant.addEventListener('click', function (ev) {
    var b = ev.target.closest('.ppreset[data-plantilla]');
    if (!b) return;
    var p = (CONFIG.plantillasDePrecio || [])[parseInt(b.getAttribute('data-plantilla'), 10)];
    if (!p) return;
    var viejas = filasEnPantalla(), nuevas = [], i;
    for (i = 0; i < p.condiciones.length && i < CONFIG.maxCondiciones; i++)
      nuevas.push({ etiqueta: p.condiciones[i], valor: viejas[i] ? viejas[i].valor : '' });
    pintarFilasPrecio(nuevas);
    notaPrecio('');
    elPrecFilas.querySelector('.pfila__val').focus();
  });

  elPrecAgregar.addEventListener('click', function () {
    var filas = filasEnPantalla();
    if (filas.length >= CONFIG.maxCondiciones) return;
    filas.push({ etiqueta: siguienteCondicion(filas), valor: '' });
    pintarFilasPrecio(filas);
    var conds = elPrecFilas.querySelectorAll('.pfila');
    if (conds.length) conds[conds.length - 1].querySelector('.pfila__val').focus();
  });

  elPrecFilas.addEventListener('click', function (ev) {
    var x = ev.target.closest('.pfila__x');
    if (!x) return;
    var fila = x.closest('.pfila'), filas = filasEnPantalla();
    var pos = Array.prototype.indexOf.call(elPrecFilas.querySelectorAll('.pfila'), fila);
    if (pos >= 0) filas.splice(pos, 1);
    if (!filas.length) filas.push({ etiqueta: siguienteCondicion([]), valor: '' });
    pintarFilasPrecio(filas);
  });

  elPrecFilas.addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter') { ev.preventDefault(); guardarPrecio(); }
  });

  elPrecGuardar.addEventListener('click', guardarPrecio);
  elPrecQuitar.addEventListener('click', quitarPrecioManual);

  // Si hay permiso de GitHub guardado, sube el archivo solo. Si no, baja el
  // archivo y abre GitHub para arrastrarlo, como siempre.
  function publicarTodo(decir, botones) {
    var i;
    if (!Object.keys(preciosParaPublicar()).length) {
      decir('No hay precios cargados a mano para publicar.');
      return;
    }
    if (!TOKEN_GH) {
      publicarPrecios();
      decir('Se bajó precios_manuales.csv y se abrió GitHub: arrastrá ese archivo y apretá ' +
            'Commit changes. Si tu navegador lo guardó como "precios_manuales (1).csv" subilo ' +
            'igual, que se acomoda solo. En uno o dos minutos lo ven todos.');
      return;
    }
    botones = botones || [];
    for (i = 0; i < botones.length; i++) if (botones[i]) botones[i].disabled = true;
    decir('Subiendo a GitHub…');
    subirPreciosGH().then(function (csv) {
      tomarComoPublicado(csv);
      for (i = 0; i < botones.length; i++) if (botones[i]) botones[i].disabled = false;
      decir('Listo: los precios ya están subidos. Vos los ves ahora mismo; a los vendedores ' +
            'les llegan en un minuto, cuando GitHub termina de publicar la página.');
    }, function (e) {
      for (i = 0; i < botones.length; i++) if (botones[i]) botones[i].disabled = false;
      decir((e && e.message ? e.message : 'No se pudo subir.') +
            ' Podés subirlo a mano con "Bajar el archivo", abajo de todo.');
    });
  }

  elPrecPublicar.addEventListener('click', function () {
    publicarTodo(notaPrecio, [elPrecPublicar]);
  });

  $('precioCerrar').addEventListener('click', cerrarPrecio);
  elPrecCaja.addEventListener('click', function (ev) { if (ev.target === elPrecCaja) cerrarPrecio(); });
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && !elPrecCaja.hidden) cerrarPrecio();
  });

  function decirEnPanel(t) { if (elPrecPend) elPrecPend.textContent = t; }

  if (elPubPrecios) elPubPrecios.addEventListener('click', function () {
    publicarTodo(decirEnPanel, [elPubPrecios, elPrecPublicar]);
  });

  // Siempre queda el camino de antes, por si GitHub no contesta
  if (elBajarPrecios) elBajarPrecios.addEventListener('click', function () {
    if (!publicarPrecios()) { decirEnPanel('No hay precios cargados a mano para publicar.'); return; }
    if (elPrecPend) elPrecPend.innerHTML = 'Se bajó <code>precios_manuales.csv</code> y se abrió ' +
      'GitHub: arrastrá ese archivo y apretá <strong>Commit changes</strong>. Si tu navegador lo ' +
      'guardó como <code>precios_manuales (1).csv</code>, subilo igual: se acomoda solo. ' +
      'Después recargá la página.';
  });

  /* ---------- permiso de GitHub ---------- */

  function pintarGH() {
    if (!elGhEstado) return;
    if (TOKEN_GH) {
      elGhEstado.innerHTML = '<strong>Conectado.</strong> El botón de arriba sube el archivo solo, ' +
        'sin bajar nada ni abrir GitHub.';
      elGhConectar.textContent = 'Cambiar el permiso';
      elGhOlvidar.hidden = false;
      if (elBajarPrecios) elBajarPrecios.hidden = false;
    } else {
      elGhEstado.innerHTML = 'Todavía <strong>no está conectado</strong>: al publicar se baja el ' +
        'archivo y se abre GitHub para arrastrarlo. Conectándolo, se sube solo.';
      elGhConectar.textContent = 'Conectar con GitHub';
      elGhOlvidar.hidden = true;
      if (elBajarPrecios) elBajarPrecios.hidden = true;
    }
    if (elGhNuevo) elGhNuevo.href = CONFIG.github.nuevoPermiso;
  }

  function notaGH(t, mal) {
    if (!elGhNota) return;
    elGhNota.textContent = t || '';
    elGhNota.hidden = !t;
    if (mal) elGhNota.classList.add('loader__nota--mal');
    else elGhNota.classList.remove('loader__nota--mal');
  }

  if (elGhConectar) elGhConectar.addEventListener('click', function () {
    elGhCaja.hidden = !elGhCaja.hidden;
    if (!elGhCaja.hidden) { elGhToken.value = ''; elGhToken.focus(); notaGH(''); }
  });

  if (elGhGuardar) elGhGuardar.addEventListener('click', function () {
    var t = txt(elGhToken.value);
    if (!t) { notaGH('Pegá el permiso que te dio GitHub.', true); return; }
    var antes = TOKEN_GH;
    TOKEN_GH = t;
    elGhGuardar.disabled = true;
    notaGH('Probando el permiso…');
    probarTokenGH().then(function () {
      elGhGuardar.disabled = false;
      var ok = guardarTokenGH(t);
      elGhToken.value = '';
      elGhCaja.hidden = true;
      pintarGH();
      notaGH(ok ? 'Listo, quedó conectado en este equipo. Ahora al publicar se sube solo.'
                : 'Anda, pero este navegador no lo deja guardar: vale hasta que cierres la página.');
    }, function (e) {
      elGhGuardar.disabled = false;
      TOKEN_GH = antes;
      notaGH(e && e.message ? e.message : 'No se pudo probar el permiso.', true);
    });
  });

  if (elGhToken) elGhToken.addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter') { ev.preventDefault(); elGhGuardar.click(); }
  });

  if (elGhOlvidar) elGhOlvidar.addEventListener('click', function () {
    if (!window.confirm('¿Olvidar el permiso de GitHub en este equipo? Después vas a publicar ' +
                        'bajando el archivo, como antes.')) return;
    guardarTokenGH('');
    pintarGH();
    notaGH('Listo, se borró de este equipo. Acordate de borrarlo también en GitHub si no lo vas a usar más.');
  });

  if (elBorrarPrecios) elBorrarPrecios.addEventListener('click', function () {
    if (!Object.keys(PRECIOS_LOCALES).length) return;
    if (!window.confirm('¿Borrar los precios que cargaste en este equipo y todavía no publicaste?')) return;
    PRECIOS_LOCALES = {};
    guardarPreciosLocales();
    aplicarManuales(DATOS);
    pintarPendientes();
    render();
  });

  /* ---------- candado: entrar y salir del modo administrador ---------- */

  function pintarAdmin() {
    if (ADMIN) document.body.classList.add('es-admin');
    else document.body.classList.remove('es-admin');
    if (elAdmChip) elAdmChip.hidden = !ADMIN;
  }

  function abrirAdmin() {
    if (ADMIN || !elAdmCaja) return;
    elAdmClave.value = '';
    elAdmNota.hidden = true;
    elAdmCaja.hidden = false;
    setTimeout(function () { elAdmClave.focus(); }, 50);
  }

  function cerrarAdmin() { if (elAdmCaja) elAdmCaja.hidden = true; }

  function entrarAdmin() {
    if (hashDeClave(elAdmClave.value) !== CONFIG.admin.hash) {
      elAdmNota.textContent = 'Esa no es la contraseña. Probá de nuevo.';
      elAdmNota.hidden = false;
      elAdmClave.select();
      return;
    }
    ADMIN = true;
    anotarAdmin(true);
    TOKEN_GH = leerTokenGH();
    pintarAdmin();
    pintarGH();
    pintarPendientes();
    render();
    cerrarAdmin();
  }

  function salirAdmin() {
    ADMIN = false;
    TOKEN_GH = '';                 // vuelve a leerse al entrar de nuevo
    anotarAdmin(false);
    pintarAdmin();
    render();
    if (elAdmLinea) elAdmLinea.hidden = true;
  }

  if (elAdmEntrar) {
    elAdmEntrar.addEventListener('click', entrarAdmin);
    elAdmClave.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter') { ev.preventDefault(); entrarAdmin(); }
    });
    $('adminCerrar').addEventListener('click', cerrarAdmin);
    elAdmCaja.addEventListener('click', function (ev) { if (ev.target === elAdmCaja) cerrarAdmin(); });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && !elAdmCaja.hidden) cerrarAdmin();
    });
  }
  if (elAdmSalir) elAdmSalir.addEventListener('click', salirAdmin);
  if (elAdmChip) elAdmChip.addEventListener('click', salirAdmin);

  // Cambiar la contraseña: la pagina no puede escribirse sola, asi que calcula
  // el hash nuevo y da la linea para pegar en assets/app.js.
  if (elAdmCambiar) elAdmCambiar.addEventListener('click', function () {
    var nueva = window.prompt('Contraseña nueva (anotala, no se puede recuperar):', '');
    if (nueva === null) return;
    nueva = txt(nueva);
    if (nueva.length < 4) {
      elAdmLinea.textContent = 'La contraseña tiene que tener al menos 4 caracteres.';
      elAdmLinea.hidden = false;
      return;
    }
    var linea = "hash: '" + hashDeClave(nueva) + "',";
    copiar(linea);
    elAdmLinea.innerHTML = 'Pegá esta línea en <code>assets/app.js</code>, dentro de ' +
      '<code>admin:</code>, en lugar de la que empieza con <code>hash:</code> ' +
      '(ya te quedó copiada):<br><br><code>' + esc(linea) + '</code><br><br>' +
      'Hasta que no subas ese cambio, sigue valiendo la contraseña de ahora. ' +
      'Cuando lo subas, todos los equipos vuelven a pedirla.';
    elAdmLinea.hidden = false;
  });

  // Como se entra sin que haya un boton a la vista: cinco toques en el logo,
  // o agregarle  #admin  a la direccion de la pagina.
  function esDireccionAdmin() {
    return /(^|[?&#])admin(=|&|$)/i.test(location.hash + location.search);
  }
  window.addEventListener('hashchange', function () { if (esDireccionAdmin()) abrirAdmin(); });

  var GOLPES = 0, GOLPE_MS = 0;
  var elLogo = document.querySelector('.brandmark');
  if (elLogo) elLogo.addEventListener('click', function () {
    var ahora = Date.now();
    GOLPES = (ahora - GOLPE_MS < 1200) ? GOLPES + 1 : 1;
    GOLPE_MS = ahora;
    if (GOLPES >= 5) { GOLPES = 0; abrirAdmin(); }
  });

  /* ---------- eventos ---------- */

  elQ.addEventListener('input', render);
  elOnly.addEventListener('click', function () {
    SOLO_STOCK = !SOLO_STOCK;
    elOnly.setAttribute('aria-pressed', SOLO_STOCK ? 'true' : 'false');
    render();
  });
  elSort.addEventListener('change', render);
  elClear.addEventListener('click', function () { elQ.value = ''; elQ.focus(); render(); });

  elBrands.addEventListener('click', function (ev) {
    var b = ev.target.closest('.chip');
    if (!b) return;
    var m = b.getAttribute('data-marca') || '';
    MARCA_SEL = (MARCA_SEL === m) ? '' : m;
    pintarChips();
    render();
  });

  elRes.addEventListener('click', function (ev) {
    var botonPrecio = ev.target.closest('.editarp[data-editar]');
    if (botonPrecio) {
      var aEditar = ULTIMO_RENDER[parseInt(botonPrecio.getAttribute('data-editar'), 10)];
      if (aEditar) abrirPrecio(aEditar);
      return;
    }

    var botonFoto = ev.target.closest('.foto[data-foto]');
    if (botonFoto) {
      var deFoto = ULTIMO_RENDER[parseInt(botonFoto.getAttribute('data-i'), 10)];
      if (!deFoto) return;
      if (botonFoto.getAttribute('data-foto') === 'agregar') pedirFoto(deFoto);
      else abrirFoto(deFoto);
      return;
    }

    var chip = ev.target.closest('.desc[data-desc]');
    if (chip) {
      var elegido = ULTIMO_RENDER[parseInt(chip.getAttribute('data-i'), 10)];
      if (!elegido) return;
      elegido.desc = chip.getAttribute('data-desc');
      var ficha = chip.closest('.card'), todos = ficha.querySelectorAll('.desc'), k;
      for (k = 0; k < todos.length; k++)
        todos[k].setAttribute('aria-pressed', todos[k].getAttribute('data-desc') === elegido.desc ? 'true' : 'false');
      tiposDe(elegido).forEach(function (tp) {
        var bloque = ficha.querySelector('.precio--' + tp.id);
        if (!bloque || bloque.classList.contains('precio--sin')) return;
        bloque.querySelector('.precio__tag').innerHTML =
          etiquetaPrecio(elegido, tp.id) + (CONFIG.whatsapp ? ICONO_WA : ICONO_COPIAR);
        bloque.querySelector('.precio__valor').textContent =
          fmtPesos(conDescuento(elegido.precio[tp.id], elegido.desc));
        if (CONFIG.whatsapp && bloque.tagName === 'A')
          bloque.href = linkWhatsapp(textoParaCopiar(elegido, tp.id));
      });
      return;
    }

    var b = ev.target.closest('.precio[data-precio]');
    if (!b) return;
    var it = ULTIMO_RENDER[parseInt(b.getAttribute('data-i'), 10)];
    if (!it) return;
    var tipo = b.getAttribute('data-precio');
    if (it.precio[tipo] == null) return;
    var texto = textoParaCopiar(it, tipo);

    if (CONFIG.whatsapp && fotoDe(it)) {       // hay foto: primero preguntamos
      ev.preventDefault();
      abrirEnvio(it, tipo);
      return;
    }

    var avisar = function () {
      var tag = b.querySelector('.precio__tag');
      if (!tag || b.classList.contains('precio--ok')) return;
      var antes = tag.innerHTML;
      b.classList.add('precio--ok');
      tag.innerHTML = CONFIG.whatsapp ? '\u2713 COPIADO' : '\u2713 COPIADO';
      setTimeout(function () { tag.innerHTML = antes; b.classList.remove('precio--ok'); }, 1500);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(texto).then(avisar, function () { copiarViejo(texto, avisar); });
    } else copiarViejo(texto, avisar);
  });

  function copiar(texto, ok) {
    ok = ok || function () {};
    if (navigator.clipboard && navigator.clipboard.writeText)
      navigator.clipboard.writeText(texto).then(ok, function () { copiarViejo(texto, ok); });
    else copiarViejo(texto, ok);
  }

  function copiarViejo(texto, ok) {
    var ta = document.createElement('textarea');
    ta.value = texto; ta.setAttribute('readonly', '');
    ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); ok(); } catch (e) { /* nada */ }
    document.body.removeChild(ta);
  }

  elLocal.addEventListener('change', function (ev) {
    if (ev.target.files && ev.target.files[0]) leerLocal(ev.target.files[0]);
  });

  $('volver').addEventListener('click', function () {
    elLocal.value = '';
    elPrueba.hidden = true;
    elUpd.textContent = 'Cargando…';
    cargar();
  });

  // el boton de subir apunta a la carpeta data del repositorio
  elSubir.href = elSubirPrecios.href =
    'https://github.com/' + CONFIG.repo + '/upload/' + CONFIG.rama + '/data';

  // Los precios cargados en este equipo se leen antes de pintar nada
  ADMIN = leerAdminGuardado();
  if (ADMIN) TOKEN_GH = leerTokenGH();
  pintarAdmin();
  pintarGH();
  if (!ADMIN && esDireccionAdmin()) abrirAdmin();
  cargarPreciosLocales();
  pintarPendientes();
  pintarPlantillas();

  // Las fotos guardadas en este equipo se leen en paralelo con el stock
  cargarFotosLocales().then(function () { if (DATOS.length) render(); });
  cargar();
})();
