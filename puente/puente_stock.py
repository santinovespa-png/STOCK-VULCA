#!/usr/bin/env python3
"""Puente STOCK VULCA: lee el stock del sistema (SQL Server) y lo manda a la
pagina en vivo (Supabase).

Solo LEE la base del sistema: nunca escribe ni modifica nada en ella.

Uso (desde la carpeta del puente):
    python puente_stock.py explorar [valor]  busca en la base donde esta el stock
    python puente_stock.py probar            corre la consulta y muestra lo que mandaria
    python puente_stock.py generar-clave     crea la clave del puente
    python puente_stock.py una-vez           lee y manda una sola vez
    python puente_stock.py                   queda andando (lo usa la tarea programada)
"""
import configparser
import datetime as dt
import decimal
import hashlib
import json
import logging
import logging.handlers
import os
import secrets
import socket
import sys
import time
import unicodedata
import urllib.error
import urllib.request

CARPETA = os.path.dirname(os.path.abspath(__file__))
CONFIG_INI = os.path.join(CARPETA, 'config.ini')
LOG = os.path.join(CARPETA, 'puente.log')
DETENER = os.path.join(CARPETA, 'DETENER')
PUERTO_UNICO = 47631          # para que no corran dos puentes a la vez

log = logging.getLogger('puente')


# ----------------------------------------------------------------- config

class ErrorConfig(Exception):
    pass


def leer_config(ruta=CONFIG_INI):
    if not os.path.exists(ruta):
        raise ErrorConfig('No existe %s. Copia config.ejemplo.ini como config.ini y completalo.' % ruta)
    cp = configparser.ConfigParser(interpolation=None)
    cp.optionxform = str           # respeta mayusculas en [marcas]
    with open(ruta, encoding='utf-8-sig') as f:
        cp.read_file(f)

    def dato(seccion, clave, defecto=None):
        v = cp.get(seccion, clave, fallback=defecto)
        return v.strip() if isinstance(v, str) else v

    cfg = {
        'conexion': dato('sqlserver', 'conexion', ''),
        'consulta': dato('sqlserver', 'consulta', ''),
        'url': (dato('supabase', 'url', '') or '').rstrip('/'),
        'clave_publica': dato('supabase', 'clave_publica', ''),
        'clave_puente': dato('supabase', 'clave_puente', ''),
        'intervalo': max(5, int(dato('puente', 'intervalo_segundos', '20'))),
        'latido': max(1, int(dato('puente', 'latido_minutos', '2'))),
        'solo_conocidas': (dato('puente', 'solo_marcas_conocidas', 'si') or 'si').lower()
                          in ('si', 'sí', 'yes', 'true', '1'),
        'marcas': {},
    }
    if cp.has_section('marcas'):
        for marca, alias in cp.items('marcas'):
            lista = [a.strip() for a in alias.split(',') if a.strip()]
            cfg['marcas'][marca.strip().upper()] = [marca.strip()] + lista
    return cfg


def guardar_en_config(seccion, clave, valor, ruta=CONFIG_INI):
    """Escribe un valor en config.ini sin perder los comentarios del archivo."""
    with open(ruta, encoding='utf-8-sig') as f:
        lineas = f.read().splitlines()
    en_seccion, hecho = False, False
    for i, linea in enumerate(lineas):
        s = linea.strip()
        if s.startswith('[') and s.endswith(']'):
            if en_seccion and not hecho:
                lineas.insert(i, '%s = %s' % (clave, valor))
                hecho = True
                break
            en_seccion = s[1:-1].strip().lower() == seccion
            continue
        if en_seccion and '=' in s and s.split('=', 1)[0].strip() == clave:
            lineas[i] = '%s = %s' % (clave, valor)
            hecho = True
            break
    if not hecho:
        if not en_seccion:
            lineas += ['', '[%s]' % seccion]
        lineas.append('%s = %s' % (clave, valor))
    with open(ruta, 'w', encoding='utf-8') as f:
        f.write('\n'.join(lineas) + '\n')


# ----------------------------------------------------------------- texto

def clave_texto(v):
    """Mayusculas, sin acentos, solo letras y numeros: 'Good Year' -> 'GOODYEAR'."""
    s = unicodedata.normalize('NFD', str(v or '').upper())
    return ''.join(c for c in s if c.isalnum() and not unicodedata.combining(c))


def marca_de(marca, articulo, marcas):
    """Lleva la marca del sistema a la que usa la pagina (KELLY -> GOODYEAR)."""
    for fuente in (marca, articulo):
        t = clave_texto(fuente)
        if not t:
            continue
        for nombre, alias in marcas.items():
            for a in alias:
                ka = clave_texto(a)
                if ka and (t == ka or (len(ka) >= 4 and ka in t)):
                    return nombre
    return ''


def a_codigo(v):
    if v is None:
        return ''
    if isinstance(v, float) and v.is_integer():
        v = int(v)
    if isinstance(v, decimal.Decimal) and v == v.to_integral_value():
        v = int(v)
    return str(v).strip()


def a_numero(v):
    if v is None or v == '':
        return None
    try:
        d = decimal.Decimal(str(v).strip().replace(',', '.'))
    except decimal.InvalidOperation:
        return None
    return int(d) if d == d.to_integral_value() else float(d)


# ----------------------------------------------------------------- SQL Server

def conectar(conexion):
    if conexion.startswith('sqlite:'):           # solo para las pruebas automaticas
        import sqlite3
        return sqlite3.connect(conexion[len('sqlite:'):])
    try:
        import pyodbc
    except ImportError:
        raise ErrorConfig('Falta pyodbc. Corre instalar.bat (o: py -m pip install pyodbc).')
    # autocommit + READ UNCOMMITTED: el puente nunca bloquea una tabla ni hace
    # esperar a quien esta facturando. Si justo lee una factura a medio grabar,
    # la vuelta siguiente (20 s despues) lo corrige.
    conn = pyodbc.connect(conexion, timeout=15, autocommit=True)
    conn.execute('SET TRANSACTION ISOLATION LEVEL READ UNCOMMITTED')
    conn.timeout = 60          # ninguna consulta del puente puede quedar colgada
    return conn


def leer_filas(conn, consulta):
    cur = conn.cursor()
    cur.execute(consulta)
    columnas = [clave_texto(c[0]) for c in cur.description]
    filas = cur.fetchall()
    cur.close()
    return columnas, filas


def armar_stock(columnas, filas, cfg):
    """Devuelve (lista para mandar, resumen). Suma las filas del mismo articulo
    (por si el sistema trae una fila por deposito). Un articulo es codigo +
    descripcion: en los reportes hay codigos repetidos entre marcas."""
    def idx(*nombres):
        for n in nombres:
            if n in columnas:
                return columnas.index(n)
        return None

    i_cod = idx('CODIGO', 'COD', 'IDARTICULO', 'CODARTICULO')
    i_art = idx('ARTICULO', 'DENOMINACION', 'DESCRIPCION', 'DETALLE', 'PRODUCTO')
    i_stk = idx('STOCK', 'TOTAL', 'CANTIDAD', 'EXISTENCIA', 'SALDO', 'UNIDADES')
    i_mar = idx('MARCA', 'FABRICANTE')
    i_prv = idx('CODIGOPROVEE', 'CODPROVEE', 'CODIGOPROVEEDOR')
    faltan = [n for n, i in (('codigo', i_cod), ('articulo', i_art), ('stock', i_stk)) if i is None]
    if faltan:
        raise ErrorConfig('La consulta no devuelve las columnas: %s. Usa "AS codigo", "AS articulo", '
                          '"AS stock" y "AS marca" en el SELECT. Columnas que vinieron: %s'
                          % (', '.join(faltan), ', '.join(columnas)))

    por_codigo, orden = {}, []
    resumen = {'filas_sistema': len(filas), 'sin_codigo': 0, 'sin_marca': {}, 'por_marca': {}}
    for f in filas:
        cod = a_codigo(f[i_cod])
        if not cod:
            resumen['sin_codigo'] += 1
            continue
        articulo = ' '.join(str(f[i_art] or '').split())
        marca_sis = f[i_mar] if i_mar is not None else ''
        marca = marca_de(marca_sis, articulo, cfg['marcas'])
        if not marca:
            nombre = str(marca_sis or '(sin marca)').strip() or '(sin marca)'
            resumen['sin_marca'][nombre] = resumen['sin_marca'].get(nombre, 0) + 1
            if cfg['solo_conocidas']:
                continue
            marca = clave_texto(marca_sis) or '-'
        stock = a_numero(f[i_stk])
        if stock is None:
            stock = 0              # cantidad vacia en el sistema = sin stock
        clave = (cod, articulo)
        if clave in por_codigo:
            previo = por_codigo[clave]
            previo['stock'] += stock
            continue
        fila = {'codigo': cod, 'marca': marca, 'articulo': articulo, 'stock': stock,
                'codigo_provee': a_codigo(f[i_prv]) if i_prv is not None else None}
        por_codigo[clave] = fila
        orden.append(clave)

    salida = [por_codigo[c] for c in orden]
    for fila in salida:
        if isinstance(fila['stock'], float) and fila['stock'].is_integer():
            fila['stock'] = int(fila['stock'])
        resumen['por_marca'][fila['marca']] = resumen['por_marca'].get(fila['marca'], 0) + 1
    return salida, resumen


def huella(filas):
    texto = json.dumps(sorted(filas, key=lambda x: (x['codigo'], x['articulo'])),
                       sort_keys=True, ensure_ascii=False)
    return hashlib.sha256(texto.encode('utf-8')).hexdigest()


# ----------------------------------------------------------------- Supabase

class ErrorSupabase(Exception):
    pass


def llamar(cfg, funcion, datos):
    if not cfg['url'] or not cfg['clave_publica']:
        raise ErrorConfig('Falta completar [supabase] url y clave_publica en config.ini.')
    req = urllib.request.Request(
        cfg['url'] + '/rest/v1/rpc/' + funcion,
        data=json.dumps(datos, ensure_ascii=False).encode('utf-8'),
        headers={'apikey': cfg['clave_publica'],
                 'Content-Type': 'application/json; charset=utf-8',
                 'Accept': 'application/json'},
        method='POST')
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return json.loads(r.read().decode('utf-8') or 'null')
    except urllib.error.HTTPError as e:
        cuerpo = e.read().decode('utf-8', 'replace')
        try:
            cuerpo = json.loads(cuerpo).get('message', cuerpo)
        except Exception:
            pass
        raise ErrorSupabase('Supabase respondio %s: %s' % (e.code, cuerpo))
    except urllib.error.URLError as e:
        raise ErrorSupabase('No hay conexion con Supabase: %s' % e.reason)


def subir(cfg, filas):
    if not cfg['clave_puente']:
        raise ErrorConfig('Falta la clave del puente: corre "python puente_stock.py generar-clave".')
    return llamar(cfg, 'stock_subir', {'clave': cfg['clave_puente'], 'filas': filas})


# ----------------------------------------------------------------- comandos

def ciclo(cfg, estado):
    """Una vuelta: lee el sistema y manda si cambio algo (o un latido)."""
    if estado.get('conn') is None:
        estado['conn'] = conectar(cfg['conexion'])
    try:
        columnas, crudas = leer_filas(estado['conn'], cfg['consulta'])
    except Exception:
        try:
            estado['conn'].close()
        except Exception:
            pass
        estado['conn'] = None
        raise
    filas, resumen = armar_stock(columnas, crudas, cfg)
    if not filas:
        raise ErrorConfig('La consulta no devolvio ningun articulo de las marcas configuradas: '
                          'no se manda nada para no vaciar la pagina.')
    h = huella(filas)
    ahora = time.time()
    if h != estado.get('huella'):
        r = subir(cfg, filas)
        estado['huella'] = h
        estado['ultimo_envio'] = ahora
        log.info('Stock enviado: %d articulos, %s cambiaron, %s ya no estan (version %s)',
                 len(filas), r.get('cambios'), r.get('borrados'), r.get('version'))
    elif ahora - estado.get('ultimo_envio', 0) >= cfg['latido'] * 60:
        subir(cfg, None)
        estado['ultimo_envio'] = ahora
        log.debug('Latido enviado (sin cambios)')
    return resumen


def cmd_andar(cfg, una_vez=False):
    candado = None
    if not una_vez:
        candado = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        try:
            candado.bind(('127.0.0.1', PUERTO_UNICO))
        except OSError:
            log.info('Ya hay un puente andando en esta PC: este se cierra.')
            return 0
        if os.path.exists(DETENER):
            os.remove(DETENER)
        log.info('Puente iniciado: lee el sistema cada %d segundos.', cfg['intervalo'])

    estado, errores_seguidos = {}, 0
    while True:
        try:
            ciclo(cfg, estado)
            if errores_seguidos:
                log.info('Se recupero la conexion.')
            errores_seguidos = 0
        except ErrorConfig as e:
            log.error('%s', e)
            if una_vez:
                return 1
            errores_seguidos += 1
        except Exception as e:                       # SQL caido, sin internet, etc.
            errores_seguidos += 1
            if errores_seguidos <= 3 or errores_seguidos % 30 == 0:
                log.warning('No se pudo actualizar (%d seguidos): %s', errores_seguidos, e)
            if una_vez:
                return 1
        if una_vez:
            return 0
        # Si hay error, espera un poco mas (hasta 5 minutos) para no insistir de mas
        espera = cfg['intervalo'] if not errores_seguidos else min(300, cfg['intervalo'] * (1 + errores_seguidos))
        fin = time.time() + espera
        while time.time() < fin:
            if os.path.exists(DETENER):
                log.info('Se encontro el archivo DETENER: el puente se cierra.')
                return 0
            time.sleep(1)


def cmd_probar(cfg):
    print('Conectando a SQL Server...')
    conn = conectar(cfg['conexion'])
    print('Conectado. Corriendo la consulta...')
    t = time.time()
    columnas, crudas = leer_filas(conn, cfg['consulta'])
    print('La consulta tardo %.2f s y devolvio %d filas.' % (time.time() - t, len(crudas)))
    print('Columnas: %s' % ', '.join(columnas))
    filas, resumen = armar_stock(columnas, crudas, cfg)
    print('\nArticulos que se mandarian a la pagina: %d' % len(filas))
    for m, n in sorted(resumen['por_marca'].items()):
        print('   %-10s %d' % (m, n))
    if resumen['sin_codigo']:
        print('Filas sin codigo (se saltean): %d' % resumen['sin_codigo'])
    if resumen['sin_marca']:
        accion = 'NO se mandan' if cfg['solo_conocidas'] else 'se mandan igual'
        print('Marcas que no estan en [marcas] (%s):' % accion)
        for m, n in sorted(resumen['sin_marca'].items(), key=lambda x: -x[1])[:20]:
            print('   %-25s %d' % (m, n))
    print('\nPrimeros 15:')
    for f in filas[:15]:
        print('   %-10s %-9s %-45s %s' % (f['codigo'], f['marca'], f['articulo'][:45], f['stock']))
    print('\nNo se mando nada. Si esta bien, segui con: python puente_stock.py una-vez')
    return 0


def cmd_generar_clave():
    clave = secrets.token_urlsafe(32)
    if os.path.exists(CONFIG_INI):
        guardar_en_config('supabase', 'clave_puente', clave)
        print('Clave guardada en config.ini.')
    print('\nPega esta clave en el script de Supabase, en la ultima linea, en lugar de\n'
          'PEGAR-AQUI-LA-CLAVE-DEL-PUENTE, y corre el script:\n')
    print('    ' + clave + '\n')
    print('No la compartas: con ella se puede cambiar el stock que ve la pagina.')
    return 0


def cmd_explorar(cfg, buscar=None):
    """Ayuda a encontrar la tabla del stock. Solo hace SELECT."""
    salida = []

    def p(*a):
        linea = ' '.join(str(x) for x in a)
        print(linea)
        salida.append(linea)

    try:
        import pyodbc
        p('Drivers ODBC instalados:', ', '.join(pyodbc.drivers()) or '(ninguno)')
        dsn = pyodbc.dataSources()
        p('Conexiones ODBC (DSN) de esta PC:')
        for k, v in sorted(dsn.items()):
            p('   %s -> %s' % (k, v))
    except ImportError:
        p('Falta pyodbc: corre instalar.bat')
        return 1

    if not cfg['conexion']:
        p('\nCompleta [sqlserver] conexion en config.ini y volve a correr explorar.')
        return 1
    conn = conectar(cfg['conexion'])
    cur = conn.cursor()
    cur.execute('SELECT @@SERVERNAME, DB_NAME(), SUSER_SNAME()')
    srv, base, usuario = cur.fetchone()
    p('\nConectado a %s, base %s, usuario %s' % (srv, base, usuario))
    cur.execute("SELECT name FROM sys.databases WHERE database_id > 4 ORDER BY name")
    p('Bases en el servidor:', ', '.join(r[0] for r in cur.fetchall()))

    cur.execute("""
        SELECT c.TABLE_SCHEMA, c.TABLE_NAME, c.COLUMN_NAME, c.DATA_TYPE
        FROM INFORMATION_SCHEMA.COLUMNS c
        JOIN INFORMATION_SCHEMA.TABLES t
          ON t.TABLE_SCHEMA = c.TABLE_SCHEMA AND t.TABLE_NAME = c.TABLE_NAME
        ORDER BY c.TABLE_SCHEMA, c.TABLE_NAME, c.ORDINAL_POSITION""")
    tablas = {}
    for esquema, tabla, col, tipo in cur.fetchall():
        tablas.setdefault((esquema, tabla), []).append((col, tipo))

    pistas = ('STOCK', 'EXIST', 'SALDO', 'CANT', 'DENOMIN', 'DESCRIP', 'MARCA', 'ARTIC', 'DEPOSIT')
    puntaje = []
    for (esquema, tabla), cols in tablas.items():
        n = sum(1 for c, _ in cols for pz in pistas if pz in clave_texto(c))
        n += sum(3 for pz in ('STOCK', 'ARTIC', 'EXIST') if pz in clave_texto(tabla))
        if n:
            puntaje.append((n, esquema, tabla, cols))
    puntaje.sort(key=lambda x: -x[0])

    p('\nTablas y vistas que parecen tener el stock (las mas probables primero):')
    for n, esquema, tabla, cols in puntaje[:20]:
        try:
            cur.execute('SELECT COUNT(*) FROM [%s].[%s]' % (esquema, tabla))
            filas = cur.fetchone()[0]
        except Exception:
            filas = '?'
        p('\n  [%s].[%s]  (%s filas)' % (esquema, tabla, filas))
        p('     columnas: ' + ', '.join('%s (%s)' % c for c in cols))

    if buscar:
        p('\nBuscando "%s" en todas las tablas (puede tardar unos minutos)...' % buscar)
        es_num = buscar.isdigit()
        tipos_num = ('int', 'bigint', 'numeric', 'decimal', 'smallint', 'float', 'real', 'money')
        tipos_txt = ('varchar', 'nvarchar', 'char', 'nchar', 'text', 'ntext')
        for (esquema, tabla), cols in tablas.items():
            for col, tipo in cols:
                if tipo in tipos_num and es_num:
                    sql, val = 'SELECT TOP 1 1 FROM [%s].[%s] WHERE [%s] = ?' % (esquema, tabla, col), int(buscar)
                elif tipo in tipos_txt:
                    sql, val = ('SELECT TOP 1 1 FROM [%s].[%s] WHERE CAST([%s] AS nvarchar(4000)) LIKE ?'
                                % (esquema, tabla, col)), '%' + buscar + '%'
                else:
                    continue
                try:
                    cur.execute(sql, val)
                    if cur.fetchone():
                        p('   ENCONTRADO en [%s].[%s].[%s]' % (esquema, tabla, col))
                except Exception:
                    pass

    archivo = os.path.join(CARPETA, 'explorar_resultado.txt')
    with open(archivo, 'w', encoding='utf-8') as f:
        f.write('\n'.join(salida) + '\n')
    print('\nQuedo guardado en %s' % archivo)
    return 0


# ----------------------------------------------------------------- main

def preparar_log(consola=True):
    log.setLevel(logging.INFO)
    fmt = logging.Formatter('%(asctime)s %(levelname)s %(message)s', '%Y-%m-%d %H:%M:%S')
    h = logging.handlers.RotatingFileHandler(LOG, maxBytes=1_000_000, backupCount=3, encoding='utf-8')
    h.setFormatter(fmt)
    log.addHandler(h)
    if consola and sys.stdout is not None:
        c = logging.StreamHandler(sys.stdout)
        c.setFormatter(fmt)
        log.addHandler(c)


def main(argv):
    cmd = argv[1].lower() if len(argv) > 1 else 'andar'
    if cmd in ('-h', '--help', 'ayuda'):
        print(__doc__)
        return 0
    if cmd == 'generar-clave':
        return cmd_generar_clave()
    preparar_log(consola=cmd != 'andar' or sys.stdout is not None)
    try:
        cfg = leer_config()
        if cmd == 'explorar':
            return cmd_explorar(cfg, argv[2] if len(argv) > 2 else None)
        if not cfg['consulta']:
            raise ErrorConfig('Falta [sqlserver] consulta en config.ini.')
        if cmd == 'probar':
            return cmd_probar(cfg)
        if cmd == 'una-vez':
            return cmd_andar(cfg, una_vez=True)
        if cmd == 'andar':
            return cmd_andar(cfg)
        print(__doc__)
        return 2
    except ErrorConfig as e:
        log.error('%s', e)
        return 1


if __name__ == '__main__':
    sys.exit(main(sys.argv))
