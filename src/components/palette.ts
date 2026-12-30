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

/**
 * 성격별 그림의 하늘과 바닥 색 (scene.tsx). 하늘 위에는 진행 막대와 '1 / 5' 글자가 놓인다.
 * 바닥 색은 상세 패널 맨 위의 띠에도 쓴다
 */
export const SCENE_TONE: Record<Nature, { sky: string; floor: string }> = {
  사건: { sky: "#f9d5d2", floor: "#ca3535" },
  "취약점 공지": { sky: "#fde3d3", floor: "#f47738" },
  "체포·수사": { sky: "#e0d9f3", floor: "#54319f" },
  "정책·법규": { sky: "#d2e2f1", floor: "#1d70b8" },
  "연구·리포트": { sky: "#cfeae6", floor: "#28a197" },
  "업계 동향": { sky: "#e3e8ec", floor: "#5b7186" },
};
