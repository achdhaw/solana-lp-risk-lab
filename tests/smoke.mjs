// Static smoke check, no network, no live data claim.
// Verifies the page shell references existing local assets, carries
// CoinGecko attribution, and embeds no API key shaped string.
import { readFileSync, existsSync } from "node:fs";
import assert from "node:assert/strict";
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const refs = [...html.matchAll(/(?:src|href)="(?!https?:|#|data:)([^"]+)"/g)].map(m => m[1]);
assert.ok(refs.length > 0, "index.html references local assets");
for (const r of refs) assert.ok(existsSync(new URL("../" + r, import.meta.url)), "missing local asset: " + r);
assert.match(html, /CoinGecko/, "CoinGecko attribution present");
assert.doesNotMatch(html, /CG-[A-Za-z0-9_-]{10,}/, "no embedded CoinGecko key");
assert.doesNotMatch(html, /api[_-]?key\s*[:=]\s*["'][A-Za-z0-9_-]{16,}["']/i, "no embedded api key literal");
console.log("smoke ok:", refs.length, "local refs,", "attribution present, no embedded key");
