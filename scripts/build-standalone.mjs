import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_DIR = path.resolve(SCRIPT_DIR, "..");
const PUBLIC_DIR = path.join(PROJECT_DIR, "public");
const OUTPUT_DIR = path.join(PROJECT_DIR, "outputs");
const OUTPUT_PATH = path.join(OUTPUT_DIR, "WEMEMBER.html");
const TRANSPARENT_PIXEL =
  "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=";

const ASSETS = [
  ["favicon.svg", "image/svg+xml"],
  ["food-soup.png", "image/png"],
  ["food-stew.png", "image/png"],
  ["food-noodle.png", "image/png"],
  ["food-rice.png", "image/png"],
  ["food-meat.png", "image/png"],
  ["food-jeon.png", "image/png"],
  ["food-fried.png", "image/png"],
  ["food-dumpling.png", "image/png"],
  ["food-ricecake.png", "image/png"],
];

function safeInlineScript(source) {
  return source.replaceAll("</script", "<\\/script");
}

async function readAssetDataUrl(fileName, mimeType) {
  const source = await readFile(path.join(PUBLIC_DIR, "assets", fileName));
  return `data:${mimeType};base64,${source.toString("base64")}`;
}

async function main() {
  const [template, styles, data, app] = await Promise.all([
    readFile(path.join(PUBLIC_DIR, "index.html"), "utf8"),
    readFile(path.join(PUBLIC_DIR, "styles.css"), "utf8"),
    readFile(path.join(PUBLIC_DIR, "data", "embedded-data.js"), "utf8"),
    readFile(path.join(PUBLIC_DIR, "app.js"), "utf8"),
  ]);

  const assetEntries = await Promise.all(
    ASSETS.filter(([fileName]) => fileName !== "favicon.svg").map(
      async ([fileName, mimeType]) => [
        fileName,
        await readAssetDataUrl(fileName, mimeType),
      ],
    ),
  );
  const embeddedAssets = `window.WEMEMBER_ASSETS=${JSON.stringify(
    Object.fromEntries(assetEntries),
  )};`;
  const favicon = await readAssetDataUrl("favicon.svg", "image/svg+xml");

  let html = template
    .replaceAll('src="./assets/food-', `src="${TRANSPARENT_PIXEL}" data-original-src="./assets/food-`)
    .replace(
      'href="./assets/favicon.svg"',
      `href="${favicon}"`,
    )
    .replace(
      '<link rel="stylesheet" href="./styles.css" />',
      `<style>\n${styles}\n</style>`,
    )
    .replace(
      '<script defer src="./data/embedded-data.js"></script>',
      `<script>\n${safeInlineScript(embeddedAssets)}\n</script>\n<script>\n${safeInlineScript(data)}\n</script>`,
    )
    .replace(
      '<script defer src="./app.js"></script>',
      `<script>\n${safeInlineScript(app)}\n</script>`,
    );

  await mkdir(OUTPUT_DIR, { recursive: true });
  await writeFile(OUTPUT_PATH, html, "utf8");
  console.log(`Built standalone HTML: ${OUTPUT_PATH}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
