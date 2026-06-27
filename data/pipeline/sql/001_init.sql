-- Cartograph canonical schema (Phase 0).
-- 12 messy source schemas collapse into these 4 shapes; the renderer only ever
-- needs to understand these tables, never the raw source formats.

CREATE EXTENSION IF NOT EXISTS postgis;

-- 1. Polygons that exist at a point in time (borders, empires, admin units)
CREATE TABLE regions (
  id          BIGSERIAL PRIMARY KEY,
  dataset_id  TEXT NOT NULL,
  name        TEXT NOT NULL,
  valid_from  INT,                  -- year; null = no lower bound
  valid_to    INT,                  -- year; null = present-day
  worldview   TEXT NOT NULL DEFAULT 'default'
              CHECK (worldview IN ('default', 'india', 'china')),
  props       JSONB NOT NULL DEFAULT '{}'::jsonb,
  geom        geometry(MultiPolygon, 4326) NOT NULL
);

CREATE INDEX regions_geom_idx ON regions USING GIST (geom);
CREATE INDEX regions_dataset_idx ON regions (dataset_id);
CREATE INDEX regions_temporal_idx ON regions (valid_from, valid_to);
CREATE INDEX regions_worldview_idx ON regions (worldview);

-- 2. Discrete events with a point and a date (battles, conflict events)
CREATE TABLE events (
  id          BIGSERIAL PRIMARY KEY,
  dataset_id  TEXT NOT NULL,
  name        TEXT,
  date        DATE,
  year        INT,
  fatalities  INT,
  actors      TEXT[],
  props       JSONB NOT NULL DEFAULT '{}'::jsonb,
  geom        geometry(Point, 4326) NOT NULL
);

CREATE INDEX events_geom_idx ON events USING GIST (geom);
CREATE INDEX events_dataset_idx ON events (dataset_id);
CREATE INDEX events_year_idx ON events (year);

-- 3. Linear features (rivers, plate boundaries, fault lines, routes)
CREATE TABLE lines (
  id          BIGSERIAL PRIMARY KEY,
  dataset_id  TEXT NOT NULL,
  name        TEXT,
  props       JSONB NOT NULL DEFAULT '{}'::jsonb,
  geom        geometry(MultiLineString, 4326) NOT NULL
);

CREATE INDEX lines_geom_idx ON lines USING GIST (geom);
CREATE INDEX lines_dataset_idx ON lines (dataset_id);

-- 4. Hex-binned scalar values (population density, etc.)
-- Resolution lives in dataset metadata (packages/catalog), not in this table.
CREATE TABLE hexes (
  h3          TEXT NOT NULL,
  dataset_id  TEXT NOT NULL,
  value       DOUBLE PRECISION,
  props       JSONB NOT NULL DEFAULT '{}'::jsonb,
  PRIMARY KEY (h3, dataset_id)
);

CREATE INDEX hexes_dataset_idx ON hexes (dataset_id);
