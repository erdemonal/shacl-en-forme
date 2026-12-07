import {
  EXAMPLES,
  DEFAULT_EXAMPLE_ID,
  getExample,
} from "./examples.js?v=20261207e";

/** Bump with index.html script query and examples.js import when explorer assets change. */
const ASSET_VERSION = "20261207e";
const YASGUI_VERSION = "4.2.28";
const YASGUI_DOCS_URL =
  "https://github.com/TriplyDB/Yasgui/blob/master/docs/yasgui/index.md";

export { EXAMPLES, DEFAULT_EXAMPLE_ID, getExample, ASSET_VERSION };

let activeYasgui = null;

function setStatus(msg) {
  const statusEl = document.getElementById("status");
  if (!statusEl) return;
  if (msg) {
    statusEl.hidden = false;
    statusEl.textContent = msg;
  } else {
    statusEl.textContent = "";
    statusEl.hidden = true;
  }
}

export function localEndpoint() {
  return new URL("sparql", import.meta.url).href;
}

function sharedUrlParams() {
  try {
    const hash = window.location.hash;
    if (hash && hash.length > 1) {
      return new URLSearchParams(hash.replace(/^#/, ""));
    }
    if (window.location.search.length > 1) {
      return new URLSearchParams(window.location.search);
    }
  } catch {
  }
  return null;
}

function readSharedQueryFromUrl() {
  const params = sharedUrlParams();
  const query = params?.get("query");
  return query && query.length ? query : null;
}

function readSharedOutputFromUrl() {
  const params = sharedUrlParams();
  const output = params?.get("outputFormat");
  return output && output.length ? output : null;
}

export async function endpointReady() {
  if (!("serviceWorker" in navigator)) {
    throw new Error("Service Workers are not supported in this browser.");
  }
  const scriptUrl = new URL(`./sw.js?v=${ASSET_VERSION}`, import.meta.url);
  const scope = new URL("./", scriptUrl).href;
  const reg = await navigator.serviceWorker.register(scriptUrl, {
    type: "module",
    scope,
    updateViaCache: "none",
  });
  try {
    await reg.update();
  } catch {
  }
  await navigator.serviceWorker.ready;
  if (navigator.serviceWorker.controller) {
    navigator.serviceWorker.controller.postMessage({
      type: "warm",
      assetVersion: ASSET_VERSION,
    });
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
    navigator.serviceWorker.controller.postMessage({
      type: "warm",
      assetVersion: ASSET_VERSION,
    });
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
  placeholder.textContent = "Select a query";
  placeholder.disabled = true;
  placeholder.selected = true;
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

function lockTab(tab, endpoint) {
  if (!tab) return;
  if (typeof tab.setEndpoint === "function") tab.setEndpoint(endpoint);
  if (tab.yasqe) {
    tab.yasqe.config.requestConfig = () => ({
      endpoint,
      method: "POST",
    });
  }
}

function shareableExplorerLink(tab) {
  const url = new URL(window.location.href);
  url.searchParams.delete("restore");
  url.searchParams.delete("fresh");
  url.searchParams.delete("ui");
  const params = new URLSearchParams();
  const query =
    typeof tab.getQuery === "function"
      ? tab.getQuery()
      : tab.yasqe && typeof tab.yasqe.getValue === "function"
        ? tab.yasqe.getValue()
        : "";
  if (query) params.set("query", query);
  try {
    const plugin = tab.getPersistedJson?.()?.yasr?.settings?.selectedPlugin;
    if (plugin) params.set("outputFormat", plugin);
  } catch {
  }
  url.hash = params.toString();
  return url.toString();
}

function installShareLinkSanitizer(tab) {
  if (!tab) return;
  if (typeof tab.getShareableLink === "function") {
    tab.getShareableLink = () => shareableExplorerLink(tab);
  }
  if (tab.yasqe && tab.yasqe.config) {
    tab.yasqe.config.createShareableLink = () => shareableExplorerLink(tab);
  }
}

function applyYasguiHelpLinks(yasgui) {
  const tab = yasgui.getTab();
  if (!tab || !tab.yasr) return;
  const yasr = tab.yasr;
  for (const plugin of Object.values(yasr.plugins || {})) {
    if (plugin && Object.prototype.hasOwnProperty.call(plugin, "helpReference")) {
      plugin.helpReference = YASGUI_DOCS_URL;
    }
  }
  if (yasr.documentationLink) {
    yasr.documentationLink.href = YASGUI_DOCS_URL;
    yasr.documentationLink.target = "_blank";
    yasr.documentationLink.rel = "noopener noreferrer";
  }
  if (typeof yasr.updateHelpButton === "function") {
    yasr.updateHelpButton();
  }
  if (yasr.documentationLink) {
    yasr.documentationLink.href = YASGUI_DOCS_URL;
  }
  document.querySelectorAll("a.yasr_external_ref_btn").forEach((a) => {
    a.href = YASGUI_DOCS_URL;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
  });
}

function wireYasguiPersistence(yasgui) {
  const tab = yasgui.getTab();
  if (!tab) return;
  applyYasguiHelpLinks(yasgui);
  installShareLinkSanitizer(tab);

  if (tab.yasr && typeof tab.yasr.on === "function" && !tab.yasr.__sefHelpWired) {
    tab.yasr.__sefHelpWired = true;
    tab.yasr.on("drawn", () => {
      applyYasguiHelpLinks(yasgui);
      installShareLinkSanitizer(tab);
    });
  }
  if (tab.yasqe && typeof tab.yasqe.on === "function" && !tab.yasqe.__sefHelpWired) {
    tab.yasqe.__sefHelpWired = true;
    tab.yasqe.on("queryResponse", () => {
      setTimeout(() => {
        applyYasguiHelpLinks(yasgui);
        installShareLinkSanitizer(tab);
      }, 0);
    });
  }
}

function enableCompactTable(tab) {
  if (!tab?.yasr) return;
  const yasr = tab.yasr;
  const table = yasr.plugins?.table;
  if (table?.persistentConfig) {
    table.persistentConfig.compact = true;
  }
  if (typeof yasr.storePluginConfig === "function") {
    yasr.storePluginConfig("table", {
      ...(table?.persistentConfig || {}),
      compact: true,
    });
  }
}

export async function initYasgui() {
  const yasguiEl = document.getElementById("yasgui");
  if (!yasguiEl) throw new Error("Missing #yasgui element.");
  const endpoint = localEndpoint();
  const sharedQuery = readSharedQueryFromUrl();
  const sharedOutput = readSharedOutputFromUrl();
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
      value: sharedQuery || defaultExample.query,
      persistent: null,
    },
    yasr: {
      defaultPlugin: sharedOutput || "table",
      pluginsConfig: {
        table: {
          compact: true,
        },
      },
    },
  });

  function prepareTab(tab) {
    lockTab(tab, endpoint);
    enableCompactTable(tab);
    wireYasguiPersistence(yasgui);
  }

  prepareTab(yasgui.getTab());
  if (typeof yasgui.on === "function") {
    yasgui.on("tabSelect", () => prepareTab(yasgui.getTab()));
    yasgui.on("tabAdd", (_y, id) => prepareTab(yasgui.getTab(id)));
  }

  populateExampleSelect(yasgui);
  const select = document.getElementById("example-select");
  if (select) {
    if (sharedQuery) {
      select.value = "";
      const placeholder = select.options[0];
      if (placeholder) placeholder.selected = true;
    } else {
      select.value = defaultExample.id;
    }
  }

  activeYasgui = yasgui;
  setStatus("");
  return yasgui;
}

async function main() {
  try {
    setStatus("Registering Service Worker…");
    await endpointReady();
    setStatus("Initializing YASGUI…");
    await initYasgui();
  } catch (err) {
    setStatus("Error: " + (err && err.message ? err.message : err));
    console.error(err);
  }
}

if (document.getElementById("yasgui")) {
  main();
}
