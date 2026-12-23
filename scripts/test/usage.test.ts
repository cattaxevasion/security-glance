// API 사용량 기록 테스트: 요금 어림, 잘린 응답도 세기, 날짜별로 쌓기.
//   npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { flushUsage, meteredFetch, total, toUsage } from "../collect/usage";

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≠ ${b}`);

test("요금 어림: 캐시 쓰기·읽기와 긴 프롬프트 단가", () => {
  const each = { input_tokens: 1e4, cache_creation_input_tokens: 1e4, cache_read_input_tokens: 1e4, output_tokens: 1e4 };
  near(toUsage("claude-haiku-5-5", each).usd, 0.00735);
  near(toUsage("claude-haiku-5-5", { input_tokens: 200_000, output_tokens: 1000 }).usd, 0.1025);
  near(toUsage("claude-sonnet-5-5", { input_tokens: 1000, output_tokens: 1000 }).usd, 0.012);
  assert.equal(toUsage("모르는 모델", { input_tokens: 5, output_tokens: 5 }).usd, 0);
});

test("응답은 그대로 넘기고, 잘린 응답도 세고, 오류 응답은 세지 않는다", async () => {
  const original = globalThis.fetch;
  const reply = (status: number, body: unknown) => {
    globalThis.fetch = async () => new Response(JSON.stringify(body), { status });
  };
  try {
    const ask = () => meteredFetch("브리핑")("https://example.com");
    const cut = { model: "claude-haiku-5-5", stop_reason: "max_tokens", usage: { input_tokens: 10, output_tokens: 20 } };
    reply(200, cut);
    assert.deepEqual(await (await ask()).json(), cut);
    await ask();
    reply(529, { error: {} });
    assert.equal((await ask()).status, 529);
  } finally {
    globalThis.fetch = original;
  }
  const first = flushUsage({ "2026-08-01": {}, "2026-12-22": {} }, "2026-12-23");
  assert.equal(total(first.run).calls, 2);
  assert.deepEqual(Object.keys(first.log), ["2026-12-22", "2026-12-23"]);
  // 비운 뒤에는 더하지 않는다
  assert.deepEqual(flushUsage(first.log, "2026-12-23").log, first.log);
});
