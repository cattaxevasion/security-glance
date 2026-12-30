// 테마 색 점검: 어느 테마를 골라도 글자가 읽히는지(WCAG AA 4.5:1), 스토리 배경이 한 가지 색으로 칠해지지 않는지.
// 색을 바꾸거나 테마를 더할 때 눈으로만 보면 옅은 바탕 위 작은 글자를 놓치기 쉽다.
//   npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { NATURES } from "../../shared/taxonomy";
import { STRINGS } from "../../src/i18n";
import {
  ALERT,
  ALERT_FILL,
  ALERT_SOFT,
  INK,
  MUTED,
  NATURE_TEXT,
  PAPER,
  THEME_IDS,
  THEMES,
  WARN,
  natureColors,
} from "../../src/components/palette";

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const readable = (text: string, bg: string, what: string, min = 4.5) =>
  assert.ok(contrast(text, bg) >= min, `${what}: ${text} / ${bg} = ${contrast(text, bg).toFixed(2)}`);

for (const id of THEME_IDS) {
  const c = THEMES[id];
  test(`${id}: 글자가 바탕에서 4.5:1 이상`, () => {
    readable(c.onHeader, c.header, "상단 띠");
    for (const bg of [PAPER, c.soft, c.header]) {
      readable(INK, bg, "본문");
      readable(MUTED, bg, "보조 글자");
      readable(c.accentHover, bg, "고른 항목");
      // 상단 띠의 수집 상태, 목록에서 고른 행 위의 표지
      readable(ALERT, bg, "경보");
      readable(WARN, bg, "주의");
    }
    for (const bg of [PAPER, c.soft]) readable(c.accent, bg, "링크");
    readable(PAPER, c.accent, "버튼");
    readable(PAPER, c.accentHover, "버튼 (올렸을 때)");
  });

  test(`${id}: 스토리 카드와 상세 패널 머리의 글자`, () => {
    for (const bg of c.mesh) readable(INK, bg, "스토리 첫 장");
    for (const nature of NATURES)
      for (const bg of natureColors(nature, c.blend)) {
        readable(INK, bg, nature);
        readable(MUTED, bg, `${nature} 보조`);
        readable(NATURE_TEXT[nature], bg, `${nature} 표지`);
      }
  });

  test(`${id}: 스토리 배경은 서로 다른 색 세 가지`, () => {
    assert.equal(new Set(c.mesh).size, 3);
    for (const nature of NATURES) assert.equal(new Set(natureColors(nature, c.blend)).size, 3, nature);
  });

  test(`${id}: 설정에 보일 이름이 세 언어에 있다`, () => {
    for (const t of Object.values(STRINGS)) assert.ok(t.themes[id]);
  });
}

test("경보 색", () => {
  readable(PAPER, ALERT_FILL, "속보 라벨");
  readable(ALERT, ALERT_SOFT, "주목 표지");
});
