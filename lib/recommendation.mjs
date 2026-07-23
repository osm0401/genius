export const TASTE_TAGS = Object.freeze([
  "spicy",
  "warmSoup",
  "hearty",
  "chewy",
  "crispy",
  "light",
]);

export const ALLOWED_FOOD_FAMILIES = Object.freeze([
  "soup",
  "stew",
  "noodle",
  "rice",
  "grilled",
  "fried",
  "pancake",
  "dumpling",
  "riceCake",
  "porridge",
  "meat",
  "seafood",
  "vegetable",
  "fermented",
  "other",
]);

// `other` is useful while classifying incomplete source data, but is too vague
// to be a useful recommendation result.
export const RECOMMENDABLE_FOOD_FAMILIES = Object.freeze(
  ALLOWED_FOOD_FAMILIES.filter((family) => family !== "other"),
);

export const DEFAULT_GROQ_MODEL = "openai/gpt-oss-20b";
export const ALLOWED_GROQ_MODELS = Object.freeze([
  DEFAULT_GROQ_MODEL,
  "openai/gpt-oss-120b",
]);
export const GROQ_ENDPOINT =
  "https://api.groq.com/openai/v1/chat/completions";

const DEFAULT_TIMEOUT_MS = 8_000;
const DEFAULT_RETRIES = 1;
const DEFAULT_RETRY_DELAY_MS = 250;
const SERVER_RATE_LIMIT_WINDOW_MS = 10 * 60 * 1_000;
const SERVER_RATE_LIMIT_MAX_REQUESTS = 20;
const serverRateLimitBuckets = new Map();
let serverRateLimitChecks = 0;

const TASTE_PROFILES = Object.freeze({
  spicy: {
    label: "매콤함",
    keywords: [
      "스트레스",
      "짜증",
      "화가",
      "화나",
      "분노",
      "답답",
      "지루",
      "매콤",
      "매운",
      "얼큰",
      "기분 전환",
    ],
    reason: "매콤한 자극이 답답하거나 지루한 기분을 환기하기 좋아요.",
  },
  warmSoup: {
    label: "따뜻한 국물",
    keywords: [
      "피곤",
      "비 오",
      "비가",
      "장마",
      "추워",
      "추운",
      "쌀쌀",
      "위로",
      "외로",
      "우울",
      "슬프",
      "따뜻",
      "국물",
      "지쳤",
      "지친",
    ],
    reason: "따뜻한 국물이 몸과 마음을 편안하게 달래는 한 끼가 될 수 있어요.",
  },
  hearty: {
    label: "든든함",
    keywords: [
      "배고",
      "허기",
      "운동",
      "공부",
      "야근",
      "일을 오래",
      "에너지",
      "든든",
      "굶",
      "힘이 없",
    ],
    reason: "든든한 음식이 포만감과 필요한 에너지를 채우는 데 잘 어울려요.",
  },
  chewy: {
    label: "쫄깃한 식감",
    keywords: ["심심", "입이 심심", "간식", "쫄깃", "씹", "출출"],
    reason: "쫄깃한 식감이 오래 씹는 재미와 만족감을 더해 줘요.",
  },
  crispy: {
    label: "바삭함",
    keywords: [
      "스트레스",
      "기분 전환",
      "특별",
      "바삭",
      "신나",
      "재미",
      "색다른",
    ],
    reason: "바삭한 소리와 식감으로 한 끼의 분위기를 산뜻하게 바꿀 수 있어요.",
  },
  light: {
    label: "담백함",
    keywords: [
      "피곤",
      "속이",
      "속 불편",
      "소화",
      "건강",
      "가볍",
      "부담",
      "담백",
      "아프",
      "회복",
      "컨디션",
    ],
    reason: "자극이 적고 담백한 음식이라 편안하게 먹기 좋아요.",
  },
});

const FAMILY_PREFERENCES = Object.freeze({
  spicy: ["stew", "noodle", "riceCake", "meat", "seafood", "rice"],
  warmSoup: ["soup", "stew", "porridge", "noodle", "dumpling"],
  hearty: ["rice", "meat", "grilled", "stew", "noodle", "dumpling"],
  chewy: ["riceCake", "noodle", "dumpling", "seafood"],
  crispy: ["fried", "pancake", "grilled"],
  light: ["porridge", "soup", "vegetable", "fermented", "seafood"],
});

export class RecommendationValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = "RecommendationValidationError";
    // The local development server treats this stable code as a 400 response.
    this.code = "INVALID_MOOD";
  }
}

export class GroqServiceError extends Error {
  constructor(message, status = undefined) {
    super(message);
    this.name = "GroqServiceError";
    this.status = status;
  }
}

export class GroqTimeoutError extends GroqServiceError {
  constructor() {
    super("Groq request timed out");
    this.name = "GroqTimeoutError";
  }
}

function countCharacters(value) {
  return Array.from(value).length;
}

function unique(values) {
  return [...new Set(values)];
}

export function resolveGroqModel(value) {
  return ALLOWED_GROQ_MODELS.includes(value) ? value : DEFAULT_GROQ_MODEL;
}

function getHeaderValue(headers, name) {
  if (!headers) return undefined;
  if (typeof headers.get === "function") return headers.get(name) ?? undefined;
  return headers[name] ?? headers[name.toLowerCase()];
}

export function getClientIp(request) {
  const forwarded = getHeaderValue(request?.headers, "x-forwarded-for");
  if (typeof forwarded === "string" && forwarded.length > 0) {
    return forwarded.split(",")[0].trim();
  }

  const realIp = getHeaderValue(request?.headers, "x-real-ip");
  return realIp || request?.socket?.remoteAddress || "unknown";
}

function pruneServerRateLimitBuckets(now) {
  for (const [key, bucket] of serverRateLimitBuckets) {
    if (now - bucket.windowStartedAt >= SERVER_RATE_LIMIT_WINDOW_MS) {
      serverRateLimitBuckets.delete(key);
    }
  }
}

export function isRateLimited(ip, now = Date.now()) {
  serverRateLimitChecks += 1;
  if (
    serverRateLimitChecks % 100 === 0 ||
    serverRateLimitBuckets.size > 5_000
  ) {
    pruneServerRateLimitBuckets(now);
  }

  const key = ip || "unknown";
  let bucket = serverRateLimitBuckets.get(key);
  if (
    !bucket ||
    now - bucket.windowStartedAt >= SERVER_RATE_LIMIT_WINDOW_MS
  ) {
    bucket = { count: 0, windowStartedAt: now };
  }

  bucket.count += 1;
  serverRateLimitBuckets.set(key, bucket);
  return bucket.count > SERVER_RATE_LIMIT_MAX_REQUESTS;
}

export function resetServerRateLimitForTests() {
  serverRateLimitBuckets.clear();
  serverRateLimitChecks = 0;
}

export function validateRecommendationRequest(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new RecommendationValidationError("요청 본문은 JSON 객체여야 합니다.");
  }

  if (typeof input.mood !== "string") {
    throw new RecommendationValidationError("기분을 글로 입력해 주세요.");
  }

  const mood = input.mood.trim();
  const moodLength = countCharacters(mood);
  if (moodLength < 2) {
    throw new RecommendationValidationError("기분을 2자 이상 입력해 주세요.");
  }
  if (moodLength > 300) {
    throw new RecommendationValidationError("기분은 300자 이하로 입력해 주세요.");
  }

  const rawExcluded = input.excludedFoodFamilies ?? [];
  if (!Array.isArray(rawExcluded)) {
    throw new RecommendationValidationError(
      "제외 음식 계열은 배열이어야 합니다.",
    );
  }
  if (rawExcluded.some((family) => typeof family !== "string")) {
    throw new RecommendationValidationError(
      "제외 음식 계열 값이 올바르지 않습니다.",
    );
  }

  const excludedFoodFamilies = unique(rawExcluded);
  const unknownFamilies = excludedFoodFamilies.filter(
    (family) => !ALLOWED_FOOD_FAMILIES.includes(family),
  );
  if (unknownFamilies.length > 0) {
    throw new RecommendationValidationError(
      "알 수 없는 음식 계열이 포함되어 있습니다.",
    );
  }

  const availableFamilies = RECOMMENDABLE_FOOD_FAMILIES.filter(
    (family) => !excludedFoodFamilies.includes(family),
  );
  if (availableFamilies.length === 0) {
    throw new RecommendationValidationError(
      "추천 가능한 음식 계열을 하나 이상 남겨 주세요.",
    );
  }

  return { mood, excludedFoodFamilies };
}

export function inferTasteTags(mood) {
  const normalizedMood = mood.toLocaleLowerCase("ko-KR");
  const scored = TASTE_TAGS.map((tag, index) => {
    const score = TASTE_PROFILES[tag].keywords.reduce(
      (total, keyword) =>
        total + (normalizedMood.includes(keyword.toLocaleLowerCase("ko-KR")) ? 1 : 0),
      0,
    );
    return { tag, score, index };
  })
    .filter(({ score }) => score > 0)
    .sort((left, right) => right.score - left.score || left.index - right.index);

  if (scored.length === 0) {
    return ["warmSoup"];
  }

  return scored.slice(0, 2).map(({ tag }) => tag);
}

export function rankFoodFamilies(tasteTags, excludedFoodFamilies = []) {
  const excluded = new Set(excludedFoodFamilies);
  const scores = new Map();

  for (const tag of tasteTags) {
    const preferences = FAMILY_PREFERENCES[tag] ?? [];
    preferences.forEach((family, index) => {
      if (!excluded.has(family)) {
        const weight = preferences.length - index;
        scores.set(family, (scores.get(family) ?? 0) + weight);
      }
    });
  }

  const ranked = [...scores.entries()]
    .sort((left, right) => {
      const scoreDifference = right[1] - left[1];
      if (scoreDifference !== 0) return scoreDifference;
      return (
        RECOMMENDABLE_FOOD_FAMILIES.indexOf(left[0]) -
        RECOMMENDABLE_FOOD_FAMILIES.indexOf(right[0])
      );
    })
    .map(([family]) => family);

  if (ranked.length < 5) {
    for (const family of RECOMMENDABLE_FOOD_FAMILIES) {
      if (!excluded.has(family) && !ranked.includes(family)) {
        ranked.push(family);
      }
      if (ranked.length === 5) break;
    }
  }

  return ranked.slice(0, 5);
}

function buildFallbackReason(tasteTags) {
  const labels = tasteTags.map((tag) => TASTE_PROFILES[tag].label).join("·");
  const reasons = tasteTags
    .map((tag) => TASTE_PROFILES[tag].reason)
    .join(" ");
  return `지금은 ${labels} 맛이 잘 어울려요. ${reasons}`;
}

export function createRuleBasedRecommendation(input) {
  const { mood, excludedFoodFamilies } = validateRecommendationRequest(input);
  const tasteTags = inferTasteTags(mood);

  return {
    tasteTags,
    rankedFoodFamilies: rankFoodFamilies(tasteTags, excludedFoodFamilies),
    reason: buildFallbackReason(tasteTags),
  };
}

export function buildGroqJsonSchema(excludedFoodFamilies = []) {
  const availableFamilies = RECOMMENDABLE_FOOD_FAMILIES.filter(
    (family) => !excludedFoodFamilies.includes(family),
  );

  return {
    name: "mood_food_recommendation",
    strict: true,
    schema: {
      type: "object",
      properties: {
        tasteTags: {
          type: "array",
          items: { type: "string", enum: [...TASTE_TAGS] },
          minItems: 1,
          maxItems: 3,
        },
        rankedFoodFamilies: {
          type: "array",
          items: { type: "string", enum: availableFamilies },
          minItems: 1,
          maxItems: Math.min(5, availableFamilies.length),
        },
        reason: {
          type: "string",
          minLength: 1,
          maxLength: 240,
        },
      },
      required: ["tasteTags", "rankedFoodFamilies", "reason"],
      additionalProperties: false,
    },
  };
}

export function validateModelRecommendation(
  value,
  excludedFoodFamilies = [],
) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new GroqServiceError("Groq returned an invalid result");
  }
  if (!Array.isArray(value.tasteTags) || value.tasteTags.length === 0) {
    throw new GroqServiceError("Groq returned invalid taste tags");
  }
  if (
    value.tasteTags.some(
      (tag) => typeof tag !== "string" || !TASTE_TAGS.includes(tag),
    )
  ) {
    throw new GroqServiceError("Groq returned a taste tag outside the allowlist");
  }
  if (
    !Array.isArray(value.rankedFoodFamilies) ||
    value.rankedFoodFamilies.length === 0
  ) {
    throw new GroqServiceError("Groq returned invalid food families");
  }

  const excluded = new Set(excludedFoodFamilies);
  if (
    value.rankedFoodFamilies.some(
      (family) =>
        typeof family !== "string" ||
        !RECOMMENDABLE_FOOD_FAMILIES.includes(family) ||
        excluded.has(family),
    )
  ) {
    throw new GroqServiceError(
      "Groq returned a food family outside the allowlist",
    );
  }
  if (typeof value.reason !== "string" || value.reason.trim().length === 0) {
    throw new GroqServiceError("Groq returned an invalid reason");
  }

  const tasteTags = unique(value.tasteTags).slice(0, 3);
  const rankedFoodFamilies = unique(value.rankedFoodFamilies).slice(0, 5);
  const reason = value.reason.trim();
  if (countCharacters(reason) > 240) {
    throw new GroqServiceError("Groq returned a reason that is too long");
  }

  return { tasteTags, rankedFoodFamilies, reason };
}

function getRetryDelay(response, fallbackDelayMs) {
  const retryAfter = response?.headers?.get?.("retry-after");
  if (!retryAfter) return fallbackDelayMs;

  const seconds = Number(retryAfter);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1_000, 750);
  }

  return fallbackDelayMs;
}

function wait(milliseconds) {
  if (milliseconds <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

export async function fetchGroqJsonWithRetry(
  url,
  options,
  {
    fetchImpl = globalThis.fetch,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    retries = DEFAULT_RETRIES,
    retryDelayMs = DEFAULT_RETRY_DELAY_MS,
  } = {},
) {
  if (typeof fetchImpl !== "function") {
    throw new GroqServiceError("Fetch is not available");
  }

  const deadline = Date.now() + timeoutMs;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const remainingMs = deadline - Date.now();
    if (remainingMs <= 0) throw new GroqTimeoutError();

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), remainingMs);

    try {
      const response = await fetchImpl(url, {
        ...options,
        signal: controller.signal,
      });

      if (response.ok) {
        return await response.json();
      }

      const isRetryable = response.status === 429 || response.status >= 500;
      if (!isRetryable || attempt === retries) {
        throw new GroqServiceError(
          `Groq request failed with status ${response.status}`,
          response.status,
        );
      }

      // Consume a small error response when possible so the connection can be
      // reused. Its contents are intentionally never logged.
      try {
        await response.text?.();
      } catch {
        // A failed drain does not change the retry decision.
      }

      clearTimeout(timer);
      const delayMs = getRetryDelay(response, retryDelayMs * (attempt + 1));
      if (Date.now() + delayMs >= deadline) throw new GroqTimeoutError();
      await wait(delayMs);
    } catch (error) {
      if (error instanceof GroqServiceError) throw error;
      if (controller.signal.aborted || error?.name === "AbortError") {
        throw new GroqTimeoutError();
      }
      throw new GroqServiceError("Groq request failed");
    } finally {
      clearTimeout(timer);
    }
  }

  throw new GroqServiceError("Groq request failed");
}

export async function requestGroqRecommendation(
  input,
  {
    apiKey,
    model = DEFAULT_GROQ_MODEL,
    fetchImpl = globalThis.fetch,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    retries = DEFAULT_RETRIES,
    retryDelayMs = DEFAULT_RETRY_DELAY_MS,
  } = {},
) {
  const { mood, excludedFoodFamilies } = validateRecommendationRequest(input);
  if (typeof apiKey !== "string" || apiKey.trim().length === 0) {
    throw new GroqServiceError("Groq API key is not configured");
  }

  const availableFamilies = RECOMMENDABLE_FOOD_FAMILIES.filter(
    (family) => !excludedFoodFamilies.includes(family),
  );
  const response = await fetchGroqJsonWithRetry(
    GROQ_ENDPOINT,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: resolveGroqModel(model),
        messages: [
          {
            role: "system",
            content: [
              "당신은 한국 전통 음식의 맛 계열을 고르는 추천 도우미입니다.",
              `tasteTags는 다음 값만 사용하세요: ${TASTE_TAGS.join(", ")}.`,
              `rankedFoodFamilies는 다음 값만 사용하세요: ${availableFamilies.join(", ")}.`,
              "사용자의 감정에 공감하되 의학적 효과를 단정하지 마세요.",
              "식당명, 주소, 전화번호, 가격, 영업시간, 알레르기 정보를 만들지 마세요.",
              "reason은 한국어 1~2문장, 240자 이하로 작성하세요.",
            ].join("\n"),
          },
          {
            role: "user",
            content: JSON.stringify({ mood, excludedFoodFamilies }),
          },
        ],
        response_format: {
          type: "json_schema",
          json_schema: buildGroqJsonSchema(excludedFoodFamilies),
        },
      }),
    },
    { fetchImpl, timeoutMs, retries, retryDelayMs },
  );

  const content = response?.choices?.[0]?.message?.content;
  let parsed;
  try {
    parsed = typeof content === "string" ? JSON.parse(content) : content;
  } catch {
    throw new GroqServiceError("Groq returned malformed JSON");
  }

  return validateModelRecommendation(parsed, excludedFoodFamilies);
}

export async function recommendMood(
  input,
  {
    apiKey,
    model = DEFAULT_GROQ_MODEL,
    fetchImpl = globalThis.fetch,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    retries = DEFAULT_RETRIES,
    retryDelayMs = DEFAULT_RETRY_DELAY_MS,
  } = {},
) {
  const normalizedInput = validateRecommendationRequest(input);

  if (typeof apiKey === "string" && apiKey.trim().length > 0) {
    try {
      return await requestGroqRecommendation(normalizedInput, {
        apiKey,
        model,
        fetchImpl,
        timeoutMs,
        retries,
        retryDelayMs,
      });
    } catch (error) {
      if (error instanceof RecommendationValidationError) throw error;
      // Service, timeout, and malformed-model responses all fall back locally.
      // The error and mood are deliberately not logged.
    }
  }

  return createRuleBasedRecommendation(normalizedInput);
}

// Compatibility entrypoint used by the dependency-free local Node server.
// Supplying apiKey: "" explicitly is useful for deterministic local tests.
export async function createRecommendation(input, options = {}) {
  const environment =
    typeof process === "object" && process?.env ? process.env : {};
  const hasApiKeyOption = Object.prototype.hasOwnProperty.call(
    options,
    "apiKey",
  );

  return recommendMood(input, {
    ...options,
    apiKey: hasApiKeyOption ? options.apiKey : environment.GROQ_API_KEY,
    model: resolveGroqModel(options.model ?? environment.GROQ_MODEL),
  });
}
