"""Serialize a row's leftover attributes into a JSON string for a jsonb column.

geopandas.to_postgis's COPY fast path writes raw str(value) for object columns,
not json.dumps — a Python dict would land as its repr (single-quoted), which
Postgres's json parser rejects. Pre-serializing to a JSON string sidesteps that.
"""

import json
import math


def to_props_json(d: dict) -> str:
    clean = {}
    for k, v in d.items():
        if hasattr(v, "item"):  # numpy scalar -> native python
            v = v.item()
        if isinstance(v, float) and math.isnan(v):
            continue
        clean[k] = v
    return json.dumps(clean)
