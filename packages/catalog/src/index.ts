/**
 * The dataset catalog is the contract between the LLM and the data: the LLM
 * may only ever reference these ids, and only with filters/renders valid for
 * the dataset's shape. Add a row here only once the dataset is actually
 * ingested and queryable — this is never aspirational.
 */

export type DatasetShape = "regions" | "events" | "lines" | "hexes";

export const RENDER_TYPES = [
  "fill",
  "line",
  "points",
  "heatmap",
  "hexbin",
  "choropleth",
] as const;

export type RenderType = (typeof RENDER_TYPES)[number];

export type StyleHint = {
  render: RenderType;
  color?: string;
  palette?: string;
};

export type Dataset = {
  id: string;
  label: string;
  shape: DatasetShape;
  themes: string[];
  temporal: { from: number; to: number } | null;
  geographic: "global" | string[];
  defaultStyle: StyleHint;
  license: { spdx: string; commercial: boolean; attribution: string };
  worldviewSensitive: boolean;
  /** Whitelist of jsonb `props` keys layer.filter.where may reference. */
  filterableProps: string[];
};

export const CATALOG: Dataset[] = [
  {
    id: "natural_earth_admin0",
    label: "Country borders, present-day (Natural Earth)",
    shape: "regions",
    themes: ["political", "physical"],
    temporal: null,
    geographic: "global",
    defaultStyle: { render: "fill", palette: "categorical" },
    license: { spdx: "CC0-1.0", commercial: true, attribution: "Natural Earth" },
    worldviewSensitive: true,
    filterableProps: [
      "ISO_A3",
      "CONTINENT",
      "SUBREGION",
      "POP_EST",
      "POP_YEAR",
      "GDP_MD",
      "ECONOMY",
      "INCOME_GRP",
      "TYPE",
    ],
  },
  {
    id: "natural_earth_rivers",
    label: "Rivers and lake centerlines (Natural Earth)",
    shape: "lines",
    themes: ["physical"],
    temporal: null,
    geographic: "global",
    defaultStyle: { render: "line", color: "#4fb6e8" },
    license: { spdx: "CC0-1.0", commercial: true, attribution: "Natural Earth" },
    worldviewSensitive: false,
    filterableProps: ["name"],
  },
  {
    id: "natural_earth_coastline",
    label: "Coastline (Natural Earth)",
    shape: "lines",
    themes: ["physical"],
    temporal: null,
    geographic: "global",
    defaultStyle: { render: "line", color: "#98c1d9" },
    license: { spdx: "CC0-1.0", commercial: true, attribution: "Natural Earth" },
    worldviewSensitive: false,
    filterableProps: [],
  },
  {
    id: "ucdp_ged",
    label: "Armed conflict events, 1989-2025 (UCDP Georeferenced Event Dataset)",
    shape: "events",
    themes: ["conflict", "history"],
    temporal: { from: 1989, to: 2025 },
    geographic: "global",
    defaultStyle: { render: "points", palette: "sequential" },
    license: {
      spdx: "CC-BY-4.0",
      commercial: true,
      attribution: "Uppsala Conflict Data Program (UCDP), Department of Peace and Conflict Research, Uppsala University",
    },
    worldviewSensitive: false,
    filterableProps: [
      "type_of_violence",
      "country",
      "region",
      "conflict_name",
      "dyad_name",
    ],
  },
];

export const CATALOG_BY_ID: Record<string, Dataset> = Object.fromEntries(
  CATALOG.map((d) => [d.id, d]),
);

export const CATALOG_IDS = CATALOG.map((d) => d.id);
