/**
 * MapSpec: the one object the LLM produces, zod validates, the resolver
 * executes, and the frontend renders. Never trust the model to know what
 * datasets exist — `datasetId` is checked against the catalog below, and
 * filter/render compatibility is checked against the dataset's shape.
 */

import { CATALOG, CATALOG_BY_ID, RENDER_TYPES, type RenderType } from "@cartograph/catalog";
import { z } from "zod";

export const PALETTES = ["sequential", "diverging", "categorical"] as const;
export type Palette = (typeof PALETTES)[number];

// The LLM only ever picks a palette id; the frontend owns the actual colors.
export const PALETTE_COLORS: Record<Palette, string[]> = {
  sequential: ["#1f3a5f", "#2c5282", "#4a7ab5", "#74a9d8", "#a8d0f0"],
  diverging: ["#d73027", "#fc8d59", "#fee090", "#e0f3f8", "#91bfdb", "#4575b4"],
  categorical: ["#4fb6e8", "#f4a261", "#e76f51", "#2a9d8f", "#e9c46a", "#8ab17d", "#9d4edd", "#f72585"],
};

// Which dataset shapes each render type is allowed to draw.
const RENDER_SHAPE_COMPAT: Record<RenderType, string[]> = {
  fill: ["regions"],
  line: ["lines", "regions"],
  points: ["events"],
  heatmap: ["events"],
  hexbin: ["hexes"],
  choropleth: ["regions", "hexes"],
};

const LayerFilter = z
  .object({
    year: z.number().int().optional(),
    yearRange: z.tuple([z.number().int(), z.number().int()]).optional(),
    theme: z.string().optional(),
    where: z.record(z.any()).optional(),
  })
  .strict();

const LayerStyle = z
  .object({
    color: z.string().optional(),
    palette: z.enum(PALETTES).optional(),
    opacity: z.number().min(0).max(1).optional(),
    sizeBy: z.string().optional(),
  })
  .strict();

const Layer = z
  .object({
    datasetId: z.string(),
    filter: LayerFilter.optional(),
    render: z.enum(RENDER_TYPES),
    style: LayerStyle.optional(),
  })
  .strict();

const Scope = z
  .object({
    type: z.enum(["bbox", "named"]),
    bbox: z.tuple([z.number(), z.number(), z.number(), z.number()]).optional(),
    named: z.string().optional(),
  })
  .strict();

export const MapSpecSchema = z
  .object({
    version: z.literal(1),
    title: z.string().max(80),
    subtitle: z.string().max(160).optional(),
    worldview: z.enum(["default", "india", "china"]).default("default"),
    scope: Scope,
    basemap: z.enum(["light", "dark", "terrain", "blank"]).default("light"),
    layers: z.array(Layer).min(1).max(6),
  })
  .strict()
  .superRefine((spec, ctx) => {
    spec.layers.forEach((layer, i) => {
      const path = ["layers", i] as const;
      const dataset = CATALOG_BY_ID[layer.datasetId];

      // allDatasetsExist
      if (!dataset) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [...path, "datasetId"],
          message: `Unknown datasetId "${layer.datasetId}". Must be one of: ${CATALOG.map((d) => d.id).join(", ")}`,
        });
        return; // shape-dependent checks below need a real dataset
      }

      // filtersMatchShape: render vs. dataset shape
      const allowedShapes = RENDER_SHAPE_COMPAT[layer.render];
      if (!allowedShapes.includes(dataset.shape)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [...path, "render"],
          message: `render "${layer.render}" is not valid for dataset "${layer.datasetId}" (shape "${dataset.shape}"). Allowed renders for this shape: ${Object.entries(
            RENDER_SHAPE_COMPAT,
          )
            .filter(([, shapes]) => shapes.includes(dataset.shape))
            .map(([render]) => render)
            .join(", ")}`,
        });
      }

      // filtersMatchShape: year/yearRange only on temporal datasets
      if ((layer.filter?.year !== undefined || layer.filter?.yearRange !== undefined) && !dataset.temporal) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [...path, "filter"],
          message: `dataset "${layer.datasetId}" has no temporal range; year/yearRange filters are not valid`,
        });
      }

      // filter.theme must be one of the dataset's themes
      if (layer.filter?.theme !== undefined && !dataset.themes.includes(layer.filter.theme)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [...path, "filter", "theme"],
          message: `theme "${layer.filter.theme}" is not one of dataset "${layer.datasetId}"'s themes: ${dataset.themes.join(", ")}`,
        });
      }

      // filter.where keys must be in the dataset's filterable-props whitelist
      if (layer.filter?.where) {
        const badKeys = Object.keys(layer.filter.where).filter(
          (k) => !dataset.filterableProps.includes(k),
        );
        if (badKeys.length > 0) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [...path, "filter", "where"],
            message: `where keys not filterable on "${layer.datasetId}": ${badKeys.join(", ")}. Allowed: ${dataset.filterableProps.join(", ") || "(none)"}`,
          });
        }
      }
    });
  });

export type MapSpec = z.infer<typeof MapSpecSchema>;

export function validateMapSpec(data: unknown) {
  return MapSpecSchema.safeParse(data);
}
