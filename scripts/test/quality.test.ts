// 콘텐츠 품질 규칙 테스트: 주간 정리 글 알아보기, 요약 속 연도 의심, HTML 문자 참조.
//   npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { suspiciousYear } from "../collect/quality";
import { isDigest } from "../collect/topics";
import { decodeEntities } from "../collect/util";

test("주간 정리 글: 여러 사건을 모은 글만 (JPCERT Weekly Report·월례 패치는 한 사건)", () => {
  for (const title of [
    "26th October – Threat Intelligence Report",
    "⚡ Weekly Recap: This2Shell, That2Shell, Everything's an RCE?",
    "ThreatsDay: AI Secrets Leak, PingCAP Source Theft",
    "In Other News: Tor Exit Relays Hijacked, Banks Spot Rogue AI Agents",
    "AI Threat Landscape Digest: July–August 2026",
    "⚡ Recap: iPhone 0-Day, Halo2Shell, Coinbase Hack and More",
  ])
    assert.equal(isDigest({ title }), true, title);
  for (const title of [
    "Weekly Report: VeloCloud OrchestratorにSQLインジェクションの脆弱性",
    "MS、月例更新で1400件以上の脆弱性に対応 - 一部悪用も",
    "Ivanti Connect Secure zero-day exploited",
  ])
    assert.equal(isDigest({ title }), false, title);
});

const item = (publishedAt: string, title: string, ko: string, ja: string, en: string) => ({
  publishedAt,
  title,
  summaryKo: [ko],
  summaryJa: [ja],
  summaryEn: [en],
});

test("요약 속 연도: 제목에 없는 이전 연도, 언어마다 다른 연도는 의심", () => {
  assert.equal(
    suspiciousYear(item("2026-10-07T22:06:06Z", "IDCFにランサムウェア", "2025년 10월 7일 새벽 공격", "2025年10月7日未明", "On October 7, 2025")),
    true,
  );
  assert.equal(suspiciousYear(item("2026-10-28T00:00:00Z", "Fuji TV", "2025년 10월", "2026年10月", "October 2026")), true);
  assert.equal(suspiciousYear(item("2026-10-28T00:00:00Z", "Breach", "2026년 10월 공격", "2026年10月", "October 2026")), false);
  assert.equal(suspiciousYear(item("2026-10-28T00:00:00Z", "Breach", "피해 수는 약 3만 명", "約3万人", "about 30,000")), false);
  // 제목에 나온 이전 연도는 정상
  assert.equal(suspiciousYear(item("2026-10-28T00:00:00Z", "2025 breach report", "2025년 사고", "2025年の事故", "2025 incident")), false);
});

test("HTML 문자 참조를 글자로", () => {
  assert.equal(decodeEntities("&#x5b;Guest Diary&#x5d; Who&#x3f;"), "[Guest Diary] Who?");
  assert.equal(decodeEntities("伊藤忠サイバー&amp;インテリジェンス"), "伊藤忠サイバー&インテリジェンス");
  assert.equal(decodeEntities("A &unknown; B"), "A &unknown; B");
});
