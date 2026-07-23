import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_DIR = path.resolve(SCRIPT_DIR, "..");
const DEFAULT_DATA_PATH = path.join(
  PROJECT_DIR,
  "public",
  "data",
  "restaurants.json",
);
const GEOCODING_ENDPOINT =
  "https://maps.apigw.ntruss.com/map-geocode/v2/geocode";
const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const REQUEST_INTERVAL_MS = 140;

function wait(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function geocodeAddress(address, keyId, clientSecret) {
  const requestUrl = new URL(GEOCODING_ENDPOINT);
  requestUrl.searchParams.set("query", address);
  requestUrl.searchParams.set("count", "1");

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const response = await fetch(requestUrl, {
      headers: {
        Accept: "application/json",
        "x-ncp-apigw-api-key-id": keyId,
        "x-ncp-apigw-api-key": clientSecret,
      },
      signal: AbortSignal.timeout(8_000),
    });

    if (response.ok) {
      const payload = await response.json();
      const match = payload.addresses?.[0];
      const lat = Number(match?.y);
      const lng = Number(match?.x);

      return Number.isFinite(lat) && Number.isFinite(lng)
        ? { lat, lng }
        : null;
    }

    if (!RETRYABLE_STATUS.has(response.status) || attempt === 2) {
      throw new Error(`Geocoding request failed with HTTP ${response.status}.`);
    }

    await wait(400 * 2 ** attempt);
  }

  return null;
}

async function main() {
  const keyId = process.env.NAVER_MAPS_KEY_ID?.trim();
  const clientSecret = process.env.NAVER_MAPS_CLIENT_SECRET?.trim();

  if (!keyId || !clientSecret) {
    throw new Error(
      "NAVER_MAPS_KEY_ID and NAVER_MAPS_CLIENT_SECRET are required.",
    );
  }

  const dataPath = path.resolve(process.argv[2] || DEFAULT_DATA_PATH);
  const restaurants = JSON.parse(await readFile(dataPath, "utf8"));
  let updatedCount = 0;
  let unresolvedCount = 0;

  for (const restaurant of restaurants) {
    if (
      Number.isFinite(restaurant.lat) &&
      Number.isFinite(restaurant.lng)
    ) {
      continue;
    }

    const coordinates = await geocodeAddress(
      restaurant.address,
      keyId,
      clientSecret,
    );

    if (coordinates) {
      restaurant.lat = coordinates.lat;
      restaurant.lng = coordinates.lng;
      updatedCount += 1;
    } else {
      unresolvedCount += 1;
    }

    await wait(REQUEST_INTERVAL_MS);
  }

  await writeFile(
    dataPath,
    `${JSON.stringify(restaurants, null, 2)}\n`,
    "utf8",
  );

  console.log(
    `Geocoding complete: ${updatedCount} updated, ${unresolvedCount} unresolved.`,
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
