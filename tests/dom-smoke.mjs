// DOM contract smoke check, no network, no browser, no live data claim.
// It catches the breakage class a unit test cannot see: app.js asking for an
// element id that index.html no longer has, importing a core export that was
// renamed, or shipping a shell without attribution or with an embedded key.
// It does not render the page and does not prove live data loads.
import { readFileSync, existsSync } from "node:fs";
import assert from "node:assert/strict";
const read = (rel) => readFileSync(new URL("../" + rel, import.meta.url), "utf8");
const html = read("index.html");
const app = read("src/app.js");
const core = read("src/core.js");
const api = read("src/api.js");

const htmlIds = new Set([...html.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
assert.ok(htmlIds.size >= 10, "index.html exposes element ids");
const usedIds = new Set([
  ...[...app.matchAll(/\$\("([^"]+)"\)/g)].map((m) => m[1]),
  ...[...app.matchAll(/getElementById\("([^"]+)"\)/g)].map((m) => m[1])
]);
// medianFeeNote is created by app.js itself before it is looked up.
const createdIds = new Set([...app.matchAll(/\.id\s*=\s*"([^"]+)"/g)].map((m) => m[1]));
for (const id of usedIds) {
  assert.ok(htmlIds.has(id) || createdIds.has(id), "app.js uses missing element id: " + id);
}
for (const [source, label] of [[core, "core.js"], [api, "api.js"]]) {
  const exported = new Set([...source.matchAll(/export (?:function|const) (\w+)/g)].map((m) => m[1]));
  const importLine = app.split("\n").find((line) => line.includes('from "./' + label + '"'));
  assert.ok(importLine, "app.js imports " + label);
  const names = importLine.match(/\{([^}]+)\}/)[1].split(",").map((n) => n.trim()).filter(Boolean);
  for (const name of names) assert.ok(exported.has(name), label + " does not export " + name);
}
assert.match(html, /<script[^>]+type="module"[^>]+src="src\/app\.js"/, "module entry point wired");
assert.match(html, /CoinGecko/, "CoinGecko attribution present");
assert.doesNotMatch(html + app, /CG-[A-Za-z0-9_-]{10,}/, "no embedded CoinGecko key");
assert.doesNotMatch(app, /localStorage\.setItem\([^)]*userKey/, "visitor key is never persisted");
for (const rel of ["src/app.js", "src/core.js", "src/api.js", "src/styles.css"]) {
  assert.ok(existsSync(new URL("../" + rel, import.meta.url)), "missing asset " + rel);
}
console.log("dom smoke ok:", usedIds.size, "element ids,", htmlIds.size, "in shell, imports resolve, no embedded key");
