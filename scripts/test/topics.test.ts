// 토픽 묶기 테스트. 모델 응답은 가짜 fetch로 대신해 API를 부르지 않는다.
//   npm test
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import type { NewsItem, Topic } from "../../shared/types";
import { updateTopics } from "../collect/topics";

process.env.ANTHROPIC_API_KEY = "test"; // 가짜 fetch만 쓰므로 어디에도 나가지 않는다
const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

/** 요청마다 answer가 돌려준 값을 모델의 구조화된 응답처럼 준다 */
function fakeModel(answer: (prompt: string) => unknown) {
  const prompts: string[] = [];
  globalThis.fetch = async (_url, init) => {
    const prompt = JSON.parse(String(init?.body)).messages[0].content as string;
    prompts.push(prompt);
    const body = {
      id: "m",
      type: "message",
      role: "assistant",
      model: "test",
      stop_reason: "end_turn",
      content: [{ type: "text", text: JSON.stringify(answer(prompt)) }],
      usage: { input_tokens: 1, output_tokens: 1 },
    };
    return new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
  };
  return prompts;
}

const article = (id: string, day: number, over: Partial<NewsItem> = {}) =>
  ({
    id,
    url: `https://example.com/${id}`,
    title: `Title ${id}`,
    titleKo: `제목 ${id}`,
    titleJa: `題名 ${id}`,
    titleEn: `Title ${id}`,
    summaryKo: ["요약"],
    summaryJa: ["要約"],
    summaryEn: ["Summary"],
    sourceId: "s",
    sourceName: "S",
    sourceKind: "news",
    sourceRegion: "INTL",
    regions: ["INTL"],
    nature: "사건",
    attackTypes: [],
    sectors: [],
    entities: { cves: [], actors: [], orgs: [] },
    techniques: [],
    iocTypes: [],
    publishedAt: `2026-12-${String(day).padStart(2, "0")}T00:00:00.000Z`,
    collectedAt: `2026-12-${String(day).padStart(2, "0")}T00:00:00.000Z`,
    ...over,
  }) as unknown as NewsItem;

const run = (news: NewsItem[], prev: Topic[], useLlm: boolean) =>
  updateTopics(news, prev, null, { useLlm, isConfigError: () => false });
const synth = {
  titleKo: "합친 제목",
  titleJa: "統合題名",
  titleEn: "Merged",
  summaryKo: ["합친 요약"],
  summaryJa: ["発表したである。"],
  summaryEn: ["Merged summary"],
};

test("모델이 없으면 기사마다 토픽 하나, 사라진 기사만 있던 토픽은 버린다", async () => {
  const first = await run([article("a", 1), article("b", 2)], [], false);
  assert.equal(first.topics.length, 2);
  assert.equal(first.stats.created, 2);
  const next = await run([article("b", 2)], first.topics, false);
  assert.deepEqual(next.topics.map((t) => t.articleIds), [["b"]]);
  assert.equal(next.topics[0].id, first.topics.find((t) => t.articleIds[0] === "b")!.id);
});

test("같은 사건으로 답하면 있던 토픽에 넣고 통합 요약을 다시 만든다", async () => {
  const { topics } = await run([article("a", 1)], [], false);
  fakeModel((p) => (p.includes('"articles":[{"id":"A1"') ? { assignments: [{ article: "A1", topic: "T1" }] } : synth));
  const r = await run([article("a", 1), article("b", 2)], topics, true);
  assert.equal(r.topics.length, 1);
  assert.equal(r.topics[0].id, topics[0].id); // 공유 링크가 끊기지 않게 id는 그대로
  assert.deepEqual(r.topics[0].articleIds, ["b", "a"]); // 최신순
  assert.equal(r.topics[0].titleKo, "합친 제목");
  assert.deepEqual(r.topics[0].summaryJa, ["発表した。"]);
  assert.equal(r.stats.synthesized, 1);
});

test("같은 배치의 새 기사끼리도 묶는다", async () => {
  fakeModel((p) =>
    p.includes('"topics":')
      ? { assignments: [{ article: "A1", topic: "new" }, { article: "A2", topic: "A1" }] }
      : synth,
  );
  const r = await run([article("a", 1), article("b", 2)], [], true);
  assert.deepEqual(r.topics.map((t) => t.articleIds), [["b", "a"]]);
});

test("주간 정리 글은 모델에 묻지 않고 따로 둔다", async () => {
  const prompts = fakeModel(() => ({ assignments: [] }));
  const r = await run([article("d", 3, { title: "⚡ Weekly Recap: many things" })], [], true);
  assert.equal(r.topics.length, 1);
  assert.equal(prompts.length, 0);
});
