#!/usr/bin/env python3
"""Parte data/stock.xlsx (todas las marcas juntas) en un archivo por marca.

La pagina lee data/stock_goodyear.xlsx, data/stock_sportrak.xlsx,
data/stock_roadking.xlsx y data/stock_keter.xlsx. Si se sube el reporte combinado, este script lo
separa y borra el combinado, asi nunca hay dos archivos peleando por la misma
marca. Si no se puede reconocer la marca de alguna hoja no toca nada: la
pagina sigue leyendo stock.xlsx como antes.
"""
import os
import sys

from openpyxl import Workbook, load_workbook

COMBINADO = os.path.join('data', 'stock.xlsx')
DESTINO = {
    'GOODYEAR': os.path.join('data', 'stock_goodyear.xlsx'),
    'SPORTRAK': os.path.join('data', 'stock_sportrak.xlsx'),
    'ROADKING': os.path.join('data', 'stock_roadking.xlsx'),
    'KETER': os.path.join('data', 'stock_keter.xlsx'),
}
# Como aparece la marca en el nombre de la hoja o en las celdas
ALIAS = {
    'GOODYEAR': ('GOODYEAR', 'GY', 'GDY', 'KELLY'),
    'SPORTRAK': ('SPORTRAK', 'SPORTRACK', 'SP'),
    'ROADKING': ('ROADKING', 'ROADKNING', 'RK'),
    'KETER': ('KETER', 'HYPERTRAX', 'KT'),
}


def limpio(v):
    return ''.join(c for c in str(v or '').upper() if c.isalnum())


def marca_por_nombre(titulo):
    t = limpio(titulo)
    for marca, alias in ALIAS.items():
        for a in alias:
            if t == a or a in t and len(a) > 2:
                return marca
    return ''


def marca_por_celdas(filas):
    """Cuenta en cuantas filas aparece cada marca y se queda con la que manda."""
    cuenta = dict.fromkeys(ALIAS, 0)
    for fila in filas:
        texto = ' '.join(str(c) for c in fila if c is not None).upper()
        for marca, alias in ALIAS.items():
            if any(a in texto for a in alias if len(a) > 2):
                cuenta[marca] += 1
    mejor = max(cuenta, key=lambda m: cuenta[m])
    total = sum(cuenta.values())
    # Tiene que ser clara: al menos 5 filas y el 80% de las que dicen una marca
    if cuenta[mejor] >= 5 and cuenta[mejor] >= 0.8 * total:
        return mejor
    return ''


def main():
    if not os.path.exists(COMBINADO):
        print('No hay data/stock.xlsx, no hay nada que separar.')
        return 0

    wb = load_workbook(COMBINADO, data_only=True, read_only=True)
    hojas = []
    for hoja in wb.worksheets:
        titulo = hoja.title
        if titulo.startswith('_'):
            print('  hoja %s: auxiliar, se saltea' % titulo)
            continue
        filas = [list(f) for f in hoja.iter_rows(values_only=True)]
        filas = [f for f in filas if any(c not in (None, '') for c in f)]
        if not filas:
            print('  hoja %s: vacia, se saltea' % titulo)
            continue
        marca = marca_por_nombre(titulo) or marca_por_celdas(filas)
        if not marca:
            print('NO SE SEPARA: no se reconoce la marca de la hoja "%s".' % titulo)
            return 0
        hojas.append((marca, titulo, filas))

    if not hojas:
        print('NO SE SEPARA: stock.xlsx no tiene hojas con datos.')
        return 0

    marcas = [m for m, _, _ in hojas]
    if len(set(marcas)) != len(marcas):
        print('NO SE SEPARA: dos hojas dan la misma marca (%s).' % ', '.join(marcas))
        return 0

    for marca, titulo, filas in hojas:
        out = Workbook()
        ws = out.active
        ws.title = marca[:31]
        for fila in filas:
            ws.append(list(fila))
        out.save(DESTINO[marca])
        print('  hoja %s -> %s (%d filas)' % (titulo, DESTINO[marca], len(filas)))

    wb.close()
    os.remove(COMBINADO)
    print('Listo: se borro data/stock.xlsx porque ya quedo separado por marca.')
    return 0


if __name__ == '__main__':
    sys.exit(main())
