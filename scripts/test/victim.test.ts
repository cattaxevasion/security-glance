// '최근 공격받은 회사' 목록에 올릴 이름 고르기. 실제로 들어온 제목으로 확인한다.
//   npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Topic } from "../../shared/types";
import { victimOf } from "../../shared/victim";

const topic = (titleKo: string, titleJa: string, titleEn: string, orgs: readonly string[], over: Partial<Topic> = {}) =>
  ({ nature: "사건", regions: ["INTL"], titleKo, titleJa, titleEn, entities: { cves: [], actors: [], orgs: [...orgs] }, ...over }) as Topic;

test("제목에 나온 피해 회사를 고른다", () => {
  assert.equal(
    victimOf(topic("영국 통신사 보다폰 디지털 시스템 무단 접근", "", "Vodafone Digital Systems Accessed", ["Vodafone", "Three"])),
    "Vodafone",
  );
  assert.equal(
    victimOf(topic("일본축구협회(JFA) 서비스에 불법 접근", "日本サッカー協会のサービスに不正アクセス", "", ["日本サッカー協会（JFA）"])),
    "日本サッカー協会（JFA）",
  );
});

test("본문을 못 읽은 글도 제목으로 확인되면 고른다", () => {
  const t = topic("ezTaxReturn 데이터 유출, 260만 명 영향", "", "ezTaxReturn Data Breach", ["ezTaxReturn"], { weak: true });
  assert.equal(victimOf(t), "ezTaxReturn");
});

test("일본 기사는 운영 회사가 제목에 없으면 서비스 이름을 고른다", () => {
  const orgs = ["サードウェーブ", "ドスパラ", "Yotpo"];
  const t = topic("드스파라 부정 접속, 고객 개인정보 유출 가능성", "ドスパラに不正アクセス", "", orgs, { regions: ["JP"] });
  assert.equal(victimOf(t), "ドスパラ");
  const ikea = topic("이케아, 위탁업체 불법 접근으로 회원 정보 유출", "イケア、委託先への不正アクセス", "", ["イケア・ジャパン"], { regions: ["JP"] });
  assert.equal(victimOf(ikea), "イケア・ジャパン");
});

test("보안업체나 피해 회사의 고객은 고르지 않는다", () => {
  assert.equal(victimOf(topic("새 악성코드, WhatsApp 세션 탈취", "", "New Malware Steals WhatsApp Sessions", ["Acronis", "WhatsApp"])), undefined);
  assert.equal(
    victimOf(topic("Telegram 창업자의 법무법인, 사이버공격 피해 확인", "", "Telegram Founder's Law Firm Hit", ["Darrois", "Telegram"])),
    undefined,
  );
});

test("공격이 아닌 사고, 여러 사건을 모은 글, 다른 성격의 글은 뺀다", () => {
  assert.equal(victimOf(topic("개인정보가 담긴 USB 분실, 유출 가능성 - 슈난시", "周南市", "", ["周南市"], { regions: ["JP"] })), undefined);
  const args = ["Citrix 침해", "", "Citrix Breach", ["Citrix"]] as const;
  assert.equal(victimOf(topic(...args)), "Citrix");
  assert.equal(victimOf(topic(...args, { digest: true })), undefined);
  assert.equal(victimOf(topic(...args, { nature: "취약점 공지" })), undefined);
});
