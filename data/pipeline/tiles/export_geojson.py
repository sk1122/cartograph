"""Export static natural_earth_* layers from PostGIS to GeoJSON for tippecanoe.

jsonb props are flattened onto each feature's top-level properties, since
tippecanoe/MapLibre style expressions operate on flat feature properties.

Run: python tiles/export_geojson.py
"""

import sys
from pathlib import Path

import geopandas as gpd

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from lib.db import get_engine

WORK_DIR = Path(__file__).resolve().parent / "work"

# (table, dataset_id) — the dataset_ids below are fixed constants we control,
# not user input, so plain string interpolation into SQL is safe here.
DATASETS = [
    ("regions", "natural_earth_admin0"),
    ("lines", "natural_earth_rivers"),
    ("lines", "natural_earth_coastline"),
]


def export(table: str, dataset_id: str) -> Path:
    engine = get_engine()
    sql = f"SELECT name, props, geom FROM {table} WHERE dataset_id = '{dataset_id}'"
    gdf = gpd.read_postgis(sql, engine, geom_col="geom")

    records = []
    for _, row in gdf.iterrows():
        props = dict(row["props"]) if isinstance(row["props"], dict) else {}
        props["name"] = row["name"]
        records.append(props)
    out = gpd.GeoDataFrame(records, geometry=gdf.geometry.values, crs=gdf.crs)

    WORK_DIR.mkdir(parents=True, exist_ok=True)
    dest = WORK_DIR / f"{dataset_id}.geojson"
    dest.unlink(missing_ok=True)
    out.to_file(dest, driver="GeoJSON")
    print(f"{dataset_id}: wrote {len(out)} features -> {dest}")
    return dest


def main() -> None:
    for table, dataset_id in DATASETS:
        export(table, dataset_id)


if __name__ == "__main__":
    main()
