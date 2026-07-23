import {
  RecommendationValidationError,
  recommendMood,
  resolveGroqModel,
} from "../lib/recommendation.mjs";

export const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1_000;
export const RATE_LIMIT_MAX_REQUESTS = 20;
const MAX_BODY_BYTES = 16 * 1_024;
const rateLimitBuckets = new Map();
let rateLimitChecks = 0;

function headerValue(headers, name) {
  if (!headers) return undefined;
  if (typeof headers.get === "function") return headers.get(name) ?? undefined;
  return headers[name] ?? headers[name.toLowerCase()];
}

export function getClientIp(req) {
  const forwarded = headerValue(req?.headers, "x-forwarded-for");
  if (typeof forwarded === "string" && forwarded.length > 0) {
    return forwarded.split(",")[0].trim();
  }

  const realIp = headerValue(req?.headers, "x-real-ip");
  return realIp || req?.socket?.remoteAddress || "unknown";
}

function pruneRateLimitBuckets(now) {
  for (const [key, bucket] of rateLimitBuckets) {
    if (now - bucket.windowStartedAt >= RATE_LIMIT_WINDOW_MS) {
      rateLimitBuckets.delete(key);
    }
  }
}

export function consumeRateLimit(ip, now = Date.now()) {
  rateLimitChecks += 1;
  if (rateLimitChecks % 100 === 0 || rateLimitBuckets.size > 5_000) {
    pruneRateLimitBuckets(now);
  }

  const key = ip || "unknown";
  let bucket = rateLimitBuckets.get(key);
  if (!bucket || now - bucket.windowStartedAt >= RATE_LIMIT_WINDOW_MS) {
    bucket = { count: 0, windowStartedAt: now };
  }

  bucket.count += 1;
  rateLimitBuckets.set(key, bucket);

  const resetAt = bucket.windowStartedAt + RATE_LIMIT_WINDOW_MS;
  return {
    allowed: bucket.count <= RATE_LIMIT_MAX_REQUESTS,
    remaining: Math.max(0, RATE_LIMIT_MAX_REQUESTS - bucket.count),
    retryAfterSeconds: Math.max(1, Math.ceil((resetAt - now) / 1_000)),
  };
}

export function resetRateLimitForTests() {
  rateLimitBuckets.clear();
  rateLimitChecks = 0;
}

async function readStreamBody(req) {
  const chunks = [];
  let size = 0;

  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > MAX_BODY_BYTES) {
      throw new RecommendationValidationError("요청 본문이 너무 큽니다.");
    }
    chunks.push(buffer);
  }

  return Buffer.concat(chunks).toString("utf8");
}

export async function parseRequestBody(req) {
  let body = req?.body;
  if (body === undefined && req?.[Symbol.asyncIterator]) {
    body = await readStreamBody(req);
  }

  if (Buffer.isBuffer(body)) {
    if (body.length > MAX_BODY_BYTES) {
      throw new RecommendationValidationError("요청 본문이 너무 큽니다.");
    }
    body = body.toString("utf8");
  }

  if (typeof body === "string") {
    if (Buffer.byteLength(body, "utf8") > MAX_BODY_BYTES) {
      throw new RecommendationValidationError("요청 본문이 너무 큽니다.");
    }
    if (body.trim().length === 0) return {};
    try {
      return JSON.parse(body);
    } catch {
      throw new RecommendationValidationError(
        "올바른 JSON 요청을 보내 주세요.",
      );
    }
  }

  return body ?? {};
}

function setHeader(res, name, value) {
  if (typeof res?.setHeader === "function") res.setHeader(name, value);
}

export function sendJson(res, statusCode, payload) {
  setHeader(res, "Cache-Control", "no-store");
  setHeader(res, "Content-Type", "application/json; charset=utf-8");

  if (typeof res?.status === "function" && typeof res?.json === "function") {
    return res.status(statusCode).json(payload);
  }

  res.statusCode = statusCode;
  return res.end(JSON.stringify(payload));
}

export default async function handler(req, res) {
  if ((req?.method ?? "").toUpperCase() !== "POST") {
    setHeader(res, "Allow", "POST");
    return sendJson(res, 405, {
      error: "POST 요청만 사용할 수 있습니다.",
    });
  }

  const limit = consumeRateLimit(getClientIp(req));
  setHeader(res, "X-RateLimit-Limit", String(RATE_LIMIT_MAX_REQUESTS));
  setHeader(res, "X-RateLimit-Remaining", String(limit.remaining));
  if (!limit.allowed) {
    setHeader(res, "Retry-After", String(limit.retryAfterSeconds));
    return sendJson(res, 429, {
      error: "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.",
    });
  }

  try {
    const body = await parseRequestBody(req);
    const recommendation = await recommendMood(body, {
      apiKey: process.env.GROQ_API_KEY,
      model: resolveGroqModel(process.env.GROQ_MODEL),
      timeoutMs: 8_000,
      retries: 1,
    });
    return sendJson(res, 200, recommendation);
  } catch (error) {
    if (error instanceof RecommendationValidationError) {
      return sendJson(res, 400, { error: error.message });
    }

    // Never serialize or log the request body, API key, or upstream error.
    return sendJson(res, 500, {
      error: "추천을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.",
    });
  }
}
