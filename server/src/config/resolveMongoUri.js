function redactMongoUri(uri) {
  return uri.replace(/:([^/@]+)@/, ":****@");
}

export function resolveMongoUri() {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw new Error("Set MONGODB_URI in server/.env");
  }
  if (/REPLACE_WITH_CLUSTER_HOST/i.test(uri)) {
    throw new Error("MONGODB_URI still has the placeholder host — paste a real Atlas connection string.");
  }
  console.log(`MongoDB → ${redactMongoUri(uri)}`);
  return uri;
}