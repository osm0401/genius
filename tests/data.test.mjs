import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  createRestaurantId,
  normalizeAddress,
  parseCsv,
  transformRows,
} from "../scripts/prepare-data.mjs";

const TEST_DIR = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_DIR = path.resolve(TEST_DIR, "..");

const restaurants = JSON.parse(
  await readFile(path.join(PROJECT_DIR, "public", "data", "restaurants.json"), "utf8"),
);
const foods = JSON.parse(
  await readFile(path.join(PROJECT_DIR, "public", "data", "foods.json"), "utf8"),
);

test("CSV parser preserves commas, escaped quotes, and embedded newlines", () => {
  const rows = parseCsv(
    '\uFEFF가게,"쉼표, 설명과 ""인용문""",경남 창원시 길 1\r\n둘째,"두 줄\n설명",부산 해운대구 길 2\r\n',
  );

  assert.deepEqual(rows, [
    ["가게", '쉼표, 설명과 "인용문"', "경남 창원시 길 1"],
    ["둘째", "두 줄\n설명", "부산 해운대구 길 2"],
  ]);
});

test("address normalization expands only an administrative prefix", () => {
  assert.equal(normalizeAddress("경남   남해군 설천면 1"), "경상남도 남해군 설천면 1");
  assert.equal(normalizeAddress("부산 중구 중앙대로 1"), "부산광역시 중구 중앙대로 1");
  assert.equal(normalizeAddress("경상남도 거제시 길 2"), "경상남도 거제시 길 2");
});

test("restaurant ids are stable and depend on both name and normalized address", () => {
  const first = createRestaurantId("원아구찜", "울산광역시 남구 돋질로171번길 3");
  const again = createRestaurantId("원아구찜", "울산광역시 남구 돋질로171번길 3");
  const otherAddress = createRestaurantId("원아구찜", "경상남도 남해군 설천면 남양리 94-13");

  assert.equal(first, again);
  assert.notEqual(first, otherAddress);
  assert.match(first, /^restaurant-[0-9a-f]{16}$/u);
});

test("generated data preserves all 245 source records and unique name/address pairs", () => {
  assert.equal(restaurants.length, 245);
  assert.equal(new Set(restaurants.map((restaurant) => restaurant.id)).size, 245);
  assert.equal(
    new Set(restaurants.map((restaurant) => `${restaurant.name}\u0000${restaurant.address}`)).size,
    245,
  );

  const duplicateName = restaurants.filter((restaurant) => restaurant.name === "원아구찜");
  assert.equal(duplicateName.length, 2);
  assert.equal(new Set(duplicateName.map((restaurant) => restaurant.address)).size, 2);
  assert.equal(new Set(duplicateName.map((restaurant) => restaurant.id)).size, 2);
});

test("all abbreviated Gyeongnam addresses are normalized without changing row order", () => {
  assert.equal(restaurants.filter(({ region }) => region === "경상남도").length, 131);
  assert.equal(restaurants.filter(({ address }) => /^경남\s/u.test(address)).length, 0);
  assert.equal(restaurants[0].name, "고귀관");
  assert.equal(restaurants.at(-1).name, "합천명품토종흑돼지");
});

test("unknown source fields stay null instead of being invented", () => {
  for (const restaurant of restaurants) {
    assert.equal(restaurant.lat, null);
    assert.equal(restaurant.lng, null);
    assert.equal(restaurant.phone, null);
    assert.equal(restaurant.hours, null);
    assert.equal(restaurant.priceRange, null);
    assert.equal(restaurant.allergens, null);
  }
});

test("catalogue matches use only public family and taste-tag allowlists", () => {
  const familyIds = new Set(foods.foodFamilies.map(({ id }) => id));
  const tasteTagIds = new Set(foods.tasteTags.map(({ id }) => id));
  const catalogueByName = new Map(foods.foods.map((food) => [food.name, food]));
  const eligible = restaurants.filter((restaurant) => restaurant.recommendationEligible);
  const ineligible = restaurants.filter((restaurant) => !restaurant.recommendationEligible);

  assert.ok(eligible.length >= 100);
  assert.ok(ineligible.length >= 20);

  for (const restaurant of eligible) {
    assert.ok(catalogueByName.has(restaurant.representativeFood));
    assert.ok(familyIds.has(restaurant.foodFamily));
    assert.ok(Array.isArray(restaurant.tasteTags));
    assert.ok(restaurant.tasteTags.length > 0);
    assert.ok(restaurant.tasteTags.every((tag) => tasteTagIds.has(tag)));
    assert.equal(
      restaurant.culturalNote,
      catalogueByName.get(restaurant.representativeFood).culturalNote,
    );
  }

  for (const restaurant of ineligible) {
    assert.equal(restaurant.representativeFood, null);
    assert.equal(restaurant.foodFamily, null);
    assert.equal(restaurant.tasteTags, null);
    assert.equal(restaurant.culturalNote, null);
  }
});

test("known foods are classified and generic cafes are excluded conservatively", () => {
  const byName = new Map(restaurants.map((restaurant) => [restaurant.name, restaurant]));

  assert.equal(byName.get("시골추어탕").representativeFood, "추어탕");
  assert.equal(byName.get("시골추어탕").foodFamily, "soup");
  assert.ok(byName.get("시골추어탕").tasteTags.includes("warmSoup"));

  assert.equal(byName.get("동래할매파전").representativeFood, "동래파전");
  assert.equal(byName.get("동래할매파전").foodFamily, "pancake");

  assert.equal(byName.get("강원도물회").representativeFood, "물회");
  assert.equal(byName.get("전통한우수구레국밥").representativeFood, "수구레국밥");
  assert.equal(byName.get("지리산옻닭").representativeFood, "옻닭");

  assert.equal(byName.get("송스베이커리").recommendationEligible, false);
  assert.equal(byName.get("수안커피컴퍼니").recommendationEligible, false);
  assert.equal(byName.get("대성각").recommendationEligible, false);
  assert.equal(byName.get("왕카이").recommendationEligible, false);
  assert.equal(byName.get("모디포차 1호점").recommendationEligible, false);
});

test("transform rejects malformed rows rather than silently dropping data", () => {
  assert.throws(
    () => transformRows([["식당", "설명만"]]),
    /exactly 3 columns/u,
  );
  assert.throws(
    () => transformRows([["식당", "", "경남 창원시 길 1"]]),
    /empty required value/u,
  );
});
