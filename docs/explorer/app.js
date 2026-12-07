import {
  EXAMPLES,
  DEFAULT_EXAMPLE_ID,
  getExample,
} from "./examples.js";

const YASGUI_VERSION = "4.2.28";

export { EXAMPLES, DEFAULT_EXAMPLE_ID, getExample };

let activeYasgui = null;

function setStatus(msg) {
  const statusEl = document.getElementById("status");
  if (statusEl) statusEl.textContent = msg;
}

export function localEndpoint() {
  return new URL("sparql", import.meta.url).href;
}

export async function endpointReady() {
  if (!("serviceWorker" in navigator)) {
    throw new Error("Service Workers are not supported in this browser.");
  }
  const scriptUrl = new URL("./sw.js", import.meta.url);
  const scope = new URL("./", scriptUrl).href;
  const reg = await navigator.serviceWorker.register(scriptUrl, {
    type: "module",
    scope,
  });
  await navigator.serviceWorker.ready;
  if (navigator.serviceWorker.controller) {
    navigator.serviceWorker.controller.postMessage({ type: "warm" });
    return reg;
  }
  await new Promise((resolve, reject) => {
    const t = setTimeout(
      () => reject(new Error("Service Worker did not take control in time.")),
      30000,
    );
    navigator.serviceWorker.addEventListener(
      "controllerchange",
      () => {
        clearTimeout(t);
        resolve();
      },
      { once: true },
    );
  });
  if (navigator.serviceWorker.controller) {
    navigator.serviceWorker.controller.postMessage({ type: "warm" });
  }
  return reg;
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Failed to load " + src));
    document.head.appendChild(s);
  });
}

function loadCss(href) {
  return new Promise((resolve, reject) => {
    const l = document.createElement("link");
    l.rel = "stylesheet";
    l.href = href;
    l.onload = () => resolve();
    l.onerror = () => reject(new Error("Failed to load " + href));
    document.head.appendChild(l);
  });
}

export function loadExample(id, yasgui = activeYasgui) {
  const example = getExample(id);
  if (!example) throw new Error("Unknown example: " + id);
  if (!yasgui) throw new Error("YASGUI is not initialized.");
  const tab = yasgui.getTab();
  if (!tab || !tab.yasqe) throw new Error("No active YASGUI tab.");
  tab.yasqe.setValue(example.query);
  const select = document.getElementById("example-select");
  if (select && select.value !== id) select.value = id;
  return example;
}

function populateExampleSelect(yasgui) {
  const select = document.getElementById("example-select");
  if (!select) return;
  select.innerHTML = "";
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = "Choose an example (loads into the editor)…";
  select.appendChild(placeholder);
  for (const example of EXAMPLES) {
    const opt = document.createElement("option");
    opt.value = example.id;
    opt.textContent = example.title;
    select.appendChild(opt);
  }
  select.disabled = false;
  select.addEventListener("change", () => {
    if (!select.value) return;
    loadExample(select.value, yasgui);
  });
}

export async function initYasgui() {
  const yasguiEl = document.getElementById("yasgui");
  if (!yasguiEl) throw new Error("Missing #yasgui element.");
  const endpoint = localEndpoint();
  const defaultExample =
    getExample(DEFAULT_EXAMPLE_ID) || EXAMPLES[0] || null;
  if (!defaultExample) throw new Error("No SPARQL examples available.");

  setStatus("Loading YASGUI…");
  const base = `https://cdn.jsdelivr.net/npm/@triply/yasgui@${YASGUI_VERSION}/build`;
  await loadCss(`${base}/yasgui.min.css`);
  await loadScript(`${base}/yasgui.min.js`);
  if (typeof Yasgui === "undefined") {
    throw new Error("Yasgui global was not defined after script load.");
  }

  const lockedRequestConfig = () => ({
    endpoint,
    method: "POST",
  });

  if (!window.__SEF_XHR_LOCK__) {
    window.__SEF_XHR_LOCK__ = true;
    const local = new URL(endpoint);
    const origOpen = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function (method, url, ...rest) {
      let next = url;
      try {
        const abs = new URL(String(url), window.location.href);
        const isLocalSparql =
          abs.origin === local.origin && abs.pathname === local.pathname;
        const looksSparql =
          abs.searchParams.has("query") ||
          abs.searchParams.has("update") ||
          /\/sparql\/?$/i.test(abs.pathname);
        if (looksSparql && !isLocalSparql) {
          const rewritten = new URL(local.href);
          abs.searchParams.forEach((v, k) => rewritten.searchParams.set(k, v));
          next = rewritten.href;
        }
      } catch {
      }
      return origOpen.call(this, method, next, ...rest);
    };
  }

  const yasgui = new Yasgui(yasguiEl, {
    persistenceId: null,
    populateFromUrl: false,
    copyEndpointOnNewTab: false,
    endpointCatalogueOptions: {
      getData: () => [
        {
          endpoint,
          title: "SHACL en Forme (in-browser)",
        },
      ],
      keys: [],
    },
    requestConfig: lockedRequestConfig,
    yasqe: {
      value: defaultExample.query,
      persistent: null,
    },
  });

  function lockTab(tab) {
    if (!tab) return;
    if (typeof tab.setEndpoint === "function") tab.setEndpoint(endpoint);
    if (tab.yasqe) {
      tab.yasqe.config.requestConfig = lockedRequestConfig;
    }
  }

  lockTab(yasgui.getTab());
  if (typeof yasgui.on === "function") {
    yasgui.on("tabSelect", () => lockTab(yasgui.getTab()));
    yasgui.on("tabAdd", (_y, id) => lockTab(yasgui.getTab(id)));
  }

  populateExampleSelect(yasgui);
  const select = document.getElementById("example-select");
  if (select) select.value = defaultExample.id;

  activeYasgui = yasgui;
  setStatus(`Ready — ${EXAMPLES.length} examples`);
  return yasgui;
}

async function main() {
  try {
    setStatus("Registering Service Worker…");
    await endpointReady();
    setStatus("Service Worker controlling page. Initializing YASGUI…");
    await initYasgui();
  } catch (err) {
    setStatus("Error: " + (err && err.message ? err.message : err));
    console.error(err);
  }
}

if (document.getElementById("yasgui")) {
  main();
}
