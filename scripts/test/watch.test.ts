// 속보 감시 Worker 테스트: 새 기사가 있을 때만, 그리고 정해진 분에만 수집기를 부르는지. 피드·GitHub·KV는 가짜다.
//   npm test
import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";

// Worker 전용 타입(KVNamespace 등)이 루트 타입 검사에 섞이지 않게 경로를 변수로 불러온다
const path = "../../worker/src/index";
type Run = (event: { scheduledTime: number }, env: object) => Promise<void>;
const scheduled: Run = async (event, env) => (await import(path)).default.scheduled(event, env);

const realFetch = globalThis.fetch;
const logs = { log: console.log, warn: console.warn, error: console.error };
let kv: Record<string, string>;
let dispatched: number;
let link: string;
let title: string;
let github: number;
const env = {
  SEEN: { get: async (k: string) => kv[k] ?? null, put: async (k: string, v: string) => void (kv[k] = v) },
  GITHUB_TOKEN: "test",
  GITHUB_REPO: "o/r",
  WORKFLOW: "update.yml",
};
/** 매시 minute분에 한 번 돌린다 */
const at = (minute: number) => scheduled({ scheduledTime: Date.UTC(2026, 11, 23, 3, minute) }, env);

beforeEach(() => {
  kv = {};
  dispatched = 0;
  github = 204;
  link = "https://example.com/1";
  title = "Ransomware attack hits hospital";
  console.log = console.warn = console.error = () => {};
  globalThis.fetch = async (url) => {
    if (String(url).startsWith("https://api.github.com/")) {
      dispatched++;
      return new Response(github === 204 ? null : "no", { status: github });
    }
    const date = new Date().toUTCString();
    return new Response(
      `<rss><item><title><![CDATA[${title}]]></title><link>${link}</link><pubDate>${date}</pubDate></item></rss>`,
    );
  };
});
afterEach(() => {
  globalThis.fetch = realFetch;
  Object.assign(console, logs);
});

test("처음에는 기억만 하고, 새 기사가 나오면 한 번만 부른다", async () => {
  await at(5);
  assert.equal(dispatched, 0);
  await at(6);
  assert.equal(dispatched, 0);
  link = "https://example.com/2";
  await at(7);
  assert.equal(dispatched, 1);
  await at(8);
  assert.equal(dispatched, 1);
});

test("새 기사가 없어도 2분과 32분에는 부른다", async () => {
  await at(5);
  for (const m of [2, 32, 33]) await at(m);
  assert.equal(dispatched, 2);
});

test("GitHub가 거절하면 기억하지 않고 다음 분에 다시 부른다", async () => {
  await at(5);
  link = "https://example.com/2";
  github = 500;
  await at(7);
  github = 204;
  await at(8);
  assert.equal(dispatched, 2);
  await at(9);
  assert.equal(dispatched, 2);
});
