import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const TEST_DIR = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_DIR = path.resolve(TEST_DIR, "..");

const readProjectFile = (...segments) =>
  readFile(path.join(PROJECT_DIR, ...segments), "utf8");

test("Streamlit Cloud entrypoint uses native widgets and bundled public data", async () => {
  const [app, core] = await Promise.all([
    readProjectFile("streamlit_app.py"),
    readProjectFile("streamlit_core.py"),
  ]);

  assert.match(app, /st\.set_page_config\(/u);
  assert.match(app, /st\.container\(width=430\)/u);
  assert.match(app, /st\.pills\(/u);
  assert.match(app, /st\.secrets\.get\("GROQ_API_KEY"\)/u);
  assert.doesNotMatch(app, /components\.v1|<iframe/iu);
  assert.match(core, /"restaurants\.json"/u);
  assert.match(core, /"foods\.json"/u);
});

test("Streamlit canvas keeps a light background through the full viewport", async () => {
  const app = await readProjectFile("streamlit_app.py");

  assert.match(app, /color-scheme:\s*light/u);
  assert.match(app, /background-color:\s*var\(--wm-paper\)\s*!important/u);
  assert.match(app, /\.stApp\s*\{[\s\S]*?min-height:\s*100dvh/u);
  assert.doesNotMatch(app, /background:\s*#e8e3dc/u);
});

test("Naver Map links search by address without a restaurant name", async () => {
  const [browserApp, core] = await Promise.all([
    readProjectFile("public", "app.js"),
    readProjectFile("streamlit_core.py"),
  ]);

  assert.match(
    browserApp,
    /encodeURIComponent\(String\(restaurant\.address \|\| ""\)\.trim\(\)\)/u,
  );
  assert.doesNotMatch(
    browserApp,
    /restaurant\.name\}\s+\$\{restaurant\.address/u,
  );
  assert.match(core, /query = str\(restaurant\.get\("address"\) or ""\)\.strip\(\)/u);
  assert.doesNotMatch(core, /restaurant\.get\('name'\).*restaurant\.get\('address'\)/u);
});

test("recommendation and restaurant details do not render example food images", async () => {
  const [streamlitApp, browserApp, browserIndex] = await Promise.all([
    readProjectFile("streamlit_app.py"),
    readProjectFile("public", "app.js"),
    readProjectFile("public", "index.html"),
  ]);

  assert.doesNotMatch(streamlitApp, /st\.image\(/u);
  assert.doesNotMatch(streamlitApp, /대표 음식 예시 이미지/u);
  assert.doesNotMatch(browserApp, /imageForRestaurant|recommendationImage|randomImage/u);
  assert.doesNotMatch(browserApp, /대표 음식 예시 이미지|대표 음식 예시/u);
  assert.doesNotMatch(browserIndex, /id="recommendationImage"|id="randomImage"/u);
  assert.doesNotMatch(browserIndex, /대표 음식 예시 이미지|대표 음식 예시/u);
});

test("Groq recommendation stays server-side and uses strict allowlisted output", async () => {
  const core = await readProjectFile("streamlit_core.py");

  assert.match(core, /from groq import Groq/u);
  assert.match(core, /"type": "json_schema"/u);
  assert.match(core, /"strict": True/u);
  assert.match(core, /"additionalProperties": False/u);
  assert.match(core, /"openai\/gpt-oss-20b"/u);
  assert.match(core, /"mood": normalized_mood/u);
  assert.doesNotMatch(core, /print\(|logging\.|logger\./u);
});

test("Streamlit deployment files are pinned and contain placeholders only", async () => {
  const [requirements, secretExample, ignore] = await Promise.all([
    readProjectFile("requirements.txt"),
    readProjectFile(".streamlit", "secrets.toml.example"),
    readProjectFile(".gitignore"),
  ]);

  assert.match(requirements, /^streamlit==\d+\.\d+\.\d+$/mu);
  assert.match(requirements, /^groq==\d+\.\d+\.\d+$/mu);
  assert.match(secretExample, /GROQ_API_KEY\s*=\s*"replace-with-your-groq-api-key"/u);
  assert.match(secretExample, /GROQ_MODEL\s*=\s*"openai\/gpt-oss-20b"/u);
  assert.match(ignore, /^\.streamlit\/secrets\.toml$/mu);
  assert.doesNotMatch(secretExample, /gsk_[A-Za-z0-9_-]{16,}/u);
});
