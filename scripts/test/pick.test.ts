// 브리핑에 실을 토픽 정하기 테스트. 모델 응답은 가짜 fetch로 대신해 API를 부르지 않는다.
//   npm test
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import type { Briefing, NewsItem, Topic } from "../../shared/types";
import { maybeBriefing, type Ranked } from "../collect/briefing";
import { choose, type Verdict } from "../collect/pick";

process.env.ANTHROPIC_API_KEY = "test"; // 가짜 fetch만 쓰므로 어디에도 나가지 않는다
const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

/** 점수와 새 매체 수만 있는 후보. 순위는 적은 순서 */
const cands = (...xs: [score: number, newSources: number][]) =>
  xs.map(([score, newSources], i) => ({ topic: { id: `t${i + 1}`, titleKo: `토픽 ${i + 1}` }, score, newSources, fresh: [], ageDays: 0 }) as unknown as Ranked);
const v = (n: number, skip: Verdict["skip"], sameAs = ""): Verdict => ({ topic: `T${n}`, note: "근거", skip, sameAs });
const none = () => false;
const ids = (ds: ReturnType<typeof choose>) => ds.filter((d) => d.picked).map((d) => d.topicId);
const seven = () => cands([90, 4], [80, 4], [70, 3], [60, 1], [58, 3], [56, 2], [54, 2]);

test("고르기: 이유가 없으면 순위대로 5개, 판정이 아예 없어도 순위대로", () => {
  const all = [1, 2, 3, 4, 5, 6, 7].map((n) => v(n, "none"));
  assert.deepEqual(ids(choose(seven(), all, none)), ["t1", "t2", "t3", "t4", "t5"]);
  assert.deepEqual(ids(choose(seven(), [], none)), ["t1", "t2", "t3", "t4", "t5"]);
  assert.equal(choose(seven(), all, none)[5].reason, "full");
});

test("고르기: 이유가 있는 토픽만 빼고 다음 순위로 채우며, 이유와 근거를 남긴다", () => {
  const ds = choose(seven(), [v(4, "not_incident")], none);
  assert.deepEqual(ids(ds), ["t1", "t2", "t3", "t5", "t6"]);
  assert.equal(ds[3].reason, "not_incident");
  assert.equal(ds[3].note, "근거");
});

test("고르기: 조건에 맞지 않는 이유는 받아들이지 않는다", () => {
  const ds = choose(
    seven(),
    [
      v(2, "similar", "T5"), // 순위가 더 낮은 토픽과 같다고 함
      v(3, "minor"), // 매체 3곳이 새로 다룸
      v(4, "repeat"), // 실은 적이 없음
      v(1, "same_kind"), // 아직 실은 것이 없음
    ],
    none,
  );
  assert.deepEqual(ids(ds), ["t1", "t2", "t3", "t4", "t5"]);
  assert.deepEqual(ds.slice(0, 4).map((d) => d.overruled), ["same_kind", "similar", "minor", "repeat"]);
});

test("고르기: 같은 사건은 먼저 실은 것이 있을 때만 빼고, 실은 적 있는 토픽은 반복으로 뺄 수 있다", () => {
  assert.deepEqual(ids(choose(seven(), [v(2, "similar", "T1")], none)), ["t1", "t3", "t4", "t5", "t6"]);
  assert.deepEqual(ids(choose(seven(), [v(1, "repeat")], (id) => id === "t1")), ["t2", "t3", "t4", "t5", "t6"]);
});

test("고르기: 자리가 남으면 종류가 겹친 것은 5개까지, 다른 이유로 뺀 것은 3개까지만 되살린다", () => {
  const five = cands([90, 1], [80, 1], [70, 1], [60, 1], [50, 1]);
  assert.deepEqual(ids(choose(five, [v(4, "same_kind")], none)), ["t1", "t2", "t3", "t4", "t5"]);
  assert.deepEqual(ids(choose(five, [v(1, "minor"), v(2, "minor"), v(3, "not_incident")], none)), ["t1", "t4", "t5"]);
  // 같은 사건은 모자라도 두 번 싣지 않는다
  assert.deepEqual(ids(choose(five.slice(0, 3), [v(2, "similar", "T1")], none)), ["t1", "t3"]);
});

test("고르기: 기사가 적은 날은 점수가 낮은 토픽으로 네 번째부터 채우지 않는다", () => {
  const ds = choose(cands([35, 1], [26, 1], [24, 1], [24, 1], [20, 1]), [], none);
  assert.deepEqual(ids(ds), ["t1", "t2", "t3"]);
  assert.equal(ds[3].reason, "low");
});

// ── 고르기 → 쓰기 전체 흐름 ──

type Req = { system: string; payload: { id: string; previously?: unknown; newArticles?: { title: string }[] }[] };

/** 요청마다 answer가 돌려준 값을 모델의 구조화된 응답처럼 준다. null이면 형식이 깨진 응답 */
function fakeModel(answer: (r: Req) => unknown) {
  const reqs: Req[] = [];
  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(String(init?.body));
    const r = { system: String(body.system), payload: JSON.parse(body.messages[0].content) } as Req;
    reqs.push(r);
    const a = answer(r);
    const message = {
      id: "m", type: "message", role: "assistant", model: "test", stop_reason: "end_turn",
      content: a === null ? [] : [{ type: "text", text: JSON.stringify(a) }],
      usage: { input_tokens: 1, output_tokens: 1 },
    };
    return new Response(JSON.stringify(message), { status: 200, headers: { "content-type": "application/json" } });
  };
  return reqs;
}

const ago = (hours: number) => new Date(Date.now() - hours * 3600_000).toISOString();
function world() {
  const news: NewsItem[] = [];
  const topic = (id: string, sources: string[], olderHours?: number): Topic => {
    const add = (s: string, h: number) => {
      news.push({ id: `${id}-${s}-${h}`, sourceName: s, publishedAt: ago(h), collectedAt: ago(h), titleKo: `${id} ${h}시간 전`, summaryKo: ["요약"] } as unknown as NewsItem);
      return `${id}-${s}-${h}`;
    };
    const articleIds = [...sources.map((s) => add(s, 5)), ...(olderHours ? [add("Z", olderHours)] : [])];
    return {
      id, titleKo: id, summaryKo: ["요약"], nature: "사건", regions: ["INTL"], attackTypes: [],
      entities: { cves: [], actors: [], orgs: [] }, articleIds, sources, firstSeen: ago(olderHours ?? 5), lastUpdated: ago(5),
    } as unknown as Topic;
  };
  const topics = [topic("가", ["A", "B", "C", "D", "E"], 60), topic("나", ["A", "B", "C"]), topic("다", ["A", "B"]), topic("라", ["A"])];
  const prev = [{ date: "2000-01-01", generatedAt: ago(30), items: [{ topicId: "가", bodyKo: "지난 글", whyKo: "지난 이유" }] }] as unknown as Briefing[];
  return { news, topics, prev };
}
const item = (topic: string) => ({
  topic, titleKo: topic, titleJa: "", titleEn: "", bodyKo: "", bodyJa: "", bodyEn: "", whyKo: "", whyJa: "", whyEn: "",
});
const write = (r: Req) => ({ headlineKo: "h", headlineJa: "", headlineEn: "", items: r.payload.map((p) => item(p.id)) });
const isPick = (r: Req) => r.system.includes("건너뛸 이유가 있는지만");

test("브리핑: 판정에서 뺀 토픽은 쓰는 단계에 넘기지 않고, 이어지는 토픽에는 새 기사와 지난 글을 함께 준다", async () => {
  const w = world();
  const reqs = fakeModel((r) => (isPick(r) ? { verdicts: r.payload.map((_, i) => v(i + 1, i === 2 ? "not_incident" : "none")) } : write(r)));
  const { briefings, log, note } = await maybeBriefing(w.topics, w.prev, true, w.news, null);
  assert.equal(reqs.length, 2);
  assert.deepEqual(briefings[0].items.map((i) => i.topicId), ["가", "나", "라"]);
  assert.deepEqual(log?.decisions.map((d) => d.reason ?? "실음"), ["실음", "실음", "not_incident", "실음"]);
  assert.equal(note, undefined);
  const [first, second] = reqs[1].payload;
  assert.deepEqual(first.previously, { date: "2000-01-01", body: "지난 글", why: "지난 이유" });
  assert.ok(first.newArticles?.every((a) => a.title === "가 5시간 전")); // 지난 브리핑 뒤의 기사만
  assert.equal(second.newArticles, undefined);
});

test("브리핑: 판정이 끝내 실패하면 순위대로 싣고 그 사실을 남긴다", async () => {
  const w = world();
  fakeModel((r) => (isPick(r) ? null : write(r)));
  const { briefings, note } = await maybeBriefing(w.topics, w.prev, true, w.news, null);
  assert.deepEqual(briefings[0].items.map((i) => i.topicId), ["가", "나", "다", "라"]);
  assert.match(note ?? "", /판정 없이 순위대로/);
});

test("브리핑: 쓰는 단계가 토픽을 빠뜨리면 다음 단계로 다시 쓴다", async () => {
  const w = world();
  let writes = 0;
  fakeModel((r) => {
    if (isPick(r)) return { verdicts: r.payload.map((_, i) => v(i + 1, "none")) };
    const full = write(r);
    return writes++ ? full : { ...full, items: full.items.slice(1) };
  });
  const { briefings, note } = await maybeBriefing(w.topics, w.prev, true, w.news, null);
  assert.equal(writes, 2);
  assert.equal(briefings[0].items.length, 4);
  assert.match(note ?? "", /토픽 1개 빠짐/);
});
