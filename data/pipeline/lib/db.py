import os
from pathlib import Path

from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.engine import Engine

_ROOT = Path(__file__).resolve().parents[3]  # repo root
load_dotenv(_ROOT / ".env")


def get_engine() -> Engine:
    database_url = os.environ["DATABASE_URL"]
    return create_engine(database_url)
