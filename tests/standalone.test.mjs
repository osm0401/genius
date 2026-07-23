import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const TEST_DIR = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_DIR = path.resolve(TEST_DIR, "..");

test("public index uses file-compatible relative assets and classic scripts", async () => {
  const html = await readFile(
    path.join(PROJECT_DIR, "public", "index.html"),
    "utf8",
  );

  assert.match(html, /href="\.\/styles\.css"/);
  assert.match(html, /src="\.\/data\/embedded-data\.js"/);
  assert.match(html, /src="\.\/app\.js"/);
  assert.doesNotMatch(html, /type="module"/);
  assert.doesNotMatch(html, /(?:href|src)="\/(?:assets|styles|app|data)/);
});

test("embedded file-mode data contains every restaurant", async () => {
  const source = await readFile(
    path.join(PROJECT_DIR, "public", "data", "embedded-data.js"),
    "utf8",
  );
  const context = { window: {} };

  vm.runInNewContext(source, context);

  assert.equal(context.window.WEMEMBER_DATA.restaurants.length, 245);
  assert.ok(context.window.WEMEMBER_DATA.foods.foods.length > 0);
});

test("standalone output inlines styles, scripts, data, and food images", async () => {
  const html = await readFile(
    path.join(PROJECT_DIR, "outputs", "WEMEMBER.html"),
    "utf8",
  );

  assert.match(html, /<style>/);
  assert.match(html, /window\.WEMEMBER_DATA=/);
  assert.match(html, /window\.WEMEMBER_ASSETS=/);
  assert.match(html, /data:image\/png;base64,/);
  assert.doesNotMatch(html, /<script[^>]+src=/);
  assert.doesNotMatch(html, /<link[^>]+rel="stylesheet"/);
});
