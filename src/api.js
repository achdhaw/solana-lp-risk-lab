// CoinGecko request builder. Public mode needs no key. Pro mode uses only a
// key the visitor types into the page, held in memory by the caller, sent as
// a header to CoinGecko, and never written to storage, exports, or the URL.
export function coinGeckoRequest(path, userKey = "") {
  const key = String(userKey || "").trim();
  if (!key) return { url: `https://api.coingecko.com/api/v3${path}`, headers: {}, mode: "public" };
  return {
    url: `https://pro-api.coingecko.com/api/v3${path}`,
    headers: { "x-cg-pro-api-key": key },
    mode: "pro",
  };
}

// Onchain pool data. Public mode reads GeckoTerminal. Pro mode reads the
// CoinGecko onchain mirror of the same dataset with the visitor key.
export function onchainRequest(path, userKey = "") {
  const key = String(userKey || "").trim();
  if (!key) {
    return {
      url: `https://api.geckoterminal.com/api/v2${path}`,
      headers: { Accept: "application/json;version=20230203" },
      mode: "public",
    };
  }
  return {
    url: `https://pro-api.coingecko.com/api/v3/onchain${path}`,
    headers: { Accept: "application/json", "x-cg-pro-api-key": key },
    mode: "pro",
  };
}

export function dataModeLabel(mode) {
  return mode === "pro"
    ? "CoinGecko Pro endpoints with a visitor supplied key held in tab memory only"
    : "public CoinGecko and GeckoTerminal endpoints, no key";
}
