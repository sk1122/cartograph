"""Download the UCDP Georeferenced Event Dataset bulk CSV (CC-BY 4.0).

The live ucdpapi.pcr.uu.se API now requires a registered access token, so
Phase 0 uses UCDP's open bulk-download CSV instead (no auth required).
Source: https://ucdp.uu.se/downloads/index.html#ged_global

Run: python ingest/ucdp_ged.py
"""

import zipfile
from io import BytesIO
from pathlib import Path

import requests

RAW_DIR = Path(__file__).resolve().parents[1] / "raw" / "ucdp_ged"
URL = "https://ucdp.uu.se/downloads/ged/ged261-csv.zip"


def main() -> None:
    if RAW_DIR.exists() and any(RAW_DIR.glob("*.csv")):
        print("skip ucdp_ged: already downloaded")
        return
    print("downloading ucdp_ged ...")
    resp = requests.get(URL, timeout=120, headers={"User-Agent": "cartograph-pipeline/0.1"})
    resp.raise_for_status()
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(BytesIO(resp.content)) as zf:
        zf.extractall(RAW_DIR)
    print(f"  -> {RAW_DIR}")


if __name__ == "__main__":
    main()
