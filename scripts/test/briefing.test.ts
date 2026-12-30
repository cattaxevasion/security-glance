// 오늘의 브리핑 순위 테스트. 모델은 부르지 않는다.
//   npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Briefing, NewsItem, Topic, VulnData } from "../../shared/types";
import { rankForBriefing, toBriefing } from "../collect/briefing";

const NOW = Date.parse("2026-12-20T21:00:00Z");
const ago = (hours: number) => new Date(NOW - hours * 3600_000).toISOString();
const YESTERDAY = { date: "2026-12-20", generatedAt: ago(24) };

/** 기사마다 [매체, 몇 시간 전] */
function world() {
  const news = new Map<string, NewsItem>();
  const topics: Topic[] = [];
  const add = (id: string, articles: [string, number][], over: Partial<Topic> = {}) => {
    const items = articles.map(([sourceName, h], i) => {
      const n = { id: `${id}-${i}`, sourceName, publishedAt: ago(h), collectedAt: ago(h), titleKo: id, summaryKo: [] } as unknown as NewsItem;
      news.set(n.id, n);
      return n;
    });
    const times = items.map((n) => n.publishedAt).sort();
    topics.push({
      id,
      nature: "사건",
      regions: ["INTL"],
      attackTypes: [],
      entities: { cves: [], actors: [], orgs: [] },
      articleIds: items.map((n) => n.id),
      sources: [...new Set(articles.map(([s]) => s))],
      firstSeen: times[0],
      lastUpdated: times.at(-1),
      ...over,
    } as unknown as Topic);
  };
  const rank = (prev: unknown[] = [], vulns: unknown = null, today = "2026-12-21") =>
    rankForBriefing(topics, prev as Briefing[], news, vulns as VulnData | null, NOW, today);
  return { add, rank, ids: (...a: Parameters<typeof rank>) => rank(...a).map((r) => r.topic.id) };
}

const briefed = (...ids: string[]) => ({ ...YESTERDAY, items: ids.map((topicId) => ({ topicId })) });

test("브리핑 순위: 몇 주 된 큰 사건에 후속 기사 한 건이 붙어도 오늘 터진 사건이 위", () => {
  const w = world();
  w.add("오래된 큰 사건", [["A", 480], ["B", 470], ["C", 460], ["D", 450], ["E", 440], ["A", 5]]);
  w.add("오늘 사건", [["A", 6], ["B", 4]]);
  assert.deepEqual(w.ids(), ["오늘 사건", "오래된 큰 사건"]);
});

test("브리핑 순위: 오래된 사건도 오늘 여러 매체가 다시 다루면 위로", () => {
  const w = world();
  w.add("다시 커진 사건", [["A", 480], ["A", 5], ["B", 5], ["C", 4], ["D", 3], ["E", 2]]);
  w.add("오늘 사건", [["A", 6]]);
  assert.deepEqual(w.ids(), ["다시 커진 사건", "오늘 사건"]);
});

test("브리핑 순위: 같은 매체의 여러 기사는 한 곳으로 세고, 뒤늦게 들어온 옛 글은 세지 않는다", () => {
  const w = world();
  w.add("한 매체", [["A", 5], ["A", 4], ["A", 3]]);
  assert.equal(w.rank()[0].newSources, 1);
  const late = world();
  late.add("옛 글", [["A", 800]]);
  late.add("오늘", [["A", 5]]);
  const only = late.rank();
  assert.deepEqual(only.map((r) => r.topic.id), ["오늘"]);
});

test("브리핑 순위: 며칠에 걸쳐 한두 곳씩 다룬 사건은 안 실은 동안의 매체를 모아 센다", () => {
  const w = world();
  w.add("천천히 퍼짐", [["A", 60], ["B", 40], ["C", 5]]);
  w.add("멈춤", [["A", 60], ["B", 40]]);
  const n = (prev: unknown[]) => Object.fromEntries(w.rank(prev).map((r) => [r.topic.id, r.newSources]));
  assert.deepEqual(n([briefed()]), { "천천히 퍼짐": 3, 멈춤: 0 });
  // 이미 실었으면 그 뒤의 보도만
  assert.equal(n([briefed(), { date: "2026-12-19", generatedAt: ago(48), items: [{ topicId: "천천히 퍼짐" }] }])["천천히 퍼짐"], 2);
});

test("브리핑 순위: 유출 규모가 클수록 위, 규모를 모르면 가운데", () => {
  const w = world();
  const leak = { attackTypes: ["정보유출" as const] };
  w.add("362건 유출", [["A", 5]], leak);
  w.add("규모를 모르는 유출", [["A", 5]], leak);
  w.add("1,118만 건 유출", [["A", 5]], leak);
  assert.deepEqual(w.ids(), ["1,118만 건 유출", "규모를 모르는 유출", "362건 유출"]);
});

test("브리핑 순위: KEV에 새로 오른 취약점은 점수가 옅어지지 않는다", () => {
  const w = world();
  const cve = (id: string) => ({ nature: "취약점 공지" as const, entities: { cves: [id], actors: [], orgs: [] } });
  w.add("예전에 등록", [["A", 240], ["A", 5]], cve("CVE-1"));
  w.add("오늘 등록", [["A", 240], ["A", 5]], cve("CVE-2"));
  const vulns = { kev: [{ cveID: "CVE-1", dateAdded: "2026-12-11" }, { cveID: "CVE-2", dateAdded: "2026-12-20" }], mentioned: {} };
  assert.deepEqual(w.ids([], vulns), ["오늘 등록", "예전에 등록"]);
});

test("브리핑 순위: 이미 실은 토픽은 그 뒤 매체 2곳 이상이 새로 다뤄야 다시 후보", () => {
  const w = world();
  w.add("실음", [["A", 40], ["A", 5], ["A", 4]]);
  w.add("커짐", [["A", 40], ["A", 5], ["B", 4]], { aliases: ["예전 id"] });
  for (const id of ["x", "y"]) w.add(id, [["A", 6]]);
  assert.deepEqual(w.ids([briefed("실음", "예전 id")]).sort(), ["x", "y", "커짐"]);
  // 오늘 브리핑을 다시 만들 때는 오늘 실은 것을 반복으로 보지 않는다
  assert.ok(w.ids([briefed("실음")], null, YESTERDAY.date).includes("실음"));
});

test("브리핑 순위: 새 토픽이 3개보다 적으면 이미 실은 토픽으로 모자란 만큼만, 맨 뒤에 채운다", () => {
  const w = world();
  w.add("실음1", [["A", 40], ["A", 5]], { regions: ["JP"] });
  w.add("실음2", [["A", 40], ["A", 5]]);
  w.add("새1", [["A", 6]], { nature: "정책·법규" });
  w.add("새2", [["A", 5]], { nature: "정책·법규" });
  assert.deepEqual(w.ids([briefed("실음1", "실음2")]), ["새2", "새1", "실음1"]);
});

test("브리핑 순위: 주간 정리 글은 후보가 아니다", () => {
  const w = world();
  w.add("주간 정리", [["A", 5]], { digest: true });
  assert.deepEqual(w.ids(), []);
});

test("브리핑: 싣는 순서는 모델이 적은 순서가 아니라 순위대로, 같은 토픽은 한 번만", () => {
  const it = (topic: string) => ({
    topic,
    titleKo: topic, titleJa: "", titleEn: "",
    bodyKo: "", bodyJa: "", bodyEn: "",
    whyKo: "", whyJa: "", whyEn: "",
  });
  const keys = new Map(["T1", "T2", "T3"].map((k) => [k, `id-${k}`]));
  const made = toBriefing(
    { headlineKo: "", headlineJa: "", headlineEn: "", items: [it("T3"), it("T1"), it("T9"), it(" T3 ")] },
    keys,
    "2026-12-21",
  );
  assert.deepEqual(made?.items.map((x) => x.topicId), ["id-T1", "id-T3"]);
});
