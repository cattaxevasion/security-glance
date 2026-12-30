// 화면과 링크 미리보기 이미지(scripts/og)가 같이 쓰는 색. Fluent를 부르지 않아서 이미지 생성 스크립트에서도 읽을 수 있다.
// 테마마다 바뀌는 색은 THEMES에, 테마와 상관없이 뜻이 정해진 색(위험·주의·기사 성격)은 그 아래에 둔다.
// 글자색은 모두 놓이는 바탕에서 4.5:1 이상이어야 한다 (scripts/test/theme.test.ts가 확인한다).
import type { Nature } from "../../shared/taxonomy";

export type ThemeId = "aqua" | "lavender" | "rose" | "peach" | "leaf";

export interface ThemeColors {
  /** 상단 띠 바탕과 그 위 글자 */
  header: string;
  onHeader: string;
  /** 링크·버튼 / 마우스를 올렸을 때 */
  accent: string;
  accentHover: string;
  /** 구역 위의 굵은 선, '왜 중요한가' 옆 세로선 (장식이라 글자에는 쓰지 않는다) */
  bar: string;
  /** 메뉴 줄·차례·마우스를 올린 행의 옅은 바탕 */
  soft: string;
  line: string;
  /** 스토리 첫 장·마지막 장에서 번지는 세 가지 색 */
  mesh: [string, string, string];
  /** 스토리 카드와 상세 패널 머리에서 성격 색과 섞이는 테마 색 (사건 카드용 · 나머지용) */
  blend: [string, string];
}

export const THEME_IDS: ThemeId[] = ["aqua", "lavender", "rose", "peach", "leaf"];
export const DEFAULT_THEME: ThemeId = "aqua";
/** 고른 테마를 저장하는 이름. index.astro의 인라인 스크립트도 이 이름으로 읽는다 */
export const THEME_KEY = "sg-theme";

// 연하되 회색이 섞이지 않은 색으로만 고른다 (탁해 보이지 않게)
export const THEMES: Record<ThemeId, ThemeColors> = {
  aqua: {
    header: "#c9ece7",
    onHeader: "#0d3330",
    accent: "#0b6e67",
    accentHover: "#084f4a",
    bar: "#4dbbae",
    soft: "#eff9f7",
    line: "#cde5e1",
    mesh: ["#bfe9e3", "#d3e4fc", "#eef8dc"],
    blend: ["#d6e5fe", "#d3f1ea"],
  },
  lavender: {
    header: "#dbe0fb",
    onHeader: "#1c2350",
    accent: "#3f4fb5",
    accentHover: "#2d3a8c",
    bar: "#8391ea",
    soft: "#f3f5fe",
    line: "#d6dbf3",
    mesh: ["#d3dafb", "#f3dbf2", "#d2eefa"],
    blend: ["#dcdffe", "#dcdffe"],
  },
  rose: {
    header: "#fbdee5",
    onHeader: "#4a1526",
    accent: "#a8325a",
    accentHover: "#7f2242",
    bar: "#ea93ad",
    soft: "#fef4f7",
    line: "#f0d5dc",
    mesh: ["#fbd7e0", "#fde6cf", "#e4ddfb"],
    blend: ["#efdcfc", "#fcdde6"],
  },
  peach: {
    header: "#ffe2cf",
    onHeader: "#46220e",
    accent: "#9c4a18",
    accentHover: "#74340e",
    bar: "#f3a679",
    soft: "#fff6f0",
    line: "#f2dccc",
    mesh: ["#ffdcc5", "#fff0bf", "#fbd9e3"],
    blend: ["#fff0c6", "#ffdccb"],
  },
  leaf: {
    header: "#dff0d3",
    onHeader: "#1d3512",
    accent: "#3e6b24",
    accentHover: "#2b4d17",
    bar: "#93c874",
    soft: "#f5faf1",
    line: "#d9e7d0",
    mesh: ["#d6edc7", "#fbf3c4", "#caeee5"],
    blend: ["#fdf3c8", "#d9f0cb"],
  },
};

/** 본문 글자 / 보조 글자 / 바탕 */
export const INK = "#16191a";
export const MUTED = "#4b5053";
export const PAPER = "#ffffff";

/** 경보: 지금 위험한 것(주목·속보·랜섬웨어 악용·CVSS 9 이상)에만 쓴다. 여기저기 쓰면 정작 중요한 것이 묻힌다 */
export const ALERT = "#b01818";
/** 경보 바탕 (흰 글자를 올린다) / 옅은 경보 바탕 */
export const ALERT_FILL = "#c81e1e";
export const ALERT_SOFT = "#fdecea";
/** 주의: 곧 해야 하는 것(조치 기한 임박), 확인이 필요한 것(새 글이 끊긴 출처) */
export const WARN = "#864000";
/** 보조: 위험도와 상관없는 구분에만 (체포·수사, 벤더 글) */
export const VIOLET = "#6a3fa8";

/** 성격별 글자·표지 색: 사건은 경보 빨강, 취약점은 주의 갈색, 나머지는 서로 구분되는 색 */
export const NATURE_TEXT: Record<Nature, string> = {
  사건: ALERT,
  "취약점 공지": WARN,
  "체포·수사": VIOLET,
  "정책·법규": "#1f5a9e",
  "연구·리포트": "#1c6b43",
  "업계 동향": MUTED,
};

/** 성격별 번짐 색 두 가지. 스토리 카드, 상세 패널 머리, 링크 미리보기 이미지가 같은 색을 쓴다 */
export const NATURE_WASH: Record<Nature, [string, string]> = {
  사건: ["#ffd3d0", "#ffe6d6"],
  "취약점 공지": ["#ffe5a8", "#fff3cf"],
  "체포·수사": ["#e3d6fb", "#f3e8fd"],
  "정책·법규": ["#cfe0fd", "#e4effe"],
  "연구·리포트": ["#cdeedb", "#e9f7e3"],
  "업계 동향": ["#dfe5e9", "#f0f3f5"],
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

/** 성격 색 두 가지 + 테마 색 (blend: 사건용 · 나머지용) */
export function natureColors(nature: Nature, blend: readonly [string, string]): [string, string, string] {
  return [...NATURE_WASH[nature], blend[nature === "사건" ? 0 : 1]];
}
