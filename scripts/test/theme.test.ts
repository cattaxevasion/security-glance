// 화면 색 점검: 글자가 읽히는지(WCAG AA 4.5:1), 스토리 그림의 하늘 위 글자가 읽히는지.
// 색을 바꿀 때 눈으로만 보면 옅은 바탕 위 작은 글자를 놓치기 쉽다.
//   npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { NATURES } from "../../shared/taxonomy";
import {
  ALERT,
  ALERT_FILL,
  ALERT_SOFT,
  INK,
  MUTED,
  NATURE_TEXT,
  ON_HEADER_WARN,
  PAPER,
  SCENE_TONE,
  THEME,
  WARN,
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

const c = THEME;

test("글자가 바탕에서 4.5:1 이상", () => {
  readable(c.onHeader, c.header, "상단 띠");
  // 글자가 아니라 표시등이라 그림 기준(3:1). 옆의 글자는 흰색이다
  readable(ON_HEADER_WARN, c.header, "상단 띠의 표시등", 3);
  for (const bg of [PAPER, c.soft, c.tint]) {
    readable(INK, bg, "본문");
    readable(MUTED, bg, "보조 글자");
    readable(c.accentHover, bg, "고른 항목");
    readable(ALERT, bg, "경보");
    readable(WARN, bg, "주의");
  }
  for (const bg of [PAPER, c.soft]) readable(c.accent, bg, "링크");
  readable(PAPER, c.accent, "버튼");
  readable(PAPER, c.accentHover, "버튼 (올렸을 때)");
});

test("성격 표지와 스토리 그림 위의 글자", () => {
  for (const nature of NATURES) {
    readable(NATURE_TEXT[nature], PAPER, `${nature} 표지`);
    readable(INK, SCENE_TONE[nature].sky, `${nature} 그림 위의 숫자`);
    // 진행 막대는 그림 기준(3:1)
    readable(c.accent, SCENE_TONE[nature].sky, `${nature} 진행 막대`, 3);
  }
});

test("경보 색", () => {
  readable(PAPER, ALERT_FILL, "속보 라벨");
  readable(ALERT, ALERT_SOFT, "주목 표지");
});
