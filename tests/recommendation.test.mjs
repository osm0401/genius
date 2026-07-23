import test from "node:test";
import assert from "node:assert/strict";

import handler, {
  parseRequestBody,
  resetRateLimitForTests,
} from "../api/recommend.js";
import {
  DEFAULT_GROQ_MODEL,
  GROQ_ENDPOINT,
  RecommendationValidationError,
  buildGroqJsonSchema,
  createRecommendation,
  createRuleBasedRecommendation,
  getClientIp,
  isRateLimited,
  recommendMood,
  requestGroqRecommendation,
  resetServerRateLimitForTests,
  validateRecommendationRequest,
  validateModelRecommendation,
} from "../lib/recommendation.mjs";

test("기분 입력은 2~300자로 제한한다", () => {
  assert.throws(
    () => validateRecommendationRequest({ mood: " " }),
    RecommendationValidationError,
  );
  assert.throws(
    () => validateRecommendationRequest({ mood: "가".repeat(301) }),
    RecommendationValidationError,
  );
  assert.deepEqual(validateRecommendationRequest({ mood: "  피곤해  " }), {
    mood: "피곤해",
    excludedFoodFamilies: [],
  });
});

test("제외 음식 계열은 allowlist를 검증한다", () => {
  assert.throws(
    () =>
      validateRecommendationRequest({
        mood: "기분 전환이 필요해",
        excludedFoodFamilies: ["not-a-family"],
      }),
    /알 수 없는 음식 계열/,
  );
});

test("규칙 추천은 제공된 맛 매핑을 사용하고 제외 계열을 제거한다", () => {
  const result = createRuleBasedRecommendation({
    mood: "오늘 너무 화가 나고 스트레스를 받아서 기분 전환이 필요해",
    excludedFoodFamilies: ["stew", "fried"],
  });

  assert.ok(result.tasteTags.includes("spicy"));
  assert.ok(result.tasteTags.includes("crispy"));
  assert.equal(result.rankedFoodFamilies.includes("stew"), false);
  assert.equal(result.rankedFoodFamilies.includes("fried"), false);
  assert.ok(result.rankedFoodFamilies.length > 0);
  assert.match(result.reason, /매콤함/);
});

test("strict JSON schema는 제외 계열과 other를 모델 후보에서 뺀다", () => {
  const schema = buildGroqJsonSchema(["stew"]);
  const familyEnum =
    schema.schema.properties.rankedFoodFamilies.items.enum;

  assert.equal(schema.strict, true);
  assert.equal(schema.schema.additionalProperties, false);
  assert.equal(familyEnum.includes("stew"), false);
  assert.equal(familyEnum.includes("other"), false);
});

test("모델 결과는 tag/family allowlist와 제외 계열을 다시 검증한다", () => {
  assert.throws(
    () =>
      validateModelRecommendation({
        tasteTags: ["imaginary"],
        rankedFoodFamilies: ["soup"],
        reason: "추천 이유",
      }),
    /taste tag/,
  );

  assert.throws(
    () =>
      validateModelRecommendation(
        {
          tasteTags: ["warmSoup"],
          rankedFoodFamilies: ["stew"],
          reason: "추천 이유",
        },
        ["stew"],
      ),
    /food family/,
  );
});

test("Groq 요청은 기본 모델과 strict schema를 사용한다", async () => {
  let capturedUrl;
  let capturedOptions;
  const fetchImpl = async (url, options) => {
    capturedUrl = url;
    capturedOptions = options;
    return {
      ok: true,
      status: 200,
      async json() {
        return {
          choices: [
            {
              message: {
                content: JSON.stringify({
                  tasteTags: ["warmSoup"],
                  rankedFoodFamilies: ["soup", "porridge"],
                  reason: "따뜻한 국물로 편안한 한 끼를 즐겨 보세요.",
                }),
              },
            },
          ],
        };
      },
    };
  };

  const result = await requestGroqRecommendation(
    {
      mood: "비가 와서 따뜻한 위로가 필요해",
      excludedFoodFamilies: ["stew"],
    },
    { apiKey: "test-secret", fetchImpl },
  );

  const requestBody = JSON.parse(capturedOptions.body);
  assert.equal(capturedUrl, GROQ_ENDPOINT);
  assert.equal(requestBody.model, DEFAULT_GROQ_MODEL);
  assert.equal(requestBody.response_format.type, "json_schema");
  assert.equal(requestBody.response_format.json_schema.strict, true);
  assert.equal(
    requestBody.response_format.json_schema.schema.properties.rankedFoodFamilies.items.enum.includes(
      "stew",
    ),
    false,
  );
  assert.equal(capturedOptions.headers.Authorization, "Bearer test-secret");
  assert.deepEqual(result.rankedFoodFamilies, ["soup", "porridge"]);
});

test("429 응답은 한 번 재시도한 뒤 성공한다", async () => {
  let attempts = 0;
  const fetchImpl = async () => {
    attempts += 1;
    if (attempts === 1) {
      return {
        ok: false,
        status: 429,
        headers: { get: () => null },
        async text() {
          return "rate limited";
        },
      };
    }
    return {
      ok: true,
      status: 200,
      async json() {
        return {
          choices: [
            {
              message: {
                content: JSON.stringify({
                  tasteTags: ["hearty"],
                  rankedFoodFamilies: ["rice"],
                  reason: "든든한 밥 한 끼가 잘 어울려요.",
                }),
              },
            },
          ],
        };
      },
    };
  };

  const result = await requestGroqRecommendation(
    { mood: "운동하고 배가 많이 고파" },
    {
      apiKey: "test-secret",
      fetchImpl,
      retries: 1,
      retryDelayMs: 0,
    },
  );

  assert.equal(attempts, 2);
  assert.deepEqual(result.tasteTags, ["hearty"]);
});

test("키가 없거나 Groq 결과가 잘못되면 규칙 추천으로 전환한다", async () => {
  const withoutKey = await recommendMood({
    mood: "속이 불편해서 부담 없는 음식이 먹고 싶어",
  });
  assert.ok(withoutKey.tasteTags.includes("light"));

  const invalidFetch = async () => ({
    ok: true,
    status: 200,
    async json() {
      return {
        choices: [
          {
            message: {
              content: JSON.stringify({
                tasteTags: ["made-up"],
                rankedFoodFamilies: ["soup"],
                reason: "잘못된 응답",
              }),
            },
          },
        ],
      };
    },
  });

  const fallback = await recommendMood(
    { mood: "추운 날 따뜻한 국물이 먹고 싶어" },
    { apiKey: "test-secret", fetchImpl: invalidFetch },
  );
  assert.ok(fallback.tasteTags.includes("warmSoup"));
  assert.ok(fallback.rankedFoodFamilies.includes("soup"));
});

test("로컬 서버 호환 entrypoint와 IP 속도 제한을 제공한다", async () => {
  const result = await createRecommendation(
    { mood: "배가 고파서 든든한 음식이 필요해" },
    { apiKey: "" },
  );
  assert.ok(result.tasteTags.includes("hearty"));

  assert.equal(
    getClientIp({
      headers: { "x-forwarded-for": "203.0.113.10, 10.0.0.2" },
    }),
    "203.0.113.10",
  );

  resetServerRateLimitForTests();
  for (let index = 0; index < 20; index += 1) {
    assert.equal(isRateLimited("203.0.113.10", 1_000), false);
  }
  assert.equal(isRateLimited("203.0.113.10", 1_000), true);
  resetServerRateLimitForTests();
});

test("Vercel handler는 메서드와 JSON 본문 오류를 안전하게 처리한다", async () => {
  const makeResponse = () => ({
    headers: {},
    setHeader(name, value) {
      this.headers[name] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return body;
    },
  });

  resetRateLimitForTests();
  const methodResponse = makeResponse();
  await handler({ method: "GET", headers: {} }, methodResponse);
  assert.equal(methodResponse.statusCode, 405);
  assert.equal(methodResponse.headers.Allow, "POST");

  await assert.rejects(
    () => parseRequestBody({ body: "{not-json" }),
    /올바른 JSON/,
  );

  const validationResponse = makeResponse();
  await handler(
    {
      method: "POST",
      headers: { "x-forwarded-for": "203.0.113.20" },
      body: { mood: " " },
    },
    validationResponse,
  );
  assert.equal(validationResponse.statusCode, 400);
  assert.match(validationResponse.body.error, /2자 이상/);
  assert.equal(validationResponse.headers["Cache-Control"], "no-store");
  resetRateLimitForTests();
});
