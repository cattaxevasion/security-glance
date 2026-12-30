// 화면과 링크 미리보기 이미지(scripts/og)가 같이 쓰는 색. Fluent를 부르지 않아서 이미지 생성 스크립트에서도 읽을 수 있다.
// GOV.UK 디자인 시스템의 색을 따른다: 파란 상단 띠, 흰 바탕, 검정 글자, 파란 링크.
// 글자색은 모두 놓이는 바탕에서 4.5:1 이상이어야 한다 (scripts/test/theme.test.ts가 확인한다).
import type { Nature } from "../../shared/taxonomy";

export const THEME = {
  /** 상단 띠 바탕과 그 위 글자 */
  header: "#1d70b8",
  onHeader: "#ffffff",
  /** 링크·버튼 / 마우스를 올렸을 때 */
  accent: "#1a65a6",
  accentHover: "#0f385c",
  /** 구역 위의 굵은 선, '왜 중요한가' 옆 세로선 */
  bar: "#1d70b8",
  /** 메뉴 줄·차례·마우스를 올린 행의 옅은 바탕 */
  soft: "#f4f8fb",
  /** 고른 항목의 바탕 */
  tint: "#d2e2f1",
  line: "#cecece",
} as const;

/** 본문 글자 / 보조 글자 / 바탕 */
export const INK = "#0b0c0c";
export const MUTED = "#484949";
export const PAPER = "#ffffff";

/** 경보: 지금 위험한 것(주목·속보·랜섬웨어 악용·CVSS 9 이상)에만 쓴다. 여기저기 쓰면 정작 중요한 것이 묻힌다 */
export const ALERT = "#ab2424";
/** 경보 바탕 (흰 글자를 올린다) / 옅은 경보 바탕 */
export const ALERT_FILL = "#ca3535";
export const ALERT_SOFT = "#fcebeb";
/** 주의: 곧 해야 하는 것(조치 기한 임박), 확인이 필요한 것(새 글이 끊긴 출처) */
export const WARN = "#863c10";
/** 보조: 위험도와 상관없는 구분에만 (체포·수사, 벤더 글) */
export const VIOLET = "#54319f";
/** 파란 상단 띠 위의 표시등: 정상 / 새 글이 끊긴 출처 있음. 띠 위에서는 빨강·갈색이 묻혀서 따로 둔다 */
export const ON_HEADER_OK = "#ffffff";
export const ON_HEADER_WARN = "#ffdd00";

/** 성격별 글자·표지 색: 사건은 경보 빨강, 취약점은 주의 갈색, 나머지는 서로 구분되는 색 */
export const NATURE_TEXT: Record<Nature, string> = {
  사건: ALERT,
  "취약점 공지": WARN,
  "체포·수사": VIOLET,
  "정책·법규": "#16548a",
  "연구·리포트": "#0b5c3e",
  "업계 동향": MUTED,
};

// ── 스토리 배경 ──
// 한 가지 색으로 칠하지 않고 세 가지 색이 번지게 한다. GOV.UK의 파랑·청록·보라·초록·주황·빨강을
// 옅게 쓰되, 흰색만 섞어 탁해 보이지 않게 한다.
/** 첫 장·마지막 장: 파랑 → 청록 → 보라 */
export const STORY_MESH: [string, string, string] = ["#b3d6f7", "#bdece9", "#dcd3fb"];

/** 성격별 번짐 색. 스토리 카드, 상세 패널 머리, 링크 미리보기 이미지가 같은 색을 쓴다. 끝 색은 상단 띠와 이어지는 파랑·청록 */
export const NATURE_WASH: Record<Nature, [string, string, string]> = {
  사건: ["#ffd0cd", "#ffe3cc", "#cfe3f8"],
  "취약점 공지": ["#ffdcbd", "#fff2b3", "#cfe3f8"],
  "체포·수사": ["#dcd3fb", "#f8d8ec", "#c9e4f9"],
  "정책·법규": ["#bfdcf8", "#dfe0fc", "#c4eeeb"],
  "연구·리포트": ["#c2ecd6", "#e6f6c8", "#c3e4f5"],
  "업계 동향": ["#d3e2ee", "#e9e6f5", "#c9ecea"],
};

// 카드마다 색이 번지는 자리를 옮겨서, 넘길 때 같은 화면으로 보이지 않게 한다
const SPOTS = [
  ["12% 8%", "92% 22%", "70% 100%"],
  ["95% 4%", "0% 60%", "80% 100%"],
  ["5% 0%", "100% 70%", "10% 100%"],
  ["60% 0%", "0% 30%", "100% 95%"],
  ["100% 0%", "20% 100%", "0% 10%"],
  ["20% 0%", "100% 40%", "30% 100%"],
];

/** 흰 바탕에 세 가지 색이 번지는 배경 (background 값). 색은 CSS 변수여도 된다 */
export function mesh([a, b, c]: readonly [string, string, string], spot = 0): string {
  const [p, q, r] = SPOTS[spot % SPOTS.length];
  return [
    `radial-gradient(90% 60% at ${p}, ${a} 0%, transparent 100%)`,
    `radial-gradient(85% 60% at ${q}, ${b} 0%, transparent 100%)`,
    `radial-gradient(100% 60% at ${r}, ${c} 0%, transparent 100%)`,
    PAPER,
  ].join(", ");
}
