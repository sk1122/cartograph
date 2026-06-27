"""Normalize raw Natural Earth shapefiles into the canonical regions/lines tables.

admin0 countries  -> regions (dataset_id=natural_earth_admin0)
rivers            -> lines   (dataset_id=natural_earth_rivers)
coastline         -> lines   (dataset_id=natural_earth_coastline)

Present-day boundaries have no defined start/end, so valid_from/valid_to are
left null (per the regions schema: null = no bound / present-day).

Run: python normalize/natural_earth.py
"""

import sys
from pathlib import Path

import geopandas as gpd
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from lib.db import get_engine
from lib.geom import to_multilinestring, to_multipolygon
from lib.props import to_props_json

RAW_DIR = Path(__file__).resolve().parents[1] / "raw" / "natural_earth"

ADMIN0_PROP_COLS = [
    "ISO_A3",
    "CONTINENT",
    "SUBREGION",
    "POP_EST",
    "POP_YEAR",
    "GDP_MD",
    "ECONOMY",
    "INCOME_GRP",
    "TYPE",
]


def load_admin0() -> gpd.GeoDataFrame:
    gdf = gpd.read_file(RAW_DIR / "ne_10m_admin_0_countries")
    out = gpd.GeoDataFrame(
        {
            "dataset_id": "natural_earth_admin0",
            "name": gdf["NAME"],
            "valid_from": None,
            "valid_to": None,
            "worldview": "default",
            "props": [
                to_props_json(row.dropna().to_dict()) for _, row in gdf[ADMIN0_PROP_COLS].iterrows()
            ],
            "geom": gdf.geometry.apply(to_multipolygon),
        },
        geometry="geom",
        crs=gdf.crs,
    )
    return out.dropna(subset=["geom"])


def load_lines(dirname: str, dataset_id: str, name_col: str | None) -> gpd.GeoDataFrame:
    gdf = gpd.read_file(RAW_DIR / dirname)
    name = gdf[name_col] if name_col and name_col in gdf.columns else pd.Series([None] * len(gdf))
    keep_cols = [c for c in gdf.columns if c not in ("geometry", name_col)]
    out = gpd.GeoDataFrame(
        {
            "dataset_id": dataset_id,
            "name": name,
            "props": [to_props_json(row[keep_cols].dropna().to_dict()) for _, row in gdf.iterrows()],
            "geom": gdf.geometry.apply(to_multilinestring),
        },
        geometry="geom",
        crs=gdf.crs,
    )
    return out.dropna(subset=["geom"])


def main() -> None:
    engine = get_engine()

    admin0 = load_admin0()
    print(f"regions: writing {len(admin0)} natural_earth_admin0 features")
    admin0.to_postgis("regions", engine, if_exists="append", index=False)

    rivers = load_lines("ne_10m_rivers_lake_centerlines", "natural_earth_rivers", "name")
    print(f"lines: writing {len(rivers)} natural_earth_rivers features")
    rivers.to_postgis("lines", engine, if_exists="append", index=False)

    coastline = load_lines("ne_10m_coastline", "natural_earth_coastline", None)
    print(f"lines: writing {len(coastline)} natural_earth_coastline features")
    coastline.to_postgis("lines", engine, if_exists="append", index=False)


if __name__ == "__main__":
    main()
