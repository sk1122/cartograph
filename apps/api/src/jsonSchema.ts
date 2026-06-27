import { CATALOG_IDS } from "@cartograph/catalog";
import { MapSpecSchema } from "@cartograph/mapspec";
import { zodToJsonSchema } from "zod-to-json-schema";

type JsonSchemaNode = Record<string, any>;

/**
 * OpenAI's strict structured-outputs mode requires every object schema to
 * list ALL its properties in `required` (optionality is expressed as a
 * nullable union instead) and set `additionalProperties: false`. It also has
 * no concept of tuple-validation arrays, so fixed-length tuples (bbox,
 * yearRange) are flattened to a single-item-schema array with matching
 * minItems/maxItems — both of ours are homogeneous-number tuples, so this
 * loses no information the zod schema doesn't already enforce at runtime.
 */
function makeStrict(node: JsonSchemaNode): JsonSchemaNode {
  if (Array.isArray(node)) return node.map(makeStrict);
  if (node === null || typeof node !== "object") return node;

  const out: JsonSchemaNode = {};
  for (const [key, value] of Object.entries(node)) {
    out[key] = makeStrict(value);
  }

  if (out.type === "array" && Array.isArray(out.items)) {
    out.items = out.items[0];
  }

  if (out.type === "object" && out.properties) {
    const required = new Set<string>(Array.isArray(out.required) ? out.required : []);
    for (const key of Object.keys(out.properties)) {
      if (!required.has(key)) {
        const prop = out.properties[key];
        // Fields with a zod .default() (worldview, basemap) have a sensible
        // fallback already — require a concrete value instead of allowing
        // null, since zod's .default() only fires on an *absent* key, and an
        // explicit null would fail validation against the enum.
        out.properties[key] = prop?.default !== undefined ? stripDefault(prop) : nullable(prop);
      }
    }
    out.required = Object.keys(out.properties);
    out.additionalProperties = false;
  }

  return out;
}

function stripDefault(schema: JsonSchemaNode): JsonSchemaNode {
  const { default: _default, ...rest } = schema;
  return rest;
}

function nullable(schema: JsonSchemaNode): JsonSchemaNode {
  if (schema.const !== undefined) {
    return { anyOf: [schema, { type: "null" }] };
  }
  const out: JsonSchemaNode = { ...schema };
  if (Array.isArray(out.enum)) out.enum = [...out.enum, null];
  if (typeof out.type === "string") out.type = [out.type, "null"];
  else if (Array.isArray(out.type)) out.type = [...out.type, "null"];
  else return { anyOf: [schema, { type: "null" }] };
  return out;
}

/** Remove a property from a (raw, pre-strict) JSON schema object node. */
function dropProperty(objectSchema: JsonSchemaNode | undefined, key: string): void {
  if (!objectSchema?.properties?.[key]) return;
  delete objectSchema.properties[key];
  if (Array.isArray(objectSchema.required)) {
    objectSchema.required = objectSchema.required.filter((k: string) => k !== key);
  }
}

/**
 * Build the OpenAI-facing strict JSON schema for MapSpec.
 *
 * Two deviations from the shared zod schema, both because OpenAI strict mode
 * has no concept of an open-ended/free-form object:
 *  - `filter.where` (an arbitrary key/value record) is dropped. The LLM
 *    sticks to year/yearRange/theme; `where` stays available in the zod
 *    schema for hand-authored MapSpecs (templates, future filter UI).
 *  - `datasetId` becomes a closed enum of real catalog ids, so the model
 *    cannot emit a dataset that doesn't exist.
 */
export function buildMapSpecJsonSchema(): JsonSchemaNode {
  const raw = zodToJsonSchema(MapSpecSchema, {
    target: "jsonSchema7",
    $refStrategy: "none",
  }) as JsonSchemaNode;

  dropProperty(raw.properties.layers.items.properties.filter, "where");
  raw.properties.layers.items.properties.datasetId = {
    type: "string",
    enum: CATALOG_IDS,
  };
  delete raw.$schema;

  return makeStrict(raw);
}
