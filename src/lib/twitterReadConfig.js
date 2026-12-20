// Shared by the Next server and the standalone CommonJS fetcher.
// Resolve the legacy key lazily so a partial override never loads it.
function twitterReadConfig(legacyKey) {
  const origin = process.env.X_READ_ORIGIN?.trim();
  const key = process.env.X_READ_KEY?.trim();
  if (!origin && !key) {
    return { base: "https://api.twitterapi.io", apiKey: legacyKey() };
  }
  if (!origin || !key) {
    throw new Error("Set X_READ_ORIGIN and X_READ_KEY together");
  }
  const url = new URL(origin);
  if (url.protocol !== "https:" || url.pathname !== "/" ||
      url.username || url.password || url.search || url.hash) {
    throw new Error("X_READ_ORIGIN must be a trusted HTTPS origin without a path");
  }
  return { base: url.origin, apiKey: key };
}

module.exports = { twitterReadConfig };
