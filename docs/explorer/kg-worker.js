// Oxigraph WebAssembly store in a Web Worker for SHACL en Forme.
// Adapted from the SOSA/SSN Usage Observatory explorer/kg-worker.js:
// https://github.com/maximelefrancois86/sosa-ssn-observatory
//
// Loads docs/data/stats.jsonld once and answers read-only SPARQL queries.
// Also exportable as a module for a future Service Worker SPARQL endpoint.
// Oxigraph 0.5.13 web build from jsDelivr.
import init, * as oxigraph from "https://cdn.jsdelivr.net/npm/oxigraph@0.5.13/web.js";

const RESULTS = {
  json: "application/sparql-results+json",
  xml: "application/sparql-results+xml",
  csv: "text/csv",
  tsv: "text/tab-separated-values",
};
const GRAPHS = {
  turtle: "text/turtle",
  ntriples: "application/n-triples",
  rdfxml: "application/rdf+xml",
};

/** Query form after PREFIX/BASE and comments. */
export function queryForm(q) {
  // Strip # comments, but keep # inside IRIs such as <…/vocab#>.
  const withoutComments = q.replace(/<[^>]*>|#[^\n]*/g, (part) =>
    part.startsWith("<") ? part : " ",
  );
  const body = withoutComments.replace(
    /\b(PREFIX|BASE)\s+[^<]*<[^>]*>/gi,
    " ",
  );
  const m = body.match(
    /\b(SELECT|ASK|CONSTRUCT|DESCRIBE|INSERT|DELETE|LOAD|CLEAR|DROP|CREATE|ADD|MOVE|COPY|WITH)\b/i,
  );
  return m ? m[1].toUpperCase() : "SELECT";
}

export const isUpdate = (form) =>
  !["SELECT", "ASK", "CONSTRUCT", "DESCRIBE"].includes(form);

/**
 * Fetch RDF, optionally gunzip, and load into a new Oxigraph store.
 * Default format is JSON-LD for stats.jsonld.
 */
export async function loadStore(
  url,
  say = () => {},
  format = "application/ld+json",
) {
  say("engine");
  await init();
  say("download", { received: 0 });
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  const total = Number(res.headers.get("content-length")) || 0;
  const reader = res.body.getReader();
  const chunks = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.length;
    say("download", { received, total });
  }
  const bytes = new Uint8Array(received);
  let off = 0;
  for (const c of chunks) {
    bytes.set(c, off);
    off += c.length;
  }
  say("decompress");
  let text;
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
    const stream = new Blob([bytes])
      .stream()
      .pipeThrough(new DecompressionStream("gzip"));
    text = await new Response(stream).text();
  } else {
    text = new TextDecoder().decode(bytes);
  }
  say("parse", { size: text.length });
  const t0 = performance.now();
  const store = new oxigraph.Store();
  store.load(text, { format });
  return { store, triples: store.size, ms: Math.round(performance.now() - t0) };
}

/**
 * Run a read-only query. `format` is a RESULTS/GRAPHS key or a media type.
 * Returns { form, type, text }.
 */
export function runQuery(store, query, format) {
  const form = queryForm(query);
  if (isUpdate(form)) {
    throw new Error(
      "This knowledge graph is read only: SPARQL updates are not accepted.",
    );
  }
  const graph = form === "CONSTRUCT" || form === "DESCRIBE";
  const table = graph ? GRAPHS : RESULTS;
  const type =
    table[format] ||
    (Object.values(table).includes(format) ? format : Object.values(table)[0]);
  return { form, type, text: store.query(query, { results_format: type }) };
}

let store = null;
let loading = null;

const inServiceWorker =
  typeof ServiceWorkerGlobalScope !== "undefined" &&
  self instanceof ServiceWorkerGlobalScope;

if (!inServiceWorker) {
  const say = (stage, detail = {}) =>
    postMessage({ type: "progress", stage, ...detail });
  onmessage = async (e) => {
    const msg = e.data;
    try {
      if (msg.type === "load") {
        if (!loading) {
          loading = loadStore(
            msg.url,
            say,
            msg.format || "application/ld+json",
          ).then((r) => {
            store = r.store;
            return r;
          });
        }
        const { triples, ms } = await loading;
        postMessage({ type: "ready", id: msg.id, triples, ms });
      } else if (msg.type === "query") {
        if (!store) await loading;
        const t0 = performance.now();
        if (msg.format) {
          const r = runQuery(store, msg.query, msg.format);
          postMessage({
            type: "result",
            id: msg.id,
            ...r,
            ms: Math.round(performance.now() - t0),
          });
          return;
        }
        const r = runQuery(store, msg.query, "json");
        const ms = Math.round(performance.now() - t0);
        if (r.form === "CONSTRUCT" || r.form === "DESCRIBE") {
          postMessage({
            type: "result",
            id: msg.id,
            form: r.form,
            turtle: r.text,
            ms,
          });
        } else {
          postMessage({
            type: "result",
            id: msg.id,
            form: r.form,
            json: JSON.parse(r.text),
            ms,
          });
        }
      }
    } catch (err) {
      if (msg.type === "load") loading = null;
      postMessage({
        type: "error",
        id: msg.id,
        message: String(err && err.message ? err.message : err),
      });
    }
  };
}
