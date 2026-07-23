import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

import {
  createRecommendation,
  getClientIp,
  isRateLimited
} from "./lib/recommendation.mjs";

const ROOT = fileURLToPath(new URL(".", import.meta.url));
const PUBLIC_DIR = join(ROOT, "public");
const PORT = Number(process.env.PORT || 4173);

const MIME_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp"
};

function sendJson(response, status, body) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  response.end(JSON.stringify(body));
}

function setSecurityHeaders(response) {
  response.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  );
  response.setHeader("Referrer-Policy", "no-referrer");
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("X-Frame-Options", "DENY");
}

async function readJsonBody(request) {
  let raw = "";

  for await (const chunk of request) {
    raw += chunk;
    if (raw.length > 16_384) {
      throw new Error("PAYLOAD_TOO_LARGE");
    }
  }

  try {
    return JSON.parse(raw || "{}");
  } catch {
    throw new Error("INVALID_JSON");
  }
}

async function handleRecommendation(request, response) {
  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    return sendJson(response, 405, { error: "POST 요청만 사용할 수 있어요." });
  }

  const clientIp = getClientIp(request);
  if (isRateLimited(clientIp)) {
    return sendJson(response, 429, {
      error: "요청이 잠시 많아요. 잠깐 뒤 다시 시도해 주세요."
    });
  }

  try {
    const body = await readJsonBody(request);
    const result = await createRecommendation(body);
    return sendJson(response, 200, result);
  } catch (error) {
    const status =
      error?.code === "INVALID_MOOD" || error?.message === "INVALID_JSON"
        ? 400
        : error?.message === "PAYLOAD_TOO_LARGE"
          ? 413
          : 500;

    return sendJson(response, status, {
      error:
        status === 400
          ? "기분을 2자 이상 300자 이하로 적어 주세요."
          : status === 413
            ? "입력 내용이 너무 길어요."
            : "추천을 준비하지 못했어요. 다시 시도해 주세요."
    });
  }
}

async function serveStatic(request, response) {
  const requestUrl = new URL(request.url, `http://${request.headers.host}`);
  let pathname = decodeURIComponent(requestUrl.pathname);
  if (pathname === "/") pathname = "/index.html";

  const safePath = normalize(pathname).replace(/^(\.\.[/\\])+/, "");
  const absolutePath = join(PUBLIC_DIR, safePath);

  if (!absolutePath.startsWith(PUBLIC_DIR)) {
    response.writeHead(403);
    return response.end("Forbidden");
  }

  try {
    const fileStat = await stat(absolutePath);
    if (!fileStat.isFile()) throw new Error("NOT_A_FILE");
    const body = await readFile(absolutePath);
    const extension = extname(absolutePath).toLowerCase();
    const cacheControl =
      extension === ".html" || extension === ".js" || extension === ".css"
        ? "no-cache"
        : "public, max-age=86400";

    response.writeHead(200, {
      "Content-Type": MIME_TYPES[extension] || "application/octet-stream",
      "Cache-Control": cacheControl
    });
    response.end(body);
  } catch {
    response.writeHead(404, {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    });
    response.end("Not found");
  }
}

const server = createServer(async (request, response) => {
  setSecurityHeaders(response);

  try {
    if (request.url?.startsWith("/api/recommend")) {
      await handleRecommendation(request, response);
      return;
    }

    await serveStatic(request, response);
  } catch {
    if (!response.headersSent) {
      sendJson(response, 500, { error: "서버 오류가 발생했어요." });
    } else {
      response.end();
    }
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`WEMEMBER: http://127.0.0.1:${PORT}`);
});
