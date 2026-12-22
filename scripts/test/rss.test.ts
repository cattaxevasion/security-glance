// 피드가 멈췄는지 판정하는 테스트. ESET 피드가 한 달 넘게 '정상'으로 읽히면서 새 글이 없던 것을 놓친 일이 다시 나지 않게.
//   npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { feedPace } from "../collect/rss";

const NOW = Date.parse("2026-12-22T00:00:00Z");
/** 마지막 글이 last일 전이고 every일 간격으로 올라온 피드 */
const feed = (last: number, every: number, n = 10) =>
  Array.from({ length: n }, (_, i) => new Date(NOW - (last + i * every) * 86400_000).toUTCString());

test("자주 쓰던 출처가 2주 넘게 조용하면 끊긴 것으로 본다", () => {
  assert.equal(feedPace(feed(35, 2), NOW).quiet, true);
  assert.equal(feedPace(feed(10, 2), NOW).quiet, false);
});

test("원래 드물게 쓰는 출처는 그 간격만큼 기다린다", () => {
  assert.equal(feedPace(feed(60, 30), NOW).quiet, false);
  assert.equal(feedPace(feed(200, 30), NOW).quiet, true);
});

test("한꺼번에 올린 글이 많아도(간격 0) 2주는 기다린다", () => {
  assert.equal(feedPace(feed(5, 0), NOW).quiet, false);
});

test("날짜가 없거나 깨진 피드는 판정하지 않고, 미래 날짜는 지금으로 본다", () => {
  assert.deepEqual(feedPace([undefined, "not a date"], NOW), {});
  assert.equal(feedPace(feed(-3, 1), NOW).latestAt, new Date(NOW).toISOString());
});
