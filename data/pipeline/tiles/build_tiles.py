"""Build PMTiles archives from the exported GeoJSON: tippecanoe -> mbtiles -> pmtiles.

Requires `tippecanoe` and `pmtiles` on PATH (brew install tippecanoe pmtiles).

Run: python tiles/build_tiles.py
"""

import subprocess
from pathlib import Path

WORK_DIR = Path(__file__).resolve().parent / "work"
TILES_DIR = Path(__file__).resolve().parents[2] / "tiles"  # data/tiles/

DATASETS = ["natural_earth_admin0", "natural_earth_rivers", "natural_earth_coastline"]


def build(dataset_id: str) -> None:
    geojson = WORK_DIR / f"{dataset_id}.geojson"
    mbtiles = WORK_DIR / f"{dataset_id}.mbtiles"
    pmtiles_path = TILES_DIR / f"{dataset_id}.pmtiles"

    mbtiles.unlink(missing_ok=True)
    subprocess.run(
        [
            "tippecanoe",
            "-o", str(mbtiles),
            "-l", dataset_id,
            "-n", dataset_id,
            "-zg",
            "--drop-densest-as-needed",
            "--extend-zooms-if-still-dropping",
            "-f",
            str(geojson),
        ],
        check=True,
    )

    pmtiles_path.unlink(missing_ok=True)
    subprocess.run(["pmtiles", "convert", str(mbtiles), str(pmtiles_path)], check=True)
    print(f"{dataset_id}: -> {pmtiles_path}")


def main() -> None:
    TILES_DIR.mkdir(parents=True, exist_ok=True)
    for dataset_id in DATASETS:
        build(dataset_id)


if __name__ == "__main__":
    main()
