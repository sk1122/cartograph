"""Normalize the UCDP GED bulk CSV into the canonical events table.

dataset_id = ucdp_ged. fatalities uses UCDP's "best" estimate.

Run: python normalize/ucdp_ged.py
"""

import math
import sys
from pathlib import Path

import geopandas as gpd
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from lib.db import get_engine
from lib.props import to_props_json

CSV_PATH = Path(__file__).resolve().parents[1] / "raw" / "ucdp_ged" / "GEDEvent_v26_1.csv"

PROP_COLS = [
    "type_of_violence",
    "conflict_name",
    "dyad_name",
    "country",
    "region",
    "adm_1",
    "adm_2",
    "where_description",
    "deaths_a",
    "deaths_b",
    "deaths_civilians",
    "deaths_unknown",
    "high",
    "low",
    "number_of_sources",
]


def to_pg_text_array(items: list) -> str | None:
    items = [i for i in items if i is not None and not (isinstance(i, float) and math.isnan(i))]
    if not items:
        return None
    escaped = [f'"{str(i).replace(chr(92), chr(92) * 2).replace(chr(34), chr(92) + chr(34))}"' for i in items]
    return "{" + ",".join(escaped) + "}"


def load_events() -> gpd.GeoDataFrame:
    df = pd.read_csv(CSV_PATH, low_memory=False)

    name = df["side_a"].fillna("Unknown") + " vs " + df["side_b"].fillna("Unknown")
    date = df["date_start"].str.slice(0, 10)
    actors = [to_pg_text_array([a, b]) for a, b in zip(df["side_a"], df["side_b"])]
    props = [to_props_json(r) for r in df[PROP_COLS].to_dict(orient="records")]
    geom = gpd.points_from_xy(df["longitude"], df["latitude"])

    out = gpd.GeoDataFrame(
        {
            "dataset_id": "ucdp_ged",
            "name": name,
            "date": date,
            "year": df["year"],
            "fatalities": df["best"],
            "actors": actors,
            "props": props,
            "geom": geom,
        },
        geometry="geom",
        crs="EPSG:4326",
    )
    return out


def main() -> None:
    engine = get_engine()
    events = load_events()
    print(f"events: writing {len(events)} ucdp_ged features")
    events.to_postgis("events", engine, if_exists="append", index=False, chunksize=50_000)


if __name__ == "__main__":
    main()
