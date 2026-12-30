// 스토리 카드 그림 고르기: 내용에 맞는 그림인지, 비슷한 소식이 이어져도 덜 겹치는지.
//   npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { ATTACK_TYPES, NATURES, SECTORS, type AttackType, type Nature, type Sector } from "../../shared/taxonomy";
import { pickScenes } from "../../src/components/scene";

const topic = (nature: Nature, attackTypes: AttackType[] = [], sectors: Sector[] = []) => ({ nature, attackTypes, sectors });

test("업종은 왼쪽, 공격 유형은 오른쪽 그림이 된다", () => {
  assert.deepEqual(pickScenes([topic("사건", ["랜섬웨어"], ["의료"])]), [{ place: "hospital", act: "ransom" }]);
});

test("사건이 아닌 글은 공격 유형 대신 성격을 그린다", () => {
  assert.equal(pickScenes([topic("취약점 공지", ["취약점 악용"])])[0].act, "bug");
  assert.equal(pickScenes([topic("체포·수사", ["랜섬웨어"])])[0].act, "gavel");
});

test("앞 카드에 나온 그림은 되도록 피한다", () => {
  const xs = pickScenes([
    topic("사건", ["정보유출"], ["유통·서비스"]),
    topic("사건", ["정보유출", "계정 탈취"], ["유통·서비스", "금융"]),
  ]);
  assert.deepEqual(xs, [
    { place: "shop", act: "leak" },
    { place: "bank", act: "key" },
  ]);
});

test("다른 태그가 없으면 겹치더라도 내용에 맞는 그림을 쓴다", () => {
  const same = topic("사건", ["랜섬웨어"], ["금융"]);
  assert.deepEqual(pickScenes([same, same])[1], { place: "bank", act: "ransom" });
});

test("자주 겹치는 업종과 유형은 다른 그림으로 바꿔 쓴다", () => {
  const same = topic("사건", ["정보유출"], ["IT·클라우드"]);
  const xs = pickScenes([same, same, same]);
  assert.equal(new Set(xs.map((x) => x.place)).size, 3);
  assert.equal(new Set(xs.map((x) => x.act)).size, 3);
});

test("태그가 비었거나 토픽이 없어도 그림이 있다", () => {
  for (const x of pickScenes([topic("사건"), undefined])) assert.ok(x.place && x.act);
});

test("모든 태그에 그림이 있다", () => {
  for (const s of SECTORS) assert.ok(pickScenes([topic("사건", [], [s])])[0].place, s);
  for (const a of ATTACK_TYPES) assert.ok(pickScenes([topic("사건", [a])])[0].act, a);
  for (const n of NATURES) assert.ok(pickScenes([topic(n)])[0].act, n);
});
