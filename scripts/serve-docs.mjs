#!/usr/bin/env node
/**
 * Serve docs/ for local preview, mounting tests/explorer at /explorer/__tests__/.
 *
 *   npm run explorer:serve
 *   open http://127.0.0.1:8765/explorer/
 *   open http://127.0.0.1:8765/explorer/__tests__/step2-tests.html
 *   open http://127.0.0.1:8765/explorer/__tests__/step3-tests.html
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const docsRoot = path.join(root, "docs");
const testsRoot = path.join(root, "tests", "explorer");
const port = Number(process.env.PORT || 8765);
const basePath = (process.env.BASE_PATH || "").replace(/\/$/, "");

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".json": "application/json",
  ".jsonld": "application/ld+json",
  ".ttl": "text/turtle",
  ".rq": "application/sparql-query",
  ".txt": "text/plain; charset=utf-8",
};

function resolve(urlPath) {
  let decoded = decodeURIComponent(urlPath.split("?")[0]);
  if (basePath && (decoded === basePath || decoded.startsWith(basePath + "/"))) {
    decoded = decoded.slice(basePath.length) || "/";
  } else if (basePath && decoded !== "/") {
    return null;
  }
  if (decoded === "/explorer/__tests__" || decoded.startsWith("/explorer/__tests__/")) {
    const rel =
      decoded.slice("/explorer/__tests__".length).replace(/^\/+/, "") ||
      "index.html";
    return path.join(testsRoot, rel);
  }
  let rel = decoded.replace(/^\/+/, "");
  if (!rel || rel.endsWith("/")) rel = path.join(rel, "index.html");
  return path.join(docsRoot, rel);
}

const server = http.createServer((req, res) => {
  try {
    const filePath = resolve(req.url || "/");
    if (!filePath) {
      res.writeHead(404).end("Not found");
      return;
    }
    if (!filePath.startsWith(docsRoot) && !filePath.startsWith(testsRoot)) {
      res.writeHead(403).end("Forbidden");
      return;
    }
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.writeHead(404).end("Not found");
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const headers = {
      "Content-Type": TYPES[ext] || "application/octet-stream",
    };
    // Avoid stale explorer HTML/JS after local updates.
    if (
      filePath.startsWith(path.join(docsRoot, "explorer")) ||
      filePath.endsWith(`${path.sep}stats.jsonld`)
    ) {
      headers["Cache-Control"] = "no-store";
    }
    res.writeHead(200, headers);
    fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    res.writeHead(500).end(String(err.message || err));
  }
});

server.listen(port, "127.0.0.1", () => {
  const prefix = `http://127.0.0.1:${port}${basePath}`;
  console.log(`Serving docs/ on ${prefix}/`);
  console.log(`SPARQL Explorer: ${prefix}/explorer/`);
  console.log(`Explorer tests:  ${prefix}/explorer/__tests__/`);
});
