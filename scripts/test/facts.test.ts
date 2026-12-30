// 요약의 기계적 오류 찾기·고치기와 중복 기사 판정 테스트. 예문은 실제로 저장됐던 것이다.
//   npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { linkDuplicateTopics, samePost, splitDuplicates } from "../collect/dedupe";
import { affectedCount, bigNumbers, numbersDisagree, repairCves, tidyJa } from "../collect/facts";
import type { NewsItem, Topic } from "../../shared/types";

test("큰 수 읽기: 세 언어의 표기를 같은 값으로", () => {
  assert.deepEqual(bigNumbers("22만 9,026건"), [229026]);
  assert.deepEqual(bigNumbers("22万9026件"), [229026]);
  assert.deepEqual(bigNumbers("1억 2천만 달러"), [120_000_000]);
  assert.deepEqual(bigNumbers("$1.2 billion"), [1_200_000_000]);
  assert.deepEqual(bigNumbers("2026년 12월 CVE-2026-139281, 702조 위반, 버전 9.1.1.0200, 14명"), []);
});

const sum = (ko: string, ja: string, en: string) => ({ summaryKo: [ko], summaryJa: [ja], summaryEn: [en] });
test("한 언어만 숫자가 다른 요약", () => {
  assert.equal(numbersDisagree(sum("100만 달러 미만", "10万ドル未満", "under $100,000")), true);
  assert.equal(numbersDisagree(sum("최대 700만788건", "最大700万788件", "up to 7,007 IDs")), true);
  // 어림수, 한쪽에만 있는 수, 빈 언어는 오류가 아니다
  assert.equal(numbersDisagree(sum("약 23만 건", "22万9026件", "229,026 records")), false);
  assert.equal(numbersDisagree(sum("약 5만 건", "被害を公表", "disclosed a breach")), false);
  assert.equal(numbersDisagree({ ...sum("100만 달러", "10万ドル", ""), summaryEn: [] }), false);
});

test("잘린 CVE 번호만 되돌린다", () => {
  assert.equal(repairCves("취약점(CVE-2026-13928 1)을", ["CVE-2026-139281"]), "취약점(CVE-2026-139281)을");
  assert.equal(repairCves("(CVE-2026-11149)", ["CVE-2026-111497", "CVE-2026-48356"]), "(CVE-2026-111497)");
  for (const [s, known] of [
    ["CVE-2026-11149", ["CVE-2026-111497", "CVE-2026-111498"]], // 어느 것인지 모른다
    ["CVE-2026-1114", ["CVE-2026-1114", "CVE-2026-11149"]],
    ["CVE-2025-8088", ["CVE-2026-111497"]],
    ["CVE-2026-111497 2건", ["CVE-2026-111497"]],
  ] as const)
    assert.equal(repairCves(s, [...known]), s);
});

test("동사 뒤의 である만 뗀다", () => {
  assert.equal(tidyJa("不正アクセスを確認したである。"), "不正アクセスを確認した。");
  assert.equal(tidyJa("漏えいした可能性があるである。"), "漏えいした可能性がある。");
  assert.equal(tidyJa("確認されていないである"), "確認されていない");
  assert.equal(tidyJa("不正コードを仕込んだである。"), "不正コードを仕込んだ。");
  for (const s of ["時間を短縮する狙いである。", "情報を公開したものである。", "原因は設定ミスである。", "修正したのである。"])
    assert.equal(tidyJa(s), s);
});

const post = (sourceId: string, title: string, url: string, publishedAt: string) => ({ sourceId, title, url, publishedAt });
test("같은 글: 주소가 바뀌어도 알아보고, 정기 공지는 구분한다", () => {
  const a = post("eset", "GTA VI isn’t out yet", "https://www.welivesecurity.com/en/scams/gta-vi-isnt-out-yet-scams-full-swing/", "2026-11-19T10:00:00Z");
  const b = post("eset", "GTA VI scams", "https://www.eset.com/blog/en/scams/gta-vi-isnt-out-yet-scams-full-swing/", "2026-11-19T10:00:00Z");
  assert.equal(samePost(a, b), true);
  assert.equal(samePost(a, { ...b, sourceId: "other" }), false);
  const w1 = post("jpcert", "Weekly Report: Apache", "https://www.jpcert.or.jp/wr/2026/wr261021.html", "2026-10-21T00:00:00Z");
  assert.equal(samePost(w1, { ...w1, url: "https://www.jpcert.or.jp/wr/2026/wr261105.html", publishedAt: "2026-11-05T00:00:00Z" }), false);
  assert.equal(samePost(w1, { ...w1, title: "Weekly Report: PHP" }), false); // 번호뿐인 주소는 근거가 아니다
});

test("중복 정리: 먼저 수집한 기사를 남기고 순서는 그대로", () => {
  const n = (id: string, url: string, collectedAt: string) =>
    ({ ...post("eset", "Same title", url, "2026-12-01T00:00:00Z"), id, collectedAt }) as NewsItem;
  const r = splitDuplicates([n("new", "https://b/x", "2026-12-21T00:00:00Z"), n("old", "https://a/x", "2026-12-01T00:00:00Z")]);
  assert.deepEqual(r.kept.map((x) => x.id), ["old"]);
  assert.deepEqual(r.dropped.map((d) => [d.item.id, d.keep.id]), [["new", "old"]]);
  // 없어지는 토픽의 공유 링크는 남는 토픽으로
  const topics = [
    { id: "t-new", articleIds: ["new"], aliases: ["t-older"] },
    { id: "t-old", articleIds: ["old", "etc"] },
    { id: "t-mixed", articleIds: ["new", "etc2"] },
  ] as Topic[];
  linkDuplicateTopics(topics, r.dropped);
  assert.deepEqual(topics.map((t) => t.aliases), [["t-older"], ["t-new", "t-older"], undefined]);
});

test("피해 인원·건수: 가장 큰 값을 읽고, 금액·연도와 작은 수는 세지 않는다", () => {
  assert.equal(affectedCount(["고객정보 최대 2,757만 건 유출", "직원 16,215명분"]), 27_570_000);
  assert.equal(affectedCount(["1억 2천만 명의 개인정보"]), 120_000_000);
  assert.equal(affectedCount(["최대 388만 5,771건"]), 3_885_771);
  assert.equal(affectedCount(["약 3만8천 개 계정", "1만여 명"]), 38_000);
  assert.equal(affectedCount(["2026년 12월 8천만 달러 탈취", "용의자 5명 체포"]), null);
});
