// 저장된 예전 기사를 지금 형식으로 바꾸는 테스트. 잘못되면 90일치 기사가 한꺼번에 지워지거나 화면이 깨진다.
//   npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { migrate, type LegacyNewsItem } from "../collect/migrate";
import type { Source } from "../collect/rss";
import { EXCLUDED_NATURE } from "../collect/summarize";

const sources = [{ id: "bc", kind: "news", lang: "en" }] as unknown as Source[];
const old = (over: object = {}) =>
  ({
    id: "a1",
    url: "https://example.com/1",
    title: "Flaw &#x5b;CVE-2026-12345&#x5d; exploited",
    titleKo: "취약점 악용",
    sourceId: "bc",
    sourceRegion: "INTL",
    regions: ["KR", "JP"],
    nature: "사건",
    summary: ["예전 요약"],
    socPoint: "예전 필드",
    entities: { cves: [], actors: [], orgs: [] },
    ...over,
  }) as unknown as LegacyNewsItem;

test("예전 기사: 이름이 바뀐 필드를 옮기고 빈 필드를 채운다", () => {
  const [n] = migrate([old()], sources);
  assert.deepEqual(n.summaryKo, ["예전 요약"]);
  assert.equal("summary" in n || "socPoint" in n, false);
  assert.deepEqual(n.regions, ["JP"]);
  assert.equal(n.title, "Flaw [CVE-2026-12345] exploited");
  assert.equal(n.titleEn, n.title); // 영어 매체는 원제목이 영어 제목
  assert.equal(n.sourceKind, "news");
  assert.deepEqual([n.summaryJa, n.summaryEn, n.techniques, n.iocTypes], [[], [], [], []]);
  assert.equal(n.titleJa, "");
});

test("지울 기사만 지운다", () => {
  const kept = migrate(
    [
      old({ id: "ok" }),
      old({ id: "nature", nature: EXCLUDED_NATURE }),
      old({ id: "kr", sourceRegion: "KR" }),
      old({ id: "url", url: "javascript:alert(1)" }),
      old({ id: "empty", summary: [] }),
    ],
    sources,
  );
  assert.deepEqual(kept.map((n) => n.id), ["ok"]);
});

test("두 번 돌려도 결과가 같다 (수집할 때마다 돈다)", () => {
  const once = migrate([old({ summaryJa: ["修正したである。"] })], sources);
  assert.deepEqual(once[0].summaryJa, ["修正した。"]);
  assert.deepEqual(migrate(structuredClone(once), sources), once);
});
