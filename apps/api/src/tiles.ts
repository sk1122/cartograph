import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Context } from "hono";

const TILES_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../data/tiles");

/**
 * PMTiles fetches byte ranges over HTTP — a plain whole-file static handler
 * isn't enough, the client genuinely needs 206 Partial Content. (Phase 0
 * confirmed this is a hard requirement, not an optimization.)
 */
export async function serveTile(c: Context) {
  const file = c.req.param("file");
  if (!file || file.includes("..") || file.includes("/")) {
    return c.text("Not found", 404);
  }

  const filePath = path.join(TILES_DIR, file);
  let stat;
  try {
    stat = await fs.stat(filePath);
  } catch {
    return c.text("Not found", 404);
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/octet-stream",
    "Accept-Ranges": "bytes",
    "Cache-Control": "public, max-age=3600",
  };

  const range = c.req.header("range");
  const match = range ? /^bytes=(\d+)-(\d*)$/.exec(range) : null;
  if (match) {
    const start = Number(match[1]);
    const end = match[2] ? Number(match[2]) : stat.size - 1;
    const chunkSize = end - start + 1;
    const fh = await fs.open(filePath, "r");
    try {
      const buf = Buffer.alloc(chunkSize);
      await fh.read(buf, 0, chunkSize, start);
      return c.body(buf, 206, {
        ...headers,
        "Content-Range": `bytes ${start}-${end}/${stat.size}`,
        "Content-Length": String(chunkSize),
      });
    } finally {
      await fh.close();
    }
  }

  const data = await fs.readFile(filePath);
  return c.body(data, 200, { ...headers, "Content-Length": String(stat.size) });
}
