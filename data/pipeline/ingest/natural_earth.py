"""Download raw Natural Earth shapefiles (CC0) into data/pipeline/raw/natural_earth/.

Run: python ingest/natural_earth.py
"""

import zipfile
from io import BytesIO
from pathlib import Path

import requests

RAW_DIR = Path(__file__).resolve().parents[1] / "raw" / "natural_earth"

SOURCES = {
    "ne_10m_admin_0_countries": "https://naciscdn.org/naturalearth/10m/cultural/ne_10m_admin_0_countries.zip",
    "ne_10m_rivers_lake_centerlines": "https://naciscdn.org/naturalearth/10m/physical/ne_10m_rivers_lake_centerlines.zip",
    "ne_10m_coastline": "https://naciscdn.org/naturalearth/10m/physical/ne_10m_coastline.zip",
}


def fetch(name: str, url: str) -> None:
    dest = RAW_DIR / name
    if dest.exists() and any(dest.iterdir()):
        print(f"skip {name}: already downloaded")
        return
    print(f"downloading {name} ...")
    resp = requests.get(url, timeout=60)
    resp.raise_for_status()
    dest.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(BytesIO(resp.content)) as zf:
        zf.extractall(dest)
    print(f"  -> {dest}")


def main() -> None:
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    for name, url in SOURCES.items():
        fetch(name, url)


if __name__ == "__main__":
    main()
