import test from "node:test";
import assert from "node:assert/strict";
import { coinGeckoRequest, onchainRequest, dataModeLabel } from "../src/api.js";

test("public mode needs no key and sends no key header", () => {
  const r = coinGeckoRequest("/coins/categories");
  assert.equal(r.mode, "public");
  assert.equal(r.url, "https://api.coingecko.com/api/v3/coins/categories");
  assert.deepEqual(r.headers, {});
  const p = onchainRequest("/networks/solana/trending_pools?include=base_token,dex");
  assert.equal(p.url, "https://api.geckoterminal.com/api/v2/networks/solana/trending_pools?include=base_token,dex");
  assert.equal(p.headers["x-cg-pro-api-key"], undefined);
});

test("pro mode uses CoinGecko Pro host and header only, key never in URL", () => {
  const fake = "test-key-not-real";
  const r = coinGeckoRequest("/coins/markets?vs_currency=usd", fake);
  assert.equal(r.mode, "pro");
  assert.ok(r.url.startsWith("https://pro-api.coingecko.com/api/v3/coins/markets"));
  assert.equal(r.headers["x-cg-pro-api-key"], fake);
  assert.ok(!r.url.includes(fake));
  const p = onchainRequest("/networks/solana/trending_pools", fake);
  assert.equal(p.url, "https://pro-api.coingecko.com/api/v3/onchain/networks/solana/trending_pools");
  assert.equal(p.headers["x-cg-pro-api-key"], fake);
  assert.ok(!p.url.includes(fake));
  assert.ok(!dataModeLabel("pro").includes(fake));
});
