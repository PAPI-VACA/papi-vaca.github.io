"""Junta los trozos de OpenStreetMap y prepara la red de calles de Bonao.

Datos © colaboradores de OpenStreetMap (ODbL). Coordenadas: metros al este y
al norte del Parque Duarte (el juego usa x = -este, z = norte).
"""
import glob, json, math, sys
LAT0, LON0 = 18.9418, -70.4113
KX, KZ = 111320 * math.cos(math.radians(LAT0)), 110540
CALLES = ('motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street', 'motorway_link', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link')


def junta(carpeta):
    nodes, ways = {}, {}
    for f in glob.glob(carpeta + '/t_*.json'):
        for e in json.load(open(f, encoding='utf-8'))['elements']:
            if e['type'] == 'node':
                nodes[e['id']] = e
            elif e['type'] == 'way':
                ways[e['id']] = e
    return nodes, list(ways.values())


def en(n):
    return ((n['lon'] - LON0) * KX, (n['lat'] - LAT0) * KZ)
