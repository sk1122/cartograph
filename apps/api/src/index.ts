import "./env.js";

import { validateMapSpec } from "@cartograph/mapspec";
import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { generateMapSpec } from "./generate.js";
import { resolveMapSpec } from "./resolve.js";
import { serveTile } from "./tiles.js";

const app = new Hono();

app.use("/api/*", cors());

app.post("/api/generate", async (c) => {
  const body = await c.req.json().catch(() => null);
  const prompt = typeof body?.prompt === "string" ? body.prompt.trim() : "";
  if (!prompt) {
    return c.json({ error: "prompt is required" }, 400);
  }

  const result = await generateMapSpec(prompt);
  if (!result.ok) {
    return c.json({ error: result.error, details: result.details }, 422);
  }

  const resolved = await resolveMapSpec(result.mapSpec);
  return c.json({ mapSpec: result.mapSpec, cached: result.cached, ...resolved });
});

app.post("/api/resolve", async (c) => {
  const body = await c.req.json().catch(() => null);
  const result = validateMapSpec(body?.mapSpec);
  if (!result.success) {
    return c.json({ error: "Invalid MapSpec", details: result.error.issues }, 400);
  }

  const resolved = await resolveMapSpec(result.data);
  return c.json({ mapSpec: result.data, ...resolved });
});

app.get("/tiles/:file", serveTile);

const port = Number(process.env.PORT ?? 8787);
serve({ fetch: app.fetch, port }, (info) => {
  console.log(`api listening on http://localhost:${info.port}`);
});
