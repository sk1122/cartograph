"""Geometry coercion helpers.

The canonical tables pin each shape's column type (MultiPolygon / MultiLineString),
but source files mix singular and multi variants. Coerce on the way in so the
DB constraint never rejects a row.
"""

from shapely.geometry import MultiLineString, MultiPolygon
from shapely.validation import make_valid


def to_multipolygon(geom):
    geom = make_valid(geom)
    if geom.geom_type == "Polygon":
        return MultiPolygon([geom])
    if geom.geom_type == "MultiPolygon":
        return geom
    if geom.geom_type == "GeometryCollection":
        polys = [g for g in geom.geoms if g.geom_type in ("Polygon", "MultiPolygon")]
        if not polys:
            return None
        flat = []
        for g in polys:
            flat.extend(g.geoms if g.geom_type == "MultiPolygon" else [g])
        return MultiPolygon(flat)
    return None


def to_multilinestring(geom):
    if geom.geom_type == "LineString":
        return MultiLineString([geom])
    if geom.geom_type == "MultiLineString":
        return geom
    return None
