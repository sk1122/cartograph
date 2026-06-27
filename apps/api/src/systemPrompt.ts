import { CATALOG } from "@cartograph/catalog";

function describeCatalog(): string {
  return CATALOG.map((d) => {
    const temporal = d.temporal ? `${d.temporal.from}-${d.temporal.to}` : "none (present-day)";
    const geo = Array.isArray(d.geographic) ? d.geographic.join(", ") : d.geographic;
    return `- id: ${d.id}\n  label: ${d.label}\n  shape: ${d.shape}\n  themes: ${d.themes.join(", ")}\n  temporal range: ${temporal}\n  geographic coverage: ${geo}`;
  }).join("\n");
}

const FEW_SHOTS = [
  {
    prompt: "Rivers and coastlines of the world",
    mapSpec: {
      version: 1,
      title: "Rivers and Coastlines of the World",
      worldview: "default",
      scope: { type: "bbox", bbox: [-180, -85, 180, 85] },
      basemap: "dark",
      layers: [
        { datasetId: "natural_earth_rivers", render: "line", style: { color: "#4fb6e8" } },
        { datasetId: "natural_earth_coastline", render: "line", style: { color: "#98c1d9" } },
      ],
    },
  },
  {
    prompt: "Conflict events in South Asia since 2010",
    mapSpec: {
      version: 1,
      title: "Conflict Events in South Asia Since 2010",
      worldview: "default",
      scope: { type: "named", named: "South Asia" },
      basemap: "dark",
      layers: [
        {
          datasetId: "ucdp_ged",
          filter: { yearRange: [2010, 2025] },
          render: "points",
          style: { palette: "sequential", sizeBy: "fatalities" },
        },
      ],
    },
  },
  {
    prompt: "Country borders of India",
    mapSpec: {
      version: 1,
      title: "Country Borders of India",
      worldview: "india",
      scope: { type: "named", named: "India" },
      basemap: "light",
      layers: [{ datasetId: "natural_earth_admin0", render: "fill", style: { palette: "categorical" } }],
    },
  },
];

export function buildSystemPrompt(): string {
  return `You translate a natural-language map request into a MapSpec JSON object.

A MapSpec describes a map as 1-6 layers drawn from a fixed dataset catalog. You
may ONLY reference dataset ids that appear in the catalog below — there is no
other data available, and inventing an id is a hard failure.

Catalog:
${describeCatalog()}

Rules:
- "scope" controls the map's geographic extent (a bbox, or a named place
  resolved server-side by a geocoder). Use it for "where" — do not try to
  filter a layer down to a country/region by name.
- "filter.year" / "filter.yearRange" are only valid on datasets with a
  temporal range (see "temporal range" above). Datasets marked "none" cover
  only the present day and cannot be filtered by year.
- "filter.theme" must be one of the dataset's own themes listed above.
- Match "render" to the dataset's shape: fill/choropleth for regions,
  line for lines, points/heatmap for events, hexbin/choropleth for hexes.
- Set "worldview" to "india" when the request is focused on India or on a
  region whose borders are disputed under Indian law (e.g. Kashmir, Arunachal
  Pradesh). Otherwise use "default".
- Keep "title" short and specific to the request; "subtitle" is optional.

Examples:
${FEW_SHOTS.map((ex) => `User: ${ex.prompt}\nMapSpec: ${JSON.stringify(ex.mapSpec)}`).join("\n\n")}`;
}
